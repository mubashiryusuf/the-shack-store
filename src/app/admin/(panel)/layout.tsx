import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/admin-session";
import { AdminShell } from "@/components/admin/admin-shell";
import { StoreInfoProvider } from "@/components/business/store-info-provider";
import { loadStoreInfo } from "@/app/(store)/_lib/queries";
import { getAdminTheme } from "@/lib/admin-theme";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · The Shack Admin" },
  robots: { index: false, follow: false, nocache: true },
};

export default async function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/admin/login");

  const [info, theme] = await Promise.all([loadStoreInfo(), getAdminTheme()]);
  return (
    <AdminShell adminName={admin.name} adminEmail={admin.email} initialTheme={theme}>
      <StoreInfoProvider info={info}>{children}</StoreInfoProvider>
    </AdminShell>
  );
}
