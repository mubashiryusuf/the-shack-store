"use client";

/**
 * What the customer has picked, kept in this browser: dish ids and quantities, plus the pickup
 * time if they chose one early. Never prices: those come from the menu each time.
 */
import { useMemo, useSyncExternalStore } from "react";
import { PICKUP_RULES } from "@/modules/pickups/pickup.rules";
import { BASKET_KEY, type Basket } from "./basket-key";

export type { Basket };

const KEY = "the-shack:basket";
const EMPTY = "";
const listeners = new Set<() => void>();
/** Used when storage is blocked, so ordering still works until the page is closed. */
let memory = EMPTY;

function read(): string {
  try {
    return window.localStorage.getItem(KEY) ?? memory;
  } catch {
    return memory;
  }
}

function parse(raw: string): Basket {
  try {
    const data = JSON.parse(raw || "{}") as Partial<Basket>;
    const items = Object.fromEntries(
      Object.entries(data.items ?? {}).filter(([id, n]) => BASKET_KEY.test(id) && Number.isInteger(n) && n > 0 && n <= PICKUP_RULES.maxEach),
    );
    const s = data.slot;
    return { items, slot: s && typeof s.date === "string" && Number.isInteger(s.time) ? { date: s.date, time: s.time } : null };
  } catch {
    return { items: {}, slot: null };
  }
}

function write(next: Basket) {
  memory = JSON.stringify(next);
  try {
    window.localStorage.setItem(KEY, memory);
  } catch {
    // Private mode or full storage: `memory` carries it.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener); // other tabs
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function changeQty(id: string, by: number) {
  const basket = parse(read());
  const room = PICKUP_RULES.maxItems - countItems(basket);
  const qty = Math.min(PICKUP_RULES.maxEach, Math.max(0, (basket.items[id] ?? 0) + Math.min(by, room)));
  const items = { ...basket.items, [id]: qty };
  if (qty === 0) delete items[id];
  write({ ...basket, items });
}

export const setSlot = (slot: Basket["slot"]) => write({ ...parse(read()), slot });
export const clearBasket = () => write({ items: {}, slot: null });
export const countItems = (b: Basket) => Object.values(b.items).reduce((n, q) => n + q, 0);

/** Null on the server and during hydration, so both render the same. */
export function useBasket(): Basket | null {
  const raw = useSyncExternalStore(subscribe, read, () => null);
  return useMemo(() => (raw === null ? null : parse(raw)), [raw]);
}
