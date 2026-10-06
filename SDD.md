# ojete app — Software Design Document

Status: approved, ready for implementation
Scope: Phase 1 (MVP) with Phase 2 and Phase 3 stubs
Language policy: all code, routes, commits, and docs in English. User-facing copy in Spanish (Argentina).

---

## 1. Overview

ojete app is a web platform to publish and search lost or found objects and pets in Santa Fe,
Argentina. It requires no account. It prioritizes contact privacy and publishing speed.

The name stays.

## 2. Goals

1. Help people reunite with lost objects and pets.
2. Allow publishing a post in under 30 seconds without an account.
3. Protect contact data until the visitor decides to reveal it.
4. Deliver a fast, accessible, mobile-first experience.
5. Meet the OWASP Top 10 and production best practices.
6. Implement full technical SEO: metadata, Open Graph, canonicals, robots.txt, sitemap.

## 3. Non-goals

1. Selling products or services.
2. Police or legal reports.
3. Social network or internal messaging.
4. Coverage outside Santa Fe, Argentina.
5. User accounts.
6. Push notifications or email in Phase 1.

## 4. Users and use cases

| User | Flow |
|---|---|
| Person who lost something | Publishes a post with photo, description, location, and contact. |
| Person who found something | Publishes a post with the same fields. |
| Visitor | Searches by text, tag, or type; reveals contact; shares the post. Never chooses a category: the site reads it |
| Poster | Deletes or resolves the post through a private link. |

## 5. Tech stack

Every dependency ships at its latest stable major version. Dependabot opens weekly update PRs and
security advisories are patched the same day.

| Layer | Technology | Role |
|---|---|---|
| Language | TypeScript 6.0.3 | Strict mode across the repo, always checked with `tsc --noEmit`. 7.0 is blocked: `typescript-eslint` peers cap at `<6.1.0` |
| Toolchain | Bun 1.4.2 | Package manager, script runner, and binary executor. npm, yarn, pnpm, and npx are banned in this project |
| Framework | Next.js 16.3 App Router | Frontend plus backend in one deploy: Server Components, Route Handlers, ISR, metadata, robots, sitemap |
| UI runtime | React 19.2 | Component model |
| Runtime | Node.js 22 or newer | Server runtime for Prisma, Web Crypto, S3 signing |
| Styling | Tailwind CSS 4 | Utility CSS with design tokens as CSS variables |
| Icons | lucide-react | SVG icon set. Emoji are banned project-wide |
| Micro-interactions | Amicro components | Buttons, loaders, cards, text animations installed via CLI |
| Animation engine | motion | Runtime dependency of the Amicro components |
| Database | PostgreSQL on Supabase with PostGIS | Listings, geo queries, GIST index |
| ORM | Prisma 7.10.0 with the `pg` driver adapter | Typed client and migrations. Raw SQL for the geography column and the GIST index |
| Validation | Zod | One schema set shared by API routes and forms |
| Image storage | Any S3-compatible server via `@aws-sdk/client-s3` | Presigned uploads, path-style addressing, and an endpoint that is configured rather than derived. No provider is named in the code |
| Image delivery | B2 CDN plus `next/image` | WebP and AVIF conversion, lazy loading, LCP priority |
| Photo pipeline | sharp | Re-encodes every upload, which strips EXIF including GPS, caps the longest edge, and defuses polyglot files |
| Rate limiting and cache | Upstash Redis via `@upstash/ratelimit` | Sliding-window limits per IP and per listing, with a per instance fallback when Redis is unreachable |
| Crypto | Web Crypto API and `node:crypto` | AES-256-GCM for contact, HMAC-SHA256 for tokens |
| OG images | `@vercel/og` | Static home image and dynamic per-listing image |
| Monitoring | Sentry | Error tracking without PII |
| CI and CD | GitHub Actions, Dependabot | Lint, typecheck, unit, E2E, deploy |
| Testing | Vitest 5, Playwright, k6 | Unit, end-to-end, load |
| Linting | ESLint 9.39.5 with `eslint-config-next` 16.3.8 | ESLint 10 is blocked: `eslint-plugin-react` 7.37.5 peers cap at `^9.7` |
| Hosting | Vercel | Deployment, ISR, edge, previews |
| Optional container | Docker | Not used by default. `.dockerignore` exists for local or self-hosted runs |

Installed versions at project creation: Next.js 16.3.8, React 19.2.8, Bun 1.4.2, TypeScript 6.0.3, ESLint 9.39.5, Tailwind CSS 4.3.3, Vitest 5.0.3, Prisma 7.10.0, Zod 4.6.5, Node.js 24 LTS. TypeScript 7 and ESLint 10 are newer but break the lint pipeline, so the project sits on the newest versions the full toolchain supports and moves up when the peer ranges widen. The lockfile is `bun.lock`. Type checking always runs through `tsc`, and `next build` type checks a second time as an independent gate. Prisma 8 exists only as a release candidate, so the project stays on 7.

Two npm overrides patch transitive advisories without waiting for upstream: `deepmerge-ts` to 8.0.2 for `GHSA-ggr8-5vv4-36mx`, and `mysql2` to 3.24.5 for `GHSA-3f6p-5ww8-9rcr`. Both reach the Prisma CLI only.

## 6. Architecture

Modular monolith in Next.js. One deployable, no Express, no CORS, one CI pipeline.

