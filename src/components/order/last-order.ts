"use client";

/** The latest order placed from this browser, so My order can open straight on it. */
export interface LastOrder {
  reference: string;
  phone: string;
}

const KEY = "the-shack:last-order";

export function saveLastOrder(order: LastOrder | null) {
  try {
    if (order) window.localStorage.setItem(KEY, JSON.stringify(order));
    else window.localStorage.removeItem(KEY);
  } catch {
    // Storage blocked: the customer types the number in instead.
  }
}

export function readLastOrder(): LastOrder | null {
  try {
    const o = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as Partial<LastOrder> | null;
    return o && typeof o.reference === "string" && typeof o.phone === "string" ? { reference: o.reference, phone: o.phone } : null;
  } catch {
    return null;
  }
}
