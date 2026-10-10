<div align="center">

# Zafé

**Publish and find lost objects and pets in Santa Fe and Paraná metropolitan area, with a magic-link account**

Lost and found platform for Santa Fe and Paraná, Argentina — contact details stay encrypted until a visitor asks for them.

[![Next.js](https://img.shields.io/badge/Next.js-000000?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-087ea4?style=flat-square&logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06b6d4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169e1?style=flat-square&logo=postgresql&logoColor=white)](https://www.postgresql.org)
[![Vercel](https://img.shields.io/badge/Vercel-000000?style=flat-square&logo=vercel&logoColor=white)](https://vercel.com)

[**Agent Guide**](AGENTS.md) · [**Deploy**](DEPLOY.md) · [**API Docs**](http://localhost:3000/docs)

</div>

---

## Quickstart

Six steps: install dependencies, fill the environment file, prepare the database and storage, and open the dev server.

**1. Clone and install**

```bash
# macOS
git clone <your-repo-url> zafe && cd zafe && bun install

# Linux
git clone <your-repo-url> zafe && cd zafe && bun install

# Windows
powershell -c "git clone <your-repo-url> zafe; cd zafe; bun install"
```

**2. Create the environment file**

<details open>
<summary><b>macOS and Linux</b> — copy and edit</summary>

```bash
cp .env.example .env
```

</details>

<details>
<summary><b>Windows</b> — PowerShell</summary>

```powershell
Copy-Item .env.example .env
```

</details>

Generate both crypto keys and paste them into `.env`:

```bash
# macOS and Linux
openssl rand -base64 32

# Windows
powershell -c "[Convert]::ToBase64String((1..32 | ForEach-Object { Get-Random -Maximum 256 }))"
```

Fill every value before starting. The server refuses to boot with a missing or malformed variable.

**3. Start Supabase, which carries the database**

```bash
bun run db:start
bunx prisma migrate deploy
```

Postgres listens on `54322`, the API on `54321`, and everything Supabase sends lands in the
mail catcher on `54324`. One stack, so `auth.users` sits next to `listings` instead of in a second
database that would need its own credentials and its own migrations.

Stop the local stack when you are finished:

```bash
bun run db:stop
```

`migrate deploy` and not `migrate dev`: nothing is deployed, so there is nothing to diff a schema
against. The first migration creates the `extensions` schema and puts PostGIS in it, so the
geometry columns and their spatial indexes are part of the migration rather than a manual step
somebody has to remember.

**4. Start a local object storage server**

```bash
bun run storage:local
```

It prints the exact values for `OBJECT_STORAGE_ENDPOINT`, the keys, the bucket, and
`OBJECT_STORAGE_PUBLIC_BASE_URL`. Copy them into `.env` to exercise the full upload flow with
nothing deployed anywhere. The photo host is not named in the code: `s3rver` serves it while
there is nothing to deploy, and MinIO takes over on a machine of its own by changing six values
in `.env`.

**5. Start the dev server**

```bash
# macOS and Linux
bun run dev

# Windows
powershell -c "bun run dev"
```

**6. Open the app**

Visit **http://localhost:3000** and publish a test listing at **http://localhost:3000/publish**.

> **Note:** Type checking runs through `tsc` with `bun run typecheck`. The production build type checks a second time, so both gates run before a release.

> **Note:** The private link appears once on the success screen. Keep it: it manages the listing from any browser, even without signing in.

---

## Table of Contents

- [Quickstart](#quickstart)
- [Features](#features)
- [Components](#components)
- [Installation](#installation)
  - [Prerequisites](#prerequisites)
  - [Environment Variables](#environment-variables)
- [Usage](#usage)
  - [Publish a listing](#publish-a-listing)
  - [Find a listing](#find-a-listing)
  - [Interactive API Documentation (Swagger / OpenAPI)](#interactive-api-documentation-swagger--openapi)
  - [Capabilities](#capabilities)
  - [Gates](#gates)
- [Limitations and Security](#limitations-and-security)
- [Deploy](#deploy)
- [Troubleshooting](#troubleshooting)
- [Feedback](#feedback)

---

## Features

|  |  |
|---|---|
| **Publishing with a magic-link account** | Publish a lost or found listing in under 30 seconds with photo, description, and location. Sign in with email or Google; no passwords |
| **Encrypted contact** | Contact details are stored as AES-256-GCM ciphertext and revealed only after a rate-limited request |
| **Map location** | Drop a pin, draw a circle for a zone, or trace a bus line such as Santa Fe to Santo Tome |
| **Private deletion link** | Each listing gets a single-use token that deletes it without any account |
| **Resolve instead of delete** | Mark a listing as resolved so it leaves the search results but keeps its shareable link |
| **Instant search** | Filter by text, tag, and date on listings rendered with incremental static regeneration |
| **Live updates** | A button tells you how many avisos arrived while you were reading, instead of moving the list under your thumb |
| **No categories to maintain** | Nobody picks a category. The site reads one out of what people write, and the vocabulary grows with the avisos |
| **Phone first** | One phone shaped layout: a condensing brand header with the publish action, tabs plus a map link, no bottom navigation |
| **Technical SEO** | Unique metadata, Open Graph images, canonical URLs, robots rules, and an hourly sitemap |
| **Accessible by default** | Keyboard paths for every map interaction, AA contrast, visible focus, semantic HTML |
| **Privacy notice** | What is stored, what is not, the cookies that exist, and how to erase an aviso, at `/privacidad` |

---

## Components

The system consists of 6 main components:

1. **Pages** (`app/**/page.tsx`) — Server Components that render listings, detail views, and metadata.
2. **Route Handlers** (`app/api/**/route.ts`) — The REST API for listings, uploads, geocoding, and contact reveal.
3. **Services** (`services/`) — Business rules, token verification, rate-limit orchestration, and geo queries.
4. **Libraries** (`lib/`) - Crypto, S3 object storage, Supabase session, Upstash rate limiting, slug builder, SEO helpers, validated environment.
5. **Components** (`components/`) — Publishing form, listing cards, map picker, contact button, header, footer, brand marks.
6. **Data layer** (`prisma/`) — Schema, migrations, and the PostGIS geography column with its GIST index.

---

## Installation

### Prerequisites

- **Bun** 1.4 or newer as the package manager and script runner
- **Node.js** 22 or newer for the Next.js toolchain
- **Docker**, for the Supabase local stack
- **Supabase** hosted project with point in time recovery
- A **MinIO** server, or any S3 compatible host, for the photos
- **Upstash Redis** database for rate limiting
- **Vercel** account for deployment

### Environment Variables

| Variable | Default | Description |
|---|---|---|
| `DATABASE_URL` | none | Pooled Postgres connection string used at runtime |
| `DIRECT_URL` | none | Direct Postgres connection string used by migrations |
| `CONTACT_ENCRYPTION_KEY` | none | Base64 32-byte key for AES-256-GCM contact encryption |
| `TOKEN_SECRET` | none | Secret for HMAC-SHA256 signing of private tokens |
| `OBJECT_STORAGE_ENDPOINT` | none | Address of the S3 server. `bun run storage:local` prints it |
| `OBJECT_STORAGE_REGION` | `us-east-1` | Ignored by the servers in use; the S3 clients still insist on one |
| `OBJECT_STORAGE_ACCESS_KEY_ID` | none | Key on that server |
| `OBJECT_STORAGE_SECRET_ACCESS_KEY` | none | Secret on that server |
| `OBJECT_STORAGE_BUCKET` | none | Bucket that stores listing photos |
| `OBJECT_STORAGE_PUBLIC_BASE_URL` | none | CDN base URL that serves the bucket publicly |
| `OBJECT_STORAGE_ENDPOINT` | empty | S3 endpoint override, pointed at the local storage server during development |
| `UPSTASH_REDIS_REST_URL` | none | Upstash REST endpoint |
| `UPSTASH_REDIS_REST_TOKEN` | none | Upstash REST token |
| `GEOCODER_ALLOWED_HOSTS` | none | Comma-separated allowlist for the geocoding proxy |
| `NEXT_PUBLIC_CARTO_API_KEY` | empty locally | Public CARTO tile key; restrict `http://localhost:3000` and deployed origins in the CARTO dashboard |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` | Canonical origin used by metadata and the sitemap |
| `ALLOW_PRIVATE_PHOTO_HOST` | empty | Local only. Lets the image optimizer read a photo host on a private address |
| `NEXT_PUBLIC_SENTRY_DSN` | empty | Error monitoring. Without it nothing is sent |
| `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` | empty | Only for uploading source maps from CI |
| `RATE_LIMIT_RELAXED` | empty | End to end tests only. Disables rate limiting and warns on every boot |

> **Warning:** Never prefix a secret with `NEXT_PUBLIC_`. Every variable carrying that prefix is compiled into the browser bundle and is readable by any visitor.

> **Map key:** The map uses CARTO basemaps with OpenStreetMap data and required attribution. The CARTO key is intentionally public and must be restricted by origin; it is not a secret. The tile URL uses CARTO's `/rastertiles/light_all/...?...key=` format. Next.js compiles `NEXT_PUBLIC_*` values when `bun dev` starts, so restart the dev server after changing `.env` or `.env.local`. If CARTO rejects the key, development falls back to OpenStreetMap tiles and reports the fallback without exposing the key. Address search uses a local metropolitan street catalog and in-memory cache with Nominatim upstream fallback controlled by `GEOCODER_ALLOWED_HOSTS`.

> **Note:** The bucket needs a CORS rule allowing `PUT` from the site origin. The browser uploads the photo straight to storage, and without the rule the visitor sees "Falló la subida de la foto". The local storage server already ships one.

---

## Usage

### Publish a listing

1. Open **http://localhost:3000/publish**.
2. Choose **lost** or **found**.
3. Write the title, description, and location. There is nothing else to classify: the category and the
   tags are read out of this text when the notice is saved.
4. Place the pin, draw the zone circle, or trace the bus line on the map.
5. Upload one photo and enter a contact method.
6. Submit, then copy the private delete link shown on the success screen.

### Find a listing

1. Search from the home page by text or tag, and filter by type.
2. Open a listing to see the description, the map, and the photo.
3. Select **revear contacto** to decrypt the contact details.
4. Share the listing link with the Web Share API or the clipboard.

### Interactive API Documentation (Swagger / OpenAPI)

Zafe provides an interactive, Swagger-style API explorer and OpenAPI 3.1 schema:

- **Interactive API Explorer (Swagger UI alternative)**: Visit **http://localhost:3000/docs**
  - Live query testing with real HTTP responses
  - Filtering by tag (Listings, Auth, Media & Uploads, Geo)
  - Detailed parameter and payload schemas
  - Auto-generated `cURL` snippets
- **Raw OpenAPI 3.1 Specification (JSON)**: Visit **http://localhost:3000/api/openapi**

> **Environment Control:** `/docs` and `/api/openapi` are enabled by default in local development (`NODE_ENV !== "production"`). To enable them in production, set `ENABLE_API_DOCS="true"` in your environment variables.

### Capabilities

- **Rate limiting** — Publishing allows 5 requests per 10 minutes per IP. Contact reveal allows 10 per hour per IP and 30 per day per listing.
- **Photo privacy** — EXIF metadata is stripped on upload, which removes GPS coordinates from phone photos.
- **Geo queries** — Point, polygon, and line geometries share one GIST-indexed geography column.
- **Caching** — Listing data revalidates every 300 seconds and the sitemap every 3600 seconds. Every page renders per request, which is what lets the Content Security Policy carry a nonce, and data caching still lives in the services.
- **Policy** — One nonce per request with `strict-dynamic`, so only the scripts this response emitted can run.
- **Observability** — Sentry reports errors with request bodies, cookies, headers, query strings, IP addresses and session replay all switched off.

### Tests

| Suite | Command | Needs |
|---|---|---|
| Unit | `bun run test` | nothing |
| Integration | `bun run test:integration` | `bun run db:start` |
| End to end | `bun run test:e2e` | Supabase, and Chromium from `bunx playwright install chromium`. It starts the object storage on its own |
| Image fixtures | `bun run fixtures:images` | nothing, run it once before the end to end suite. The files are generated, not committed, because their bytes follow the installed sharp version |
| Brand mark | `bun run brand:peach` | nothing. Derives `public/brand/peach.png` for the interface and `src/components/brand/peach-og.png` for the Open Graph images from `src/components/brand/peach.png`. Run it after replacing the artwork, never edit a derived file |
| Load | `k6 run tests/load/listings.js` | a running server |

The end to end suite starts its own object storage and its own production build on port 3100, so it
never touches the dev server on 3000. It publishes, resolves and deletes real notices through the
interface, which is why it needs the database and the storage.

### Gates

Every change passes six commands before it is reported as done.

| Gate | Command | Checks |
|---|---|---|
| Types | `bun run typecheck` | `tsc --noEmit` across the repo |
| Lint | `bun run lint` | Next.js and React rules |
| Unit | `bun run test` | Crypto, image, rate limits, storage, environment, schemas |
| Integration | `bun run test:integration` | Real PostGIS queries, spatial index usage |
| End to end | `bun run test:e2e` | Every button, form and flow a visitor uses, plus the policy guard |
| Security | `bun run audit` | High and critical advisories in shipped dependencies |
| Build | `bun run build` | Type check plus prerender |

GitHub Actions runs the first six in three jobs on every pull request. The database is a
`postgis/postgis` service container for the integration job, and the local Supabase stack for
the end to end one, because that job signs in with a real magic link before anything else.
The object storage is started by the suite in both.

---

## Limitations and Security

- Contact details are encrypted at rest, but anyone who holds the private delete token can delete the listing. Share the link only with the person who published it.
- Search is a literal substring match, so `camara` finds nothing for `Cámara`, and two words in the wrong order find nothing either. A folded search column with per-term matching is planned.
- Map tiles come from public providers with fair-use limits. Check those limits before a traffic spike.
- Geocoding depends on a third-party service reached through an allowlisted proxy.
- Phase 1 has accounts (magic link plus Google), no messaging, and no email. Email alerts and the exploration map land in later phases.
- Rate limiting is the only abuse protection. A captcha is added only if abuse shows up in the logs.
- Error reports carry no personal data: no contact, no token, no cookie, no request body, no IP. That is enforced in the Sentry configuration, not by convention.

---

## Deploy

The site has never been deployed. The whole sequence, in the order it has to happen, lives in
[`DEPLOY.md`](DEPLOY.md): the accounts to create, the PostGIS extension, the bucket CORS rule that
without which no photo uploads, the environment variables per environment, the verification a
visitor's-eye check before going live, the restore procedure, and the launch checklist that turns
`0.x.y` into `1.0.0`.

Short version: create staging first, verify it with the checklist, rehearse the restore, then
production. Migrations run by hand through the **Database migrations** workflow, never on every push.

For containerized environments, build with `docker build -t zafe .` and run via `docker run -p 3000:3000 --env-file .env zafe`.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| **Server refuses to boot** | Compare `.env` against `.env.example`. `src/lib/env.ts` names the missing variable in the error. |
| **Build fails with `useContext` errors** | Run the build with `NODE_ENV=production`, or remove `NODE_ENV=development` from your shell profile. Next.js prerendering breaks otherwise. |
| **Type errors appear only in the editor** | Run `bun run typecheck`. The editor uses a different TypeScript service and misses config errors. |
| **Database connection exhausted** | Point `DATABASE_URL` at the Supabase pooler port and keep `DIRECT_URL` on the direct port. |
| **Migration fails on geography** | PostGIS must exist. Enable it on Supabase, or install it into `template1` of the local container as shown in the Quickstart. |
| **Prisma reports drift on extensions** | The project does not manage extensions through Prisma. Keep `extensions` out of the schema and let the SQL migration own PostGIS. |
| **Photo upload returns 403** | Check the key pair, the bucket name, `OBJECT_STORAGE_REGION`, and `OBJECT_STORAGE_PUBLIC_BASE_URL` against the bucket region endpoint. |
| **Map renders blank** | Confirm the map is inside a client component loaded with `next/dynamic` and `ssr: false`. |
| **Rate limit blocks local testing** | Point `UPSTASH_REDIS_REST_URL` and its token at a scratch database, then restart the dev server. |
| **Photos do not load locally** | The image optimizer refuses private addresses on purpose. Set `ALLOW_PRIVATE_PHOTO_HOST="1"` next to a `OBJECT_STORAGE_PUBLIC_BASE_URL` that points at `127.0.0.1`. |
| **Upload fails with "Falló la subida de la foto"** | The bucket has no CORS rule for `PUT`. Apply one allowing the site origin, or restart `bun run storage:local`, which ships it. |
| **Nothing on a page is clickable** | The policy is missing its nonce. `src/proxy.ts` must be running and the page must render per request; `bun run test:e2e` fails loudly when this happens. |
| **Search returns everything** | A filter parameter arrived empty. `bun run test:integration` and the end to end suite both cover it. |
| **Integration tests fail to connect** | Run `bun run db:start` and check that `DATABASE_URL` points at port `54322`. |
| **End to end suite cannot start** | Run `bun run fixtures:images` once, then `bunx playwright install chromium`. It also needs `bun run db:start` running, because the suite signs in with a real magic link before anything else. |
| **Audit reports the `braces` advisory** | Expected. The gate ignores `GHSA-vfj7-8cjw-p6xm` on purpose: it reaches the linter only and never ships. |
| **Audit reports a `dicer` advisory** | Already fixed. The local storage server pulls `busboy`, and an override moves it to 1.6, which drops `dicer` entirely. |

---

## Feedback

Report bugs and propose changes through the issue tracker of the repository.

### Join the Community

Review `AGENTS.md` before opening a pull request. It defines the server and client boundary rules, the workflow, and the definition of done.

---

<div align="center">

**Review the [agent guide](AGENTS.md) before you build.**

</div>
