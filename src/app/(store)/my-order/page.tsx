import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/page-header";
import { Container } from "@/components/ui/container";
import { OrderTracker } from "@/components/order/order-tracker";

export const metadata: Metadata = {
  title: "My order",
  description: "Follow or cancel your takeaway order at The Shack.",
  robots: { index: false },
};

export default function MyOrderPage() {
  return (
    <>
      <PageHeader title="My order" />
      <Container className="pt-4 pb-24 sm:pb-32">
        <OrderTracker />
      </Container>
    </>
  );
}
