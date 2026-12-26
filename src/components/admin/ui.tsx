import type { ComponentProps, ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* Buttons                                                             */
/* ------------------------------------------------------------------ */

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "outline";
export type ButtonSize = "sm" | "md";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2";

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-violet-600 text-paper hover:bg-violet-500 disabled:opacity-50",
  secondary: "bg-neutral-100 text-neutral-900 ring-1 ring-inset ring-neutral-200 hover:bg-neutral-200 disabled:text-neutral-400",
  outline: "border border-neutral-300 bg-white/60 text-neutral-900 hover:border-violet-500/60 hover:bg-violet-500/10 disabled:text-neutral-400",
  ghost: "text-neutral-700 hover:bg-neutral-100 hover:text-neutral-900 disabled:text-neutral-400",
  danger: "bg-linear-to-r from-rose-600 to-red-600 text-paper shadow-[0_6px_20px_-8px_rgba(244,63,94,0.7)] hover:from-rose-500 hover:to-red-500 disabled:opacity-50",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-9 px-3 text-xs gap-1.5 sm:h-8",
  md: "h-10 px-4 text-sm gap-2",
};

export function buttonClass(variant: ButtonVariant = "primary", size: ButtonSize = "md", className?: string) {
  return cn(
    "inline-flex shrink-0 items-center justify-center rounded-lg font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed",
    focusRing,
    variantClasses[variant],
    sizeClasses[size],
    className,
  );
}

export interface ButtonProps extends ComponentProps<"button"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

