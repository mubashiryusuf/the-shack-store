"use client";

import { trackPurchase } from "@/lib/analytics";
import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { flushSync } from "react-dom";
import {
  ArrowRight,
  Check,
  ChevronDown,
  CircleExclamationPoint,
  Download,
  Landmark,
  LoaderCircle,
  Lock,
  MessageCircle,
  ShoppingBag,
  Smartphone,
  UserRound,
} from "lucide-react";
import { z } from "zod";
import { checkoutCustomerSchema } from "@/modules/orders/order.validation";
import type { CheckoutPaymentMethod, OrderConfirmationDTO, PaymentPlan, PlanQuote } from "@/modules/orders/order.types";
import type { PaymentAccount } from "@/modules/settings/settings.types";
import { apiClient, ApiClientError } from "@/services/api-client";
import { useStoreInfo } from "@/components/business/store-info-provider";
import { whatsappLink } from "@/content/business";
import { Button, buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, fieldDescribedBy } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useCart } from "@/components/cart/cart-context";
import { toLineInput, useCartPricing } from "@/components/cart/use-cart-pricing";
import { FileUploadField, type UploadedFile } from "@/components/orders/file-upload-field";
import { TrustBadges } from "@/components/orders/trust-badges";
import { cn, formatPrice } from "@/lib/utils";
import { CheckoutSummary } from "./checkout-summary";
import { LAST_ORDER_KEY, MAJOR_CITIES, OTHER_CITY } from "./constants";

const FIELDS = [
  "customerName",
  "phone",
  "email",
  "city",
  "shippingAddress",
  "landmark",
  "customerNote",
  "paymentMethod",
  "receiptKey",
  "transactionRef",
] as const;
type FieldName = (typeof FIELDS)[number];
type TextField = "customerName" | "phone" | "email" | "city" | "shippingAddress" | "landmark" | "customerNote" | "transactionRef";
type Values = Record<TextField, string>;
type Errors = Partial<Record<FieldName, string>>;

/** Fields collected in step 1. */
const DETAIL_FIELDS: readonly FieldName[] = ["customerName", "phone", "email", "city", "shippingAddress", "landmark", "customerNote"];

type Step = 1 | 2;
const STEPS: { n: Step; label: string; title: string }[] = [
  { n: 1, label: "Details", title: "Your details" },
  { n: 2, label: "Scan & pay", title: "Scan & pay" },
];

const INITIAL: Values = {
  customerName: "",
  phone: "",
  email: "",
  city: "",
  shippingAddress: "",
  landmark: "",
  customerNote: "",
  transactionRef: "",
};

/** Where the browser focuses for each field with an error. */
const FOCUS_ID: Partial<Record<FieldName, string>> = { city: "co-cityChoice", receiptKey: "co-receipt", paymentMethod: "co-method-first" };

const PLAN_TITLE: Record<PaymentPlan, string> = { full: "Pay 100%", partial: "Pay 50%" };

function newIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  // Fallback for non-secure contexts (e.g. testing over plain HTTP on a LAN).
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("").replace(/^(.{8})(.{4})(.{4})(.{4})/, "$1-$2-$3-$4-");
}

function pickFieldErrors(fieldErrors: Record<string, string[] | undefined>): Errors {
  const out: Errors = {};
  for (const f of FIELDS) {
    const msg = fieldErrors[f]?.[0];
    if (msg) out[f] = msg;
  }
  return out;
}

/** Saved details of the signed-in customer used to pre-fill the form (null for guests). */
export interface CheckoutPrefill {
  name: string;
  email: string;
  phone: string;
  shippingAddress: string;
  city: string;
  province: string;
  postalCode: string;
}

function initialValues(prefill: CheckoutPrefill | null): Values {
  if (!prefill) return INITIAL;
  return { ...INITIAL, customerName: prefill.name, phone: prefill.phone, email: prefill.email, shippingAddress: prefill.shippingAddress, city: prefill.city };
}

const METHOD_ICON: Record<CheckoutPaymentMethod, typeof Landmark> = {
  bank_transfer: Landmark,
  easypaisa: Smartphone,
  jazzcash: Smartphone,
};

