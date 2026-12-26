import { describe, expect, it } from "vitest";
import { mergeDuplicateLines, normalizeCustomText, sameContent, type CartItem } from "@/components/cart/cart-store";

const line = (over: Partial<CartItem> = {}): CartItem => ({
  lineId: Math.random().toString(36).slice(2),
  productId: "p1",
  variantSku: "SKU-A",
  quantity: 1,
  name: "Pizza Deal",
  slug: "pizza-deal",
  image: "",
  optionsLabel: "",
  customText: "",
  designFile: null,
  ...over,
});

describe("cart lines: same product ⇒ one line with a counter", () => {
  it("treats the same product, option, text and file as one line", () => {
    expect(sameContent(line(), line())).toBe(true);
    // Extra spaces don't make a new line.
    expect(sameContent(line({ customText: "Ayesha  &  Ali " }), line({ customText: "Ayesha & Ali" }))).toBe(true);
    // The same file uploaded twice (new key, same name and size) is the same design.
    const a = { key: "A".repeat(32), name: "logo.png", size: 1200 };
    const b = { key: "B".repeat(32), name: "logo.png", size: 1200 };
    expect(sameContent(line({ designFile: a }), line({ designFile: b }))).toBe(true);
  });

  it("keeps different options, names or files on separate lines", () => {
    expect(sameContent(line(), line({ variantSku: "SKU-B" }))).toBe(false);
    expect(sameContent(line({ customText: "Ayesha" }), line({ customText: "Sara" }))).toBe(false);
    expect(sameContent(line(), line({ designFile: { key: "A".repeat(32), name: "logo.png", size: 1 } }))).toBe(false);
  });

  it("folds duplicate lines into one and adds up the quantities", () => {
    const merged = mergeDuplicateLines([
      line({ quantity: 2 }),
      line({ customText: "Sara" }),
      line({ quantity: 3 }),
      line({ quantity: 98 }),
    ]);
    expect(merged.map((l) => [l.customText, l.quantity])).toEqual([
      ["", 99], // 2 + 3 + 98, capped at 99
      ["Sara", 1],
    ]);
  });

  it("tidies custom text but keeps line breaks", () => {
    expect(normalizeCustomText("  Ayesha   &  Ali \n\n Needed by: 14 Feb ")).toBe("Ayesha & Ali\nNeeded by: 14 Feb");
  });
});
