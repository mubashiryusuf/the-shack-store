"use client";

import { useState } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { ProductPlaceholder } from "./product-placeholder";

interface ProductImageProps {
  src?: string | null;
  alt: string;
  /** Used for the placeholder monogram/label when no image is available. */
  name: string;
  sizes: string;
  preload?: boolean;
  className?: string;
  imageClassName?: string;
  compact?: boolean;
}

/**
 * Fills its (relatively positioned, sized) parent with the image. While the
 * photo loads a gold shimmer shows; if it fails, the branded placeholder
 * replaces it, so a card is never an empty black box.
 */
export function ProductImage({ src, alt, name, sizes, preload = false, className, imageClassName, compact }: ProductImageProps) {
  const [state, setState] = useState<{ src: string | null | undefined; status: "loading" | "loaded" | "error" }>({
    src,
    status: "loading",
  });
  // Reset when the source changes (e.g. gallery thumbnails).
  const status = state.src === src ? state.status : "loading";
  if (state.src !== src) setState({ src, status: "loading" });

  if (!src || status === "error") {
    return <ProductPlaceholder name={name} compact={compact} className={className} />;
  }
  return (
    <div className={cn("relative h-full w-full overflow-hidden bg-ink-900", status === "loading" && "img-shimmer", className)}>
      <Image
        src={src}
        alt={alt || name}
        fill
        sizes={sizes}
        preload={preload}
        loading={preload ? undefined : "lazy"}
        onLoad={() => setState({ src, status: "loaded" })}
        onError={() => setState({ src, status: "error" })}
        className={cn(
          "object-cover transition-opacity duration-300",
          // Above-the-fold (preloaded) photos stay visible from the first paint; others fade in.
          status === "loaded" || preload ? "opacity-100" : "opacity-0",
          imageClassName,
        )}
      />
    </div>
  );
}
