<div align="center">

<img src="public/brand/zafe-logo.png" alt="Zafé" width="306">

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

Install dependencies, set the local secrets, then start the application and its services with one command.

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

Set `CONTACT_ENCRYPTION_KEY` and `TOKEN_SECRET` in `.env`. Leave the local Supabase, storage, and
Redis settings as shown. The startup script supplies local database URLs and the Supabase anon key.

**3. Start the complete local stack**

```bash
bun run dev:stack
```

This starts Supabase through its CLI, waits for Redis and its REST bridge through Compose, applies
Prisma migrations, then runs Next.js on your machine. Next.js starts local object storage when it
boots. Open **http://127.0.0.1:3000**. Supabase Studio is available at
**http://127.0.0.1:54323**.

Compose contains only Redis and the Redis REST bridge. It waits for both healthchecks before the app
starts, and limits Redis to 0.5 CPU and 384 MB and the bridge to 0.5 CPU and 256 MB. Supabase CLI
manages its own health and keeps its existing Docker volumes.

To replace local listing data with the demo set, run:

```bash
bun run db:seed:demo
```

This recreates 150 lost notices, including 30 resolved notices, and 50 found notices. Every notice
has an image URL; the script checks the image links before deleting existing local notices and
categories. It needs network access to the image host. The command replaces all notices and
categories in the local Supabase database. When the local app is running on port 3000, the script
invalidates the listing cache immediately after seeding.

After changing the automatic category or tag inference, preview how existing local notices would
change with:

```bash
bun run db:retag:listings
```

To apply the recalculation, run:

```bash
bun run db:retag:listings -- --apply
```

The command only accepts the local Supabase database on port 54322. It updates generated
categories, tags, and searchable text while preserving notice timestamps and other listing data.
It emits a listing reset for open pages and invalidates the listing cache when the local app is
running on port 3000. If the app is stopped, restart it before checking the new filters.

To remove every local listing without reseeding, run:

```bash
bun run db:clear:listings
```

Confirm the deletion by typing `DELETE`. This removes listing records, emits a reset signal to open
listing pages, and invalidates the listing cache when the local app is running on port 3000. The SSE
feed polls every three seconds and refreshes the open listing page after a notice is published,
resolved, deleted, or expires. The demo seed emits a reset signal after replacing its historical
sample data; those rows are not presented as newly published notices.

Press `Ctrl+C` to stop Next.js. Then stop local infrastructure while keeping stored data:

```bash
bun run dev:stack:stop
```

The Supabase CLI manages its containers, and Compose manages Redis and its REST bridge. Next.js and
local object storage run on your machine. Stopping the stack keeps Supabase data and Redis counters
in Docker volumes; uploaded photos remain in the `.s3rver` directory.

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
| **Publishing with a magic-link account** | Publish a lost or found listing in under 30 seconds with description, location, and an optional photo. Sign in with email or Google; no passwords |
| **Encrypted contact** | Contact details are stored as AES-256-GCM ciphertext and revealed only after a rate-limited request |
| **Map location** | Drop a pin, draw a circle for a zone, or trace a bus line such as Santa Fe to Santo Tome |
| **Private management link** | Each listing gets a private link that lets its owner mark it resolved or delete it without signing in |
| **Resolve instead of delete** | Mark a listing as resolved so it leaves the search results but keeps its shareable link |
| **Instant search** | Filter by text, tag, and date on listings rendered with incremental static regeneration |
| **Live updates** | Open listing and map views refresh when an aviso is published, resolved, deleted, or expires |
| **No categories to maintain** | Nobody picks a category. The site reads one out of what people write, and the vocabulary grows with the avisos |
| **Phone first** | One phone shaped layout: a condensing brand header with the publish action, tabs plus a map link, no bottom navigation |
| **Technical SEO** | Unique metadata, Open Graph images, canonical URLs, robots rules, and an hourly sitemap |
| **Accessible interactions** | Keyboard paths for map interactions, visible focus, and semantic HTML |
| **Privacy notice** | What is stored, what is not, the cookies that exist, and how to erase an aviso, at `/privacy` |
| **Terms and publication rules** | Conditions for using the site and posting lost or found notices, at `/terms` |

