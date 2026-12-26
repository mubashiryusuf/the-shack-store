/**
 * Storefront scroll motion (GSAP + ScrollTrigger + SplitText + Lenis).
 *
 * Loaded lazily by <MotionRoot> once the page is idle, so it never delays
 * first paint or the main bundle. Everything is driven by data attributes
 * that server components put in their markup:
 *
 *   data-reveal            one-shot fade + rise when the element scrolls in (batched, so rows stagger)
 *   data-reveal="zoom"     same, with a soft scale instead of travel
 *   data-reveal="cut"      the element is wiped in from the left, like a wrapper being pulled back (clip-path)
 *   data-reveal="heading"  section heading: block fades in, its [data-split] title rises line by line
 *   data-reveal-group      reveals its direct children as one staggered group (for horizontal rails)
 *   data-pop               small accent inside a revealed item that pops in just after it
 *   data-parallax="5"      image drifts with the scrollbar (desktop only); travel in %, at most 5
 *   data-lift              the hero burger grows and tips toward you as the hero scrolls away
 *   data-grow              a photo opens from a framed crop to full width (clip-path)
 *   data-slide="-1"        a line of big type travels sideways with the scroll (-1 left, 1 right)
 *   data-fill              its [data-word]s light up one after another while it scrolls through
 *   data-neon              flickers on once, like a neon sign, when first reached
 *   data-loop              CSS loop (e.g. the offers marquee) that pauses while off-screen
 *
 * Rules: transform/opacity/clip-path only; nothing is hidden in CSS (content is visible if
 * this file never loads); elements already on screen at first load are left
 * alone; reduced motion turns all of it off.
 */
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import Lenis from "lenis";

gsap.registerPlugin(ScrollTrigger, SplitText);

/* Motion tokens (see scroll-motion-animator.md §4). */
const EASE = "power3.out";
const EASE_HEADLINE = "expo.out";
const EASE_POP = "back.out(1.8)";
const DURATION = 0.8;
const STAGGER = 0.08;
const TRAVEL = 28;
const START = "top 90%";
const SCRUB = 0.5;

const MOTION_OK = "(prefers-reduced-motion: no-preference)";
const DESKTOP = "(min-width: 768px)";
const SMOOTH_SCROLL = "(min-width: 1024px) and (pointer: fine)";

type Ctx = gsap.Context;

let started = false;

/** Starts motion for the storefront. Safe to call more than once. */
export function startMotion(root: HTMLElement): () => void {
  if (started) return () => {};
  started = true;

  const mm = gsap.matchMedia();

  mm.add({ motion: MOTION_OK, desktop: DESKTOP, smooth: SMOOTH_SCROLL }, (context) => {
    const { motion, desktop, smooth } = context.conditions as Record<string, boolean>;
    if (!motion) return; // Reduced motion: page stays exactly as rendered.

    const html = document.documentElement;
    html.classList.add("motion-on");

    const lenis = smooth ? initSmoothScroll() : null;
    const loops = initLoopPausing(root);
    const scanner = initScanner(root, context, desktop);

    const refresh = () => ScrollTrigger.refresh();
    document.fonts?.ready.then(refresh);
    if (document.readyState !== "complete") window.addEventListener("load", refresh, { once: true });

    return () => {
      html.classList.remove("motion-on");
      window.removeEventListener("load", refresh);
      scanner.disconnect();
      loops.disconnect();
      lenis?.destroy();
    };
  });

  return () => {
    mm.revert();
    started = false;
  };
}

/* ─── Smooth scrolling ───────────────────────────────────────── */

