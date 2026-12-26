/**
 * The Shack: the single source of truth for contact details, opening hours and
 * WhatsApp messages. Safe for server and client code (no secrets).
 *
 * Address, phone, map position and rating come from the restaurant's Google
 * listing (checked 26 December 2026). Fields left as "" are still to be supplied by
 * the owner; the site hides them until they are filled in.
 */

export const BUSINESS = {
  name: "The Shack",
  tagline: "Come hungry, leave happy",
  description:
    "Zinger and smash burgers, pizza, shawarma, wings and family deals in Park View City, Lahore. Order on WhatsApp to collect, or call for free home delivery.",
  phone: "+92 311 6666926",
  /** Digits for wa.me links. TODO(owner): confirm this number is on WhatsApp; Google only lists it as the phone. */
  whatsappDigits: "923116666926",
  email: "", // TODO(owner)
  instagramUrl: "", // TODO(owner): or set it in Admin → Settings
  facebookUrl: "", // TODO(owner): facebook.com/TheShackFastFood is a DHA page, not this branch
  address: "3 Broadway Commercial, Park View City",
  city: "Lahore",
  country: "Pakistan",
  locationNote: "In the Envision Homes building",
  geo: { lat: 31.4582542, lng: 74.1893012 },
  mapsUrl: "https://www.google.com/maps?cid=5320303976806848223",
  timezone: "Asia/Karachi",
} as const;

/** Google reviews, shown on the homepage. Update when the listing changes. */
export const GOOGLE_RATING = { score: "5.0", count: 20, checked: "December 2026" } as const;

/** From the flyers. Online orders are for pickup; delivery is arranged by phone. */
export const FREE_DELIVERY = "Free home delivery when you call";

/**
 * The original shop engine's cart and checkout (delivery, advance payments, accounts).
 * Off: takeaway orders use src/modules/pickups instead. To bring it back, set this to
 * true and remove the redirects in next.config.mjs.
 */
export const ONLINE_CHECKOUT: boolean = false;

/**
 * Placing orders on the website itself. Off for now: the order page writes the order out and
 * the customer sends it on WhatsApp, and POST /api/v1/pickups refuses orders. Staff add orders
 * in Admin → Orders → New order. Set to true to bring website orders and My order back.
 */
export const WEBSITE_ORDERS: boolean = false;

export const TEL_HREF = `tel:+${BUSINESS.whatsappDigits}`;

/** wa.me click-to-chat link with an optional pre-filled message. */
export function whatsappLink(message?: string): string {
  const base = `https://wa.me/${BUSINESS.whatsappDigits}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export const GENERAL_ENQUIRY = `Hi ${BUSINESS.name}, I have a question.`;
export const LARGE_ORDER_ENQUIRY = `Hi ${BUSINESS.name}, I'd like to place a large takeaway order.`;

/** One WhatsApp message for everything picked on the menu page. */
export function menuOrderMessage(items: { name: string; qty: number }[]): string {
  return [`Hi ${BUSINESS.name}, I'd like to order:`, ...items.map((i) => `${i.qty} x ${i.name}`)].join("\n");
}

export function mapLinks() {
  const { lat, lng } = BUSINESS.geo;
  return {
    embed: `https://www.google.com/maps?q=${lat},${lng}&z=16&output=embed`,
    directions: `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`,
  };
}

// ─── Opening hours (Asia/Karachi) ───────────────────────────────────────────

/**
 * False until the restaurant confirms its hours (Google lists none). While false,
 * the site asks guests to call ahead and search engines are not told these hours.
 */
export const HOURS_CONFIRMED = false;

const EVERY_DAY = { open: 13 * 60, close: 25 * 60 }; // 1 PM – 1 AM

/**
 * 0 = Sunday … 6 = Saturday, in minutes after midnight; null = closed. `close`
 * goes past 24 * 60 when the restaurant shuts after midnight.
 */
export const OPENING_HOURS: Record<number, { open: number; close: number } | null> = {
  0: EVERY_DAY,
  1: EVERY_DAY,
  2: EVERY_DAY,
  3: EVERY_DAY,
  4: EVERY_DAY,
  5: EVERY_DAY,
  6: EVERY_DAY,
};

/** The same hours in words. Keep in step with OPENING_HOURS. */
export const HOURS_DISPLAY = [{ days: "Every day", hours: "1:00 PM to 1:00 AM" }] as const;

/** schema.org openingHoursSpecification, derived from OPENING_HOURS. */
export const OPENING_HOURS_SCHEMA = Object.entries(OPENING_HOURS).flatMap(([day, slot]) =>
  slot
    ? [
        {
          "@type": "OpeningHoursSpecification",
          dayOfWeek: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][Number(day)],
          opens: clock24(slot.open),
          closes: clock24(slot.close),
        },
      ]
    : [],
);

function clock24(minutes: number): string {
  return `${String(Math.floor(minutes / 60) % 24).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const WEEKDAY_INDEX: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

function formatClock(minutes: number): string {
  const h = Math.floor(minutes / 60) % 24;
  return `${h % 12 === 0 ? 12 : h % 12}:${String(minutes % 60).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
}

/** Day of week and minutes after midnight for `date` in the restaurant's timezone. */
function karachiClock(date: Date): { day: number; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: BUSINESS.timezone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return { day: WEEKDAY_INDEX[get("weekday")] ?? 0, minutes: Number(get("hour")) * 60 + Number(get("minute")) };
}

export interface OpenStatus {
  open: boolean;
  /** e.g. "Open until 1:00 AM" or "Closed, opens today at 1:00 PM". */
  detail: string;
}

/** Live open/closed status. Pure; pass `now` for tests. Handles closing after midnight. */
export function getOpenStatus(now: Date = new Date()): OpenStatus {
  const { day, minutes } = karachiClock(now);
  const yesterday = OPENING_HOURS[(day + 6) % 7];
  if (yesterday && minutes + 24 * 60 < yesterday.close) return { open: true, detail: `Open until ${formatClock(yesterday.close)}` };
  const today = OPENING_HOURS[day];
  if (today && minutes >= today.open && minutes < today.close) return { open: true, detail: `Open until ${formatClock(today.close)}` };
  if (today && minutes < today.open) return { open: false, detail: `Closed, opens today at ${formatClock(today.open)}` };
  for (let offset = 1; offset <= 7; offset++) {
    const slot = OPENING_HOURS[(day + offset) % 7];
    if (slot) return { open: false, detail: `Closed, opens ${offset === 1 ? "tomorrow" : DAY_NAMES[(day + offset) % 7]} at ${formatClock(slot.open)}` };
  }
  return { open: false, detail: "Closed" };
}

/** What people nearby search for. The page titles and text use the same words; Google ignores this list itself. */
export const SEO_KEYWORDS = [
  "The Shack Lahore",
  "The Shack Park View City",
  "burger Park View City Lahore",
  "zinger burger Lahore",
  "smash burger Lahore",
  "pizza Park View City Lahore",
  "pizza deals Lahore",
  "shawarma Park View City",
  "chicken wings Lahore",
  "fast food Park View City",
  "restaurants in Park View City Lahore",
  "takeaway Park View City",
  "home delivery Park View City Lahore",
  "WhatsApp food order Lahore",
];
