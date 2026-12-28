/**
 * The Shack: built-in details, opening hour rules and WhatsApp messages. Safe for server and
 * client code (no secrets).
 *
 * Phone, WhatsApp, address, map position and opening hours are changed in Admin → Settings.
 * The ones here are only the starting values, so don't show them directly: use `loadStoreInfo()`
 * on the server or `useStoreInfo()` in client components.
 */

export const BUSINESS = {
  name: "The Shack",
  tagline: "Come hungry, leave happy",
  description:
    "Zinger and smash burgers, pizza, shawarma, wings and family deals in Park View City, Lahore. Order on WhatsApp to collect, or call for free home delivery.",
  phone: "+92 311 6666926",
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
 * in Admin → Point of sale. Set to true to bring website orders and My order back.
 */
export const WEBSITE_ORDERS: boolean = false;

/** wa.me click-to-chat link with an optional pre-filled message. */
export function whatsappLink(to: { whatsapp: string }, message?: string): string {
  const base = `https://wa.me/${to.whatsapp}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export const GENERAL_ENQUIRY = `Hi ${BUSINESS.name}, I have a question.`;
export const LARGE_ORDER_ENQUIRY = `Hi ${BUSINESS.name}, I'd like to place a large takeaway order.`;

/** One WhatsApp message for everything picked on the menu page. */
export function menuOrderMessage(items: { name: string; qty: number }[]): string {
  return [`Hi ${BUSINESS.name}, I'd like to order:`, ...items.map((i) => `${i.qty} x ${i.name}`)].join("\n");
}

// ─── Opening hours (Asia/Karachi) ───────────────────────────────────────────

const EVERY_DAY = { open: 13 * 60, close: 25 * 60 }; // 1 PM – 1 AM

/**
 * 0 = Sunday … 6 = Saturday, in minutes after midnight; null = closed. `close`
 * goes past 24 * 60 when the restaurant shuts after midnight.
 */
export type WeekHours = Record<number, { open: number; close: number } | null>;

/** Starting value for Admin → Settings. */
export const OPENING_HOURS: WeekHours = {
  0: EVERY_DAY,
  1: EVERY_DAY,
  2: EVERY_DAY,
  3: EVERY_DAY,
  4: EVERY_DAY,
  5: EVERY_DAY,
  6: EVERY_DAY,
};

/** schema.org openingHoursSpecification. */
export const openingHoursSchema = (hours: WeekHours) =>
  Object.entries(hours).flatMap(([day, slot]) => (slot ? [{ "@type": "OpeningHoursSpecification", dayOfWeek: DAY_NAMES[Number(day)], opens: clock24(slot.open), closes: clock24(slot.close) }] : []));

/** The hours in words, Monday first, with days that share the same hours together. */
export function hoursInWords(hours: WeekHours): { days: string; hours: string }[] {
  const groups: { first: number; last: number; count: number; hours: string }[] = [];
  for (const day of [1, 2, 3, 4, 5, 6, 0]) {
    const slot = hours[day];
    const text = slot ? `${formatClock(slot.open)} to ${formatClock(slot.close)}` : "Closed";
    const group = groups.at(-1);
    if (group?.hours === text) Object.assign(group, { last: day, count: group.count + 1 });
    else groups.push({ first: day, last: day, count: 1, hours: text });
  }
  return groups.map((g) => ({
    days: g.count === 7 ? "Every day" : g.count === 1 ? DAY_NAMES[g.first] : `${DAY_NAMES[g.first]} ${g.count === 2 ? "and" : "to"} ${DAY_NAMES[g.last]}`,
    hours: g.hours,
  }));
}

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
export function getOpenStatus(now: Date = new Date(), hours: WeekHours = OPENING_HOURS): OpenStatus {
  const { day, minutes } = karachiClock(now);
  const yesterday = hours[(day + 6) % 7];
  if (yesterday && minutes + 24 * 60 < yesterday.close) return { open: true, detail: `Open until ${formatClock(yesterday.close)}` };
  const today = hours[day];
  if (today && minutes >= today.open && minutes < today.close) return { open: true, detail: `Open until ${formatClock(today.close)}` };
  if (today && minutes < today.open) return { open: false, detail: `Closed, opens today at ${formatClock(today.open)}` };
  for (let offset = 1; offset <= 7; offset++) {
    const slot = hours[(day + offset) % 7];
    if (slot) return { open: false, detail: `Closed, opens ${offset === 1 ? "tomorrow" : DAY_NAMES[(day + offset) % 7]} at ${formatClock(slot.open)}` };
  }
  return { open: false, detail: "Closed" };
}

/** What people nearby search for. The page titles and text use the same words; Google ignores this list itself. */
/** The homepage's Google title, unless one is set in Admin → Settings. */
export const HOME_TITLE = "The Shack | Burgers, Pizza & Shawarma in Park View City, Lahore";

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
