"use client";

import { Banknote, Clock, CreditCard, Smartphone } from "lucide-react";
import { cn, formatPrice } from "@/lib/utils";
import { PAY_METHODS, PAY_METHOD_LABELS, type PayMethod } from "@/modules/pickups/pickup.types";
import type { PaymentInput } from "@/modules/pickups/pickup.validation";
import { Button, Field, Input, describedBy } from "./ui";

export interface PaymentChoice {
  method: PayMethod | "later";
  /** As typed. Empty = the exact amount. */
  received: string;
}

const ICONS = { cash: Banknote, easypaisa: Smartphone, jazzcash: Smartphone, card: CreditCard, later: Clock };
const NOTES = [500, 1000, 5000];

export function paymentInput({ method, received }: PaymentChoice): PaymentInput | null {
  return method === "later" ? null : { method, received: method === "cash" && received ? Number(received) : null };
}

/** Change to give back, or null when nothing was typed or it isn't enough. */
export function changeDue({ method, received }: PaymentChoice, total: number): number | null {
  return method === "cash" && received !== "" && Number(received) >= total ? Number(received) - total : null;
}

/** How they pay, and for cash what they handed over. */
export function PaymentFields({ id, total, value, onChange, allowLater = false, error }: { id: string; total: number; value: PaymentChoice; onChange: (v: PaymentChoice) => void; allowLater?: boolean; error?: string }) {
  const change = changeDue(value, total);
  const short = value.method === "cash" && value.received !== "" && change === null;
  const problem = error ?? (short ? `${formatPrice(total - Number(value.received))} short` : undefined);
  return (
    <div className="space-y-3">
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-neutral-800">Payment</legend>
        <div className="grid grid-cols-3 gap-2">
          {[...PAY_METHODS, ...(allowLater ? (["later"] as const) : [])].map((m) => {
            const Icon = ICONS[m];
            return (
              <label
                key={m}
                className={cn(
                  "flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2 text-xs font-medium transition-colors has-focus-visible:ring-2 has-focus-visible:ring-violet-500",
                  value.method === m ? "border-violet-500 bg-violet-500/15 text-neutral-900" : "border-neutral-200 text-neutral-600 hover:border-neutral-300 hover:text-neutral-900",
                )}
              >
                <input type="radio" name={`${id}-method`} value={m} checked={value.method === m} onChange={() => onChange({ ...value, method: m })} className="sr-only" />
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                {m === "later" ? "Pay later" : PAY_METHOD_LABELS[m]}
              </label>
            );
          })}
        </div>
      </fieldset>
      {value.method === "cash" ? (
        <Field id={`${id}-received`} label="Cash received" error={problem} aside={change !== null ? <span className="text-sm font-semibold text-emerald-700 tabular-nums" aria-live="polite">Give back {formatPrice(change)}</span> : null}>
          <div className="flex gap-2">
            <Input
              id={`${id}-received`}
              inputMode="numeric"
              autoComplete="off"
              placeholder="Exact amount"
              value={value.received}
              invalid={!!problem}
              aria-describedby={describedBy(`${id}-received`, problem)}
              onChange={(e) => onChange({ ...value, received: e.target.value.replace(/\D/g, "").slice(0, 8) })}
              className="tabular-nums"
            />
            {NOTES.map((n) => (
              <Button key={n} variant="outline" className="px-2.5! tabular-nums" aria-label={`Received ${formatPrice(n)}`} onClick={() => onChange({ ...value, received: String(n) })}>
                {n}
              </Button>
            ))}
          </div>
        </Field>
      ) : null}
    </div>
  );
}
