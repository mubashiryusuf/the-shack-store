import type { Metadata } from "next";
import Link from "next/link";
import { getPickupDays } from "@/modules/pickups/pickup.service";
import { loadMenu } from "@/app/(store)/_lib/queries";
import { toOrderDish } from "@/components/order/dish";
import { NewOrderForm } from "@/components/admin/new-order-form";
import { PageHeader, buttonClass } from "@/components/admin/ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "New order" };

export default async function NewPickupPage() {
  const [sections, days] = await Promise.all([loadMenu(), getPickupDays()]);
  return (
    <>
      <PageHeader
        title="New order"
        description="For orders taken at the counter, on WhatsApp or by phone. They count towards today's sales like any other."
        actions={
          <Link href="/admin/pickups" className={buttonClass("outline")}>
            Back to orders
          </Link>
        }
      />
      <NewOrderForm sections={sections.map((s) => ({ slug: s.slug, name: s.name, dishes: s.dishes.map(toOrderDish) }))} days={days} />
    </>
  );
}
