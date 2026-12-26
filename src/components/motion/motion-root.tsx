"use client";

import { useEffect } from "react";

/**
 * Starts the storefront's scroll motion. Renders nothing.
 *
 * The animation code (GSAP, ScrollTrigger, SplitText, Lenis) is a separate
 * chunk fetched only after the page is idle, so it never competes with the
 * banner image, product photos or first interaction. Under reduced motion the
 * chunk is not downloaded at all.
 */
export function MotionRoot() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = document.getElementById("main");
    if (!root) return;

    let stop: (() => void) | undefined;
    let cancelled = false;
    const load = () =>
      import("./engine")
        .then(({ startMotion }) => {
          if (!cancelled) stop = startMotion(root);
        })
        .catch((error: unknown) => console.warn("[motion] not started", error)); // page stays fully visible

    const idle = window.requestIdleCallback
      ? window.requestIdleCallback(load, { timeout: 1500 })
      : window.setTimeout(load, 300);

    return () => {
      cancelled = true;
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
      stop?.();
    };
  }, []);

  return null;
}
