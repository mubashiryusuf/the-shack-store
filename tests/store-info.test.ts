import { describe, expect, it } from "vitest";
import { getOpenStatus, hoursInWords, openingHoursSchema } from "@/content/business";
import { DEFAULT_STORE_INFO, internationalDigits, parseMapPosition, storeInfo } from "@/content/store-info";
import { restaurantJsonLd } from "@/components/business/json-ld";
import { fromHoursRows, toHoursRows } from "@/components/admin/opening-hours-field";
import { getPickupDays } from "@/modules/pickups/pickup.service";
import { getSettings, updateSettings } from "@/modules/settings/settings.service";
import { DEFAULT_SETTINGS, type OpeningDay } from "@/modules/settings/settings.types";

const day = (open: number, close: number, closed = false): OpeningDay => ({ open: open * 60, close: close * 60, closed });
/** Closed on Monday, noon to 2 AM from Friday to Sunday, 5 PM to 11 PM on the others. */
const WEEK = [day(12, 26), day(12, 26, true), day(17, 23), day(17, 23), day(17, 23), day(12, 26), day(12, 26)];

describe("contact details and hours from the admin", () => {
  it("keeps the site as it was until something is changed", () => {
    expect(DEFAULT_STORE_INFO).toMatchObject({
      phone: "+92 311 6666926",
      telHref: "tel:+923116666926",
      whatsapp: "923116666926",
      address: "3 Broadway Commercial, Park View City, Lahore",
      hoursText: [{ days: "Every day", hours: "1:00 PM to 1:00 AM" }],
      hoursConfirmed: false,
    });
  });

  it("saves them, and turns them into links, words and Google data", async () => {
    await updateSettings({ contactPhone: "0300 1234567", whatsappNumber: "", storeAddress: "12 Main Boulevard, Gulberg, Lahore", locationNote: "", mapPosition: "https://www.google.com/maps/place/X/@31.5,74.3,17z/data=!3d31.5102!4d74.3441", openingHours: WEEK, hoursConfirmed: true });
    const info = storeInfo(await getSettings());
    expect(info).toMatchObject({ phone: "0300 1234567", telHref: "tel:+923001234567", whatsapp: "923001234567", locationNote: "", geo: { lat: 31.5102, lng: 74.3441 } });
    expect(info.directions).toContain("destination=31.5102,74.3441");
    expect(info.hoursText).toEqual([
      { days: "Monday", hours: "Closed" },
      { days: "Tuesday to Thursday", hours: "5:00 PM to 11:00 PM" },
      { days: "Friday to Sunday", hours: "12:00 PM to 2:00 AM" },
    ]);
    const google = restaurantJsonLd(info);
    expect(google).toMatchObject({ telephone: "+923001234567", address: { streetAddress: "12 Main Boulevard, Gulberg", addressLocality: "Lahore" } });
    expect(google.openingHoursSpecification).toHaveLength(6);
    expect(restaurantJsonLd(DEFAULT_STORE_INFO).openingHoursSpecification).toBeUndefined();
  });

  it("offers pickup times and the open sign from the saved hours", async () => {
    await updateSettings({ openingHours: WEEK });
    const { hours } = storeInfo(await getSettings());
    // Saturday 26 December 2026, 5 PM. Sunday closes at 2 AM, Monday is closed.
    const days = await getPickupDays(new Date("2026-12-26T12:00:00Z"));
    expect(days.map((d) => d.date)).toEqual(["2026-12-26", "2026-12-27"]);
    expect(days[1].slots[0].label).toBe("12:15 PM");
    expect(days[1].slots.at(-1)?.label).toBe("1:45 AM");
    expect(getOpenStatus(new Date("2026-12-27T20:30:00Z"), hours)).toEqual({ open: true, detail: "Open until 2:00 AM" }); // Monday 1:30 AM
    expect(getOpenStatus(new Date("2026-12-27T21:30:00Z"), hours)).toEqual({ open: false, detail: "Closed, opens tomorrow at 5:00 PM" });
  });

  it("refuses what would break the site", async () => {
    const bad = [{ contactPhone: "" }, { contactPhone: "12345" }, { whatsappNumber: "0311" }, { storeAddress: "" }, { mapPosition: "" }, { mapPosition: "74.1893, 31.4582" }, { mapPosition: "https://maps.app.goo.gl/abc" }, { openingHours: WEEK.slice(1) }, { openingHours: [day(5, 12), ...WEEK.slice(1)] }, { openingHours: [day(12, 31), ...WEEK.slice(1)] }];
    for (const input of bad) await expect(updateSettings(input), JSON.stringify(input)).rejects.toMatchObject({ status: 422 });
    expect(storeInfo(await getSettings())).toEqual(DEFAULT_STORE_INFO);
  });

  it("reads phone numbers and map positions the ways people write them", () => {
    for (const p of ["0311 6666926", "+92 311 6666926", "0092-311-6666926", "3116666926"]) expect(internationalDigits(p)).toBe("923116666926");
    expect(parseMapPosition("31.45825, 74.18930")).toEqual({ lat: 31.45825, lng: 74.1893 });
    expect(parseMapPosition("https://www.google.com/maps?q=31.5,74.2&z=16")).toEqual({ lat: 31.5, lng: 74.2 });
  });

  it("turns the form's times into hours and back", () => {
    expect(fromHoursRows(toHoursRows(WEEK))).toEqual(WEEK);
    expect(fromHoursRows(toHoursRows(DEFAULT_SETTINGS.openingHours))).toEqual(DEFAULT_SETTINGS.openingHours);
    expect(hoursInWords(Object.fromEntries(WEEK.map((_, i) => [i, null])))).toEqual([{ days: "Every day", hours: "Closed" }]);
    expect(openingHoursSchema({ 1: { open: 780, close: 1500 } })).toMatchObject([{ dayOfWeek: "Monday", opens: "13:00", closes: "01:00" }]);
  });
});
