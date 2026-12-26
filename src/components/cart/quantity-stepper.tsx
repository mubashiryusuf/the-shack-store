"use client";

import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

interface QuantityStepperProps {
  value: number;
  min?: number;
  max: number;
  onChange: (value: number) => void;
  /** Accessible name, e.g. "Quantity for Beef Smash Burger". */
  label: string;
  id?: string;
  disabled?: boolean;
  size?: "sm" | "md";
}

export function QuantityStepper({
  value,
  min = 1,
  max,
  onChange,
  label,
  id,
  disabled = false,
  size = "md",
}: QuantityStepperProps) {
  const clamp = (n: number) => Math.max(min, Math.min(max, Math.floor(n)));
  const h = size === "sm" ? "h-9" : "h-12";
  const btn = cn(
    "inline-flex aspect-square items-center justify-center rounded-full text-silver-200 transition-colors hover:bg-ink-800 hover:text-silver-50 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent",
    h,
  );
  return (
    <div
      className={cn(
        "inline-flex w-fit shrink-0 items-center self-start rounded-full border border-ink-600 bg-ink-950 p-0.5",
        disabled && "opacity-50",
      )}
      role="group"
      aria-label={label}
    >
      <button
        type="button"
        className={btn}
        onClick={() => onChange(clamp(value - 1))}
        disabled={disabled || value <= min}
        aria-label="Decrease quantity"
      >
        <Minus className="size-4" aria-hidden="true" strokeWidth={1.8} />
      </button>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={value}
        disabled={disabled}
        aria-label="Quantity"
        onChange={(e) => {
          const n = Number(e.target.value);
          if (Number.isFinite(n) && e.target.value !== "") onChange(clamp(n));
        }}
        className={cn(
          "w-10 bg-transparent text-center text-[0.95rem] font-semibold tabular-nums text-silver-50 [appearance:textfield] focus:outline-none focus-visible:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none",
          h,
        )}
      />
      <button
        type="button"
        className={btn}
        onClick={() => onChange(clamp(value + 1))}
        disabled={disabled || value >= max}
        aria-label="Increase quantity"
      >
        <Plus className="size-4" aria-hidden="true" strokeWidth={1.8} />
      </button>
    </div>
  );
}
