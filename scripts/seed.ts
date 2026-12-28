/**
 * Idempotent bootstrap for a The Shack database:
 *   - syncs indexes for every collection
 *   - creates the default settings document if missing
 *   - creates the initial owner admin from ADMIN_EMAIL / ADMIN_PASSWORD (only if no admin exists)
 *   - creates the menu sections as categories (only those that don't exist yet)
 * It never creates products or prices; run `npm run seed:menu` for those.
 *
 * Run: npm run seed   (or: npx tsx scripts/seed.ts)
 */
import { existsSync } from "node:fs";
import path from "node:path";

for (const file of [".env.local", ".env"]) {
  const full = path.resolve(process.cwd(), file);
  // loadEnvFile does not override variables that are already set, so .env.local wins.
  if (existsSync(full)) process.loadEnvFile(full);
}

async function main() {
  // Imported after the env files are loaded.
  const { connectToDatabase, disconnectFromDatabase } = await import("../src/lib/mongodb");
  const { AdminUserModel } = await import("../src/modules/admin/admin.model");
  const { CategoryModel } = await import("../src/modules/categories/category.model");
  const { NewsletterSubscriberModel } = await import("../src/modules/newsletter/newsletter.model");
  const { OrderModel } = await import("../src/modules/orders/order.model");
  const { ProductModel } = await import("../src/modules/products/product.model");
  const { SiteSettingsModel } = await import("../src/modules/settings/settings.model");
  const { MediaModel } = await import("../src/modules/media/media.model");
  const { PickupModel, PickupSlotModel } = await import("../src/modules/pickups/pickup.model");
  const { PromoModel } = await import("../src/modules/promos/promo.model");
  const { ExpenseModel } = await import("../src/modules/cash/cash.model");
  const { StockItemModel, StockMoveModel } = await import("../src/modules/stock/stock.model");
  const { ensureSettingsDocument } = await import("../src/modules/settings/settings.repository");
  const { ensureInitialAdmin } = await import("../src/modules/admin/admin.service");
  const { findCategoryBySlug, insertCategory } = await import("../src/modules/categories/category.repository");
  const { MENU } = await import("../src/content/menu");

  await connectToDatabase();
  console.log("Connected to MongoDB.");

  try {
    // 1. Indexes
    for (const model of [AdminUserModel, CategoryModel, NewsletterSubscriberModel, OrderModel, ProductModel, SiteSettingsModel, MediaModel, PickupModel, PickupSlotModel, PromoModel, StockItemModel, StockMoveModel, ExpenseModel]) {
      await model.syncIndexes();
    }
    console.log("Indexes synced.");

    // 2. Settings
    const settingsCreated = await ensureSettingsDocument();
    console.log(settingsCreated ? "Default settings created." : "Settings already exist.");

    // 3. Initial admin
    const adminCount = await AdminUserModel.countDocuments();
    if (adminCount > 0) {
      console.log("Admin account already exists; skipping admin creation.");
    } else {
      const email = process.env.ADMIN_EMAIL?.trim();
      const password = process.env.ADMIN_PASSWORD ?? "";
      if (!email || !password) {
        console.warn("No admin exists and ADMIN_EMAIL / ADMIN_PASSWORD are not set; skipping admin creation.");
      } else if (password.length < 12) {
        throw new Error("ADMIN_PASSWORD must be at least 12 characters long.");
      } else {
        const { created } = await ensureInitialAdmin({ email, password, name: "Owner" });
        // Never print the password.
        console.log(created ? `Initial admin created for ${email.toLowerCase()}.` : "Admin already exists.");
      }
    }

    // 4. Menu sections
    for (const [i, c] of MENU.entries()) {
      if (await findCategoryBySlug(c.slug)) {
        console.log(`Category "${c.name}" already exists.`);
        continue;
      }
      await insertCategory({
        name: c.name,
        slug: c.slug,
        description: c.description,
        image: "",
        isActive: true,
        sortOrder: (i + 1) * 10,
        attributeTemplate: [],
        seo: { title: "", description: "" },
      });
      console.log(`Category "${c.name}" created.`);
    }

    console.log("Seed complete.");
  } finally {
    await disconnectFromDatabase();
  }
}

main().catch((error: unknown) => {
  console.error("Seed failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
