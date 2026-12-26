"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { apiClient, ApiClientError } from "@/services/api-client";
import type { CartLineInput, PricedCart, PricedCartLine } from "@/modules/orders/order.types";
import type { CartItem } from "./cart-store";

interface PricingState {
  key: string;
  data: PricedCart | null;
  /** lineIds in the order they were sent; the response lines follow the same order. */
  lineIds: string[];
  error: string | null;
}

/** The order payload for one cart line. */
export function toLineInput(i: CartItem): CartLineInput {
  return {
    productId: i.productId,
    variantSku: i.variantSku,
    quantity: i.quantity,
    customText: i.customText,
    designFileKey: i.designFile?.key ?? null,
  };
}

/**
 * Server-side pricing for the current cart (POST /cart/price).
 * Never trusts client prices. Keeps the previous result while a new one loads.
 */
export function useCartPricing(items: CartItem[], enabled: boolean) {
  const [nonce, setNonce] = useState(0);
  const [state, setState] = useState<PricingState>({ key: "", data: null, lineIds: [], error: null });

  const linesJson = useMemo(() => JSON.stringify(items.map(toLineInput)), [items]);
  const lineIdsJson = useMemo(() => JSON.stringify(items.map((i) => i.lineId)), [items]);
  const requestKey = `${linesJson}#${nonce}`;
  const active = enabled && items.length > 0;

  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    const key = `${linesJson}#${nonce}`;
    const lineIds = JSON.parse(lineIdsJson) as string[];
    apiClient
      .post<PricedCart>("/cart/price", { items: JSON.parse(linesJson) as CartLineInput[] }, { signal: controller.signal })
      .then(({ data }) => setState({ key, data, lineIds, error: null }))
      .catch((error: unknown) => {
        if ((error as Error)?.name === "AbortError") return;
        const message =
          error instanceof ApiClientError ? error.message : "We could not calculate your bag right now. Please try again.";
        setState((prev) => ({ ...prev, key, error: message }));
      });
    return () => controller.abort();
  }, [active, linesJson, lineIdsJson, nonce]);

  const refresh = useCallback(() => setNonce((n) => n + 1), []);

  const linesById = useMemo(() => {
    const map = new Map<string, PricedCartLine>();
    state.data?.lines.forEach((l, i) => {
      const id = state.lineIds[i];
      if (id) map.set(id, l);
    });
    return map;
  }, [state.data, state.lineIds]);

  return {
    pricing: active ? state.data : null,
    /** True while the displayed pricing does not match the current cart contents. */
    loading: active && state.key !== requestKey,
    error: active && state.key === requestKey ? state.error : null,
    linesById,
    refresh,
  };
}
