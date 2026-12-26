import { describe, expect, it } from "vitest";
import { isAppError } from "@/lib/errors";
import { createProduct, getPublicProductBySlug, updateProduct } from "@/modules/products/product.service";
import { findVariant, initialSelection, isValueAvailable, normalizeOptions, optionsSummary, selectValue } from "@/lib/product-options";
import type { ProductVariant } from "@/modules/products/product.types";
import { makeCategory } from "./helpers";

async function codeOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    if (isAppError(error)) return error.code;
    throw error;
  }
  return "OK";
}

const GROUPS = [
  { name: "Size", values: [{ label: "Medium" }, { label: "Large" }] },
  { name: "Package", values: [{ label: "Without fries" }, { label: "With fries", description: "Perfume, chocolates, teddy" }] },
];
const combo = (size: string, pkg: string, price: number, extra: Record<string, unknown> = {}) => ({
  options: [
    { group: "Size", value: size },
    { group: "Package", value: pkg },
  ],
  price,
  stock: 10,
  ...extra,
});

describe("option groups (Size × Package)", () => {
  it("saves every combination with its own price and generates names", async () => {
    const category = await makeCategory();
    const p = await createProduct({
      name: "Dunk Burger",
      categoryId: category.id,
      price: 8000,
      isActive: true,
      optionGroups: GROUPS,
      variants: [
        combo("Medium", "Without fries", 8000),
        combo("Medium", "With fries", 15000, { salePrice: 13500 }),
        combo("Large", "Without fries", 10000),
        combo("Large", "With fries", 20000, { costPrice: 14000 }),
      ],
    });
    expect(p.optionGroups.map((g) => g.name)).toEqual(["Size", "Package"]);
    expect(p.optionGroups[1].values[1].description).toBe("Perfume, chocolates, teddy");
    expect(p.variants.map((v) => v.name)).toEqual(["Medium · Without fries", "Medium · With fries", "Large · Without fries", "Large · With fries"]);
    expect(p.price).toBe(8000); // cheapest combination is the "from" price

    const pub = await getPublicProductBySlug(p.slug);
    expect(pub?.variants.find((v) => v.name === "Medium · With fries")?.salePrice).toBe(13500);
    expect(pub?.variants.every((v) => v.costPrice === null)).toBe(true);
  });

  it("rejects missing values, unknown values and duplicate combinations", async () => {
    const category = await makeCategory();
    const base = { name: "Basket", categoryId: category.id, price: 5000, optionGroups: GROUPS };
    expect(await codeOf(createProduct({ ...base, variants: [{ options: [{ group: "Size", value: "Medium" }], price: 5000, stock: 1 }] }))).toBe(
      "VALIDATION_ERROR",
    );
    expect(await codeOf(createProduct({ ...base, variants: [combo("Giant", "With fries", 5000)] }))).toBe("VALIDATION_ERROR");
    expect(await codeOf(createProduct({ ...base, variants: [combo("Medium", "With fries", 5000), combo("Medium", "With fries", 6000)] }))).toBe(
      "VALIDATION_ERROR",
    );
    expect(
      await codeOf(createProduct({ ...base, optionGroups: [{ name: "Size", values: [{ label: "A" }, { label: "a" }] }], variants: [] })),
    ).toBe("VALIDATION_ERROR");
  });

  it("keeps IDs when an option group is added later", async () => {
    const category = await makeCategory();
    const p = await createProduct({
      name: "Plate",
      categoryId: category.id,
      price: 5500,
      optionGroups: [GROUPS[0]],
      variants: [
        { options: [{ group: "Size", value: "Medium" }], price: 5500, stock: 3 },
        { options: [{ group: "Size", value: "Large" }], price: 6500, stock: 3 },
      ],
    });
    const [small, large] = p.variants;
    const updated = await updateProduct(p.id, {
      optionGroups: GROUPS,
      variants: [
        combo("Medium", "Without fries", 5500, { sku: small.sku }),
        combo("Medium", "With fries", 9000),
        combo("Large", "Without fries", 6500, { sku: large.sku }),
        combo("Large", "With fries", 11000),
      ],
    });
    expect(updated.variants[0].sku).toBe(small.sku);
    expect(updated.variants[2].sku).toBe(large.sku);
    expect(updated.variants[1].sku).toMatch(/^V-/);
  });
});

