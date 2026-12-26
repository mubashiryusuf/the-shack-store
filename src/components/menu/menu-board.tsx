"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { WEBSITE_ORDERS } from "@/content/business";
import { cn, formatPrice } from "@/lib/utils";
import { Container } from "@/components/ui/container";
import { countItems, useBasket } from "@/components/order/basket";
import { orderLines, type OrderDish } from "@/components/order/dish";
import { OptionPicker, useDishChoice } from "@/components/order/option-picker";
import { QtyControl } from "@/components/order/qty-control";
import { DishSearch } from "./dish-search";
import { btn } from "@/components/shack/button";

export interface MenuBoardSection {
  slug: string;
  name: string;
  description: string;
  dishes: OrderDish[];
}

/** Tips a photo toward the pointer and moves a highlight across it. Mouse only. */
function tilt(e: PointerEvent<HTMLElement>) {
  if (e.pointerType !== "mouse") return;
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  el.style.setProperty("--tx", ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
  el.style.setProperty("--ty", ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
}
function untilt(e: PointerEvent<HTMLElement>) {
  e.currentTarget.style.removeProperty("--tx");
  e.currentTarget.style.removeProperty("--ty");
}

/** Goes straight to a section. The menu is long, and a glide drops a second tap made on the way. */
function jump(e: MouseEvent, slug: string) {
  const section = document.getElementById(slug);
  if (!section || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  e.nativeEvent.stopPropagation(); // keeps the smooth scroller out of it
  window.history.replaceState(window.history.state, "", `#${slug}`);
  section.scrollIntoView({ behavior: "instant" });
  section.focus({ preventScroll: true });
}

const tabCls = "flex h-11 shrink-0 items-center rounded-full px-5 font-semibold whitespace-nowrap transition-colors";

function DishCard({ dish, eager }: { dish: OrderDish; eager: boolean }) {
  const choice = useDishChoice(dish);
  const details = (
    <>
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="text-xl font-bold text-silver-50">{dish.name}</h3>
        <p className="text-lg font-bold whitespace-nowrap text-gold-300 tabular-nums">{formatPrice(choice.price)}</p>
      </div>
      {dish.description ? <p className="mt-1 max-w-[46ch]">{dish.description}</p> : null}
      <OptionPicker dish={dish} value={choice.option?.sku} onChange={choice.setPicked} className="mt-3" />
    </>
  );
  const control = <QtyControl id={choice.key} name={choice.name} soldOut={choice.soldOut} />;

  // A dish added in the admin without a photo: a compact card.
  if (!dish.image) {
    return (
      <li id={`dish-${dish.id}`} tabIndex={-1} data-dish className="dish-card flex scroll-mt-28 flex-col rounded-[1.75rem] bg-ink-850 p-5 outline-none sm:p-6">
        {details}
        <div className="mt-auto pt-5">{control}</div>
      </li>
    );
  }
  return (
    <li id={`dish-${dish.id}`} tabIndex={-1} data-dish className="dish-card flex scroll-mt-28 flex-col rounded-[2rem] outline-none">
      <div className="dish-tilt relative" onPointerMove={tilt} onPointerLeave={untilt}>
        <div className="relative aspect-[4/3.6] overflow-hidden rounded-[2rem] bg-ink-850">
          <Image src={dish.image} alt={dish.name} fill sizes="(min-width: 1024px) 32vw, (min-width: 640px) 46vw, 92vw" loading={eager ? "eager" : "lazy"} className={cn("dish-photo object-cover", dish.soldOut && "opacity-40 grayscale")} />
          <span aria-hidden="true" className="dish-glare absolute inset-0" />
        </div>
        <div className="absolute right-3 bottom-3">{control}</div>
      </div>
      <div className="mt-4 px-1">{details}</div>
    </li>
  );
}

/**
 * The menu as photos. Picks go into the basket, and a tray at the bottom leads to the order page.
 * A page showing one section passes `pages`, so the bar links to the other section pages, and
 * `prices` for the whole menu, so the tray's total also counts dishes picked elsewhere.
 */
export function MenuBoard({ sections, pages, prices }: { sections: MenuBoardSection[]; pages?: { slug: string; name: string }[]; prices?: Record<string, number> }) {
  const basket = useBasket();
  const [current, setCurrent] = useState(sections[0]?.slug);
  const tabs = useRef<HTMLDivElement>(null);
  const total = useMemo(
    () =>
      prices
        ? Object.entries(basket?.items ?? {}).reduce((n, [key, qty]) => n + (prices[key] ?? 0) * qty, 0)
        : orderLines(sections.flatMap((s) => s.dishes), basket).lines.reduce((n, l) => n + l.price * l.qty, 0),
    [sections, basket, prices],
  );
  const count = basket ? countItems(basket) : 0;

  // Marks the section being read in the bar above.
  useEffect(() => {
    const io = new IntersectionObserver((entries) => entries.forEach((e) => e.isIntersecting && setCurrent(e.target.id)), { rootMargin: "-30% 0px -65% 0px" });
    sections.forEach((s) => {
      const el = document.getElementById(s.slug);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, [sections]);

  // Keeps the current tab in view. Scrolls only the bar, never the page.
  useEffect(() => {
    const bar = tabs.current;
    const tab = bar?.querySelector<HTMLElement>('[aria-current]');
    if (bar && tab) bar.scrollTo({ left: tab.offsetLeft - (bar.clientWidth - tab.offsetWidth) / 2, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [current]);

  return (
    <>
      <nav aria-label="Menu sections" className="menu-tabs sticky top-0 z-30">
        <div className="flex items-center gap-2 pl-5 md:pl-[4vw]">
          <DishSearch className="size-11 shrink-0 bg-ink-800" />
          <div ref={tabs} className="no-scrollbar relative flex min-w-0 gap-2 overflow-x-auto py-3 pr-5 md:pr-[4vw]">
          {pages ? (
            <Link href="/menu" className={cn(tabCls, "bg-ink-800 text-silver-50 hover:bg-ink-700")}>
              Full menu
            </Link>
          ) : null}
          {pages?.map((s) => (
            <Link key={s.slug} href={`/menu/${s.slug}`} aria-current={current === s.slug ? "page" : undefined} className={cn(tabCls, current === s.slug ? "bg-glow text-night" : "bg-ink-800 text-silver-50 hover:bg-ink-700")}>
              {s.name}
            </Link>
          ))}
          {(pages ? [] : sections).map((s) => (
            <a
              key={s.slug}
              href={`#${s.slug}`}
              onClick={(e) => jump(e, s.slug)}
              aria-current={current === s.slug ? "true" : undefined}
              className={cn(tabCls, current === s.slug ? "bg-glow text-night" : "bg-ink-800 text-silver-50 hover:bg-ink-700")}
            >
              {s.name}
            </a>
          ))}
          </div>
        </div>
      </nav>

      <Container className="grid gap-20 pt-14 pb-24 sm:gap-28 sm:pt-20">
        {sections.map((s) => (
          <section key={s.slug} id={s.slug} tabIndex={-1} aria-labelledby={`${s.slug}-title`} className="scroll-mt-24 outline-none">
            <div className={cn("flex flex-wrap items-end justify-between gap-x-10 gap-y-3", pages && "sr-only")}>
              <h2 id={`${s.slug}-title`} className="display text-[clamp(2.25rem,6vw,4.5rem)] text-silver-50">
                {s.name}
              </h2>
              {s.description ? <p className="max-w-[38ch] text-lg sm:pb-1">{s.description}</p> : null}
            </div>
            <ul className={cn(!pages && "mt-8", "grid gap-x-5 gap-y-8 sm:grid-cols-2", s.dishes.length === 4 ? "lg:grid-cols-4" : s.dishes.length === 2 ? "lg:grid-cols-2" : "lg:grid-cols-3", s.dishes.some((d) => d.image) && "sm:gap-y-12")}>
              {s.dishes.map((d, i) => (
                <DishCard key={d.id} dish={d} eager={s === sections[0] && i < 3} />
              ))}
            </ul>
          </section>
        ))}
      </Container>

      {count > 0 ? (
        <div className="sticky bottom-[calc(6.25rem+env(safe-area-inset-bottom))] z-30 px-4">
          <div className="mx-auto flex max-w-xl items-center justify-between gap-3 rounded-full bg-glow py-1.5 pr-1.5 pl-6 text-night shadow-[0_1rem_3rem_rgb(245_82_31/0.45)] motion-safe:animate-rise [--focus:#0e0720]">
            <p className="leading-tight font-semibold" aria-live="polite">
              {count} {count === 1 ? "item" : "items"}
              <span className="block text-lg font-bold whitespace-nowrap tabular-nums sm:text-xl">{formatPrice(total)}</span>
            </p>
            <Link href="/order" className={btn("dark", "h-12 px-5 sm:h-13 sm:px-6 sm:text-lg")}>
              {WEBSITE_ORDERS ? "Choose pickup time" : "Order on WhatsApp"}
            </Link>
          </div>
        </div>
      ) : null}
    </>
  );
}
