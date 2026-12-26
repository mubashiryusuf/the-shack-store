"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import Script from "next/script";
import { GA_ID, PIXEL_ID } from "@/modules/settings/settings.types";

type Fbq = (...args: unknown[]) => void;

/**
 * Meta counts a page view only when the pixel loads, so in-app navigation
 * (no full reload) is reported here. GA4 needs nothing: its enhanced
 * measurement already follows browser history changes.
 */
function PixelPageViews() {
  const pathname = usePathname();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false; // the base code already sent this one
      return;
    }
    (window as unknown as { fbq?: Fbq }).fbq?.("track", "PageView");
  }, [pathname]);
  return null;
}

/**
 * Google Analytics 4 and the Meta Pixel for the storefront, switched on by
 * pasting their IDs in Admin → Settings → Analytics & ads. Nothing loads while
 * an ID is empty. IDs are re-checked against strict patterns here because they
 * are written into inline scripts.
 *
 * Events sent elsewhere: WhatsApp clicks (generate_lead / Contact) in
 * whatsapp-tracking.tsx, and completed orders (purchase / Purchase) in
 * lib/analytics.ts.
 */
export function AnalyticsScripts({ gaId, pixelId }: { gaId: string; pixelId: string }) {
  const ga = GA_ID.test(gaId) ? gaId : "";
  const pixel = PIXEL_ID.test(pixelId) ? pixelId : "";

  return (
    <>
      {ga ? (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${ga}`} strategy="afterInteractive" />
          <Script id="ga4-init" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${ga}');`}
          </Script>
        </>
      ) : null}
      {pixel ? (
        <>
          <Script id="meta-pixel" strategy="afterInteractive">
            {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${pixel}');fbq('track','PageView');`}
          </Script>
          <PixelPageViews />
        </>
      ) : null}
    </>
  );
}
