import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Lock } from "lucide-react";
import { Container } from "@/components/ui/container";
import { Logo } from "@/components/layout/logo";
import { CheckoutView } from "@/components/checkout/checkout-view";
import { getCurrentCustomer } from "@/lib/customer-session";
import { storeInfo } from "@/content/store-info";
import { checkoutAccounts } from "@/modules/settings/settings.types";
import { loadChromeSettings } from "../_lib/queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Checkout",
  robots: { index: false, follow: false },
};

export default async function CheckoutPage() {
  const [settings, customer] = await Promise.all([loadChromeSettings(), getCurrentCustomer().catch(() => null)]);
  const info = storeInfo(settings);
  const prefill = customer
    ? {
        name: customer.name,
        email: customer.email,
        phone: customer.phone,
        shippingAddress: customer.shippingAddress,
        city: customer.city,
        province: customer.province,
        postalCode: customer.postalCode,
      }
    : null;

  return (
    <>
      {/* Slim, distraction-free checkout header (the full site header is hidden here). */}
      <header className="border-b border-ink-700 bg-ink-950">
        <Container className="flex h-16 items-center justify-between gap-4">
          <Link
            href="/menu"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-silver-400 transition-colors hover:text-silver-50"
          >
            <ArrowLeft className="size-4" aria-hidden="true" strokeWidth={1.8} />
            <span className="hidden sm:inline">Back to the menu</span>
            <span className="sm:hidden">Menu</span>
          </Link>
          <Logo storeName={settings.storeName} logoUrl={settings.logoUrl} className="shrink-0" />
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-silver-300">
            <Lock className="size-4 text-gold-300" aria-hidden="true" strokeWidth={1.8} />
            <span className="hidden sm:inline">Secure checkout</span>
            <span className="sm:hidden">Secure</span>
          </p>
        </Container>
      </header>

      <Container className="py-6 sm:py-10">
        <h1 className="sr-only">Checkout</h1>
        <CheckoutView taxLabel={settings.taxLabel} prefill={prefill} accounts={checkoutAccounts(settings)} />
      </Container>

      <footer className="mt-auto border-t border-ink-700">
        <Container className="flex flex-col items-center justify-between gap-3 py-6 text-xs text-silver-500 sm:flex-row">
          <p>
            Need help? Call or WhatsApp{" "}
            <a href={info.telHref} className="text-silver-300 underline underline-offset-4 hover:text-silver-50">
              {info.phone}
            </a>
          </p>
          <nav aria-label="Legal" className="flex gap-5">
            <Link href="/terms" className="hover:text-silver-200">
              Terms
            </Link>
            <Link href="/privacy" className="hover:text-silver-200">
              Privacy
            </Link>
            <Link href="/contact" className="hover:text-silver-200">
              Contact
            </Link>
          </nav>
        </Container>
      </footer>
    </>
  );
}
