import Link from "next/link";
import { cn } from "@/lib/utils";
import { SignOutButton } from "./account-settings";

const TABS = [
  { href: "/account", label: "Orders", key: "orders" },
  { href: "/account/profile", label: "Profile", key: "profile" },
] as const;

/** Heading + tab navigation shared by the signed-in account pages. */
export function AccountHeader({ name, active }: { name: string; active: (typeof TABS)[number]["key"] }) {
  return (
    <div>
      <p className="text-sm font-medium text-gold-300">My account</p>
      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <h1 className="font-display text-5xl font-medium text-silver-50 sm:text-6xl">Hello, {name.split(" ")[0]}</h1>
        <SignOutButton />
      </div>
      <nav aria-label="Account" className="mt-10 border-b border-ink-700">
        <ul className="flex gap-8">
          {TABS.map((tab) => (
            <li key={tab.key}>
              <Link
                href={tab.href}
                aria-current={active === tab.key ? "page" : undefined}
                className={cn(
                  "-mb-px inline-block border-b py-3 text-sm transition-colors",
                  active === tab.key ? "border-silver-100 text-silver-50" : "border-transparent text-silver-400 hover:text-silver-100",
                )}
              >
                {tab.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
