"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, CircleCheck, Lock, ShoppingBag, Truck, X } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import { buttonClasses } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useCart } from "./cart-context";
import { CartLineRow } from "./cart-line-row";
import { useCartPricing } from "./use-cart-pricing";

interface CartDrawerContextValue {
  /** Opens the bag. `added` shows an "Added to your bag" confirmation for that many units. */
  open: (options?: { added?: number }) => void;
  close: () => void;
  isOpen: boolean;
}

const CartDrawerContext = createContext<CartDrawerContextValue | null>(null);

export function useCartDrawer(): CartDrawerContextValue {
  const ctx = useContext(CartDrawerContext);
  if (!ctx) throw new Error("useCartDrawer must be used inside <CartDrawerProvider>");
  return ctx;
}

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Slide-in bag: a floating sheet of crystal glass. It rises from the bottom on
 * phones (swipe down to close) and sits at the right from the `sm` breakpoint up. Built on the native <dialog> (focus trap,
 * Escape to close, focus returns to whatever opened it). The motion lives in
 * globals.css under ".cart-drawer" and is skipped for reduced motion.
 */
export function CartDrawerProvider({ children }: { children: React.ReactNode }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [added, setAdded] = useState(0);

  const open = useCallback((options?: { added?: number }) => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    setAdded(options?.added ?? 0);
    if (dialog.open && dialog.dataset.closing === undefined) return;
    if (dialog.open) dialog.close(); // re-opened while closing: restart cleanly
    returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.showModal();
    document.documentElement.style.overflow = "hidden";
    setIsOpen(true);
  }, []);

  /** Plays the exit animation (slide out + fade the backdrop), then closes the dialog. */
  const close = useCallback(() => {
    const dialog = dialogRef.current;
    if (!dialog?.open || dialog.dataset.closing !== undefined) return;
    if (prefersReducedMotion()) {
      dialog.close();
      return;
    }
    dialog.dataset.closing = "";
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      dialog.removeEventListener("animationend", onEnd);
      if (dialog.open && dialog.dataset.closing !== undefined) dialog.close();
    };
    const onEnd = (e: AnimationEvent) => {
      if (e.target === dialog) finish();
    };
    dialog.addEventListener("animationend", onEnd);
    window.setTimeout(finish, 450); // safety net if animationend never fires
  }, []);

  const onClose = () => {
    const dialog = dialogRef.current;
    if (dialog) {
      delete dialog.dataset.closing;
      delete dialog.dataset.dragging;
      dialog.style.removeProperty("--drag");
    }
    document.documentElement.style.overflow = "";
    setIsOpen(false);
    returnFocusRef.current?.focus({ preventScroll: true });
    returnFocusRef.current = null;
  };

  // Close at once when the route changes (e.g. after tapping Checkout or a product link).
  const pathname = usePathname();
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog?.open) dialog.close();
  }, [pathname]);

  // Never leave the page scroll-locked if the provider unmounts while open.
  useEffect(() => () => void (document.documentElement.style.overflow = ""), []);

  const value = useMemo(() => ({ open, close, isOpen }), [open, close, isOpen]);

  return (
    <CartDrawerContext.Provider value={value}>
      {children}
      <dialog
        ref={dialogRef}
        id="cart-drawer"
        aria-labelledby="cart-drawer-title"
        onClose={onClose}
        onCancel={(e) => {
          // Escape: animate out instead of disappearing.
          e.preventDefault();
          close();
        }}
        onClick={(e) => {
          // A click on the backdrop (the dialog element itself) closes the bag.
          if (e.target === e.currentTarget) close();
        }}
        data-lenis-prevent
        className={[
          "cart-drawer theme-store crystal m-0 max-w-none overflow-hidden rounded-[2rem] p-0 text-silver-200 open:flex open:flex-col",
          "backdrop:bg-black/35",
          // Phone: bottom sheet.
          "inset-x-2 bottom-2 top-auto h-auto max-h-[88dvh] w-auto",
          // Tablet and up: right-hand panel.
          "sm:inset-y-3 sm:left-auto sm:right-3 sm:h-[calc(100dvh-1.5rem)] sm:max-h-none sm:w-[27rem]",
        ].join(" ")}
      >
        {isOpen ? <CartDrawerBody added={added} onClose={close} dialogRef={dialogRef} /> : null}
      </dialog>
    </CartDrawerContext.Provider>
  );
}

