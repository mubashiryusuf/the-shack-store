import { cn, formatPrice } from "@/lib/utils";
import { formatPickup } from "@/modules/pickups/pickup.rules";
import type { PickupConfirmationDTO } from "@/modules/pickups/pickup.types";

/** The order as a printed kitchen ticket. */
export function Ticket({ order, print = false }: { order: PickupConfirmationDTO; print?: boolean }) {
  return (
    <div className={cn("ticket bg-glow px-6 pt-7 text-night sm:px-9", print && "ticket-print")}>
      <p className="font-semibold">Order number</p>
      <p className="display display-slim mt-1 text-[clamp(1.9rem,8vw,3rem)] break-all select-all">{order.reference}</p>
      <dl className="mt-5 grid gap-1 text-lg">
        <div className="flex justify-between gap-6">
          <dt>Collect</dt>
          <dd className="text-right font-bold">{formatPickup(order.date, order.time)}</dd>
        </div>
        <div className="flex justify-between gap-6">
          <dt>Name</dt>
          <dd className="text-right font-bold break-words">{order.name}</dd>
        </div>
      </dl>
      <ul className="mt-5 border-t-2 border-dashed border-night pt-4 text-lg">
        {order.items.map((i) => (
          <li key={i.name} className="flex justify-between gap-6 py-1">
            <span>
              <span className="font-bold tabular-nums">{i.qty} x</span> {i.name}
            </span>
            <span className="tabular-nums">{formatPrice(i.price * i.qty)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 flex justify-between border-t-2 border-dashed border-night pt-4 text-2xl font-bold">
        <span>Pay at the counter</span>
        <span className="tabular-nums">{formatPrice(order.total)}</span>
      </p>
    </div>
  );
}
