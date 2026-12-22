# veloc-backend

REST API for the VELOC **website** (published content and form intake) and the **admin panel** (`veloc-admin`: Blogs, Projects, Testimonials, Pricing, FAQs, Contact leads, Dashboard).

**Stack:** Node.js 20+ · TypeScript · Express 5 · PostgreSQL (`pg`, plain SQL) · Zod · Pino · Vitest + Supertest

---

## Quick start

```bash
cp .env.example .env          # then set DATABASE_URL, JWT_SECRET, LEADS_API_KEY
npm install
npm run db:setup              # create the database, run migrations, seed content + owner account
npm run dev                   # http://localhost:4000
```

In development, the seed creates the owner account **owner@veloc.in / veloc@2026** (the same as the admin's demo sign-in) and 10 sample leads. Set `ADMIN_PASSWORD` to choose a different password. `ADMIN_PASSWORD` is required in production.

| Script | What it does |
| --- | --- |
| `npm run dev` | Starts the API with hot reload (reads `.env`) |
| `npm run build` / `npm start` | Compiles to `dist/` / runs the compiled server |
| `npm run db:create` | Creates the database named in `DATABASE_URL` if it does not exist |
| `npm run db:migrate` | Applies pending SQL migrations |
| `npm run db:seed` | Seeds empty tables and creates the first owner (safe to re-run) |
| `npm run db:reset` | Drops and rebuilds everything (development only) |
| `npm run leads:test -- you@example.com` | Creates one test lead per form (contact, dev, hipaa) with your email through `POST /leads` (API must be running) |
| `npm run mail:test -- you@example.com` | Checks the SMTP login in `.env` and sends a test email |
| `npm run db:sync-insights` | Fills the 5 website articles in an existing database (by slug) |
| `npm run db:sync-projects` | Fills the 15 project case studies in an existing database (by slug; run after migration `003`) |
| `npm test` | Unit + integration tests against a separate `<db>_test` database |
| `npm run check` | Runs typecheck, lint and tests |

---

## Project structure

```
src/
├── server.ts                 # bootstrap, DB check, graceful shutdown
├── app.ts                    # Express app: security, CORS, logging, routes, errors
├── routes.ts                 # mounts every public and /admin router
├── config/
│   ├── env.ts                # validated environment (refuses to boot if invalid)
│   ├── logger.ts             # pino (pretty in dev, JSON in prod, secrets redacted)
│   └── constants.ts          # domain enums shared with the admin panel
├── database/
│   ├── pool.ts               # pg pool, query + transaction helpers
│   ├── migrator.ts           # forward-only SQL migrations (checksums, advisory lock)
│   ├── migrations/*.sql
│   ├── seeds/                # idempotent seed data (content taken from the live site)
│   └── cli/                  # create-db, migrate, seed, reset
├── shared/
│   ├── crud/                 # generic repository/service/router for content collections
│   ├── errors/               # AppError + factories
│   ├── http/                 # response envelope, zod helpers, request validation
│   ├── middleware/           # error handler, rate limits, API key
│   ├── mail/                 # Nodemailer SMTP mailer (outbox files in development)
│   ├── storage/              # file storage driver (local disk; swap for S3/R2)
│   └── utils/                # SQL WHERE builder, pagination, strings
└── modules/                  # one folder per feature: types · schema · repository · service · routes
    ├── auth/  projects/  testimonials/  insights/  faqs/  pricing/
    ├── leads/  (intake mapping, reply email rendering)
    ├── dashboard/  uploads/  health/
tests/
├── unit/                     # pure logic (lead intake, SQL builder)
└── integration/              # HTTP tests against a real Postgres test database
```

**Adding a collection:** create `modules/<name>/` with a `types`, a zod `schema`, a `repository` (`createRepository({...})`), and `routes` (`createAdminCrudRouter(...)` plus any public endpoints). Then add a migration and mount the routers in `routes.ts`.

---

## API

Base path: `/api/v1`. Every response uses the same envelope:

```jsonc
{ "data": ..., "meta": { "page": 1, "limit": 20, "total": 57, "totalPages": 3 } }   // success (meta on lists)
{ "error": { "code": "VALIDATION_ERROR", "message": "Validation failed",
             "details": { "fields": { "title": "Title is required" } } } }      // failure
```

Error codes: `BAD_REQUEST` 400 · `INVALID_JSON` 400 · `UNAUTHORIZED` 401 · `FORBIDDEN` 403 · `NOT_FOUND` 404 · `CONFLICT` 409 (e.g. duplicate slug) · `PAYLOAD_TOO_LARGE` 413 · `VALIDATION_ERROR` 422 · `RATE_LIMITED` 429 · `UPSTREAM_ERROR` 502 · `SERVICE_UNAVAILABLE` 503.

### Public (website): published content only, cacheable

| Method | Path | Query |
| --- | --- | --- |
| GET | `/projects` | `type` (Web App, Mobile App, UI/UX, AI, Blockchain, Shopify), `service`, `featured`, `page`, `limit` |
| GET | `/projects/:slug` | The case study plus `related` (3) and `next` ("Up Next": the following project in display order, wrapping) |
| GET | `/testimonials` | `showOn` (home, our-work, staff-augmentation, health-tech, law-firm), `limit` |
| GET | `/insights` | `category`, `tag`, `featured`, `q`, `page`, `limit`. Cards (no `body`) |
| GET | `/insights/categories` | Live categories with counts |
| GET | `/insights/:slug` | Full article plus `related` (same category) |
| GET | `/faqs` | `pageSlug` (staff-augmentation, health-tech, law-firm, services, general) |
| GET | `/pricing` | `pageSlug` (staff-augmentation, health-tech, law-firm) |
| POST | `/leads` | Form intake. Header `x-api-key: <LEADS_API_KEY>`. Rate limited |

Scheduled articles go live at their `publishedAt` time (an ISO timestamp, to the minute; migration `002`). An article is visible when its status is `published`, or `scheduled` and its time has passed, so visitors see it at the exact minute. A scheduler in the API process (`insights.scheduler.ts`, every 60 s) then switches due posts to `published` so the admin shows their real state. Public responses are cached for up to 5 minutes, so a post can take that long to appear on the website.

**Projects** carry everything the `/projects/[slug]` page shows (migration `003`):

| Field | On the page |
| --- | --- |
| `title`, `tagline`, `thumbnail`, `types` | Our Work / Selected Work card (first type = badge) |
| `headline`, `summary` | Page heading and the paragraph under it (the heading repeats above the overview) |
| `year`, `client`, `category`, `label` | Date / Client / Industry / Category boxes (empty ones are hidden) |
| `heroVideo` | Video under the header (the thumbnail when empty) |
| `overview` (`string[]`) | Paragraphs in the dark section |
| `category`, `label`, `services`, `technologies` | Industry / Product type / Services / Technology facts |
| `challenge`, `delivered` | "Client Requirements" / "Our Solution" |
| `features` (`{ title, description }[]`) | "Key Features We Developed", numbered 01, 02, … |
| `liveUrl` | "Visit live project" button (hidden when empty) |
| `gallery` (`{ src, alt }[]`) | Two-column gallery |
| `seoTitle`, `seoDescription` | Page title (the site adds " \| VELOC") and meta description |

**Lead intake** accepts each website form's own field names, so the website's server can forward its request body unchanged:

```jsonc
POST /api/v1/leads
x-api-key: <LEADS_API_KEY>
{ "form": "contact", "name": "Jane", "email": "jane@acme.com", "phoneNo": "+1…", "subject": "…", "message": "…", "service": "Web Development" }
// form: contact | dedicated-developer | hipaa-review (aliases: hippa-review, dedicated-developers…)
// dedicated-developer also takes teamType, teamLevel, pricing, focusArea, role, tech, developerLevel,
//   minPrice, maxPrice, startWindow, duration, hoursPerMonth, budget, skills
// hipaa-review takes fullName, workEmail, companyName, whereAreYou, helpWith
// A filled hidden "website" field (honeypot) returns 202 and nothing is stored.
→ 201 { "data": { "id": "…" } }
```

### Auth

| Method | Path | Notes |
| --- | --- | --- |
| POST | `/auth/login` | `{ email, password }` → sets the HttpOnly `veloc_admin_session` cookie and returns `{ user, token, expiresAt }` |
| POST | `/auth/logout` | Clears the cookie. Add `?everywhere=true` to revoke every session |
| GET | `/auth/me` | The signed-in user |
| PATCH | `/auth/password` | `{ currentPassword, newPassword }`. Revokes other sessions |

The admin API accepts the cookie (browser) or `Authorization: Bearer <token>` (server-side calls, e.g. from Next.js route handlers). Sessions are JWTs (HS256, 8 h by default) re-checked against the database on every request, so deactivating a user or changing a password takes effect immediately.

**Roles:** `viewer` can read · `editor` can also manage content, update leads, send replies and upload images · `admin` can also delete leads · `owner` has every permission.

### Admin (`/admin/*`, signed in)

Every content collection (`projects`, `testimonials`, `insights`, `faqs`, `pricing`) has the same endpoints:

| Method | Path | |
| --- | --- | --- |
| GET | `/admin/<collection>` | `page`, `limit` (≤ 500), `q`, `sort` (`title`, `-createdAt`…), `status` + collection filters |
| GET | `/admin/<collection>/:id` | |
| POST | `/admin/<collection>` | Create. Missing fields get defaults. The slug is derived from the title when it is omitted |
| PATCH | `/admin/<collection>/:id` | Partial update |
| DELETE | `/admin/<collection>/:id` | → 204 |
| POST | `/admin/<collection>/bulk-delete` | `{ ids: [...] }` |
| POST | `/admin/<collection>/:id/duplicate` | Copy as a draft with a unique slug |
| PUT | `/admin/<collection>/reorder` | `{ ids: [...] }` in the new order (projects, testimonials, faqs, pricing) |

Collection filters: projects `type`, `service`, `featured` · testimonials `showOn` · insights `category`, `featured` · faqs/pricing `pageSlug`.

| Method | Path | |
| --- | --- | --- |
| GET | `/admin/leads` | `status`, `type`, `assignee`, `from`/`to` (YYYY-MM-DD), `q`, `sort`, `page`, `limit` |
| GET | `/admin/leads/:id` | Includes `details[]` and `replies[]` |
| PATCH | `/admin/leads/:id` | `{ status?, notes?, assignee? }`. Submitted data is read-only |
| DELETE | `/admin/leads/:id` · POST `/admin/leads/bulk-delete` | admin+ |
| POST | `/admin/leads/:id/reply/preview` | `{ subject, message, includeSummary, cta, templateId }` → `{ subject, html, text }` |
| POST | `/admin/leads/:id/reply` | Sends the email (Nodemailer, SMTP settings in `.env`) and logs it. The first reply moves a `new` lead to `contacted`. Without `SMTP_HOST`, development saves it to `storage/outbox/` |
| GET | `/admin/dashboard` | Content counts by status, lead totals by status/type, 30-day daily series, recent leads |
| POST | `/admin/uploads` | `multipart/form-data`, field `file` (JPG/PNG/WebP/GIF/AVIF, ≤ `UPLOAD_MAX_MB`) → `{ url, key, size, mimeType }` |
| POST | `/admin/uploads/video` | `multipart/form-data`, field `file` (MP4/WebM, ≤ `UPLOAD_VIDEO_MAX_MB`, default 50) → `{ url, key, size, mimeType }` |
| GET | `/admin/uploads/config` | `{ mode: "direct" \| "server", maxImageMb, maxVideoMb }`: `direct` when `BLOB_READ_WRITE_TOKEN` is set |
| POST | `/admin/uploads/client` | Vercel Blob client-upload token (`@vercel/blob/client` `upload()`); editor+, images/videos under `uploads/` only |

API field names match the admin panel's types (`src/lib/types.ts`), e.g. `order`, `showOn`, `ctaLink`, `publishedAt` ("YYYY-MM-DD").

### Health

`GET /health` (liveness) · `GET /health/ready` (checks the database; use it for load-balancer readiness)

---

## Connecting the apps

**Admin panel:** already connected. `veloc-admin` proxies `/api/v1/*` to this API through a Next.js rewrite (`VELOC_API_URL`, default `http://localhost:4000`), so the session cookie is first-party for the admin domain. Its `src/lib/store.ts` loads every collection from `/admin/*` and calls the API for each change. In production, set `VELOC_API_URL` on the admin and add the admin's origin to `CORS_ORIGINS` here (the CSRF origin check uses it). The admin's old `POST /api/leads` still works: it forwards to `POST /api/v1/leads`.

**Website:** read content from the public endpoints. Have the website's form handlers forward submissions server-side to `POST /api/v1/leads` with the `x-api-key` header, and never expose the key to the browser.

---

## Security and operations

- Helmet headers, a CORS allow-list, a 1 MB JSON body limit, and gzip compression.
- Rate limits: 300 requests/min per IP overall, 10 failed logins per 15 min, and 20 lead submissions/min. The store is in memory, so use a shared store such as Redis when running several instances.
- CSRF: state-changing requests made with the session cookie must come from an allowed origin. Bearer requests are exempt.
- Passwords are hashed with bcrypt (12 rounds). Login responses take the same time whether or not the email exists.
- All SQL is parameterised. Column names come only from code.
- Uploads are type-checked from the file's own bytes. SVG is refused because it can carry scripts. Files are served with `nosniff`.
- Every response carries `X-Request-Id`. Logs are structured JSON in production, with credentials redacted.
- Graceful shutdown on SIGTERM/SIGINT (drains connections, closes the pool).
- Migrations are forward-only and checksummed (an applied migration that was edited fails loudly). An advisory lock lets several replicas start at once.

**Docker:** `docker compose up --build` starts Postgres and the API. The image applies migrations on start. Seed once with `docker compose exec api npm run seed:prod`.

**Uploads on serverless or multiple instances:** the local disk driver (`shared/storage/storage.ts`) needs a persistent volume. For Vercel-style hosting or several replicas, implement `StorageDriver` for S3/R2.