```
Browser
  |  HTML, RSC payload, client bundle, API responses
  v
Next.js App Router
  app/**/page.tsx        Server Components, ISR, metadata
  app/**/route.ts        Route Handlers, the REST API
  components/**          Client Components, forms, map, UI
  services/**            Business logic, no framework imports
  lib/**                 crypto, storage, rate limit, geo, seo, env
  prisma/**              Schema, migrations, client
```

Rules:

1. Layers only call downwards. `route.ts` validates with Zod, calls `services/`, which calls `lib/`
   and Prisma.
2. `lib/prisma.ts`, `lib/crypto.ts`, `lib/env.ts`, and `lib/storage.ts` start with
   `import 'server-only'`. Any accidental import from a Client Component breaks the build.
3. Only Client Components ship JavaScript. Route Handlers, Server Components, and the server
   portion of Server Actions never reach the browser.
4. Prisma queries use explicit `select` lists. List and detail queries never select `contact`.
5. No secret ever uses the `NEXT_PUBLIC_` prefix. `lib/env.ts` validates the whole environment with
   Zod at startup.
6. Extension rule: a separate backend is extracted only when a measurable need appears, such as
   WebSockets, long-running jobs, or a second client such as a mobile app.

## 7. Data model

Prisma model `Listing`. All identifiers in English. Migration `init` creates the table, the
enums and the btree indexes. Migration `add_geo_column` is hand written SQL for everything
PostGIS needs: the extension, the spatial index, and the integrity constraint.

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | Primary key |
| `type` | enum `LOST` \| `FOUND` | Was the object lost or found |
| `categoryId` | UUID, nullable | FK to `categories`. Read out of the text by the tagger, never asked for. Null when the text does not make one stand out |
| `tags` | `text[]` | Attributes the tagger read out of the text, folded and lowercase. Public: the filter chips are built from them |
| `status` | enum `ACTIVE` \| `RESOLVED` | Default `ACTIVE` |
| `title` | varchar 120 | Sanitized plain text |
| `description` | text | Sanitized plain text |
| `locationLabel` | varchar 160 | Free text written by the user |
| `searchText` | text, required | Lowercase, accent free copy of title, description, location label and tags. Written once on create, never sent to the client |
| `locationKind` | enum `POINT` \| `AREA` \| `ROUTE` | Pin, circle, or drawn line |
| `lat`, `lng` | double | Centroid of `geom`, written by the application. Cards, ordering and OG images never read the full geometry |
| `radiusM` | int, nullable | Radius in meters for `AREA` |
| `geom` | `geography(Geometry, 4326)` | Point, polygon, or line. Prisma cannot write it, so it goes through raw SQL |
| `contactCiphertext` | text | AES-256-GCM payload, see section 9 |
| `photoKey` | varchar 255 | B2 object key |
| `photoUrl` | varchar 1024 | CDN URL served by `next/image` |
| `deletionTokenHash` | varchar 128, unique | HMAC-SHA256 of the private token |
| `createdAt`, `updatedAt` | timestamp | |
| `resolvedAt` | timestamp, nullable | Set by the resolve action |

The public read model returns `createdAt` and `resolvedAt` as ISO strings, because those values
travel through the data cache. Contact ciphertext, the token hash and the internal photo key are
never part of it.

Indexes and constraints:
1. B-tree on `type`, `status`, `createdAt` for listing filters.
2. B-tree on `categoryId`, `status`.
3. B-tree on `status`, `createdAt`.
4. Unique on `deletionTokenHash`.
5. GIST on `geom`, created by raw SQL.
6. Check constraint `listings_area_radius_check`: an `AREA` location must have a radius.
7. GIN on `tags`, which is what answers `tags && ARRAY[...]` for the filter chips.

### Categories and tags

`categories` is a table, not an enum: `id`, `slug` unique and folded, `label` as the first person wrote
it, `createdAt`. A row appears the first time somebody writes about that kind of thing, so the
vocabulary grows with the site and nobody maintains a list.

`src/lib/tagger.ts` decides both, from the title, the description and the location label, and nothing
else. A term is worth 3 in the title, 2 in the location label and 1 in the description; the highest
scoring term becomes the category, the next five become the tags, and the category is left out of the
tags because a chip repeating it is noise. Ties are broken by position in the title, because in Spanish
the thing comes before the place. Below the threshold of one title mention there is no category at all.

Three lists are written down in that file and none of them is a category: Spanish function words, the
verbs people use to report a loss, and the vague nouns they reach for when they would rather not name
the object. The vocabulary of things is never hardcoded, so the system files a mondadiente the same way
it files a wallet.

The category is nullable on purpose. When the text does not say what the notice is, there is no honest
answer and the card shows no category chip rather than a guess.

Filter chips are the tags two or more active notices carry (`MIN_TAG_OCCURRENCES`). Without the
threshold the first ten avisos fill the chip bar with words that filter down to exactly one result. The
category is not offered as a chip: the card already shows it and it repeats the thing the visitor just
read.

### Search

`q` is matched against `searchText`, which is folded once when the notice is created: lowercase and
accents removed, with the three searchable fields joined. The query is folded the same way, then split
into words, and every word becomes one `contains`, so all of them have to be there and the order the
visitor typed does not matter.

| Visitor types | Finds |
|---|---|
| `camara` | "Cámara fotográfica" |
| `naranja gato` | "Gato naranja con collar verde" |
| `gato unicornio` | nothing |
| `%` | nothing extra, the wildcard is stripped before the term is used |

