import { forwardRef } from "react";
import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "dark" | "outline" | "ghost" | "link";
export type ButtonSize = "sm" | "md" | "lg";

const base =
  // Tactile press (spec §3D): 1px lift on hover, crisp scale(0.98) on press. Tailwind v4 uses the
  // standalone translate/scale properties, so those (not just transform) must be transitioned.
  "inline-flex items-center justify-center gap-2 rounded-full font-sans font-semibold transition-[color,background-color,border-color,transform,translate,scale,box-shadow] duration-[var(--ui-dur-fast)] ease-[var(--ui-ease-snap)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100 motion-reduce:transform-none motion-reduce:translate-none motion-reduce:scale-100 select-none";

/** Raised buttons lift 1px on hover (not ghost/link text buttons). */
const lift = "hover:-translate-y-px disabled:hover:translate-y-0";

const variants: Record<ButtonVariant, string> = {
  /** Brand gold, used for the main call to action. */
  primary: `btn-shine bg-gold-400 text-noir hover:bg-gold-500 ${lift}`,
  /** High-contrast neutral (black in light mode, cream in dark mode). */
  dark: `btn-shine bg-silver-50 text-ink-950 hover:bg-silver-200 ${lift}`,
  outline: `${lift} border border-ink-600 text-silver-100 hover:border-gold-400 hover:bg-blush hover:text-gold-300`,
  ghost: "text-silver-200 hover:bg-ink-800 hover:text-silver-50",
  link: "rounded-none font-semibold text-gold-300 underline decoration-gold-400/50 underline-offset-[6px] hover:decoration-gold-400",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-9 px-4 text-xs",
  md: "h-11 px-6 text-sm",
  lg: "h-12 px-7 text-[0.95rem]",
};

/** Class builder so Links can share Button styling. */
export function buttonClasses({
  variant = "primary",
  size = "md",
  fullWidth = false,
  className,
}: { variant?: ButtonVariant; size?: ButtonSize; fullWidth?: boolean; className?: string } = {}) {
  return cn(base, variants[variant], variant === "link" ? "h-auto px-0" : sizes[size], fullWidth && "w-full", className);
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant, size, fullWidth, className, type = "button", ...props },
  ref,
) {
  return <button ref={ref} type={type} className={buttonClasses({ variant, size, fullWidth, className })} {...props} />;
});