function initSmoothScroll() {
  const lenis = new Lenis({
    lerp: 0.1,
    anchors: true, // in-page links (#collections, #faq…) glide and respect scroll-margin-top
    autoToggle: true, // stops while the page itself can't scroll (menus, dialogs)
    allowNestedScroll: true, // filter panels and other inner scrollers keep native scrolling
    stopInertiaOnNavigate: true,
  });
  const tick = (time: number) => lenis.raf(time * 1000);
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);
  // Lenis watches <html> for size changes, but <html> is pinned to the viewport
  // height (h-full), so it never sees the page grow — e.g. a checkout step opening.
  // Without this, the wheel stays capped at the old page height. Watch <body> too.
  const bodyObserver = new ResizeObserver(() => lenis.resize());
  bodyObserver.observe(document.body);
  return {
    destroy() {
      bodyObserver.disconnect();
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      lenis.destroy();
    },
  };
}

/* ─── Ambient loops: pause while off-screen ─────────────────── */

function initLoopPausing(root: HTMLElement) {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) (e.target as HTMLElement).dataset.offscreen = String(!e.isIntersecting);
  });
  let frame = 0;
  const observe = () => {
    frame = 0;
    root.querySelectorAll<HTMLElement>("[data-loop]").forEach((el) => io.observe(el)); // no-op if already observed
  };
  observe();
  const mo = new MutationObserver(() => {
    if (!frame) frame = requestAnimationFrame(observe);
  });
  mo.observe(root, { childList: true, subtree: true });
  return {
    disconnect() {
      cancelAnimationFrame(frame);
      mo.disconnect();
      io.disconnect();
    },
  };
}

/* ─── Scanner: finds new markup (first load, route changes, filters) ─ */

function initScanner(root: HTMLElement, context: Ctx, desktop: boolean) {
  const seen = new WeakSet<Element>();
  let firstPass = true;
  let frame = 0;
  let refreshTimer = 0;

  const scan = () => {
    frame = 0;
    // Drop triggers whose elements left the page (route change, filtered grid).
    for (const t of ScrollTrigger.getAll()) {
      if (t.trigger && !t.trigger.isConnected) t.kill();
    }
    const initial = firstPass;
    firstPass = false;
    let added = false;
    context.add(() => {
      added = initReveals(root, seen, initial) || added;
      added = initRevealGroups(root, seen, initial) || added;
      added = initHeadings(root, seen, initial, context) || added;
      added = initScrubs(root, seen) || added;
      if (desktop) added = initParallax(root, seen) || added;
    });
    if (added && !initial) {
      window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => ScrollTrigger.refresh(), 250);
    }
  };

  scan();
  const mo = new MutationObserver(() => {
    if (!frame) frame = requestAnimationFrame(scan);
  });
  mo.observe(root, { childList: true, subtree: true });

  return {
    disconnect() {
      mo.disconnect();
      cancelAnimationFrame(frame);
      window.clearTimeout(refreshTimer);
    },
  };
}

/** Where an element sits now, relative to the viewport. */
function placement(el: Element): "hidden" | "above" | "visible" | "below" {
  if (el.getClientRects().length === 0) return "hidden"; // display:none (e.g. a hidden route)
  const r = el.getBoundingClientRect();
  if (r.top >= window.innerHeight * 0.9) return "below";
  return r.bottom <= 0 ? "above" : "visible";
}

/** Picks new, displayed elements and sorts them into "animate on scroll" and "animate now". */
function collect(root: HTMLElement, selector: string, seen: WeakSet<Element>, initial: boolean) {
  const later: HTMLElement[] = [];
  const now: HTMLElement[] = [];
  root.querySelectorAll<HTMLElement>(selector).forEach((el) => {
    if (seen.has(el)) return;
    const where = placement(el);
    if (where === "hidden") return; // look again once it is shown
    seen.add(el);
    if (where === "below") later.push(el);
    // Already on screen at first load: leave it alone (no flash). Later (new route,
    // new filter results), content that appears on screen animates straight away.
    else if (where === "visible" && !initial) now.push(el);
  });
  return { later, now };
}

/* ─── A + B: one-shot reveals, batched so rows stagger ──────── */