---

## Components

The system consists of 6 main components:

1. **Pages** (`src/app/**/page.tsx`) — Server Components that render listings, detail views, and metadata.
2. **Route Handlers** (`src/app/api/**/route.ts`) — The REST API for listings, uploads, geocoding, and contact reveal.
3. **Services** (`src/services/`) — Business rules, token verification, rate-limit orchestration, and geo queries.
4. **Libraries** (`src/lib/`) — Crypto, S3-compatible storage, Supabase sessions, Upstash rate limiting, slug building, SEO helpers, and validated environment.
5. **Components** (`src/components/`) — Publishing form, listing cards, map picker, contact button, header, footer, and brand marks.
6. **Data layer** (`prisma/`) — Schema, migrations, and the PostGIS geography column with its GIST index.

---

## Installation

### Prerequisites

- **Bun** 1.4 or newer
- **Docker Desktop** with its Linux container engine running
- **Node.js** 22 or newer

The local stack uses Supabase CLI, Docker Compose, local object storage, and local Redis. Production
hosting requirements are listed in [DEPLOY.md](DEPLOY.md).

### Environment Variables

| Variable | Default | Description |
|---|---|---|
| `DATABASE_URL` | none | Postgres connection used at runtime and by the current Prisma CLI migration configuration |
| `DIRECT_URL` | none | Required by app validation; direct connection for operations such as backups. Prisma CLI migrations currently read `DATABASE_URL` |
| `CONTACT_ENCRYPTION_KEY` | none | Base64 32-byte key for AES-256-GCM contact encryption |
| `TOKEN_SECRET` | none | Secret for HMAC-SHA256 signing of private tokens |
| `OBJECT_STORAGE_ENDPOINT` | `http://127.0.0.1:4568` locally | Required endpoint of the S3-compatible server in every environment |
| `OBJECT_STORAGE_REGION` | `us-east-1` | Ignored by the servers in use; the S3 clients still insist on one |
| `OBJECT_STORAGE_ACCESS_KEY_ID` | none | Key on that server |
| `OBJECT_STORAGE_SECRET_ACCESS_KEY` | none | Secret on that server |
| `OBJECT_STORAGE_BUCKET` | none | Bucket that stores listing photos |
| `OBJECT_STORAGE_PUBLIC_BASE_URL` | none | Public URL base that serves uploaded photos |
| `UPSTASH_REDIS_REST_URL` | `http://127.0.0.1:8079` locally | Local Docker REST bridge; use the Upstash REST endpoint in production |
| `UPSTASH_REDIS_REST_TOKEN` | `zafe-local-redis-token` locally | Local bridge token; use the Upstash REST token in production |
| `GEOCODER_ALLOWED_HOSTS` | `nominatim.openstreetmap.org` | Comma-separated allowlist for the Nominatim geocoding proxy |
| `NEXT_PUBLIC_SUPABASE_URL` | `http://127.0.0.1:54321` locally | Supabase URL used by browser and server authentication clients |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | injected by `bun run dev:stack` | Local Supabase anon key. Set it manually only when running Next.js outside Compose |
| `NEXT_PUBLIC_CARTO_API_KEY` | empty locally | Public CARTO tile key; restrict `http://localhost:3000` and deployed origins in the CARTO dashboard |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` | Canonical origin used by metadata and the sitemap |
| `ALLOW_PRIVATE_PHOTO_HOST` | empty | Local only. Lets the image optimizer read a photo host on a private address |
| `ENABLE_API_DOCS` | `false` | Enables `/docs` and `/api/openapi` in production when set to `true` |
| `RATE_LIMIT_RELAXED` | empty | End-to-end tests only. Disables rate limiting when set to `1` |
| `NEXT_PUBLIC_SENTRY_DSN` | empty | Error monitoring. Without it nothing is sent |
| `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` | empty | Only for uploading source maps from CI |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | empty | Local Supabase OAuth only; configure hosted Google OAuth in Supabase |

#### Internal and local-tool variables

The normal `bun run dev:stack` flow supplies the internal values below. You do not need to add them to `.env` unless you are overriding a local tool.

| Variable | Default or source | Used for |
|---|---|---|
| `LOCAL_REDIS_REST` | Set to `1` by `bun run dev:stack`; otherwise empty | Selects the local Redis REST bridge. Leave unset in production. |
| `SUPABASE_INTERNAL_URL` | Optional; set by `bun run dev:stack` to the local Supabase URL | Server-side Supabase connection. If unset, the server uses `NEXT_PUBLIC_SUPABASE_URL`. |
| `S3RVER_PORT` | `4568` | Local S3-compatible storage server port. |
| `S3RVER_ADDRESS` | `127.0.0.1` | Local S3-compatible storage bind address. |
| `S3RVER_DIR` | `.s3rver` | Directory for local stored objects. |
| `S3RVER_BUCKET` | `zafe-local` | Default bucket created by the local storage server. |
| `FIXTURE_PHOTOS` | `picsum` | `bun run fixtures:images` uses Picsum photos by default; set to `generated` for deterministic fixtures. CI uses generated fixtures. |
| `FIXTURE_SEED` | `pinned` | Selects a repeatable set of fixture photos. |
| `SAMPLE_DIR` | `tmp` | Output directory for the sample-photo utility. |
| `E2E_PORT` | `3100` | Port used by the Playwright test server. |
| `MAILPIT_URL` | `http://127.0.0.1:54324` | Mailpit address used by the end-to-end sign-in helper. |
| `CI` | Set by the CI provider | Enables CI-specific Playwright retries, reporting, and checks. |

