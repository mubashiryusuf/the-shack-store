import { createHash, randomInt } from "node:crypto";
import type { Types } from "mongoose";
import { AppError, notFound } from "@/lib/errors";
import { duplicateKeyField, isDuplicateKeyError } from "@/lib/db-errors";
import { skipFor, toPaginated } from "@/lib/pagination";
import { STORE_TIMEZONE, escapeRegex } from "@/lib/utils";
import { objectIdSchema, parseOrThrow } from "@/lib/validations";
import type { Paginated } from "@/types/common";
import { findActiveCategoryIds } from "@/modules/categories/category.repository";
import type { ProductDoc } from "@/modules/products/product.model";
import { findProductsByIds, releaseStock, reserveStock } from "@/modules/products/product.repository";
import { effectivePrice } from "@/modules/products/product.types";
import { claimFiles, findClaimableFiles } from "@/modules/order-files/order-file.service";
import { getSettings } from "@/modules/settings/settings.service";
import { calculateCharges, checkoutAccounts, type ChargeSettings } from "@/modules/settings/settings.types";
import type { OrderDoc, OrderItemDoc } from "./order.model";
import {
  countOrders,
  countOrdersByCustomer,
  findOrderById,
  findOrderByIdempotencyKey,
  findOrderByOrderNumber,
  findOrdersByCustomer,
  findOrders,
  insertOrder,
  transitionOrderStatus,
  updateOrderFields,
  type OrderFields,
  type OrderFilter,
} from "./order.repository";
import {
  ORDER_STATUS_LABELS,
  allowedPaymentStatuses,
  canTransition,
  parseOrderNumber,
  type CustomerOrderDTO,
  type OrderConfirmationDTO,
  type OrderDTO,
  type OrderFileRef,
  type OrderTrackingDTO,
  type PaymentPlan,
  type PlanQuote,
  type PricedCart,
  type PricedCartLine,
} from "./order.types";
import {
  adminNoteSchema,
  adminOrderQuerySchema,
  cartSchema,
  checkoutSchema,
  customerOrderQuerySchema,
  trackOrderSchema,
  orderStatusUpdateSchema,
  paymentStatusUpdateSchema,
} from "./order.validation";

// ─── Mapping ────────────────────────────────────────────────────────────────

const iso = (d: Date | string) => new Date(d).toISOString();

function fileRef(f: OrderFileRef | null | undefined): OrderFileRef | null {
  return f?.key ? { key: f.key, name: f.name ?? "", size: f.size ?? 0, contentType: f.contentType ?? "" } : null;
}

export function toOrderDTO(doc: OrderDoc): OrderDTO {
  return {
    id: String(doc._id),
    orderNumber: doc.orderNumber,
    customerId: doc.customerId ? String(doc.customerId) : null,
    customerName: doc.customerName,
    phone: doc.phone,
    email: doc.email ?? "",
    shippingAddress: doc.shippingAddress,
    city: doc.city,
    province: doc.province ?? "",
    postalCode: doc.postalCode ?? "",
    landmark: doc.landmark ?? "",
    items: doc.items.map((i) => ({
      productId: String(i.productId),
      name: i.name,
      sku: i.sku,
      variantName: i.variantName ?? null,
      image: i.image ?? "",
      unitPrice: i.unitPrice,
      quantity: i.quantity,
      lineTotal: i.lineTotal,
      customText: i.customText ?? "",
      designFile: fileRef(i.designFile),
    })),
    subtotal: doc.subtotal,
    deliveryFee: doc.deliveryFee,
    tax: doc.tax ?? 0,
    total: doc.total,
    currency: doc.currency ?? "PKR",
    paymentMethod: doc.paymentMethod,
    paymentPlan: doc.paymentPlan ?? "full",
    advanceAmount: doc.advanceAmount ?? 0,
    balanceDue: doc.balanceDue ?? 0,
    paymentReceipt: fileRef(doc.paymentReceipt),
    transactionRef: doc.transactionRef ?? "",
    paymentStatus: doc.paymentStatus,
    orderStatus: doc.orderStatus,
    statusHistory: (doc.statusHistory ?? []).map((e) => ({ status: e.status, note: e.note ?? "", at: iso(e.at) })),
    customerNote: doc.customerNote ?? "",
    adminNote: doc.adminNote ?? "",
    createdAt: iso(doc.createdAt),
    updatedAt: iso(doc.updatedAt),
  };
}

