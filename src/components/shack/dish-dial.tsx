"use client";

/**
 * Homepage favourites on a big wheel. The stage sticks while the page scrolls and the
 * scroll turns the wheel, bringing the next dish to the top.
 * Based on "Scroll Rotating Product Slider" by kedhareswer:
 * https://21st.dev/@kedhareswer/components/rotating-flavor-slider
 */
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { cn, formatPrice } from "@/lib/utils";
import type { OrderDish } from "@/components/order/dish";
import { OptionPicker, useDishChoice } from "@/components/order/option-picker";
import { QtyControl } from "@/components/order/qty-control";
import { HeatField } from "./heat-field";

export interface DialDish extends Omit<OrderDish, "image"> {
  image: { src: string; width: number; height: number };
  /** True for a normal photo, which is shown as a round plate. */
  round: boolean;
}

/** Degrees between dishes on the wheel. */
const GAP = 64;
/** Page scroll per dish, in screens. */
const STEP = 0.62;
/** How far each dish shifts the heat's colour. */
const HUES = [0, -14, 12, -26];

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
/** Rests on each dish for a moment, then turns. */
function dwell(p: number): number {
  const base = Math.floor(p);
  const f = clamp((p - base - 0.22) / 0.56, 0, 1);
  return base + f * f * (3 - 2 * f);
}

export function DishDial({ dishes }: { dishes: DialDish[] }) {
  const n = dishes.length;
  const track = useRef<HTMLDivElement>(null);
  const heat = useRef<HTMLDivElement>(null);
  const plates = useRef<(HTMLDivElement | null)[]>([]);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const apply = () => {
      frame = 0;
      const box = el.getBoundingClientRect();
      const room = box.height - window.innerHeight;
      const p = clamp(room > 0 ? -box.top / room : 0, 0, 1) * (n - 1);
      const turned = still.matches ? Math.round(p) : dwell(p);
      plates.current.forEach((plate, i) => {
        if (!plate) return;
        const d = i - turned;
        const angle = still.matches ? 0 : d * GAP;
        plate.style.transform = `rotate(${angle.toFixed(2)}deg)`;
        plate.style.opacity = still.matches ? String(d === 0 ? 1 : 0) : String(clamp(2.1 - Math.abs(d), 0, 1));
        plate.style.visibility = Math.abs(d) >= 2 || (still.matches && d !== 0) ? "hidden" : "visible";
      });
      const lo = Math.floor(turned);
      const hue = (HUES[lo % 4] ?? 0) + ((HUES[(lo + 1) % 4] ?? 0) - (HUES[lo % 4] ?? 0)) * (turned - lo);
      if (heat.current) heat.current.style.filter = `hue-rotate(${hue.toFixed(1)}deg)`;
      setActive(Math.round(p));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(apply);
    };
    apply();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    still.addEventListener("change", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      still.removeEventListener("change", onScroll);
    };
  }, [n]);

  function go(i: number) {
    const el = track.current;
    if (!el || n < 2) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: top + ((el.offsetHeight - window.innerHeight) * i) / (n - 1), behavior: smooth ? "smooth" : "auto" });
  }

  const dish = dishes[active] ?? dishes[0];
  return (
    <div ref={track} className="relative" style={{ height: `${(1 + (n - 1) * STEP) * 100}svh` }}>
      <div data-dish className="dial-stage sticky top-0 isolate h-svh min-h-[36rem] overflow-hidden text-silver-50">
        <div ref={heat} className="absolute inset-0 -z-10">
          <HeatField cx={0.5} cy={0.2} heat={1.05} />
        </div>

        {/* The wheel's hub is far below the screen; each dish is turned round it. */}
        <div className="dial-wheel absolute inset-x-0 top-[29%] h-[38%] max-md:[@media(max-height:640px)]:h-[31%] md:top-[27%] md:h-[58%]">
          {dishes.map((d, i) => (
            <div
              key={d.id}
              ref={(el) => {
                plates.current[i] = el;
              }}
              className="dial-dish h-full w-0 [transform-origin:50%_260%] md:[transform-origin:50%_230%]"
              style={{ transform: `rotate(${i * GAP}deg)`, visibility: i > 1 ? "hidden" : "visible" }}
            >
              <div className="absolute top-0 left-1/2 flex h-full w-[min(88vw,46svh)] -translate-x-1/2 items-center justify-center md:w-[min(52vw,82svh)] lg:max-xl:w-[min(44vw,82svh)]">
                <Image
                  src={d.image.src}
                  data-active={i === active}
                  alt={i === active ? d.name : ""}
                  width={d.image.width}
                  height={d.image.height}
                  sizes="(min-width: 768px) 52vw, 88vw"
                  className={cn("max-h-full w-auto max-w-full object-contain", d.round && "aspect-square h-full rounded-full object-cover")}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="dial-title absolute inset-x-0 top-[7%] px-5 text-center">
          <h3 key={dish.id} className="display mx-auto max-w-[14ch] text-[clamp(2rem,min(7.2vw,11svh),6.5rem)] max-md:text-[clamp(1.75rem,min(10vw,6svh),4rem)] motion-safe:animate-rise">
            {dish.name}
          </h3>
        </div>

        <div className="dial-info absolute inset-x-5 bottom-[4%] flex flex-col items-center gap-3 text-center max-md:bottom-[calc(7rem+env(safe-area-inset-bottom))] md:inset-x-auto md:right-[4vw] md:bottom-[12%] md:w-64 md:items-start md:gap-5 md:text-left" aria-live="polite">
          <DialOrder key={dish.id} dish={dish} />
        </div>

        <ul className="absolute bottom-[12%] left-[4vw] hidden lg:block [@media(max-height:560px)]:hidden">
          {dishes.map((d, i) => (
            <li key={d.id}>
              <button
                type="button"
                onClick={() => go(i)}
                aria-current={i === active ? "true" : undefined}
                className={cn("flex min-h-[min(2.75rem,5.2svh)] items-center gap-3 text-left text-lg transition-[opacity,translate] duration-300", i === active ? "translate-x-1 font-bold" : "font-medium opacity-80 hover:opacity-100")}
              >
                <span aria-hidden="true" className={cn("h-1 rounded-full bg-silver-50 transition-[width] duration-300", i === active ? "w-9" : "w-3")} />
                {d.name}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function DialOrder({ dish }: { dish: DialDish }) {
  const choice = useDishChoice(dish);
  return (
    <>
      {dish.description ? <p className="max-w-[34ch] leading-snug md:text-lg md:leading-relaxed">{dish.description}</p> : null}
      <OptionPicker dish={dish} value={choice.option?.sku} onChange={choice.setPicked} />
      <div className="flex items-center gap-4 md:flex-col md:items-start md:gap-5">
        <p className="display display-slim text-3xl whitespace-nowrap tabular-nums md:text-5xl">{formatPrice(choice.price)}</p>
        <QtyControl id={choice.key} name={choice.name} soldOut={choice.soldOut} big />
      </div>
    </>
  );
}
