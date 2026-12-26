"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2, TriangleAlert, RefreshCw, ListPlus } from "lucide-react";
import type { ProductDTO } from "@/modules/products/product.types";
import { effectivePrice } from "@/modules/products/product.types";
import { productCreateSchema } from "@/modules/products/product.validation";
import { ONLINE_CHECKOUT } from "@/content/business";
import { dishPhoto } from "@/content/food";
import { apiClient } from "@/services/api-client";
import { formatPrice, slugify } from "@/lib/utils";
import { ImagePreview } from "./image-preview";
import { ImageUploadButton } from "./image-upload-button";
import { LabelValueEditor, type LabelValueRow } from "./label-value-editor";
import {
  ProductOptionsEditor,
  cleanOptions,
  comboLabel,
  optionsFromProduct,
  optionsPayload,
  type GroupRow,
  type VariantRow,
} from "./product-options-editor";
import { useToast } from "./toast";
import { Button, Card, CardBody, CardHeader, Checkbox, Field, Input, Select, Textarea, buttonClass, describedBy } from "./ui";
import { useApiErrorHandler, zodIssuesToErrors, type FieldErrors } from "./use-api-error";

export interface ProductFormCategory {
  id: string;
  name: string;
  isActive: boolean;
  attributeTemplate: string[];
}

interface ImageRow {
  key: string;
  url: string;
  alt: string;
}


interface FormState {
  name: string;
  slug: string;
  sku: string;
  categoryId: string;
  shortDescription: string;
  description: string;
  images: ImageRow[];
  price: string;
  salePrice: string;
  costPrice: string;
  stock: string;
  isActive: boolean;
  isFeatured: boolean;
  attributes: LabelValueRow[];
  specifications: LabelValueRow[];
  optionGroups: GroupRow[];
  variants: VariantRow[];
  seoTitle: string;
  seoDescription: string;
}

const SEO_TITLE_MAX = 70;
const SEO_DESC_MAX = 170;
const MAX_IMAGES = 12;

/** Parse an integer-PKR text input. Empty → null; anything else → Number (Zod rejects non-integers). */
function toNumber(value: string): number | null {
  const t = value.trim();
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : Number.NaN;
}

function initialState(product: ProductDTO | undefined, newKey: () => string): FormState {
  if (!product) {
    return {
      name: "",
      slug: "",
      sku: "",
      categoryId: "",
      shortDescription: "",
      description: "",
      images: [],
      price: "",
      salePrice: "",
      costPrice: "",
      stock: ONLINE_CHECKOUT ? "0" : "1000", // cooked to order
      isActive: false,
      isFeatured: false,
      attributes: [],
      specifications: [],
      optionGroups: [],
      variants: [],
      seoTitle: "",
      seoDescription: "",
    };
  }
  const options = optionsFromProduct(product, newKey);
  return {
    name: product.name,
    slug: product.slug,
    sku: product.sku,
    categoryId: product.category?.id ?? "",
    shortDescription: product.shortDescription,
    description: product.description,
    images: product.images.map((img) => ({ key: newKey(), url: img.url, alt: img.alt })),
    price: String(product.price),
    salePrice: product.salePrice != null ? String(product.salePrice) : "",
    costPrice: product.costPrice != null ? String(product.costPrice) : "",
    stock: String(product.stock),
    isActive: product.isActive,
    isFeatured: product.isFeatured,
    attributes: product.attributes.map((a) => ({ key: newKey(), label: a.label, value: a.value })),
    specifications: product.specifications.map((s) => ({ key: newKey(), label: s.label, value: s.value })),
    optionGroups: options.groups,
    variants: options.rows,
    seoTitle: product.seo.title,
    seoDescription: product.seo.description,
  };
}