/** Customer-facing view: explicitly picks fields so internal data (admin notes, history) can never leak. */
export function toOrderConfirmationDTO(doc: OrderDoc): OrderConfirmationDTO {
  const full = toOrderDTO(doc);
  return {
    orderNumber: full.orderNumber,
    customerName: full.customerName,
    phone: full.phone,
    email: full.email,
    city: full.city,
    items: full.items,
    subtotal: full.subtotal,
    deliveryFee: full.deliveryFee,
    tax: full.tax,
    total: full.total,
    currency: full.currency,
    paymentMethod: full.paymentMethod,
    paymentPlan: full.paymentPlan,
    advanceAmount: full.advanceAmount,
    balanceDue: full.balanceDue,
    paymentStatus: full.paymentStatus,
    createdAt: full.createdAt,
  };
}

/** Public tracking view: status, items and totals only. Built field-by-field so nothing internal can leak. */
export function toOrderTrackingDTO(doc: OrderDoc): OrderTrackingDTO {
  const full = toOrderDTO(doc);
  return {
    orderNumber: full.orderNumber,
    city: full.city,
    items: full.items,
    subtotal: full.subtotal,
    deliveryFee: full.deliveryFee,
    tax: full.tax,
    total: full.total,
    currency: full.currency,
    paymentMethod: full.paymentMethod,
    paymentPlan: full.paymentPlan,
    advanceAmount: full.advanceAmount,
    balanceDue: full.balanceDue,
    paymentStatus: full.paymentStatus,
    orderStatus: full.orderStatus,
    createdAt: full.createdAt,
    timeline: full.statusHistory.map((e) => ({ status: e.status, at: e.at })),
  };
}

/** The account owner's view: tracking data plus their own delivery details (never admin notes). */
export function toCustomerOrderDTO(doc: OrderDoc): CustomerOrderDTO {
  const full = toOrderDTO(doc);
  return {
    ...toOrderTrackingDTO(doc),
    customerName: full.customerName,
    phone: full.phone,
    shippingAddress: full.shippingAddress,
    province: full.province,
    postalCode: full.postalCode,
    landmark: full.landmark,
  };
}

function parseId(id: string): string {
  const result = objectIdSchema.safeParse(id);
  if (!result.success) throw notFound("Order");
  return result.data;
}

// ─── Cart resolution (shared by priceCart and placeOrder) ───────────────────

type CartLine = { productId: string; variantSku: string | null; quantity: number; customText: string; designFileKey: string | null };
type StockLine = { productId: string; variantSku: string | null; quantity: number };

type ResolvedLine = PricedCartLine & {
  /** Product snapshot data, present when the line is purchasable. */
  sku: string;
  customText: string;
  designFileKey: string | null;
};

const stockKey = (l: { productId: string; variantSku: string | null }) => `${l.productId}:${l.variantSku ?? ""}`;

/** Merge identical lines (same product, option, text and design) into one. */
function mergeLines(lines: CartLine[]): CartLine[] {
  const merged = new Map<string, CartLine>();
  for (const line of lines) {
    const key = JSON.stringify([line.productId, line.variantSku ?? "", line.customText, line.designFileKey ?? ""]);
    const existing = merged.get(key);
    if (existing) existing.quantity += line.quantity;
    else merged.set(key, { ...line });
  }
  return [...merged.values()];
}

/**
 * Total quantity per product option. Two lines of the same option with
 * different names share one stock count, so stock is checked and reserved per group.
 */
