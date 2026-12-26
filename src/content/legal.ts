import { WEBSITE_ORDERS } from "./business";

/**
 * Policies shown on /terms and /privacy. Drafted for the takeaway site; the
 * restaurant should read them before launch. Bump LEGAL_LAST_UPDATED when the substance changes.
 */
export const LEGAL_LAST_UPDATED = "2026-12-26";

export type LegalSection = { id: string; title: string; intro?: string; points?: string[]; note?: string };

export const TERMS_SECTIONS: LegalSection[] = [
  {
    id: "orders",
    title: "Takeaway orders",
    points: [
      "Orders are for collection from our counter. We do not deliver orders placed on this website.",
      WEBSITE_ORDERS
        ? "Your order is placed when you see an order number. You can follow it on the My order page."
        : "The website writes your order out and you send it to us on WhatsApp. It is placed once we reply to confirm the items, the price and the time.",
      "Please give a phone number we can reach you on, in case something is unavailable or running late.",
    ],
  },
  {
    id: "paying",
    title: "Prices and paying",
    points: [
      "You pay at the counter when you collect. The website never asks for card details.",
      WEBSITE_ORDERS
        ? "Prices are in Pakistani Rupees. You pay the total shown when you placed the order."
        : "Prices are in Pakistani Rupees. You pay the total we confirm in the chat.",
    ],
  },
  {
    id: "collecting",
    title: "Collecting",
    points: [
      "Pickup times are our best estimate. At busy times your food can take a few minutes longer.",
      WEBSITE_ORDERS ? "Bring your order number or give the name on the order." : "Give the name on the order.",
      "If you are running late, call us so we know to expect you.",
    ],
  },
  {
    id: "cancelling",
    title: "Changing or cancelling",
    points: WEBSITE_ORDERS
      ? [
          "You can cancel for free on the My order page until the kitchen starts on your food. After that, please call us.",
          "To change an order, cancel it and place a new one, or call us.",
        ]
      : ["To change or cancel an order, message us in the same WhatsApp chat or call us. You can cancel for free until the kitchen starts on your food."],
  },
  {
    id: "allergies",
    title: "Allergies",
    points: ["Call us before you order if anyone eating has an allergy. A note on the order may not be enough."],
  },
  // Without website orders the first section already says this.
  ...(WEBSITE_ORDERS
    ? [
        {
          id: "whatsapp-orders",
          title: "Orders on WhatsApp",
          points: ["Sending us a list on WhatsApp starts a chat. That order is placed once we reply to confirm the items, the price and the time."],
        },
      ]
    : []),
];

export const PRIVACY_SECTIONS: LegalSection[] = [
  {
    id: "what-we-collect",
    title: "What we collect",
    intro: "When you place an order we store:",
    points: ["Your name and phone number", "What you ordered, the price and the pickup time", "Any note you add, such as an allergy"],
  },
  {
    id: "on-your-phone",
    title: "What stays in your browser",
    points: [WEBSITE_ORDERS
        ? "The dishes you have picked, and the number and phone of your latest order so the My order page can show it. Clearing your browser data removes them."
        : "The dishes you have picked, and whether you chose light or dark mode. Clearing your browser data removes them."],
  },
  {
    id: "how-we-use-it",
    title: "How we use it",
    points: ["To make your order and contact you about it.", "We do not sell your details or use them for marketing."],
  },
  {
    id: "who-sees-it",
    title: "Who sees it",
    points: [
      "Restaurant staff who handle orders.",
      "The companies that host this website, its database and its email, only so that they can run them for us.",
      "If you message us on WhatsApp or open the map, WhatsApp and Google handle your data under their own policies.",
    ],
  },
  {
    id: "analytics",
    title: "Analytics",
    points: ["If we turn on Google Analytics or the Meta Pixel, they use cookies to count visits and measure ads. We do not send them your order details."],
  },
  {
    id: "your-choices",
    title: "Your choices",
    points: ["Call or message us to see, correct or delete the details we hold about you."],
  },
];