Two decisions worth stating:

1. **The folding happens in the application, not in a generated column.** Postgres has no immutable
   accent folding function, so `unaccent()` cannot be used in a `GENERATED ALWAYS AS` column without
   wrapping it in a function declared immutable, which is a hack. `foldForSearch` in `src/lib/search.ts`
   is one function with unit tests, and the migration backfills with `translate`, which needs no
   extension beyond PostGIS.
2. **`searchText` is required, with no default.** A write path that forgets it is a type error rather
   than a notice that silently cannot be found.

No trigram index yet: `contains` compiles to `ILIKE '%term%'`, which a sequential scan on one narrow
column answers in a few milliseconds at this size, and the data cache absorbs the repeats. When the
table grows past that, add `pg_trgm` and a GIN index on `searchText`.

`notification_subscriptions` was a Phase 2 stub for email alerts and has been dropped: this site sends no
mail, so a table holding addresses nobody collects had no reason to exist. The stub lives as a 501 route
instead, which states the decision without storing anything.

PostGIS must exist before the first migration runs. On Supabase it is enabled once from the SQL
editor. In CI and local development the extension is installed into `template1` so the Prisma
shadow database inherits it.

## 8. API

All routes are English. Errors use `application/problem+json` with `type`, `title`, `status`.

| Method and route | Purpose |
|---|---|
| `GET /api/posts` | Paginated active listings without contact |
| `GET /api/posts/:id` | Listing detail without contact |
| `POST /api/posts` | Create a listing. The private token is returned in an HttpOnly cookie scoped to `/published`, never in the body |
| `PATCH /api/posts/:id/resolved` | Mark as resolved with the private token |
| `DELETE /api/posts/:id` | Delete with the private token in the `x-delete-token` header |
| `POST /api/uploads/presign` | Presigned B2 upload URL |
| `POST /api/contact/:id` | Reveal contact and log the intent |
| `GET /api/geocode` | Address search proxy with host allowlist |
| `GET /api/stream` | `text/event-stream`. Counts the avisos published since the cursor, per tab. See section 15 |

### Caching model

| Layer | Mechanism | Window |
|---|---|---|
| Listing reads | `unstable_cache` with the `listings` tag | 300 seconds |
| Listing pages | Per request, because they read `params` or `searchParams` | — |
| Publish form | Prerendered | — |
| Mutations | `revalidateTag("listings", { expire: 0 })` | immediate |
| `/api/stream` | Never cached, `no-transform` | — |

## 9. Live updates

How a visitor finds out that somebody published something while they were reading.

**The cursor is a pair, not a timestamp.** `createdAt` and `id`, encoded as `<epochMs>.<uuid>` and
compared in SQL with a disjunction rather than a tuple comparison, because the disjunction is the shape
`listings_status_createdAt_idx` can serve. Two avisos in the same millisecond are ordinary rather than
exotic: a person double tapping the publish button is enough. A timestamp only cursor would leave the
second one behind forever and it would never appear in anybody's live list. The integration suite pins
exactly this case, and it is the one test that a simpler design could not pass.

**The payload is a count.** `{ "count": n }` and nothing else. The agreed behaviour is a button that
says how many avisos are new and refreshes when it is pressed, not a card appearing at the top of the
list: inserting into a list somebody is reading moves the card they are reading, and on a phone that
shift is enough to lose a paragraph. The button sits in the flow above the filters rather than floating,
because a floating control may never cover something interactive and pushing content is not covering it.

**The count is per tab and it ignores the text search and the tags.** A visitor on the found tab is
never told about a lost aviso, because a pill that crosses tabs teaches people to ignore it. But a
visitor searching for something who sees "3 avisos nuevos" and finds none of them is a worse experience
than no pill, so the wording stays on what is certain: avisos in this tab. Making it exact means the
endpoint grows the same filters as the page and becomes a second implementation of the listing query
that can disagree with it.

**The stream closes itself after 25 seconds.** This runs on serverless, where a function has a maximum
life and is killed at it. A stream that lives until the platform kills it ends in an error the browser
cannot tell apart from a network fault. Closing on our own terms is a clean end of stream, `EventSource`
reconnects on its own, and it sends back `Last-Event-ID`, so nothing published in between is missed. A
visitor reopens every twenty five seconds and never notices. `Last-Event-ID` is untrusted input, so it is
validated and a header that is not a cursor starts the stream from now rather than from the beginning.

**A comment every 10 seconds.** Idle connections are closed by proxies with no warning to the
application, and the symptom is a live list that quietly stops updating. A comment is invisible to the
client, so it costs nothing.

**Rate limit: 30 per minute per IP.** A visitor reconnects about two and a half times a minute, so the
budget covers a few tabs and a reload loop while still refusing a script that opens thousands. A refusal
is a 429, and the browser gives up on that connection for good, which is the correct outcome for abuse:
one visitor loses their live updates and the site keeps serving.

**`NOTIFY` is the next step, not this one.** Postgres `LISTEN`/`NOTIFY` would remove the poll. It needs a
dedicated connection holding a `LISTEN`, a trigger on insert, and a pool that survives a database
restart: three more things to be wrong at three in the morning, for a range read an index answers in well
under a millisecond. Recorded rather than paid for.

