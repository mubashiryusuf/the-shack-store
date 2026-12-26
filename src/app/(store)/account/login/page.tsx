import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentCustomer } from "@/lib/customer-session";
import { safeAccountRedirect } from "@/lib/utils";
import { Container } from "@/components/ui/container";
import { CustomerLoginForm } from "@/components/account/auth-forms";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false, follow: false },
};

export default async function AccountLoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const next = safeAccountRedirect(Array.isArray(sp.next) ? sp.next[0] : sp.next) ?? "/account";
  if (await getCurrentCustomer()) redirect(next);

  return (
    <Container className="py-16 sm:py-24">
      <div className="mx-auto max-w-md">
        <p className="text-sm font-medium text-gold-300">My account</p>
        <h1 className="mt-4 font-display text-5xl font-medium text-silver-50">Sign in</h1>
        <p className="mt-4 text-sm leading-relaxed text-silver-400">
          See your orders, track deliveries and check out faster. You can still order as a guest without an account.
        </p>
        <div className="mt-10">
          <CustomerLoginForm next={next} />
        </div>
        <p className="mt-10 border-t border-ink-700 pt-6 text-center text-xs text-silver-500">
          Store owner or staff? Admin accounts sign in separately at{" "}
          <Link href="/admin/login" className="text-silver-300 underline underline-offset-4 hover:text-white">
            Admin sign-in
          </Link>
          .
        </p>
      </div>
    </Container>
  );
}
