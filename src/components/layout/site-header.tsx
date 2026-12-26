import { Phone } from "lucide-react";
import type { SiteSettingsDTO } from "@/modules/settings/settings.types";
import { BUSINESS, FREE_DELIVERY, TEL_HREF } from "@/content/business";
import { btn } from "@/components/shack/button";
import { Logo } from "./logo";

/**
 * The sign and a phone number at the top of the page. It scrolls away with the page, so it
 * never covers anything; getting around happens in <GlassDock> at the bottom.
 */
export function SiteHeader({ settings }: { settings: SiteSettingsDTO }) {
  const announcement = settings.announcementEnabled ? settings.announcementText.trim() : "";
  return (
    <>
      {announcement ? <p className="relative z-40 bg-glow px-5 py-2 text-center text-sm font-semibold text-night">{announcement}</p> : null}
      <header className="relative z-30 -mb-24 flex h-24 items-center justify-between gap-4 px-5 text-white md:px-[4vw]">
        <Logo storeName={settings.storeName} logoUrl={settings.logoUrl} />
        <div className="flex items-center gap-5">
          <p className="hidden font-medium lg:block">{FREE_DELIVERY}</p>
          <a href={TEL_HREF} className={btn("glass", "size-12 sm:w-auto sm:px-5")}>
            <Phone className="size-4.5" aria-hidden="true" strokeWidth={2.2} />
            <span className="max-sm:sr-only">{BUSINESS.phone}</span>
          </a>
        </div>
      </header>
    </>
  );
}
