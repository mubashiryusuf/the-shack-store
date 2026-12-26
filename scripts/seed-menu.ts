/**
 * Loads the menu (src/content/menu.ts) into MongoDB. Safe to re-run:
 * dishes that already exist are skipped, so prices edited in the admin stay.
 *
 * Run: npm run seed:menu   (after `npm run seed`)
 */
import { existsSync } from "node:fs";
import path from "node:path";

for (const file of [".env.local", ".env"]) {
  const full = path.resolve(process.cwd(), file);
  if (existsSync(full)) process.loadEnvFile(full);
}

/** The shop engine counts stock. Dishes are cooked to order, so give them plenty. */
const COOKED_TO_ORDER = 9999;

async function main() {
  const { connectToDatabase, disconnectFromDatabase } = await import("../src/lib/mongodb");
  const { ProductModel } = await import("../src/modules/products/product.model");
  const { createProduct } = await import("../src/modules/products/product.service");
  const { findCategoryBySlug } = await import("../src/modules/categories/category.repository");
  const { MENU } = await import("../src/content/menu");

  await connectToDatabase();
  try {
    let created = 0;
    let skipped = 0;
    for (const section of MENU) {
      const category = await findCategoryBySlug(section.slug);
      if (!category) throw new Error(`Menu section "${section.name}" is missing. Run "npm run seed" first.`);
      // Newest first is the default sort, so insert in reverse to keep the written order.
      for (const d of [...section.dishes].reverse()) {
        if (await ProductModel.exists({ sku: d.sku })) {
          skipped++;
          continue;
        }
        await createProduct({
          name: d.name,
          slug: d.slug,
          sku: d.sku,
          categoryId: String(category._id),
          shortDescription: d.description,
          description: d.description,
          price: d.price,
          optionGroups: d.choices ? [{ name: d.choices.name, values: d.choices.values.map((v) => ({ label: v.label })) }] : [],
          variants: d.choices?.values.map((v) => ({ options: [{ group: d.choices!.name, value: v.label }], price: v.price, stock: COOKED_TO_ORDER })) ?? [],
          stock: COOKED_TO_ORDER,
          isActive: true,
          isFeatured: d.featured ?? false,
        });
        created++;
      }
    }
    console.log(`Menu: ${created} dishes added, ${skipped} already there.`);
  } finally {
    await disconnectFromDatabase();
  }
}

main().catch((error: unknown) => {
  console.error("Menu seed failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