Next.js supplies `NODE_ENV` and `NEXT_RUNTIME`. Vercel supplies `VERCEL_ENV` and `VERCEL_GIT_COMMIT_SHA`; `next.config.ts` maps them to `NEXT_PUBLIC_VERCEL_ENV` and `NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA` for build metadata. These are platform values, not variables to copy into `.env.example`.

> **Warning:** Never prefix a secret with `NEXT_PUBLIC_`. Every variable carrying that prefix is compiled into the browser bundle and is readable by any visitor.

> **Map key:** The map uses CARTO basemaps with OpenStreetMap data and required attribution. The CARTO key is public and should be restricted by origin. Next.js compiles `NEXT_PUBLIC_*` values when the dev server starts, so restart it after changing `.env`. If CARTO rejects the key, development falls back to OpenStreetMap tiles. Address search uses a local metropolitan street catalog and an in-memory cache with Nominatim fallback controlled by `GEOCODER_ALLOWED_HOSTS`.

> **Note:** The bucket needs a CORS rule allowing `PUT` from the site origin. The browser uploads the photo straight to storage, and without the rule the visitor sees "Falló la subida de la foto". The local storage server already ships one.

---

## Usage

### Publish a listing

1. Open **http://localhost:3000/publish**.
2. Choose **lost** or **found**.
3. Write the title, description, and location. There is nothing else to classify: the category and the
   tags are read out of this text when the notice is saved.
4. Place the pin, draw the zone circle, or trace the bus line on the map.
5. Add a contact method. A photo is optional.
6. Submit, then save the private management link. It lets you mark the notice resolved or delete it without signing in.

### Find a listing

1. Search from the home page by text or tag, and filter by type.
2. Open a listing to see the description, the map, and the photo.
3. Select **Ver contacto** to decrypt the contact details.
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

- **Rate limiting** — Key limits include publishing and OTP requests at 5 per 10 minutes per IP, uploads at 10 per 10 minutes per IP, and contact reveal at 10 per hour per IP plus 30 per day per listing.
- **Photo privacy** — EXIF metadata is stripped on upload, which removes GPS coordinates from phone photos.
- **Geo queries** — Point, polygon, and line geometries share one GIST-indexed geography column.
- **Caching** — Listing queries revalidate every 300 seconds, and the sitemap every 3600 seconds. The proxy adds a per-request nonce to the Content Security Policy.
- **Policy** — One nonce per request with `strict-dynamic`, so only the scripts this response emitted can run.
- **Observability** — Sentry disables user data, cookies, request and response headers, request bodies, URL query parameters, and database query data.

