import { cn } from "@/lib/utils";

interface EmptyStateProps {
  eyebrow?: string;
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  headingLevel?: "h1" | "h2" | "h3";
}

export function EmptyState({ eyebrow, title, description, icon, action, className, headingLevel = "h2" }: EmptyStateProps) {
  const Heading = headingLevel;
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-dashed border-ink-600 bg-ink-900 px-6 py-16 text-center sm:py-24",
        className,
      )}
    >
      {icon ? <div className="mb-6 text-silver-400">{icon}</div> : null}
      {eyebrow ? (
        <p className="mb-3 text-sm font-medium text-gold-300">{eyebrow}</p>
      ) : null}
      <Heading className="font-display text-2xl font-medium text-silver-50 sm:text-3xl">{title}</Heading>
      {description ? <p className="mt-4 max-w-md text-sm leading-relaxed text-silver-400">{description}</p> : null}
      {action ? <div className="mt-8 flex flex-wrap items-center justify-center gap-3">{action}</div> : null}
    </div>
  );
}
