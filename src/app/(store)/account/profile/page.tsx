import type { Metadata } from "next";
import { requireCustomerPage } from "@/lib/customer-session";
import { Container } from "@/components/ui/container";
import { AccountHeader } from "@/components/account/account-header";
import { ChangePasswordForm, ProfileForm } from "@/components/account/account-settings";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "My profile",
  robots: { index: false, follow: false },
};

export default async function AccountProfilePage() {
  const customer = await requireCustomerPage("/account/profile");

  return (
    <Container className="py-16 sm:py-20">
      <AccountHeader name={customer.name} active="profile" />
      <div className="mt-12 flex max-w-3xl flex-col gap-16">
        <section aria-labelledby="details-heading">
          <h2 id="details-heading" className="font-display text-3xl font-medium text-silver-50">
            Your details
          </h2>
          <p className="mt-2 text-sm text-silver-400">Used to pre-fill checkout. You can still change them for each order.</p>
          <div className="mt-8">
            <ProfileForm account={customer} />
          </div>
        </section>
        <section aria-labelledby="password-heading" className="border-t border-ink-700 pt-12">
          <h2 id="password-heading" className="font-display text-3xl font-medium text-silver-50">
            Password
          </h2>
          <div className="mt-8">
            <ChangePasswordForm />
          </div>
        </section>
      </div>
    </Container>
  );
}
