import { forwardRef } from "react";
import { cn } from "@/lib/utils";
import { controlClasses, controlStateClasses } from "./field";

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { invalid, className, rows = 4, ...props },
  ref,
) {
  return (
    <textarea
      ref={ref}
      rows={rows}
      aria-invalid={invalid || undefined}
      className={cn(controlClasses, controlStateClasses(invalid), "resize-y leading-relaxed", className)}
      {...props}
    />
  );
});
