"use client";

import { useEffect } from "react";

type Tracker = {
  gtag?: (...args: unknown[]) => void;
  fbq?: (...args: unknown[]) => void;
  dataLayer?: unknown[];
};

/** Fired on window after any WhatsApp click (the floating button stops pulsing). */
export const WA_CLICK_EVENT = "the-shack:whatsapp-click";

/**
 * One listener for every WhatsApp link on the page. Sends GA4 `generate_lead`,
 * Meta Pixel `Contact` and a dataLayer event when those tools are installed,
 * with the product and the placement (header / hero / card / details / floating).
 */
export function WhatsAppTracking() {
  useEffect(() => {
    function onClick(event: MouseEvent) {
      const link = (event.target as Element | null)?.closest?.("a[href*='wa.me/']");
      if (!(link instanceof HTMLAnchorElement)) return;
      // The product page holds the link back until the delivery form is complete: not a lead yet.
      if (link.dataset.waBlocked === "true") return;
      const placement = link.dataset.wa || link.closest("[data-wa-section]")?.getAttribute("data-wa-section") || "other";
      const product = link.dataset.waProduct || "";
      const option = link.dataset.waOption || "";
      const w = window as unknown as Tracker;
      const params = { placement, product, option, method: "whatsapp" };
      try {
        w.gtag?.("event", "generate_lead", params);
        w.fbq?.("track", "Contact", params);
        w.dataLayer?.push({ event: "whatsapp_click", ...params });
      } catch {
        // Analytics must never block the WhatsApp link.
      }
      window.dispatchEvent(new CustomEvent(WA_CLICK_EVENT, { detail: params }));
    }
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);
  return null;
}
