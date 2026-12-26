import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/admin-session";
import { safeAdminRedirect } from "@/lib/utils";
import { LoginForm } from "@/components/admin/login-form";
import Image from "next/image";
import { BRAND_MONOGRAM } from "@/components/layout/logo";
import { getAdminTheme } from "@/lib/admin-theme";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin sign in",
  robots: { index: false, follow: false, nocache: true },
};

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const nextParam = Array.isArray(sp.next) ? sp.next[0] : sp.next;
  const next = safeAdminRedirect(nextParam) ?? undefined;

  // A transient lookup failure should never block access to the sign-in form.
  const admin = await getCurrentAdmin().catch(() => null);
  if (admin) redirect(next ?? "/admin/dashboard");

  const theme = await getAdminTheme();

  return (
    <main data-admin-theme={theme} className="admin-root flex min-h-screen flex-1 items-center justify-center px-4 py-12 font-sans">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <Image
            src={BRAND_MONOGRAM.src}
            alt="The Shack"
            width={BRAND_MONOGRAM.width}
            height={BRAND_MONOGRAM.height}
            preload
            className="mb-4 h-24 w-auto drop-shadow-[0_0_30px_rgba(255,194,26,0.45)]"
          />
          <p className="text-2xl font-semibold text-neutral-900">The Shack</p>
          <p className="mt-2 text-sm text-neutral-500">Restaurant administration</p>
        </div>
        <div className="relative rounded-2xl border border-neutral-200 bg-white/80 p-6 shadow-[0_30px_80px_-30px_rgba(212,38,28,0.45)] sm:p-8">
          <span
            className="pointer-events-none absolute inset-x-8 -top-px h-px bg-linear-to-r from-transparent via-violet-400 to-transparent"
            aria-hidden="true"
          />
          <h1 className="mb-1 text-lg font-semibold text-neutral-900">Sign in</h1>
          <p className="mb-6 text-sm text-neutral-500">Use your administrator account to continue.</p>
          <LoginForm next={next} />
        </div>
        <p className="mt-6 text-center text-xs text-neutral-500">
          Accounts are created by the restaurant owner. Repeated failed attempts temporarily lock the account.
        </p>
      </div>
    </main>
  );
}
