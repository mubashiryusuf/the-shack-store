import { cn } from "@/lib/utils";

/**
 * Clearly-labelled placeholder used whenever a product or category has no
 * photography: a tilted plate with the product's initial.
 * Pure CSS, with no external or invented assets.
 */
export function ProductPlaceholder({
  name,
  className,
  compact = false,
}: {
  name: string;
  className?: string;
  compact?: boolean;
}) {
  const initial = (name.trim()[0] ?? "L").toUpperCase();
  return (
    <div
      role="img"
      aria-label={`${name} — image coming soon`}
      className={cn("relative flex h-full w-full items-center justify-center overflow-hidden bg-blush", className)}
    >
      <div
        aria-hidden="true"
        className={cn(
          "absolute rotate-[-8deg] rounded-2xl border border-gold-400/40 bg-ink-950/40",
          compact ? "h-2/3 w-1/2" : "h-[58%] w-[46%]",
        )}
      />
      <div
        aria-hidden="true"
        className={cn(
          "relative flex rotate-[4deg] items-center justify-center rounded-2xl border border-gold-400/60 bg-ink-950/70 shadow-lg backdrop-blur-sm",
          compact ? "h-2/3 w-1/2" : "h-[58%] w-[46%]",
        )}
      >
        <span className={cn("font-display font-semibold text-gold-300", compact ? "text-2xl" : "text-5xl sm:text-6xl")}>
          {initial}
        </span>
      </div>
      {compact ? null : (
        <span aria-hidden="true" className="absolute bottom-3 left-0 right-0 text-center text-[0.65rem] font-medium text-silver-500">
          Photo coming soon
        </span>
      )}
    </div>
  );
}