### Tests

| Suite | Command | Needs |
|---|---|---|
| Unit | `bun run test` | nothing |
| Integration | `bun run test:integration` | dedicated local PostGIS database `zafetest` and explicit opt-in |
| End to end | `bun run test:e2e` | Supabase, and Chromium from `bunx playwright install chromium`. It starts the object storage on its own |
| Image fixtures | `bun run fixtures:images` | nothing, run it once before the end to end suite. The files are generated, not committed, because their bytes follow the installed sharp version |
| Load | `k6 run tests/load/listings.js` | a running server |

Integration tests write and delete their own fixture rows. Create a separate local PostGIS database
named `zafetest`, then apply migrations with `DATABASE_URL` pointing to it; the current Prisma CLI
configuration reads that variable. App environment validation also requires `DIRECT_URL`, so point
it to the same local database when running the suite. The suite never creates or resets a database.
It refuses to start unless `RUN_INTEGRATION_TESTS=1`, `DATABASE_URL` uses loopback, and the database
name is `zafetest` (local Supabase on port `54322`, or CI PostGIS on port `5432`). It also rejects
PostgreSQL query parameters that could override the connection target. The integration files run
sequentially against that dedicated test database. Keep it separate from the database used by local
development, and never point tests at production or another shared database.

In PowerShell, set the opt-in only for the test command:

```powershell
# DATABASE_URL must point to the dedicated local `zafetest` database.
$env:RUN_INTEGRATION_TESTS = "1"
bun run test:integration
Remove-Item Env:RUN_INTEGRATION_TESTS
```

The end to end suite starts its own object storage and production build on port 3100. It fails if
either port is already in use instead of reusing an unrelated server. It publishes, resolves and
deletes real notices, so use a disposable local Supabase database and apply the project migrations
before running it. Playwright checks the explicit `E2E_ALLOW_DISPOSABLE_DATABASE=1` opt-in and
rejects a missing, invalid, or non-loopback PostgreSQL `DATABASE_URL` before starting its servers.
Global setup checks again before sending the sign-in email and rejects connection-string query
parameters that could override the PostgreSQL target. The check confirms the host is local; it cannot
determine whether the database contains data you want to keep.

In PowerShell, set the opt-in only for the test command:

```powershell
$env:E2E_ALLOW_DISPOSABLE_DATABASE = "1"
bun run test:e2e
Remove-Item Env:E2E_ALLOW_DISPOSABLE_DATABASE
```

Generate the image fixtures once with `bun run fixtures:images` if they are missing. CI uses
generated fixtures and sets the same opt-in explicitly after starting its isolated Supabase stack.

### Gates

The table lists six CI gates and one additional production build check. CI runs the six gates across three jobs.

| Gate | Command | Checks |
|---|---|---|
| Types | `bun run typecheck` | `tsc --noEmit` across the repo |
| Lint | `bun run lint` | Next.js and React rules |
| Unit | `bun run test` | Crypto, image, rate limits, storage, environment, schemas |
| Integration | `bun run test:integration` | Real PostGIS queries, spatial index usage |
| End to end | `bun run test:e2e` | Every button, form and flow a visitor uses, plus the policy guard |
| Security | `bun run audit` | High and critical advisories in shipped dependencies |
| Build | `bun run build` | Type check plus prerender |

GitHub Actions runs the six CI gates in three jobs on every pull request. The database is a
`postgis/postgis` service container for the integration job, and the local Supabase stack for
the end to end one, because that job signs in with a real magic link before anything else.
The object storage is started by the suite in both.

For a release, update `package.json` in the final dedicated commit of the PR. After the PR is
merged into `main` and its CI run succeeds, `.github/workflows/release-tag.yml` creates the matching
`v<version>` tag only when the version is one consecutive SemVer increment from the parent version
and latest reachable tag. Merges without a version change do not create tags. The workflow never
changes `package.json` or publishes a GitHub release.

