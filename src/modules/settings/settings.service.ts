import { parseOrThrow, pickProvided } from "@/lib/validations";
import type { SiteSettingsDoc } from "./settings.model";
import { findSettings, upsertSettings, type SettingsFields } from "./settings.repository";
import { DEFAULT_SETTINGS, type SiteSettingsDTO } from "./settings.types";
import { settingsUpdateSchema } from "./settings.validation";

/** Merge a stored document over the defaults so newly added settings always have a value. */
export function toSettingsDTO(doc: SiteSettingsDoc | null): SiteSettingsDTO {
  if (!doc) return { ...DEFAULT_SETTINGS, socialShowcase: [], updatedAt: null };
  const d = DEFAULT_SETTINGS;
  return {
    storeName: doc.storeName ?? d.storeName,
    tagline: doc.tagline ?? d.tagline,
    logoUrl: doc.logoUrl ?? d.logoUrl,
    contactEmail: doc.contactEmail ?? d.contactEmail,
    contactPhone: doc.contactPhone ?? d.contactPhone,
    whatsappNumber: doc.whatsappNumber ?? d.whatsappNumber,
    instagramUrl: doc.instagramUrl ?? d.instagramUrl,
    facebookUrl: doc.facebookUrl ?? d.facebookUrl,
    tiktokUrl: doc.tiktokUrl ?? d.tiktokUrl,
    storeAddress: doc.storeAddress ?? d.storeAddress,
    locationNote: doc.locationNote ?? d.locationNote,
    mapPosition: doc.mapPosition ?? d.mapPosition,
    openingHours: doc.openingHours?.length === 7 ? doc.openingHours.map(({ closed, open, close }) => ({ closed, open, close })) : d.openingHours,
    hoursConfirmed: doc.hoursConfirmed ?? d.hoursConfirmed,
    currency: doc.currency ?? d.currency,
    deliveryFee: doc.deliveryFee ?? d.deliveryFee,
    freeDeliveryThreshold: doc.freeDeliveryThreshold === undefined ? d.freeDeliveryThreshold : doc.freeDeliveryThreshold,
    taxEnabled: doc.taxEnabled ?? d.taxEnabled,
    taxRateBps: doc.taxRateBps ?? d.taxRateBps,
    taxLabel: doc.taxLabel ?? d.taxLabel,
    announcementEnabled: doc.announcementEnabled ?? d.announcementEnabled,
    announcementText: doc.announcementText ?? d.announcementText,
    newsletterEnabled: doc.newsletterEnabled ?? d.newsletterEnabled,
    heroImageUrl: doc.heroImageUrl ?? d.heroImageUrl,
    brandStoryImageUrl: doc.brandStoryImageUrl ?? d.brandStoryImageUrl,
    socialShowcase: (doc.socialShowcase ?? []).map((s) => ({
      imageUrl: s.imageUrl ?? "",
      alt: s.alt ?? "",
      link: s.link ?? "",
    })),
    gaMeasurementId: doc.gaMeasurementId ?? d.gaMeasurementId,
    metaPixelId: doc.metaPixelId ?? d.metaPixelId,
    home: { ...d.home, ...doc.home },
    seoTitle: doc.seoTitle ?? d.seoTitle,
    seoDescription: doc.seoDescription ?? d.seoDescription,
    googleVerification: doc.googleVerification ?? d.googleVerification,
    bankEnabled: doc.bankEnabled ?? d.bankEnabled,
    bankName: doc.bankName ?? d.bankName,
    bankAccountTitle: doc.bankAccountTitle ?? d.bankAccountTitle,
    bankAccountNumber: doc.bankAccountNumber ?? d.bankAccountNumber,
    bankIban: doc.bankIban ?? d.bankIban,
    bankQrUrl: doc.bankQrUrl ?? d.bankQrUrl,
    easypaisaEnabled: doc.easypaisaEnabled ?? d.easypaisaEnabled,
    easypaisaTitle: doc.easypaisaTitle ?? d.easypaisaTitle,
    easypaisaNumber: doc.easypaisaNumber ?? d.easypaisaNumber,
    easypaisaQrUrl: doc.easypaisaQrUrl ?? d.easypaisaQrUrl,
    jazzcashEnabled: doc.jazzcashEnabled ?? d.jazzcashEnabled,
    jazzcashTitle: doc.jazzcashTitle ?? d.jazzcashTitle,
    jazzcashNumber: doc.jazzcashNumber ?? d.jazzcashNumber,
    jazzcashQrUrl: doc.jazzcashQrUrl ?? d.jazzcashQrUrl,
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : null,
  };
}

/** Current store settings. Returns defaults when no settings document exists yet. */
export async function getSettings(): Promise<SiteSettingsDTO> {
  return toSettingsDTO(await findSettings());
}

/** Partial update (upsert on the singleton document). Only provided keys are changed. */
export async function updateSettings(input: unknown): Promise<SiteSettingsDTO> {
  const parsed = parseOrThrow(settingsUpdateSchema, input);
  const provided = pickProvided(parsed, input);
  const fields: SettingsFields = {};
  for (const [key, value] of Object.entries(provided)) {
    // optionalUrlSchema allows undefined; store "" instead so the field is cleared.
    (fields as Record<string, unknown>)[key] = value === undefined ? "" : value;
  }
  return toSettingsDTO(await upsertSettings(fields));
}
