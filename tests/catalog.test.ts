import { describe, expect, it } from "vitest";
import { isAppError } from "@/lib/errors";
import {
  createCategory,
  deleteCategory,
  listAdminCategories,
  listPublicCategories,
  updateCategory,
} from "@/modules/categories/category.service";
import { placeOrder } from "@/modules/orders/order.service";
import {
  createProduct,
  deleteProduct,
  getProductById,
  getPublicProductBySlug,
  listAdminProducts,
  listPublicProducts,
  setProductStatus,
  updateProduct,
} from "@/modules/products/product.service";
import { checkoutInput, makeCategory, makeProduct } from "./helpers";

async function expectCode(promise: Promise<unknown>, code: string) {
  try {
    await promise;
  } catch (error) {
    expect(isAppError(error) ? error.code : error).toBe(code);
    return error;
  }
  throw new Error(`Expected ${code} but the call succeeded`);
}

describe("categories", () => {
  it("auto-generates unique slugs and rejects explicit duplicates", async () => {
    const a = await createCategory({ name: "Skin Care" });
    const b = await createCategory({ name: "Skin Care" });
    expect(a.slug).toBe("skin-care");
    expect(b.slug).toBe("skin-care-2");
    await expectCode(createCategory({ name: "Other", slug: "skin-care" }), "CONFLICT");
  });

  it("partial update does not reset other fields", async () => {
    const c = await createCategory({ name: "Family Deals", isActive: true, sortOrder: 3, attributeTemplate: ["Spice level"] });
    const updated = await updateCategory(c.id, { description: "Smashed thin on a hot griddle" });
    expect(updated.isActive).toBe(true);
    expect(updated.sortOrder).toBe(3);
    expect(updated.attributeTemplate).toEqual(["Spice level"]);
    expect(updated.slug).toBe("family-deals");
  });

  it("lists only active categories publicly, with public product counts", async () => {
    const active = await makeCategory();
    await makeCategory({ isActive: false });
    await makeProduct(active.id);
    await makeProduct(active.id, { isActive: false });
    const list = await listPublicCategories();
    expect(list.map((c) => c.id)).toEqual([active.id]);
    expect(list[0].productCount).toBe(1);
    const admin = await listAdminCategories();
    expect(admin).toHaveLength(2);
    expect(admin.find((c) => c.id === active.id)?.productCount).toBe(2);
  });

  it("blocks deleting a category that products reference", async () => {
    const category = await makeCategory();
    const product = await makeProduct(category.id);
    await expectCode(deleteCategory(category.id), "CONFLICT");
    await deleteProduct(product.id); // never ordered → hard delete
    await deleteCategory(category.id);
    expect(await listAdminCategories()).toHaveLength(0);
  });
});

describe("products", () => {
  it("auto-slugs, keeps effectivePrice in sync and maps duplicate SKUs to CONFLICT", async () => {
    const category = await makeCategory();
    const p = await createProduct({ name: "Velvet Oud", sku: "vo-1", categoryId: category.id, price: 8000, salePrice: 6500 });
    expect(p.slug).toBe("velvet-oud");
    const p2 = await createProduct({ name: "Velvet Oud", sku: "vo-2", categoryId: category.id, price: 8000 });
    expect(p2.slug).toBe("velvet-oud-2");
    await expectCode(createProduct({ name: "Xy", sku: "VO-1", categoryId: category.id, price: 100 }), "CONFLICT");
    await expectCode(createProduct({ name: "Xy", slug: "velvet-oud", sku: "VO-3", categoryId: category.id, price: 100 }), "CONFLICT");

    const sorted = await listPublicProducts({ sort: "price_asc" });
    expect(sorted.items.map((i) => i.id)).toEqual([]); // inactive by default
    await setProductStatus(p.id, { isActive: true });
    await setProductStatus(p2.id, { isActive: true });
    const asc = await listPublicProducts({ sort: "price_asc" });
    expect(asc.items.map((i) => i.id)).toEqual([p.id, p2.id]); // 6500 effective < 8000
    const filtered = await listPublicProducts({ maxPrice: 7000 });
    expect(filtered.items.map((i) => i.id)).toEqual([p.id]);

    const updated = await updateProduct(p.id, { salePrice: null });
    expect(updated.salePrice).toBeNull();
    const ranged = await listPublicProducts({ maxPrice: 7000 });
    expect(ranged.total).toBe(0);
  });

  it("rejects an unknown category and a sale price above the stored price", async () => {
    const category = await makeCategory();
    await expectCode(createProduct({ name: "Xy", sku: "X-1", categoryId: "c".repeat(24), price: 100 }), "VALIDATION_ERROR");
    const p = await makeProduct(category.id, { price: 1000 });
    await expectCode(updateProduct(p.id, { salePrice: 1500 }), "VALIDATION_ERROR");
  });

  it("derives price and stock from active variants", async () => {
    const category = await makeCategory();
    const p = await makeProduct(category.id, {
      price: 1,
      stock: 999,
      variants: [
        { name: "50 ml", sku: "VAR-50", price: 6000, salePrice: 5500, stock: 3 },
        { name: "100 ml", sku: "VAR-100", price: 9000, stock: 4 },
        { name: "10 ml", sku: "VAR-10", price: 1000, stock: 50, isActive: false },
      ],
    });
    expect(p.price).toBe(6000);
    expect(p.salePrice).toBe(5500);
    expect(p.stock).toBe(7);
    const publicView = await getPublicProductBySlug(p.slug);
    expect(publicView?.variants.map((v) => v.sku)).toEqual(["VAR-50", "VAR-100"]);
    const adminView = await getProductById(p.id);
    expect(adminView.variants).toHaveLength(3);

    // A different product can't reuse a variant SKU.
    await expectCode(makeProduct(category.id, { variants: [{ name: "x", sku: "VAR-50", price: 10, stock: 1 }] }), "CONFLICT");
  });

  it("hides products in inactive categories and archived products from the storefront", async () => {
    const hidden = await makeCategory({ isActive: false });
    const visible = await makeCategory();
    const a = await makeProduct(hidden.id);
    const b = await makeProduct(visible.id);
    expect(await getPublicProductBySlug(a.slug)).toBeNull();
    expect(await getPublicProductBySlug(b.slug)).not.toBeNull();
    await setProductStatus(b.id, { isArchived: true });
    expect(await getPublicProductBySlug(b.slug)).toBeNull();
    const archived = await getProductById(b.id);
    expect(archived.isActive).toBe(false);
  });

  it("hard-deletes a never-ordered product but archives an ordered one", async () => {
    const category = await makeCategory();
    const unordered = await makeProduct(category.id);
    const ordered = await makeProduct(category.id);
    await placeOrder(await checkoutInput([{ productId: ordered.id, quantity: 1 }]));

    expect(await deleteProduct(unordered.id)).toEqual({ deleted: true, archived: false });
    await expectCode(getProductById(unordered.id), "NOT_FOUND");

    expect(await deleteProduct(ordered.id)).toEqual({ deleted: false, archived: true });
    const archived = await getProductById(ordered.id);
    expect(archived.isArchived).toBe(true);
    expect(archived.isActive).toBe(false);
    const adminDefault = await listAdminProducts({});
    expect(adminDefault.items.map((i) => i.id)).not.toContain(ordered.id);
    const adminArchived = await listAdminProducts({ status: "archived" });
    expect(adminArchived.items.map((i) => i.id)).toEqual([ordered.id]);
  });
});
