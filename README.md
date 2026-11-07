<div align="center">
<img src="public/brand/zafe-logo.png" alt="Zafé" width="306">
</div>

# Zafé

Publish and find lost objects and pets in the Santa Fe and Paraná metro areas. Sign in with an email link or Google; contact details stay encrypted until a signed-in visitor requests them.

[![Next.js](https://img.shields.io/badge/Next.js-000000?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-087ea4?style=flat-square&logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06b6d4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169e1?style=flat-square&logo=postgresql&logoColor=white)](https://www.postgresql.org)
[**Agent Guide**](AGENTS.md) · [**Deploy**](DEPLOY.md) · [**Privacy**](src/app/privacy/page.tsx) · [**Terms**](src/app/terms/page.tsx)

---

## Quickstart

**1. Install the required tools**

Install Git. On Windows, use [Git for Windows](https://git-scm.com/downloads/win) and run the commands below in Git Bash. On macOS, use Terminal; on Linux, use a terminal.

Install [Node.js 22 or newer](https://nodejs.org/en/download). It includes npm, so there is no separate npm installation. Then install [Bun 1.4 or newer](https://bun.sh/docs/installation) with npm:

~~~sh
npm install --global bun
~~~

npm is used here only to install Bun; use Bun for the project's dependencies and scripts. Verify the installations:

~~~sh
node --version
npm --version
bun --version
~~~

Install Docker Compose v2 as well. Use Docker Desktop on Windows or macOS; on Linux, use Docker Engine with the Compose plugin.

**2. Clone and install — same commands on Windows, macOS, and Linux**

Run these commands in Git Bash on Windows, macOS Terminal, or a Linux terminal:

~~~sh
git clone https://github.com/fr4ncisx/zafe-app.git zafe
cd zafe
bun install
~~~

**3. Create local configuration and generate keys**

From the repository directory, copy the example configuration once:

~~~sh
cp .env.example .env
~~~

Run the copy command only when `.env` does not exist. When it already exists, keep it and add only missing values.

<details open>
<summary><b>Windows</b> — Git Bash</summary>

~~~bash
winget install --id ShiningLight.OpenSSL.Light --exact
~~~

Close and reopen Git Bash so OpenSSL is available. For Windows installations without WinGet, use the installer from [Shining Light Productions](https://slproweb.com/products/Win32OpenSSL.html).

</details>

<details>
<summary><b>macOS and Linux</b> — Terminal</summary>

OpenSSL is included with most macOS and Linux installations. Install it with your system package manager when it is absent.

</details>

On Windows, macOS, and Linux, verify OpenSSL and generate two keys:

~~~sh
openssl version
openssl rand -base64 32
openssl rand -base64 32
~~~

If `.env` already exists, keep it and add only missing values. Put the first generated key in `CONTACT_ENCRYPTION_KEY` and the second in `TOKEN_SECRET`. Keep `.env` private. The stack launcher supplies local PostGIS database, Redis, and RustFS settings. Authentication uses a native JWT session adapter (with instant sign-in in dev). For standalone storage setup and E2E tests, keep the local object-storage values aligned with `.env.example` (`127.0.0.1:9000`).

**4. Start the complete local stack**

```bash
bun run dev:stack
```

This starts PostGIS, Redis, its REST bridge, and RustFS through Docker Compose, applies RustFS's local
CORS allowlist, creates the photo bucket and public-read policy, applies Prisma migrations, then runs Next.js
on your machine. Open **http://localhost:3000**. The RustFS console is at **http://localhost:9001**; for data
inspection, run `bunx prisma studio`.

Compose contains PostGIS, Redis, the Redis REST bridge, and RustFS. It waits for their healthchecks before the
app starts. PostGIS is limited to 1 CPU and 1 GB, Redis to 0.5 CPU and 384 MB, the bridge to 0.5 CPU and 256 MB,
and RustFS to 1 CPU and 2 GB. All local state persists in Docker volumes.

The [official RustFS container](https://docs.rustfs.com/en/installation/container) is pinned to
version 1.0.4 by digest. RustFS is licensed under Apache 2.0 and used only for development and CI;
it is not included in the application image. Production storage remains Backblaze B2.

To replace local listing data with the demo set, run:

```bash
bun run db:seed:demo
```

This recreates 150 lost notices, including 30 resolved notices, and 50 found notices. Every notice
has an image URL; the script checks the image links before deleting existing local notices and
categories. It needs network access to the image host. The command replaces all notices and
categories in the local PostGIS database. When the local app is running on port 3000, the script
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

The command only accepts the local PostGIS database on port 54322. It updates generated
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

Compose manages PostGIS, Redis, its REST bridge, and RustFS. Stopping the stack keeps PostGIS data,
Redis counters, and uploaded photos in Docker volumes. The previous MinIO volume and any existing
`.s3rver` directory are left untouched; their objects are not copied into RustFS.

> **Note:** In a clean checkout, run `bunx --bun next typegen` before `bun check` or `bun run typecheck`; Next.js generates the `LayoutProps` types during that step. CI runs it before typechecking. `bun run build` also generates Prisma Client and builds Next.js.

> **Note:** The private link appears once on the success screen. Keep it: it manages the listing from any browser, even without signing in.

---

## Table of Contents

- [Quickstart](#quickstart)
- [Features](#features)
- [Main code areas](#main-code-areas)
  - [Engineering Methodology: Agentic-Driven Development (ADD)](#engineering-methodology-agentic-driven-development-add)
- [Configuration](#configuration)
  - [Environment Variables](#environment-variables)
- [Usage](#usage)
  - [Publish a listing](#publish-a-listing)
  - [Find a listing](#find-a-listing)
  - [Interactive API Documentation (Swagger / OpenAPI)](#interactive-api-documentation-swagger--openapi)
  - [Capabilities](#capabilities)
  - [CI checks](#ci-checks)
- [Limitations and Security](#limitations-and-security)
- [Deploy](#deploy)
- [Troubleshooting](#troubleshooting)
- [Contributing](#contributing)

---

## Features

|  |  |
|---|---|
| **Publishing with an account** | Publish a lost or found listing with a description, location, contact method, and optional photo. Sign in with an email link or Google; Zafé does not ask you to set a password |
| **Encrypted contact** | Contact details are stored as AES-256-GCM ciphertext and revealed to signed-in visitors after a rate-limited request |
| **Map location** | Drop a pin, draw a circle for a zone, or trace a bus line such as Santa Fe to Santo Tome |
| **Private management link** | Whoever has the private link can mark the listing resolved or delete it without signing in |
| **Resolve instead of delete** | Mark a listing as resolved so it leaves active search results while its detail page remains available |
| **Search and filters** | Find listings by text, tag, and date |
| **Live updates** | Listing and map views refresh when a notice is published, resolved, deleted, or expires |
| **Automatic categories and tags** | The site infers them from listing text; publishers do not choose a category |
| **Mobile-first layout** | A compact header with the publish action, tabs, and a map link; no bottom navigation |
| **Technical SEO** | Unique metadata, Open Graph images, canonical URLs, robots rules, and a dynamic sitemap of active listings |
| **Accessible interactions** | Keyboard support in key map interactions, visible focus states, and semantic HTML |
| **Privacy notice** | What information is used, how long listings are kept, which cookies are used, and how to manage or delete a listing, at `/privacy` |
| **Terms and publication rules** | Conditions for using the site and posting lost or found notices, at `/terms` |

---

## Main code areas

The application is organized into these areas:

1. **Pages** (`src/app/**/page.tsx`) — App Router pages for listings, detail views, and metadata.
2. **Route Handlers** (`src/app/api/**/route.ts`) — HTTP endpoints for listings, authentication, uploads, streaming, geocoding, and contact reveal.
3. **Services** (`src/services/`) — Business rules, token verification, rate-limit orchestration, and geo queries.
4. **Libraries** (`src/lib/`) — Crypto, S3-compatible storage, native JWT sessions, Upstash-compatible rate limiting, slug building, SEO helpers, and validated environment.
5. **Components** (`src/components/`) — Publishing form, listing cards, map picker, contact button, header, footer, and brand marks.
6. **Data layer** (`prisma/`) — Schema, migrations, and the PostGIS geography column with its GIST index.

### Engineering Methodology: Agentic-Driven Development (ADD)

This repository follows **Agentic-Driven Development (ADD)**, uniting human engineers and AI coding agents under three core disciplines:

1. **Test-Driven Development (TDD) as Living Specifications:** In place of speculative static specifications, requirements are codified as automated tests. Observable behavior changes follow a strict Red-Green-Refactor loop backed by three deterministic tiers (Unit, PostGIS Integration, and Playwright E2E).
2. **The Clean Coder Professionalism:** Rigorous code craftsmanship, an uncompromising Definition of Done (all test suites must pass before committing), the Boy Scout rule (leave touched code cleaner), and transparent disclosure of operational limits and risks.
3. **Clean Architecture:** Strict unidirectional downward dependencies (`Presentation` → `HTTP Surface` → `Domain Services` → `Infrastructure`). Core business logic (`src/services/`) remains fully isolated from UI and HTTP frameworks, connected through shared contracts (`src/validations/`, `src/types/`).

---

## Configuration

### Environment Variables

The table describes `.env.example`, not universal defaults. `bun run dev:stack` supplies the local database, Redis, and RustFS settings. Set the two generated keys; keep the local storage values from `.env.example`. Production uses Upstash for rate limits and Backblaze B2 as the current object-storage target; see [`DEPLOY.md`](DEPLOY.md) for setup. Blank monitoring and OAuth values are optional.

| Variable | Local value or default | Description |
|---|---|---|
| `DATABASE_URL` | supplied by `bun run dev:stack` locally | PostgreSQL connection used by the app and Prisma CLI migrations |
| `DIRECT_URL` | supplied by `bun run dev:stack` locally | Required by app validation; use the direct database connection for tasks such as backups. Prisma CLI migrations use `DATABASE_URL` |
| `CONTACT_ENCRYPTION_KEY` | none | Base64 32-byte key for AES-256-GCM contact encryption |
| `TOKEN_SECRET` | none | HMAC secret for native JWT sessions, private management tokens, and user-bound photo review receipts |
| `OBJECT_STORAGE_ENDPOINT` | `http://127.0.0.1:9000` locally | Local RustFS or Backblaze B2 S3 endpoint |
| `OBJECT_STORAGE_REGION` | `us-east-1` locally | Request-signing region; for B2, use the bucket endpoint's region |
| `OBJECT_STORAGE_ACCESS_KEY_ID` | `ZAFELOCAL` locally | Local RustFS fixture; in B2, use a bucket-scoped application key |
| `OBJECT_STORAGE_SECRET_ACCESS_KEY` | `zafe-local-only-password` locally | Local RustFS fixture; in B2, use the matching application key secret |
| `OBJECT_STORAGE_BUCKET` | `zafe-local` locally | Bucket for listing photos; production uses one B2 bucket per environment |
| `OBJECT_STORAGE_PUBLIC_BASE_URL` | `http://127.0.0.1:9000/zafe-local` locally | Public download base or CDN URL for uploaded photos |
| `UPSTASH_REDIS_REST_URL` | `http://127.0.0.1:8079` locally | Local Docker REST bridge; use the Upstash REST endpoint in production |
| `UPSTASH_REDIS_REST_TOKEN` | `zafe-local-redis-token` locally | Local bridge token; use the Upstash REST token in production |
| `GEOCODER_ALLOWED_HOSTS` | `nominatim.openstreetmap.org` | Comma-separated allowlist for the Nominatim geocoding proxy |
| `RESEND_API_KEY` | empty locally | Resend API key for magic link delivery in production |
| `EMAIL_FROM` | empty locally | Sender email address for magic link delivery |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | empty | OAuth 2.0 Web Client credentials for Google sign-in |
| `NEXT_PUBLIC_CARTO_API_KEY` | empty locally | Public CARTO tile key; restrict `http://localhost:3000` and deployed origins in the CARTO dashboard |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` | Canonical origin used by metadata and the sitemap |
| `ALLOW_PRIVATE_PHOTO_HOST` | `1` locally | Lets the image optimizer read local RustFS photos on a private address |
| `ENABLE_API_DOCS` | `false` | Enables `/docs` and `/api/openapi` in production when set to `true` |
| `RATE_LIMIT_RELAXED` | empty | End-to-end tests only. Disables rate limiting when set to `1` |
| `NEXT_PUBLIC_SENTRY_DSN` | empty | Error monitoring. Without it nothing is sent |
| `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` | empty | Optional Sentry source-map upload during a build |

#### Internal and local-tool variables

The normal `bun run dev:stack` flow supplies the internal values below. You do not need to add them to `.env` unless you are overriding a local tool.

| Variable | Default or source | Used for |
|---|---|---|
| `LOCAL_REDIS_REST` | Set to `1` by `bun run dev:stack`; otherwise empty | Selects the local Redis REST bridge. Leave unset in production. |
| `RUSTFS_ACCESS_KEY` | `ZAFELOCAL` | Local Compose credential fixture; never use in production. |
| `RUSTFS_SECRET_KEY` | `zafe-local-only-password` | Local Compose credential fixture; never use in production. |
| `RUSTFS_CORS_ALLOWED_ORIGINS` | `http://localhost:3000,http://127.0.0.1:3100` | Allowed origins for local S3 tools and contract tests; publishing uses the backend. |
| `FIXTURE_PHOTOS` | `picsum` | `bun run fixtures:images` uses Picsum photos by default; set to `generated` for deterministic fixtures. CI uses generated fixtures. |
| `FIXTURE_SEED` | `pinned` | Selects a repeatable set of fixture photos. |
| `SAMPLE_DIR` | `tmp` | Output directory for the sample-photo utility. |
| `E2E_PORT` | `3100` | Port used by the Playwright test server. |
| `MAILPIT_URL` | `http://127.0.0.1:54324` | Mailpit address used by the end-to-end sign-in helper. |
| `CI` | Set by the CI provider | Enables CI-specific Playwright retries, reporting, and checks. |

> **Warning:** Never prefix a secret with `NEXT_PUBLIC_`. Every variable carrying that prefix is compiled into the browser bundle and is readable by any visitor.

> **Map tiles:** The notice map uses Esri World Street tiles by default and provides a manual toggle for high-resolution Esri World Imagery satellite tiles. Both layers require no API keys. Address search checks a local metropolitan street catalog first, then uses Nominatim through the host allowlist in `GEOCODER_ALLOWED_HOSTS`.

> **Note:** Compose restricts RustFS browser CORS to the local app and E2E origins. `bun run storage:local` creates the bucket and grants public photo reads without bucket listing.

---

## Usage

### Publish a listing

1. Open **http://localhost:3000/publish**.
2. Choose **lost** or **found**.
3. Write the title, description, and location. The site infers a category from the title and tags
   from the title and description; there is no separate category picker.
4. Place the pin, draw the zone circle, or trace the bus line on the map.
5. Add a contact method. A photo is optional. If you add one, review the automatically censored preview, cover any remaining sensitive data, and select **Usar esta foto** before publishing.
6. Submit, then save the private management link. It lets you mark the notice resolved or delete it without signing in.

### Find a listing

1. Search from the home page by text or tag, and filter by type.
2. Open a listing to see the description, the map, and the photo.
3. Select **Ver contacto** to decrypt the contact details.
4. Share the listing link with the Web Share API or the clipboard.

### Interactive API Documentation (Swagger / OpenAPI)

Zafé provides an interactive API explorer and an OpenAPI 3.1 schema:

- **Interactive API Explorer**: Visit **http://localhost:3000/docs**
  - Live query testing with real HTTP responses
  - Filtering by tag (Listings, Auth, Media & Uploads, Geo)
  - Detailed parameter and payload schemas
  - Auto-generated `cURL` snippets
- **Raw OpenAPI 3.1 Specification (JSON)**: Visit **http://localhost:3000/api/openapi**

> **Environment Control:** `/docs` and `/api/openapi` are enabled by default in local development (`NODE_ENV !== "production"`). To enable them in production, set `ENABLE_API_DOCS="true"` in your environment variables.

### Capabilities

- **Rate limiting** — Key limits include publishing and OTP requests at 5 per 10 minutes per IP, uploads at 10 per 10 minutes per IP, and contact reveal at 10 per hour per IP plus 30 per day per listing.
- **Photo screening** — The server classifies uploaded images with TensorFlow.js and NSFWJS using model files included with the dependency. It requires no external AI service or API key, uses server CPU and memory, and may add time to uploads. It looks for some sexual or suggestive imagery; it does not check every publication rule. If classification or sensitive-data analysis fails, the new photo upload is blocked and can be retried.
- **Photo privacy** — EXIF metadata is stripped on upload, which removes GPS coordinates from phone photos.
- **Geo queries** — Point, polygon, and line geometries share one GIST-indexed geography column.
- **Caching** — Listing feeds and aggregate queries use a five-minute cache that is invalidated after listing changes. Notice details read the current database state and deduplicate reads within each server request, so deleted notices cannot reappear from a cross-request detail cache. Notice cards do not automatically prefetch every detail page. The sitemap route is dynamic and reads active listings through that cache.
- **Content Security Policy** — The proxy generates a request-specific nonce; the script policy includes `strict-dynamic`.
- **Observability** — Sentry is optional. When configured, its SDK omits user information, cookies, HTTP headers and bodies, URL query parameters, and server-side database query data.

### Tests

| Suite | Command | Needs |
|---|---|---|
| Unit | `bun run test` | nothing |
| Integration | `bun run test:integration` | dedicated local PostGIS database `zafetest`, local RustFS, and explicit opt-in |
| End to end | `bun run test:e2e` | A migrated, disposable local PostGIS database, Redis REST bridge, initialized RustFS bucket, and Chromium from `bunx playwright install chromium`. Playwright builds the production app |
| Image fixtures | `bun run fixtures:images` | Network access for Picsum photos by default; set `FIXTURE_PHOTOS=generated` for generated fixtures. The files are not committed because their bytes follow the installed sharp version |
| Load | `k6 run tests/load/listings.js` | k6 installed separately and a running server |

Integration tests write and delete their own fixture rows. Create a separate local PostGIS database
named `zafetest`, then apply migrations with `DATABASE_URL` pointing to it; the current Prisma CLI
configuration reads that variable. App environment validation also requires `DIRECT_URL`, so point
it to the same local database when running the suite. The suite never creates or resets a database.
It refuses to start unless `RUN_INTEGRATION_TESTS=1`, `DATABASE_URL` uses loopback, and the database
name is `zafetest` (local PostGIS on port `54322`, or CI PostGIS on port `5432`). It also rejects
PostgreSQL query parameters that could override the connection target. The integration files run
sequentially against that dedicated test database. Keep it separate from the database used by local
development, and never point tests at production or another shared database.

The storage contract test also needs RustFS. Start and initialize it before running the integration
suite:

```bash
docker compose up -d --wait rustfs
bun run storage:local
```

In Git Bash on Windows, macOS Terminal, or a Linux terminal, set the opt-in for this command only:

```bash
RUN_INTEGRATION_TESTS=1 bun run test:integration
```

The end to end suite starts its production build on port 3100 and uses local RustFS. It fails if
either port is already in use instead of reusing an unrelated server. It publishes, resolves, and
deletes real notices, so start the required services and initialize the bucket first:

```bash
docker compose up -d --wait postgis redis redis-rest rustfs
bun run storage:local
```

Point both `DATABASE_URL` and `DIRECT_URL` at the disposable local PostGIS database (`127.0.0.1:54322`) and
apply the project migrations (`bunx prisma migrate deploy`) before running the suite. The suite utilizes the
autonomous native auth adapter, eliminating any dependency on external identity services.
Playwright checks the explicit `E2E_ALLOW_DISPOSABLE_DATABASE=1` opt-in and rejects a missing, invalid,
or non-loopback PostgreSQL `DATABASE_URL` before starting its servers.
Global setup checks again before sending the sign-in email and rejects connection-string query
parameters that could override the PostgreSQL target. The check confirms the host is local; it cannot
determine whether the database contains data you want to keep.

In Git Bash on Windows, macOS Terminal, or a Linux terminal, set the opt-in for this command only:

```bash
E2E_ALLOW_DISPOSABLE_DATABASE=1 bun run test:e2e
```

Generate the image fixtures once with `bun run fixtures:images` if they are missing. CI uses
generated fixtures and sets the same opt-in explicitly after starting its isolated test stack.

### CI checks

GitHub Actions runs six checks across three jobs. The E2E job also builds the production app before Playwright starts it; this build is part of that job, not a separate CI gate.

| Gate | Command | Checks |
|---|---|---|
| Types | `bun run typecheck` | `tsc --noEmit` across the repo |
| Lint | `bun run lint` | Next.js and React rules |
| Unit | `bun run test` | Crypto, image, rate limits, storage, environment, schemas |
| Integration | `bun run test:integration` | Real PostGIS queries, spatial index usage |
| End to end | `bun run test:e2e` | Key journeys for publishing, search, listing details, account access, private management, maps, accessibility, and the policy guard |
| Security | `bun run audit` | High and critical dependency advisories |

GitHub Actions runs these checks on every pull request. The integration job uses a
`postgis/postgis` service container and starts local RustFS through Compose. The end to end job starts
the local PostGIS, Redis and RustFS services, initializes the photo bucket, and runs the test stack;
Playwright builds the application but does not manage object storage.

For a release, update `package.json` in the final dedicated commit of the PR. After the PR is
merged into `main` and its CI run succeeds, `.github/workflows/release-tag.yml` creates the matching
`v<version>` tag only when the version is one consecutive SemVer increment from the parent version
and latest reachable tag. Merges without a version change do not create tags. The workflow never
changes `package.json` or publishes a GitHub release.

---

## Limitations and Security

- Contact details are encrypted at rest, but anyone who holds the private management link can mark the listing resolved or delete it. Share the link only with the person who published it.
- Search folds accents and matches up to six terms in any order across a listing's title, description, location, and tags. It does not provide semantic search or word stemming.
- Map tiles come from Esri World Street and Esri World Imagery satellite layers.
- Address search uses a local street catalog first and falls back to Nominatim through an allowlisted proxy.
- Sign-in uses email links and optional Google sign-in. Email is used for access links; the app does not send user-to-user messages or listing status alerts.
- There is no CAPTCHA. Abuse mitigation uses request checks, authentication where required, and rate limits.
- When Sentry is configured, its SDK is set to omit user information, cookies, HTTP headers and bodies, URL query parameters, and server-side database query data. These settings do not guarantee that every possible personal value in an error message is removed.

---

## Deploy

Deployment steps and operational guidance live in [`DEPLOY.md`](DEPLOY.md): required services,
PostGIS, storage CORS, environment variables, verification, backups, and recovery.

The production hosting provider has not been selected. The Docker instructions are a container option and do not indicate a hosting decision.

Create staging first, verify it with the checklist, rehearse the restore, then move to production.
Production migrations are manual and never run on every push. The current **Database migrations**
workflow does not pass `DATABASE_URL` to Prisma, so apply migrations locally with the target
environment configured until that workflow is wired to its GitHub Environment.

For containerized production, follow the hardened Docker build and run instructions in [`DEPLOY.md`](DEPLOY.md#5b-docker-containerized-production).

---

## Troubleshooting

| Problem | Fix |
|---|---|
| **Server refuses to boot** | Compare `.env` against `.env.example`. `src/lib/env.ts` names missing values in its error. |
| **Database connection exhausted** | Point runtime `DATABASE_URL` at a PostgreSQL connection pooler in production. Keep `DIRECT_URL` on the direct endpoint for direct database operations such as migrations and backups. |
| **Migration fails on geography** | Confirm PostgreSQL with PostGIS extension is running and `DATABASE_URL` points to its port (`54322` locally). |
| **Prisma reports drift on extensions** | The project does not manage extensions through Prisma. Keep `extensions` out of the schema and let the SQL migration own PostGIS. |
| **Photo upload returns 403** | Check the key pair, the bucket name, `OBJECT_STORAGE_REGION`, and `OBJECT_STORAGE_PUBLIC_BASE_URL` against the bucket region endpoint. |
| **Map renders blank** | Confirm the map is inside a client component loaded with `next/dynamic` and `ssr: false`. |
| **Rate limit blocks local testing** | Start the stack with `bun run dev:stack`; Compose provides the local Redis REST bridge. |
| **Photos do not load locally** | The image optimizer refuses private addresses on purpose. Set `ALLOW_PRIVATE_PHOTO_HOST="1"` next to a `OBJECT_STORAGE_PUBLIC_BASE_URL` that points at `127.0.0.1`. |
| **Photo review or upload fails** | Sign in, retry with a clear image of up to 5 MB, and check the local stack with `bun run dev:stack`. OCR needs the installed language packages, the recognition worker, and a writable OS temporary directory. RustFS must be healthy before confirming the reviewed photo. |
| **Integration tests fail to connect** | Start the local stack and confirm the dedicated `zafetest` database exists at `127.0.0.1:54322`; set `RUN_INTEGRATION_TESTS=1` for the test command. |
| **End-to-end suite cannot start** | Follow the E2E prerequisites above: local PostGIS, Redis and RustFS, a migrated disposable database, image fixtures, Chromium, and the explicit database opt-in. |

---

## Contributing

Report bugs or propose changes through the [GitHub issue tracker](https://github.com/fr4ncisx/zafe-app/issues). Before opening a pull request, review the [agent guide](AGENTS.md) for repository conventions and verification requirements.

### Sensitive photo review

New photos are analyzed before storage using local Tesseract.js OCR (Spanish and English) and ZXing-WASM barcode detection. Models and WASM binaries are pinned dependencies; recognition does not send photos to an OCR provider or download language models at runtime. The existing content moderation remains in place.

The publish form shows a scanning animation with a Sparkles icon while analysis runs, then requires review. Automatic white masks cannot be removed; users can add masks using touch, a mouse, or labeled keyboard controls. Green editing borders are preview-only and never appear in stored photos. Precise numeric controls are available in a separate disclosure. Invalid replacements keep the confirmed photo, and changing or removing an image cancels its pending review. Reduced motion uses a static status. Detection can miss fields or cover non-sensitive text; users must inspect the result.

`POST /api/uploads/analyze` accepts an authenticated image up to 5 MB and returns a redacted WebP and a signed receipt valid for 15 minutes. `POST /api/uploads/finalize` validates that receipt, applies additional masks, and stores only the final image. Publishing verifies a user-bound receipt and the stored image hash. Final receipts expire after seven days; older draft photos must be reviewed again. The former presign and direct upload routes return 410. Existing published images remain readable.

Original images and recognized text are processed in memory and excluded from persistent storage and telemetry. Models are copied to an owned OS temporary directory for each analysis and removed afterward. Each application process allows one analysis at a time, with a 30-second OCR timeout and no waiting queue. Busy or failed analysis blocks that upload and offers retry. `TOKEN_SECRET` signs domain-separated photo receipts; no new environment variables are required. The production container includes the recognition worker and installed model dependencies.

### Interface regression checks

`tests/e2e/site-layout.spec.ts` checks public and member views across mobile, tablet, desktop, and short landscape sizes. `tests/e2e/layout-consistency.spec.ts` covers unclipped controls, draft recovery, photo replacement, dialog focus, and clipboard errors. The test server enables `/docs` only for the isolated E2E environment, including binary image requests.