Known limitation: a visitor whose connection was closed while their tab was in the background may hold a
count that no longer matches the list, because the count is what arrived, not a diff of the page. Pressing
the button is the reconciliation.

Rules that the implementation depends on:

1. The cache is invalidated with `{ expire: 0 }`, not the `max` profile. Someone who just
   resolved or deleted their listing must see it at once, and stale-while-revalidate would show
   them a stale copy for one request.
2. Cached results are serialized, so `Date` values do not survive a cache read. The public view
   model therefore carries ISO strings.
3. Query functions (`run*`) hold the SQL and no caching. The cached wrappers are what pages and
   routes call. Cache directives only exist inside the Next.js runtime, so this split is what keeps
   the queries testable against a real database.
4. Cache Components was evaluated and rejected. Partial prerendering flushed the shell before the
   detail page could decide, so `notFound()` and `redirect()` answered 200 instead of 404 and 307.

### Query parameters for `GET /api/posts`

| Parameter | Rules |
|---|---|
| `page` | Integer, starts at 1 |
| `limit` | Integer, default 20, hard cap 50 |
| `type` | `LOST` or `FOUND` |
| `category` | One category slug, as the tagger wrote it |
| `tags` | Comma separated, up to ten. A notice carrying any of them matches |
| `order` | `recent` by default, or `oldest`. Never sent when it is the default |
| `q` | Free text. Every word has to match, in any order, on a folded copy of title, description, location label and tags. `ILIKE` wildcards escaped |
| `from`, `to` | ISO date bounds on `createdAt` |
| `kind` | `POINT`, `AREA`, or `ROUTE` |
| `bbox` | `minLng,minLat,maxLng,maxLat` for Phase 3 |

### Create payload

Validated with Zod: `type`, `title`, `description`, `locationLabel`, `locationKind`, `lat`, `lng`,
`radiusM`, `contact`, `photoKey`, `routeId`. Coordinates are range-checked for Santa Fe. HTML is
stripped from every text field.

There is no `category` in the payload. The category and the tags are read out of the text by the
tagger inside the create transaction, so a client cannot set them and cannot get them wrong.

### Rate limits

| Action | Limit |
|---|---|
| `POST /api/posts` | 5 per 10 minutes per IP |
| `POST /api/contact/:id` | 10 per hour per IP and 30 per day per listing |
| `POST /api/uploads/presign` | 10 per 10 minutes per IP |
| `GET /api/geocode` | 30 per minute per IP |

### Token flow

1. Creation generates a 32-byte random token in base64url.
2. Only `HMAC-SHA256(token, TOKEN_SECRET)` is stored.
3. The raw token is delivered once, in an `HttpOnly` cookie named `ojete_pending_token`, scoped to
   `/published` with a ten minute lifetime. Client JavaScript never reads it, and it survives a
   refresh or a closed tab, which session storage does not.
4. The success page renders the delete link and offers a button that deletes the cookie.
5. `DELETE` and `PATCH /api/posts/:id/resolved` read the token from the `x-delete-token` header.
   The browser flow uses a confirmation page at `/post/:id/delete?token=` that calls the same route
   with the header.
6. Comparison uses `timingSafeEqual`.

### Photo pipeline

1. The client asks `POST /api/uploads/presign` for a URL. The `Content-Type` is part of the
   signature, so the client cannot upload a different type than the one approved.
2. The client uploads directly to the bucket, bypassing the serverless body size limit.
3. `POST /api/posts` downloads the object, checks the declared type against the magic bytes, decodes
   it with sharp, applies the EXIF orientation to the pixels, drops every metadata field including
   GPS, caps the longest edge at 1600 pixels, and writes the result back over the original key.
4. Anything that fails validation is deleted from the bucket immediately and the listing is refused.

The pure part of this pipeline lives in `src/lib/image-sanitizer.ts` and the storage part in
`src/lib/photo.ts`, so the rules are testable without a bucket.

## 9. Security

| Risk | Mitigation |
|---|---|
| A01 Broken Access Control | No roles. Deletion and resolution require the private token. Contact never appears in listings or detail |
| A02 Cryptographic Failures | HTTPS only with HSTS. Contact encrypted with AES-256-GCM. Tokens signed with HMAC-SHA256 |
| A03 Injection | Prisma parameterization, Zod validation, HTML stripping, strict CSP with a per request nonce |
| A04 Insecure Design | Rate limiting, file size cap, MIME validation, presigned upload constraints |
| A05 Security Misconfiguration | CSP with nonce and `strict-dynamic`, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy. `x-powered-by` hidden |
| A06 Vulnerable Components | Dependabot weekly, `bun audit --audit-level=high` gate in CI, security patches same day |
| A07 Identification and Authentication | No login. Single-purpose private token |
| A08 Software and Data Integrity | Signed uploads, server-side magic byte check, EXIF stripped |
| A09 Logging and Monitoring | Sentry with the restrictive `dataCollection` baseline, structured logs without contact, alerts on error rate |
| A10 SSRF | Single allowed outbound call, the geocoder proxy with a strict host allowlist |

### Content Security Policy

The policy is built per request in `src/proxy.ts` from `src/lib/csp.ts`, because a nonce that
does not change on every request is not a nonce.

1. `script-src 'self' 'nonce-{nonce}' 'strict-dynamic'`. The proxy puts the policy on the request
   headers, where Next.js reads it while rendering and copies the nonce onto every script and style
   it emits, and on the response headers, where the browser enforces it.
