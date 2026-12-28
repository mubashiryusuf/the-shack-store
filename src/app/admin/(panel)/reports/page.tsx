import type { Metadata } from "next";
import Link from "next/link";
import { Download, TrendingDown, TrendingUp } from "lucide-react";
import { SalesChart } from "@/components/admin/sales-chart";
import { Button, Card, CardBody, CardHeader, Input, PageHeader, buttonClass } from "@/components/admin/ui";
import { cn, formatPrice } from "@/lib/utils";
import { EXPENSE_LABELS } from "@/modules/cash/cash.types";
import { addDays, formatDay, tradingNow } from "@/modules/pickups/pickup.rules";
import { ORDER_TYPE_LABELS, PAY_METHOD_LABELS } from "@/modules/pickups/pickup.types";
import { daysBetween, getReport, reportRange } from "@/modules/reports/report.service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Reports" };

const money = (n: number) => (n < 0 ? `- ${formatPrice(-n)}` : formatPrice(n));

/** Labelled bars, biggest first. */
function Bars({ rows, empty }: { rows: { label: string; value: number; text: string }[]; empty: string }) {
  if (rows.length === 0) return <p className="text-sm text-neutral-600">{empty}</p>;
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.label} className="text-sm">
          <div className="flex justify-between gap-3">
            <span className="text-neutral-800">{r.label}</span>
            <span className="shrink-0 font-semibold text-neutral-900 tabular-nums">{r.text}</span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-neutral-200" aria-hidden="true">
            <div className="h-full rounded-full bg-violet-500" style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const today = tradingNow().date;
  const { from, to } = reportRange(await searchParams);
  const length = daysBetween(from, to);
  const [r, before] = await Promise.all([getReport(from, to), getReport(addDays(from, -length), addDays(from, -1))]);
  const trend = before.sales > 0 ? Math.round(((r.sales - before.sales) / before.sales) * 100) : null;
  const Trend = (trend ?? 0) < 0 ? TrendingDown : TrendingUp;
  const ranges = [
    { label: "Today", from: today },
    { label: "Last 7 days", from: addDays(today, -6) },
    { label: "This month", from: `${today.slice(0, 7)}-01` },
    { label: "Last 30 days", from: addDays(today, -29) },
  ];
  // On the 1st, "This month" is the same day as "Today".
  const current = ranges.find((x) => x.from === from && to === today)?.label;

  return (
    <>
      <PageHeader
        title="Reports"
        description={from === to ? formatDay(from) : `${formatDay(from)} to ${formatDay(to)}`}
        actions={
          <a href={`/api/v1/admin/reports/export?from=${from}&to=${to}`} className={buttonClass("outline")} download>
            <Download className="size-4" aria-hidden="true" />
            Download for Excel
          </a>
        }
      />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Period" className="flex flex-wrap gap-2">
          {ranges.map((x) => (
            <Link key={x.label} href={`/admin/reports?from=${x.from}&to=${today}`} aria-current={x.label === current ? "page" : undefined} className={buttonClass(x.label === current ? "primary" : "secondary")}>
              {x.label}
            </Link>
          ))}
        </nav>
        <form key={`${from}-${to}`} action="/admin/reports" className="flex flex-wrap items-center gap-2">
          <Input type="date" name="from" aria-label="From" defaultValue={from} max={today} className="w-auto!" />
          <span className="text-sm text-neutral-600">to</span>
          <Input type="date" name="to" aria-label="To" defaultValue={to} className="w-auto!" />
          <Button type="submit" variant="outline">Show</Button>
        </form>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr] lg:gap-6">
        <Card className="h-fit">
          <CardBody className="sm:p-6!">
            <p className="text-sm font-medium text-neutral-600">Sales</p>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <p className="text-4xl font-semibold tracking-tight text-neutral-900 tabular-nums sm:text-5xl">{formatPrice(r.sales)}</p>
              {trend !== null ? (
                <p className={cn("inline-flex items-center gap-1 text-sm font-medium", trend < 0 ? "text-red-700" : "text-emerald-700")}>
                  <Trend className="size-4" aria-hidden="true" />
                  {Math.abs(trend)}% {trend < 0 ? "less" : "more"} than {length === 1 ? "the day before" : `the ${length} days before`}
                </p>
              ) : null}
            </div>
            <p className="mt-2 text-sm text-neutral-600 tabular-nums">
              {r.orders} {r.orders === 1 ? "order" : "orders"}
              {r.orders ? `, ${formatPrice(Math.round(r.sales / r.orders))} on average` : ""}
              {r.discounts ? `, after ${formatPrice(r.discounts)} in discounts` : ""}
              {r.cancelled ? `. ${r.cancelled} cancelled or not collected` : ""}
            </p>
            {length > 1 ? <div className="mt-6"><SalesChart key={`${from}-${to}`} days={r.days} /></div> : null}
          </CardBody>
        </Card>

        <Card className="h-fit">
          <CardHeader title="Estimated profit" />
          <CardBody>
            <dl className="space-y-2 text-sm text-neutral-600 tabular-nums">
              <div className="flex justify-between"><dt>Sales</dt><dd>{formatPrice(r.sales)}</dd></div>
              <div className="flex justify-between"><dt>What the food cost</dt><dd>- {formatPrice(r.dishCost)}</dd></div>
              <div className="flex justify-between"><dt>Expenses</dt><dd>- {formatPrice(r.expenses)}</dd></div>
              <div className="flex items-baseline justify-between border-t border-neutral-200 pt-3 text-neutral-900">
                <dt className="font-medium">Profit</dt>
                <dd className={cn("text-2xl font-semibold", r.profit < 0 && "text-red-700")}>{money(r.profit)}</dd>
              </div>
            </dl>
            {r.uncosted > 0 ? (
              <p className="mt-4 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
                {r.uncosted} {r.uncosted === 1 ? "item was" : "items were"} sold without a cost price, so the real profit is lower. Add it in <Link href="/admin/products" className="font-medium underline underline-offset-2">Menu items</Link>.
              </p>
            ) : null}
            <p className="mt-4 text-xs text-neutral-600">Stock bought: {formatPrice(r.purchases)}. It isn&apos;t taken off here, because the cost of the food sold already covers what was used.</p>
          </CardBody>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2 lg:mt-6 lg:gap-6">
        <Card className="h-fit">
          <CardHeader title="Best sellers" />
          <CardBody><Bars empty="Nothing sold in this period." rows={r.topDishes.map((d) => ({ label: d.name, value: d.qty, text: `${d.qty} sold, ${formatPrice(d.total)}` }))} /></CardBody>
        </Card>
        <div className="space-y-4 lg:space-y-6">
          <Card>
            <CardHeader title="How they paid" />
            <CardBody><Bars empty="No payments in this period." rows={r.byMethod.map((m) => ({ label: m.method === "unpaid" ? "Not paid yet" : m.method ? PAY_METHOD_LABELS[m.method] : "Not recorded", value: m.total, text: formatPrice(m.total) }))} /></CardBody>
          </Card>
          <Card>
            <CardHeader title="Takeaway and delivery" />
            <CardBody><Bars empty="No orders in this period." rows={r.orders ? r.byType.map((t) => ({ label: `${ORDER_TYPE_LABELS[t.type]} (${t.orders})`, value: t.total, text: formatPrice(t.total) })) : []} /></CardBody>
          </Card>
          <Card>
            <CardHeader title="Expenses" />
            <CardBody><Bars empty="No expenses in this period." rows={r.byCategory.map((c) => ({ label: EXPENSE_LABELS[c.category], value: c.total, text: formatPrice(c.total) }))} /></CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