/** Mirrors the server rule: cheapest active variant sets the base price; stock is the sum of active variants. */
function deriveFromVariants(variants: VariantRow[]) {
  const parsed = variants
    .map((v) => ({ isActive: v.isActive, price: toNumber(v.price), salePrice: toNumber(v.salePrice), stock: toNumber(v.stock) }))
    .filter((v): v is { isActive: boolean; price: number; salePrice: number | null; stock: number | null } => v.price !== null && Number.isFinite(v.price) && v.price > 0);
  const pool = parsed.some((v) => v.isActive) ? parsed.filter((v) => v.isActive) : parsed;
  if (pool.length === 0) return null;
  const cheapest = pool.reduce((a, b) =>
    effectivePrice({ price: b.price, salePrice: b.salePrice }) < effectivePrice({ price: a.price, salePrice: a.salePrice }) ? b : a,
  );
  const stock = variants
    .filter((v) => v.isActive)
    .reduce((sum, v) => {
      const n = toNumber(v.stock);
      return sum + (n !== null && Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);
    }, 0);
  return { price: cheapest.price, salePrice: cheapest.salePrice, stock };
}

/** Live profit per piece: selling price (sale price if set) minus cost. Admin only. */
function ProfitSummary({
  price,
  salePrice,
  costPrice,
  compact = false,
}: {
  price: string;
  salePrice: string;
  costPrice: string;
  compact?: boolean;
}) {
  const p = toNumber(price);
  const sp = toNumber(salePrice);
  const c = toNumber(costPrice);
  if (p === null || !Number.isFinite(p) || p <= 0 || c === null || !Number.isFinite(c)) {
    return compact ? null : <p className="text-xs text-neutral-500">Add a cost price to see your profit per piece.</p>;
  }
  const selling = effectivePrice({ price: p, salePrice: sp !== null && Number.isFinite(sp) ? sp : null });
  const profit = selling - c;
  const margin = selling > 0 ? Math.round((profit / selling) * 100) : 0;
  const tone = profit < 0 ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-900";
  return (
    <p className={`rounded-md border px-3 py-2 text-sm tabular-nums ${tone}`}>
      Sells at <strong>{formatPrice(selling)}</strong> · Cost <strong>{formatPrice(c)}</strong> ·{" "}
      {profit < 0 ? "Loss" : "Profit"} <strong>{formatPrice(Math.abs(profit))}</strong> per piece ({margin}% margin)
    </p>
  );
}

function Counter({ value, max }: { value: string; max: number }) {
  const over = value.length > max;
  return (
    <span className={over ? "text-xs font-medium text-red-700" : "text-xs text-neutral-500"} aria-live="polite">
      {value.length}/{max}
    </span>
  );
}

