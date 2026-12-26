import { forwardRef } from "react";
import { cn } from "@/lib/utils";
import { controlClasses, controlStateClasses } from "./field";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input({ invalid, className, ...props }, ref) {
  return (
    <input
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cn(controlClasses, controlStateClasses(invalid), "h-12", className)}
      {...props}
    />
  );
});
