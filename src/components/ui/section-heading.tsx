import { cn } from "@/lib/utils";

interface SectionHeadingProps {
  eyebrow?: string;
  title: string;
  description?: string;
  align?: "left" | "center";
  id?: string;
  as?: "h1" | "h2";
  action?: React.ReactNode;
  className?: string;
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "left",
  id,
  as = "h2",
  action,
  className,
}: SectionHeadingProps) {
  const Heading = as;
  return (
    <div
      data-reveal="heading"
      className={cn(
        "flex flex-col gap-6",
        align === "center" ? "items-center text-center" : "sm:flex-row sm:items-end sm:justify-between",
        className,
      )}
    >
      <div className={cn("max-w-2xl", align === "center" && "mx-auto")}>
        {eyebrow ? (
          <p className="mb-2 text-sm font-medium text-gold-300">
            {eyebrow}
          </p>
        ) : null}
        <Heading
          id={id}
          data-split
          className="font-display text-balance text-3xl font-medium leading-[1.1] tracking-tight text-silver-50 sm:text-[2.75rem]"
        >
          {title}
        </Heading>
        {description ? <p className="mt-3 text-sm leading-relaxed text-silver-400 sm:text-base">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