2. With `strict-dynamic`, a browser that understands CSP3 ignores `'self'` for scripts: only what
   this response emitted can run. A script injected into the page has no nonce and is blocked.
3. `style-src 'self' 'unsafe-inline'` is the one relaxation, because React needs the `style`
   attribute.
4. A nonce implies per request rendering. The root layout calls `connection()`, so every page
   renders per request whether or not it needs to: the header and the bottom bar are client
   components, and a prerendered page would ship a nonce that no longer matches the response
   header. Data caching is unaffected, it lives in the services.
5. The photo origin is in `connect-src` as well as `img-src`, because the browser uploads the photo
   straight to the object storage with the presigned url.
6. `tests/e2e/hydration.spec.ts` loads every route in a real browser and fails on any console error,
   any policy violation, any failed request, a missing nonce or a navigation that reloads the
   document instead of happening in the browser. A policy that breaks the page fails the suite.

### Monitoring

Sentry is wired through `instrumentation-client.ts`, `sentry.server.config.ts` and
`sentry.edge.config.ts`, and only when `NEXT_PUBLIC_SENTRY_DSN` is set.

| Setting | Value | Why |
|---|---|---|
| `userInfo` | `false` | No visitor IP in a report |
| `httpBodies` | `[]` | The body of `POST /api/posts` carries the contact in plain text |
| `urlQueryParams` | `false` | The private token travels in the query string |
| `httpHeaders` | request and response `false` | `x-delete-token` is a header |
| `cookies` | `false` | The pending token cookie is HttpOnly but readable by the sdk |
| `databaseQueryData` | `false` | Bound parameters carry the token and the contact |
| `replaysSessionSampleRate` | `0` | Replay would film someone reading a contact |
| `tracesSampleRate` | `0.1` | Enough to see a slow notice, cheap enough for a site this size |

Version 11 of the sdk removed `sendDefaultPii` and replaced it with `dataCollection`, whose defaults
collect more than the old restrictive baseline. Spelling the baseline out is the only way to keep the
promise this project makes.

### Amendments to the original SDD

Approved deviations from the initial specification, each with its risk.

| # | Area | Amendment | Risk addressed |
|---|---|---|---|
| E1 | Photo upload | Strip EXIF and re-validate server-side. next/image re-encodes on delivery | Phone photos carry GPS coordinates of the poster's home |
| E2 | `GET /api/posts` | Hard cap of 50 on `limit`, escaped `ILIKE` wildcards in `q` | Bulk scraping and pathological queries |
| E3 | Contact reveal | Dual rate limit per IP and per listing, logs without PII | A single listing drained across many IPs, PII in platform logs |
| E4 | Delete and resolve | Token in `x-delete-token` header for the API, query string only on the human confirmation page | Tokens leaking into access logs and referrers |
| E5 | B2 storage | Lifecycle rule deleting objects older than 24 hours with no listing reference | Orphaned uploads and storage cost |
| E6 | Contact encryption | Versioned key prefix in the ciphertext, for example `v1:`, enabling rotation without bulk rewrite | Long-lived keys with no rotation path |
| E7 | Database | Point-in-time recovery enabled and restore documented in the README | Free-tier pauses and accidental data loss |
| E8 | Geo data model | `locationKind`, `geom geography(Geometry, 4326)`, `radiusM`, GIST on `geom` | Three location shapes in one indexed column |
| E9 | Outbound requests | Geocoder proxy with a strict host allowlist, the exception A10 already anticipated | SSRF through a user-supplied search string |
| E10 | Monitoring | Sentry `dataCollection` spelled out category by category instead of `sendDefaultPii: false`, which version 11 removed | Contact, tokens and cookies leaving the server inside an error report |
| E11 | Content Security Policy | Nonce per request in `src/proxy.ts`, and per request rendering on the pages that ship client components, instead of a hash based policy | The framework scripts blocked, which leaves a site that renders but never hydrates |
| E12 | Search | A folded `searchText` column written by the application, matched one word at a time, instead of `ILIKE` against the original three columns | A visitor typing `camara` or two words in any order finding nothing |
| E13 | Brand | Pacifico as a second font loaded through `next/font`, and a peach drawn with stacked flat shapes instead of one flat body | A mark that reads as an apple, and a brand face applied to body copy |
| E14 | Layout | One phone shaped column, a fixed bottom navigation, and a condensing header, instead of a max width container with inline navigation | A desktop layout that duplicated every decision, and a header that offered nothing once condensed |
| E15 | Privacy | A privacy notice and a data rights page, instead of nothing | Personal data held with no notice of what it is or how to erase it |

### Contact encryption format

`base64(iv ‖ authTag ‖ ciphertext)` from AES-256-GCM with a random 12-byte IV per encryption,
prefixed by the key version. Decryption happens only inside `POST /api/contact/:id`.

## 10. User interface

### Logo

The peach is the owner's own artwork, never an emoji: a 160 px png with a transparent background, at
`src/components/brand/peach.png`. That file is the only one that is not generated. `bun run brand:peach`
derives the two files the site actually serves:

| File | Size | Read by | Why a separate file |
|---|---|---|---|
| `public/brand/peach.png` | 160 px, 9 kB | The interface, by url | A `data:` uri would put nine kilobytes of base64 into the html of every page carrying the wordmark. The browser caches this one instead |
| `src/components/brand/peach-og.png` | 320 px, 27 kB | `peach-og.ts`, server only | Satori cannot fetch a url while it renders and needs the bytes inline. It lives in the source tree because nothing serves it |

