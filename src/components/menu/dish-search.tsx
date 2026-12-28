"use client";

/**
 * Menu search. At rest it is one round icon; a tap opens it into a full search field that
 * lists dishes while you type. The opening is based on "Expanding search" by xevrion:
 * https://21st.dev/@xevrion/components/xevrion-expanding-search
 */
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Search, X } from "lucide-react";
import { cn, formatPrice } from "@/lib/utils";
import type { ProductDTO } from "@/modules/products/product.types";
import { apiClient } from "@/services/api-client";
import { toOrderDish, type OrderDish } from "@/components/order/dish";
import { QtyControl } from "@/components/order/qty-control";
import { searchDishes } from "@/components/order/search-dishes";
import { btn } from "@/components/shack/button";
import { SearchGlyph } from "@/components/layout/header-icons";

type Found = OrderDish & { sectionName: string };

const LIMIT = 12;
/** Kept between openings and pages, and read again when it is a minute old. */
let menu: { at: number; dishes: Found[] } | null = null;

async function loadDishes(): Promise<Found[]> {
  if (menu && Date.now() - menu.at < 60_000) return menu.dishes;
  const page = (n: number) => apiClient.get<ProductDTO[]>("/products", { query: { limit: 48, page: n } });
  const first = await page(1);
  const rest = await Promise.all(Array.from({ length: (first.meta?.totalPages ?? 1) - 1 }, (_, i) => page(i + 2)));
  const dishes = [first, ...rest].flatMap((r) => r.data).map((d) => ({ ...toOrderDish(d), sectionName: d.category?.name ?? "" }));
  menu = { at: Date.now(), dishes };
  return dishes;
}

export function DishSearch({ className }: { className?: string }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [dishes, setDishes] = useState<Found[] | null>(null);
  const [failed, setFailed] = useState(false);

  function load() {
    setFailed(false);
    loadDishes()
      .then(setDishes)
      .catch(() => setFailed(true));
  }
  function show() {
    setOpen(true);
    dialog.current?.showModal(); // moves focus to the field, and back to the icon on close
    load();
  }
  /** Closes the search and goes to a dish or section, on this page if it is here. */
  function goTo(id: string) {
    dialog.current?.close();
    const el = document.getElementById(id);
    if (!el) return router.push(`/menu#${id}`);
    el.scrollIntoView({ behavior: "instant" });
    el.focus({ preventScroll: true });
    if (id.startsWith("dish-")) el.animate([{ boxShadow: "0 0 0 4px #ffb021" }, { boxShadow: "0 0 0 4px #ffb021", offset: 0.6 }, { boxShadow: "0 0 0 4px transparent" }], 1600);
  }

  const typed = query.trim();
  const found = dishes ? searchDishes(dishes, query) : [];
  const sections = [...new Map((dishes ?? []).filter((d) => d.section).map((d) => [d.section, d.sectionName]))];

  return (
    <>
      <button type="button" onClick={show} aria-label="Search the menu" title="Search the menu" aria-haspopup="dialog" className={cn("press hi-button grid place-items-center rounded-full text-silver-50", className)}>
        <SearchGlyph className="size-5.5 overflow-visible" />
      </button>
      <dialog
        ref={dialog}
        aria-label="Search the menu"
        data-lenis-prevent
        onClose={() => {
          setOpen(false);
          setQuery("");
        }}
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
        className="dish-search"
      >
        <form
          role="search"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            if (found[0]) goTo(`dish-${found[0].id}`);
          }}
          className="search-field"
        >
          <Search className="pointer-events-none ml-5 size-5.5 shrink-0 text-gold-300" aria-hidden="true" strokeWidth={2.2} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search the menu"
            placeholder="Zinger, pizza, wings…"
            autoComplete="off"
            enterKeyHint="search"
            maxLength={60}
            className="h-15 min-w-0 flex-1 bg-transparent px-4 text-lg text-silver-50 outline-none placeholder:text-silver-600 [&::-webkit-search-cancel-button]:appearance-none"
          />
          <button type="button" onClick={() => dialog.current?.close()} aria-label="Close search" className="press mr-2 grid size-11 shrink-0 place-items-center rounded-full bg-ink-800 text-silver-50 hover:bg-ink-700">
            <X className="size-5" aria-hidden="true" strokeWidth={2.4} />
          </button>
        </form>

        {open ? (
          <div className="search-panel">
            <p role="status" className={typed && found.length > 0 ? "sr-only" : "px-3 pt-2 text-base"}>
              {failed && !dishes
                ? "The menu didn't load."
                : !dishes
                  ? "Loading the menu…"
                  : !typed
                    ? "Type what you want, or go to a section:"
                    : found.length === 0
                      ? `Nothing on the menu matches “${typed}”. Try one of these:`
                      : `${found.length} ${found.length === 1 ? "item" : "items"} found`}
            </p>
            {failed && !dishes ? (
              <button type="button" onClick={load} className={btn("hot", "mt-3 ml-3 h-11 px-5")}>
                Try again
              </button>
            ) : null}
            {dishes && found.length === 0 ? (
              <ul className="flex flex-wrap gap-2 p-3">
                {sections.map(([slug, name]) => (
                  <li key={slug}>
                    <button type="button" onClick={() => goTo(slug)} className="press min-h-11 rounded-full bg-ink-800 px-4 font-semibold text-silver-50 hover:bg-ink-700">
                      {name}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            {found.length > 0 ? (
              <ul className="grid gap-1">
                {found.slice(0, LIMIT).map((d) => (
                  <li key={d.id} className="search-row relative flex flex-wrap items-center gap-3 rounded-2xl p-2 hover:bg-ink-800 sm:gap-4">
                    {d.image ? <Image src={d.image} alt="" width={64} height={64} className="size-14 shrink-0 rounded-xl object-cover sm:size-16" /> : <span aria-hidden="true" className="size-14 shrink-0 rounded-xl bg-ink-800 sm:size-16" />}
                    <div className="min-w-[40%] flex-1">
                      {/* The name covers the whole row, so tapping anywhere but the quantity goes to the dish. */}
                      <button type="button" onClick={() => goTo(`dish-${d.id}`)} className="text-left leading-snug font-bold text-silver-50 after:absolute after:inset-0 after:rounded-2xl">
                        {d.name}
                      </button>
                      <p className="text-sm">
                        {d.sectionName}, <span className="font-semibold whitespace-nowrap text-gold-300 tabular-nums">{new Set(d.options.map((o) => o.price)).size > 1 ? "from " : ""}{formatPrice(d.price)}</span>
                      </p>
                    </div>
                    {d.options.length > 0 && !d.soldOut ? (
                      <span aria-hidden="true" className="shrink-0 px-3 font-semibold text-gold-300">
                        Choose
                      </span>
                    ) : (
                      <QtyControl id={d.id} name={d.name} soldOut={d.soldOut} className="relative z-1 ml-auto shrink-0" />
                    )}
                  </li>
                ))}
              </ul>
            ) : null}
            {found.length > LIMIT ? <p className="px-3 py-2 text-sm">Showing the first {LIMIT} of {found.length}. Type a little more to narrow it down.</p> : null}
          </div>
        ) : null}
      </dialog>
    </>
  );
}
