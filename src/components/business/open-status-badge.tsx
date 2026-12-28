"use client";

import { useEffect, useState } from "react";
import { getOpenStatus, type OpenStatus } from "@/content/business";
import { useStoreInfo } from "./store-info-provider";
import { cn } from "@/lib/utils";

/**
 * Live "Open now / Closed now" badge (hours from Admin → Settings, Asia/Karachi). Rendered after mount
 * so server and client never disagree, and refreshed every minute.
 */
export function OpenStatusBadge({ className, showDetail = true }: { className?: string; showDetail?: boolean }) {
  const { hours } = useStoreInfo();
  const [status, setStatus] = useState<OpenStatus | null>(null);

  useEffect(() => {
    const update = () => setStatus(getOpenStatus(new Date(), hours));
    update();
    const t = window.setInterval(update, 60_000);
    return () => window.clearInterval(t);
  }, [hours]);

  return (
    <span
      aria-live="polite"
      className={cn(
        "inline-flex min-h-8 items-center gap-2 rounded-full bg-night px-3.5 py-1 text-sm font-semibold text-white ring-1 ring-white/30",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "inline-block size-2 rounded-full",
          status === null ? "bg-silver-600" : status.open ? "bg-emerald-400 motion-safe:animate-pulse" : "bg-flame",
        )}
      />
      {status === null ? "Checking hours…" : showDetail ? status.detail : status.open ? "Open now" : "Closed now"}
    </span>
  );
}
