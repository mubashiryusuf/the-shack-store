"use client";

import { useRouter } from "next/navigation";
import type { PickupDay } from "@/modules/pickups/pickup.types";
import { countItems, setSlot, useBasket } from "./basket";

/** Homepage: the next free pickup times. Choosing one keeps it for the order. */
export function PickupRail({ day }: { day: PickupDay }) {
  const router = useRouter();
  const basket = useBasket();
  const free = day.slots.filter((s) => s.available).slice(0, 8);
  const chosen = basket?.slot?.date === day.date ? basket.slot.time : null;

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {free.map((s, i) => (
        <button
          key={s.time}
          type="button"
          onClick={() => {
            setSlot({ date: day.date, time: s.time });
            router.push(basket && countItems(basket) > 0 ? "/order" : "/menu");
          }}
          aria-pressed={chosen === s.time}
          className="press flex h-24 flex-col justify-between rounded-3xl bg-night p-4 text-left text-white [--focus:#0e0720] hover:bg-plum aria-pressed:bg-white aria-pressed:text-night"
        >
          <span className="text-sm">{chosen === s.time ? "Your time" : i === 0 ? "Soonest" : "Collect at"}</span>
          <span className="display display-slim text-2xl tabular-nums">{s.label}</span>
        </button>
      ))}
    </div>
  );
}
