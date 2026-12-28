"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { cn, formatPrice } from "@/lib/utils";
import { formatDay } from "@/modules/pickups/pickup.rules";

/** Sales per day. Point at a bar, or use the arrow keys, for its figures. */
export function SalesChart({ days }: { days: { date: string; sales: number; orders: number }[] }) {
  const [at, setAt] = useState<number | null>(null);
  const max = Math.max(1, ...days.map((d) => d.sales));
  const best = days.reduce((a, b) => (b.sales > a.sales ? b : a));
  const day = at === null ? null : days[at];

  function point(e: PointerEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    setAt(Math.min(days.length - 1, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * days.length))));
  }
  function key(e: KeyboardEvent) {
    const last = days.length - 1;
    const next = { ArrowRight: Math.min(last, (at ?? -1) + 1), ArrowLeft: Math.max(0, (at ?? days.length) - 1), Home: 0, End: last }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setAt(next);
  }

  return (
    <figure>
      <figcaption className="flex min-h-10 flex-wrap items-baseline justify-between gap-x-4 text-sm text-neutral-600" aria-live="polite">
        {day ? (
          <>
            <span>{formatDay(day.date)}</span>
            <span className="tabular-nums">
              <span className="text-lg font-semibold text-neutral-900">{formatPrice(day.sales)}</span>, {day.orders} {day.orders === 1 ? "order" : "orders"}
            </span>
          </>
        ) : (
          <span>
            Best day: {formatDay(best.date)}, {formatPrice(best.sales)}
          </span>
        )}
      </figcaption>
      <div
        tabIndex={0}
        role="group"
        aria-label={`Sales per day, ${days.length} days. Use the arrow keys to read each day.`}
        onPointerMove={point}
        onPointerDown={point}
        onPointerLeave={() => setAt(null)}
        onKeyDown={key}
        onBlur={() => setAt(null)}
        className="mt-2 flex h-48 touch-pan-y items-end rounded-lg border-b border-neutral-300 focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:outline-none"
      >
        {days.map((d, i) => (
          <span key={d.date} className={cn("flex h-full flex-1 items-end", days.length <= 62 && "px-[1px] sm:px-0.5")} aria-hidden="true">
            <span
              className={cn("pos-bar block w-full max-w-10 rounded-t transition-colors", days.length <= 14 && "mx-auto", i === at ? "bg-cyan-400" : "bg-violet-500")}
              style={{ height: `${(d.sales / max) * 100}%`, animationDelay: `${Math.min(i * 12, 360)}ms` }}
            />
          </span>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-xs text-neutral-600" aria-hidden="true">
        <span>{formatDay(days[0].date, "short")}</span>
        <span>{formatDay(days[days.length - 1].date, "short")}</span>
      </div>
    </figure>
  );
}
