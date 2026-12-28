import type { Metadata } from "next";
import { ClosingCard, ExpensesCard } from "@/components/admin/cash-panel";
import { Button, Input, PageHeader } from "@/components/admin/ui";
import { getCashDay, listExpenses, recentClosings } from "@/modules/cash/cash.service";
import { isCalendarDate, tradingNow } from "@/modules/pickups/pickup.rules";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Cash and expenses" };

export default async function CashPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const asked = (await searchParams).date;
  const today = tradingNow().date;
  const date = typeof asked === "string" && isCalendarDate(asked) && asked <= today ? asked : today;
  const month = date.slice(0, 7);
  const [day, earlier, expenses] = await Promise.all([getCashDay(date), recentClosings(date), listExpenses(`${month}-01`, `${month}-31`)]);
  return (
    <>
      <PageHeader
        title="Cash and expenses"
        description="The day runs until 6 AM, so you can count the drawer after closing time."
        actions={
          <form action="/admin/cash" className="flex items-end gap-2">
            <Input key={date} type="date" name="date" aria-label="Day" defaultValue={date} max={today} />
            <Button type="submit" variant="outline">Show</Button>
          </form>
        }
      />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <ClosingCard key={date} day={day} suggestion={earlier[0]?.counted ?? null} earlier={earlier} />
        <ExpensesCard key={`expenses-${date}`} expenses={expenses} month={new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`))} date={date} today={today} />
      </div>
    </>
  );
}
