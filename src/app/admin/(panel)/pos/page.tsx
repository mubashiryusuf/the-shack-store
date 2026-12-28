import type { Metadata } from "next";
import { loadMenu } from "@/app/(store)/_lib/queries";
import { toOrderDish } from "@/components/order/dish";
import { PosScreen } from "@/components/admin/pos-screen";
import { PageHeader } from "@/components/admin/ui";
import { tradingNow } from "@/modules/pickups/pickup.rules";
import { getPickupDays } from "@/modules/pickups/pickup.service";
import { listPromos } from "@/modules/promos/promo.service";
import { promoProblem } from "@/modules/promos/promo.types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Point of sale" };

export default async function PosPage() {
  const [sections, days, promos] = await Promise.all([loadMenu(), getPickupDays(), listPromos()]);
  const today = tradingNow().date;
  return (
    <>
      <PageHeader title="Point of sale" />
      <PosScreen
        sections={sections.map((s) => ({ slug: s.slug, name: s.name, dishes: s.dishes.map(toOrderDish) }))}
        days={days}
        // Only the ones running today; whether the bill is big enough is checked as it grows.
        promos={promos.filter((p) => promoProblem(p, Infinity, today) === null)}
        today={today}
      />
    </>
  );
}
