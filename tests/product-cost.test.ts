import { describe, expect, it } from "vitest";
import { createProduct, getProductById, getPublicProductBySlug, listPublicProducts, updateProduct } from "@/modules/products/product.service";
import { makeCategory } from "./helpers";

describe("products without SKUs and with cost price", () => {
  it("generates internal IDs automatically for products and options", async () => {
    const category = await makeCategory();
    const p = await createProduct({
      name: "Beef Smash Burger",
      categoryId: category.id,
      price: 25000,
      salePrice: 20000,
      isActive: true,
      variants: [
        { name: "Medium", price: 25000, salePrice: 20000, costPrice: 12000, stock: 10 },
        { name: "Large", price: 28000, costPrice: 15000, stock: 5 },
      ],
    });
    expect(p.sku).toMatch(/^P-[0-9A-F]{8}$/);
    expect(p.variants.map((v) => v.sku)).toEqual([expect.stringMatching(/^V-[0-9A-F]{8}$/), expect.stringMatching(/^V-[0-9A-F]{8}$/)]);
    expect(new Set([p.sku, ...p.variants.map((v) => v.sku)]).size).toBe(3);
  });

  it("keeps existing option IDs on edit and only generates IDs for new options", async () => {
    const category = await makeCategory();
    const p = await createProduct({
      name: "Wall Plate",
      categoryId: category.id,
      price: 6500,
      isActive: true,
      variants: [{ name: "Small", price: 6500, stock: 3 }],
    });
    const firstId = p.variants[0].sku;
    const updated = await updateProduct(p.id, {
      variants: [
        { name: "Small", sku: firstId, price: 6500, stock: 3, costPrice: 3000 },
        { name: "Large", price: 9000, stock: 2, costPrice: 4500 },
      ],
    });
    expect(updated.variants[0].sku).toBe(firstId);
    expect(updated.variants[1].sku).toMatch(/^V-/);
    expect(updated.variants.map((v) => v.costPrice)).toEqual([3000, 4500]);
  });

  it("stores cost for the admin but never exposes it on the storefront", async () => {
    const category = await makeCategory();
    const p = await createProduct({ name: "Neon Sign", categoryId: category.id, price: 2500, costPrice: 1200, stock: 5, isActive: true });
    expect((await getProductById(p.id)).costPrice).toBe(1200);

    const pub = await getPublicProductBySlug(p.slug);
    expect(pub?.costPrice).toBeNull();
    const list = await listPublicProducts({});
    expect(list.items.find((x) => x.id === p.id)?.costPrice).toBeNull();

    const cleared = await updateProduct(p.id, { costPrice: "" });
    expect(cleared.costPrice).toBeNull();
  });
});
