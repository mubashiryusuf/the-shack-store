import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentCustomer } from "@/lib/customer-session";
import { safeAccountRedirect } from "@/lib/utils";
import { Container } from "@/components/ui/container";
import { CustomerRegisterForm } from "@/components/account/auth-forms";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Create account",
  robots: { index: false, follow: false },
};

export default async function AccountRegisterPage({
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
        <h1 className="mt-4 font-display text-5xl font-medium text-silver-50">Create account</h1>
        <p className="mt-4 text-sm leading-relaxed text-silver-400">
          Orders you place while signed in are saved to your account, so you can follow them from order to delivery.
        </p>
        <div className="mt-10">
          <CustomerRegisterForm next={next} />
        </div>
      </div>
    </Container>
  );
}
