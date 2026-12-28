/** Safe for browser and server code. */
export const STOCK_UNITS = ["piece", "kg", "gram", "litre", "ml", "packet"] as const;
export type StockUnit = (typeof STOCK_UNITS)[number];

export const MOVE_TYPES = ["purchase", "sale", "cancel", "use", "waste", "count"] as const;
export type MoveType = (typeof MOVE_TYPES)[number];
export const MOVE_LABELS: Record<MoveType, string> = {
  purchase: "Bought",
  sale: "Sold",
  cancel: "Order cancelled",
  use: "Used",
  waste: "Thrown away",
  count: "Counted",
};

export interface StockItemDTO {
  id: string;
  name: string;
  unit: StockUnit;
  /** Can go below 0 when more was sold than was entered: a sale is never held up by the stock list. */
  qty: number;
  /** Warn at or below this. */
  lowAt: number;
  /** PKR for one unit, from the last time it was bought. null = never bought. */
  unitCost: number | null;
}

export interface StockMoveDTO {
  id: string;
  type: MoveType;
  /** Positive in, negative out. */
  qty: number;
  /** PKR paid, for purchases. */
  cost: number;
  supplier: string;
  note: string;
  date: string;
  createdAt: string;
}

export interface RecipeLine {
  itemId: string;
  /** For one dish, in the item's own unit. */
  qty: number;
}
/** What each dish uses, keyed like `basketKey()`: by dish, or by dish and size. */
export type Recipes = Record<string, RecipeLine[]>;

export const isLow = (i: Pick<StockItemDTO, "qty" | "lowAt">) => i.qty <= i.lowAt;
/** Three decimals is a gram in a kilo; it also hides floating point dust. */
export const roundQty = (n: number) => Math.round(n * 1000) / 1000 || 0;
export const formatQty = (n: number, unit: StockUnit) => `${roundQty(n).toLocaleString("en-US", { maximumFractionDigits: 3 })} ${unit}${Math.abs(roundQty(n)) !== 1 && (unit === "piece" || unit === "packet") ? "s" : ""}`;