function stockGroups(lines: StockLine[]): StockLine[] {
  const groups = new Map<string, StockLine>();
  for (const line of lines) {
    const key = stockKey(line);
    const existing = groups.get(key);
    if (existing) existing.quantity += line.quantity;
    else groups.set(key, { productId: line.productId, variantSku: line.variantSku, quantity: line.quantity });
  }
  return [...groups.values()];
}

/**
 * Price each line from the database, in request order. Client-supplied prices are never read.
 * A line is "unavailable" when the product is missing / unpublished / archived
 * / in an inactive category, when a variant product is ordered without a valid
 * active variant, or when a simple product is ordered with a variant SKU.
 * "insufficient_stock" compares the stock with the total of every line of the
 * same option. Custom text and design files are always optional.
 */
async function resolveLines(lines: CartLine[]): Promise<ResolvedLine[]> {
  const [products, activeCategoryIds] = await Promise.all([
    findProductsByIds([...new Set(lines.map((l) => l.productId))]),
    findActiveCategoryIds(),
  ]);
  const productMap = new Map(products.map((p) => [String(p._id), p]));
  const activeCategories = new Set(activeCategoryIds.map(String));
  const totals = new Map(stockGroups(lines).map((g) => [stockKey(g), g.quantity]));

  return lines.map((line): ResolvedLine => {
    const product: ProductDoc | undefined = productMap.get(line.productId);
    const personal = { customText: line.customText, designFileKey: line.designFileKey };
    const unavailable = (p?: ProductDoc): ResolvedLine => ({
      productId: line.productId,
      variantSku: line.variantSku,
      slug: p?.slug ?? "",
      name: p?.name ?? "Unavailable product",
      variantName: null,
      image: p?.images?.[0]?.url ?? "",
      unitPrice: 0,
      quantity: line.quantity,
      lineTotal: 0,
      availableStock: 0,
      issue: "unavailable",
      sku: p?.sku ?? "",
      ...personal,
    });

    if (!product || !product.isActive || product.isArchived || !activeCategories.has(String(product.categoryId))) {
      return unavailable(product);
    }

    const hasVariants = (product.variants ?? []).length > 0;
    let unitPrice: number;
    let availableStock: number;
    let variantName: string | null = null;
    let sku = product.sku;

    if (hasVariants) {
      const variant = line.variantSku ? product.variants.find((v) => v.sku === line.variantSku && v.isActive) : undefined;
      if (!variant) return unavailable(product);
      unitPrice = effectivePrice(variant);
      availableStock = variant.stock;
      variantName = variant.name;
      sku = variant.sku;
    } else {
      if (line.variantSku !== null) return unavailable(product);
      unitPrice = product.effectivePrice ?? effectivePrice(product);
      availableStock = product.stock;
    }

    const wanted = totals.get(stockKey(line)) ?? line.quantity;
    return {
      productId: line.productId,
      variantSku: hasVariants ? line.variantSku : null,
      slug: product.slug,
      name: product.name,
      variantName,
      image: product.images?.[0]?.url ?? "",
      unitPrice,
      quantity: line.quantity,
      lineTotal: unitPrice * line.quantity,
      availableStock: Math.max(0, availableStock),
      issue: availableStock < wanted ? "insufficient_stock" : null,
      sku,
      ...personal,
    };
  });
}

function toPricedLine(l: ResolvedLine): PricedCartLine {
  return {
    productId: l.productId,
    variantSku: l.variantSku,
    slug: l.slug,
    name: l.name,
    variantName: l.variantName,
    image: l.image,
    unitPrice: l.unitPrice,
    quantity: l.quantity,
    lineTotal: l.lineTotal,
    availableStock: l.availableStock,
    issue: l.issue,
  };
}

function planQuote(subtotal: number, settings: ChargeSettings, plan: PaymentPlan): PlanQuote {
  const c = calculateCharges(subtotal, settings, plan);
  return { deliveryFee: c.deliveryFee, tax: c.tax, total: c.total, payNow: c.payNow, balanceDue: c.balanceDue };
}

/**
 * Server-side cart pricing. One priced line per requested line, in the same order.
 * Lines with issues are returned (flagged) but excluded from totals.
 */
