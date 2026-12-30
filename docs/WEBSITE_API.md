# VELOC website ↔ backend API: Blogs and Contact form

Integration brief for the VELOC marketing website (https://veloc-website-green.vercel.app).
Scope: **only** these two things. Do not touch any other page, API or form.

1. **Blogs** (`/insights`, `/insights/[slug]`): replace the hard-coded blog data with data from the API. Keep the design exactly as it is.
2. **Contact form**: it already works and already sends emails through the website's own backend code. **Keep all of that exactly as it is.** Only *add* one extra step on the server: after the existing handling, also send the same submission to `POST /leads` so it is saved in the admin panel. Do not change the form's fields, the data it sends, its validation, its messages or its email sending.

---

## 1. Basics

| | |
|---|---|
| Base URL | `https://veloc-be-psi.vercel.app/api/v1` |
| Format | JSON in, JSON out (`Content-Type: application/json`) |
| Blog endpoints | Public, no auth. Responses carry `Cache-Control: public, max-age=0, s-maxage=10, stale-while-revalidate=30`, so admin changes show within seconds |
| Contact endpoint | Needs header `x-api-key: <LEADS_API_KEY>`. **Call it only from server code**, never from the browser |

Environment variables to add to the website (Vercel → Settings → Environment Variables, and `.env.local`):

```bash
VELOC_API_URL=https://veloc-be-psi.vercel.app   # no trailing slash, no /api/v1
LEADS_API_KEY=<same value as LEADS_API_KEY on the backend>   # server-only: never prefix with NEXT_PUBLIC_
```

### Response envelope (every endpoint)

```jsonc
// success
{ "data": <object | array>, "meta": { "page": 1, "limit": 12, "total": 5, "totalPages": 1 } } // meta only on lists

// error
{ "error": { "code": "VALIDATION_ERROR", "message": "…", "details": { "fields": { "email": "Email is not valid" } } } }
```

`details.fields` is present only on validation errors (HTTP 422).

---

## 2. Blogs

The admin panel calls them "Blogs"; the API and the website URLs call them **insights**.
Only **live** posts are returned: status `published`, or `scheduled` with `publishedAt` in the past.
Drafts never appear.

### 2.1 List posts: `GET /insights`

Query parameters (all optional):

| Param | Type | Default | Notes |
|---|---|---|---|
| `page` | int ≥ 1 | `1` | |
| `limit` | int 1–50 | `12` | |
| `category` | string | – | Exact match, one of: `Health Tech`, `Teams & Hiring`, `Legal Tech`, `Startups`, `Artificial Intelligence`, `Web Development`, `Mobile` (URL-encode it, e.g. `Teams%20%26%20Hiring`). Any other value → 422 |
| `tag` | string | – | Posts whose `tags` contain this value |
| `featured` | `true` / `false` | – | |
| `q` | string | – | Text search over title, excerpt, etc. |

Order: newest first (`publishedAt` desc).

Response (list items have **no `body`**):

```json
{
  "data": [
    {
      "id": "04c36a30-6ae2-4a7a-958d-2edf864878cd",
      "title": "Healthcare Software Development: A Practical Guide for US Health-Tech Teams",
      "slug": "healthcare-software-development-guide-us-health-tech",
      "category": "Health Tech",
      "excerpt": "Building software that touches patient data means planning for HIPAA…",
      "coverImage": "",
      "author": "VELOC Team",
      "publishedAt": "2026-12-19T12:00:00.000Z",
      "readTime": 8,
      "tags": ["Health Tech"],
      "featured": true,
      "status": "published",
      "seoTitle": "Healthcare Software Development Guide for US Teams",
      "seoDescription": "A practical guide to healthcare software development in the USA…",
      "createdAt": "2026-12-22T12:25:10.841Z",
      "updatedAt": "2026-12-22T12:25:10.841Z"
    }
  ],
  "meta": { "page": 1, "limit": 12, "total": 5, "totalPages": 1 }
}
```

### 2.2 Categories with counts: `GET /insights/categories`

For category filter chips. Only categories that have live posts, most posts first.

```json
{ "data": [ { "category": "Health Tech", "count": 2 }, { "category": "Startups", "count": 1 } ] }
```

### 2.3 Single post: `GET /insights/:slug`

Returns every list field **plus** `body` and `related` (up to 3 other live posts in the same category, card shape without `body`).
Unknown or unpublished slug → **404** `{ "error": { "code": "NOT_FOUND", … } }`: render the site's 404 page (`notFound()` in Next.js).

```json
{
  "data": {
    "id": "…", "title": "…", "slug": "…", "category": "Health Tech", "excerpt": "…",
    "body": "Lead paragraph\n\nSecond intro paragraph\n\n## Section heading\n\nA paragraph.\n\n- A bullet point\n- Another bullet point",
    "coverImage": "https://…", "author": "VELOC Team", "publishedAt": "2026-12-19T12:00:00.000Z",
    "readTime": 8, "tags": ["Health Tech"], "featured": true, "status": "published",
    "seoTitle": "…", "seoDescription": "…", "createdAt": "…", "updatedAt": "…",
    "related": [ { "slug": "…", "title": "…", "excerpt": "…", "category": "…", "coverImage": "…", "publishedAt": "…", "readTime": 5 } ]
  }
}
```

### 2.4 Field notes

| Field | Meaning / how to use |
|---|---|
| `slug` | URL segment: `/insights/{slug}` |
| `publishedAt` | ISO 8601 UTC timestamp. Format for display, e.g. `new Date(v).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })` |
| `readTime` | Minutes (integer): show as `8 min read` |
| `coverImage` | Absolute URL, or `""`: keep the site's current fallback/placeholder when empty |
| `seoTitle` / `seoDescription` | May be `""`: fall back to `title` / `excerpt` in `generateMetadata` |
| `featured` | Use for the highlighted/hero post on the listing page |
| `body` | Markdown in **one fixed shape** (below): plain text plus inline links |

**`body` format.** The admin editor always saves this exact structure, matching the website's article layout:

```
Lead paragraph (the first paragraph is the large intro "lead")

Second intro paragraph

## Section heading

A paragraph.

Another paragraph.

- A bullet point
- Another bullet point

## Next section heading
…
```

- Blocks are separated by a blank line.
- Paragraphs before the first `## ` are the **intro**. The first intro paragraph is the lead.
- Each `## Heading` starts a **section**: its paragraphs, then its bullet list (`- ` lines).
- Paragraphs and bullet points may contain **inline links** to site pages: `[web development](/services/web-development)`. Render them as links (see below). Headings never contain links.
- No bold or images: everything else is plain text.

Parser that maps it to the site's existing layout:

```ts
export type ArticleSection = { heading: string; paragraphs: string[]; bullets: string[] };
export type Article = { intro: string[]; sections: ArticleSection[] };

export function parseArticle(md: string): Article {
  const article: Article = { intro: [], sections: [] };
  let current: ArticleSection | null = null;
  for (const block of md.replace(/\r\n/g, "\n").split(/\n\s*\n/)) {
    const text = block.trim();
    if (!text) continue;
    if (text.startsWith("## ")) {
      current = { heading: text.slice(3).trim(), paragraphs: [], bullets: [] };
      article.sections.push(current);
      continue;
    }
    const lines = text.split("\n");
    if (lines.every((l) => /^\s*[-*•]\s+/.test(l))) {
      const items = lines.map((l) => l.replace(/^\s*[-*•]\s+/, "").trim());
      (current ? current.bullets : article.intro).push(...items);
      continue;
    }
    const paragraph = lines.join(" ").trim();
    (current ? current.paragraphs : article.intro).push(paragraph);
  }
  return article;
}
```

**Inline links.** Articles link to the site's service pages (`/services/...`, `/staff-augmentation`, `/health-tech`, `/law-firm`, `/hippa`, `/contact`). Render each paragraph and bullet through this helper instead of printing the string, or the raw `[text](/path)` will show:

```tsx
import Link from "next/link";
import type { ReactNode } from "react";

const LINK = /\[([^\]\n]+)\]\(([^()\s]+)\)/g;

/** Paragraph or bullet text with its [text](url) links rendered. */
export function RichText({ text }: { text: string }) {
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(LINK)) {
    const [raw, label, href] = m;
    out.push(text.slice(last, m.index));
    out.push(
      href.startsWith("/")
        ? <Link key={m.index} href={href} className="font-semibold text-[#4230c4] underline underline-offset-4">{label}</Link>
        : <a key={m.index} href={href} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#4230c4] underline underline-offset-4">{label}</a>,
    );
    last = m.index + raw.length;
  }
  out.push(text.slice(last));
  return <>{out}</>;
}

// <p>{paragraph}</p>  →  <p><RichText text={paragraph} /></p>
```

For text that must stay plain (meta descriptions, JSON-LD, the table of contents) strip links with `text.replace(LINK, "$1")`.

### 2.5 Next.js (App Router) fetching example

```ts
// lib/veloc-api.ts (server only)
const API = `${process.env.VELOC_API_URL}/api/v1`;

export async function getPosts(params: Record<string, string | number> = {}) {
  const qs = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]));
  const res = await fetch(`${API}/insights?${qs}`, { next: { revalidate: 10 } });
  if (!res.ok) throw new Error(`Blog list failed: ${res.status}`);
  return (await res.json()) as { data: Post[]; meta: { page: number; limit: number; total: number; totalPages: number } };
}

export async function getPost(slug: string) {
  const res = await fetch(`${API}/insights/${encodeURIComponent(slug)}`, { next: { revalidate: 10 } });
  if (res.status === 404) return null; // → notFound()
  if (!res.ok) throw new Error(`Blog post failed: ${res.status}`);
  return ((await res.json()) as { data: Post & { body: string; related: Post[] } }).data;
}

export async function getCategories() {
  const res = await fetch(`${API}/insights/categories`, { next: { revalidate: 60 } });
  if (!res.ok) return [];
  return ((await res.json()) as { data: { category: string; count: number }[] }).data;
}
```

- `revalidate: 10` makes new or edited posts show up within about 10 seconds without a redeploy. Do not raise it: the backend already lets the CDN absorb traffic.
- For `generateStaticParams`, page through `GET /insights?limit=50&page=N` until `page === meta.totalPages`, and set `export const dynamicParams = true` so posts published later still render.
- If a cover image uses `next/image`, add the image host (the backend domain, e.g. `veloc-be-psi.vercel.app`) to `images.remotePatterns`, or use a plain `<img>`.

---

## 3. Contact form: add lead saving (keep everything that exists)

The contact form already works: the browser posts to a route on the website, and that route sends
the email. **Do not change any of it.** The only change is to add a call to `POST /leads` inside that
existing server-side handler, so every enquiry is also stored and shows up in the admin panel under
**Contact leads**.

Rules for this change:

- Do **not** change the form UI, its fields, field names, validation, success/error messages or the email sending.
- Do **not** rename or reshape the form data. Send the **same body the route already receives** and add only `form: "contact"` (and optionally `sourceUrl`). The backend understands the website's existing field names (see the aliases in 3.1).
- The lead call must **never break the form**. If the backend is down, slow, or returns an error, the visitor still gets the same result as today. Log the error and move on.
- Call it **only on the server** (the existing route or server action), because it needs the secret `LEADS_API_KEY`. Never from browser code.

### 3.1 Endpoint: `POST /leads`

Headers:

```
Content-Type: application/json
x-api-key: <LEADS_API_KEY>
```

Body:

| Field | Required | Max length | Notes |
|---|---|---|---|
| `form` | **yes** | – | Always `"contact"` for the contact page |
| `name` | **yes** | 120 | Also accepted as `fullName` |
| `email` | **yes** | 200 | Must be a valid email. Also accepted as `workEmail` |
| `phone` | **yes** | 40 | Digits, spaces, `+ - ( )`; at least 10 digits. Also `phoneNo`, `phoneNumber` |
| `company` | no | 100 | Also `companyName` |
| `service` | **yes** | 120 | An option of the form's Service dropdown (see below) |
| `subject` | **yes** | 200 | At least 3 characters |
| `message` | **yes** | 1000 | 10–1000 characters (other forms: optional, up to 5000). Also `helpWith`, `additionalInfo`, `requirements` |
| `budget` | no | 80 | Not on the contact form; used by other forms |
| `stage` | no | 200 | Also `whereAreYou` |
| `sourceUrl` | no | 200 | Page path the form was sent from, e.g. `"/contact"` |
| `website` | no | – | Honeypot: if the form already has a hidden `website` field, its value is passed through automatically. Do **not** add new fields for this |

Unknown extra fields are ignored. Strings are trimmed; the email is stored in lowercase.

These are the contact form's own validation rules (`app/contact/ContactClient.js`), with the same error messages, so a submission that passed the form is always accepted. Other forms (`dedicated-developer`, `hipaa-review`) only require `name` and `email`.

Service options, in the dropdown's order: Web Development, Mobile App Development, Backend Development, Artificial Intelligence, UI/UX Design, Shopify Development, Blockchain Development, Dedicated Teams & Developers, Healthcare Software, HIPAA Compliance Review, Law Firm Automation, Other. Another value is still accepted and stored as sent.

Responses:

| Status | Body | Meaning |
|---|---|---|
| **201** | `{ "data": { "id": "<uuid>" } }` | Saved |
| **202** | `{ "data": { "accepted": true } }` | Honeypot caught a bot, nothing saved |
| **422** | `{ "error": { "code": "VALIDATION_ERROR", "details": { "fields": { "email": "Email is not valid" } } } }` | Data not accepted, log it |
| **429** | `{ "error": { "code": "RATE_LIMITED", … } }` | Too many submissions, log it |
| **401** | Invalid/missing `x-api-key` | Configuration problem, log it |
| 5xx | – | Backend problem, log it |

In every case the visitor sees whatever the website shows **today**: the lead response never changes what the visitor sees.

Each saved submission appears instantly in the admin panel under **Contact leads**.

### 3.2 What to add to the existing handler

Find the website's current contact-form handler (e.g. `app/api/contact/route.ts`, or the server action the form calls).
Leave its code as it is and add the helper below, called with the **same body** the handler already received.

```ts
// lib/save-lead.ts (server only)
/** Also stores the contact enquiry in the VELOC admin. Never throws: the form must keep working if this fails. */
export async function saveLead(formData: Record<string, unknown>, userAgent = "") {
  const url = process.env.VELOC_API_URL;
  const key = process.env.LEADS_API_KEY;
  if (!url || !key) return console.warn("saveLead skipped: VELOC_API_URL or LEADS_API_KEY not set");
  try {
    const res = await fetch(`${url}/api/v1/leads`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": key, "User-Agent": userAgent },
      body: JSON.stringify({ ...formData, form: "contact", sourceUrl: "/contact" }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) console.error("saveLead failed", res.status, await res.text().catch(() => ""));
  } catch (err) {
    console.error("saveLead error", err);
  }
}
```

Inside the existing handler, after it has read the body and **before it returns its response** (on serverless hosting, work started after the response is sent may be cut off):

```ts
// existing code: const body = await req.json(); … validation … send email …
await saveLead(body, req.headers.get("user-agent") ?? ""); // ← the only added line (plus the import)
// existing code: return the same response as before
```

- `saveLead` never throws and gives up after 8 seconds, so the existing response, messages and email are unaffected.
- To avoid adding that wait to the visitor's request, run it alongside the email: `await Promise.all([sendEmailExisting(...), saveLead(body, ua)])`. Keep the existing email call and its error handling exactly as written.
- If the existing handler rejects a submission (its own validation fails), do not call `saveLead` for it.
- **Field names:** first check the body the existing form sends. If its names are already in the table in 3.1 (`name`/`fullName`, `email`/`workEmail`, `message`/`helpWith`, …), pass it unchanged. If a field uses another name (for example `fullname` or `msg`), map it **only inside `saveLead`**, e.g. `{ ...formData, name: formData.fullname, message: formData.msg, form: "contact" }`. Never rename anything in the form itself.

### 3.3 Quick test (from a terminal)

```bash
curl -X POST https://veloc-be-psi.vercel.app/api/v1/leads \
  -H "Content-Type: application/json" -H "x-api-key: $LEADS_API_KEY" \
  -d '{"form":"contact","name":"Test User","email":"test@example.com","phone":"+1 415 555 0134","service":"Other","subject":"API test","message":"Testing the lead API."}'
# → 201 {"data":{"id":"…"}}. Delete the test lead from the admin afterwards.
```

After integrating: submit the real contact form once. The email should arrive as before **and** the enquiry should appear in the admin under **Contact leads**.

---

## 4. Checklist for the integration

- [ ] `VELOC_API_URL` and `LEADS_API_KEY` set in the website's Vercel project and `.env.local` (key **without** `NEXT_PUBLIC_`)
- [ ] `/insights` lists posts from `GET /insights` (category chips from `/insights/categories`, pagination from `meta`)
- [ ] `/insights/[slug]` renders `GET /insights/:slug`: `body` parsed with `parseArticle`, `related` posts, `notFound()` on 404, metadata from `seoTitle`/`seoDescription` with fallbacks
- [ ] Hard-coded blog data removed; the existing design is unchanged
- [ ] Contact form: existing UI, fields, validation, messages and email sending **unchanged**
- [ ] The existing server handler also calls `saveLead(body)` → `POST /leads` with `form: "contact"`; a failure there is only logged and never changes what the visitor sees
- [ ] The test submission shows up in the admin under **Contact leads**