---

## Limitations and Security

- Contact details are encrypted at rest, but anyone who holds the private management link can mark the listing resolved or delete it. Share the link only with the person who published it.
- Search folds accents and matches up to six terms in any order across a listing's title, description, location, and tags. It does not provide semantic search or word stemming.
- Map tiles come from public providers with fair-use limits. Check those limits before a traffic spike.
- Geocoding depends on a third-party service reached through an allowlisted proxy.
- Sign-in uses magic links and Google through Supabase. The app has no messaging or email alerts.
- There is no CAPTCHA. Abuse mitigation uses request checks, authentication where required, and rate limits.
- Error reports carry no personal data: no contact, no token, no cookie, no request body, no IP. That is enforced in the Sentry configuration, not by convention.

---

## Deploy

The site has never been deployed. The whole sequence, in the order it has to happen, lives in
[`DEPLOY.md`](DEPLOY.md): the accounts to create, the PostGIS extension, the bucket CORS rule that
without which no photo uploads, the environment variables per environment, the verification a
visitor's-eye check before going live, the restore procedure, and the launch checklist that turns
`0.x.y` into `1.0.0`.

Short version: create staging first, verify it with the checklist, rehearse the restore, then
production. Migrations are manual and never run on every push. The current **Database migrations**
workflow does not pass `DATABASE_URL` to Prisma, so apply migrations locally with the target
environment configured until that workflow is wired to its GitHub Environment.

For containerized production, follow the hardened Docker build and run instructions in [`DEPLOY.md`](DEPLOY.md#5b-docker-containerized-production).

---

## Troubleshooting

| Problem | Fix |
|---|---|
| **Server refuses to boot** | Compare `.env` against `.env.example`. `src/lib/env.ts` and `src/lib/supabase-env.ts` name missing values in their errors. |
| **Build fails with `useContext` errors** | Run the build with `NODE_ENV=production`, or remove `NODE_ENV=development` from your shell profile. Next.js prerendering breaks otherwise. |
| **Type errors appear only in the editor** | Run `bun run typecheck`. The editor uses a different TypeScript service and misses config errors. |
| **Database connection exhausted** | Point runtime `DATABASE_URL` at the Supabase session pooler. Prisma CLI migrations also read `DATABASE_URL`; keep `DIRECT_URL` on the direct endpoint for direct database operations such as backups. |
| **Migration fails on geography** | Confirm Supabase finished starting and that Compose points `DATABASE_URL` to port `54322`. |
| **Prisma reports drift on extensions** | The project does not manage extensions through Prisma. Keep `extensions` out of the schema and let the SQL migration own PostGIS. |
| **Photo upload returns 403** | Check the key pair, the bucket name, `OBJECT_STORAGE_REGION`, and `OBJECT_STORAGE_PUBLIC_BASE_URL` against the bucket region endpoint. |
| **Map renders blank** | Confirm the map is inside a client component loaded with `next/dynamic` and `ssr: false`. |
| **Rate limit blocks local testing** | Start the stack with `bun run dev:stack`; the Compose app uses the local Redis REST bridge. |
| **Photos do not load locally** | The image optimizer refuses private addresses on purpose. Set `ALLOW_PRIVATE_PHOTO_HOST="1"` next to a `OBJECT_STORAGE_PUBLIC_BASE_URL` that points at `127.0.0.1`. |
| **Upload fails with "Falló la subida de la foto"** | Restart the local stack with `bun run dev:stack`; its S3-compatible storage starts with the required CORS rule for `PUT`. |
| **Nothing on a page is clickable** | The policy is missing its nonce. `src/proxy.ts` must be running and the page must render per request; `bun run test:e2e` fails loudly when this happens. |
| **Search returns everything** | A filter parameter arrived empty. `bun run test:integration` and the end to end suite both cover it. |
| **Integration tests fail to connect** | Start the local stack and confirm the dedicated `zafetest` database exists at `127.0.0.1:54322`; set `RUN_INTEGRATION_TESTS=1` for the test command. |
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
