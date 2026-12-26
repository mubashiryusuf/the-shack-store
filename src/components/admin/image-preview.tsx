"use client";

import { useState } from "react";
import { ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";

function isPreviewable(url: string) {
  return /^https:\/\//i.test(url) || url.startsWith("/");
}

/**
 * Live preview for an image URL. Uses a plain <img> so any https host works
 * without next/image remotePatterns configuration.
 */
export function ImagePreview({ url, alt = "", className }: { url: string; alt?: string; className?: string }) {
  const trimmed = url.trim();
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const failed = failedUrl === trimmed;

  return (
    <div
      className={cn(
        "flex items-center justify-center overflow-hidden rounded-md border border-neutral-200 bg-neutral-50 text-neutral-400",
        className,
      )}
    >
      {trimmed && isPreviewable(trimmed) && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={trimmed} alt={alt} className="size-full object-cover" onError={() => setFailedUrl(trimmed)} />
      ) : (
        <div className="flex flex-col items-center gap-1 p-2 text-center">
          <ImageOff className="size-5" aria-hidden="true" />
          <span className="text-[10px] leading-tight">{trimmed ? (failed ? "Could not load" : "Invalid URL") : "No image"}</span>
        </div>
      )}
    </div>
  );
}
