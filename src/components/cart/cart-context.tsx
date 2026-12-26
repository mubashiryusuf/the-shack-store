"use client";

import { createContext, useContext, useMemo, useSyncExternalStore } from "react";
import { cartStore, type CartItem } from "./cart-store";

interface CartContextValue {
  items: CartItem[];
  /** Total number of units in the cart. */
  count: number;
  /** False during SSR and the first hydration render; true once localStorage has been read. */
  hydrated: boolean;
  add: typeof cartStore.add;
  setQuantity: typeof cartStore.setQuantity;
  setCustomText: typeof cartStore.setCustomText;
  remove: typeof cartStore.remove;
  clear: typeof cartStore.clear;
}

const CartContext = createContext<CartContextValue | null>(null);

const noopSubscribe = () => () => {};

export function CartProvider({ children }: { children: React.ReactNode }) {
  const items = useSyncExternalStore(cartStore.subscribe, cartStore.getSnapshot, cartStore.getServerSnapshot);
  const hydrated = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      count: items.reduce((sum, i) => sum + i.quantity, 0),
      hydrated,
      add: cartStore.add,
      setQuantity: cartStore.setQuantity,
      setCustomText: cartStore.setCustomText,
      remove: cartStore.remove,
      clear: cartStore.clear,
    }),
    [items, hydrated],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside <CartProvider>");
  return ctx;
}