/** Swipe-down-to-close for the phone bottom sheet (drag the handle or the header). */
function useSheetDrag(dialogRef: React.RefObject<HTMLDialogElement | null>, onClose: () => void) {
  const drag = useRef<{ y0: number; t0: number; dy: number } | null>(null);

  const end = () => {
    const d = drag.current;
    const dialog = dialogRef.current;
    drag.current = null;
    if (!d || !dialog) return;
    delete dialog.dataset.dragging;
    const velocity = d.dy / Math.max(1, performance.now() - d.t0); // px per ms
    if (d.dy > 110 || (d.dy > 24 && velocity > 0.6)) onClose();
    else dialog.style.setProperty("--drag", "0px"); // snap back (CSS transition)
  };

  return {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      if (e.button !== 0 || window.innerWidth >= 640 || prefersReducedMotion()) return;
      if ((e.target as HTMLElement).closest("button, a")) return;
      drag.current = { y0: e.clientY, t0: performance.now(), dy: 0 };
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Some browsers refuse capture for synthetic pointers; dragging still works.
      }
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      const d = drag.current;
      const dialog = dialogRef.current;
      if (!d || !dialog) return;
      const raw = e.clientY - d.y0;
      // Follows the finger downwards; resists (rubber-band) when pulled up.
      d.dy = raw > 0 ? raw : raw / 6;
      dialog.dataset.dragging = "";
      dialog.style.setProperty("--drag", `${d.dy}px`);
    },
    onPointerUp: end,
    onPointerCancel: end,
  };
}

