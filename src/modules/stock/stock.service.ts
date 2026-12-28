import { AppError, notFound } from "@/lib/errors";
import { connectToDatabase } from "@/lib/mongodb";
import { fieldError, objectIdSchema, parseOrThrow } from "@/lib/validations";
import { basketKey } from "@/components/order/basket-key";
import { tradingNow } from "@/modules/pickups/pickup.rules";
import type { PickupItem, StockUse } from "@/modules/pickups/pickup.types";
import { RecipeModel, StockItemModel, StockMoveModel, type RecipeDoc, type StockItemDoc, type StockMoveDoc } from "./stock.model";
import { isLow, roundQty, type Recipes, type StockItemDTO, type StockMoveDTO } from "./stock.types";
import { recipeSchema, stockItemEditSchema, stockItemSchema, stockMoveSchema } from "./stock.validation";

const toItem = (d: StockItemDoc): StockItemDTO => ({ id: String(d._id), name: d.name, unit: d.unit, qty: roundQty(d.qty), lowAt: d.lowAt, unitCost: d.unitCost ?? null });
const toMove = (m: StockMoveDoc): StockMoveDTO => ({ id: String(m._id), type: m.type, qty: roundQty(m.qty), cost: m.cost, supplier: m.supplier, note: m.note, date: m.date, createdAt: new Date(m.createdAt).toISOString() });

function parseId(id: string, what = "Stock item"): string {
  const parsed = objectIdSchema.safeParse(id);
  if (!parsed.success) throw notFound(what);
  return parsed.data;
}

// ─── The list ───────────────────────────────────────────────────────────────

/** What is running low first, then by name. */
export async function listStock(): Promise<StockItemDTO[]> {
  await connectToDatabase();
  const items = (await StockItemModel.find({ isArchived: false }).lean<StockItemDoc[]>()).map(toItem);
  return items.sort((a, b) => Number(isLow(b)) - Number(isLow(a)) || a.name.localeCompare(b.name));
}

export async function createStockItem(input: unknown, now = new Date()): Promise<StockItemDTO> {
  const data = parseOrThrow(stockItemSchema, input);
  await connectToDatabase();
  if (await StockItemModel.exists({ name: data.name, isArchived: false }).collation({ locale: "en", strength: 2 })) throw fieldError("name", "This is already on the list.");
  const doc = (await StockItemModel.create(data)).toObject<StockItemDoc>();
  if (data.qty > 0) await StockMoveModel.create({ itemId: doc._id, itemName: doc.name, type: "count", qty: data.qty, note: "Starting amount", date: tradingNow(now).date });
  return toItem(doc);
}

export async function updateStockItem(id: string, input: unknown): Promise<StockItemDTO> {
  const data = parseOrThrow(stockItemEditSchema, input);
  await connectToDatabase();
  const doc = await StockItemModel.findOneAndUpdate({ _id: parseId(id), isArchived: false }, { $set: data }, { returnDocument: "after" }).lean<StockItemDoc>();
  if (!doc) throw notFound("Stock item");
  return toItem(doc);
}

/** Takes an item off the list and out of every recipe. Its purchases stay in the reports. */
export async function archiveStockItem(id: string): Promise<void> {
  await connectToDatabase();
  const itemId = parseId(id);
  const doc = await StockItemModel.findOneAndUpdate({ _id: itemId, isArchived: false }, { $set: { isArchived: true } }).lean();
  if (!doc) throw notFound("Stock item");
  await RecipeModel.updateMany({ "lines.itemId": itemId }, { $pull: { lines: { itemId } } });
}

// ─── In and out ─────────────────────────────────────────────────────────────

export async function moveStock(id: string, input: unknown, now = new Date()): Promise<StockItemDTO> {
  const move = parseOrThrow(stockMoveSchema, input);
  const itemId = parseId(id);
  const clock = tradingNow(now);
  const date = (move.type === "purchase" && move.date) || clock.date;
  if (date > clock.date) throw fieldError("date", "Choose today or an earlier day.");
  await connectToDatabase();
  const item = { _id: itemId, isArchived: false };

  let before: StockItemDoc | null;
  let change: number;
  if (move.type === "count") {
    // Returns the amount from just before, so the difference is right even if a sale comes in now.
    before = await StockItemModel.findOneAndUpdate(item, { $set: { qty: move.qty } }, { returnDocument: "before" }).lean<StockItemDoc>();
    change = before ? roundQty(move.qty - before.qty) : 0;
  } else {
    change = move.type === "purchase" ? move.qty : -move.qty;
    const set = move.type === "purchase" && move.cost > 0 ? { $set: { unitCost: move.cost / move.qty } } : {};
    before = await StockItemModel.findOneAndUpdate(item, { $inc: { qty: change }, ...set }, { returnDocument: "before" }).lean<StockItemDoc>();
  }
  if (!before) throw notFound("Stock item");
  const bought = move.type === "purchase" ? { cost: move.cost, supplier: move.supplier, fromDrawer: move.fromDrawer } : {};
  await StockMoveModel.create({ itemId, itemName: before.name, type: move.type, qty: change, note: move.note, date, ...bought });
  return toItem((await StockItemModel.findById(itemId).lean<StockItemDoc>())!);
}

