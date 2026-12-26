"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";

/** Copy text, falling back to a hidden textarea for in-app browsers without the Clipboard API. */
async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to the legacy method
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

const ToastContext = createContext<(message: string) => void>(() => {});

/** Shows one short-lived toast at the bottom of the screen ("Copied!"). */
export function CopyToastProvider({ children }: { children: React.ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const show = useCallback((text: string) => {
    setMessage(text);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMessage(null), 1800);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
        {message ? (
          <p className="motion-safe:animate-fade inline-flex items-center gap-2 rounded-full bg-silver-50 px-5 py-3 text-sm font-semibold text-ink-950 shadow-lg">
            <Check className="size-4" aria-hidden="true" strokeWidth={2.2} />
            {message}
          </p>
        ) : null}
      </div>
    </ToastContext.Provider>
  );
}

export function CopyButton({ value, label, className }: { value: string; label: string; className?: string }) {
  const toast = useContext(ToastContext);
  const [copied, setCopied] = useState(false);

  return (
    <button
      type="button"
      onClick={async () => {
        const ok = await copyText(value);
        toast(ok ? "Copied!" : "Couldn't copy. Please copy it by hand.");
        if (ok) {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1800);
        }
      }}
      className={cn(
        "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 text-xs font-semibold transition-colors",
        copied ? "border-gold-400 bg-gold-400 text-noir" : "border-ink-500 text-silver-100 hover:border-gold-400 hover:text-gold-300",
        className,
      )}
    >
      {copied ? <Check className="size-3.5" aria-hidden="true" strokeWidth={2.2} /> : <Copy className="size-3.5" aria-hidden="true" strokeWidth={1.8} />}
      {copied ? "Copied" : "Copy"}
      <span className="sr-only"> {label}</span>
    </button>
  );
}
