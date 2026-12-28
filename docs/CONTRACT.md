# The Shack — Backend ⇄ Frontend Contract

This file is the single source of truth shared by backend and frontend work.
Foundation files that already exist (DO NOT change their exported names/shapes without updating this doc):

- `src/lib/env.ts`, `mongodb.ts`, `errors.ts`, `validations.ts`, `utils.ts`, `api-response.ts`, `auth.ts`, `password.ts`, `rate-limit.ts`
- `src/modules/*/*.model.ts`, `*.types.ts`, `*.validation.ts`
- `src/services/api-client.ts`, `src/types/common.ts`

## Runtime / framework notes (Next.js 16.4)

- `cacheComponents` is **disabled**. Use the classic model. Every page/route that reads MongoDB exports
  `export const dynamic = "force-dynamic";` (route handlers also `export const runtime = "nodejs";`).
- `params` and `searchParams` are **Promises** — `const { slug } = await params;`. Use `PageProps<"/products/[slug]">`,
  `LayoutProps<...>`, `RouteContext<"/api/v1/...">` global helper types, or explicit `{ params: Promise<{ id: string }> }`.
- `middleware.ts` is renamed **`proxy.ts`** (exports `proxy` function) — lives at `src/proxy.ts`.
- `cookies()` / `headers()` from `next/headers` are async.
- Docs: `node_modules/next/dist/docs/01-app/...` (read before using an unfamiliar API).
- Tailwind CSS v4 (CSS-first config, `@theme` in `src/app/globals.css`, no tailwind.config.js).
- Money: integer PKR everywhere. Format with `formatPrice()` from `@/lib/utils`. Dates: `formatDateTime()` (Asia/Karachi).

## Layering

```
route handler (thin)  →  module service (business logic, Zod parse)  →  module repository (Mongoose only)  →  model
server component      →  module service (direct call, no HTTP)
client component      →  apiClient (HTTP /api/v1)  — never imports services/repositories/models
```

Services and repositories must not import from `next/*`. Next-specific glue lives in `src/lib/admin-session.ts`
and route handlers only. Services accept `unknown` input and validate with `parseOrThrow(schema, input)`.
Repositories call `await connectToDatabase()` and use `.lean()` for reads. Services map docs → DTOs
(ids as strings, dates as ISO strings).

## Service functions (server-only; importable from Server Components & route handlers)

### `@/modules/categories/category.service`
| fn | returns | notes |
|---|---|---|
| `listPublicCategories()` | `CategoryDTO[]` | `isActive` only, sorted `sortOrder, name`; `productCount` = public products |
| `getPublicCategoryBySlug(slug)` | `CategoryDTO \| null` | active only |
| `listAdminCategories()` | `CategoryDTO[]` | all, `productCount` = non-archived products |
| `getCategoryById(id)` | `CategoryDTO` | throws NOT_FOUND |
| `createCategory(input)` / `updateCategory(id, input)` | `CategoryDTO` | slug auto from name if omitted; CONFLICT on dup slug |
| `deleteCategory(id)` | `void` | CONFLICT if any product (incl. archived) references it |

### `@/modules/products/product.service`
"Public" product = `isActive && !isArchived && category.isActive`. Public DTOs only include `isActive` variants.
| fn | returns |
|---|---|
| `listPublicProducts(query: unknown)` | `Paginated<ProductDTO>` (query per `publicProductQuerySchema`) |
| `getPublicProductBySlug(slug)` | `ProductDTO \| null` |
| `getFeaturedProducts(limit = 8)` | `ProductDTO[]` (featured public; falls back to newest public if none featured) |
| `getNewestProducts(limit = 8)` | `ProductDTO[]` |
| `getRelatedProducts(product: ProductDTO, limit = 4)` | `ProductDTO[]` same category, excluding itself |
| `listPublicProductSitemapEntries()` | `{ slug: string; updatedAt: string }[]` |
| `listAdminProducts(query: unknown)` | `Paginated<ProductDTO>` (`status: "all"` = all non-archived) |
| `getProductById(id)` | `ProductDTO` (throws NOT_FOUND) |
| `createProduct(input)` / `updateProduct(id, input)` | `ProductDTO` — CONFLICT on dup slug/SKU; validates category exists. If variants exist, `price/salePrice/stock` are derived (cheapest active variant / sum stock). `effectivePrice` kept in sync. |
| `setProductStatus(id, input)` | `ProductDTO` (`productStatusSchema`) |
| `deleteProduct(id)` | `{ deleted: boolean; archived: boolean }` — hard delete if never ordered, otherwise archive (+ unpublish) |

