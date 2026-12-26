import { formatPrice, cn } from "@/lib/utils";
import { effectivePrice } from "@/modules/products/product.types";

interface PriceProps {
  price: number;
  salePrice: number | null;
  /** Prefix "Starting from" (made-to-order prices depend on size and design). */
  from?: boolean;
  /** Pricing unit shown after the price, e.g. "per foot". */
  unit?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

/** Price in PKR; shows the original price struck through only when a real, valid sale price exists. */
export function Price({ price, salePrice, from = false, unit, size = "md", className }: PriceProps) {
  const current = effectivePrice({ price, salePrice });
  const onSale = current < price;
  const sizeCls = size === "lg" ? "text-2xl sm:text-3xl" : size === "sm" ? "text-sm" : "text-base";
  return (
    <p className={cn("flex flex-wrap items-baseline gap-x-3 gap-y-1", className)}>
      {from ? <span className="w-full text-[0.7rem] text-silver-500">Starting from</span> : null}
      <span className={cn("font-bold tabular-nums text-silver-50", sizeCls)}>
        {onSale ? <span className="sr-only">Sale price </span> : null}
        {formatPrice(current)}
        {unit ? <span className="ml-1 text-[0.7em] font-normal text-silver-400">{unit}</span> : null}
      </span>
      {onSale ? (
        <s className={cn("tabular-nums text-silver-500", size === "lg" ? "text-base" : "text-xs")}>
          <span className="sr-only">Original price </span>
          {formatPrice(price)}
        </s>
      ) : null}
    </p>
  );
}
