# رواج · Rawaj Commerce

A multi-supplier e-commerce platform for Bahrain and the GCC. One catalogue combines three revenue models:

- **Dropshipping:** paid on the store, then the order is forwarded to the supplier automatically.
- **Affiliate:** the customer is redirected to the original store through a tracked link, and the store earns commission.
- **Price comparison:** several offers for the same product, sorted by total price.

> Arabic operations and admin guide: [`docs/دليل-التشغيل.md`](docs/دليل-التشغيل.md) · Railway deploy (Arabic): [`docs/النشر-على-Railway.md`](docs/النشر-على-Railway.md) · REST API: [`docs/API.md`](docs/API.md)

## Stack

- **App:** Next.js 15 (App Router) and React 19, TypeScript strict, Tailwind.
- **Data:** PostgreSQL 16 with Prisma.
- **Background work:** Redis 7 with a BullMQ worker. An HTTP cron fallback exists for hosts without a worker.
- **AI:** OpenAI, used for rewriting, translation, SEO, research, pricing, campaigns, reports and support.
  Without a key, rule-based fallbacks take over and are labelled as such.
- **Payments:** Stripe (cards, Apple Pay and Google Pay); Tap (BENEFIT, BenefitPay, cards and Apple Pay); PayPal.
  All payments use hosted checkout, so no card data touches the server.
- **Delivery:** PWA, Docker, and standalone output.

## Quick start (local)

```bash
cp .env.example .env            # fill DATABASE_URL, REDIS_URL, AUTH_SECRET, ENCRYPTION_KEY
npm ci
npx prisma migrate deploy
SEED_ADMIN_EMAIL=you@example.com SEED_ADMIN_PASSWORD='a-long-password' npm run db:seed
npm run dev                     # http://localhost:3000  (admin: /admin)
npm run worker                  # in a 2nd terminal: sync, tracking, FX, alerts, AI reports
```

## Production (Docker)

```bash
cp .env.example .env                                  # fill every secret
docker compose --profile tools run --rm migrate       # migrations + reference data
docker compose up -d --build                          # web, worker, postgres, redis, backup
```

Put a TLS reverse proxy (Caddy, Nginx or a cloud load balancer) in front of `web:3000`.

Backups are written to `./backups` daily by `scripts/backup.sh`. Copy them off the server.

## Checks

```bash
npm run typecheck && npm run lint && npm test && npm run build
```

## Honesty rules built into the code

- **No claimed connections:** a supplier is marked **CONNECTED** only after a live `testConnection()` call to its official API succeeds.
  Import and sync refuse to run against unconnected suppliers.
- **Demo data is isolated:**
  - The *Sandbox* supplier and its products are flagged `isDemo` and carry a `[DEMO]` label.
  - They are hidden from the store, feeds, sitemap and checkout once **Demo mode** is turned off in settings.
- **No fake metrics:** the dashboard shows only recorded orders, clicks, commissions and spend.
- **Server-side pricing:** cart and checkout prices are always recomputed on the server, and the client price is never trusted.
- **Human approval for spending:** campaigns and budget increases need the `campaigns.approve` permission.

## Supplier integrations (official APIs only)

| Supplier | How | Status in code |
|---|---|---|
| CJdropshipping | API v2 (search, product, order, tracking) | Implemented; needs API key |
| AliExpress | Affiliate API (HMAC-SHA256) | Implemented; needs App Key, Secret and tracking ID |
| Amazon | **Creators API** (PA-API 5 is retired) | Implemented; needs Creators API credentials and Associates tag |
| eBay | Browse API (including image search) + EPN | Implemented; needs a Client ID and Secret |
| Walmart | Affiliate API (RSA-signed) | Implemented; needs a Consumer ID and private key |
| Etsy | Open API v3 | Implemented; needs a keystring. Affiliate via Awin |
| Shopify stores | Storefront GraphQL API | Implemented; needs a storefront token from the store owner |
| Noon, SHEIN, Temu, Banggood, Alibaba | No public product API: **affiliate-network product feed** + deeplink template | Feed adapter implemented; needs network approval |
| Any other | Implement `SupplierAdapter` in `src/adapters/` and add it to `registry.ts` | No core changes needed |

## Project layout

```
prisma/            schema, migrations, seed (reference data only), legal templates
src/adapters/      one file per supplier + registry
src/lib/           domain logic (pricing, orders, payments, sync, AI, auth, RBAC, crypto…)
src/app/[locale]/  storefront (ar/en)
src/app/admin/     admin panel (Arabic, RTL)
src/app/api/v1/    public + admin REST API, webhooks, feeds, cron
worker/            BullMQ worker + schedules
tests/             unit tests (pricing, adapters, security)
```
