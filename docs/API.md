# Rawaj REST API (v1)

Base URL: `{APP_URL}/api/v1`. All bodies are JSON.

Every JSON response has one of two shapes:

```json
{ "ok": true,  "data": ... }
{ "ok": false, "error": "human readable message (Arabic)" }
```

Status codes:
- `400` validation error
- `401` not signed in
- `403` missing permission, or a cross-origin request
- `429` rate limited

## Authentication

| Client | How |
|---|---|
| **Browser (store and admin)** | `POST /auth/login` sets an httpOnly cookie `rw_session`. Mutating requests must be same-origin (CSRF check). |
| **Mobile and API clients** | Send `X-Client: app` to `POST /auth/login`. The response includes `data.token`. Send it on every later request as `Authorization: Bearer <token>`. Tokens last 30 days, and `POST /auth/logout` revokes them. |

If an account has 2FA, login returns `needsMfa: true`. Then call `POST /auth/mfa/verify {code}` with the same session before anything else.

Staff endpoints (`/admin/*`) also need the permission listed in the table below. When `REQUIRE_STAFF_2FA=true`, they also need 2FA enabled.

## Public / customer endpoints

| Method | Path | Body or query | Notes |
|---|---|---|---|
| GET | `/health` | | DB and Redis status |
| POST | `/auth/register` | `{name, email, password, locale}` | Creates a customer and signs in |
| POST | `/auth/login` | `{email, password}` | Rate-limited; 5 failures lock the account |
| POST | `/auth/logout` | | |
| GET | `/auth/me` | | Current user and permissions, or `null` |
| GET POST DELETE | `/auth/mfa/setup` | POST `{secret, code}`, DELETE `{code}` | TOTP 2FA (otpauth URI and QR) |
| POST | `/auth/mfa/verify` | `{code}` | Completes a 2FA login |
| GET | `/products` | `q, category, preset=deals\|best\|trending\|new\|compare, sort, page, currency, locale, country` | Prices are converted on the server |
| GET | `/products/{slug}` | `currency, locale, country` | Product and all offers, each with `buyUrl` (affiliate) or cart eligibility (dropship) |
| GET | `/categories` | | |
| POST | `/prefs` | `{country?, currency?, locale?}` | Stored in cookies |
| GET POST | `/cart` | POST `{offerId, variantId?, quantity}` | **Prices are always recomputed on the server.** Client prices are ignored. |
| PATCH DELETE | `/cart/{itemId}` | PATCH `{quantity}` | |
| POST | `/cart/coupon` | `{code}` (empty string removes it) | |
| POST | `/checkout` | `{address, email, provider: stripe\|tap\|paypal, locale, currency}` | Creates the order and returns a hosted payment URL. Dropship items only. |
| POST | `/track` | `{number, email}` | Order status and tracking |
| POST | `/returns` | `{orderId, reason, details?}` | Must be signed in and within the return window |
| POST | `/wishlist` | `{productId}` | Toggles the item; must be signed in |
| POST | `/alerts` | `{productId, email, currency, targetPrice?}` | Price-drop alert |
| POST | `/reviews` | `{productId, rating, body?, authorName}` | Held for moderation |
| POST | `/newsletter` | `{email, locale}` | Records explicit consent (single opt-in; subscribers export from Reports) |
| GET POST | `/push/subscribe` | Web Push subscription | GET returns the VAPID public key |
| POST | `/support/chat` | `{locale, messages[]}` | AI support. Answers only from store data and policies. |
| POST | `/search/image` | multipart `image` | Image to query (AI), plus eBay image search if connected |
| POST | `/analytics/pageview` | `{path, referrer?}` | Only sent after cookie consent |
| GET | `/go/{offerId}` (outside `/api`) | | Logs an affiliate click, then 302s to the store with `subid=clickId` |

## Feeds

- `GET /feeds/google-merchant?currency=BHD&locale=ar`: Google Merchant Center RSS. Includes published, in-stock, non-demo products.
- `GET /feeds/meta?currency=BHD`: Meta (Facebook and Instagram) catalogue CSV.
- `GET /sitemap.xml`, `GET /robots.txt`.

## Webhooks (server-to-server)

| Path | Verification |
|---|---|
| `POST /webhooks/stripe` | `Stripe-Signature` with `STRIPE_WEBHOOK_SECRET` |
| `POST /webhooks/tap` | The charge is re-fetched from the Tap API before the order is marked paid |
| `GET/POST /webhooks/affiliate/{network}` | `secret=AFFILIATE_POSTBACK_SECRET` and `tx`. Optional: `sub`/`subid`/`clickref` (the clickId), `amount`, `sale`, `currency`, `status` |