Two things the script has to do that are not obvious. It zeroes the colour of every fully transparent
pixel: the supplied artwork carries the peach's own shadow in the RGB channels under alpha 0, and
anything that resamples in straight alpha drags that dark red into the visible edge as a halo. And it
deliberately does not name the `palette` option of the png encoder, not even set to false, because
naming it sends sharp down a path that produces 48 kB where the same pixels encode to 9 kB.

`src/app/icon.png` is the favicon, derived from the same artwork. The flat drawing this replaced was
vector, so it scaled; a 160 px photograph does not, and at 320 px in an Open Graph card it is an
upscale. Lanczos3 with a light sharpen is as close as it gets, because the original is a soft rendered
object and there is no more detail in it to recover. The wordmark stayed `Pacifico` and the tokens were
left alone: `#ff7a45` was already within a few points of the peach in the image, so the palette still
belongs to the mark. What did change is that the mark is now a photograph next to a script wordmark
rather than a flat drawing next to it. That is the owner's call and it stands.

`PeachLogo.tsx` renders an `img` and must never import `node:fs`: it belongs in the browser graph, and
a build that put a filesystem import there failed with the chunking context refusing external modules.
The bytes live in `peach-og.ts`, which starts with `import "server-only"`.

### Palette

Contrast measured against the page background `fondo` (`#FFF9F5`).

| Token | Hex | Contrast on `fondo` | Use |
|---|---|---|---|
| `texto` | `#2B2118` | 15.1:1 | Body text, warm dark brown |
| `primary` | `#C2410C` | 4.6:1 | Buttons, links, focus ring |
| `primary-dark` | `#9A3412` | 7.0:1 | Hover and pressed states |
| `hoja-dark` | `#256029` | 6.9:1 | Resolved badge background, success text |
| `hoja` | `#2F7A3A` | 3.8:1 | Graphics and large text only |
| `durazno` | `#FF7A45` | 2.2:1 | Graphics, icons, and highlights only. Never body text and never a background under white text |
| `fondo` | `#FFF9F5` | n/a | Warm cream page background |
| `borde` | `#F0E4DB` | n/a | Card and input borders |

Rules: body text uses `texto` or `primary`. Any surface under white text uses `primary`,
`primary-dark`, or `hoja-dark`. `durazno` and `hoja` are decoration. Amber is never a text color.

### Typography

Figtree through `next/font`, latin and latin-ext subsets. Scale of 14, 16, 18, 22, 28, 34 px.

Pacifico through `next/font`, weight 400, is the brand face. It is used by the
wordmark and by nothing else: the utility is `font-marca` and the variable is
`--font-script`. Body copy stays on Figtree, because a script face at 14 px is
unreadable and because a brand that uses its display face everywhere uses it
nowhere.

### Layout and navigation

The site is designed for a phone and only for a phone. On a larger screen the
content column is capped at `max-w-md` and centred, which is deliberate: the
layout has one shape instead of two, and there is no desktop breakpoint to keep
in sync.

| Piece | Where | Behaviour |
|---|---|---|
| Header | Top, `sticky` | Brand only. Gradient from `primary` to `primary-dark`, white text. Condenses past 48 px of scroll and gains a drop shadow |
| Bottom bar | Fixed to the viewport | The main navigation: Inicio, Perdidos, Encontrados, Mapa. 56 px tall, safe area padded |
| Publish button | Floating above the bar, listing routes only | A pill on the right. Hidden where the corner is interactive |

Two rules came out of the browser suite and are now part of the design:

1. **A floating control may not cover interactive content.** The publish button
   is hidden on `/publish`, on `/post/...` and on `/map`, where the corner of the
   screen belongs to the map or to the contact button. Every other page keeps
   its own primary action.
2. **The condensing header uses a hysteresis band**, 48 px to condense and 16 px
   to expand. Condensing changes the document height, the browser compensates
   the scroll position to keep content still, and a single threshold turns that
   into an endless update loop. The band is wider than the height the header
   loses, so the state settles.

The scroll state is read with `useSyncExternalStore` and a `false` server
snapshot, so the first client render always matches the server and the header
never jumps after hydration.

### Routes

| Route | Purpose |
|---|---|
| `/` | The lost tab: search, filters, listing grid, pagination |
| `/posts/found` | The found tab, same listing |
| `/post/[id]/[slug]` | Detail with read-only map, contact reveal, share |
| `/post/[id]` | A notice without its slug, redirects to the canonical url |
| `/post/[id]/delete` | Delete confirmation page |
| `/publish` | Publish form with map picker |
| `/published` | Success screen showing the private link once |
| `/map` | Phase 3 stub, "coming soon" |
| `/privacidad` | Privacy notice and data rights |
| `not-found` | 404 with search box and links |

There are two listing routes and no third. Someone who opens the site wants to know what was lost, so
that is what `/` shows, and `/posts/lost` answers 308 to `/` from `next.config.ts`, which is the only
place that can produce a permanent redirect: a `redirect()` in a page is a 307 and tells a crawler the
move might be undone. `/posts/lost` is not in the sitemap for the same reason.

The type is fixed by the route, so it never travels in the query string. A hand edited `?type=FOUND` on
`/` is ignored rather than obeyed.

