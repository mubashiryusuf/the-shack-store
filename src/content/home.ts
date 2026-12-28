import { WEBSITE_ORDERS } from "./business";
import { HOME_DEALS } from "./menu";

/**
 * The homepage's words, photos and deals. The owner changes them in Admin → Homepage; anything
 * left empty there uses what is written here.
 */
export const HOME_TEXT = {
  heroLine1: "Smashed",
  heroLine2: "to order",
  heroText: "Zinger and smash burgers, pizza, shawarma and wings in Park View City, Lahore. Collect it hot and pay at the counter.",
  heroButton: "Start your order",
  sloganTop: "Come hungry",
  sloganBottom: "Leave happy",
  sauceTitle: "Drown it in sauce",
  sauceText: "Plain, honey glazed, dynamite or buffalo. Five dips to dunk them in.",
  dealsTitle: "Deals for one or the whole family",
  stepsTitle: "Pick your minute",
  step1Title: "Fill your order.",
  step1Text: "Choose from the menu. No account needed.",
  step2Title: WEBSITE_ORDERS ? "Choose a pickup time." : "Send it on WhatsApp.",
  step2Text: WEBSITE_ORDERS ? "You only see times the kitchen still has room for." : "Your items, total and pickup time are written out for you. We reply to confirm.",
  step3Title: "Collect and pay.",
  step3Text: "Give your name at the counter and take it home hot.",
  review: "Everything was awesome, food, service and everything",
  ratingScore: "5.0",
  ratingCount: "20",
  ratingDate: "December 2026",
  visitTitle: "Collect from our counter in Park View City",
};
export type HomeTextKey = keyof typeof HOME_TEXT;

/** Most letters each one has room for. */
export const HOME_TEXT_MAX: Record<HomeTextKey, number> = {
  heroLine1: 14,
  heroLine2: 16,
  heroText: 180,
  heroButton: 24,
  sloganTop: 30,
  sloganBottom: 30,
  sauceTitle: 40,
  sauceText: 140,
  dealsTitle: 50,
  stepsTitle: 40,
  step1Title: 40,
  step1Text: 140,
  step2Title: 40,
  step2Text: 140,
  step3Title: 40,
  step3Text: 140,
  review: 160,
  ratingScore: 3,
  ratingCount: 6,
  ratingDate: 20,
  visitTitle: 60,
};

export const HOME_PHOTOS = {
  hero: { src: "/food/cut-double-smash.webp", alt: "Double smash burger dripping with melted cheese and sauce" },
  sauce: { src: "/food/wings-sauce-pour.webp", alt: "Hot sauce pouring over crispy fried chicken wings" },
  visit: { src: "/food/tender-dunk.webp", alt: "A crispy chicken tender being dunked in creamy sauce" },
};
export type HomePhotoKey = keyof typeof HOME_PHOTOS;

export const HOME_DEALS_MAX = 6;

/** As saved. Empty text and photos mean the built-in ones. */
export interface HomeSettings {
  text: Partial<Record<HomeTextKey, string>>;
  photos: Partial<Record<HomePhotoKey, string>>;
  /** The top photo has a see-through background, so it can float over the heat. */
  heroCutout: boolean;
  /** Product ids, in the order shown. */
  dealIds: string[];
}
export const EMPTY_HOME: HomeSettings = { text: {}, photos: {}, heroCutout: false, dealIds: [] };

export const homeText = (home: HomeSettings) => Object.fromEntries(Object.entries(HOME_TEXT).map(([key, original]) => [key, home.text[key as HomeTextKey]?.trim() || original])) as Record<HomeTextKey, string>;

export function homePhoto(home: HomeSettings, key: HomePhotoKey): { src: string; alt: string; own: boolean } {
  const src = home.photos[key];
  return src ? { src, alt: "Food from The Shack", own: true } : { ...HOME_PHOTOS[key], own: false };
}

/** The chosen deals that are still on the menu; the built-in choice, or simply the first four, when there are none. */
export function pickHomeDeals<T extends { id: string; slug: string }>(all: T[], ids: string[]): T[] {
  const chosen = ids.flatMap((id) => all.find((d) => d.id === id) ?? []);
  if (chosen.length) return chosen;
  const builtIn = HOME_DEALS.flatMap((slug) => all.find((d) => d.slug === slug) ?? []);
  return builtIn.length ? builtIn : all.slice(0, 4);
}

const width = (word: string) => [...word.toUpperCase()].reduce((n, c) => n + (/[WM]/.test(c) ? 1.3 : /[I1.,'!]/.test(c) ? 0.5 : c === " " ? 0.45 : 1), 0);

/** How much to shrink huge type so `text` takes no more room than `original` did: 1 = not at all. */
export const fitText = (text: string, original: string) => Math.min(1, Math.round((width(original) / Math.max(width(text), 1)) * 1000) / 1000);
export const longestWord = (text: string) => text.split(/\s+/).reduce((a, b) => (width(b) > width(a) ? b : a), "");

/** On wide screens the second line stands on both sides of the photo: "to | order". */
export function splitLine(line: string): string[] {
  const words = line.split(/\s+/);
  const half = Math.floor(words.length / 2);
  return words.length < 2 ? [line] : [words.slice(0, half).join(" "), words.slice(half).join(" ")];
}
