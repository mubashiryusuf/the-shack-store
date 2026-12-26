import type { Metadata } from "next";
import { WEBSITE_ORDERS } from "@/content/business";
import { PageHeader } from "@/components/ui/page-header";
import { Container } from "@/components/ui/container";
import { toOrderDish } from "@/components/order/dish";
import { OrderForm } from "@/components/order/order-form";
import { loadMenu, loadPickupDays } from "../_lib/queries";

export const metadata: Metadata = {
  title: "Your order",
  description: WEBSITE_ORDERS ? "Choose a pickup time and place your takeaway order at The Shack." : "Send your takeaway order to The Shack on WhatsApp.",
  robots: { index: false },
};

export default async function OrderPage() {
  const [sections, days] = await Promise.all([loadMenu(), loadPickupDays()]);
  return (
    <>
      <PageHeader title="Your order" />
      <Container className="pt-4 pb-24 sm:pb-32">
        <OrderForm initialDays={days} dishes={sections.flatMap((s) => s.dishes).map(toOrderDish)} />
      </Container>
    </>
  );
}
