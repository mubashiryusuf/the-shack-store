import { Schema, deleteModel, model, models, type Model, type Types } from "mongoose";
import type { HomeSettings } from "@/content/home";
import { DEFAULT_SETTINGS, type OpeningDay } from "./settings.types";

export const SETTINGS_KEY = "default";

export interface SiteSettingsDoc {
  _id: Types.ObjectId;
  key: string;
  storeName: string;
  tagline: string;
  logoUrl: string;
  contactEmail: string;
  contactPhone: string;
  whatsappNumber: string;
  instagramUrl: string;
  facebookUrl: string;
  tiktokUrl: string;
  storeAddress: string;
  locationNote: string;
  mapPosition: string;
  openingHours: OpeningDay[];
  hoursConfirmed: boolean;
  currency: string;
  deliveryFee: number;
  freeDeliveryThreshold: number | null;
  taxEnabled: boolean;
  taxRateBps: number;
  taxLabel: string;
  announcementEnabled: boolean;
  announcementText: string;
  newsletterEnabled: boolean;
  heroImageUrl: string;
  brandStoryImageUrl: string;
  socialShowcase: { imageUrl: string; alt: string; link: string }[];
  gaMeasurementId: string;
  metaPixelId: string;
  home?: Partial<HomeSettings>;
  seoTitle: string;
  seoDescription: string;
  googleVerification: string;
  bankEnabled: boolean;
  bankName: string;
  bankAccountTitle: string;
  bankAccountNumber: string;
  bankIban: string;
  bankQrUrl: string;
  easypaisaEnabled: boolean;
  easypaisaTitle: string;
  easypaisaNumber: string;
  easypaisaQrUrl: string;
  jazzcashEnabled: boolean;
  jazzcashTitle: string;
  jazzcashNumber: string;
  jazzcashQrUrl: string;
  createdAt: Date;
  updatedAt: Date;
}

const d = DEFAULT_SETTINGS;
const str = (def: string, max = 500) => ({ type: String, default: def, maxlength: max });

const settingsSchema = new Schema<SiteSettingsDoc>(
  {
    key: { type: String, required: true, default: SETTINGS_KEY },
    storeName: str(d.storeName, 80),
    tagline: str(d.tagline, 140),
    logoUrl: str(d.logoUrl, 2048),
    contactEmail: str(d.contactEmail, 200),
    contactPhone: str(d.contactPhone, 30),
    whatsappNumber: str(d.whatsappNumber, 30),
    instagramUrl: str(d.instagramUrl, 2048),
    facebookUrl: str(d.facebookUrl, 2048),
    tiktokUrl: str(d.tiktokUrl, 2048),
    storeAddress: str(d.storeAddress, 500),
    locationNote: str(d.locationNote, 120),
    mapPosition: str(d.mapPosition, 60),
    openingHours: {
      type: [new Schema({ closed: Boolean, open: Number, close: Number }, { _id: false })],
      default: () => d.openingHours.map((day) => ({ ...day })),
    },
    hoursConfirmed: { type: Boolean, default: d.hoursConfirmed },
    currency: str(d.currency, 3),
    deliveryFee: { type: Number, default: d.deliveryFee, min: 0 },
    freeDeliveryThreshold: { type: Number, default: d.freeDeliveryThreshold, min: 0 },
    taxEnabled: { type: Boolean, default: d.taxEnabled },
    taxRateBps: { type: Number, default: d.taxRateBps, min: 0, max: 10_000 },
    taxLabel: str(d.taxLabel, 40),
    announcementEnabled: { type: Boolean, default: d.announcementEnabled },
    announcementText: str(d.announcementText, 200),
    newsletterEnabled: { type: Boolean, default: d.newsletterEnabled },
    heroImageUrl: str(d.heroImageUrl, 2048),
    brandStoryImageUrl: str(d.brandStoryImageUrl, 2048),
    socialShowcase: {
      type: [new Schema({ imageUrl: String, alt: String, link: String }, { _id: false })],
      default: [],
    },
    gaMeasurementId: str(d.gaMeasurementId, 20),
    metaPixelId: str(d.metaPixelId, 20),
    // Checked by settings.validation.ts.
    home: { type: Schema.Types.Mixed },
    seoTitle: str(d.seoTitle, 70),
    seoDescription: str(d.seoDescription, 170),
    googleVerification: str(d.googleVerification, 100),
    bankEnabled: { type: Boolean, default: d.bankEnabled },
    bankName: str(d.bankName, 80),
    bankAccountTitle: str(d.bankAccountTitle, 100),
    bankAccountNumber: str(d.bankAccountNumber, 40),
    bankIban: str(d.bankIban, 40),
    bankQrUrl: str(d.bankQrUrl, 2048),
    easypaisaEnabled: { type: Boolean, default: d.easypaisaEnabled },
    easypaisaTitle: str(d.easypaisaTitle, 100),
    easypaisaNumber: str(d.easypaisaNumber, 20),
    easypaisaQrUrl: str(d.easypaisaQrUrl, 2048),
    jazzcashEnabled: { type: Boolean, default: d.jazzcashEnabled },
    jazzcashTitle: str(d.jazzcashTitle, 100),
    jazzcashNumber: str(d.jazzcashNumber, 20),
    jazzcashQrUrl: str(d.jazzcashQrUrl, 2048),
  },
  { timestamps: true, collection: "siteSettings" },
);

settingsSchema.index({ key: 1 }, { unique: true });

// Same as order.model: after hot reload, recompile so new fields (e.g. the QR images) are saved.
if (process.env.NODE_ENV !== "production" && models.SiteSettings) deleteModel("SiteSettings");

export const SiteSettingsModel: Model<SiteSettingsDoc> =
  (models.SiteSettings as Model<SiteSettingsDoc>) || model<SiteSettingsDoc>("SiteSettings", settingsSchema);
