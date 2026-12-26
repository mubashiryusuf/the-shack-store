"use client";

import { useId, useState } from "react";
import { cn, formatPrice } from "@/lib/utils";
import { basketKey } from "./basket-key";
import type { OrderDish } from "./dish";

/** The chosen size or flavour of one dish, with its price and basket key. */
export function useDishChoice(dish: Pick<OrderDish, "id" | "name" | "price" | "soldOut" | "options">) {
  const [picked, setPicked] = useState<string | null>(null);
  const option = dish.options.find((o) => o.sku === picked) ?? dish.options.find((o) => !o.soldOut) ?? dish.options[0];
  return {
    option,
    setPicked,
    key: basketKey(dish.id, option?.sku),
    name: option ? `${dish.name}, ${option.name}` : dish.name,
    price: option?.price ?? dish.price,
    soldOut: dish.soldOut || (option?.soldOut ?? false),
  };
}

export function OptionPicker({ dish, value, onChange, className }: { dish: Pick<OrderDish, "name" | "options">; value: string | undefined; onChange: (sku: string) => void; className?: string }) {
  const name = useId();
  if (dish.options.length === 0) return null;
  const samePrice = new Set(dish.options.map((o) => o.price)).size === 1;
  return (
    <fieldset className={cn("min-w-0", className)}>
      <legend className="sr-only">Choose for {dish.name}</legend>
      <div className="flex flex-wrap gap-2">
        {dish.options.map((o) => (
          <label key={o.sku} className="pick">
            <input type="radio" name={name} value={o.sku} checked={o.sku === value} disabled={o.soldOut} onChange={() => onChange(o.sku)} />
            <span className="min-h-11 px-4 text-sm font-semibold">
              {o.name}
              {samePrice ? null : <span className="sr-only">, {formatPrice(o.price)}</span>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
