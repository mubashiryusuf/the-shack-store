import { HideOnRoutes } from "@/components/layout/hide-on-routes";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { GlassDock } from "@/components/layout/glass-dock";
import { JsonLd, restaurantJsonLd } from "@/components/business/json-ld";
import { WhatsAppTracking } from "@/components/business/whatsapp-tracking";
import { AnalyticsScripts } from "@/components/business/analytics-scripts";
import { MotionRoot } from "@/components/motion/motion-root";
import { loadChromeSettings, loadMenuSections } from "./_lib/queries";
import "./shack.css";

export const dynamic = "force-dynamic";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const [settings, sections] = await Promise.all([loadChromeSettings(), loadMenuSections()]);
  return (
    <div id="top" className="theme-store flex min-h-dvh flex-1 flex-col font-sans">
      <a href="#main" className="sr-only z-50 rounded-lg bg-white px-4 py-2 font-semibold text-night focus:not-sr-only focus:fixed focus:top-4 focus:left-4">
        Skip to content
      </a>
      {/* The hidden checkout page has its own slim header. */}
      <HideOnRoutes routes={["/checkout"]}>
        <SiteHeader settings={settings} />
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
      <JsonLd data={restaurantJsonLd([settings.instagramUrl, settings.facebookUrl, settings.tiktokUrl])} />
    </div>
  );
}
