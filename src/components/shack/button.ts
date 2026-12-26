import { cn } from "@/lib/utils";

const TONES = {
  hot: "bg-glow text-night hover:bg-silver-50 hover:text-ink-950",
  dark: "bg-night text-glow hover:bg-night-2",
  glass: "glass-btn text-silver-50",
  whatsapp: "bg-whatsapp text-night hover:brightness-110",
} as const;

/** The storefront's one button shape. Pass height and padding in `className`. */
export function btn(tone: keyof typeof TONES, className?: string): string {
  return cn(
    "press items-center justify-center gap-2.5 rounded-full font-semibold whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-55",
    TONES[tone],
    // `hidden md:inline-flex` callers set their own display.
    className?.includes("inline-flex") ? undefined : "inline-flex",
    className,
  );
}
