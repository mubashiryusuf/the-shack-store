import { Palette, ShieldCheck, Truck } from "lucide-react";
import { cn } from "@/lib/utils";

const BADGES = [
  {
    icon: Palette,
    title: "Free digital mockup approval",
    body: "You approve the design before we start.",
  },
  {
    icon: ShieldCheck,
    title: "100% breakage-free packaging guarantee",
    body: "Safe packing, and a free replacement if anything breaks in transit.",
  },
  {
    icon: Truck,
    title: "3–4 working days delivery",
    body: "Delivered anywhere in Pakistan after mockup approval.",
  },
] as const;

/** The store's guarantees, shown on product and checkout pages. */
export function TrustBadges({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <ul className={cn("grid gap-2.5", !compact && "sm:grid-cols-3", className)} aria-label="Our guarantees">
      {BADGES.map(({ icon: Icon, title, body }) => (
        <li key={title} className="flex items-start gap-3 rounded-xl border border-ink-700 bg-ink-900 p-3">
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-gold-400/40 bg-gold-400/10 text-gold-300">
            <Icon className="size-4" aria-hidden="true" strokeWidth={1.7} />
          </span>
          <span className="min-w-0">
            <span className="block text-xs font-semibold leading-snug text-silver-50">{title}</span>
            <span className="mt-0.5 block text-[0.7rem] leading-relaxed text-silver-400">{body}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
