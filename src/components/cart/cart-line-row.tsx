"use client";

import { useState } from "react";
import Link from "next/link";
import { CircleExclamationPoint, FileText, PenLine, Trash } from "lucide-react";
import type { PricedCartLine } from "@/modules/orders/order.types";
import { formatPrice } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { ProductImage } from "@/components/products/product-image";
import { QuantityStepper } from "./quantity-stepper";
import { CUSTOM_TEXT_MAX, MAX_LINE_QUANTITY, type CartItem } from "./cart-store";

interface CartLineRowProps {
  item: CartItem;
  priced: PricedCartLine | undefined;
  loading: boolean;
  currency: string;
  onQuantity: (quantity: number) => void;
  onCustomText: (text: string) => void;
  onRemove: () => void;
}

/** Personalisation of a cart line: the text and design file, with an inline editor for the text. */
export function LinePersonalisation({
  item,
  onCustomText,
  compact = false,
}: {
  item: CartItem;
  onCustomText?: (text: string) => void;
  compact?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(item.customText);
  const missing = !item.customText.trim();
  const inputId = `text-${item.lineId}`;

  return (
    <div className="flex flex-col gap-1.5 text-xs">
      {editing && onCustomText ? (
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            onCustomText(draft);
            setEditing(false);
          }}
        >
          <label htmlFor={inputId} className="font-semibold text-silver-200">
            Custom text / names
          </label>
          <textarea
            id={inputId}
            value={draft}
            maxLength={CUSTOM_TEXT_MAX}
            rows={2}
            autoFocus
            onChange={(e) => setDraft(e.target.value)}
            className="w-full rounded-lg border border-ink-500 bg-ink-950 px-3 py-2 text-sm text-silver-50 focus:border-gold-400 focus:outline-none focus:ring-2 focus:ring-gold-400/25"
          />
          <div className="flex gap-2">
            <Button type="submit" size="sm">
              Save
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setDraft(item.customText);
                setEditing(false);
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : item.customText ? (
        <p className="flex items-start gap-1.5 text-silver-300">
          <PenLine className="mt-0.5 size-3.5 shrink-0 text-gold-300" aria-hidden="true" strokeWidth={1.7} />
          <span className="min-w-0 whitespace-pre-line break-words">
            <span className="sr-only">Custom text: </span>
            {item.customText}
            {onCustomText && !compact ? (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="ml-2 text-silver-500 underline underline-offset-4 hover:text-silver-100"
              >
                Edit<span className="sr-only"> custom text</span>
              </button>
            ) : null}
          </span>
        </p>
      ) : missing && onCustomText && !compact ? (
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="inline-flex items-center gap-1.5 self-start font-semibold text-gold-300 underline underline-offset-4"
        >
          <PenLine className="size-3.5" aria-hidden="true" strokeWidth={1.7} />
          Add name / text (optional)
        </button>
      ) : null}
      {item.designFile ? (
        <p className="flex items-center gap-1.5 text-silver-400">
          <FileText className="size-3.5 shrink-0 text-gold-300" aria-hidden="true" strokeWidth={1.7} />
          <span className="truncate">
            <span className="sr-only">Design file: </span>
            {item.designFile.name}
          </span>
        </p>
      ) : null}
    </div>
  );
}

export function CartLineRow({ item, priced, loading, currency, onQuantity, onCustomText, onRemove }: CartLineRowProps) {
  const name = priced?.name || item.name || "Product";
  const slug = priced?.slug || item.slug;
  const image = priced?.image || item.image;
  const options = priced?.variantName || item.optionsLabel;
  const stockCap = priced && priced.issue !== "unavailable" ? Math.max(1, Math.min(priced.availableStock, MAX_LINE_QUANTITY)) : MAX_LINE_QUANTITY;
  const showPrices = priced && !loading && priced.quantity === item.quantity;
  const issue = !loading ? (priced?.issue ?? null) : null;

  return (
    <li className="flex gap-4 py-6 sm:gap-6">
      <div className="relative size-16 shrink-0 self-start overflow-hidden rounded-xl border border-ink-700 bg-ink-900 sm:size-20">
        <ProductImage src={image} alt={name} name={name} sizes="80px" compact />
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h3 className="font-display text-xl leading-snug text-silver-50 sm:text-2xl">
              {slug ? (
                <Link href={`/products/${slug}`} className="hover:underline hover:underline-offset-4">
                  {name}
                </Link>
              ) : (
                name
              )}
            </h3>
            {options ? <p className="mt-1 text-sm text-silver-500">{options}</p> : null}
            <div className="mt-2 text-sm text-silver-400">
              {showPrices ? (
                <span className="tabular-nums">{formatPrice(priced.unitPrice, currency)} each</span>
              ) : loading ? (
                <Skeleton className="h-4 w-24" />
              ) : null}
            </div>
          </div>
          <div className="shrink-0 text-right text-sm font-medium tabular-nums text-silver-50">
            {showPrices && !priced.issue ? formatPrice(priced.lineTotal, currency) : null}
          </div>
        </div>

        <LinePersonalisation item={item} onCustomText={onCustomText} />

        {issue ? (
          <div role="alert" className="flex flex-wrap items-center gap-x-4 gap-y-2 border border-danger/40 px-3 py-2 text-xs text-danger">
            <span className="inline-flex items-center gap-2">
              <CircleExclamationPoint className="size-4 shrink-0" aria-hidden="true" strokeWidth={1.5} />
              {issue === "unavailable"
                ? "This item is no longer available."
                : priced && priced.availableStock > 0
                  ? `Only ${priced.availableStock} available.`
                  : "This item is out of stock."}
            </span>
            {issue === "insufficient_stock" && priced && priced.availableStock > 0 && priced.availableStock < item.quantity ? (
              <button type="button" onClick={() => onQuantity(priced.availableStock)} className="underline underline-offset-4 hover:text-silver-50">
                Update to {priced.availableStock}
              </button>
            ) : (
              <button type="button" onClick={onRemove} className="underline underline-offset-4 hover:text-silver-50">
                Remove item
              </button>
            )}
          </div>
        ) : null}

        <div className="mt-auto flex items-center justify-between gap-4">
          {issue === "unavailable" ? (
            <span />
          ) : (
            <QuantityStepper size="sm" value={item.quantity} max={Math.max(stockCap, item.quantity)} onChange={onQuantity} label={`Quantity for ${name}`} />
          )}
          <button
            type="button"
            onClick={onRemove}
            className="inline-flex h-9 items-center gap-2 px-2 text-sm text-silver-500 transition-colors hover:text-silver-100"
          >
            <Trash className="size-3.5" aria-hidden="true" strokeWidth={1.5} />
            Remove<span className="sr-only"> {name}</span>
          </button>
        </div>
      </div>
    </li>
  );
}
