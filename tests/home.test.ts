import { describe, expect, it } from "vitest";
import { EMPTY_HOME, HOME_TEXT, HOME_TEXT_MAX, fitText, homePhoto, homeText, pickHomeDeals, splitLine } from "@/content/home";
import { HOME_DEALS } from "@/content/menu";
import { getSettings, updateSettings } from "@/modules/settings/settings.service";

const id = (n: number) => String(n).padStart(24, "0");
const home = (over = {}) => ({ text: {}, photos: {}, heroCutout: false, dealIds: [], ...over });

describe("homepage from the admin", () => {
  it("shows the built-in page until something is changed", async () => {
    const saved = await getSettings();
    expect(saved.home).toEqual(EMPTY_HOME);
    expect(homeText(saved.home)).toEqual(HOME_TEXT);
    expect(homePhoto(saved.home, "hero")).toMatchObject({ src: "/food/cut-double-smash.webp", own: false });
    for (const [key, words] of Object.entries(HOME_TEXT)) expect(words.length, key).toBeLessThanOrEqual(HOME_TEXT_MAX[key as keyof typeof HOME_TEXT]);
  });

  it("keeps what was saved, and goes back to the original when a box is emptied", async () => {
    await updateSettings({ home: home({ text: { heroLine1: "Crispy", sauceTitle: "" }, photos: { hero: "/api/v1/media/abc" }, heroCutout: true, dealIds: [id(2), id(1)] }) });
    await updateSettings({ tagline: "Something else" }); // the Settings page leaves the homepage alone
    const saved = (await getSettings()).home;
    expect(homeText(saved)).toMatchObject({ heroLine1: "Crispy", sauceTitle: HOME_TEXT.sauceTitle });
    expect(homePhoto(saved, "hero")).toMatchObject({ src: "/api/v1/media/abc", own: true });
    expect(saved).toMatchObject({ heroCutout: true, dealIds: [id(2), id(1)] });
    await updateSettings({ home: home() });
    expect(homeText((await getSettings()).home)).toEqual(HOME_TEXT);
  });

  it("refuses what would break the page", async () => {
    const bad = [{ text: { heroLine1: "x".repeat(15) } }, { text: { ratingScore: "6" } }, { text: { ratingScore: "5.4" } }, { text: { ratingCount: "many" } }, { photos: { hero: "javascript:alert(1)" } }, { dealIds: [id(1), id(1)] }, { dealIds: [1, 2, 3, 4, 5, 6, 7].map(id) }, { dealIds: ["nope"] }];
    for (const over of bad) await expect(updateSettings({ home: home(over) }), JSON.stringify(over)).rejects.toMatchObject({ status: 422 });
    await expect(updateSettings({ home: home({ text: { ratingScore: "4.8", ratingCount: "31" } }) })).resolves.toBeTruthy();
  });

  it("shows the chosen deals in order, and never an empty section", () => {
    const all = [...HOME_DEALS, "extra"].map((slug, i) => ({ id: id(i), slug }));
    expect(pickHomeDeals(all, [id(4), id(0)]).map((d) => d.slug)).toEqual(["extra", HOME_DEALS[0]]);
    expect(pickHomeDeals(all, [id(4), id(99)])).toHaveLength(1);
    expect(pickHomeDeals(all, [id(99)]).map((d) => d.slug)).toEqual(HOME_DEALS);
    expect(pickHomeDeals([1, 2, 3, 4, 5].map((n) => ({ id: id(n), slug: `new-${n}` })), [])).toHaveLength(4);
  });

  it("shrinks long headings only", () => {
    expect(fitText("Smashed", "Smashed")).toBe(1);
    expect(fitText("Hot", "Smashed")).toBe(1);
    expect(fitText("Freshly grilled", "Smashed")).toBeLessThan(0.55);
    expect(splitLine("to order")).toEqual(["to", "order"]);
    expect(splitLine("made for you")).toEqual(["made", "for you"]);
    expect(splitLine("Hot")).toEqual(["Hot"]);
  });
});