/** Hidden start state. CSS transitions are switched off meanwhile so hover transitions don't smear the tween. */
function fromState(el: HTMLElement): gsap.TweenVars {
  const base = { autoAlpha: 0, transition: "none" };
  if (el.dataset.reveal === "cut") return { clipPath: CUT_CLOSED, transition: "none" };
  return el.dataset.reveal === "zoom" ? { ...base, scale: 0.95 } : { ...base, y: TRAVEL };
}
const CUT_CLOSED = "inset(0% 100% 0% 0% round 24px)";
const CUT_OPEN = "inset(0% 0% 0% 0% round 24px)";
const HIDDEN_POP: gsap.TweenVars = { scale: 0.6, autoAlpha: 0, transition: "none" };
const CLEAR = "transform,opacity,visibility,transition";

function playReveal(all: HTMLElement[]) {
  const cuts = all.filter((el) => el.dataset.reveal === "cut");
  const items = all.filter((el) => el.dataset.reveal !== "cut");
  if (cuts.length) {
    gsap.to(cuts, { clipPath: CUT_OPEN, duration: 0.9, ease: "power3.inOut", stagger: 0.07, overwrite: true, clearProps: "clipPath,transition" });
  }
  if (items.length) gsap.to(items, {
    autoAlpha: 1,
    y: 0,
    scale: 1,
    duration: DURATION,
    ease: EASE,
    stagger: STAGGER,
    overwrite: true,
    clearProps: CLEAR,
  });
  const pops = all.flatMap((el) => Array.from(el.querySelectorAll<HTMLElement>("[data-pop]")));
  if (pops.length) {
    gsap.fromTo(pops, HIDDEN_POP, { scale: 1, autoAlpha: 1, duration: 0.5, ease: EASE_POP, stagger: STAGGER, delay: 0.25, clearProps: CLEAR });
  }
}

function initReveals(root: HTMLElement, seen: WeakSet<Element>, initial: boolean): boolean {
  // Headings have their own timeline and groups reveal their children (both below).
  const { later, now } = collect(root, '[data-reveal]:not([data-reveal="heading"]):not([data-reveal-group])', seen, initial);
  if (later.length) {
    later.forEach((el) => {
      gsap.set(el, fromState(el));
      const pops = el.querySelectorAll("[data-pop]");
      if (pops.length) gsap.set(pops, HIDDEN_POP);
    });
    ScrollTrigger.batch(later, { start: START, once: true, onEnter: (batch) => playReveal(batch as HTMLElement[]) });
  }
  if (now.length) {
    now.forEach((el) => gsap.set(el, fromState(el)));
    playReveal(now);
  }
  return later.length + now.length > 0;
}

/* ─── B: groups (product rails) – children stagger in together ─ */

function initRevealGroups(root: HTMLElement, seen: WeakSet<Element>, initial: boolean): boolean {
  const { later, now } = collect(root, "[data-reveal-group]", seen, initial);
  const kids = (el: HTMLElement) => Array.from(el.children) as HTMLElement[];
  for (const group of later) {
    const items = kids(group);
    gsap.set(items, { autoAlpha: 0, y: TRAVEL, transition: "none" });
    ScrollTrigger.create({ trigger: group, start: START, once: true, onEnter: () => playReveal(items) });
  }
  for (const group of now) {
    const items = kids(group);
    gsap.set(items, { autoAlpha: 0, y: TRAVEL, transition: "none" });
    playReveal(items);
  }
  return later.length + now.length > 0;
}

/* ─── C: section headings – masked lines rise ───────────────── */

