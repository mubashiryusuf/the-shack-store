import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { STORE_THEME_COOKIE, THEME_BAR, parseStoreTheme } from "@/lib/store-theme";
import { HideOnRoutes } from "@/components/layout/hide-on-routes";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { GlassDock } from "@/components/layout/glass-dock";
import { JsonLd, restaurantJsonLd, websiteJsonLd } from "@/components/business/json-ld";
import { WhatsAppTracking } from "@/components/business/whatsapp-tracking";
import { AnalyticsScripts } from "@/components/business/analytics-scripts";
import { StoreInfoProvider } from "@/components/business/store-info-provider";
import { storeInfo } from "@/content/store-info";
import { MotionRoot } from "@/components/motion/motion-root";
import { loadChromeSettings, loadMenuSections } from "./_lib/queries";
import "./shack.css";

export const dynamic = "force-dynamic";

const readTheme = async () => parseStoreTheme((await cookies()).get(STORE_THEME_COOKIE)?.value);

export async function generateMetadata(): Promise<Metadata> {
  const { googleVerification } = await loadChromeSettings();
  return googleVerification ? { verification: { google: googleVerification } } : {};
}

export async function generateViewport(): Promise<Viewport> {
  return { themeColor: THEME_BAR[await readTheme()] };
}

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const [settings, sections, theme] = await Promise.all([loadChromeSettings(), loadMenuSections(), readTheme()]);
  const info = storeInfo(settings);
  return (
    <StoreInfoProvider info={info}>
    <div id="top" data-theme={theme} className="theme-store flex min-h-dvh flex-1 flex-col font-sans">
      <a href="#main" className="sr-only z-50 rounded-lg bg-white px-4 py-2 font-semibold text-night focus:not-sr-only focus:fixed focus:top-4 focus:left-4">
        Skip to content
      </a>
      {/* The hidden checkout page has its own slim header. */}
      <HideOnRoutes routes={["/checkout"]}>
        <SiteHeader settings={settings} theme={theme} />
      </HideOnRoutes>
      <main id="main" className="flex flex-1 flex-col">
        {children}
      </main>
      <HideOnRoutes routes={["/checkout"]}>
        <SiteFooter settings={settings} sections={sections} />
      </HideOnRoutes>
      <HideOnRoutes routes={["/checkout"]}>
        <GlassDock />
      </HideOnRoutes>
      <WhatsAppTracking />
      <AnalyticsScripts gaId={settings.gaMeasurementId} pixelId={settings.metaPixelId} />
      <MotionRoot />
      <JsonLd data={websiteJsonLd()} />
      <JsonLd data={restaurantJsonLd(info, [settings.instagramUrl, settings.facebookUrl, settings.tiktokUrl])} />
    </div>
    </StoreInfoProvider>
  );
}
