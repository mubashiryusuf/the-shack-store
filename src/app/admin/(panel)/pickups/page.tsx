import type { Metadata } from "next";
import Link from "next/link";
import { Plus, ShoppingBag } from "lucide-react";
import { WEBSITE_ORDERS } from "@/content/business";
import { formatPrice } from "@/lib/utils";
import { listPickups } from "@/modules/pickups/pickup.service";
import { PICKUP_RULES, addDays, formatDay, isCalendarDate, tradingNow } from "@/modules/pickups/pickup.rules";
import { PICKUP_STATUSES, PICKUP_STATUS_LABELS, isSale } from "@/modules/pickups/pickup.types";
import { Button, Card, EmptyState, Input, PageHeader, buttonClass } from "@/components/admin/ui";
import { FilterSelect } from "@/components/admin/filter-bar";
import { LiveRefresh } from "@/components/admin/live-refresh";
import { PickupTable } from "@/components/admin/pickup-table";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Orders" };

export default async function PickupsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  const date = typeof query.date === "string" && isCalendarDate(query.date) ? query.date : undefined;
  const status = PICKUP_STATUSES.find((s) => s === query.status);
  const today = tradingNow().date;
  const unpaid = query.unpaid === "1";
  const orders = await listPickups(unpaid ? { unpaid: "1" } : { date, status });
  const total = orders.filter(isSale).reduce((n, o) => n + o.total, 0);

  return (
    <>
      <LiveRefresh />
      <PageHeader
        title="Orders"
        description={`${unpaid ? "Still to be paid, from any day" : date ? formatDay(date) : "Today and later"}: ${formatPrice(total)}. ${WEBSITE_ORDERS ? `New orders appear here by themselves. Each pickup time takes ${PICKUP_RULES.ordersPerSlot} orders.` : "Customers order on WhatsApp. Add each order in the point of sale."}`}
        actions={
          <>
            <Link href={unpaid ? "/admin/pickups" : "/admin/pickups?unpaid=1"} className={buttonClass("outline")}>
              {unpaid ? "All orders" : "Not paid"}
            </Link>
            {date && !unpaid ? (
              <>
                <Link href={`/admin/pickups?date=${addDays(date, -1)}`} className={buttonClass("outline")}>
                  Day before
                </Link>
                <Link href={`/admin/pickups?date=${addDays(date, 1)}`} className={buttonClass("outline")}>
                  Day after
                </Link>
              </>
            ) : (
              <Link href={`/admin/pickups?date=${today}`} className={buttonClass("outline")}>
                Today only
              </Link>
            )}
            <Link href="/admin/pos" className={buttonClass()}>
              <Plus className="size-4" aria-hidden="true" />
              New order
            </Link>
          </>
        }
      />
      <Card className="overflow-hidden">
        {/* A new date or status remounts the form so it shows the current filter. */}
        <form key={`${date}-${status}`} action="/admin/pickups" className="flex flex-wrap items-end gap-3 border-b border-neutral-200 p-3 sm:p-4">
          <div>
            <label htmlFor="filter-date" className="mb-1 block text-xs font-medium text-neutral-600">
              Day
            </label>
            <Input id="filter-date" type="date" name="date" defaultValue={date} />
          </div>
          <FilterSelect id="filter-status" name="status" label="Status" defaultValue={status}>
            <option value="">All</option>
            {PICKUP_STATUSES.map((s) => (
              <option key={s} value={s}>
                {PICKUP_STATUS_LABELS[s]}
              </option>
            ))}
          </FilterSelect>
          <Button type="submit">Show</Button>
          {date || status ? (
            <Link href="/admin/pickups" className={buttonClass("outline")}>
              Show all upcoming
            </Link>
          ) : null}
        </form>
        {orders.length === 0 ? (
          <EmptyState icon={<ShoppingBag className="size-8" aria-hidden="true" />} title={unpaid ? "Everything is paid" : "No orders here"} description={WEBSITE_ORDERS ? "Orders from the website show up as soon as customers place them." : "Add an order you took at the counter, on WhatsApp or by phone."} />
        ) : (
          <PickupTable orders={orders} showDate={!date || unpaid} />
        )}
      </Card>
    </>
  );
}
