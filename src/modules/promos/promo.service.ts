import { isDuplicateKeyError } from "@/lib/db-errors";
import { notFound } from "@/lib/errors";
import { connectToDatabase } from "@/lib/mongodb";
import { fieldError, objectIdSchema, parseOrThrow } from "@/lib/validations";
import { PromoModel, type PromoDoc } from "./promo.model";
import { discountAmount, promoProblem, type Discount, type PromoDTO } from "./promo.types";
import { promoSchema, promoSwitchSchema } from "./promo.validation";

const toDTO = (p: PromoDoc): PromoDTO => ({ id: String(p._id), code: p.code, kind: p.kind, value: p.value, minOrder: p.minOrder, from: p.from, to: p.to, isActive: p.isActive });

export async function listPromos(): Promise<PromoDTO[]> {
  await connectToDatabase();
  return (await PromoModel.find().sort({ createdAt: -1 }).lean<PromoDoc[]>()).map(toDTO);
}

export async function createPromo(input: unknown): Promise<PromoDTO> {
  const data = parseOrThrow(promoSchema, input);
  await connectToDatabase();
  try {
    return toDTO((await PromoModel.create(data)).toObject<PromoDoc>());
  } catch (error) {
    if (isDuplicateKeyError(error)) throw fieldError("code", "There is already a code with that name.");
    throw error;
  }
}

function parseId(id: string): string {
  const parsed = objectIdSchema.safeParse(id);
  if (!parsed.success) throw notFound("Promo code");
  return parsed.data;
}

export async function switchPromo(id: string, input: unknown): Promise<PromoDTO> {
  const { isActive } = parseOrThrow(promoSwitchSchema, input);
  await connectToDatabase();
  const doc = await PromoModel.findByIdAndUpdate(parseId(id), { $set: { isActive } }, { returnDocument: "after" }).lean<PromoDoc>();
  if (!doc) throw notFound("Promo code");
  return toDTO(doc);
}

/** Old orders keep the code and amount they were given. */
export async function deletePromo(id: string): Promise<void> {
  await connectToDatabase();
  if ((await PromoModel.deleteOne({ _id: parseId(id) })).deletedCount === 0) throw notFound("Promo code");
}

/** Works out the money off a bill on the server, from a typed discount or a promo code. */
export async function resolveDiscount(
  subtotal: number,
  { discount, promoCode }: { discount?: Discount | null; promoCode?: string | null },
  today: string,
): Promise<{ discount: number; discountLabel: string }> {
  if (promoCode) {
    await connectToDatabase();
    const promo = await PromoModel.findOne({ code: promoCode }).lean<PromoDoc>();
    if (!promo) throw fieldError("promoCode", `There is no code ${promoCode}.`);
    const problem = promoProblem(promo, subtotal, today);
    if (problem) throw fieldError("promoCode", problem);
    return { discount: discountAmount(subtotal, promo), discountLabel: promo.code };
  }
  if (!discount) return { discount: 0, discountLabel: "" };
  if (discount.kind === "amount" && discount.value > subtotal) throw fieldError("discount", "The discount is more than the bill.");
  return { discount: discountAmount(subtotal, discount), discountLabel: discount.kind === "percent" ? `${discount.value}% off` : "Discount" };
}
