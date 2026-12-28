import type { SiteSettingsDTO } from "@/modules/settings/settings.types";
import { DEFAULT_SETTINGS } from "@/modules/settings/settings.types";
import { BUSINESS, hoursInWords, type WeekHours } from "./business";

/**
 * Phone, address, map and opening hours as set in Admin → Settings. Server code gets it from
 * `loadStoreInfo()`, client components from `useStoreInfo()`. Plain data, so it can be passed to the browser.
 */
export interface StoreInfo {
  /** As people read it: "+92 311 6666926". */
  phone: string;
  telHref: string;
  /** Digits for wa.me links. */
  whatsapp: string;
  email: string;
  /** With the city. */
  address: string;
  /** How to spot the place; may be empty. */
  locationNote: string;
  geo: { lat: number; lng: number };
  mapEmbed: string;
  directions: string;
  hours: WeekHours;
  hoursText: { days: string; hours: string }[];
  /** False = the site asks people to call ahead, and search engines aren't told the hours. */
  hoursConfirmed: boolean;
}

/** Digits with the country code: "0311 6666926" and "0092 311…" → "923116666926". */
export function internationalDigits(phone: string): string {
  const digits = phone.replace(/\D/g, "").replace(/^00/, "");
  return digits.startsWith("0") ? `92${digits.slice(1)}` : /^3\d{9}$/.test(digits) ? `92${digits}` : digits;
}

/** The point in "31.4582, 74.1893" or in a full Google Maps link. Null when there is none, or it isn't in Pakistan (often the two numbers swapped). */
export function parseMapPosition(value: string): { lat: number; lng: number } | null {
  const n = "(-?\\d{1,3}\\.\\d+)";
  const found = [`^\\s*${n}\\s*,\\s*${n}\\s*$`, `!3d${n}!4d${n}`, `[?&](?:q|query|destination|ll)=${n}(?:,|%2C)\\s*${n}`, `@${n},${n}`].map((p) => new RegExp(p).exec(value)).find(Boolean);
  if (!found) return null;
  const [lat, lng] = [Number(found[1]), Number(found[2])];
  return lat > 23 && lat < 38 && lng > 60 && lng < 78 ? { lat, lng } : null;
}

type StoreInfoSettings = Pick<SiteSettingsDTO, "contactPhone" | "whatsappNumber" | "contactEmail" | "storeAddress" | "locationNote" | "mapPosition" | "openingHours" | "hoursConfirmed">;

export function storeInfo(s: StoreInfoSettings): StoreInfo {
  const phone = s.contactPhone.trim() || BUSINESS.phone;
  const geo = parseMapPosition(s.mapPosition) ?? BUSINESS.geo;
  const hours: WeekHours = Object.fromEntries(s.openingHours.map((d, i) => [i, d.closed ? null : { open: d.open, close: d.close }]));
  return {
    phone,
    telHref: `tel:+${internationalDigits(phone)}`,
    whatsapp: internationalDigits(s.whatsappNumber.trim() || phone),
    email: s.contactEmail,
    address: s.storeAddress.trim() || `${BUSINESS.address}, ${BUSINESS.city}`,
    locationNote: s.locationNote.trim().replace(/\.$/, ""),
    geo: { lat: geo.lat, lng: geo.lng },
    mapEmbed: `https://www.google.com/maps?q=${geo.lat},${geo.lng}&z=16&output=embed`,
    directions: `https://www.google.com/maps/dir/?api=1&destination=${geo.lat},${geo.lng}`,
    hours,
    hoursText: hoursInWords(hours),
    hoursConfirmed: s.hoursConfirmed,
  };
}

/** Used until the settings are read, and on error pages that can't read them. */
export const DEFAULT_STORE_INFO = storeInfo(DEFAULT_SETTINGS);
