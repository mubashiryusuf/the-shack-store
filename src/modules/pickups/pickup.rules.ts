/**
 * Takeaway pickup rules. Pure and safe for browser and server code.
 *
 * PLACEHOLDERS: `ordersPerSlot` and `prepMinutes` are assumptions until the restaurant
 * confirms its real numbers. Change them here and everything follows.
 *
 * `hours` comes from Admin → Settings: always pass it (left out = the starting hours).
 */
import { OPENING_HOURS, type WeekHours } from "@/content/business";
import { STORE_TIMEZONE } from "@/lib/utils";
import type { PickupDay } from "./pickup.types";

export const PICKUP_RULES = {
  /** Orders the kitchen takes on for one pickup time. */
  ordersPerSlot: 6,
  /** Shortest time between ordering and collecting. */
  prepMinutes: 20,
  /** Gap between pickup times. */
  slotMinutes: 15,
  /** Days people can order for, today included. */
  daysAhead: 3,
  /** Of one dish. */
  maxEach: 20,
  /** In one order. Bigger ones are arranged on WhatsApp. */
  maxItems: 40,
  /** The same two limits for orders staff add in the admin. */
  staffMaxEach: 200,
  staffMaxItems: 500,
} as const;

const DAY_MS = 86_400_000;
const MIDNIGHT = 24 * 60;

/** Today's calendar date (YYYY-MM-DD) and minutes after midnight at the restaurant. */
export function restaurantNow(now: Date = new Date()): { date: string; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: STORE_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return { date: `${get("year")}-${get("month")}-${get("day")}`, minutes: Number(get("hour")) * 60 + Number(get("minute")) };
}

/** Real calendar date in YYYY-MM-DD form (rejects 2026-02-31). */
export function isCalendarDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const d = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === date;
}

export function addDays(date: string, days: number): string {
  return new Date(new Date(`${date}T00:00:00Z`).getTime() + days * DAY_MS).toISOString().slice(0, 10);
}

const hoursOn = (date: string, hours: WeekHours) => hours[new Date(`${date}T00:00:00Z`).getUTCDay()];

/**
 * The working day the kitchen is in. At 12:30 AM on Sunday, with closing at 1 AM,
 * that is still Saturday, 1470 minutes in.
 */
export function kitchenNow(now: Date = new Date(), week: WeekHours = OPENING_HOURS): { date: string; minutes: number } {
  const clock = restaurantNow(now);
  const yesterday = addDays(clock.date, -1);
  const hours = hoursOn(yesterday, week);
  return hours && clock.minutes + MIDNIGHT < hours.close ? { date: yesterday, minutes: clock.minutes + MIDNIGHT } : clock;
}

/**
 * The day that sales, cash and expenses belong to. The kitchen's day ends at closing time, but the
 * last customers pay and the drawer is counted after that, so staff stay on the same day until 6 AM.
 */
export function tradingNow(now: Date = new Date()): { date: string; minutes: number } {
  const clock = restaurantNow(now);
  return clock.minutes < 6 * 60 ? { date: addDays(clock.date, -1), minutes: clock.minutes + MIDNIGHT } : clock;
}

/** Days people can order for, the current working day first. */
export function pickupDates(now: Date = new Date(), week: WeekHours = OPENING_HOURS): string[] {
  const { date } = kitchenNow(now, week);
  return Array.from({ length: PICKUP_RULES.daysAhead }, (_, i) => addDays(date, i));
}

/** Every pickup time on a working day: from one slot after opening to one slot before closing. */
export function slotsForDate(date: string, week: WeekHours = OPENING_HOURS): number[] {
  const hours = hoursOn(date, week);
  if (!hours) return [];
  const out: number[] = [];
  for (let t = hours.open + PICKUP_RULES.slotMinutes; t < hours.close; t += PICKUP_RULES.slotMinutes) out.push(t);
  return out;
}

/** True when that time can still be chosen (ignores how busy it is). */
export function isPickable(date: string, time: number, now: Date = new Date(), week: WeekHours = OPENING_HOURS): boolean {
  const today = kitchenNow(now, week);
  if (!isCalendarDate(date) || !pickupDates(now, week).includes(date) || !slotsForDate(date, week).includes(time)) return false;
  return date > today.date || time >= today.minutes + PICKUP_RULES.prepMinutes;
}

/** The pickup times on offer, given how many orders each one already has (keyed `date#time`). Past times are left out. */
export function pickupDays(taken: ReadonlyMap<string, number>, now: Date = new Date(), week: WeekHours = OPENING_HOURS): PickupDay[] {
  return pickupDates(now, week)
    .map((date) => ({
      date,
      slots: slotsForDate(date, week)
        .filter((time) => isPickable(date, time, now, week))
        .map((time) => ({ time, label: formatTime(time), available: (taken.get(slotKey(date, time)) ?? 0) < PICKUP_RULES.ordersPerSlot })),
    }))
    .filter((d) => d.slots.length > 0);
}

export const slotKey = (date: string, time: number) => `${date}#${time}`;

/** 1170 → "7:30 PM", 1470 → "12:30 AM". */
export function formatTime(minutes: number): string {
  const h = Math.floor(minutes / 60) % 24;
  return `${h % 12 === 0 ? 12 : h % 12}:${String(minutes % 60).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
}

/** "2026-12-26" → "Saturday 26 December". */
export function formatDay(date: string, style: "long" | "short" = "long"): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: style, day: "numeric", month: style })
    .format(new Date(`${date}T00:00:00Z`))
    .replace(",", "");
}

/** Day and time as the customer's calendar shows them, so 12:30 AM names the day it falls on. */
export function formatPickup(date: string, time: number, style: "long" | "short" = "long"): string {
  return `${formatDay(time >= MIDNIGHT ? addDays(date, 1) : date, style)}, ${formatTime(time)}`;
}
