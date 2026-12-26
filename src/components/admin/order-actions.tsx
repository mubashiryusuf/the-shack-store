"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ExternalLink, FileText } from "lucide-react";
import {
  ORDER_STATUS_LABELS,
  ORDER_TRANSITIONS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_PLAN_LABELS,
  PAYMENT_STATUSES,
  PAYMENT_STATUS_LABELS,
  allowedPaymentStatuses,
  type OrderDTO,
  type OrderStatus,
  type PaymentStatus,
} from "@/modules/orders/order.types";
import { apiClient } from "@/services/api-client";
import { formatPrice } from "@/lib/utils";
import { ConfirmDialog } from "./confirm-dialog";
import { useToast } from "./toast";
import { Button, Card, CardBody, CardHeader, Field, Select, Textarea } from "./ui";
import { useApiErrorHandler } from "./use-api-error";

type ActionOrder = Pick<OrderDTO, "id" | "orderNumber" | "orderStatus" | "paymentStatus" | "adminNote"> &
  Partial<
    Pick<OrderDTO, "paymentPlan" | "paymentMethod" | "advanceAmount" | "balanceDue" | "total" | "currency" | "paymentReceipt" | "transactionRef">
  >;

export function OrderStatusControl({ order }: { order: ActionOrder }) {
  const router = useRouter();
  const toast = useToast();
  const handleError = useApiErrorHandler();
  const nextStatuses = ORDER_TRANSITIONS[order.orderStatus].filter((s) => s !== "cancelled");
  const canCancel = ORDER_TRANSITIONS[order.orderStatus].includes("cancelled");

  const [status, setStatus] = useState<OrderStatus | "">(nextStatuses[0] ?? "");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelNote, setCancelNote] = useState("");
  const [cancelling, setCancelling] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!status || saving) return;
    setSaving(true);
    try {
      await apiClient.patch<OrderDTO>(`/admin/orders/${order.id}/status`, { orderStatus: status, note: note.trim() });
      toast.success(`Order marked as ${ORDER_STATUS_LABELS[status]}.`);
      setNote("");
      router.refresh();
    } catch (error) {
      handleError(error, "Could not update the order status.");
    } finally {
      setSaving(false);
    }
  }

  async function cancel() {
    setCancelling(true);
    try {
      await apiClient.post<OrderDTO>(`/admin/orders/${order.id}/cancel`, { note: cancelNote.trim() || undefined });
      toast.success(`Order ${order.orderNumber} cancelled. Reserved stock has been restored.`);
      setCancelOpen(false);
      setCancelNote("");
      router.refresh();
    } catch (error) {
      handleError(error, "Could not cancel the order.");
    } finally {
      setCancelling(false);
    }
  }

  if (nextStatuses.length === 0 && !canCancel) {
    return (
      <Card>
        <CardHeader title="Order status" />
        <CardBody>
          <p className="text-sm text-neutral-600">
            This order is <strong>{ORDER_STATUS_LABELS[order.orderStatus].toLowerCase()}</strong>. No further status changes are possible.
          </p>
        </CardBody>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader title="Update status" description="Only valid next steps are offered." />
      <CardBody className="space-y-4">
        {nextStatuses.length > 0 ? (
          <form onSubmit={onSubmit} className="space-y-3">
            <Field id="next-status" label="New status">
              <Select id="next-status" value={status} onChange={(e) => setStatus(e.target.value as OrderStatus)}>
                {nextStatuses.map((s) => (
                  <option key={s} value={s}>
                    {ORDER_STATUS_LABELS[s]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field id="status-note" label="Note (optional)" hint="Saved in the status timeline.">
              <Textarea
                id="status-note"
                rows={2}
                maxLength={500}
                value={note}
                aria-describedby="status-note-hint"
                onChange={(e) => setNote(e.target.value)}
              />
            </Field>
            <Button type="submit" className="w-full" loading={saving} disabled={!status || cancelling}>
              {saving ? "Updating…" : status ? `Mark as ${ORDER_STATUS_LABELS[status]}` : "Update status"}
            </Button>
          </form>
        ) : null}

        {canCancel ? (
          <div className={nextStatuses.length > 0 ? "border-t border-neutral-200 pt-4" : undefined}>
            <Button variant="outline" className="w-full border-red-300 text-red-800 hover:bg-red-50" onClick={() => setCancelOpen(true)} disabled={saving}>
              Cancel order
            </Button>
          </div>
        ) : null}

        <ConfirmDialog
          open={cancelOpen}
          destructive
          title={`Cancel order ${order.orderNumber}?`}
          description="The order will be marked as cancelled and its reserved stock returned to inventory. This cannot be undone."
          confirmLabel="Cancel order"
          cancelLabel="Keep order"
          loading={cancelling}
          onConfirm={cancel}
          onCancel={() => setCancelOpen(false)}
        >
          <Field id="cancel-note" label="Reason (optional)">
            <Textarea id="cancel-note" rows={2} maxLength={500} value={cancelNote} onChange={(e) => setCancelNote(e.target.value)} />
          </Field>
        </ConfirmDialog>
      </CardBody>
    </Card>
  );
}

export function PaymentStatusControl({ order }: { order: ActionOrder }) {
  const router = useRouter();
  const toast = useToast();
  const handleError = useApiErrorHandler();
  const [value, setValue] = useState<PaymentStatus>(order.paymentStatus);
  const [saving, setSaving] = useState(false);
  const allowed = allowedPaymentStatuses(order);
  const currency = order.currency ?? "PKR";
  const legacy = order.paymentMethod === "cod";
  /** One-click result of a successful receipt check. */
  const verifiedStatus: PaymentStatus = order.paymentPlan === "partial" ? "advance_paid" : "paid";
  const awaitingCheck = order.paymentStatus === "pending_verification" || order.paymentStatus === "rejected";

  async function save(next: PaymentStatus) {
    if (saving || next === order.paymentStatus) return;
    setSaving(true);
    try {
      await apiClient.patch<OrderDTO>(`/admin/orders/${order.id}/payment`, { paymentStatus: next });
      toast.success(`Payment marked as ${PAYMENT_STATUS_LABELS[next]}.`);
      router.refresh();
    } catch (error) {
      handleError(error, "Could not update the payment status.");
      setValue(order.paymentStatus);
    } finally {
      setSaving(false);
    }
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    await save(value);
  }

  return (
    <Card>
      <CardHeader
        title="Payment"
        description={
          legacy
            ? "Cash on delivery (older order): mark as paid once cash is received."
            : "Check the receipt against your bank / wallet, then verify or reject it."
        }
      />
      <CardBody>
        {!legacy && order.paymentPlan ? (
          <dl className="mb-4 space-y-1.5 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-neutral-500">Plan</dt>
              <dd className="font-medium text-neutral-900">{PAYMENT_PLAN_LABELS[order.paymentPlan]}</dd>
            </div>
            {order.paymentMethod ? (
              <div className="flex justify-between gap-3">
                <dt className="text-neutral-500">Paid via</dt>
                <dd className="text-neutral-900">{PAYMENT_METHOD_LABELS[order.paymentMethod]}</dd>
              </div>
            ) : null}
            <div className="flex justify-between gap-3">
              <dt className="text-neutral-500">Advance to verify</dt>
              <dd className="font-semibold tabular-nums text-neutral-900">{formatPrice(order.advanceAmount ?? 0, currency)}</dd>
            </div>
            {(order.balanceDue ?? 0) > 0 ? (
              <div className="flex justify-between gap-3">
                <dt className="text-neutral-500">Balance before dispatch</dt>
                <dd className="tabular-nums text-neutral-900">{formatPrice(order.balanceDue ?? 0, currency)}</dd>
              </div>
            ) : null}
            <div className="flex justify-between gap-3">
              <dt className="text-neutral-500">Transaction ID</dt>
              <dd className="break-all text-right text-neutral-900">{order.transactionRef || <span className="text-neutral-400">Not given</span>}</dd>
            </div>
          </dl>
        ) : null}

        {order.paymentReceipt ? (
          <a
            href={`/admin/files/${encodeURIComponent(order.paymentReceipt.key)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mb-4 block overflow-hidden rounded-lg border border-neutral-200 hover:border-neutral-400"
          >
            {order.paymentReceipt.contentType.startsWith("image/") ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/admin/files/${encodeURIComponent(order.paymentReceipt.key)}`} alt="Payment screenshot" className="max-h-72 w-full bg-neutral-50 object-contain" />
            ) : null}
            <span className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-neutral-800">
              <FileText className="size-4 shrink-0" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate">{order.paymentReceipt.name}</span>
              <ExternalLink className="size-3.5 shrink-0 text-neutral-500" aria-hidden="true" />
              <span className="sr-only">(opens in a new tab)</span>
            </span>
          </a>
        ) : !legacy ? (
          <p className="mb-4 text-sm text-red-600">No payment screenshot attached.</p>
        ) : null}

        {awaitingCheck && allowed.includes(verifiedStatus) ? (
          <div className="mb-4 grid grid-cols-2 gap-2">
            <Button type="button" loading={saving} onClick={() => save(verifiedStatus)}>
              {order.paymentPlan === "partial" ? "Verify 50% advance" : "Verify payment"}
            </Button>
            {allowed.includes("rejected") ? (
              <Button type="button" variant="outline" disabled={saving} onClick={() => save("rejected")}>
                Reject receipt
              </Button>
            ) : null}
          </div>
        ) : null}
        {order.paymentStatus === "advance_paid" && allowed.includes("paid") ? (
          <Button type="button" className="mb-4 w-full" loading={saving} onClick={() => save("paid")}>
            Balance received: mark fully paid
          </Button>
        ) : null}

        <form onSubmit={onSubmit} className="flex items-end gap-2">
          <Field id="payment-status" label="Payment status" className="min-w-0 flex-1">
            <Select id="payment-status" value={value} onChange={(e) => setValue(e.target.value as PaymentStatus)}>
              {/* Current status + only the changes the server allows (see PAYMENT_TRANSITIONS). */}
              {PAYMENT_STATUSES.filter((s) => s === order.paymentStatus || allowed.includes(s)).map((s) => (
                <option key={s} value={s}>
                  {PAYMENT_STATUS_LABELS[s]}
                </option>
              ))}
            </Select>
          </Field>
          <Button type="submit" variant="secondary" loading={saving} disabled={value === order.paymentStatus}>
            Save
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}

export function AdminNoteEditor({ order }: { order: ActionOrder }) {
  const router = useRouter();
  const toast = useToast();
  const handleError = useApiErrorHandler();
  const [note, setNote] = useState(order.adminNote);
  const [saving, setSaving] = useState(false);
  const dirty = note !== order.adminNote;

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving || !dirty) return;
    setSaving(true);
    try {
      await apiClient.patch<OrderDTO>(`/admin/orders/${order.id}/note`, { adminNote: note });
      toast.success("Internal note saved.");
      router.refresh();
    } catch (error) {
      handleError(error, "Could not save the note.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader title="Internal note" description="Visible to admins only. Never shown to the customer." />
      <CardBody>
        <form onSubmit={onSubmit} className="space-y-3">
          <label htmlFor="admin-note" className="sr-only">
            Internal note
          </label>
          <Textarea id="admin-note" rows={4} maxLength={5000} value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-neutral-500">{note.length}/5000</span>
            <Button type="submit" variant="secondary" size="sm" loading={saving} disabled={!dirty}>
              Save note
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  );
}
