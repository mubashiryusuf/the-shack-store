import type { Metadata } from "next";
import Link from "next/link";
import { Plus, ShoppingBag } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import { getPickupsOverview } from "@/modules/pickups/pickup.service";
import { formatDay, kitchenNow } from "@/modules/pickups/pickup.rules";
import { productCounts } from "@/modules/dashboard/dashboard.repository";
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
  const [overview, dishes] = await Promise.all([getPickupsOverview(), productCounts()]);
  const today = kitchenNow().date;

  return (
    <>
      <LiveRefresh />
      <PageHeader title="Dashboard" description={formatDay(today)}
        actions={
          <Link href="/admin/pickups/new" className={buttonClass()}>
            <Plus className="size-4" aria-hidden="true" />
            New order
          </Link>
        }
      />
      <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        <Figure label="New orders" value={overview.waiting} helper="Not started yet" href="/admin/pickups?status=received" />
        <Figure label="Orders for today" value={overview.ordersToday} helper="Cancelled ones left out" href={`/admin/pickups?date=${today}`} />
        <Figure label="Sales for today" value={formatPrice(overview.salesToday)} helper="Paid at the counter" href={`/admin/pickups?date=${today}`} />
        <Figure label="Dishes on the menu" value={dishes.active} helper={`${dishes.total} including drafts`} href="/admin/products" />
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