function animateHeading(block: HTMLElement, scroll: boolean, context: Ctx) {
  const title = block.querySelector<HTMLElement>("[data-split]");
  const trigger = scroll ? { trigger: block, start: START, once: true } : undefined;

  gsap.from(block, { autoAlpha: 0, y: 16, duration: 0.6, ease: EASE, clearProps: CLEAR, scrollTrigger: trigger });
  if (!title) return;

  // Split once fonts are in, so line breaks match the real typeface.
  const run = () => {
    if (!title.isConnected) return;
    // Recorded in the context so a switch to reduced motion reverts it too.
    context.add(() => SplitText.create(title, {
      type: "lines",
      mask: "lines",
      autoSplit: true, // re-splits on resize before the animation has played
      onSplit: (self) =>
        gsap.from(self.lines, {
          yPercent: 110,
          duration: 1,
          ease: EASE_HEADLINE,
          stagger: STAGGER,
          scrollTrigger: trigger && { ...trigger },
          onComplete: () => self.revert(), // back to plain text once it has landed
        }),
    }));
  };
  if (document.fonts && document.fonts.status !== "loaded") document.fonts.ready.then(run);
  else run();
}

function initHeadings(root: HTMLElement, seen: WeakSet<Element>, initial: boolean, context: Ctx): boolean {
  const { later, now } = collect(root, '[data-reveal="heading"]', seen, initial);
  later.forEach((el) => animateHeading(el, true, context));
  now.forEach((el) => animateHeading(el, false, context));
  return later.length + now.length > 0;
}

/* ─── E: parallax on banner and story photos (scrubbed) ─────── */

function initParallax(root: HTMLElement, seen: WeakSet<Element>): boolean {
  let added = false;
  root.querySelectorAll<HTMLElement>("[data-parallax]").forEach((el) => {
    if (seen.has(el) || el.getClientRects().length === 0) return;
    seen.add(el);
    added = true;
    // globals.css pre-scales [data-parallax] photos by 12% (CSS `scale`, so nothing pops when this
    // starts); 5% travel each way stays inside that overscan, so no edge ever shows.
    const travel = Math.min(Number(el.dataset.parallax) || 5, 5);
    gsap.fromTo(
      el,
      { yPercent: -travel },
      {
        yPercent: travel,
        ease: "none",
        scrollTrigger: { trigger: el.parentElement ?? el, start: "top bottom", end: "bottom top", scrub: SCRUB },
      },
    );
  });
  return added;
}

/* ─── F: scroll-tied set pieces ─────────────────────────────── */

function initScrubs(root: HTMLElement, seen: WeakSet<Element>): boolean {
  let added = false;
  root.querySelectorAll<HTMLElement>("[data-lift], [data-grow], [data-slide], [data-fill], [data-neon]").forEach((el) => {
    if (seen.has(el)) return;
    seen.add(el);
    added = true;
    if ("lift" in el.dataset) {
      const trigger = el.closest("section") ?? el;
      gsap.fromTo(el, { scale: 1, rotation: 0, yPercent: 0 }, { scale: 1.32, rotation: -9, yPercent: 26, ease: "none", scrollTrigger: { trigger, start: "top top", end: "bottom top", scrub: SCRUB } });
    } else if ("slide" in el.dataset) {
      gsap.fromTo(el, { x: 0 }, { x: () => Number(el.dataset.slide) * window.innerWidth * 0.55, ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: SCRUB, invalidateOnRefresh: true } });
    } else if ("fill" in el.dataset) {
      gsap.fromTo(el.querySelectorAll("[data-word]"), { opacity: 0.22 }, { opacity: 1, stagger: 0.12, ease: "none", scrollTrigger: { trigger: el, start: "top 88%", end: "bottom 45%", scrub: SCRUB } });
    } else if ("neon" in el.dataset) {
      if (placement(el) !== "below") return;
      gsap.fromTo(el, { opacity: 0.12 }, { keyframes: { opacity: [0.12, 0.9, 0.2, 0.7, 0.25, 1, 0.75, 1] }, duration: 1.3, ease: "none", scrollTrigger: { trigger: el, start: "top 85%", once: true } });
    } else {
      gsap.fromTo(
        el,
        { clipPath: "inset(12% 22% 12% 22% round 48px)" },
        { clipPath: "inset(0% 0% 0% 0% round 0px)", ease: "none", scrollTrigger: { trigger: el, start: "top 90%", end: "top 8%", scrub: SCRUB } },
      );
    }
  });
  return added;
}
