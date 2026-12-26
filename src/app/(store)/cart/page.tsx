import type { Metadata } from "next";
import { Container } from "@/components/ui/container";
import { CartView } from "@/components/cart/cart-view";
import { loadChromeSettings } from "../_lib/queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your Bag",
  robots: { index: false, follow: false },
};

export default async function CartPage() {
  const settings = await loadChromeSettings();
  return (
    <Container className="py-16 sm:py-20">
      <h1 className="font-display text-5xl font-medium text-silver-50 sm:text-6xl">Your Bag</h1>
      <div className="mt-12">
        <CartView taxLabel={settings.taxLabel} />
      </div>
    </Container>
  );
}
