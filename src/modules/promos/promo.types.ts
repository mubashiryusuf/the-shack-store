/** Safe for browser and server code. */
export const DISCOUNT_KINDS = ["percent", "amount"] as const;
export type DiscountKind = (typeof DISCOUNT_KINDS)[number];

export interface Discount {
  kind: DiscountKind;
  /** Whole percent, or whole PKR. */
  value: number;
}

export interface PromoDTO extends Discount {
  id: string;
  code: string;
  /** Smallest bill it works on, in PKR. 0 = any. */
  minOrder: number;
  /** First and last day it works, YYYY-MM-DD. Empty = no limit. */
  from: string;
  to: string;
  isActive: boolean;
}

/** PKR off a bill, never more than the bill itself. */
export function discountAmount(subtotal: number, { kind, value }: Discount): number {
  return Math.min(subtotal, kind === "percent" ? Math.round((subtotal * value) / 100) : value);
}

/** Why a code can't be used on this bill today, or null when it can. */
export function promoProblem(promo: Omit<PromoDTO, "id">, subtotal: number, today: string): string | null {
  if (!promo.isActive) return `${promo.code} is switched off.`;
  if (promo.from && today < promo.from) return `${promo.code} has not started yet.`;
  if (promo.to && today > promo.to) return `${promo.code} has ended.`;
  if (subtotal < promo.minOrder) return `${promo.code} needs a bill of at least Rs ${promo.minOrder.toLocaleString("en-US")}.`;
  return null;
}
