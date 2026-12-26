import type { Metadata } from "next";
import { parseOrderNumber } from "@/modules/orders/order.types";
import { Container } from "@/components/ui/container";
import { OrderSuccessView } from "@/components/checkout/order-success-view";
import { mailProvider } from "@/lib/mailer";

export const metadata: Metadata = {
  title: "Order Confirmed",
  robots: { index: false, follow: false },
};

export default async function OrderSuccessPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const orderNumber = parseOrderNumber(Array.isArray(sp.order) ? sp.order[0] : sp.order);

  return (
    <Container className="py-20 sm:py-28">
      <OrderSuccessView orderNumber={orderNumber} emailEnabled={mailProvider() !== null} />
    </Container>
  );
}