export async function listMoves(id: string, limit = 60): Promise<StockMoveDTO[]> {
  await connectToDatabase();
  return (await StockMoveModel.find({ itemId: parseId(id) }).sort({ createdAt: -1, _id: -1 }).limit(limit).lean<StockMoveDoc[]>()).map(toMove);
}

/** Removes a purchase entered by mistake and takes its amount off the shelf again. */
export async function undoPurchase(moveId: string): Promise<void> {
  await connectToDatabase();
  const move = await StockMoveModel.findOneAndDelete({ _id: parseId(moveId, "Purchase"), type: "purchase" }).lean<StockMoveDoc>();
  if (!move) throw new AppError("NOT_FOUND", "That purchase has already been removed.");
  const last = await StockMoveModel.findOne({ itemId: move.itemId, type: "purchase", cost: { $gt: 0 } }).sort({ createdAt: -1 }).lean<StockMoveDoc>();
  await StockItemModel.updateOne({ _id: move.itemId }, { $inc: { qty: -move.qty }, $set: { unitCost: last ? last.cost / last.qty : null } });
}

/** Spent on stock between two days, and how much of it came out of the drawer. */
export async function sumPurchases(from: string, to: string): Promise<{ total: number; fromDrawer: number }> {
  await connectToDatabase();
  const [row] = await StockMoveModel.aggregate<{ total: number; fromDrawer: number }>([
    { $match: { type: "purchase", date: { $gte: from, $lte: to } } },
    { $group: { _id: null, total: { $sum: "$cost" }, fromDrawer: { $sum: { $cond: ["$fromDrawer", "$cost", 0] } } } },
  ]);
  return { total: row?.total ?? 0, fromDrawer: row?.fromDrawer ?? 0 };
}

// ─── What dishes use ────────────────────────────────────────────────────────

export async function getRecipes(): Promise<Recipes> {
  await connectToDatabase();
  return Object.fromEntries((await RecipeModel.find().lean<RecipeDoc[]>()).filter((r) => r.lines.length > 0).map((r) => [r._id, r.lines.map(({ itemId, qty }) => ({ itemId, qty }))]));
}

export async function saveRecipe(input: unknown): Promise<void> {
  const { keys, lines } = parseOrThrow(recipeSchema, input);
  await connectToDatabase();
  const ids = lines.map((l) => l.itemId);
  if ((await StockItemModel.countDocuments({ _id: { $in: ids }, isArchived: false })) !== ids.length) throw fieldError("lines", "Something here is no longer on the stock list. Refresh and try again.");
  await RecipeModel.bulkWrite(keys.map((_id) => ({ updateOne: { filter: { _id }, update: { $set: { lines } }, upsert: true } })));
}

/** What an order will take from the stock. Dishes without a cost price get one from what they use. */
export async function planStock(items: PickupItem[]): Promise<{ items: PickupItem[]; used: StockUse[] }> {
  await connectToDatabase();
  const keyOf = (i: PickupItem) => basketKey(i.productId, i.option);
  const recipes = new Map((await RecipeModel.find({ _id: { $in: items.map(keyOf) } }).lean<RecipeDoc[]>()).map((r) => [r._id, r.lines]));
  if (recipes.size === 0) return { items, used: [] };
  const ids = [...new Set([...recipes.values()].flat().map((l) => l.itemId))];
  const stock = new Map((await StockItemModel.find({ _id: { $in: ids }, isArchived: false }).lean<StockItemDoc[]>()).map((s) => [String(s._id), s]));

  const used = new Map<string, StockUse>();
  const costed = items.map((item) => {
    const lines = (recipes.get(keyOf(item)) ?? []).filter((l) => stock.has(l.itemId));
    for (const l of lines) {
      const sofar = used.get(l.itemId)?.qty ?? 0;
      used.set(l.itemId, { itemId: l.itemId, name: stock.get(l.itemId)!.name, qty: roundQty(sofar + l.qty * item.qty) });
    }
    if (item.cost != null || lines.length === 0 || lines.some((l) => stock.get(l.itemId)!.unitCost == null)) return item;
    return { ...item, cost: Math.round(lines.reduce((n, l) => n + l.qty * stock.get(l.itemId)!.unitCost!, 0)) };
  });
  return { items: costed, used: [...used.values()] };
}

async function record(used: StockUse[], type: "sale" | "cancel", reference: string, now: Date): Promise<void> {
  if (used.length === 0) return;
  const sign = type === "sale" ? -1 : 1;
  try {
    await connectToDatabase();
    await StockItemModel.bulkWrite(used.map((u) => ({ updateOne: { filter: { _id: u.itemId }, update: { $inc: { qty: sign * u.qty } } } })));
    const date = tradingNow(now).date;
    await StockMoveModel.insertMany(used.map((u) => ({ itemId: u.itemId, itemName: u.name, type, qty: sign * u.qty, note: reference, date })));
  } catch (error) {
    // The order itself is saved. A count puts the shelf right, a lost sale can't be.
    console.error(`[stock] could not record ${type} for ${reference}`, error);
  }
}

export const applyStock = (used: StockUse[], reference: string, now = new Date()) => record(used, "sale", reference, now);
export const returnStock = (used: StockUse[], reference: string, now = new Date()) => record(used, "cancel", reference, now);