### `@/modules/orders/order.service`
| fn | returns |
|---|---|
| `priceCart(input: unknown)` | `PricedCart` (`cartSchema`) — DB prices, never client prices; lines with issues flagged, excluded from totals |
| `placeOrder(input: unknown)` | `{ order: OrderConfirmationDTO; duplicate: boolean }` (`checkoutSchema`). Same `idempotencyKey` ⇒ returns existing order with `duplicate: true`. Throws OUT_OF_STOCK (details: `{ lines: [{productId, variantSku, available}] }`) or VALIDATION_ERROR. Stock decremented atomically (`$gte` guard) with compensating rollback. Order number format `TS-YYMMDD-XXXXX` (Karachi date + 5 random base32 chars, retry on collision). |
| `listAdminOrders(query: unknown)` | `Paginated<OrderDTO>` (`adminOrderQuerySchema`) — search matches orderNumber / customerName / phone (case-insensitive, escaped regex) |
| `getOrderById(id)` | `OrderDTO` |
| `updateOrderStatus(id, input)` | `OrderDTO` — enforces `ORDER_TRANSITIONS` (INVALID_TRANSITION); pushes `statusHistory`; `cancelled` restocks once (`stockReserved`) |
| `updatePaymentStatus(id, input)` | `OrderDTO` |
| `updateAdminNote(id, input)` | `OrderDTO` |
| `cancelOrder(id, note?)` | `OrderDTO` (shorthand for status → cancelled) |

### `@/modules/customers/customer.service` (derived from orders, no separate collection)
`listCustomers(query: unknown)` → `Paginated<CustomerDTO>`; `CustomerDTO = { phone, name, email, city, orderCount, totalSpent, lastOrderAt }`
grouped by phone; `totalSpent` uses the revenue definition. Query: `search`, `page`, `limit`.

### `@/modules/settings/settings.service`
`getSettings()` → `SiteSettingsDTO` (returns DEFAULT_SETTINGS merged if no doc; never throws if DB has no doc);
`updateSettings(input)` → `SiteSettingsDTO` (upsert, `settingsUpdateSchema`).

### `@/modules/newsletter/newsletter.service`
`subscribe(input)` → `{ subscribed: true }` — throws FORBIDDEN if `settings.newsletterEnabled` is false; already-subscribed is success.
`listSubscribers({page, limit})` → `Paginated<NewsletterSubscriberDTO>`.

### `@/modules/dashboard/dashboard.service`
`getDashboardStats()` → `DashboardStats` (aggregations; revenue per `REVENUE_DEFINITION`).

### `@/modules/admin/admin.service`
`authenticate(input)` → `{ admin: AdminUserDTO; token: string }` (UNAUTHORIZED generic message; lockout after 5 failures/15 min);
`getAdminForSession(payload: SessionPayload)` → `AdminUserDTO | null` (checks isActive + sessionVersion);
`revokeSessions(adminId)`; `changePassword(adminId, input)`; `ensureInitialAdmin({ email, password, name })` (seed).

### `@/lib/admin-session` (Next-specific, server-only)
- `getCurrentAdmin(): Promise<AdminUserDTO | null>` — reads cookie via `cookies()`; for admin layouts/pages.
- `requireAdminApi(request: Request): Promise<AdminUserDTO>` — throws UNAUTHORIZED; for non-GET also checks
  `Origin` (or `Referer`) host equals request host → else FORBIDDEN (CSRF defence; cookie is SameSite=Lax).

`src/proxy.ts` — matcher `/admin/:path*`: if not `/admin/login` and JWT invalid ⇒ redirect `/admin/login?next=...`.
(Proxy only checks the JWT signature; pages/APIs re-check against the DB.)

## REST API (`/api/v1`) — envelope from `@/lib/api-response`

Public
- `GET  /products` → `ProductDTO[]` + `meta` (query: search, category(slug), minPrice, maxPrice, featured, sort=newest|price_asc|price_desc, page, limit)
- `GET  /products/:slug` → `ProductDTO`
- `GET  /categories` → `CategoryDTO[]`
- `GET  /categories/:slug` → `CategoryDTO`
- `POST /cart/price` `{ items: CartLineInput[] }` → `PricedCart`
- `POST /orders` `CheckoutInput` → `201 OrderConfirmationDTO` (`200` when duplicate) — rate limited 10/10min/IP
- `GET  /settings` → `SiteSettingsDTO`
- `POST /newsletter` `{ email }` → `{ subscribed: true }` — rate limited 5/10min/IP
- `GET  /health` → `{ status: "ok", database: "connected" | "error" }`

- `POST /pickups` → 403 FORBIDDEN while `WEBSITE_ORDERS` is false (customers order on WhatsApp)

Auth
- `POST /auth/login` `{ email, password }` → `AdminUserDTO`, sets HTTP-only cookie — rate limited 10/15min/IP
- `POST /auth/logout` → `{ loggedOut: true }` clears cookie + revokes sessions
- `GET  /auth/me` → `AdminUserDTO` (401 if not logged in)
- `POST /auth/change-password` `{ currentPassword, newPassword }` → `{ changed: true }` (re-issues cookie)

