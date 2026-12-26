import { Check, CircleX, Undo2 } from "lucide-react";
import {
  ORDER_PROGRESS_STEPS,
  ORDER_STATUS_DESCRIPTIONS,
  ORDER_STATUS_LABELS,
  type OrderStatus,
  type OrderTimelineEvent,
} from "@/modules/orders/order.types";
import { cn, formatDateTime } from "@/lib/utils";

/**
 * Customer-facing order progress: a step tracker for the normal delivery path
 * plus the dated timeline. Hook-free so it renders in Server and Client Components.
 */
export function OrderProgress({ status, timeline }: { status: OrderStatus; timeline: OrderTimelineEvent[] }) {
  const terminal = status === "cancelled" || status === "returned";
  // For a cancelled/returned order, show how far it got before stopping.
  const reached = new Set(timeline.map((e) => e.status));
  const currentIndex = terminal
    ? Math.max(-1, ...ORDER_PROGRESS_STEPS.map((s, i) => (reached.has(s) ? i : -1)))
    : ORDER_PROGRESS_STEPS.indexOf(status as (typeof ORDER_PROGRESS_STEPS)[number]);
  const firstAt = new Map<OrderStatus, string>();
  for (const e of timeline) if (!firstAt.has(e.status)) firstAt.set(e.status, e.at);
  const history = [...timeline].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

  return (
    <div>
      <div className="flex items-start gap-3">
        {terminal ? (
          status === "cancelled" ? (
            <CircleX className="mt-1 size-5 shrink-0 text-danger" aria-hidden="true" strokeWidth={1.4} />
          ) : (
            <Undo2 className="mt-1 size-5 shrink-0 text-silver-300" aria-hidden="true" strokeWidth={1.4} />
          )
        ) : null}
        <div>
          <p className="font-display text-3xl font-medium text-silver-50">{ORDER_STATUS_LABELS[status]}</p>
          <p className="mt-1 text-sm text-silver-400">{ORDER_STATUS_DESCRIPTIONS[status]}</p>
        </div>
      </div>

      <ol className="mt-8 grid grid-cols-5 gap-1" aria-label="Order progress">
        {ORDER_PROGRESS_STEPS.map((step, i) => {
          const done = i <= currentIndex;
          const isCurrent = !terminal && i === currentIndex;
          return (
            <li key={step} className="flex flex-col gap-3" aria-current={isCurrent ? "step" : undefined}>
              <span
                className={cn(
                  "h-0.5 w-full",
                  done ? (terminal ? "bg-silver-500" : "bg-silver-100") : "bg-ink-600",
                )}
                aria-hidden="true"
              />
              <span className="flex items-center gap-1.5">
                {done ? <Check className="size-3 shrink-0 text-silver-200" aria-hidden="true" strokeWidth={2} /> : null}
                <span
                  className={cn(
                    "text-sm",
                    isCurrent ? "font-medium text-silver-50" : done ? "text-silver-300" : "text-silver-600",
                  )}
                >
                  {ORDER_STATUS_LABELS[step]}
                  <span className="sr-only">{done ? " (done)" : " (not yet)"}</span>
                </span>
              </span>
              {firstAt.get(step) ? (
                <time dateTime={firstAt.get(step)} className="hidden text-[0.66rem] text-silver-500 sm:block">
                  {formatDateTime(firstAt.get(step)!)}
                </time>
              ) : null}
            </li>
          );
        })}
      </ol>

      {history.length > 0 ? (
        <details className="group mt-8 border-t border-ink-700 pt-5">
          <summary className="cursor-pointer text-sm text-silver-400 hover:text-silver-100">
            Status history
          </summary>
          <ul className="mt-4 flex flex-col gap-3">
            {history.map((e, i) => (
              <li key={`${e.status}-${e.at}-${i}`} className="flex justify-between gap-4 text-sm">
                <span className="text-silver-200">{ORDER_STATUS_LABELS[e.status]}</span>
                <time dateTime={e.at} className="tabular-nums text-silver-500">
                  {formatDateTime(e.at)}
                </time>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}
