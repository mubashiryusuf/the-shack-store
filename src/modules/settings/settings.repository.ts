import { connectToDatabase } from "@/lib/mongodb";
import { SETTINGS_KEY, SiteSettingsModel, type SiteSettingsDoc } from "./settings.model";

export type SettingsFields = Partial<Omit<SiteSettingsDoc, "_id" | "key" | "createdAt" | "updatedAt">>;

export async function findSettings(): Promise<SiteSettingsDoc | null> {
  await connectToDatabase();
  return SiteSettingsModel.findOne({ key: SETTINGS_KEY }).lean<SiteSettingsDoc>();
}

/** Upsert the singleton settings document and return it. */
export async function upsertSettings(fields: SettingsFields): Promise<SiteSettingsDoc> {
  await connectToDatabase();
  const doc = await SiteSettingsModel.findOneAndUpdate(
    { key: SETTINGS_KEY },
    { $set: fields, $setOnInsert: { key: SETTINGS_KEY } },
    { upsert: true, returnDocument: "after", runValidators: true, setDefaultsOnInsert: true },
  ).lean<SiteSettingsDoc>();
  if (!doc) throw new Error("Settings upsert returned no document");
  return doc;
}

/** Create the default settings document if it does not exist (used by the seed script). */
export async function ensureSettingsDocument(): Promise<boolean> {
  await connectToDatabase();
  const result = await SiteSettingsModel.updateOne(
    { key: SETTINGS_KEY },
    { $setOnInsert: { key: SETTINGS_KEY } },
    { upsert: true, setDefaultsOnInsert: true },
  );
  return result.upsertedCount > 0;
}