A payment is only accepted after it is verified with the provider. The amount must match the order total, and processing is idempotent.

## Cron fallback

`POST /cron/{job}` with `Authorization: Bearer CRON_SECRET`. Use it only when no worker is running.

Jobs:
- `sync.all`
- `links.check`
- `alerts.price`
- `fx.refresh`
- `order.track`
- `ai.dailyReport`

## Admin endpoints (`/admin/*`)

| Method | Path | Permission |
|---|---|---|
| GET POST | `/admin/suppliers` | suppliers.manage |
| GET PATCH DELETE | `/admin/suppliers/{id}` | suppliers.manage. Secrets are masked on read; sending the masked value keeps the stored one. |
| POST | `/admin/suppliers/{id}/test` | suppliers.manage. Live API check; the only way to reach `CONNECTED`. |
| POST | `/admin/suppliers/{id}/sync` | suppliers.manage |
| GET | `/admin/suppliers/{id}/categories` | import.run |
| POST | `/admin/import/search` | import.run. `{supplierId, keyword?, categoryId?, imageUrl?, mode: search\|best, page, sort?}` |
| POST | `/admin/import/url` | import.run. `{url, publish?}`: detects the supplier from the URL. |
| POST | `/admin/import/bulk` | import.run. `{supplierId, externalIds[]}` or `{urls[]}`, plus `publish`. Queued. |
| POST | `/admin/import/feed` | import.run. `{supplierId}`: imports the whole feed. |
| GET | `/admin/products` | products.manage |
| PATCH DELETE | `/admin/products/{id}` | products.manage |
| POST | `/admin/products/{id}/rewrite` | ai.run. AI rewrite, translation and SEO. |
| POST | `/admin/products/bulk` | products.manage. `{ids[], action: publish\|hide\|archive\|review\|rewrite\|feature\|trending}` |
| PATCH | `/admin/offers/{id}` | products.manage. Margin override or manual price (audited). |
| PATCH | `/admin/orders/{id}` | orders.manage. Status, notes, supplier order and tracking. |
| POST | `/admin/orders/{id}/forward` | orders.manage. Places the order with the supplier API. |
| POST | `/admin/orders/{id}/refund` | orders.refund. Refunds through the payment provider. |
| PATCH | `/admin/returns/{id}` | orders.manage |
| POST | `/admin/commissions/import` | affiliate.manage. CSV from the network. |
| PATCH | `/admin/commissions/{id}` | affiliate.manage |
| POST | `/admin/ai` | ai.run. `{action: research\|prices\|campaigns\|categories\|report, ...}` |
| POST | `/admin/ai/suggestions/{id}` | ai.approve. Campaign suggestions also need campaigns.approve. |
| GET POST | `/admin/campaigns` | marketing.manage |
| PATCH | `/admin/campaigns/{id}` | marketing.manage. Activation and budget increases need **campaigns.approve**. |
| CRUD | `/admin/coupons`, `/admin/pricing-rules`, `/admin/categories`, `/admin/currencies`, `/admin/countries`, `/admin/reviews`, `/admin/ad-spend` | Per resource |
| GET PUT | `/admin/settings` | settings.manage. `{values: {key: value}}` |
| PUT | `/admin/legal` | settings.manage. `{slug, locale, title, content}` |
| POST, PATCH | `/admin/users`, `/admin/users/{id}` | users.manage |
| GET | `/admin/reports?type=orders\|commissions\|clicks\|products\|adspend\|returns\|subscribers&format=csv\|xlsx&from&to` | reports.export. For PDF use `/admin/print/reports`. |
| POST | `/admin/push` | marketing.manage. Sends a push to opted-in subscribers. |
| POST | `/admin/jobs` | suppliers.manage. `{job}`: runs a background job now. |
| POST | `/admin/notifications` | dashboard.view. Marks notifications as read. |

## Roles (`src/lib/rbac.ts`)

| Role | Permissions |
|---|---|
| OWNER | All |
| ADMIN | All except `users.manage` |
| MANAGER | Dashboard, products (manage + publish), import, orders, affiliate, AI run + approve, marketing, reports, support. **No** settings, suppliers, refunds or campaign approval. |
| EDITOR | Dashboard, products, import, AI run |
| SUPPORT | Dashboard, orders, support |
| CUSTOMER | Storefront only |
