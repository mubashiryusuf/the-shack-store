import type { Metadata } from "next";
import Link from "next/link";
import { Plus, ShoppingBag } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import { getPickupsOverview } from "@/modules/pickups/pickup.service";
import { formatDay, tradingNow } from "@/modules/pickups/pickup.rules";
import { listStock } from "@/modules/stock/stock.service";
import { isLow } from "@/modules/stock/stock.types";
import { Card, CardHeader, EmptyState, PageHeader, buttonClass } from "@/components/admin/ui";
import { LiveRefresh } from "@/components/admin/live-refresh";
import { PickupTable } from "@/components/admin/pickup-table";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Dashboard" };

function Figure({ label, value, helper, href }: { label: string; value: number | string; helper: string; href: string }) {
  return (
    <Card>
      <Link href={href} className="block rounded-lg p-4 hover:bg-neutral-50 focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:outline-none sm:p-5">
        <p className="text-sm font-medium text-neutral-600">{label}</p>
        <p className="mt-2 text-3xl font-semibold text-neutral-900 tabular-nums">{value}</p>
        <p className="mt-1 text-xs text-neutral-600">{helper}</p>
      </Link>
    </Card>
  );
}

export default async function DashboardPage() {
  const [overview, stock] = await Promise.all([getPickupsOverview(), listStock()]);
  const today = tradingNow().date;
  const low = stock.filter(isLow);

  return (
    <>
      <LiveRefresh />
      <PageHeader title="Dashboard" description={formatDay(today)}
        actions={
          <Link href="/admin/pos" className={buttonClass()}>
            <Plus className="size-4" aria-hidden="true" />
            New order
          </Link>
        }
      />
      <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        <Figure label="New orders" value={overview.waiting} helper="Not started yet" href="/admin/pickups?status=received" />
        <Figure label="Sales for today" value={formatPrice(overview.salesToday)} helper={`${overview.ordersToday} ${overview.ordersToday === 1 ? "order" : "orders"}, cancelled ones left out`} href="/admin/reports" />
        <Figure label="Still to be paid" value={formatPrice(overview.unpaid.total)} helper={`${overview.unpaid.count} ${overview.unpaid.count === 1 ? "order" : "orders"}, from any day`} href="/admin/pickups?unpaid=1" />
        <Figure label="Running low" value={low.length} helper={low.length ? low.slice(0, 3).map((i) => i.name).join(", ") + (low.length > 3 ? " and more" : "") : stock.length ? "Enough of everything" : "Add your stock list first"} href="/admin/stock" />
      </div>
      <Card className="mt-6 overflow-hidden">
        <CardHeader
          title="To make and hand over"
          actions={
            <Link href="/admin/pickups" className={buttonClass("ghost", "sm")}>
              All orders
            </Link>
          }
        />
        {overview.open.length === 0 ? (
          <EmptyState icon={<ShoppingBag className="size-8" aria-hidden="true" />} title="No open orders" description="Orders you add show up here until they are collected." />
        ) : (
          <PickupTable orders={overview.open} showDate />
        )}
      </Card>
    </>
  );
}