function CartDrawerBody({
  added,
  onClose,
  dialogRef,
}: {
  added: number;
  onClose: () => void;
  dialogRef: React.RefObject<HTMLDialogElement | null>;
}) {
  const dragHandlers = useSheetDrag(dialogRef, onClose);
  const { items, count, hydrated, setQuantity, setCustomText, remove } = useCart();
  const { pricing, loading, error, linesById, refresh } = useCartPricing(items, hydrated);
  const pathname = usePathname();
  const currency = pricing?.currency ?? "PKR";
  const full = pricing?.plans.full;
  const partial = pricing?.plans.partial;
  const ready = Boolean(pricing) && !loading && !error;
  const blocked = !ready || Boolean(pricing?.hasIssues);

  return (
    <>
      {/* Grab handle + header: drag down to close on phones. */}
      <div {...dragHandlers} className="shrink-0 touch-none select-none sm:touch-auto sm:select-auto">
        <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden="true">
          <span className="h-1.5 w-11 rounded-full bg-ink-600" />
        </div>

        <header className="flex items-center justify-between gap-4 px-5 pb-3 pt-4 sm:px-6 sm:pt-5">
          <h2 id="cart-drawer-title" className="font-display text-2xl font-medium text-silver-50">
            Your bag{hydrated && count > 0 ? <span className="ml-2 text-base text-silver-400">({count})</span> : null}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="crystal-inset inline-flex size-11 items-center justify-center rounded-full text-silver-100"
          >
            <X className="size-5" aria-hidden="true" strokeWidth={1.6} />
            <span className="sr-only">Close bag</span>
          </button>
        </header>
      </div>

      {added > 0 ? (
        <p role="status" className="drawer-rise mx-4 flex items-center gap-2 rounded-2xl bg-gold-400/25 px-4 py-3 text-sm font-semibold text-silver-50 sm:mx-5">
          <CircleCheck className="drawer-pop size-5 shrink-0 text-gold-300" aria-hidden="true" strokeWidth={1.8} />
          {added > 1 ? `${added} added to your bag` : "Added to your bag"}
        </p>
      ) : null}

      {items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-16 text-center">
          <span className="inline-flex crystal-inset size-16 items-center justify-center rounded-full text-gold-300">
            <ShoppingBag className="size-6" aria-hidden="true" strokeWidth={1.5} />
          </span>
          <p className="font-display text-2xl text-silver-50">Your bag is empty</p>
          <p className="max-w-xs text-sm text-silver-400">Burgers, tenders and pizza, made when you order.</p>
          <Link href="/menu" onClick={onClose} className={buttonClasses({ size: "md", className: "mt-2" })}>
            Shop the collection
          </Link>
        </div>
      ) : (
        <>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 sm:px-6">
            {full ? (
              <p className="mt-4 flex items-start gap-2.5 crystal-inset rounded-2xl px-4 py-3 text-[0.8rem] leading-relaxed text-silver-300">
                <Truck className="mt-0.5 size-4 shrink-0 text-gold-300" aria-hidden="true" strokeWidth={1.7} />
                <span>Delivered anywhere in Pakistan in 3–4 working days. Pay 100% or 50% in advance at checkout.</span>
              </p>
            ) : null}
            <ul data-stagger className="divide-y divide-silver-50/12">
              {items.map((item) => (
                <CartLineRow
                  key={item.lineId}
                  item={item}
                  priced={linesById.get(item.lineId)}
                  loading={loading}
                  currency={currency}
                  onQuantity={(q) => setQuantity(item.lineId, q)}
                  onCustomText={(t) => setCustomText(item.lineId, t)}
                  onRemove={() => remove(item.lineId)}
                />
              ))}
            </ul>
          </div>

          <footer className="drawer-rise drawer-rise-late crystal-inset m-2.5 rounded-[1.5rem] px-4 pb-4 pt-4 sm:m-3 sm:px-5">
            <dl className="flex flex-col gap-1.5 text-sm">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-silver-300">Subtotal</dt>
                <dd className="font-semibold tabular-nums text-silver-50">
                  {ready && pricing ? formatPrice(pricing.subtotal, currency) : <Skeleton className="h-4 w-20" />}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-silver-300">Delivery</dt>
                <dd className="tabular-nums text-silver-300">
                  {ready && full ? (full.deliveryFee === 0 ? <span className="font-semibold text-gold-300">Free</span> : formatPrice(full.deliveryFee, currency)) : <Skeleton className="h-4 w-24" />}
                </dd>
              </div>
            </dl>
            {ready && partial && partial.balanceDue > 0 ? (
              <p className="mt-2 text-xs text-silver-300">
                Or pay 50% now: {formatPrice(partial.payNow, currency)} today and {formatPrice(partial.balanceDue, currency)} before dispatch.
              </p>
            ) : null}

            {error ? (
              <p role="alert" className="mt-3 text-xs text-danger">
                {error}{" "}
                <button type="button" onClick={refresh} className="underline underline-offset-4">
                  Try again
                </button>
              </p>
            ) : pricing?.hasIssues && !loading ? (
              <p role="alert" className="mt-3 text-xs text-danger">
                Please fix the items marked above to check out.
              </p>
            ) : null}

            {blocked ? (
              <span aria-disabled="true" className={buttonClasses({ size: "lg", fullWidth: true, className: "mt-4 h-14 cursor-not-allowed text-base opacity-50" })}>
                <Lock className="size-4" aria-hidden="true" strokeWidth={1.8} />
                Checkout
              </span>
            ) : (
              <Link
                href="/checkout"
                onClick={pathname === "/checkout" ? onClose : undefined}
                className={buttonClasses({ size: "lg", fullWidth: true, className: "mt-4 h-14 text-base" })}
              >
                <Lock className="size-4" aria-hidden="true" strokeWidth={1.8} />
                Checkout · {formatPrice(full?.payNow ?? pricing?.subtotal ?? 0, currency)}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            )}
            <div className="mt-3 flex items-center justify-between gap-4 text-xs">
              <button type="button" onClick={onClose} className="text-silver-200 underline underline-offset-4 hover:text-silver-100">
                Continue shopping
              </button>
              <Link href="/cart" onClick={onClose} className="text-silver-200 underline underline-offset-4 hover:text-silver-100">
                View full bag
              </Link>
            </div>
            <p className="mt-3 text-center text-xs text-silver-300">Bank transfer, EasyPaisa or JazzCash. No cash on delivery.</p>
          </footer>
        </>
      )}
    </>
  );
}