/** After a state change, bring an element into view and focus it (once it is no longer hidden). */
function revealAndFocus(id: string, block: ScrollLogicalPosition = "center") {
  requestAnimationFrame(() => {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block });
    window.setTimeout(() => el.focus({ preventScroll: true }), 300);
  });
}

interface CheckoutViewProps {
  taxLabel: string;
  prefill?: CheckoutPrefill | null;
  /** Payment accounts that have a QR code uploaded by the admin. */
  accounts: PaymentAccount[];
}

export function CheckoutView(props: CheckoutViewProps) {
  return (
      <CheckoutForm {...props} />
  );
}

function CheckoutForm({ taxLabel, prefill = null, accounts }: CheckoutViewProps) {
  const router = useRouter();
  const { items, hydrated, clear, setQuantity, remove } = useCart();
  const { pricing, loading, error: pricingError, linesById, refresh } = useCartPricing(items, hydrated);

  const [step, setStep] = useState<Step>(1);
  /** Furthest step the customer has reached; earlier steps show a summary with "Edit". */
  const [reached, setReached] = useState<Step>(1);
  const [values, setValues] = useState<Values>(() => initialValues(prefill));
  const [cityChoice, setCityChoice] = useState<string>(() =>
    !prefill?.city ? "" : (MAJOR_CITIES as readonly string[]).includes(prefill.city) ? prefill.city : OTHER_CITY,
  );
  const [plan, setPlan] = useState<PaymentPlan>("full");
  // The first account is pre-selected; the customer just switches tabs if they pay another way.
  const [method, setMethod] = useState<CheckoutPaymentMethod | null>(accounts[0]?.method ?? null);
  const [receipt, setReceipt] = useState<UploadedFile | null>(null);
  const [uploading, setUploading] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<string | null>(null);
  /** One idempotency key per checkout form mount, created on first submit and reused for retries. */
  const idempotencyKeyRef = useRef<string | null>(null);
  /** Payload the current key was issued for. */
  const attemptSignatureRef = useRef<string | null>(null);
  const formErrorRef = useRef<HTMLDivElement>(null);

  if (placedOrder) {
    return (
      <div role="status" className="flex flex-col items-center gap-4 py-24 text-center">
        <LoaderCircle className="size-6 text-silver-300 motion-safe:animate-spin" aria-hidden="true" strokeWidth={1.2} />
        <p className="font-display text-3xl font-medium text-silver-50">Order {placedOrder} placed</p>
        <p className="text-sm text-silver-400">Taking you to your confirmation…</p>
      </div>
    );
  }

  if (!hydrated) {
    return (
      <div className="grid gap-10 lg:grid-cols-12" aria-busy="true">
        <div className="flex flex-col gap-4 lg:col-span-7">
          <Skeleton className="h-10 w-full" />
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
        <Skeleton className="hidden h-96 lg:col-span-5 lg:block" />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <EmptyState
        title="Your bag is empty"
        description="Add a product to your bag to check out."
        action={
          <Link href="/menu" className={buttonClasses({ size: "lg" })}>
            Shop Collection
          </Link>
        }
      />
    );
  }

  const currency = pricing?.currency ?? "PKR";
  const quote: PlanQuote | null = pricing ? pricing.plans[plan] : null;
  const noAccounts = accounts.length === 0;
  const blocked = loading || !pricing || Boolean(pricingError) || pricing.hasIssues || noAccounts;
  const selectedAccount = accounts.find((a) => a.method === method) ?? null;
  const money = (n: number) => formatPrice(n, currency);

  const clearError = (name: FieldName) => {
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const update = (name: TextField) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const value = e.target.value;
    setValues((v) => ({ ...v, [name]: value }));
    clearError(name);
  };

  const goTo = (n: Step) => {
    setStep(n);
    setReached((r) => (n > r ? n : r));
    setFormError(null);
    revealAndFocus(`co-step-${n}-title`, "start");
  };

  /** Opens the step holding the first error and focuses that field. */
  const focusFirstError = (errs: Errors) => {
    const first = FIELDS.find((f) => errs[f]);
    if (!first) return;
    const target: Step = DETAIL_FIELDS.includes(first) ? 1 : 2;
    if (step !== target) setStep(target);
    revealAndFocus(FOCUS_ID[first] ?? `co-${first}`);
  };

  const validateDetails = () => {
    const errs: Errors = {};
    const parsed = checkoutCustomerSchema.safeParse({ ...values, province: "", postalCode: "" });
    if (!parsed.success) Object.assign(errs, pickFieldErrors(z.flattenError(parsed.error).fieldErrors as Record<string, string[] | undefined>));
    if (!cityChoice) errs.city = "Please choose your city";
    return { errs, data: parsed.success ? parsed.data : null };
  };

  const continueFromDetails = () => {
    const { errs } = validateDetails();
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      focusFirstError(errs);
      return;
    }
    setErrors({});
    goTo(2);
  };

  /** Jump to a step from the progress bar or an "Edit" button; moving past step 1 needs valid details. */
  const selectStep = (n: Step) => {
    if (n > 1 && step === 1) return continueFromDetails();
    goTo(n);
  };

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    // Enter in an earlier step moves the customer forward instead of placing the order.
    if (step === 1) return continueFromDetails();
    setFormError(null);

    const { errs, data } = validateDetails();
    if (!method) errs.paymentMethod = "Choose the account you paid to";
    if (!receipt) errs.receiptKey = uploading ? "Please wait for your screenshot to finish uploading" : "Please upload your payment screenshot or receipt";
    if (Object.keys(errs).length > 0 || !data || !method || !receipt) {
      setErrors(errs);
      focusFirstError(errs);
      return;
    }
    setErrors({});

    if (blocked) {
      setFormError(
        noAccounts
          ? "Online payment details are not available right now. Please order on WhatsApp."
          : pricing?.hasIssues
            ? "Some items in your bag need attention. Please review your order summary."
            : "Your order total is still being calculated. Please try again in a moment.",
      );
      requestAnimationFrame(() => formErrorRef.current?.focus());
      return;
    }

    const payload = {
      ...data,
      items: items.map(toLineInput),
      paymentPlan: plan,
      paymentMethod: method,
      receiptKey: receipt.key,
      transactionRef: values.transactionRef,
    };
    // Reuse the key only for an identical retry; any change to the bag or details
    // is a new order attempt and must not be answered with an earlier order.
    const signature = JSON.stringify(payload);
    if (!idempotencyKeyRef.current || attemptSignatureRef.current !== signature) {
      idempotencyKeyRef.current = newIdempotencyKey();
      attemptSignatureRef.current = signature;
    }
    setPending(true);
    try {
      const { data: order } = await apiClient.post<OrderConfirmationDTO>("/orders", { ...payload, idempotencyKey: idempotencyKeyRef.current });
      try {
        window.sessionStorage.setItem(LAST_ORDER_KEY, JSON.stringify(order));
      } catch {
        // sessionStorage unavailable: the success page falls back to the order number in the URL.
      }
      trackPurchase(order);
      // Commit the "placed" view before clearing the cart so the empty-bag state never flashes.
      flushSync(() => setPlacedOrder(order.orderNumber));
      clear();
      router.replace(`/order-success?order=${encodeURIComponent(order.orderNumber)}`);
    } catch (err) {
      setPending(false);
      if (err instanceof ApiClientError) {
        if (err.code === "VALIDATION_ERROR") {
          const fieldErrs = pickFieldErrors(err.fieldErrors);
          if (fieldErrs.receiptKey) setReceipt(null);
          setErrors(fieldErrs);
          if (Object.keys(fieldErrs).length > 0) {
            focusFirstError(fieldErrs);
            return;
          }
          setFormError(err.message || "Please check your details and try again.");
          refresh();
        } else if (err.code === "OUT_OF_STOCK") {
          refresh();
          setFormError("Some items have just sold out or have limited stock. Your order summary has been updated — please review it and place your order again.");
        } else if (err.code === "RATE_LIMITED") {
          setFormError("Too many attempts. Please wait a few minutes and try again.");
        } else {
          setFormError(err.message || "We could not place your order. Please try again.");
        }
      } else {
        setFormError("We could not place your order. Please check your connection and try again.");
      }
      requestAnimationFrame(() => formErrorRef.current?.focus());
    }
  }

  const control = (name: TextField, hint?: string) => ({
    id: `co-${name}`,
    name,
    value: values[name],
    onChange: update(name),
    invalid: Boolean(errors[name]),
    "aria-describedby": fieldDescribedBy(`co-${name}`, errors[name], hint),
    disabled: pending,
  });

  const errorCount = Object.values(errors).filter(Boolean).length;
  const stepState = (n: Step) => ({ current: step === n, completed: step !== n && n < reached });

  const summaryProps = {
    items,
    pricing,
    linesById,
    quote,
    loading,
    taxLabel,
    onQuantity: setQuantity,
    onRemove: remove,
  };

  return (
    <div className="grid gap-8 lg:grid-cols-12 lg:gap-14">
      <div className="min-w-0 lg:col-span-7">
        {/* Mobile: collapsible order summary (Shopify-style). */}
        <details className="group mb-6 rounded-2xl border border-ink-700 bg-ink-900 lg:hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 [&::-webkit-details-marker]:hidden">
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-gold-300">
              <ShoppingBag className="size-4" aria-hidden="true" strokeWidth={1.8} />
              <span className="group-open:hidden">Show order summary</span>
              <span className="hidden group-open:inline">Hide order summary</span>
              <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
            </span>
            <span className="font-semibold tabular-nums text-silver-50">{quote && !loading ? money(quote.total) : <Skeleton className="h-4 w-20" />}</span>
          </summary>
          <div className="border-t border-ink-700 px-4 pb-4">
            <CheckoutSummary {...summaryProps} hideHeading headingId="checkout-summary-heading-mobile" />
          </div>
        </details>

        <ProgressSteps step={step} reached={reached} onSelect={selectStep} />

        <form onSubmit={onSubmit} noValidate className="mt-6" aria-describedby={formError ? "co-form-error" : undefined}>
          {formError || errorCount > 0 ? (
            <div
              ref={formErrorRef}
              id="co-form-error"
              role="alert"
              tabIndex={-1}
              className="mb-6 flex gap-3 rounded-xl border border-danger/50 p-4 text-sm text-danger focus:outline-none"
            >
              <CircleExclamationPoint className="mt-0.5 size-4 shrink-0" aria-hidden="true" strokeWidth={1.5} />
              <p>{formError ?? `Please correct ${errorCount === 1 ? "the highlighted field" : `the ${errorCount} highlighted fields`}.`}</p>
            </div>
          ) : null}

          {noAccounts ? <NoAccountsNotice className="mb-6" /> : null}

          {prefill ? (
            <div className="mb-6 flex items-start gap-3 rounded-xl border border-ink-600 p-4 text-sm text-silver-300">
              <UserRound className="mt-0.5 size-4 shrink-0 text-silver-400" aria-hidden="true" strokeWidth={1.4} />
              <p>
                Signed in as <span className="text-silver-50">{prefill.email}</span>. This order will be saved to your account.
              </p>
            </div>
          ) : null}

          <fieldset disabled={pending} className="flex min-w-0 flex-col gap-4">
            <legend className="sr-only">Checkout</legend>

            {/* 1. Details */}
            <StepCard
              n={1}
              title={STEPS[0].title}
              {...stepState(1)}
              onEdit={() => goTo(1)}
              summary={
                <>
                  <p className="text-silver-100">
                    {values.customerName} · {values.phone}
                  </p>
                  <p>{values.email}</p>
                  <p>
                    {values.shippingAddress}, {values.city}
                  </p>
                </>
              }
            >
              <div className="grid gap-5 sm:grid-cols-2">
                <Field id="co-customerName" label="Full name" required error={errors.customerName} className="sm:col-span-2">
                  <Input {...control("customerName")} autoComplete="name" required maxLength={100} />
                </Field>
                <Field id="co-phone" label="Phone / WhatsApp" required error={errors.phone} hint="e.g. 0300 1234567">
                  <Input {...control("phone", "e.g. 0300 1234567")} type="tel" inputMode="tel" autoComplete="tel" required maxLength={20} />
                </Field>
                <Field id="co-email" label="Email" required error={errors.email} hint="For your order receipt">
                  <Input {...control("email", "For your order receipt")} type="email" inputMode="email" autoComplete="email" required maxLength={200} />
                </Field>
                <Field id="co-cityChoice" label="City" required error={cityChoice === OTHER_CITY ? undefined : errors.city}>
                  <Select
                    id="co-cityChoice"
                    name="cityChoice"
                    value={cityChoice}
                    invalid={Boolean(errors.city) && cityChoice !== OTHER_CITY}
                    aria-describedby={fieldDescribedBy("co-cityChoice", cityChoice === OTHER_CITY ? undefined : errors.city)}
                    autoComplete="address-level2"
                    onChange={(e) => {
                      const choice = e.target.value;
                      setCityChoice(choice);
                      setValues((v) => ({ ...v, city: choice === OTHER_CITY ? "" : choice }));
                      clearError("city");
                    }}
                  >
                    <option value="">Select your city</option>
                    {MAJOR_CITIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                    <option value={OTHER_CITY}>Other city</option>
                  </Select>
                </Field>
                {cityChoice === OTHER_CITY ? (
                  <Field id="co-city" label="City name" required error={errors.city}>
                    <Input {...control("city")} required maxLength={80} />
                  </Field>
                ) : (
                  <Field id="co-landmark" label="Nearby landmark" error={errors.landmark}>
                    <Input {...control("landmark")} maxLength={200} />
                  </Field>
                )}
                <Field
                  id="co-shippingAddress"
                  label="Complete delivery address"
                  required
                  error={errors.shippingAddress}
                  hint="House / flat number, street, area"
                  className="sm:col-span-2"
                >
                  <Textarea {...control("shippingAddress", "House / flat number, street, area")} autoComplete="street-address" rows={2} required maxLength={500} />
                </Field>
                {cityChoice === OTHER_CITY ? (
                  <Field id="co-landmark" label="Nearby landmark" error={errors.landmark} className="sm:col-span-2">
                    <Input {...control("landmark")} maxLength={200} />
                  </Field>
                ) : null}
                <details className="group/notes sm:col-span-2" open={Boolean(values.customerNote) || Boolean(errors.customerNote)}>
                  <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-sm font-medium text-silver-300 hover:text-silver-50 [&::-webkit-details-marker]:hidden">
                    <ChevronDown className="size-4 transition-transform group-open/notes:rotate-180" aria-hidden="true" />
                    Add order notes (optional)
                  </summary>
                  <Field id="co-customerNote" label="Order notes" error={errors.customerNote} className="mt-3">
                    <Textarea {...control("customerNote")} rows={3} maxLength={1000} placeholder="Anything we should know about your order or delivery" />
                  </Field>
                </details>
              </div>
              <StepActions>
                <Button type="button" size="lg" fullWidth onClick={continueFromDetails} className="h-14 text-base">
                  Continue to payment
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Button>
              </StepActions>
            </StepCard>

            {/* 2. Scan & pay */}
            <StepCard n={2} title={STEPS[1].title} {...stepState(2)} onEdit={() => selectStep(2)}>
              {noAccounts ? (
                <NoAccountsNotice />
              ) : (
                <>
                  {/* How much to pay now: one tap to switch. The order total is the same either way. */}
                  <div role="radiogroup" aria-label="How much do you want to pay now?" className="grid grid-cols-2 gap-2 rounded-2xl border border-ink-600 p-1.5">
                    {(["full", "partial"] as const).map((p) => {
                      const q = pricing?.plans[p];
                      const selected = plan === p;
                      return (
                        <label
                          key={p}
                          className={cn(
                            "relative flex cursor-pointer flex-col items-center rounded-xl px-2 py-2.5 text-center transition-colors focus-within:ring-2 focus-within:ring-gold-400",
                            selected ? "bg-gold-400 text-noir" : "text-silver-300 hover:bg-ink-800",
                          )}
                        >
                          <input type="radio" name="paymentPlan" value={p} checked={selected} onChange={() => setPlan(p)} className="sr-only" />
                          <span className="text-sm font-bold">{PLAN_TITLE[p]}</span>
                          <span className={cn("text-xs tabular-nums", selected ? "text-noir/80" : "text-silver-500")}>
                            {q && !loading ? money(q.payNow) : "…"}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-silver-500">
                    {plan === "full"
                      ? "Pay the full amount now. Delivery is included."
                      : quote
                        ? `Pay half now (incl. ${money(quote.deliveryFee)} delivery) and the remaining ${money(quote.balanceDue)} after we send a photo / video of your finished piece, before dispatch.`
                        : "Pay half now and the rest before dispatch."}
                  </p>

                  {/* The payment card: amount, what it's for, and how to pay. */}
                  <div className="mt-5 overflow-hidden rounded-2xl border border-gold-400/60">
                    <div className="flex flex-wrap items-center justify-between gap-3 bg-blush p-4 sm:p-5">
                      <div className="min-w-0">
                        <p className="text-sm text-silver-400">Pay now</p>
                        <div className="mt-1 text-3xl font-bold tabular-nums text-silver-50">
                          {quote && !loading ? money(quote.payNow) : <Skeleton className="h-8 w-36" />}
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs text-silver-400">
                          {items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}
                        </p>
                      </div>
                    </div>

                    {accounts.length > 1 ? (
                      <div role="radiogroup" aria-label="Pay with" className="flex gap-1 border-t border-ink-700 px-3 pt-3 sm:px-4">
                        {accounts.map((a, i) => {
                          const Icon = METHOD_ICON[a.method];
                          const selected = method === a.method;
                          return (
                            <label
                              key={a.method}
                              className={cn(
                                "flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full border px-2 py-2 text-xs font-semibold transition-colors focus-within:ring-2 focus-within:ring-gold-400 sm:text-sm",
                                selected ? "border-gold-400 bg-gold-400/15 text-gold-200" : "border-ink-600 text-silver-300 hover:border-gold-400",
                              )}
                            >
                              <input
                                id={i === 0 ? "co-method-first" : undefined}
                                type="radio"
                                name="paymentMethod"
                                value={a.method}
                                checked={selected}
                                onChange={() => {
                                  setMethod(a.method);
                                  clearError("paymentMethod");
                                }}
                                className="sr-only"
                              />
                              <Icon className="size-4 shrink-0" aria-hidden="true" strokeWidth={1.6} />
                              <span className="whitespace-nowrap">{a.method === "bank_transfer" ? "Bank" : a.label}</span>
                            </label>
                          );
                        })}
                      </div>
                    ) : null}

                    {selectedAccount ? (
                      <div className="p-4 sm:p-5">
                        {selectedAccount.qrUrl ? (
                          <div className="flex flex-col items-center text-center">
                            <div className="rounded-2xl bg-white p-3 shadow-sm">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={selectedAccount.qrUrl}
                                alt={`${selectedAccount.label} QR code for ${selectedAccount.title}`}
                                width={220}
                                height={220}
                                className="size-52 object-contain sm:size-56"
                              />
                            </div>
                            <a
                              href={selectedAccount.qrUrl}
                              download={`the-shack-${selectedAccount.method}-qr.png`}
                              className={buttonClasses({ variant: "outline", size: "sm", className: "mt-4" })}
                            >
                              <Download className="size-4" aria-hidden="true" />
                              Save QR to gallery
                            </a>
                            <ol className="mt-4 w-full max-w-sm space-y-1.5 text-left text-sm text-silver-300">
                              <li>
                                <span className="font-semibold text-gold-300">1.</span> Open {selectedAccount.method === "bank_transfer" ? "your banking app" : `your ${selectedAccount.label} app`} and tap{" "}
                                <strong className="font-semibold text-silver-100">Scan QR</strong>.
                              </li>
                              <li>
                                <span className="font-semibold text-gold-300">2.</span> Scan the code, or on this phone choose <strong className="font-semibold text-silver-100">from gallery</strong> after saving it.
                              </li>
                              <li>
                                <span className="font-semibold text-gold-300">3.</span> Enter <strong className="font-semibold text-silver-100">{quote ? money(quote.payNow) : "the amount"}</strong>, pay, and take a screenshot.
                              </li>
                            </ol>
                          </div>
                        ) : null}

                        <p className="mt-4 text-center text-xs text-silver-500">
                          Account title: <span className="font-medium text-silver-200">{selectedAccount.title}</span>
                          {selectedAccount.bankName ? ` · ${selectedAccount.bankName}` : ""}
                        </p>
                      </div>
                    ) : null}
                  </div>
                  {errors.paymentMethod ? (
                    <p id="co-paymentMethod-error" role="alert" className="mt-2 text-xs text-danger">
                      {errors.paymentMethod}
                    </p>
                  ) : null}

                  <div className="mt-6">
                    <p className="mb-2 text-sm font-medium text-silver-200">
                      Upload payment screenshot <span className="text-silver-500" aria-hidden="true">*</span>
                    </p>
                    <FileUploadField
                      id="co-receipt"
                      kind="receipt"
                      value={receipt}
                      onChange={(f) => {
                        setReceipt(f);
                        clearError("receiptKey");
                      }}
                      onBusyChange={setUploading}
                      title="Tap to upload your payment screenshot"
                      description={selectedAccount ? `Screenshot of your ${selectedAccount.label} payment of ${quote ? money(quote.payNow) : "the advance"}.` : undefined}
                      error={errors.receiptKey}
                      disabled={pending}
                    />
                  </div>
                  <details className="group/txn mt-4" open={Boolean(values.transactionRef) || Boolean(errors.transactionRef)}>
                    <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-sm font-medium text-silver-400 hover:text-silver-100 [&::-webkit-details-marker]:hidden">
                      <ChevronDown className="size-4 transition-transform group-open/txn:rotate-180" aria-hidden="true" />
                      Add transaction ID (optional)
                    </summary>
                    <Field id="co-transactionRef" label="Transaction ID / reference" error={errors.transactionRef} hint="Helps us find your payment faster" className="mt-3">
                      <Input {...control("transactionRef", "Helps us find your payment faster")} maxLength={100} autoComplete="off" />
                    </Field>
                  </details>
                  <TrustBadges compact className="mt-6" />
                </>
              )}
              {/* Sticky on phones so "Place order" is always within reach. */}
              <StepActions sticky>
                <Button type="submit" size="lg" fullWidth disabled={pending || blocked || uploading} className="h-14 text-base">
                  {pending ? (
                    <>
                      <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" strokeWidth={1.5} />
                      Placing order…
                    </>
                  ) : uploading ? (
                    "Uploading screenshot…"
                  ) : (
                    <>
                      <Lock className="size-4" aria-hidden="true" strokeWidth={1.8} />
                      Place order{quote && !loading ? ` · ${money(quote.payNow)} paid` : ""}
                    </>
                  )}
                </Button>
                {pricingError ? (
                  <p role="alert" className="mt-3 text-xs text-danger">
                    {pricingError}{" "}
                    <button type="button" onClick={refresh} className="underline underline-offset-4 hover:text-silver-50">
                      Try again
                    </button>
                  </p>
                ) : pricing?.hasIssues && !loading ? (
                  <p role="alert" className="mt-3 text-xs text-danger">
                    Some items in your bag need attention — see your order summary.
                  </p>
                ) : null}
              </StepActions>
              <p className="mt-4 text-xs leading-relaxed text-silver-500">
                We verify your payment and send your digital mockup on WhatsApp within a few hours. Your details are only used to make and deliver this order.
              </p>
            </StepCard>
          </fieldset>
        </form>
      </div>

      {/* Desktop: sticky order summary. */}
      <aside aria-labelledby="checkout-summary-heading" className="hidden lg:col-span-5 lg:block">
        <div className="lg:sticky lg:top-6">
          <CheckoutSummary {...summaryProps} />
        </div>
      </aside>
    </div>
  );
}

/** Progress bar across the two steps. A completed step can be revisited. */
function ProgressSteps({ step, reached, onSelect }: { step: Step; reached: Step; onSelect: (n: Step) => void }) {
  return (
    <nav aria-label="Checkout progress">
      <ol className="grid grid-cols-2 gap-2">
        {STEPS.map((s) => {
          const done = s.n < step;
          const current = s.n === step;
          const reachable = s.n <= reached && !current;
          const content = (
            <>
              <span className={cn("block h-1.5 rounded-full transition-colors", done || current ? "bg-gold-400" : "bg-ink-700")} />
              <span className={cn("mt-2 flex items-center gap-1.5 text-xs font-semibold", current ? "text-silver-50" : done ? "text-gold-300" : "text-silver-500")}>
                {done ? <Check className="size-3.5" aria-hidden="true" strokeWidth={2.4} /> : <span aria-hidden="true">{s.n}.</span>}
                {s.label}
                {done ? <span className="sr-only"> (completed)</span> : null}
              </span>
            </>
          );
          return (
            <li key={s.n} aria-current={current ? "step" : undefined}>
              {reachable ? (
                <button type="button" onClick={() => onSelect(s.n)} className="block w-full text-left">
                  {content}
                </button>
              ) : (
                content
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** One checkout step: expanded while current, a one-line summary with "Edit" once completed. */
function StepCard({
  n,
  title,
  current,
  completed,
  summary,
  onEdit,
  children,
}: {
  n: Step;
  title: string;
  current: boolean;
  completed: boolean;
  summary?: React.ReactNode;
  onEdit: () => void;
  children: React.ReactNode;
}) {
  const titleId = `co-step-${n}-title`;
  return (
    <section
      aria-labelledby={titleId}
      className={cn("scroll-mt-4 rounded-2xl border transition-colors", current ? "border-ink-500 bg-ink-900/50" : "border-ink-700")}
    >
      <div className="flex items-center gap-3 px-4 py-4 sm:px-6">
        <span
          className={cn(
            "inline-flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold",
            completed ? "bg-gold-400 text-noir" : current ? "bg-silver-50 text-ink-950" : "border border-ink-600 text-silver-500",
          )}
          aria-hidden="true"
        >
          {completed ? <Check className="size-4" strokeWidth={2.6} /> : n}
        </span>
        <h2 id={titleId} tabIndex={-1} className={cn("font-display text-xl focus:outline-none sm:text-2xl", current || completed ? "text-silver-50" : "text-silver-500")}>
          {title}
        </h2>
        {completed ? (
          <button type="button" onClick={onEdit} className="ml-auto rounded-full px-3 py-1.5 text-xs font-semibold text-gold-300 underline underline-offset-4 hover:text-gold-200">
            Edit<span className="sr-only"> {title.toLowerCase()}</span>
          </button>
        ) : null}
      </div>
      {completed && summary ? <div className="-mt-2 break-words px-4 pb-4 pl-[3.75rem] text-sm text-silver-400 sm:px-6 sm:pl-[4.25rem]">{summary}</div> : null}
      <div hidden={!current} className="border-t border-ink-700 px-4 py-5 sm:px-6 sm:py-6">
        {children}
      </div>
    </section>
  );
}

/** The step's main button. `sticky` keeps it pinned to the bottom of the screen on phones. */
function StepActions({ sticky = false, children }: { sticky?: boolean; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "mt-6",
        sticky &&
          "sticky bottom-0 z-10 -mx-4 border-t border-ink-700 bg-ink-950/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none",
      )}
    >
      {children}
    </div>
  );
}

function NoAccountsNotice({ className }: { className?: string }) {
  const info = useStoreInfo();
  return (
    <div role="alert" className={cn("rounded-2xl border border-danger/50 p-5 text-sm text-silver-200", className)}>
      <p>Online payment details are being updated. Please place your order on WhatsApp and we will share our account details there.</p>
      <a
        href={whatsappLink(info, "Hi The Shack, I'd like to place an order and pay in advance. Please share your account details.")}
        target="_blank"
        rel="noopener noreferrer"
        className={buttonClasses({ variant: "outline", size: "sm", className: "mt-4" })}
      >
        <MessageCircle className="size-4" aria-hidden="true" />
        Order on WhatsApp
      </a>
    </div>
  );
}