export async function priceCart(input: unknown): Promise<PricedCart> {
  const { items } = parseOrThrow(cartSchema, input);
  const [resolved, settings] = await Promise.all([resolveLines(items), getSettings()]);
  const subtotal = resolved.filter((l) => l.issue === null).reduce((sum, l) => sum + l.lineTotal, 0);
  const full = planQuote(subtotal, settings, "full");
  return {
    lines: resolved.map(toPricedLine),
    subtotal,
    deliveryFee: full.deliveryFee,
    tax: full.tax,
    total: full.total,
    currency: settings.currency,
    plans: { full, partial: planQuote(subtotal, settings, "partial") },
    freeDeliveryThreshold: settings.freeDeliveryThreshold,
    hasIssues: resolved.some((l) => l.issue !== null),
  };
}

// ─── Order placement ────────────────────────────────────────────────────────

const ORDER_NUMBER_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"; // Crockford base32 (no I, L, O, U)

/** TS-YYMMDD-XXXXX using the store's local (Asia/Karachi) date. */
export function generateOrderNumber(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: STORE_TIMEZONE,
    year: "2-digit",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "00";
  let suffix = "";
  for (let i = 0; i < 5; i++) suffix += ORDER_NUMBER_ALPHABET[randomInt(ORDER_NUMBER_ALPHABET.length)];
  return `TS-${get("year")}${get("month")}${get("day")}-${suffix}`;
}

async function rollback(reserved: StockLine[]): Promise<void> {
  // Release in parallel; each release is an independent atomic $inc.
  await Promise.all(reserved.map((l) => releaseStock(l.productId, l.variantSku, l.quantity)));
}

function outOfStock(lines: { productId: string; variantSku: string | null; available: number }[]): AppError {
  return new AppError("OUT_OF_STOCK", "Some items in your cart don't have enough stock. Please review your cart.", { lines });
}

function validationError(message: string, fieldErrors?: Record<string, string[]>, extra?: Record<string, unknown>): AppError {
  return new AppError("VALIDATION_ERROR", message, { ...(fieldErrors ? { formErrors: [], fieldErrors } : {}), ...extra });
}

/**
 * Place an advance-payment order.
 * 1. Same idempotencyKey ⇒ return the existing order (duplicate: true).
 * 2. Price from the DB; reject unavailable lines / missing custom text (VALIDATION_ERROR),
 *    insufficient stock (OUT_OF_STOCK), a payment method without account details, and
 *    expired or unknown uploads (receipt and design files).
 * 3. Reserve stock per product option with an atomic `$gte` guarded decrement; any failure
 *    releases what was already reserved (compensating rollback, no transactions needed).
 * 4. Insert the order with snapshots; on an idempotencyKey race (E11000) release
 *    stock and return the order that won. Then claim the uploads so they are kept.
 */
export interface PlaceOrderOptions {
  /** Signed-in customer account id, taken from the session cookie (never from the request body). */
  customerId?: string | null;
}

export interface PlacedOrder {
  /** Customer-safe confirmation. */
  order: OrderConfirmationDTO;
  /** Full record, for staff notifications only. Never send this to the customer's browser. */
  record: OrderDTO;
  duplicate: boolean;
}

