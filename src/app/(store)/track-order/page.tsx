import type { Metadata } from "next";
import Link from "next/link";
import { parseOrderNumber } from "@/modules/orders/order.types";
import { Container } from "@/components/ui/container";
import { TrackOrderForm } from "@/components/account/track-order-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Track your order",
  description: "Check the status of your The Shack order with your order number and phone number.",
  // Utility page: keep it out of Google (also disallowed in robots.ts).
  robots: { index: false, follow: true },
};

export default async function TrackOrderPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const initialOrderNumber = parseOrderNumber(Array.isArray(sp.order) ? sp.order[0] : sp.order) ?? "";

  return (
    <Container className="py-16 sm:py-20" narrow>
      <p className="text-sm font-medium text-gold-300">Order status</p>
      <h1 className="mt-4 font-display text-5xl font-medium text-silver-50 sm:text-6xl">Track your order</h1>
      <p className="mt-4 max-w-xl text-sm leading-relaxed text-silver-400">
        Enter the order number from your confirmation and the phone number you used at checkout.{" "}
        <Link href="/account" className="text-silver-100 underline underline-offset-4 hover:text-white">
          Have an account?
        </Link>{" "}
        All your orders are listed there.
      </p>
      <div className="mt-12">
        <TrackOrderForm initialOrderNumber={initialOrderNumber} />
      </div>
    </Container>
  );
}
