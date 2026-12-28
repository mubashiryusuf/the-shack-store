import { BUSINESS, OPENING_HOURS } from "@/content/business";
import { EMPTY_HOME, type HomeSettings } from "@/content/home";

/** Opening hours of one day, in minutes after midnight. `close` goes past 24 * 60 when it is after midnight. */
export interface OpeningDay {
  /** The times are kept, so opening again brings them back. */
  closed: boolean;
  open: number;
  close: number;
}

export interface SocialShowcaseItem {
  imageUrl: string;
  alt: string;
  link: string;
}

/** Where customers send their advance payment. Shown publicly on the checkout page. */
export interface PaymentAccountSettings {
  bankEnabled: boolean;
  bankName: string;
  bankAccountTitle: string;
  bankAccountNumber: string;
  bankIban: string;
  /** Payment QR images (uploaded from the bank / wallet app). Optional; shown at checkout to scan and pay. */
  bankQrUrl: string;
  easypaisaEnabled: boolean;
  easypaisaTitle: string;
  easypaisaNumber: string;
  easypaisaQrUrl: string;
  jazzcashEnabled: boolean;
  jazzcashTitle: string;
  jazzcashNumber: string;
  jazzcashQrUrl: string;
}

/** Public + admin store settings (singleton document). Contains no secrets. */
export interface SiteSettingsDTO extends PaymentAccountSettings {
  storeName: string;
  tagline: string;
  logoUrl: string;
  contactEmail: string;
  contactPhone: string;
  whatsappNumber: string;
  instagramUrl: string;
  facebookUrl: string;
  tiktokUrl: string;
  /** With the city. */
  storeAddress: string;
  /** How to spot the place, e.g. the building it is in. */
  locationNote: string;
  /** "latitude, longitude" for the map and directions. */
  mapPosition: string;
  /** Seven days, Sunday first. */
  openingHours: OpeningDay[];
  /** The owner says the hours are right, so search engines may be told them. */
  hoursConfirmed: boolean;
  currency: string;
  /** Flat delivery charge in whole PKR, charged on every order (100% and 50% advance). */
  deliveryFee: number;
  /** Optional promotion: orders with subtotal >= this ship free on either plan. null = delivery is always charged. */
  freeDeliveryThreshold: number | null;
  taxEnabled: boolean;
  /** Tax rate in basis points (1700 = 17%). Only applied when taxEnabled. */
  taxRateBps: number;
  taxLabel: string;
  announcementEnabled: boolean;
  announcementText: string;
  newsletterEnabled: boolean;
  heroImageUrl: string;
  brandStoryImageUrl: string;
  socialShowcase: SocialShowcaseItem[];
  /** Google Analytics 4 measurement ID ("G-XXXXXXXXXX"). Empty = Google Analytics is not loaded. Public by nature. */
  gaMeasurementId: string;
  /** Meta (Facebook / Instagram) Pixel ID, digits only. Empty = the pixel is not loaded. Public by nature. */
  metaPixelId: string;
  /** Words, photos and deals on the homepage (Admin → Homepage). */
  home: HomeSettings;
  /** The homepage's Google title and description. Empty = the wording in the code. */
  seoTitle: string;
  seoDescription: string;
  /** Google Search Console's code, which proves the site is the owner's. Public by nature. */
  googleVerification: string;
  updatedAt: string | null;
}

/** Tracking IDs end up inside an inline script, so only these exact shapes are accepted. */
export const GA_ID = /^G-[A-Z0-9]{4,16}$/;
export const PIXEL_ID = /^\d{8,20}$/;

export const DEFAULT_PAYMENT_ACCOUNTS: PaymentAccountSettings = {
  bankEnabled: true,
  bankName: "",
  bankAccountTitle: "",
  bankAccountNumber: "",
  bankIban: "",
  bankQrUrl: "",
  easypaisaEnabled: true,
  easypaisaTitle: "",
  easypaisaNumber: "",
  easypaisaQrUrl: "",
  jazzcashEnabled: true,
  jazzcashTitle: "",
  jazzcashNumber: "",
  jazzcashQrUrl: "",
};

