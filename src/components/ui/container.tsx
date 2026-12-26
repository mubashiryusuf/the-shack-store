import { cn } from "@/lib/utils";

export function Container({
  className,
  narrow = false,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { narrow?: boolean }) {
  return (
    <div
      className={cn("mx-auto w-full px-5 sm:px-8 lg:px-12", narrow ? "max-w-4xl" : "max-w-7xl", className)}
      {...props}
    />
  );
}
