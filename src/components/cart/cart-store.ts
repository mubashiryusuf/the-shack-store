/**
 * Client-side cart persisted in localStorage (`the-shack:cart:v1`).
 * The stored lines are a display cache only; prices always come from POST /cart/price.
 * Implemented as an external store so React can subscribe with useSyncExternalStore
 * (server snapshot is an empty cart → no hydration mismatch).
 *
 * The same product (and option) with the same personalisation is always ONE line
 * whose quantity counts up; only different names / design files get their own
 * line. Lines are addressed by `lineId`.
 */

export const CART_STORAGE_KEY = "the-shack:cart:v1";
export const MAX_LINE_QUANTITY = 99;
export const MAX_CART_LINES = 50;
export const CUSTOM_TEXT_MAX = 500;

/** A design file already uploaded to the server (kept privately with the order). */
export interface CartDesignFile {
  key: string;
  name: string;
  size: number;
}

export interface CartItem {
  lineId: string;
  productId: string;
  variantSku: string | null;
  quantity: number;
  name: string;
  slug: string;
  image: string;
  /** Selected options as shown to the customer, e.g. "Size: Large · Flavour: Tikka". */
  optionsLabel: string;
  customText: string;
  designFile: CartDesignFile | null;
}

export type NewCartItem = Omit<CartItem, "quantity" | "lineId">;

type Listener = () => void;

const EMPTY: CartItem[] = [];
let items: CartItem[] = EMPTY;
let loaded = false;
const listeners = new Set<Listener>();

function newLineId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Tidies custom text: trims each line and collapses repeated spaces (keeps line breaks). */
export function normalizeCustomText(text: string): string {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim().replace(/[ \t]+/g, " "))
    .filter(Boolean)
    .join("\n")
    .slice(0, CUSTOM_TEXT_MAX);
}

/** The same design file, even when it was uploaded twice (each upload gets a new key). */
function sameFile(a: CartDesignFile | null, b: CartDesignFile | null): boolean {
  if (!a || !b) return a === b;
  return a.key === b.key || (a.name === b.name && a.size === b.size);
}

/** Same product, option, text and design ⇒ the same line (quantities add up). */
export function sameContent(a: NewCartItem | CartItem, b: NewCartItem | CartItem): boolean {
  return (
    a.productId === b.productId &&
    (a.variantSku ?? null) === (b.variantSku ?? null) &&
    normalizeCustomText(a.customText) === normalizeCustomText(b.customText) &&
    sameFile(a.designFile, b.designFile)
  );
}

/** Folds identical lines into the first one, adding up their quantities (capped per line). */
export function mergeDuplicateLines(list: CartItem[]): CartItem[] {
  const out: CartItem[] = [];
  for (const line of list) {
    const existing = out.find((o) => sameContent(o, line));
    if (existing) existing.quantity = Math.min(existing.quantity + line.quantity, MAX_LINE_QUANTITY);
    else out.push({ ...line });
  }
  return out.length === list.length ? list : out;
}

function sanitizeFile(raw: unknown): CartDesignFile | null {
  if (!raw || typeof raw !== "object") return null;
  const f = raw as Record<string, unknown>;
  if (typeof f.key !== "string" || !/^[A-Za-z0-9_-]{32}$/.test(f.key)) return null;
  return { key: f.key, name: typeof f.name === "string" ? f.name.slice(0, 200) : "Design file", size: Number(f.size) || 0 };
}

function sanitize(raw: unknown): CartItem[] {
  if (!Array.isArray(raw)) return EMPTY;
  const out: CartItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const e = entry as Record<string, unknown>;
    if (typeof e.productId !== "string" || !e.productId) continue;
    const quantity = Math.floor(Number(e.quantity));
    if (!Number.isFinite(quantity) || quantity < 1) continue;
    out.push({
      lineId: typeof e.lineId === "string" && e.lineId ? e.lineId : newLineId(),
      productId: e.productId,
      variantSku: typeof e.variantSku === "string" && e.variantSku ? e.variantSku : null,
      quantity: Math.min(quantity, MAX_LINE_QUANTITY),
      name: typeof e.name === "string" ? e.name : "",
      slug: typeof e.slug === "string" ? e.slug : "",
      image: typeof e.image === "string" ? e.image : "",
      optionsLabel: typeof e.optionsLabel === "string" ? e.optionsLabel : "",
      customText: typeof e.customText === "string" ? normalizeCustomText(e.customText) : "",
      designFile: sanitizeFile(e.designFile),
    });
    if (out.length >= MAX_CART_LINES) break;
  }
  // Carts saved before lines were merged may hold duplicates.
  return mergeDuplicateLines(out);
}

function readStorage(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    return raw ? sanitize(JSON.parse(raw)) : EMPTY;
  } catch {
    return EMPTY;
  }
}

function ensureLoaded() {
  if (!loaded && typeof window !== "undefined") {
    items = readStorage();
    loaded = true;
  }
}

function emit() {
  listeners.forEach((l) => l());
}

function commit(next: CartItem[]) {
  items = next;
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage may be unavailable (private mode / quota); keep in-memory cart.
  }
  emit();
}

function onStorage(event: StorageEvent) {
  if (event.key === CART_STORAGE_KEY || event.key === null) {
    items = readStorage();
    emit();
  }
}

export const cartStore = {
  subscribe(listener: Listener) {
    listeners.add(listener);
    if (listeners.size === 1) window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0) window.removeEventListener("storage", onStorage);
    };
  },
  getSnapshot(): CartItem[] {
    ensureLoaded();
    return items;
  },
  getServerSnapshot(): CartItem[] {
    return EMPTY;
  },
  /** Add a line (or top up an identical one). Returns false when the bag is full. */
  add(item: NewCartItem, quantity: number, maxQuantity = MAX_LINE_QUANTITY): boolean {
    ensureLoaded();
    const cap = Math.max(0, Math.min(maxQuantity, MAX_LINE_QUANTITY));
    if (cap === 0) return false;
    const clean: NewCartItem = { ...item, customText: normalizeCustomText(item.customText) };
    const existing = items.find((i) => sameContent(i, clean));
    if (existing) {
      // Same product again: count it up on the existing line (keep its uploaded file).
      const nextQty = Math.max(1, Math.min(existing.quantity + quantity, cap));
      commit(items.map((i) => (i.lineId === existing.lineId ? { ...i, ...clean, designFile: i.designFile, quantity: nextQty } : i)));
      return true;
    }
    if (items.length >= MAX_CART_LINES) return false;
    commit([...items, { ...clean, lineId: newLineId(), quantity: Math.max(1, Math.min(quantity, cap)) }]);
    return true;
  },
  setQuantity(lineId: string, quantity: number) {
    ensureLoaded();
    const q = Math.floor(quantity);
    if (q < 1) {
      cartStore.remove(lineId);
      return;
    }
    commit(items.map((i) => (i.lineId === lineId ? { ...i, quantity: Math.min(q, MAX_LINE_QUANTITY) } : i)));
  },
  setCustomText(lineId: string, customText: string) {
    ensureLoaded();
    const text = normalizeCustomText(customText);
    // Editing the text to match another line folds the two lines into one.
    commit(mergeDuplicateLines(items.map((i) => (i.lineId === lineId ? { ...i, customText: text } : i))));
  },
  remove(lineId: string) {
    ensureLoaded();
    commit(items.filter((i) => i.lineId !== lineId));
  },
  clear() {
    commit(EMPTY);
  },
};
