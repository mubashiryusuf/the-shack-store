"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { House, MapPin, ReceiptText, ShoppingBag, UtensilsCrossed, type LucideIcon } from "lucide-react";
import { WEBSITE_ORDERS } from "@/content/business";
import { cn } from "@/lib/utils";
import { countItems, useBasket } from "@/components/order/basket";

const LINKS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/", label: "Home", icon: House },
  { href: "/menu", label: "Menu", icon: UtensilsCrossed },
  // WhatsApp orders are followed in the chat. The page stays up for orders placed earlier.
  ...(WEBSITE_ORDERS ? [{ href: "/my-order", label: "My order", icon: ReceiptText }] : []),
  { href: "/contact", label: "Find us", icon: MapPin },
];

/**
 * Main navigation a crystal-glass dock floating at the bottom on every screen size, full width
 * on phones. Scrolling down shrinks it to icons, scrolling up brings the labels back, and a clearer
 * piece of glass slides to the page you are on. Styles: ".crystal" and ".dock" in shack.css.
 */
export function GlassDock() {
  const pathname = usePathname();
  const rootRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const basket = useBasket();
  const count = basket ? countItems(basket) : 0;

  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (Math.abs(y - last) < 12) return; // ignore jitter
      const atEnd = y + window.innerHeight > document.documentElement.scrollHeight - 80;
      if (rootRef.current) rootRef.current.dataset.compact = String(y > last && y > 200 && !atEnd);
      last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const place = () => {
      const item = list.querySelector<HTMLElement>('[aria-current="page"]')?.parentElement;
      list.dataset.lens = String(Boolean(item));
      if (!item) return;
      list.style.setProperty("--lens-x", `${item.offsetLeft}px`);
      list.style.setProperty("--lens-w", `${item.offsetWidth}px`);
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(list);
    list.querySelectorAll("li").forEach((li) => ro.observe(li));
    return () => ro.disconnect();
  }, [pathname]);

  return (
    <nav ref={rootRef} aria-label="Main" className="dock">
      <div className="crystal dock-bar">
        <ul ref={listRef} className="dock-list">
          {LINKS.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link href={href} aria-current={pathname === href ? "page" : undefined} className="dock-item">
                <Icon className="size-5.5 shrink-0" aria-hidden="true" strokeWidth={1.9} />
                <span className="dock-label">{label}</span>
              </Link>
            </li>
          ))}
        </ul>
        <Link href="/order" data-basket aria-current={pathname === "/order" ? "page" : undefined} className={cn("dock-item press relative rounded-full bg-glow text-night hover:bg-silver-50 hover:text-ink-950")}>
          <ShoppingBag className="size-5.5 shrink-0" aria-hidden="true" strokeWidth={2.1} />
          <span className="dock-label">Order</span>
          {count > 0 ? (
            <span key={count} className="qty-bump absolute -top-1.5 -right-0.5 grid h-6 min-w-6 place-items-center rounded-full bg-white px-1.5 text-sm font-bold text-night tabular-nums ring-2 ring-night">
              {count}
              <span className="sr-only"> {count === 1 ? "item" : "items"}</span>
            </span>
          ) : null}
        </Link>
      </div>
    </nav>
  );
}