The two tabs are links inside a `<nav>` with `aria-current="page"`, not `role="tab"`. A tab pattern
promises panels that follow the selection in place; each of these is a separate url that survives being
shared, bookmarked and opened without javascript. Switching tab drops the filters on purpose: carrying a
search for "llave" into the found tab finds nothing and reads as a broken site.

The search field is a `<form method="get">` with the applied filters as hidden inputs, so it works with
javascript off. With javascript on, a keystroke waits 400 ms and then navigates with `router.replace`
inside a transition: one request per pause rather than per letter, and one history entry rather than
one per letter, which would make the back button useless.

### Amicro components in use

Nothing yet, and the reason is concrete rather than taste: the published
`@subhanhq/amicro` package exposes no binary, so the command its own site
documents cannot run. Adopting it means copying a component's source by hand
and adding `motion` as a runtime dependency. That is a decision for the phase
that brings the carousel and the animated grid, not for the layout. See D51.

| Slot | Purpose when it lands |
|---|---|
| Buttons | Primary call to action and contact reveal micro-interaction |
| Loaders | Photo upload, publish submit, and contact reveal pending state |
| Cards | Hover and cascade-stagger entrance for the listing grid |
| Text animations | Hero title entrance on the home page |

## 11. Maps and geolocation

Leaflet with react-leaflet, imported through `next/dynamic` with `ssr: false`. Basemap tiles from
CARTO with OpenStreetMap attribution. The map loads only on `/publish` and `/post/[id]/[slug]`, never
on the home page, protecting the LCP.

| Location kind | Interaction | Stored as |
|---|---|---|
| `POINT` | Address search through `/api/geocode` plus click to drop the pin | `geom` point, `lat`, `lng` |
| `AREA` | Click the center, drag or use a slider to set the radius in meters | `geom` polygon, `radiusM` |
| `ROUTE` | Free polyline trace for a bus line, or pick from the predefined list | `geom` linestring, `routeId` |

Predefined routes live in `src/data/lines/*.geojson`, curated from OpenStreetMap, starting with
Santa Fe to Santo Tome. The bundled line is an approximation and is flagged as such in the data file.
Area searches use `ST_DWithin` against the GIST index.

Accessibility: every map interaction has a keyboard fallback. The address field and manual `lat` and
`lng` inputs produce the same result without a pointer.

## 12. SEO

User-facing metadata is in Spanish. Routes stay English.

| Page | Title |
|---|---|
| Home | `ojete app - Perdidos y encontrados en Santa Fe` |
| Type listing | `Avisos de {tipo} en Santa Fe \| ojete app` |
| Detail | `{titulo} \| ojete app` |

1. Unique meta description per page, 160 characters maximum.
2. Open Graph tags `og:title`, `og:description`, `og:image`, `og:url`, `og:type`.
3. Images come from the file conventions `app/opengraph-image.tsx` for the home page and
   `app/post/[id]/[slug]/opengraph-image.tsx` for each listing. Next injects the tags and caches the
   image with the listing, so no image url is hand written in the metadata.
4. Both images show the same mark as the header, read as bytes through `peach-og.ts` because satori
   cannot fetch a url while it renders. The home card shows it at 280 px and a listing card at 56 px.
5. Twitter card `summary_large_image`.
6. Canonical URL on every page. Detail pages canonicalize to the slug built from the title, and a
   request with a different slug is redirected to it.
7. `robots.ts` allows everything except `/api/` and `/admin/`, and points at the sitemap.
8. `sitemap.ts` includes the static routes and every active listing, with the same slug builder as
   the pages, revalidated hourly. Resolved listings leave the index but stay reachable by link.
9. Semantic HTML: `header`, `nav`, `main`, `article`, `section`, `footer`.
10. Friendly URLs: `/post/{id}/{slug}`.

## 13. Not found page

1. Clear message, search box, links to home and to the type listings.
2. Real HTTP 404 status returned by `not-found`.
3. No automatic redirects.

## 14. Performance and accessibility

Budgets:

| Metric | Target |
|---|---|
| LCP | under 2.5 s |
| CLS | under 0.1 |
| INP | under 200 ms |

Implementation: `next/image` with WebP and AVIF, lazy loading, `priority` on the detail hero,
`revalidate: 300` on listings, WCAG 2.1 AA contrast, ARIA labels, full keyboard navigation, visible
focus rings.

## 15. Testing

| Level | Tool | Scope |
|---|---|---|
| Unit | Vitest | Crypto round trip, token HMAC, Zod schemas, slug builder, rate limit logic, geo queries, search term normalization, location kind defaults |
| Integration | Vitest | Schema, migrations, geo queries, photo pipeline, against a real PostGIS |
| End to end | Playwright | Every button, form and flow a visitor uses, in a desktop and a phone viewport |
| Load | k6 | Listing reads and contact reveal, manual or dispatch triggered |

The end to end suite is the only level that runs a browser, and it earned its place: it found six
defects that every check reading HTML or a status code had missed, including a Content Security
Policy that blocked the framework scripts, a search that silently returned everything, and an upload
that the policy refused.

