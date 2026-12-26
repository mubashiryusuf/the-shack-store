import type { ComponentProps } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export const inputCls = "w-full rounded-2xl border-[1.5px] border-ink-600 bg-ink-900 px-4 text-base text-white placeholder:text-silver-600 hover:border-glow aria-[invalid=true]:border-danger";

/** Visible label, then the control, then its error. Give the control `id` and `aria-describedby={`${id}-error`}`. */
export function Field({ id, label, optional, error, className, children }: { id: string; label: string; optional?: boolean; error?: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-2 block font-semibold text-white">
        {label}
        {optional ? <span className="font-normal"> (optional)</span> : null}
      </label>
      {children}
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

export function FieldError({ id, message, className }: { id: string; message?: string; className?: string }) {
  return (
    <p id={id} role="alert" className={cn("font-semibold text-danger", message && "mt-2", className)}>
      {message}
    </p>
  );
}

/** The phone's or browser's own picker, dressed like the text fields. */
export function Select({ className, ...props }: ComponentProps<"select">) {
  return (
    <div className="relative">
      <select {...props} className={cn(inputCls, "h-14 cursor-pointer appearance-none pr-12 font-semibold tabular-nums [color-scheme:dark]", className)} />
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2 text-glow" />
    </div>
  );
}