describe("storefront option selection", () => {
  const v = (size: string, pkg: string, extra: Partial<ProductVariant> = {}): ProductVariant => ({
    name: `${size} · ${pkg}`,
    sku: `${size}-${pkg}`,
    options: [
      { group: "Size", value: size },
      { group: "Package", value: pkg },
    ],
    price: 1000,
    salePrice: null,
    costPrice: null,
    stock: 5,
    isActive: true,
    ...extra,
  });
  const variants = [v("S", "Empty", { stock: 0 }), v("S", "Fries"), v("L", "Empty"), v("L", "Fries", { isActive: false })];

  it("starts on the first combination in stock and keeps choices when possible", () => {
    const start = initialSelection(variants);
    expect(start).toEqual({ Size: "S", Package: "Fries" });
    expect(selectValue(variants, start, "Size", "L")).toEqual({ Size: "L", Package: "Fries" }); // exists (inactive) → kept
    expect(isValueAvailable(variants, start, "Size", "L")).toBe(false);
    expect(findVariant(variants, { Size: "L", Package: "Empty" })?.sku).toBe("L-Empty");
  });

  it("turns older flat variants into one group and summarises groups for cards", () => {
    const flat = [{ ...v("S", "x"), options: [] }];
    const n = normalizeOptions([], flat, "Size");
    expect(n.groups[0].name).toBe("Size");
    expect(n.variants[0].options).toEqual([{ group: "Size", value: "S · x" }]);
    expect(optionsSummary([{ name: "Size", values: [{ label: "a", description: "" }, { label: "b", description: "" }] }, { name: "Package", values: [{ label: "x", description: "" }, { label: "y", description: "" }] }])).toBe(
      "2 sizes · 2 packages",
    );
  });
});

describe("admin form clean-up before saving", () => {
  it("ignores blank option groups, blank values and unpriced unticked combinations", async () => {
    const { cleanOptions, optionsPayload } = await import("@/components/admin/product-options-editor");
    const groups = [
      { key: "g1", name: "Size", values: [{ key: "s", label: "Small", description: "" }, { key: "blank", label: "", description: "" }] },
      { key: "g2", name: "", values: [{ key: "e", label: "", description: "" }] }, // accidental empty group
    ];
    const row = (key: string, comboKeys: string[], price: string, isActive = true) => ({
      key, sku: "", comboKeys, price, salePrice: "", costPrice: "", stock: "1", isActive,
    });
    const rows = [row("r1", ["s", "e"], "500"), row("r2", ["blank", "e"], ""), row("r3", ["s", "e"], "", false)];
    const cleaned = cleanOptions(groups, rows);
    expect(cleaned.groups.map((g) => g.name)).toEqual(["Size"]);
    expect(cleaned.groups[0].values.map((v) => v.label)).toEqual(["Small"]);
    expect(cleaned.rows.map((r) => r.key)).toEqual(["r1"]);
    const payload = optionsPayload(cleaned.groups, cleaned.rows);
    expect(payload.variants[0].options).toEqual([{ group: "Size", value: "Small" }]);
  });
});

describe("empty price table guard", () => {
  it("refuses option groups saved without any combinations", async () => {
    const category = await makeCategory();
    const p = await createProduct({ name: "Guarded Box", categoryId: category.id, price: 900, optionGroups: GROUPS, variants: [combo("Medium", "Without fries", 900)] });
    expect(await codeOf(updateProduct(p.id, { variants: [] }))).toBe("VALIDATION_ERROR");
    expect(await codeOf(createProduct({ name: "Empty Box", categoryId: category.id, price: 900, optionGroups: GROUPS, variants: [] }))).toBe("VALIDATION_ERROR");
  });

  it("shows the single price on the storefront if groups have no combinations", () => {
    expect(normalizeOptions(GROUPS.map((g) => ({ name: g.name, values: g.values.map((v) => ({ label: v.label, description: "" })) })), [])).toEqual({ groups: [], variants: [] });
  });
});
