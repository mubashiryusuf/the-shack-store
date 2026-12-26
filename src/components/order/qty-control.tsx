"use client";

import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { btn } from "@/components/shack/button";
import { PICKUP_RULES } from "@/modules/pickups/pickup.rules";
import { flyToBasket } from "./fly-to-basket";
import { changeQty, countItems, useBasket } from "./basket";

/** "Add" until the dish is in the basket, then minus / count / plus. */
export function QtyControl({ id, name, soldOut = false, big = false, tone = "hot", className }: { id: string; name: string; soldOut?: boolean; big?: boolean; tone?: "hot" | "dark"; className?: string }) {
  const basket = useBasket();
  const qty = basket?.items[id] ?? 0;
  const full = basket ? countItems(basket) >= PICKUP_RULES.maxItems : false;
  const size = big ? "h-13 px-8 text-lg" : "h-11 px-6";

  if (soldOut && qty === 0) return <p className={cn("flex min-h-11 items-center font-semibold", className)}>Sold out</p>;
  if (qty === 0) {
    return (
      <button
        type="button"
        onClick={(e) => {
          changeQty(id, 1);
          flyToBasket(e.currentTarget);
        }}
        disabled={!basket || full}
        className={btn(tone, cn(size, className))}
      >
        Add<span className="sr-only"> {name}</span>
      </button>
    );
  }
  const step = big ? "size-13" : "size-11";
  return (
    <div className={cn("inline-flex items-center rounded-full bg-night ring-1 ring-white/30", className)} role="group" aria-label={`${name} quantity`}>
      <button type="button" onClick={() => changeQty(id, -1)} aria-label={`One fewer ${name}`} className={btn("dark", step)}>
        <Minus className="size-4.5" aria-hidden="true" strokeWidth={2.6} />
      </button>
      <span aria-live="polite" className="w-8 text-center text-lg font-bold text-white tabular-nums">
        <span key={qty} className="qty-bump inline-block">
          {qty}
        </span>
      </span>
      <button type="button" onClick={() => changeQty(id, 1)} disabled={soldOut || full || qty >= PICKUP_RULES.maxEach} aria-label={`One more ${name}`} className={btn("dark", step)}>
        <Plus className="size-4.5" aria-hidden="true" strokeWidth={2.6} />
      </button>
    </div>
  );
}