export async function placeOrder(input: unknown, options: PlaceOrderOptions = {}): Promise<PlacedOrder> {
  const data = parseOrThrow(checkoutSchema, input);
  const customerId = options.customerId && objectIdSchema.safeParse(options.customerId).success ? options.customerId : null;

  const lines = mergeLines(data.items);
  const { idempotencyKey, items: _items, ...customer } = data;
  void _items;
  const requestHash = createHash("sha256")
    .update(JSON.stringify({ customer, customerId, lines: [...lines].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))) }))
    .digest("hex");
  /** Same key ⇒ same order, but only for the same payload; otherwise refuse instead of returning a different order. */
  const replay = (order: OrderDoc): PlacedOrder => {
    if (order.requestHash && order.requestHash !== requestHash) {
      throw new AppError("CONFLICT", "This checkout was already submitted with different details. Please refresh the page and try again.");
    }
    return { order: toOrderConfirmationDTO(order), record: toOrderDTO(order), duplicate: true };
  };

  const existing = await findOrderByIdempotencyKey(idempotencyKey);
  if (existing) return replay(existing);
  const designKeys = lines.map((l) => l.designFileKey).filter((k): k is string => Boolean(k));
  const [resolved, settings, receipts, designs] = await Promise.all([
    resolveLines(lines),
    getSettings(),
    findClaimableFiles([data.receiptKey], "receipt"),
    findClaimableFiles(designKeys, "design"),
  ]);

  const unavailable = resolved.filter((l) => l.issue === "unavailable");
  if (unavailable.length > 0) {
    throw validationError("Some items in your cart are no longer available. Please review your cart.", undefined, {
      lines: unavailable.map((l) => ({ productId: l.productId, variantSku: l.variantSku })),
    });
  }
  const short = resolved.filter((l) => l.issue === "insufficient_stock");
  if (short.length > 0) {
    throw outOfStock(
      stockGroups(short).map((g) => ({
        productId: g.productId,
        variantSku: g.variantSku,
        available: short.find((l) => stockKey(l) === stockKey(g))?.availableStock ?? 0,
      })),
    );
  }
  const missingDesign = resolved.find((l) => l.designFileKey && !designs.has(l.designFileKey));
  if (missingDesign) {
    throw validationError(
      `The design file for "${missingDesign.name}" has expired. Please remove it from your cart and add it again with your file.`,
    );
  }
  if (!checkoutAccounts(settings).some((a) => a.method === data.paymentMethod)) {
    throw validationError("This payment method is not available right now. Please choose another one.", {
      paymentMethod: ["This payment method is not available right now"],
    });
  }
  const receipt = receipts.get(data.receiptKey);
  if (!receipt) {
    throw validationError("Your payment screenshot upload has expired. Please upload it again.", {
      receiptKey: ["Please upload your payment screenshot again"],
    });
  }

  // Reserve stock atomically, once per product option.
  const reserved: StockLine[] = [];
  for (const group of stockGroups(resolved)) {
    const ok = await reserveStock(group.productId, group.variantSku, group.quantity);
    if (!ok) {
      await rollback(reserved);
      // Re-read to report the stock that is actually left.
      const [current] = await resolveLines([{ ...group, customText: "", designFileKey: null }]);
      throw outOfStock([{ productId: group.productId, variantSku: group.variantSku, available: current?.availableStock ?? 0 }]);
    }
    reserved.push(group);
  }

  const items: OrderItemDoc[] = resolved.map((l) => ({
    productId: l.productId as unknown as Types.ObjectId, // cast by Mongoose
    variantSku: l.variantSku,
    name: l.name,
    sku: l.sku,
    variantName: l.variantName,
    image: l.image,
    unitPrice: l.unitPrice,
    quantity: l.quantity,
    lineTotal: l.lineTotal,
    customText: l.customText,
    designFile: l.designFileKey ? (designs.get(l.designFileKey) ?? null) : null,
  }));
  const subtotal = items.reduce((sum, i) => sum + i.lineTotal, 0);
  const charges = calculateCharges(subtotal, settings, data.paymentPlan);

  const base: Omit<OrderFields, "orderNumber"> = {
    idempotencyKey: data.idempotencyKey,
    requestHash,
    customerId: customerId as unknown as Types.ObjectId | null, // cast by Mongoose
    customerName: data.customerName,
    phone: data.phone,
    email: data.email,
    shippingAddress: data.shippingAddress,
    city: data.city,
    province: data.province,
    postalCode: data.postalCode,
    landmark: data.landmark,
    items,
    subtotal,
    deliveryFee: charges.deliveryFee,
    tax: charges.tax,
    total: charges.total,
    currency: settings.currency,
    paymentMethod: data.paymentMethod,
    paymentPlan: data.paymentPlan,
    advanceAmount: charges.payNow,
    balanceDue: charges.balanceDue,
    paymentReceipt: receipt,
    transactionRef: data.transactionRef,
    paymentStatus: "pending_verification",
    orderStatus: "pending",
    statusHistory: [{ status: "pending", note: "Order placed with payment receipt", at: new Date() }],
    stockReserved: true,
    customerNote: data.customerNote,
    adminNote: "",
  };

  const MAX_ATTEMPTS = 5;
  for (let attempt = 1; ; attempt++) {
    try {
      const created = await insertOrder({ ...base, orderNumber: generateOrderNumber() });
      try {
        await claimFiles([receipt.key, ...designKeys], String(created._id));
      } catch (error) {
        // The order is placed; unclaimed files would only expire. Log it so staff can follow up.
        console.error(`[orders] could not attach uploads to ${created.orderNumber}`, error);
      }
      return { order: toOrderConfirmationDTO(created), record: toOrderDTO(created), duplicate: false };
    } catch (error) {
      const field = duplicateKeyField(error);
      if (isDuplicateKeyError(error) && field === "orderNumber" && attempt < MAX_ATTEMPTS) continue;

      await rollback(reserved);
      if (isDuplicateKeyError(error) && field === "idempotencyKey") {
        // A concurrent request with the same key won the race.
        const winner = await findOrderByIdempotencyKey(data.idempotencyKey);
        if (winner) return replay(winner);
      }
      throw error;
    }
  }
}