export const DEFAULT_SETTINGS: Omit<SiteSettingsDTO, "updatedAt"> = {
  storeName: "The Shack",
  tagline: "Come hungry, leave happy",
  logoUrl: "",
  contactEmail: "",
  contactPhone: BUSINESS.phone,
  whatsappNumber: BUSINESS.phone,
  instagramUrl: "",
  facebookUrl: "",
  tiktokUrl: "",
  storeAddress: `${BUSINESS.address}, ${BUSINESS.city}`,
  locationNote: BUSINESS.locationNote,
  mapPosition: `${BUSINESS.geo.lat}, ${BUSINESS.geo.lng}`,
  openingHours: Array.from({ length: 7 }, (_, day) => ({ closed: OPENING_HOURS[day] === null, open: OPENING_HOURS[day]?.open ?? 13 * 60, close: OPENING_HOURS[day]?.close ?? 25 * 60 })),
  hoursConfirmed: false,
  currency: "PKR",
  deliveryFee: 250,
  freeDeliveryThreshold: null,
  taxEnabled: false,
  taxRateBps: 0,
  taxLabel: "Tax",
  announcementEnabled: false,
  announcementText: "",
  newsletterEnabled: false,
  heroImageUrl: "",
  brandStoryImageUrl: "",
  socialShowcase: [],
  gaMeasurementId: "",
  metaPixelId: "",
  home: EMPTY_HOME,
  seoTitle: "",
  seoDescription: "",
  googleVerification: "",
  ...DEFAULT_PAYMENT_ACCOUNTS,
};

/** One payment account as the checkout page shows it. */
export interface PaymentAccount {
  method: "bank_transfer" | "easypaisa" | "jazzcash";
  label: string;
  title: string;
  /** Account / mobile-wallet number. */
  number: string;
  bankName: string;
  iban: string;
  /** QR image to scan and pay; empty when none was uploaded. */
  qrUrl: string;
}

/** Enabled accounts that have their details filled in, in display order. */
export function paymentAccounts(s: PaymentAccountSettings): PaymentAccount[] {
  const out: PaymentAccount[] = [];
  if (s.bankEnabled && s.bankAccountTitle && (s.bankIban || s.bankAccountNumber)) {
    out.push({
      method: "bank_transfer",
      label: "Bank transfer",
      title: s.bankAccountTitle,
      number: s.bankAccountNumber,
      bankName: s.bankName,
      iban: s.bankIban,
      qrUrl: s.bankQrUrl,
    });
  }
  if (s.easypaisaEnabled && s.easypaisaTitle && s.easypaisaNumber) {
    out.push({ method: "easypaisa", label: "EasyPaisa", title: s.easypaisaTitle, number: s.easypaisaNumber, bankName: "", iban: "", qrUrl: s.easypaisaQrUrl });
  }
  if (s.jazzcashEnabled && s.jazzcashTitle && s.jazzcashNumber) {
    out.push({ method: "jazzcash", label: "JazzCash", title: s.jazzcashTitle, number: s.jazzcashNumber, bankName: "", iban: "", qrUrl: s.jazzcashQrUrl });
  }
  return out;
}

/** Accounts customers can pay at checkout: switched on, filled in, and with a QR code to scan. */
export function checkoutAccounts(s: PaymentAccountSettings): PaymentAccount[] {
  return paymentAccounts(s).filter((a) => Boolean(a.qrUrl));
}

export type ChargeSettings = Pick<SiteSettingsDTO, "deliveryFee" | "freeDeliveryThreshold" | "taxEnabled" | "taxRateBps">;

/**
 * Pure pricing rules shared by cart pricing and order creation. Integer PKR only.
 * The delivery fee applies to both plans (unless an optional free-delivery minimum is set and reached),
 * so the order total is the same whichever plan the customer picks:
 *  - full (100% advance): pay the whole total (goods + tax + delivery) now.
 *  - partial (50% advance): pay half of the goods (+tax), rounded up, plus the full delivery fee now;
 *    the rest of the goods before dispatch.
 */
export function calculateCharges(subtotal: number, settings: ChargeSettings, plan: "full" | "partial" = "full") {
  void plan; // the plan only changes how much is paid now, never the total
  const freeDelivery = settings.freeDeliveryThreshold !== null && subtotal >= settings.freeDeliveryThreshold;
  const deliveryFee = subtotal === 0 || freeDelivery ? 0 : settings.deliveryFee;
  const tax = settings.taxEnabled && settings.taxRateBps > 0 ? Math.round((subtotal * settings.taxRateBps) / 10_000) : 0;
  const total = subtotal + deliveryFee + tax;
  const payNow = plan === "full" ? total : Math.ceil((subtotal + tax) / 2) + deliveryFee;
  return { deliveryFee, tax, total, payNow, balanceDue: total - payNow };
}