export function ProductForm({ product, categories }: { product?: ProductDTO; categories: ProductFormCategory[] }) {
  const router = useRouter();
  const toast = useToast();
  const handleError = useApiErrorHandler();
  const seq = useRef(0);
  const newKey = () => `row-${++seq.current}`;

  const [state, setState] = useState<FormState>(() => {
    let n = 0;
    return initialState(product, () => `init-${++n}`);
  });
  const [slugTouched, setSlugTouched] = useState(Boolean(product));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);

  const isEdit = Boolean(product);
  // What will actually be saved (blank option rows removed); errors refer to these indexes.
  const cleaned = cleanOptions(state.optionGroups, state.variants);
  const hasVariants = cleaned.rows.length > 0;
  const derived = hasVariants ? deriveFromVariants(cleaned.rows) : null;
  const selectedCategory = categories.find((c) => c.id === state.categoryId);
  const builtIn = product ? dishPhoto({ slug: product.slug, images: [] }) : null;
  const missingTemplateLabels = selectedCategory
    ? selectedCategory.attributeTemplate.filter(
        (label) => !state.attributes.some((a) => a.label.trim().toLowerCase() === label.trim().toLowerCase()),
      )
    : [];

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setState((s) => ({ ...s, [key]: value }));
  }

  function err(key: string) {
    return errors[key];
  }

  /** Turn an error key like "variants.3.salePrice" into words the admin recognises. */
  function describeError(key: string): string {
    const parts = key.split(".");
    const field = (f: string) =>
      ({ price: "price", salePrice: "sale price", costPrice: "cost", stock: "stock", options: "options", name: "name", label: "value" })[f] ?? f;
    if (parts[0] === "variants" && parts[1] !== undefined) {
      const row = cleaned.rows[Number(parts[1])];
      const label = row ? comboLabel(cleaned.groups, row) : `combination ${Number(parts[1]) + 1}`;
      return `Price table › ${label}${parts[2] ? ` › ${field(parts[2])}` : ""}`;
    }
    if (parts[0] === "optionGroups" && parts[1] !== undefined) {
      const g = cleaned.groups[Number(parts[1])];
      const gName = g?.name || `option group ${Number(parts[1]) + 1}`;
      if (parts[2] === "values" && parts[3] !== undefined) return `Options › ${gName} › value ${Number(parts[3]) + 1}`;
      return `Options › ${gName}${parts[2] ? ` › ${field(parts[2])}` : ""}`;
    }
    const names: Record<string, string> = {
      name: "Product name",
      slug: "URL slug",
      categoryId: "Menu section",
      shortDescription: "Short description",
      description: "Description",
      price: "Price",
      salePrice: "Sale price",
      costPrice: "Cost price",
      stock: "Stock",
      "seo.title": "SEO title",
      "seo.description": "SEO description",
    };
    if (names[key]) return names[key];
    if (parts[0] === "images") return `Images › image ${Number(parts[1]) + 1}`;
    if (parts[0] === "attributes" || parts[0] === "specifications") {
      return `${parts[0] === "attributes" ? "Attributes" : "Specifications"} › row ${Number(parts[1]) + 1}${parts[2] ? ` › ${parts[2]}` : ""}`;
    }
    return key;
  }

  /** Errors for the options editor, keyed by the rows/groups on screen. */
  const groupErrors: Record<string, string> = {};
  const rowErrors: Record<string, Partial<Record<"price" | "salePrice" | "costPrice" | "stock" | "options", string>>> = {};
  for (const [key, message] of Object.entries(errors)) {
    const parts = key.split(".");
    if (parts[0] === "optionGroups") {
      const g = cleaned.groups[Number(parts[1])];
      if (!g) continue;
      if (parts[2] === "values" && parts[3] !== undefined) {
        const v = g.values[Number(parts[3])];
        if (v) groupErrors[v.key] = message;
      } else groupErrors[g.key] = message;
    }
    if (parts[0] === "variants" && parts[1] !== undefined) {
      const row = cleaned.rows[Number(parts[1])];
      const f = (parts[2] ?? "options") as "price" | "salePrice" | "costPrice" | "stock" | "options";
      if (row) rowErrors[row.key] = { ...rowErrors[row.key], [f]: message };
    }
  }

  function buildPayload() {
    const base = {
      name: state.name,
      slug: state.slug.trim() ? state.slug.trim() : undefined,
      sku: state.sku || undefined,
      categoryId: state.categoryId,
      shortDescription: state.shortDescription,
      description: state.description,
      images: state.images.filter((i) => i.url.trim() !== "").map((i) => ({ url: i.url.trim(), alt: i.alt })),
      isActive: state.isActive,
      isFeatured: state.isFeatured,
      attributes: state.attributes.filter((a) => a.label.trim() || a.value.trim()).map((a) => ({ label: a.label, value: a.value })),
      specifications: state.specifications
        .filter((a) => a.label.trim() || a.value.trim())
        .map((a) => ({ label: a.label, value: a.value })),
      ...optionsPayload(cleaned.groups, cleaned.rows),
      seo: { title: state.seoTitle, description: state.seoDescription },
    };
    // On edit, tell the server which stock values this form was loaded with so it
    // applies stock changes as deltas and never overwrites units sold meanwhile.
    const stockBaseline = product
      ? { stock: product.stock, variants: Object.fromEntries(product.variants.map((v) => [v.sku, v.stock])) }
      : undefined;
    if (hasVariants) {
      // The server derives price and total stock from variants; send a consistent price so validation passes.
      return { ...base, price: derived?.price ?? 0, salePrice: derived?.salePrice ?? null, stockBaseline };
    }
    return {
      ...base,
      price: toNumber(state.price) ?? 0,
      salePrice: toNumber(state.salePrice),
      costPrice: toNumber(state.costPrice),
      stock: toNumber(state.stock) ?? 0,
      stockBaseline,
    };
  }

  function showErrors(next: FieldErrors) {
    setErrors(next);
    requestAnimationFrame(() => summaryRef.current?.focus());
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) return;
    if (cleaned.groups.length > 0 && cleaned.rows.length === 0) {
      showErrors({ variants: "Add at least one combination with a price in the price table, or remove the option groups." });
      return;
    }
    const payload = buildPayload();
    const parsed = productCreateSchema.safeParse(payload);
    if (!parsed.success) {
      const next = zodIssuesToErrors(parsed.error.issues);
      if (hasVariants && (next.price || next.salePrice || next.stock)) {
        next.variants = next.variants ?? "Check option prices and stock — the base price is derived from them.";
      }
      showErrors(next);
      return;
    }

    setSaving(true);
    setErrors({});
    try {
      if (product) {
        const { data } = await apiClient.patch<ProductDTO>(`/admin/products/${product.id}`, payload);
        // Sync stock fields with the server result (it may include units sold while editing),
        // so the next save uses the fresh values as its baseline.
        setState((s) => ({
          ...s,
          stock: String(data.stock),
          variants: s.variants.map((v, i) => (data.variants[i] ? { ...v, sku: data.variants[i].sku, stock: String(data.variants[i].stock) } : v)),
        }));
        toast.success("Menu item saved.");
        router.refresh();
      } else {
        const { data } = await apiClient.post<ProductDTO>("/admin/products", payload);
        toast.success(`"${data.name}" created.`);
        router.push(`/admin/products/${data.id}/edit`);
        router.refresh();
      }
    } catch (error) {
      const fieldErrors = handleError(error, "Could not save the product.");
      if (Object.keys(fieldErrors).length > 0) showErrors(fieldErrors);
    } finally {
      setSaving(false);
    }
  }

  /* ---------- images ---------- */
  function updateImage(index: number, patch: Partial<ImageRow>) {
    set(
      "images",
      state.images.map((img, i) => (i === index ? { ...img, ...patch } : img)),
    );
  }
  function moveImage(index: number, dir: -1 | 1) {
    const target = index + dir;
    if (target < 0 || target >= state.images.length) return;
    const next = [...state.images];
    [next[index], next[target]] = [next[target], next[index]];
    set("images", next);
  }

  /* ---------- variants ---------- */

  const errorCount = Object.keys(errors).length;

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      {errorCount > 0 ? (
        <div
          ref={summaryRef}
          tabIndex={-1}
          role="alert"
          className="flex items-start gap-2 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-700"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-medium">
              Please fix {errorCount === 1 ? "this before saving:" : `these ${errorCount} things before saving:`}
            </p>
            <ul className="mt-1.5 list-disc space-y-0.5 pl-5">
              {Object.entries(errors).map(([key, message]) => (
                <li key={key}>
                  <span className="font-medium">{describeError(key)}</span>: {message}
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          {/* Basics */}
          <Card>
            <CardHeader title="Basic information" />
            <CardBody className="space-y-4">
              <Field id="name" label="Name" required error={err("name")}>
                <Input
                  id="name"
                  value={state.name}
                  maxLength={140}
                  invalid={!!err("name")}
                  aria-describedby={describedBy("name", err("name"))}
                  onChange={(e) => {
                    const name = e.target.value;
                    setState((s) => ({ ...s, name, slug: slugTouched ? s.slug : slugify(name) }));
                  }}
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  id="slug"
                  label="URL slug"
                  error={err("slug")}
                  hint="Lowercase letters, numbers and hyphens. Auto-filled from the name."
                  aside={
                    slugTouched && state.name ? (
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 rounded text-xs font-medium text-neutral-600 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900"
                        onClick={() => {
                          set("slug", slugify(state.name));
                          setSlugTouched(false);
                        }}
                      >
                        <RefreshCw className="size-3" aria-hidden="true" />
                        Regenerate
                      </button>
                    ) : null
                  }
                >
                  <Input
                    id="slug"
                    value={state.slug}
                    maxLength={120}
                    invalid={!!err("slug")}
                    aria-describedby={describedBy("slug", err("slug"), true)}
                    onChange={(e) => {
                      setSlugTouched(true);
                      set("slug", e.target.value.toLowerCase());
                    }}
                    className="font-mono"
                  />
                </Field>
              </div>
              <Field id="shortDescription" label="Short description" error={err("shortDescription")} aside={<Counter value={state.shortDescription} max={300} />}>
                <Textarea
                  id="shortDescription"
                  rows={2}
                  value={state.shortDescription}
                  invalid={!!err("shortDescription")}
                  aria-describedby={describedBy("shortDescription", err("shortDescription"))}
                  onChange={(e) => set("shortDescription", e.target.value)}
                />
              </Field>
              <Field id="description" label="Description" error={err("description")} hint="Plain text. Line breaks are preserved.">
                <Textarea
                  id="description"
                  rows={8}
                  maxLength={10_000}
                  value={state.description}
                  invalid={!!err("description")}
                  aria-describedby={describedBy("description", err("description"), true)}
                  onChange={(e) => set("description", e.target.value)}
                />
              </Field>
            </CardBody>
          </Card>

          {/* Images */}
          <Card>
            <CardHeader
              title="Images"
              description="Upload photos from your computer (they're resized automatically) or paste an image URL. The first image is the one guests see on the menu."
            />
            <CardBody className="space-y-3">
              {state.images.length === 0 ? <p className="text-sm text-neutral-500">{builtIn ? "The site uses its built-in photo for this dish. Add your own to replace it." : "No images added yet."}</p> : null}
              <ol className="space-y-3">
                {state.images.map((img, i) => {
                  const urlErr = err(`images.${i}.url`);
                  return (
                    <li key={img.key} className="flex flex-col gap-3 rounded-md border border-neutral-200 p-3 sm:flex-row">
                      <ImagePreview url={img.url} alt={img.alt} className="size-24 shrink-0" />
                      <div className="min-w-0 flex-1 space-y-2">
                        <div>
                          <label htmlFor={`images-${i}-url`} className="mb-1 block text-xs font-medium text-neutral-600">
                            Image {i + 1}{i === 0 ? " (main)" : ""}
                          </label>
                          <Input
                            id={`images-${i}-url`}
                            inputMode="url"
                            placeholder="Uploaded automatically, or paste https://…"
                            value={img.url}
                            invalid={!!urlErr}
                            aria-describedby={urlErr ? `images-${i}-url-error` : undefined}
                            onChange={(e) => updateImage(i, { url: e.target.value })}
                          />
                          {urlErr ? (
                            <p id={`images-${i}-url-error`} className="mt-1 text-xs font-medium text-red-700">
                              {urlErr}
                            </p>
                          ) : null}
                        </div>
                        <div>
                          <label htmlFor={`images-${i}-alt`} className="mb-1 block text-xs font-medium text-neutral-600">
                            Alt text
                          </label>
                          <Input
                            id={`images-${i}-alt`}
                            placeholder="Describe the image for screen readers"
                            maxLength={200}
                            value={img.alt}
                            onChange={(e) => updateImage(i, { alt: e.target.value })}
                          />
                        </div>
                      </div>
                      <div className="flex gap-1 sm:flex-col">
                        <Button variant="ghost" size="sm" disabled={i === 0} onClick={() => moveImage(i, -1)} aria-label={`Move image ${i + 1} up`}>
                          <ArrowUp className="size-4" aria-hidden="true" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={i === state.images.length - 1}
                          onClick={() => moveImage(i, 1)}
                          aria-label={`Move image ${i + 1} down`}
                        >
                          <ArrowDown className="size-4" aria-hidden="true" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="hover:bg-red-50 hover:text-red-700"
                          onClick={() => set("images", state.images.filter((_, idx) => idx !== i))}
                          aria-label={`Remove image ${i + 1}`}
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ol>
              {err("images") ? <p className="text-xs font-medium text-red-700">{err("images")}</p> : null}
              <div className="flex flex-wrap gap-2">
                <ImageUploadButton
                  multiple
                  maxFiles={MAX_IMAGES - state.images.length}
                  disabled={state.images.length >= MAX_IMAGES}
                  onUploaded={(url) =>
                    setState((s) =>
                      s.images.length >= MAX_IMAGES
                        ? s
                        : { ...s, images: [...s.images, { key: newKey(), url, alt: s.name }] },
                    )
                  }
                />
                <Button
                  variant="outline"
                  size="sm"
                  disabled={state.images.length >= MAX_IMAGES}
                  onClick={() => set("images", [...state.images, { key: newKey(), url: "", alt: state.name }])}
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                  Add image URL
                </Button>
              </div>
              {state.images.length >= MAX_IMAGES ? <p className="text-xs text-neutral-500">Maximum of {MAX_IMAGES} images.</p> : null}
            </CardBody>
          </Card>

          {/* Pricing & stock */}
          <Card>
            <CardHeader
              title="Price and stock"
              description="Whole Pakistani rupees. Cost price is private: only you see it, guests never do."
            />
            <CardBody className="space-y-4">
              {hasVariants ? (
                <div className="rounded-md border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm text-neutral-700">
                  <p className="font-medium text-neutral-900">Set in the price table below</p>
                  <p className="mt-0.5">
                    This dish has sizes or flavours, so the price customers see first is the cheapest available combination, and stock is the total of all combinations.
                  </p>
                  {derived ? (
                    <p className="mt-2 tabular-nums">
                      Price: <strong>{formatPrice(derived.price)}</strong>
                      {derived.salePrice ? <> · Sale: <strong>{formatPrice(derived.salePrice)}</strong></> : null} · Stock:{" "}
                      <strong>{derived.stock}</strong>
                    </p>
                  ) : (
                    <p className="mt-2 text-amber-800">Enter a price for at least one option.</p>
                  )}
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <Field id="price" label="Price (PKR)" required error={err("price")}>
                    <Input
                      id="price"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      step={1}
                      value={state.price}
                      invalid={!!err("price")}
                      aria-describedby={describedBy("price", err("price"))}
                      onChange={(e) => set("price", e.target.value)}
                    />
                  </Field>
                  <Field id="salePrice" label="Sale price (PKR)" error={err("salePrice")} hint="Optional. Must be lower than price.">
                    <Input
                      id="salePrice"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      step={1}
                      value={state.salePrice}
                      invalid={!!err("salePrice")}
                      aria-describedby={describedBy("salePrice", err("salePrice"), true)}
                      onChange={(e) => set("salePrice", e.target.value)}
                    />
                  </Field>
                  <Field id="costPrice" label="Cost price (PKR)" error={err("costPrice")} hint="What one costs you to make.">
                    <Input
                      id="costPrice"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      step={1}
                      value={state.costPrice}
                      invalid={!!err("costPrice")}
                      aria-describedby={describedBy("costPrice", err("costPrice"), true)}
                      onChange={(e) => set("costPrice", e.target.value)}
                    />
                  </Field>
                  <Field id="stock" label="Stock" error={err("stock")} hint="Set 0 to show it as sold out.">
                    <Input
                      id="stock"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      step={1}
                      value={state.stock}
                      invalid={!!err("stock")}
                      aria-describedby={describedBy("stock", err("stock"), true)}
                      onChange={(e) => set("stock", e.target.value)}
                    />
                  </Field>
                  <div className="sm:col-span-2 lg:col-span-4">
                    <ProfitSummary price={state.price} salePrice={state.salePrice} costPrice={state.costPrice} />
                  </div>
                </div>
              )}
            </CardBody>
          </Card>

          {/* Options & price table */}
          <ProductOptionsEditor
            groups={state.optionGroups}
            rows={state.variants}
            onChange={(optionGroups, variants) => setState((st) => ({ ...st, optionGroups, variants }))}
            basePrice={{ price: state.price, salePrice: state.salePrice, costPrice: state.costPrice }}
            error={err("variants") ?? err("optionGroups")}
            groupErrors={groupErrors}
            rowErrors={rowErrors}
          />

          {/* Attributes */}
          {ONLINE_CHECKOUT ? (
            <Card>
              <CardHeader title="Attributes" description="Details for this section, e.g. Serves, Allergens." />
              <CardBody className="space-y-3">
                {selectedCategory && missingTemplateLabels.length > 0 ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm">
                    <p className="text-neutral-700">
                      <span className="font-medium text-neutral-900">{selectedCategory.name}</span> suggests: {missingTemplateLabels.join(", ")}
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        set("attributes", [
                          ...state.attributes.filter((a) => a.label.trim() || a.value.trim()),
                          ...missingTemplateLabels.map((label) => ({ key: newKey(), label, value: "" })),
                        ])
                      }
                    >
                      <ListPlus className="size-3.5" aria-hidden="true" />
                      Add suggested labels
                    </Button>
                  </div>
                ) : null}
                <LabelValueEditor
                  name="attributes"
                  rows={state.attributes}
                  onChange={(rows) => set("attributes", rows)}
                  errors={errors}
                  newKey={newKey}
                  addLabel="Add attribute"
                  labelPlaceholder="e.g. Concentration"
                  valuePlaceholder="e.g. Eau de Parfum"
                />
              </CardBody>
            </Card>
          ) : null}

          {/* Specifications */}
          {ONLINE_CHECKOUT ? (
            <Card>
              <CardHeader title="Specifications" description="Extra details such as weight or allergens." />
              <CardBody>
                <LabelValueEditor
                  name="specifications"
                  rows={state.specifications}
                  onChange={(rows) => set("specifications", rows)}
                  errors={errors}
                  newKey={newKey}
                  addLabel="Add specification"
                  labelPlaceholder="e.g. Volume"
                  valuePlaceholder="e.g. 100 ml"
                />
              </CardBody>
            </Card>
          ) : null}
        </div>

        {/* Sidebar column */}
        <div className="space-y-6">
          <Card>
            <CardHeader title="Where it shows" />
            <CardBody className="space-y-4">
              <Field id="categoryId" label="Menu section" required error={err("categoryId")}>
                <Select
                  id="categoryId"
                  value={state.categoryId}
                  invalid={!!err("categoryId")}
                  aria-describedby={describedBy("categoryId", err("categoryId"))}
                  onChange={(e) => set("categoryId", e.target.value)}
                >
                  <option value="">Select a section…</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                      {c.isActive ? "" : " (inactive)"}
                    </option>
                  ))}
                </Select>
              </Field>
              {categories.length === 0 ? (
                <p className="text-xs text-neutral-600">
                  No categories yet.{" "}
                  <Link href="/admin/categories/new" className="font-medium underline">
                    Create one first
                  </Link>
                  .
                </p>
              ) : null}
              {selectedCategory && !selectedCategory.isActive ? (
                <p className="text-xs text-amber-800">This section is hidden, so the dish will not appear on the site until the section is active.</p>
              ) : null}
              <Checkbox
                id="isActive"
                label="Published"
                description="Shown on the menu."
                checked={state.isActive}
                onChange={(e) => set("isActive", e.target.checked)}
              />
              <Checkbox
                id="isFeatured"
                label="Featured"
                description="Turns in the big scroll on the homepage. Up to 12 show."
                checked={state.isFeatured}
                onChange={(e) => set("isFeatured", e.target.checked)}
              />
              {product?.isArchived ? (
                <p className="rounded-md bg-neutral-100 px-3 py-2 text-xs text-neutral-700">
                  This product is archived. Restore it from the products list to make it available again.
                </p>
              ) : null}
            </CardBody>
          </Card>

          {ONLINE_CHECKOUT ? (
            <Card>
              <CardHeader title="Search engine listing" description="Leave blank to use the product name and short description." />
              <CardBody className="space-y-4">
                <Field id="seoTitle" label="SEO title" error={err("seo.title") ?? err("seo")} aside={<Counter value={state.seoTitle} max={SEO_TITLE_MAX} />}>
                  <Input
                    id="seoTitle"
                    value={state.seoTitle}
                    invalid={!!err("seo.title")}
                    aria-describedby={describedBy("seoTitle", err("seo.title"))}
                    onChange={(e) => set("seoTitle", e.target.value)}
                  />
                </Field>
                <Field
                  id="seoDescription"
                  label="SEO description"
                  error={err("seo.description")}
                  aside={<Counter value={state.seoDescription} max={SEO_DESC_MAX} />}
                >
                  <Textarea
                    id="seoDescription"
                    rows={3}
                    value={state.seoDescription}
                    invalid={!!err("seo.description")}
                    aria-describedby={describedBy("seoDescription", err("seo.description"))}
                    onChange={(e) => set("seoDescription", e.target.value)}
                  />
                </Field>
              </CardBody>
            </Card>
          ) : null}
        </div>
      </div>

      <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center justify-end gap-2 [&>*]:flex-1 sm:[&>*]:flex-none border-t border-neutral-200 bg-white/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xl sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <Link href="/admin/products" className={buttonClass("outline")}>
          Cancel
        </Link>
        <Button type="submit" loading={saving}>
          {saving ? "Saving…" : isEdit ? "Save changes" : "Add menu item"}
        </Button>
      </div>
    </form>
  );
}
