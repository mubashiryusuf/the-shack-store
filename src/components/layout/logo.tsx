import Image from "next/image";
import Link from "next/link";
import { BUSINESS } from "@/content/business";
import { cn } from "@/lib/utils";

/** The mark on a dark tile, for the admin panel (it has light and dark themes). */
export const BRAND_MONOGRAM = { src: "/brand/the-shack-icon.png", width: 256, height: 256 };

/** The fork, knife and plate from the shop sign, redrawn as lines. `draw` traces it on load, like a neon tube. */
export function BrandMark({ className, draw = false }: { className?: string; draw?: boolean }) {
  return (
    <svg viewBox="30 30 760 730" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cn(draw && "mark-draw", className)}>
      <g stroke="#ff8a1c" strokeWidth="32">
        <path pathLength="1" d="M488 132C430 90 372 70 305 70 172 70 66 172 66 296 66 412 152 500 270 497L314 497 226 638 390 638 434 574" />
        <path pathLength="1" d="M488 490 748 86C662 80 606 124 562 190L484 318 534 322 466 432" />
      </g>
      <g stroke="currentColor" strokeWidth="26">
        <path pathLength="1" d="M168 228 236 362C258 402 306 412 344 396 398 374 420 318 398 264L336 146" />
        <path pathLength="1" d="M236 218 296 352" />
        <path pathLength="1" d="M294 194 358 326" />
        <path pathLength="1" d="M332 416 388 554" />
        <path pathLength="1" d="M382 392 530 658C550 700 528 727 492 727 456 727 440 692 430 654" />
      </g>
    </svg>
  );
}

/** Mark, name and slogan as on the shop sign. A logo uploaded in Admin → Settings replaces it. */
export function Logo({ storeName, logoUrl, large = false, className }: { storeName: string; logoUrl?: string; large?: boolean; className?: string }) {
  return (
    <Link href="/" className={cn("inline-flex items-center", large ? "gap-3 sm:gap-4" : "gap-2 sm:gap-3", className)} aria-label={`${storeName}, home`}>
      {logoUrl ? (
        <Image src={logoUrl} alt="" width={160} height={56} className={cn("w-auto object-contain", large ? "h-24" : "h-14")} />
      ) : (
        <>
          <BrandMark draw className={cn("w-auto [filter:drop-shadow(0_0_10px_rgb(255_138_28/0.55))]", large ? "h-[clamp(4.25rem,21vw,6rem)]" : "h-11 sm:h-14")} />
          <span className="flex flex-col">
            <span className={cn("display display-sign whitespace-nowrap uppercase", large ? "text-[clamp(2.5rem,13.5vw,3.75rem)]" : "text-3xl sm:text-4xl")}>{storeName}</span>
            <span className={cn("mt-1 font-semibold whitespace-nowrap text-gold-300", large ? "text-base" : "text-xs max-sm:hidden")}>{BUSINESS.tagline}</span>
          </span>
        </>
      )}
    </Link>
  );
}