Admin (all require session; 401 otherwise)
- `GET|POST /admin/products`, `GET|PATCH|DELETE /admin/products/:id`, `PATCH /admin/products/:id/status`
- `GET|POST /admin/categories`, `GET|PATCH|DELETE /admin/categories/:id`
- `POST /admin/pickups`: an order added by staff (`staffPickupSchema`), `source` counter, whatsapp or phone; `type` takeaway or delivery, optional discount or promo code, optional payment
- `POST /admin/pickups/:id/payment`: takes or corrects a payment
- `GET|POST /admin/stock`, `PATCH|DELETE /admin/stock/:id`, `GET|POST /admin/stock/:id/moves`, `DELETE /admin/stock/moves/:id` (undo a purchase), `PUT /admin/recipes` `{keys, lines}`
- `POST /admin/expenses`, `DELETE /admin/expenses/:id`, `PUT /admin/closing` `{date, opening}`, `POST /admin/closing` `{date, counted, note}`
- `POST /admin/promos`, `PATCH|DELETE /admin/promos/:id`, `GET /admin/reports/export?from&to` (CSV)
- Routes that change the menu or settings call `refreshStore("menu" | "settings")` (`src/lib/store-cache.ts`) after saving
- `GET /admin/orders`, `GET /admin/orders/:id`, `PATCH /admin/orders/:id/status` `{orderStatus, note?}`,
  `PATCH /admin/orders/:id/payment` `{paymentStatus}`, `PATCH /admin/orders/:id/note` `{adminNote}`, `POST /admin/orders/:id/cancel` `{note?}`
- `GET /admin/customers`
- `GET|PATCH /admin/settings`
- `GET /admin/dashboard`
- `GET /admin/newsletter`

## Backend implementation notes (additive, no breaking changes)

- `changePassword(adminId, input)` returns `{ admin: AdminUserDTO; token: string }` (the route re-issues the cookie).
  Wrong current password ⇒ VALIDATION_ERROR on field `currentPassword`.
- `ensureInitialAdmin(...)` returns `{ created: boolean }`.
- `CustomerDTO` + `customerQuerySchema` live in `@/modules/customers/customer.types`.
- `DELETE /admin/categories/:id` → `{ deleted: true }`; `DELETE /admin/products/:id` → `{ deleted, archived }`.
- `POST /admin/orders/:id/cancel` body `{ note? }` → `OrderDTO`.
- `POST /cart/price` is rate limited at 120/min/IP. `GET /health` responds 503 when `database: "error"`.
- `POST /auth/login` and `/auth/logout` also enforce the same-origin (Origin/Referer) check.
- `@/lib/validations` adds `pickProvided(parsed, raw)` (Zod 4 applies defaults inside `.partial()`, so PATCH
  services only apply keys actually sent) and `fieldError(field, message)`.
- Order status `returned` does not auto-restock (goods must be inspected); `cancelled` restocks exactly once.
- Customers are grouped by phone, normalised by `phoneSchema` to the local `03XXXXXXXXX` form, so `+92..` and `03..`
  entries of the same number merge into one customer.
- Scripts: `npm run seed`, `npm test` (vitest + mongodb-memory-server), `npm run typecheck`.

## Frontend conventions

- Cart lives client-side in `localStorage` key `the-shack:cart:v1` as `{ productId, variantSku, quantity, name, slug, image }[]`
  (display cache only). Prices/totals always come from `POST /cart/price`.
- Checkout generates `idempotencyKey = crypto.randomUUID()` once per checkout form mount; submit button disabled while pending.
- After success, store the `OrderConfirmationDTO` in `sessionStorage["the-shack:last-order"]`, clear cart, navigate to
  `/order-success?order=<orderNumber>`. The page reads sessionStorage (no public order lookup endpoint — protects privacy).
- Admin UI pages: Server Components fetch via services (after `getCurrentAdmin()` in the panel layout);
  mutations from Client Components via `apiClient`, then `router.refresh()`.

## QA hardening notes

- `PATCH /admin/products/:id` accepts `stockBaseline: { stock, variants: { [sku]: stock } }` (the values the form was
  loaded with). Stock is then applied as `current + (submitted - baseline)` with optimistic concurrency on `updatedAt`
  (retries on concurrent checkouts; CONFLICT if the result would be negative).
- SKUs are unique across product SKUs **and** variant SKUs.
- `POST /orders`: reusing an `idempotencyKey` with a different payload (cart or details) returns 409 CONFLICT; an
  identical retry still returns the original order. The client issues a new key whenever the payload changes.
- Payment transitions (`PAYMENT_TRANSITIONS` / `allowedPaymentStatuses()` in `order.types.ts`): unpaid→paid,
  paid→unpaid|refunded, refunded→paid; a cancelled order cannot be marked paid (INVALID_TRANSITION).
- Validation: `page` ≤ 10,000; `from`/`to` must be real calendar dates; URLs reject protocol-relative `//` and `/\`.
- Login: per (IP, email) failure throttle (5 per 15 min → 429) + account lock that a client without recent failures
  can bypass with the correct password (`authenticate(input, now, { allowWhileLocked })`).
- `clientIp()` trusts `x-nf-client-connection-ip`, else the right-most `X-Forwarded-For` hop.
- `safeAdminRedirect()` in `@/lib/utils` normalises and validates the post-login `next` parameter.

