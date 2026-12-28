import { Phone } from "lucide-react";
import type { SiteSettingsDTO } from "@/modules/settings/settings.types";
import { FREE_DELIVERY } from "@/content/business";
import { storeInfo } from "@/content/store-info";
import type { StoreTheme } from "@/lib/store-theme";
import { DishSearch } from "@/components/menu/dish-search";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";

/**
 * The sign, menu search, light/dark switch and phone number at the top of the page. It scrolls away with the page, so it
 * never covers anything; getting around happens in <GlassDock> at the bottom.
 */
export function SiteHeader({ settings, theme }: { settings: SiteSettingsDTO; theme: StoreTheme }) {
  const info = storeInfo(settings);
  const announcement = settings.announcementEnabled ? settings.announcementText.trim() : "";
  return (
    <>
      {announcement ? <p className="relative z-40 bg-glow px-5 py-2 text-center text-sm font-semibold text-night">{announcement}</p> : null}
      <header className="relative z-30 -mb-24 flex h-24 items-center justify-between gap-4 px-5 text-silver-50 md:px-[4vw]">
        <Logo storeName={settings.storeName} logoUrl={settings.logoUrl} />
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <p className="mr-2 hidden font-medium lg:block">{FREE_DELIVERY}</p>
          <div className="glass-pill flex rounded-full p-0.5">
            <DishSearch className="size-11" />
            <ThemeToggle initial={theme} className="size-11" />
          </div>
          <a href={info.telHref} className={"glass-pill press flex size-12 items-center justify-center gap-2.5 rounded-full font-semibold whitespace-nowrap max-[21.5rem]:hidden sm:w-auto sm:px-5"}>
            <Phone className="size-4.5" aria-hidden="true" strokeWidth={2.2} />
            <span className="max-sm:sr-only">{info.phone}</span>
          </a>
        </div>
      </header>
    </>
  );
}