export function Button({ variant = "primary", size = "md", loading = false, className, children, disabled, type, ...rest }: ButtonProps) {
  return (
    <button
      type={type ?? "button"}
      className={buttonClass(variant, size, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Form controls                                                       */
/* ------------------------------------------------------------------ */

const controlBase =
  "block w-full min-w-0 rounded-lg border bg-neutral-50 px-3 text-sm text-neutral-900 placeholder:text-neutral-400 transition-[border-color,box-shadow,background-color] focus:bg-white focus:outline-none focus:ring-4 focus:ring-violet-500/20 disabled:bg-neutral-100 disabled:text-neutral-500";

function controlBorder(invalid?: boolean) {
  return invalid ? "border-red-500 focus:border-red-500 focus:ring-red-500/25" : "border-neutral-200 hover:border-neutral-300 focus:border-violet-500";
}

export interface InputProps extends ComponentProps<"input"> {
  invalid?: boolean;
}

export function Input({ className, invalid, ...rest }: InputProps) {
  return (
    <input
      className={cn(controlBase, "h-10", controlBorder(invalid), className)}
      aria-invalid={invalid || undefined}
      {...rest}
    />
  );
}

export interface TextareaProps extends ComponentProps<"textarea"> {
  invalid?: boolean;
}

export function Textarea({ className, invalid, rows = 4, ...rest }: TextareaProps) {
  return (
    <textarea
      rows={rows}
      className={cn(controlBase, "py-2 leading-relaxed", controlBorder(invalid), className)}
      aria-invalid={invalid || undefined}
      {...rest}
    />
  );
}

export interface SelectProps extends ComponentProps<"select"> {
  invalid?: boolean;
}

export function Select({ className, invalid, children, ...rest }: SelectProps) {
  return (
    <select
      className={cn(controlBase, "h-10 pr-8", controlBorder(invalid), className)}
      aria-invalid={invalid || undefined}
      {...rest}
    >
      {children}
    </select>
  );
}

export function Label({ className, ...rest }: ComponentProps<"label">) {
  return <label className={cn("block text-sm font-medium text-neutral-800", className)} {...rest} />;
}

export interface FieldProps {
  id: string;
  label: ReactNode;
  error?: string;
  hint?: ReactNode;
  required?: boolean;
  className?: string;
  /** Extra content rendered at the right of the label (e.g. a character counter). */
  aside?: ReactNode;
  children: ReactNode;
}

/** Label + control + hint + inline error. The control should use `aria-describedby={describedBy(id, ...)}`. */
export function Field({ id, label, error, hint, required, className, aside, children }: FieldProps) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <Label htmlFor={id}>
          {label}
          {required ? (
            <span className="ml-0.5 text-red-700" aria-hidden="true">
              *
            </span>
          ) : null}
        </Label>
        {aside}
      </div>
      {children}
      {hint && !error ? (
        <p id={`${id}-hint`} className="text-xs text-neutral-500">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-xs font-medium text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function describedBy(id: string, error?: string, hint?: boolean) {
  if (error) return `${id}-error`;
  if (hint) return `${id}-hint`;
  return undefined;
}

export interface CheckboxProps extends Omit<ComponentProps<"input">, "type"> {
  label: ReactNode;
  description?: ReactNode;
}

export function Checkbox({ id, label, description, className, ...rest }: CheckboxProps) {
  return (
    <div className={cn("flex items-start gap-3", className)}>
      <input
        id={id}
        type="checkbox"
        className="mt-0.5 size-4 shrink-0 rounded border-neutral-400 accent-violet-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2"
        aria-describedby={description ? `${id}-desc` : undefined}
        {...rest}
      />
      <div className="min-w-0 text-sm">
        <label htmlFor={id} className="font-medium text-neutral-800">
          {label}
        </label>
        {description ? (
          <p id={`${id}-desc`} className="text-xs text-neutral-500">
            {description}
          </p>
        ) : null}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Layout                                                              */
/* ------------------------------------------------------------------ */

export function Card({ className, ...rest }: ComponentProps<"section">) {
  return (
    <section
      className={cn(
        "rounded-xl border border-neutral-200 bg-white/80 shadow-[0_1px_0_0_rgba(255,255,255,0.04)_inset,0_10px_30px_-15px_rgba(0,0,0,0.8)] print:bg-white print:shadow-none",
        className,
      )}
      {...rest}
    />
  );
}

export function CardHeader({ title, description, actions }: { title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-neutral-200 px-4 py-4 sm:px-5">
      <div className="min-w-0">
        <h2 className="text-base font-semibold text-neutral-900">{title}</h2>
        {description ? <p className="mt-0.5 text-sm text-neutral-500">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function CardBody({ className, ...rest }: ComponentProps<"div">) {
  return <div className={cn("px-4 py-4 sm:px-5", className)} {...rest} />;
}

export function PageHeader({ title, description, actions }: { title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1
          className="text-2xl font-semibold tracking-tight text-neutral-900 sm:text-3xl"
        >
          {title}
        </h1>
        {description ? <p className="mt-1 text-sm text-neutral-500">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2 [&>*]:flex-1 sm:[&>*]:flex-none">{actions}</div> : null}
    </div>
  );
}

export function EmptyState({ icon, title, description, action }: { icon?: ReactNode; title: ReactNode; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      {icon ? <div className="mb-3 rounded-full bg-violet-500/10 p-3 text-violet-400 ring-1 ring-violet-500/30">{icon}</div> : null}
      <p className="text-sm font-semibold text-neutral-900">{title}</p>
      {description ? <p className="mt-1 max-w-sm text-sm text-neutral-500">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Badges                                                              */
/* ------------------------------------------------------------------ */

export type BadgeTone = "neutral" | "dark" | "amber" | "sky" | "indigo" | "violet" | "emerald" | "red" | "orange";

const toneClasses: Record<BadgeTone, string> = {
  neutral: "bg-neutral-100 text-neutral-700 ring-neutral-300",
  dark: "bg-violet-500/15 text-violet-800 ring-violet-500/40",
  amber: "bg-amber-50 text-amber-900 ring-amber-300",
  sky: "bg-sky-50 text-sky-900 ring-sky-300",
  indigo: "bg-indigo-50 text-indigo-900 ring-indigo-300",
  violet: "bg-violet-50 text-violet-900 ring-violet-300",
  emerald: "bg-emerald-50 text-emerald-900 ring-emerald-300",
  red: "bg-red-50 text-red-900 ring-red-300",
  orange: "bg-orange-50 text-orange-900 ring-orange-300",
};

export function Badge({ tone = "neutral", className, children }: { tone?: BadgeTone; className?: string; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset",
        toneClasses[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Tables                                                              */
/* ------------------------------------------------------------------ */

/** Horizontally scrollable table wrapper for small screens. */
export function TableWrap({ className, children, label }: { className?: string; children: ReactNode; label?: string }) {
  return (
    // `relative` makes this the containing block for absolutely positioned
    // descendants (e.g. sr-only labels) so they can't widen the page on mobile.
    <div className={cn("relative overflow-x-auto", className)} role="region" aria-label={label} tabIndex={label ? 0 : undefined}>
      <table className="min-w-full divide-y divide-neutral-200 text-sm">{children}</table>
    </div>
  );
}

export function Th({ className, ...rest }: ComponentProps<"th">) {
  return (
    <th
      scope="col"
      className={cn("bg-neutral-50/80 px-4 py-2.5 text-left text-xs font-semibold tracking-wide text-neutral-600 uppercase whitespace-nowrap", className)}
      {...rest}
    />
  );
}

export function Td({ className, ...rest }: ComponentProps<"td">) {
  return <td className={cn("px-4 py-3 align-middle text-neutral-800", className)} {...rest} />;
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-md bg-neutral-200", className)} aria-hidden="true" />;
}