// ─── Admin ──────────────────────────────────────────────────────────────────

/** Karachi is UTC+5 all year (no DST), so a local date maps to a fixed UTC instant. */
function karachiDayStart(date: string): Date {
  return new Date(`${date}T00:00:00+05:00`);
}

export async function listAdminOrders(query: unknown): Promise<Paginated<OrderDTO>> {
  const q = parseOrThrow(adminOrderQuerySchema, query ?? {});
  const filter: OrderFilter = {};
  if (q.status) filter.orderStatus = q.status;
  if (q.paymentStatus) filter.paymentStatus = q.paymentStatus;
  if (q.search) {
    const pattern = new RegExp(escapeRegex(q.search), "i");
    filter.$or = [{ orderNumber: pattern }, { customerName: pattern }, { phone: pattern }];
  }
  if (q.from || q.to) {
    const range: { $gte?: Date; $lt?: Date } = {};
    if (q.from) range.$gte = karachiDayStart(q.from);
    if (q.to) range.$lt = new Date(karachiDayStart(q.to).getTime() + 24 * 60 * 60 * 1000);
    filter.createdAt = range;
  }
  const [docs, total] = await Promise.all([
    findOrders(filter, { skip: skipFor(q.page, q.limit), limit: q.limit }),
    countOrders(filter),
  ]);
  return toPaginated(docs.map(toOrderDTO), total, q.page, q.limit);
}

async function loadOrder(id: string): Promise<OrderDoc> {
  const doc = await findOrderById(parseId(id));
  if (!doc) throw notFound("Order");
  return doc;
}

export async function getOrderById(id: string): Promise<OrderDTO> {
  return toOrderDTO(await loadOrder(id));
}

/**
 * Apply an order status transition (ORDER_TRANSITIONS).
 *
 * Stock policy:
 *  - "cancelled" releases the reserved stock exactly once. The status change and
 *    the `stockReserved → false` flip happen in one conditional update, and the
 *    restock only runs when the pre-update document still had stockReserved=true.
 *  - "returned" does NOT auto-restock: returned goods must be inspected first
 *    (custom-made pieces usually can't be resold). The admin adjusts stock manually.
 */
