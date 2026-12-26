"use client";

import { useRef, useState, type FormEvent } from "react";
import { Banknote, LoaderCircle, Search } from "lucide-react";
import { trackOrderSchema } from "@/modules/orders/order.validation";
import { PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS, type OrderTrackingDTO } from "@/modules/orders/order.types";
import { apiClient } from "@/services/api-client";
import { formatDateTime } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Field, fieldDescribedBy } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { zodIssuesToErrors } from "@/lib/form-errors";
import { FormAlert, apiErrorMessage, type Errors } from "./form-utils";
import { OrderItems } from "@/components/orders/order-items";
import { OrderProgress } from "@/components/orders/order-progress";

export function TrackOrderForm({ initialOrderNumber = "" }: { initialOrderNumber?: string }) {
  const [values, setValues] = useState({ orderNumber: initialOrderNumber, phone: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [order, setOrder] = useState<OrderTrackingDTO | null>(null);
  const resultRef = useRef<HTMLElement>(null);

  const set = (name: keyof typeof values) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setValues((v) => ({ ...v, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    setFormError(null);
    const parsed = trackOrderSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(zodIssuesToErrors(parsed.error.issues));
      return;
    }
    setErrors({});
    setPending(true);
    try {
      const { data } = await apiClient.post<OrderTrackingDTO>("/orders/track", parsed.data);
      setOrder(data);
      requestAnimationFrame(() => resultRef.current?.focus());
    } catch (error) {
      setOrder(null);
      const { fields, message } = apiErrorMessage(error, "We could not look up your order. Please try again.");
      setErrors(fields);
      setFormError(message);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-14">
      <form onSubmit={onSubmit} noValidate className="border border-ink-600 bg-ink-900 p-6 sm:p-10">
        <FormAlert message={formError} />
        <fieldset disabled={pending} className="grid min-w-0 gap-6 sm:grid-cols-2">
          <Field id="tr-orderNumber" label="Order number" required error={errors.orderNumber} hint="e.g. TS-261114-AB12C">
            <Input
              id="tr-orderNumber"
              name="orderNumber"
              required
              maxLength={20}
              autoCapitalize="characters"
              spellCheck={false}
              value={values.orderNumber}
              onChange={set("orderNumber")}
              invalid={Boolean(errors.orderNumber)}
              aria-describedby={fieldDescribedBy("tr-orderNumber", errors.orderNumber, "e.g. TS-261114-AB12C")}
              className="uppercase"
            />
          </Field>
          <Field id="tr-phone" label="Phone used at checkout" required error={errors.phone} hint="e.g. 03001234567">
            <Input
              id="tr-phone"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              required
              maxLength={20}
              value={values.phone}
              onChange={set("phone")}
              invalid={Boolean(errors.phone)}
              aria-describedby={fieldDescribedBy("tr-phone", errors.phone, "e.g. 03001234567")}
            />
          </Field>
          <div className="sm:col-span-2">
            <Button type="submit" size="lg">
              {pending ? (
                <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" strokeWidth={1.5} />
              ) : (
                <Search className="size-4" aria-hidden="true" strokeWidth={1.5} />
              )}
              {pending ? "Looking up…" : "Track order"}
            </Button>
          </div>
        </fieldset>
      </form>

      {order ? (
        <section
          ref={resultRef}
          tabIndex={-1}
          aria-labelledby="track-result-heading"
          className="border border-ink-600 bg-ink-900 p-6 focus:outline-none sm:p-10"
        >
          <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
            <h2 id="track-result-heading" className="font-mono text-sm tracking-[0.12em] text-silver-300">
              {order.orderNumber}
            </h2>
            <p className="text-xs text-silver-500">
              Placed <time dateTime={order.createdAt}>{formatDateTime(order.createdAt)}</time> · Delivering to {order.city}
            </p>
          </div>
          <div className="mt-6">
            <OrderProgress status={order.orderStatus} timeline={order.timeline} />
          </div>
          <div className="mt-10">
            <OrderItems order={order} />
          </div>
          <p className="mt-6 flex items-center gap-2 text-sm text-silver-400">
            <Banknote className="size-4" aria-hidden="true" strokeWidth={1.3} />
            {PAYMENT_METHOD_LABELS[order.paymentMethod]} · {PAYMENT_STATUS_LABELS[order.paymentStatus]}
          </p>
        </section>
      ) : null}
    </div>
  );
}
