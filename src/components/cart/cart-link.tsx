"use client";

import { ShoppingBag } from "lucide-react";
import { useCart } from "./cart-context";
import { useCartDrawer } from "./cart-drawer";

/** Header bag icon, with the number of items. Opens the slide-in bag. */
export function CartLink() {
  const { count, hydrated } = useCart();
  const { open, isOpen } = useCartDrawer();
  const shown = hydrated ? count : 0;
  return (
    <button
      type="button"
      onClick={() => open()}
      aria-haspopup="dialog"
      aria-expanded={isOpen}
      aria-controls="cart-drawer"
      className="relative inline-flex size-10 items-center justify-center rounded-full text-silver-200 transition-colors hover:bg-ink-900 hover:text-gold-300"
    >
      <ShoppingBag className="size-5" aria-hidden="true" strokeWidth={1.8} />
      {shown > 0 ? (
        <span
          key={shown}
          aria-hidden="true"
          className="badge-pop absolute right-0.5 top-0.5 inline-flex min-w-4 items-center justify-center rounded-full bg-gold-400 px-1 text-[0.6rem] font-bold leading-4 text-noir"
        >
          {shown > 9 ? "9+" : shown}
        </span>
      ) : null}
      <span className="sr-only">Your bag{shown > 0 ? ` (${shown} items)` : ""}</span>
    </button>
  );
}
