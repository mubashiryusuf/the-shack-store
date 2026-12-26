import { cn } from "@/lib/utils";

export const controlClasses =
  "block w-full rounded-xl border bg-ink-950 px-4 py-3 text-sm text-silver-50 placeholder:text-silver-600 transition-colors duration-200 focus:outline-none focus-visible:outline-none focus:border-gold-400 focus:ring-2 focus:ring-gold-400/25 disabled:opacity-50";

export function controlStateClasses(invalid?: boolean) {
  return invalid ? "border-danger/80" : "border-ink-500 hover:border-silver-600";
}

interface FieldProps {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}

/** Label + control + hint/error wrapper. Controls should set aria-describedby via fieldDescribedBy(). */
export function Field({ id, label, required, error, hint, className, children }: FieldProps) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <label htmlFor={id} className="text-sm font-medium text-silver-200">
        {label}
        {required ? (
          <span className="ml-1 text-silver-500" aria-hidden="true">
            *
          </span>
        ) : (
          <span className="ml-2 normal-case tracking-normal text-silver-600">(optional)</span>
        )}
      </label>
      {children}
      {hint && !error ? (
        <p id={`${id}-hint`} className="text-xs text-silver-500">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="text-xs text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function fieldDescribedBy(id: string, error?: string, hint?: string): string | undefined {
  if (error) return `${id}-error`;
  if (hint) return `${id}-hint`;
  return undefined;
}
