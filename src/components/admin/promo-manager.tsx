"use client";

import { useState } from "react";
import { Plus, TicketPercent } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import { formatDay } from "@/modules/pickups/pickup.rules";
import type { DiscountKind, PromoDTO } from "@/modules/promos/promo.types";
import { apiClient } from "@/services/api-client";
import { ConfirmDialog } from "./confirm-dialog";
import { FormDialog, typed } from "./form-dialog";
import { Badge, Button, Card, CardHeader, EmptyState, Field, Input, Select, TableWrap, Td, Th, describedBy } from "./ui";
import { useSave } from "./use-save";

const BLANK = { code: "", kind: "percent" as DiscountKind, value: "", minOrder: "", from: "", to: "" };

function when({ from, to }: PromoDTO): string {
  if (from && to) return `${formatDay(from, "short")} to ${formatDay(to, "short")}`;
  return from ? `From ${formatDay(from, "short")}` : to ? `Until ${formatDay(to, "short")}` : "Always";
}

/** Promo codes staff can pick in the point of sale. */
export function PromoManager({ promos }: { promos: PromoDTO[] }) {
  const { save, saving, errors, clearErrors } = useSave();
  const [form, setForm] = useState<typeof BLANK | null>(null);
  const [removing, setRemoving] = useState<PromoDTO | null>(null);
  const f = form ?? BLANK;
  const set = (change: Partial<typeof BLANK>) => setForm({ ...f, ...change });

  async function add() {
    if (await save(() => apiClient.post("/admin/promos", { ...f, value: typed(f.value), minOrder: typed(f.minOrder) ?? 0 }), "Promo code added.")) setForm(null);
  }

  return (
    <Card className="mb-10 overflow-hidden">
      <CardHeader
        title="Promo codes"
        description="Pick one of these in the point of sale when a customer mentions it."
        actions={
          <Button size="sm" onClick={() => { clearErrors(); setForm(BLANK); }}>
            <Plus className="size-4" aria-hidden="true" />
            Add code
          </Button>
        }
      />
      {promos.length === 0 ? (
        <EmptyState icon={<TicketPercent className="size-6" aria-hidden="true" />} title="No promo codes yet" description="For example SHACK10 for 10% off this weekend." />
      ) : (
        <TableWrap label="Promo codes">
          <thead>
            <tr>
              <Th>Code</Th>
              <Th>Off the bill</Th>
              <Th>Smallest bill</Th>
              <Th>Runs</Th>
              <Th>Status</Th>
              <Th><span className="sr-only">Actions</span></Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {promos.map((p) => (
              <tr key={p.id}>
                <Td className="font-semibold text-neutral-900">{p.code}</Td>
                <Td className="tabular-nums">{p.kind === "percent" ? `${p.value}%` : formatPrice(p.value)}</Td>
                <Td className="tabular-nums">{p.minOrder ? formatPrice(p.minOrder) : "Any"}</Td>
                <Td className="whitespace-nowrap">{when(p)}</Td>
                <Td><Badge tone={p.isActive ? "emerald" : "neutral"}>{p.isActive ? "On" : "Off"}</Badge></Td>
                <Td>
                  <div className="flex justify-end gap-2">
                    <Button size="sm" variant="outline" disabled={saving} aria-label={`Switch ${p.code} ${p.isActive ? "off" : "on"}`} onClick={() => void save(() => apiClient.patch(`/admin/promos/${p.id}`, { isActive: !p.isActive }), `${p.code} is ${p.isActive ? "off" : "on"}.`)}>
                      Switch {p.isActive ? "off" : "on"}
                    </Button>
                    <Button size="sm" variant="ghost" disabled={saving} aria-label={`Delete ${p.code}`} onClick={() => setRemoving(p)}>
                      Delete
                    </Button>
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}
      <FormDialog open={form !== null} title="Add a promo code" confirmLabel="Add code" loading={saving} onSubmit={() => void add()} onCancel={() => setForm(null)}>
        <Field id="promo-code" label="Code" error={errors.code} className="sm:col-span-2">
          <Input id="promo-code" value={f.code} maxLength={20} autoComplete="off" placeholder="SHACK10" invalid={!!errors.code} aria-describedby={describedBy("promo-code", errors.code)} onChange={(e) => set({ code: e.target.value.toUpperCase() })} />
        </Field>
        <Field id="promo-value" label="Off the bill" error={errors.value}>
          <Input id="promo-value" inputMode="numeric" value={f.value} placeholder="10" invalid={!!errors.value} aria-describedby={describedBy("promo-value", errors.value)} onChange={(e) => set({ value: e.target.value })} />
        </Field>
        <Field id="promo-kind" label="In">
          <Select id="promo-kind" value={f.kind} onChange={(e) => set({ kind: e.target.value as DiscountKind })}>
            <option value="percent">Percent</option>
            <option value="amount">Rupees</option>
          </Select>
        </Field>
        <Field id="promo-min" label="Smallest bill (Rs)" hint="Leave empty for any bill." error={errors.minOrder} className="sm:col-span-2">
          <Input id="promo-min" inputMode="numeric" value={f.minOrder} invalid={!!errors.minOrder} aria-describedby={describedBy("promo-min", errors.minOrder, true)} onChange={(e) => set({ minOrder: e.target.value })} />
        </Field>
        <Field id="promo-from" label="First day" hint="Empty = now" error={errors.from}>
          <Input id="promo-from" type="date" value={f.from} invalid={!!errors.from} aria-describedby={describedBy("promo-from", errors.from, true)} onChange={(e) => set({ from: e.target.value })} />
        </Field>
        <Field id="promo-to" label="Last day" hint="Empty = no end" error={errors.to}>
          <Input id="promo-to" type="date" value={f.to} invalid={!!errors.to} aria-describedby={describedBy("promo-to", errors.to, true)} onChange={(e) => set({ to: e.target.value })} />
        </Field>
      </FormDialog>
      <ConfirmDialog
        open={removing !== null}
        destructive
        title={`Delete ${removing?.code}?`}
        description="Orders that used it keep their discount."
        confirmLabel="Delete code"
        loading={saving}
        onCancel={() => setRemoving(null)}
        onConfirm={async () => {
          if (removing && (await save(() => apiClient.delete(`/admin/promos/${removing.id}`), "Promo code deleted."))) setRemoving(null);
        }}
      />
    </Card>
  );
}
