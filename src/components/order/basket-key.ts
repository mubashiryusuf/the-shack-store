export interface Basket {
  /** Quantity by dish, or by dish and option for dishes with sizes. */
  items: Record<string, number>;
  slot: { date: string; time: number } | null;
}

export const BASKET_KEY = /^[a-f\d]{24}(:[^:\s]{1,60})?$/i;
export const basketKey = (id: string, option?: string) => (option ? `${id}:${option}` : id);
