import type { Metadata } from "next";
import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { listAdminOrders } from "@/modules/orders/order.service";
import {
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUSES,
  PAYMENT_STATUS_LABELS,
} from "@/modules/orders/order.types";
import { formatDateTime, formatPrice } from "@/lib/utils";
import { Card, EmptyState, PageHeader, TableWrap, Td, Th, buttonClass } from "@/components/admin/ui";
import { FilterBar, FilterSelect } from "@/components/admin/filter-bar";
import { Pagination, normalizeSearchParams } from "@/components/admin/pagination";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/admin/status-badge";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Orders" };

const PAGE_SIZE = 20;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export default async function OrdersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = normalizeSearchParams(await searchParams);
  const search = params.search?.trim().slice(0, 100) || undefined;
  const status = ORDER_STATUSES.find((s) => s === params.status);
  const paymentStatus = PAYMENT_STATUSES.find((s) => s === params.paymentStatus);
  const from = params.from && DATE_RE.test(params.from) ? params.from : undefined;
  const to = params.to && DATE_RE.test(params.to) ? params.to : undefined;
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);

  const result = await listAdminOrders({ search, status, paymentStatus, from, to, page, limit: PAGE_SIZE });
  const cleanParams = { search, status, paymentStatus, from, to };
  const hasFilters = Boolean(search || status || paymentStatus || from || to);

  return (
    <>
      <PageHeader title="Orders" description="All dates and times are in Pakistan Standard Time." />
      <Card className="overflow-hidden">
        <FilterBar action="/admin/orders" searchValue={search} searchPlaceholder="Search order number, name or phone" hasFilters={hasFilters}>
          <FilterSelect id="filter-status" name="status" label="Order status" defaultValue={status}>
            <option value="">All statuses</option>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {ORDER_STATUS_LABELS[s]}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect id="filter-payment" name="paymentStatus" label="Payment" defaultValue={paymentStatus}>
            <option value="">All payments</option>
            {PAYMENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {PAYMENT_STATUS_LABELS[s]}
              </option>
            ))}
          </FilterSelect>
          <div className="w-full sm:w-auto">
            <label htmlFor="filter-from" className="mb-1 block text-xs font-medium text-neutral-600">
              From
            </label>
            <input
              id="filter-from"
              type="date"
              name="from"
              defaultValue={from}
              className="block h-10 w-full rounded-lg border border-neutral-200 bg-neutral-50 px-3 text-sm text-neutral-900 hover:border-neutral-300 focus:border-violet-500 focus:outline-none focus:ring-4 focus:ring-violet-500/20 sm:w-40"
            />
          </div>
          <div className="w-full sm:w-auto">
            <label htmlFor="filter-to" className="mb-1 block text-xs font-medium text-neutral-600">
              To
            </label>
            <input
              id="filter-to"
              type="date"
              name="to"
              defaultValue={to}
              min={from}
              className="block h-10 w-full rounded-lg border border-neutral-200 bg-neutral-50 px-3 text-sm text-neutral-900 hover:border-neutral-300 focus:border-violet-500 focus:outline-none focus:ring-4 focus:ring-violet-500/20 sm:w-40"
            />
          </div>
        </FilterBar>

        {result.items.length === 0 ? (
          <EmptyState
            icon={<ShoppingBag className="size-8" aria-hidden="true" />}
            title={hasFilters ? "No orders match these filters" : "No orders yet"}
            description={hasFilters ? "Try a different search, status or date range." : "Orders placed on the store will appear here."}
            action={
              hasFilters ? (
                <Link href="/admin/orders" className={buttonClass("outline")}>
                  Reset filters
                </Link>
              ) : undefined
            }
          />
        ) : (
          <TableWrap label="Orders">
            <thead>
              <tr>
                <Th>Order</Th>
                <Th>Customer</Th>
                <Th>City</Th>
                <Th>Placed</Th>
                <Th className="text-right">Items</Th>
                <Th className="text-right">Total</Th>
                <Th>Status</Th>
                <Th>Payment</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 bg-white">
              {result.items.map((o) => (
                <tr key={o.id} className="hover:bg-neutral-50">
                  <Td>
                    <Link href={`/admin/orders/${o.id}`} className="font-mono text-sm font-medium whitespace-nowrap text-neutral-900 underline-offset-2 hover:underline">
                      {o.orderNumber}
                    </Link>
                  </Td>
                  <Td className="min-w-[160px]">
                    <p className="font-medium">{o.customerName}</p>
                    <p className="text-xs text-neutral-500 tabular-nums">{o.phone}</p>
                  </Td>
                  <Td className="text-neutral-600">{o.city}</Td>
                  <Td className="whitespace-nowrap text-neutral-600">{formatDateTime(o.createdAt)}</Td>
                  <Td className="text-right tabular-nums">{o.items.reduce((n, i) => n + i.quantity, 0)}</Td>
                  <Td className="text-right font-medium whitespace-nowrap tabular-nums">{formatPrice(o.total)}</Td>
                  <Td>
                    <OrderStatusBadge status={o.orderStatus} />
                  </Td>
                  <Td>
                    <PaymentStatusBadge status={o.paymentStatus} />
                  </Td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        )}
        <Pagination
          basePath="/admin/orders"
          params={cleanParams}
          page={result.page}
          totalPages={result.totalPages}
          total={result.total}
          limit={result.limit}
        />
      </Card>
    </>
  );
}
