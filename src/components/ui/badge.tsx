import { cn } from "@/lib/utils";

type BadgeTone = "default" | "solid" | "muted" | "danger";

const tones: Record<BadgeTone, string> = {
  default: "border border-gold-400/60 text-gold-300",
  solid: "bg-[#c0392b] text-white",
  muted: "border border-ink-500 text-silver-400",
  danger: "border border-danger/60 text-danger",
};

export function Badge({
  tone = "default",
  className,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { tone?: BadgeTone }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[0.68rem] font-semibold",
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}
