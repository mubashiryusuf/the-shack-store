"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Check, MessageCircle } from "lucide-react";
import { BUSINESS, whatsappLink } from "@/content/business";
import { useStoreInfo } from "@/components/business/store-info-provider";
import { cn } from "@/lib/utils";
import { formatPickup } from "@/modules/pickups/pickup.rules";
import { OPEN_STATUSES, PICKUP_STATUS_LABELS, type PickupConfirmationDTO, type PickupStatus } from "@/modules/pickups/pickup.types";
import { ApiClientError, apiClient } from "@/services/api-client";
import { btn } from "@/components/shack/button";
import { Field, FieldError, inputCls } from "./field";
import { readLastOrder, saveLastOrder, type LastOrder } from "./last-order";
import { Ticket } from "./ticket";

const STEPS: PickupStatus[] = ["received", "preparing", "ready", "collected"];

export function OrderTracker() {
  const [reference, setReference] = useState("");
  const info = useStoreInfo();
  const [phone, setPhone] = useState("");
  /** Kept with the phone that found it, so editing the form later can't cancel something else. */
  const [found, setFound] = useState<{ order: PickupConfirmationDTO; own: LastOrder } | null>(null);
  const [errors, setErrors] = useState<{ reference?: string; phone?: string; form?: string }>({});
  const [busy, setBusy] = useState(true);
  const [asking, setAsking] = useState(false);

  const send = useCallback(async (path: "lookup" | "cancel", own: LastOrder) => {
    const { data } = await apiClient.post<PickupConfirmationDTO>(`/pickups/${path}`, own);
    setFound({ order: data, own });
    return data;
  }, []);

  function fail(error: unknown) {
    if (!(error instanceof ApiClientError)) return setErrors({ form: "That didn't work. Check your connection and try again." });
    const f = error.fieldErrors;
    setErrors(f.reference || f.phone ? { reference: f.reference?.[0], phone: f.phone?.[0] } : { form: error.message });
  }

  // Opens straight on the order placed from this phone. A link from WhatsApp names its order;
  // on another phone that fills in the number and only the phone is asked for.
  useEffect(() => {
    const linked = new URLSearchParams(window.location.search).get("order")?.trim().toUpperCase().slice(0, 20) ?? "";
    Promise.resolve(readLastOrder())
      .then((last) => {
        if (last && (!linked || last.reference === linked)) return send("lookup", last);
        if (linked) setReference(linked);
        return null;
      })
      .catch((error: unknown) => {
        if (error instanceof ApiClientError && error.status === 404) saveLastOrder(null);
      })
      .finally(() => setBusy(false));
  }, [send]);

  const order = found?.order;
  const open = order ? OPEN_STATUSES.includes(order.status) : false;
  useEffect(() => {
    if (!found || !open) return;
    const refresh = () => {
      if (document.visibilityState === "visible") send("lookup", found.own).catch(() => {}); // keep showing the last answer
    };
    const timer = window.setInterval(refresh, 20_000);
    document.addEventListener("visibilitychange", refresh); // at once when they come back from WhatsApp
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [found, open, send]);

  async function run(path: "lookup" | "cancel", own: LastOrder) {
    if (busy) return;
    setBusy(true);
    setErrors({});
    try {
      await send(path, own);
      setAsking(false);
      if (path === "lookup") saveLastOrder(own);
    } catch (error) {
      fail(error);
      if (path === "cancel") send("lookup", own).catch(() => {}); // the kitchen may just have started
    } finally {
      setBusy(false);
    }
  }

  if (busy && !order && !reference) return <p className="min-h-80 text-lg">Looking for your order…</p>;

  if (!order || !found) {
    return (
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          void run("lookup", { reference, phone });
        }}
        noValidate
        className="grid max-w-xl gap-6"
      >
        <Field id="reference" label="Order number" error={errors.reference}>
          <input id="reference" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="TS-7K2M9QXA" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={20} aria-invalid={!!errors.reference} aria-describedby="reference-error" className={cn(inputCls, "h-14 uppercase")} />
        </Field>
        <Field id="phone" label="Phone you ordered with" error={errors.phone}>
          <input id="phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" maxLength={24} placeholder="0300 1234567" aria-invalid={!!errors.phone} aria-describedby="phone-error" className={cn(inputCls, "h-14")} />
        </Field>
        <button type="submit" disabled={busy} className={btn("hot", "h-14 px-8 text-lg sm:justify-self-start")}>
          {busy ? "Looking…" : "Find my order"}
        </button>
        <FieldError id="lookup-error" message={errors.form} />
      </form>
    );
  }

  const at = STEPS.indexOf(order.status);
  return (
    <div className="grid gap-14 lg:grid-cols-2 lg:gap-20">
      <div>
        <h2 aria-live="polite" className="display text-[clamp(2.5rem,6vw,4.75rem)] text-silver-50">
          {PICKUP_STATUS_LABELS[order.status]}
        </h2>
        <p className="mt-4 text-lg leading-relaxed">
          {order.status === "ready"
            ? `Your food is at the counter: ${info.address}.`
            : open
              ? `Collect it ${formatPickup(order.date, order.time)}. This page updates by itself.`
              : order.status === "collected"
                ? "Enjoy it. See you next time."
                : "Nothing to pay. You can order again any time."}
        </p>
        {at >= 0 ? (
          <ol className="mt-10 grid gap-0">
            {STEPS.map((s, i) => (
              <li key={s} aria-current={i === at ? "step" : undefined} className="relative flex items-center gap-5 pb-8 last:pb-0">
                {i < STEPS.length - 1 ? <span aria-hidden="true" className={cn("absolute top-9 left-[1.0625rem] h-full w-0.5", i < at ? "bg-glow" : "bg-ink-700")} /> : null}
                <span aria-hidden="true" className={cn("relative grid size-9 shrink-0 place-items-center rounded-full", i <= at ? "bg-glow text-night" : "bg-ink-800", i === at && open && "status-live")}>
                  {i <= at ? <Check className="size-5" strokeWidth={3} /> : null}
                </span>
                <span className={cn("text-xl", i <= at ? "font-bold text-silver-50" : "text-silver-400")}>{PICKUP_STATUS_LABELS[s]}</span>
              </li>
            ))}
          </ol>
        ) : null}
        <div className="mt-10 flex flex-wrap gap-4">
          {asking && order.canCancel ? (
            <div>
              <p className="text-lg font-bold text-silver-50">Cancel this order? This can&apos;t be undone.</p>
              <div className="mt-4 flex flex-wrap gap-4">
                <button type="button" disabled={busy} onClick={() => void run("cancel", found.own)} className={btn("hot", "h-13 px-7")}>
                  {busy ? "Cancelling…" : "Cancel order"}
                </button>
                <button type="button" disabled={busy} onClick={() => setAsking(false)} className={btn("glass", "h-13 px-7")}>
                  Keep my order
                </button>
              </div>
            </div>
          ) : (
            <>
              {open ? (
                <a href={info.telHref} className={btn("hot", "h-13 px-7")}>
                  Call {info.phone}
                </a>
              ) : (
                <Link href="/menu" className={btn("hot", "h-13 px-7")}>
                  Order again
                </Link>
              )}
              {open ? (
                <a href={whatsappLink(info, `Hi ${BUSINESS.name}, about my order ${order.reference} for ${formatPickup(order.date, order.time)}, name ${order.name}:`)} target="_blank" rel="noopener noreferrer" data-wa="track" className={btn("whatsapp", "h-13 px-7")}>
                  <MessageCircle className="size-5" aria-hidden="true" />
                  WhatsApp us
                  <span className="sr-only"> about this order (opens in a new tab)</span>
                </a>
              ) : null}
              {order.canCancel ? (
                <button type="button" onClick={() => setAsking(true)} className={btn("glass", "h-13 px-7")}>
                  Cancel order
                </button>
              ) : null}
            </>
          )}
        </div>
        <FieldError id="order-error" message={errors.form} className="mt-4" />
        <button
          type="button"
          onClick={() => {
            saveLastOrder(null);
            setErrors({});
            setAsking(false);
            setFound(null);
          }}
          className="mt-6 min-h-11 font-semibold underline underline-offset-4"
        >
          Look up a different order
        </button>
      </div>
      <div className="self-start">
        <Ticket order={order} />
      </div>
    </div>
  );
}
