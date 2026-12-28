import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { afterAll, afterEach, beforeAll } from "vitest";
import { connectToDatabase, disconnectFromDatabase } from "@/lib/mongodb";
import { resetRateLimits } from "@/lib/rate-limit";
import { CustomerAccountModel } from "@/modules/accounts/account.model";
import { AdminUserModel } from "@/modules/admin/admin.model";
import { CategoryModel } from "@/modules/categories/category.model";
import { NewsletterSubscriberModel } from "@/modules/newsletter/newsletter.model";
import { OrderModel } from "@/modules/orders/order.model";
import { ProductModel } from "@/modules/products/product.model";
import { SiteSettingsModel } from "@/modules/settings/settings.model";
import { PickupModel, PickupSlotModel } from "@/modules/pickups/pickup.model";
import { PromoModel } from "@/modules/promos/promo.model";
import { ExpenseModel } from "@/modules/cash/cash.model";
import { StockItemModel, StockMoveModel } from "@/modules/stock/stock.model";

let server: MongoMemoryServer;

process.env.AUTH_SECRET = "test-secret-test-secret-test-secret-0123456789";

beforeAll(async () => {
  server = await MongoMemoryServer.create();
  process.env.MONGODB_URI = server.getUri("the-shack-test");
  await connectToDatabase(process.env.MONGODB_URI);
  // Unique indexes are what make idempotency / SKU / slug guarantees hold.
  for (const model of [AdminUserModel, CustomerAccountModel, CategoryModel, NewsletterSubscriberModel, OrderModel, ProductModel, SiteSettingsModel, PickupModel, PickupSlotModel, PromoModel, StockItemModel, StockMoveModel, ExpenseModel]) {
    await model.syncIndexes();
  }
});

afterEach(async () => {
  resetRateLimits();
  const db = mongoose.connection.db;
  if (!db) return;
  for (const collection of await db.collections()) {
    await collection.deleteMany({});
  }
});

afterAll(async () => {
  await disconnectFromDatabase();
  await server?.stop();
});
