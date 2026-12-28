"use client";

import Image from "next/image";
import type { FoodPhoto } from "@/content/food";
import { cn, formatPrice } from "@/lib/utils";
import type { OrderDish } from "@/components/order/dish";
import { OptionPicker, useDishChoice } from "@/components/order/option-picker";
import { QtyControl } from "@/components/order/qty-control";

export interface StackedDeal {
  dish: OrderDish;
  cut: FoodPhoto | null;
}

const TONES = ["bg-plum text-white [--focus:#fff]", "bg-ember text-white [--focus:#fff]", "bg-flame text-night [--focus:#0e0720]", "bg-glow text-night [--focus:#0e0720]"];

/** Deals as a deck: each card sticks and the next one slides over it while it sinks back (shack.css). */
export function DealStack({ deals }: { deals: StackedDeal[] }) {
  return (
    <ul className="deal-stack">
      {deals.map(({ dish, cut }, i) => (
        <DealCard key={dish.id} dish={dish} cut={cut} index={i} />
      ))}
    </ul>
  );
}

function DealCard({ dish, cut, index }: StackedDeal & { index: number }) {
  const choice = useDishChoice(dish);
  return (
    <li className="deal-slot" style={{ "--i": index } as React.CSSProperties}>
      <article data-dish className={cn("deal-card relative isolate grid overflow-hidden rounded-[2.5rem] p-7 sm:p-10 lg:grid-cols-[1.05fr_1fr] lg:p-14", TONES[index % TONES.length])}>
        <div className="flex flex-col items-start">
          <h3 className="display text-[clamp(2.25rem,5.4vw,5rem)]">{dish.name}</h3>
          <ul className="mt-5 grid gap-1 text-lg font-medium lg:mt-7">
            {dish.description.split(", ").map((item) => (
              <li key={item}>{item.charAt(0).toUpperCase() + item.slice(1)}</li>
            ))}
          </ul>
          <OptionPicker dish={dish} value={choice.option?.sku} onChange={choice.setPicked} className="mt-5" />
          <div className="mt-auto flex flex-wrap items-center gap-x-7 gap-y-4 pt-7">
            <p className="display display-slim text-5xl tabular-nums sm:text-6xl">{formatPrice(choice.price)}</p>
            <QtyControl id={choice.key} name={choice.name} soldOut={choice.soldOut} big tone="dark" />
          </div>
        </div>
        {cut ? (
          <div className="relative max-lg:order-first max-lg:mb-6 max-lg:h-48 sm:max-lg:h-64">
            <Image src={cut.src} alt="" width={cut.width} height={cut.height} sizes="(min-width: 1024px) 44vw, 90vw" className="deal-photo size-full object-contain lg:absolute lg:inset-0" />
          </div>
        ) : dish.image ? (
          <div className="relative overflow-hidden rounded-[2rem] max-lg:order-first max-lg:mb-6 max-lg:h-56 sm:max-lg:h-72">
            <Image src={dish.image} alt="" fill sizes="(min-width: 1024px) 44vw, 90vw" className="object-cover" />
          </div>
        ) : null}
      </article>
    </li>
  );
}