export async function updateOrderStatus(id: string, input: unknown): Promise<OrderDTO> {
  const order = await loadOrder(id);
  const { orderStatus: to, note } = parseOrThrow(orderStatusUpdateSchema, input);
  const from = order.orderStatus;

  if (!canTransition(from, to)) {
    throw new AppError(
      "INVALID_TRANSITION",
      `An order that is ${ORDER_STATUS_LABELS[from].toLowerCase()} cannot be changed to ${ORDER_STATUS_LABELS[to].toLowerCase()}.`,
      { from, to },
    );
  }

  const releasing = to === "cancelled";
  const before = await transitionOrderStatus(String(order._id), from, to, note, releasing);
  if (!before) {
    throw new AppError("CONFLICT", "This order was updated by someone else. Refresh and try again.");
  }

  if (releasing && before.stockReserved) {
    await rollback(
      before.items.map((i) => ({ productId: String(i.productId), variantSku: i.variantSku ?? null, quantity: i.quantity })),
    );
  }
  return getOrderById(String(order._id));
}

export async function cancelOrder(id: string, note?: string): Promise<OrderDTO> {
  return updateOrderStatus(id, { orderStatus: "cancelled", note: note ?? "" });
}

export async function updatePaymentStatus(id: string, input: unknown): Promise<OrderDTO> {
  const orderId = parseId(id);
  const { paymentStatus } = parseOrThrow(paymentStatusUpdateSchema, input);
  const current = await findOrderById(orderId);
  if (!current) throw notFound("Order");
  if (current.paymentStatus === paymentStatus) return toOrderDTO(current);
  if (!allowedPaymentStatuses(current).includes(paymentStatus)) {
    throw new AppError(
      "INVALID_TRANSITION",
      (paymentStatus === "paid" || paymentStatus === "advance_paid") && current.orderStatus === "cancelled"
        ? "A cancelled order cannot be marked as paid."
        : paymentStatus === "advance_paid" && current.paymentPlan === "full"
          ? "This order was placed with 100% advance. Mark it as paid instead."
          : `Payment status cannot change from "${current.paymentStatus}" to "${paymentStatus}".`,
    );
  }
  const updated = await updateOrderFields(orderId, { paymentStatus });
  if (!updated) throw notFound("Order");
  return toOrderDTO(updated);
}

export async function updateAdminNote(id: string, input: unknown): Promise<OrderDTO> {
  const orderId = parseId(id);
  const { adminNote } = parseOrThrow(adminNoteSchema, input);
  const updated = await updateOrderFields(orderId, { adminNote });
  if (!updated) throw notFound("Order");
  return toOrderDTO(updated);
}

// ─── Customer-facing: tracking & account history ────────────────────────────

const TRACK_NOT_FOUND = "We couldn't find an order with that order number and phone number. Please check both and try again.";

/**
 * Public order tracking. Both the order number and the checkout phone must
 * match; every failure returns the same message so the endpoint can't be used
 * to discover which order numbers exist.
 */
export async function trackOrder(input: unknown): Promise<OrderTrackingDTO> {
  const { orderNumber, phone } = parseOrThrow(trackOrderSchema, input);
  const doc = await findOrderByOrderNumber(orderNumber);
  if (!doc || doc.phone !== phone) throw new AppError("NOT_FOUND", TRACK_NOT_FOUND);
  return toOrderTrackingDTO(doc);
}

export async function listCustomerOrders(customerId: string, query: unknown = {}): Promise<Paginated<CustomerOrderDTO>> {
  const q = parseOrThrow(customerOrderQuerySchema, query ?? {});
  if (!objectIdSchema.safeParse(customerId).success) return toPaginated([], 0, q.page, q.limit);
  const [docs, total] = await Promise.all([
    findOrdersByCustomer(customerId, { skip: skipFor(q.page, q.limit), limit: q.limit }),
    countOrdersByCustomer(customerId),
  ]);
  return toPaginated(docs.map(toCustomerOrderDTO), total, q.page, q.limit);
}

/** One order of the signed-in customer. Someone else's order is reported as not found. */
export async function getCustomerOrder(customerId: string, orderNumber: string): Promise<CustomerOrderDTO> {
  const number = parseOrderNumber(orderNumber);
  const doc = number ? await findOrderByOrderNumber(number) : null;
  if (!doc || !doc.customerId || String(doc.customerId) !== customerId) throw notFound("Order");
  return toCustomerOrderDTO(doc);
}