| Suite | What it walks |
|---|---|
| `hydration.spec.ts` | Policy, nonces, console errors and failed requests on every route, and that navigation happens in the browser |
| `home.spec.ts` | Header, navigation, search box, every filter radio, the type links, the reset link, the map link, the footer |
| `publish.spec.ts` | Both radio groups, every text field, the address search, the three location kinds, the radius slider, drawing, undoing and clearing a line, the predefined lines, the map click, the manual coordinates, the photo upload and its two rejections, and every message the form can show |
| `detail.spec.ts` | Content, badges, the read only map, contact reveal and copy, share, the canonical redirect, 404 for an unknown and for a malformed id, a resolved notice |
| `manage.spec.ts` | The private link: opening it, resolving, deleting, a wrong token, a missing token, and that the token travels in a header |
| `search.spec.ts` | Search by title, word and description, the kind filter, the pager with twenty one notices, a hand edited page number, the public feed and its cap |
| `seo.spec.ts` | Titles, descriptions, canonicals, Open Graph images as real PNGs, robots, the sitemap, resolved notices leaving the sitemap, security headers |
| `a11y.spec.ts` | Language, one `h1`, an accessible name on every control, alt on every image, visible focus while tabbing, heading order, keyboard search, landmarks |
| `responsive.spec.ts` | No sideways scrolling, one column on a phone, controls big enough to hit, the whole publish flow on a small screen |

Two flags exist only for the suite and say so loudly when they are on: `RATE_LIMIT_RELAXED=1`
disables rate limiting, because a run publishes more notices in ten minutes than the production limit
allows in an hour, and `ALLOW_PRIVATE_PHOTO_HOST=1` lets the image optimizer read the local object
storage on `127.0.0.1`.

The integration job runs against a `postgis/postgis` service container, with the `postgis` extension
also enabled in the template database because Prisma builds a shadow database from it. The end to
end job runs against the local Supabase stack instead, because the suite signs in with a real
magic link before anything else and a bare Postgres container has no auth server and no mail
catcher to catch it with.

The photo storage is named nowhere in the code. Every server in play, `s3rver` during development
and MinIO on a machine of its own, speaks S3 and is addressed by a URL that is configured, so
there is no provider to derive a host from and no variable to rename when one is chosen over
another.

### Known limitations

| Limitation | Why | Where it goes |
|---|---|---|
| Search has no trigram index | `ILIKE '%term%'` on one narrow column is a sequential scan, which is fine at this size, and the extension is one more thing to enable on Supabase and in CI | Add `pg_trgm` and a GIN index on `searchText` when the table grows |
| A published notice whose photo object is deleted shows a broken image until the page cache expires | The listing is gone, the cached html is not | Acceptable: the detail page answers 404 |
| The not found page is rendered per request, so a cold cache costs a render | The policy nonce | Acceptable at this traffic |

## 16. Deployment and operations

1. GitHub Actions runs lint, typecheck, unit tests, integration tests, the audit and the end to end
   suite on every pull request, in three jobs.
2. `bun run audit` fails the build on high or critical runtime vulnerabilities.
3. Environments: development, staging, production. Each with its own Supabase, B2 bucket, and
   Upstash instance.
4. Vercel deploys from git. Previews per pull request.
5. Sentry reports errors with the restrictive `dataCollection` baseline described in section 9.
6. Point-in-time recovery enabled on the database, restore procedure in the README.
7. Rollback through Vercel instant rollback on error-rate alerts.
8. The Backblaze bucket needs a CORS rule allowing `PUT` from the site origin, or the browser upload
   fails. The local storage server ships the same rule.
9. Migrations are applied by hand through the `Database migrations` workflow, never on every push,
   so a branch cannot build a schema the site then depends on.
10. The full sequence, the verification a visitor's-eye check before going live, and the restore
    procedure live in `DEPLOY.md`.

## 17. Roadmap

Phase 1, the MVP in this document:

| Milestone | Content |
|---|---|
| M0 | Scaffold, Tailwind tokens, peach SVG logo, security headers, validated env, Amicro components |
| M1 | Prisma schema and raw migrations, AES-256-GCM crypto, Upstash rate limits, B2 storage |
| M2 | Publish form, presigned upload with EXIF strip, map picker, success screen |
| M3 | Home and type listings, detail with read-only map, contact reveal, delete, resolve, 404 |
| M4 | SEO, OG images, robots, sitemap, Phase 2 and Phase 3 stubs |
| M5 | Vitest, Playwright, k6, CI, Sentry, staging and production deploy |

Phase 2: email alerts. Not planned. The site sends no mail, `/privacidad` says so, and the route
answers 501 with a sentence rather than being quietly absent. Live updates are a different thing and
already exist: `/api/stream` pushes to a browser that is already open, sends nothing and stores
nothing. See section 15.

Phase 3: interactive map of all listings, viewport search, `ST_DWithin` area filters, and a curated
route catalog. The live updates stream of the same name is not part of this and is not its map: see
section 15.

## 18. Conventions

1. Routes, file names, identifiers, commits, and docs in English. UI copy in Spanish.
2. No emoji anywhere: no UI, docs, comments, commit messages, or metadata.
3. Latest stable versions. Security patches same day.
4. Zod at every input boundary.
5. Tests travel with the code they cover.
6. Update `WALKTHROUGH.md` at the end of every work session.
7. Semantic versioning with `package.json` as the single source of truth. `MINOR` for backwards-compatible functionality, `PATCH` for bug fixes, security patches, dependency bumps, and documentation. `MAJOR` only for a stable release ready for real production, which is the promotion from `0.x.y` to `1.0.0`.
8. The repository is not initialized yet. No repository, commit, or remote is created without an explicit request.
