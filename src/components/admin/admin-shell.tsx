"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  Boxes,
  ChartColumn,
  ExternalLink,
  FolderTree,
  House,
  LayoutDashboard,
  LogOut,
  Moon,
  Sun,
  Mail,
  Menu,
  Settings,
  ShoppingBag,
  Star,
  Store,
  Users,
  Wallet,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { ONLINE_CHECKOUT } from "@/content/business";
import { apiClient } from "@/services/api-client";
import { cn } from "@/lib/utils";
import { BRAND_MONOGRAM } from "@/components/layout/logo";
import { ADMIN_THEME_COOKIE, type AdminTheme } from "@/lib/admin-theme-shared";
import { ToastProvider } from "./toast";

const NAV = [
  { href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/pos", label: "Point of sale", icon: Store },
  { href: "/admin/pickups", label: "Orders", icon: ShoppingBag },
  { href: "/admin/stock", label: "Stock", icon: Boxes },
  { href: "/admin/cash", label: "Cash and expenses", icon: Wallet },
  { href: "/admin/reports", label: "Reports", icon: ChartColumn },
  { href: "/admin/products", label: "Menu items", icon: UtensilsCrossed },
  { href: "/admin/categories", label: "Menu sections", icon: FolderTree },
  { href: "/admin/homepage", label: "Homepage", icon: House },
  // Hidden with the online checkout; the pages still exist.
  ...(ONLINE_CHECKOUT
    ? [
        { href: "/admin/orders", label: "Shop orders", icon: ShoppingBag },
        { href: "/admin/reviews", label: "Reviews", icon: Star },
        { href: "/admin/customers", label: "Customers", icon: Users },
        { href: "/admin/newsletter", label: "Newsletter", icon: Mail },
      ]
    : []),
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

export interface AdminShellProps {
  adminName: string;
  adminEmail: string;
  initialTheme?: AdminTheme;
  children: ReactNode;
}

/*
 * Colour note: inside .admin-root the neutral scale is remapped for the dark
 * theme (see globals.css), so `text-neutral-900` is near-white and
 * `bg-neutral-100` is a dark hover surface. `text-paper` is true white.
 */

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <ul className="space-y-1">
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <li key={href}>
            <Link
              href={href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500",
                active
                  ? "bg-linear-to-r from-violet-500/20 via-fuchsia-500/10 to-transparent text-neutral-900 shadow-[inset_0_0_0_1px_rgba(212,38,28,0.25)]"
                  : "text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900",
              )}
            >
              {active ? (
                <span
                  className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-linear-to-b from-violet-400 to-cyan-400 shadow-[0_0_12px_rgba(212,38,28,0.9)]"
                  aria-hidden="true"
                />
              ) : null}
              <Icon
                className={cn("size-4 shrink-0 transition-colors", active ? "text-violet-400" : "text-neutral-400 group-hover:text-violet-400")}
                aria-hidden="true"
              />
              {label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Store logo mark only (no wordmark), linking to the dashboard. */
function Brand({ className }: { className?: string }) {
  return (
    <Link
      href="/admin/dashboard"
      className="inline-flex items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
      aria-label="The Shack admin: dashboard"
    >
      <Image
        src={BRAND_MONOGRAM.src}
        alt=""
        width={BRAND_MONOGRAM.width}
        height={BRAND_MONOGRAM.height}
        preload
        className={cn("w-auto drop-shadow-[0_0_14px_rgba(255,194,26,0.35)]", className ?? "h-12")}
      />
    </Link>
  );
}

function ThemeToggle({ theme, onToggle, className }: { theme: AdminTheme; onToggle: () => void; className?: string }) {
  const dark = theme === "dark";
  return (
    <button
      type="button"
      onClick={onToggle}
      className={cn(
        "inline-flex items-center gap-2 rounded-lg border border-neutral-200 bg-neutral-50 p-2 text-neutral-600 transition-colors hover:border-violet-500/50 hover:text-violet-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500",
        className,
      )}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Light mode" : "Dark mode"}
    >
      {dark ? <Sun className="size-4" aria-hidden="true" /> : <Moon className="size-4" aria-hidden="true" />}
    </button>
  );
}

function SidebarContent({
  adminName,
  adminEmail,
  onNavigate,
  theme,
  onToggleTheme,
}: Omit<AdminShellProps, "children" | "initialTheme"> & { onNavigate?: () => void; theme: AdminTheme; onToggleTheme: () => void }) {
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  async function logout() {
    setLoggingOut(true);
    try {
      await apiClient.post("/auth/logout");
    } catch {
      // Even if the request fails (e.g. already expired), send the user to the login page.
    }
    router.replace("/admin/login");
    router.refresh();
  }

  const initials =
    adminName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join("") || "A";

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-20 shrink-0 items-center justify-between gap-2 border-b border-neutral-200 pr-14 pl-5 lg:pr-4">
        <Brand className="h-14" />
        <ThemeToggle theme={theme} onToggle={onToggleTheme} className="hidden lg:inline-flex" />
      </div>
      <nav className="flex-1 overflow-y-auto overscroll-contain px-3 py-4" aria-label="Admin">
        <NavLinks onNavigate={onNavigate} />
      </nav>
      <div className="space-y-2 border-t border-neutral-200 p-3">
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
        >
          <ExternalLink className="size-4 shrink-0" aria-hidden="true" />
          View site
          <span className="sr-only">(opens in a new tab)</span>
        </a>
        <div className="flex items-center gap-3 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2.5">
          <span
            className="grid size-8 shrink-0 place-items-center rounded-full bg-linear-to-br from-cyan-400 to-violet-500 text-xs font-semibold text-paper"
            aria-hidden="true"
          >
            {initials}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-neutral-900">{adminName}</p>
            <p className="truncate text-xs text-neutral-500">{adminEmail}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={logout}
          disabled={loggingOut}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-neutral-500 hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:opacity-60"
        >
          <LogOut className="size-4 shrink-0" aria-hidden="true" />
          {loggingOut ? "Signing out…" : "Log out"}
        </button>
      </div>
    </div>
  );
}

export function AdminShell({ adminName, adminEmail, initialTheme = "dark", children }: AdminShellProps) {
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState<AdminTheme>(initialTheme);

  function toggleTheme() {
    const next: AdminTheme = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.cookie = `${ADMIN_THEME_COOKIE}=${next}; path=/admin; max-age=31536000; samesite=lax`;
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  return (
    <ToastProvider>
      <div data-admin-theme={theme} className="admin-root min-h-screen font-sans text-neutral-800 print:min-h-0 print:bg-white">
        <a
          href="#admin-main"
          className="sr-only z-[70] rounded-lg bg-violet-600 px-3 py-2 text-sm font-medium text-paper focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
        >
          Skip to content
        </a>

        {/* Desktop sidebar */}
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-neutral-200 bg-white/95 backdrop-blur-xl lg:block print:hidden">
          <SidebarContent adminName={adminName} adminEmail={adminEmail} theme={theme} onToggleTheme={toggleTheme} />
        </aside>

        {/* Mobile drawer */}
        {open ? (
          <div className="fixed inset-0 z-50 lg:hidden print:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
            <div className="admin-fade-in absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setOpen(false)} aria-hidden="true" />
            <aside className="admin-drawer-in absolute inset-y-0 left-0 w-72 max-w-[85%] border-r border-neutral-200 bg-white shadow-[0_0_60px_-10px_rgba(212,38,28,0.5)]">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="absolute top-4 right-3 z-10 rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
                aria-label="Close navigation"
                autoFocus
              >
                <X className="size-5" aria-hidden="true" />
              </button>
              <SidebarContent adminName={adminName} adminEmail={adminEmail} theme={theme} onToggleTheme={toggleTheme} onNavigate={() => setOpen(false)} />
            </aside>
          </div>
        ) : null}

        <div className="min-w-0 overflow-x-clip lg:pl-64 print:overflow-visible print:pl-0">
          {/* Mobile top bar */}
          <header className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b border-neutral-200 bg-white/85 px-4 backdrop-blur-xl lg:hidden print:hidden">
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="-ml-1 rounded-lg p-2 text-neutral-700 hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
              aria-label="Open navigation"
              aria-expanded={open}
            >
              <Menu className="size-5" aria-hidden="true" />
            </button>
            <Brand className="h-10" />
            <ThemeToggle theme={theme} onToggle={toggleTheme} className="ml-auto" />
          </header>

          <main id="admin-main" className="mx-auto w-full max-w-7xl min-w-0 px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-8 print:max-w-none print:p-0">
            {children}
          </main>
        </div>
      </div>
    </ToastProvider>
  );
}
