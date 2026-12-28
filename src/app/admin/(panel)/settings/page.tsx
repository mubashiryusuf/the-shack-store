import type { Metadata } from "next";
import { getSettings } from "@/modules/settings/settings.service";
import { formatDateTime } from "@/lib/utils";
import { PageHeader } from "@/components/admin/ui";
import { SettingsForm } from "@/components/admin/settings-form";
import { PromoManager } from "@/components/admin/promo-manager";
import { listPromos } from "@/modules/promos/promo.service";
import { ChangePasswordForm } from "@/components/admin/change-password-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const [settings, promos] = await Promise.all([getSettings(), listPromos()]);

  return (
    <>
      <PageHeader
        title="Settings"
        description={settings.updatedAt ? `Last updated ${formatDateTime(settings.updatedAt)}` : "Not saved yet, showing the defaults."}
      />
      <PromoManager promos={promos} />
      <SettingsForm key={settings.updatedAt ?? "new"} settings={settings} />
      <div className="mt-10">
        <h2 className="mb-4 text-lg font-semibold text-neutral-900">Account security</h2>
        <ChangePasswordForm />
      </div>
    </>
  );
}
