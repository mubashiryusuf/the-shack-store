"use client";

import { useState, type MouseEvent } from "react";
import { flushSync } from "react-dom";
import { STORE_THEME_COOKIE, THEME_BAR, type StoreTheme } from "@/lib/store-theme";
import { cn } from "@/lib/utils";
import { ThemeGlyph } from "./header-icons";

/** Switches the storefront between dark and light. The new colours spread out from the button. */
export function ThemeToggle({ initial, className }: { initial: StoreTheme; className?: string }) {
  const [theme, setTheme] = useState(initial);
  const next: StoreTheme = theme === "dark" ? "light" : "dark";

  function toggle(e: MouseEvent<HTMLButtonElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
    const apply = () => {
      document.cookie = `${STORE_THEME_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
      document.getElementById("top")?.setAttribute("data-theme", next);
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_BAR[next]);
      flushSync(() => setTheme(next));
    };
    if (!document.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return apply();
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    document
      .startViewTransition(apply)
      .ready.then(() =>
        document.documentElement.animate(
          { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
          { duration: 550, easing: "cubic-bezier(0.22, 1, 0.36, 1)", pseudoElement: "::view-transition-new(root)" },
        ),
      )
      .catch(() => {}); // skipped, e.g. by a second tap: the colours have changed all the same
  }

  return (
    <button type="button" onClick={toggle} aria-label={`Switch to ${next} mode`} title={`${next === "light" ? "Light" : "Dark"} mode`} className={cn("press hi-button grid place-items-center rounded-full", className)}>
      <ThemeGlyph mode={theme} className="size-5.5 overflow-visible" />
    </button>
  );
}
