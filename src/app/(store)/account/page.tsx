import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Package } from "lucide-react";
import { requireCustomerPage } from "@/lib/customer-session";
import { listCustomerOrders } from "@/modules/orders/order.service";
import { ORDER_STATUS_LABELS } from "@/modules/orders/order.types";
import { formatDate, formatPrice } from "@/lib/utils";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { AccountHeader } from "@/components/account/account-header";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "My orders",
  robots: { index: false, follow: false },
};

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const customer = await requireCustomerPage("/account");
  const sp = await searchParams;
  const pageParam = Array.isArray(sp.page) ? sp.page[0] : sp.page;
  const page = Math.max(1, Number.parseInt(pageParam ?? "1", 10) || 1);
  const orders = await listCustomerOrders(customer.id, { page, limit: 10 });

  return (
    <Container className="py-16 sm:py-20">
      <AccountHeader name={customer.name} active="orders" />

      <section aria-labelledby="orders-heading" className="mt-10">
        <h2 id="orders-heading" className="sr-only">
          Your orders
        </h2>
        {orders.total === 0 ? (
          <EmptyState
            icon={<Package className="size-8" aria-hidden="true" strokeWidth={1} />}
            title="No orders yet"
            description="Orders you place while signed in will appear here. Orders placed as a guest can be followed on the Track order page."
            action={
              <>
                <Link href="/menu" className={buttonClasses({ size: "lg" })}>
                  Shop collection
                </Link>
                <Link href="/track-order" className={buttonClasses({ variant: "outline", size: "lg" })}>
                  Track a guest order
                </Link>
              </>
            }
          />
        ) : (
          <>
            <ul className="divide-y divide-ink-700 border-y border-ink-700">
              {orders.items.map((order) => {
                const count = order.items.reduce((n, i) => n + i.quantity, 0);
                return (
                  <li key={order.orderNumber}>
                    <Link
                      href={`/account/orders/${order.orderNumber}`}
                      className="group flex items-center gap-4 py-6 transition-colors hover:bg-silver-100/[0.03] sm:px-4"
                    >
                      <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-4 sm:items-center sm:gap-6">
                        <div className="sm:col-span-2">
                          <p className="font-mono text-sm tracking-[0.08em] text-silver-50">{order.orderNumber}</p>
                          <p className="mt-1 truncate text-xs text-silver-500">
                            {formatDate(order.createdAt)} · {count} {count === 1 ? "item" : "items"} ·{" "}
                            {order.items.map((i) => i.name).join(", ")}
                          </p>
                        </div>
                        <div>
                          <Badge tone={order.orderStatus === "cancelled" ? "danger" : order.orderStatus === "delivered" ? "solid" : "default"}>
                            {ORDER_STATUS_LABELS[order.orderStatus]}
                          </Badge>
                        </div>
                        <p className="text-sm tabular-nums text-silver-100 sm:text-right">{formatPrice(order.total, order.currency)}</p>
                      </div>
                      <ChevronRight
                        className="size-4 shrink-0 text-silver-500 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                        strokeWidth={1.4}
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
            {orders.totalPages > 1 ? (
              <div className="mt-10">
                <Pagination page={orders.page} totalPages={orders.totalPages} basePath="/account" />
              </div>
            ) : null}
          </>
        )}
      </section>
    </Container>
  );
}
