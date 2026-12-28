# The Shack

Website and takeaway ordering for The Shack, 3 Broadway Commercial, Park View City, Lahore.
Next.js 16, React 19, Tailwind 4, MongoDB.

## Run it locally

```bash
npm install
npm run db:local     # keep this running in its own terminal
npm run seed         # first time only: indexes, settings, menu sections, admin account
npm run seed:menu    # first time only: the menu from src/content/menu.ts
npm run dev          # http://localhost:3000
```

Settings come from `.env.local` (see `.env.example`). The admin is at `/admin`; the local sign-in is
`ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env.local`.

Checks: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.

## Before launch

| What | Where |
| --- | --- |
| Your own food photos (stock ones stand in for now) | Admin → Menu items |
| Real opening hours, then tick "These hours are correct" | Admin → Settings |
| Orders per pickup time (now 6 every 15 minutes) and shortest preparation time (now 20 minutes) | `src/modules/pickups/pickup.rules.ts` |
| **Confirm the phone number is on WhatsApp: every customer order goes there** | `src/content/business.ts` |
| The site's address, e.g. `https://example.com`, set before building, so Google gets the right links | `NEXT_PUBLIC_SITE_URL` in the environment |
| Instagram and Facebook links | Admin → Settings |
| Homepage words, photos, deals and Google rating | Admin → Homepage |
| Read the terms and privacy text | `src/content/legal.ts` |
| Email, so staff are told about new orders | `ORDER_NOTIFICATION_EMAIL` and SMTP or Resend in the environment |

## How takeaway orders work

For now customers order on WhatsApp only. `/order` writes out the dishes, quantities, total, pickup time and name, and
the customer presses send in WhatsApp. Nothing is saved on the site, so staff add each order in Admin → Point of
sale (walk-in, WhatsApp or phone).

### Orders placed on the website (switched off)

Set `WEBSITE_ORDERS = true` in `src/content/business.ts` to bring this back:

Customers pick dishes on `/menu`, choose a pickup time and give a name and phone on `/order`, and pay at the counter.
The order shows in Admin → Orders straight away (the page refreshes itself), where staff move it through Start making,
Mark ready and Collected. Customers follow it at `/my-order`, and can cancel until the kitchen starts. They are not
messaged automatically: "Tell customer" opens a ready-written WhatsApp message.

The server prices every order itself. Orders per pickup time are counted in one atomic database update, so a time can't
be overfilled, and a double tap places one order. Pickup times after midnight belong to the day the kitchen opened.

## Running the shop from the admin

| Page | What it does |
| --- | --- |
| Point of sale | Takeaway or delivery (always free), discount or promo code, payment, 80mm bill |
| Orders | Kitchen status, taking a later payment, printing a bill again |
| Stock | Purchases, counts, waste, and what each menu item uses, so sales take it out of the stock |
| Cash and expenses | Rent, bills and salaries, and counting the drawer at night |
| Reports | Sales, estimated profit, best sellers, and a CSV file that opens in Excel |

Promo codes are in Settings. A discount on one menu item is its sale price in Menu items. The day runs until 6 AM.
Estimated profit is sales, less the cost price of the items sold, less expenses. It is only right when items have a
cost price. Stock purchases are shown apart, so food isn't counted twice.

To set up: add the stock list, then what each menu item uses, then cost prices. When putting this version on a live database,
run `npm run seed` against it once for the new indexes. To print without the print window each time, start Chrome with
`--kiosk-printing` and make the receipt printer the default.

## Search engines and speed

Each menu section has its own page (`/menu/burgers` …), with its Google title and description in
`src/content/section-seo.ts`. The sitemap and the menu data for Google follow the menu in the admin.

The menu and settings are kept between visits instead of being read from the database each time. Saving in the admin
refreshes them at once; changes made straight in the database show within five minutes. Resized photos are kept for a
month, so give a changed photo in `public/food` a new file name.

## Photos

Dish photos are free Unsplash stock, listed in `public/food/CREDITS.md`. They stand in until the restaurant's own photos
are uploaded in Admin → Menu items; an uploaded photo replaces the stock one.

## Switched-off code

The original shop engine's cart, checkout and accounts are still here, off by `ONLINE_CHECKOUT` in
`src/content/business.ts` and the redirects in `next.config.mjs`. Their wording still describes delivery and advance
payments, so rewrite it before switching them on.
