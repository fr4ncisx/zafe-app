# WALKTHROUGH

Living progress tracker for ojete app. Updated at the end of every work session, before any commit.

Status values: `TODO`, `IN PROGRESS`, `DONE`, `BLOCKED`.

---

## 1. Current state

| Field | Value |
|---|---|
| Current milestone | M5 — E2E, k6, CI, monitoring, deploy |
| Current status | IN PROGRESS. Redesign phase 4 done: session, the two gates, the account dialog and the sign in button. **Deploy is paused on a design, usability and flow review, per D118.** The six units of that review are written down in section 3 |
| Current version | `0.7.0`, development. `MAJOR` reserved for the production release |
| Last updated | 2026-10-05 |
| Repository | `git@github.com:fr4ncisx/ojeteapp-v2.git`, branch `main`, four commits, **nothing pushed**. The phase 4 session work is uncommitted by owner instruction |
| Local stack | `bunx supabase start`, Postgres on 54322, catcher on 54324. Google is configured and its redirect verified; no application code offers it yet |
| Deployed environments | None |

## 2. Milestone board

| Milestone | Scope | Status | Depends on |
|---|---|---|---|
| M0 | Scaffold, tokens, logo, headers, env, Amicro | DONE | — |
| M1 | Data layer, crypto, rate limits, storage | DONE | M0 |
| M2 | Publish flow with map picker | DONE | M1 |
| M3 | Listings, detail, contact, delete, resolve, 404 | DONE | M2 |
| M4 | SEO, OG images, stubs | DONE | M3 |
| M5 | Tests, CI, monitoring, deploy | IN PROGRESS | M4 |

## 3. Milestones

### M0 — Scaffold and design system

- [x] Git repository and first commit. Done on explicit instruction, see D90. 153 files in one commit, nothing pushed
- [x] `create-next-app` with TypeScript, Tailwind, App Router, `src` directory, no repository created
- [x] Verify the Next.js, React, and TypeScript versions are the latest stable the toolchain supports
- [x] Migrate the project to Bun: `bun.lock`, `bun install`, no `package-lock.json`
- [x] Gate scripts green with Bun and `tsc`: `typecheck`, `lint`, `test`, `audit`, `build`
- [x] Design tokens in `src/app/globals.css`: `durazno`, `primary`, `primary-dark`, `hoja`, `hoja-dark`, `fondo`, `texto`, `borde`
- [x] Contrast audit of every text pair against WCAG AA, recorded in SDD section 10
- [x] Figtree through `next/font`
- [x] Peach logo. Started as a hand-authored SVG, replaced by the owner's own artwork on 2026-10-05:
      `src/components/brand/peach.png` is the source, `bun run brand:peach` derives
      `public/brand/peach.png` for the interface and `src/components/brand/peach-og.png` for the Open
      Graph images
- [x] `src/app/icon.png` generated from the same artwork, `favicon.ico` removed
- [x] Security headers in `next.config.ts`: CSP, HSTS, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy, COOP
- [x] `src/lib/env.ts` with Zod validation and `import 'server-only'`, covered by `src/lib/env.test.ts`
- [x] `.env.example` with every variable documented
- [ ] Install Amicro buttons, loaders, cards, and text animations. Deferred to M2 and M3, see D17
- [x] Base layout: header with logo and nav, `main`, footer
- [x] `not-found.tsx` skeleton with search box
- [x] Placeholder routes `/publish`, `/posts/lost`, `/posts/found` so no link in the shell is dead

### M1 — Data, crypto, rate limits, storage

- [x] Prisma schema for `Listing` with English identifiers
- [x] Migration with raw SQL: PostGIS extension, `geom geography(Geometry, 4326)`, GIST index, area radius check
- [x] `NotificationSubscription` stub model for Phase 2
- [x] `src/lib/prisma.ts` singleton with the `pg` driver adapter
- [x] `src/lib/crypto.ts`: AES-256-GCM with versioned key prefix, HMAC-SHA256 token hashing, `timingSafeEqual`
- [x] `src/lib/rate-limit.ts`: Upstash sliding window, per-IP and per-listing keys, client IP extraction
- [x] `src/lib/storage.ts`: B2 client, presigned PUT with fixed content type, magic byte verification, delete
- [x] `src/lib/image.ts`: allowed formats, size cap, magic byte sniffing
- [x] Unit tests for crypto, image, rate limits, storage, and env
- [x] Integration tests against a real PostGIS database, including the GIST index usage check
- [ ] EXIF strip on upload, server-side re-encode. Lands with the publish flow in M2

### M2 — Publish flow

- [x] Zod schemas shared between the form and the route
- [x] `POST /api/uploads/presign` with MIME and size constraints
- [x] EXIF strip and server-side re-encode before the listing is created
- [x] `GET /api/geocode` proxy with a strict host allowlist
- [x] `/publish` form: type, category, title, description, location, contact, photo
- [x] Map picker: pin, circle with radius, free polyline plus predefined routes
- [x] Predefined route GeoJSON in `src/data/lines/`, starting with Santa Fe to Santo Tome
- [x] Keyboard fallback: address search and manual coordinates
- [x] `POST /api/posts` with rate limiting and HTML stripping
- [x] `/published` showing the private delete link, once, through an HttpOnly cookie
- [ ] Orphan cleanup lifecycle rule on the B2 bucket. Documented, pending bucket configuration
- [ ] Curated bus line data from OpenStreetMap. The bundled line is an approximation

### M3 — Listings, detail, contact, lifecycle

- [x] `GET /api/posts` with pagination, filters, capped `limit`, escaped wildcards
- [x] Home page with search, filters, grid, pagination, ISR
- [x] `/posts/lost` and `/posts/found`
- [x] `/post/[id]/[slug]` with canonical slug redirect and read-only map
- [x] `POST /api/contact/:id` with dual rate limiting and PII-free logs
- [x] `DELETE /api/posts/:id` with `x-delete-token` header
- [x] `/post/[id]/delete` confirmation page
- [x] `PATCH /api/posts/:id/resolved`
- [x] Share button with Web Share API and clipboard fallback
- [x] Full 404 page
- [x] Cache invalidation on publish, resolve and delete, with immediate expiry
- [x] Verified end to end against the local stack: publish, detail, contact, wrong token 401, resolve with badge, delete with 404

### M4 — SEO and stubs

- [x] `generateMetadata` per route with Spanish titles and unique descriptions
- [x] Canonical URLs and Open Graph tags
- [x] Static home OG image and dynamic per-listing OG image, both with the peach mark
- [x] Twitter summary card
- [x] `robots.ts` and dynamic `sitemap.ts`
- [x] `/map` stub for Phase 3
- [x] Phase 2 stub for notification subscriptions, answering 501 with a known contract

### M5 - Quality and operations

- [x] Vitest suites for crypto, schemas, slug builder, rate limits, geo queries
- [x] Playwright E2E covering the full lifecycle
- [x] Every button, form and flow an ordinary visitor uses, in a desktop and a phone viewport
- [x] A regression guard for the Content Security Policy: console, nonces, failed requests, hydration
- [x] k6 load script for reads and contact reveal
- [x] GitHub Actions: lint, typecheck, unit, integration, E2E with `postgis/postgis` service
- [x] `bun audit --audit-level=high` gate
- [x] Dependabot configured for weekly updates
- [x] Sentry with the restrictive `dataCollection` baseline
- [x] Search folds accents and matches every word, in any order
- [x] Deploy sequence, verification checklist and restore procedure written in `DEPLOY.md`
- [x] Migrations applied by hand through a workflow, never on every push
- [x] `.gitignore` audited against every file on disk: dumps, credentials, generated fixtures and agent residue excluded
- [x] Phone shaped layout, bottom navigation, brand face and redrawn peach, privacy and data rights page
- [ ] Staging deploy on Vercel, then production. Blocked on accounts the owner has to create
- [ ] Point-in-time recovery verified, restore procedure rehearsed once
- [ ] Promote version to `1.0.0` once production is verified end to end

### Defects the browser suite found

Every one of these passed a check that read HTML or a status code, and none of them would have been
visible to a visitor using curl. This is the argument for having the suite.

| # | Symptom a visitor saw | Cause | Fix |
|---|---|---|---|
| 1 | Nothing on the site was clickable, no form worked, the list stayed a skeleton | `script-src 'self'` with no nonce blocked the thirteen inline scripts Next.js emits, so no page ever hydrated | Nonce per request in `src/proxy.ts`, per request rendering where client components ship, plus `hydration.spec.ts` as the guard |
| 2 | Photos never appeared | The image optimizer refuses a private host as an SSRF vector, and local storage is on `127.0.0.1` | `dangerouslyAllowLocalIP` behind `ALLOW_PRIVATE_PHOTO_HOST`, only for a private host |
| 3 | Typing in the search box and pressing Buscar returned the whole list | A radio group always submits, so `type=` and `category=` arrived and failed validation, and the page fell back to listing everything | Empty values are read as no filter, in the schema, with unit tests |
| 4 | "Falló la subida de la foto" on every publish | `connect-src 'self'` blocked the presigned `PUT` to the object storage. It would have failed in production too | Photo origin added to `connect-src`, and a CORS rule on the bucket |
| 5 | Choosing "Una zona (círculo)" and publishing was always refused | The slider showed 300 m while the value stayed empty | `withLocationKind` sets the radius when the kind becomes `AREA`, as pure logic with tests |
| 6 | "Ya lo guardé" did not hide the private link | The cookie was written with `Path=/published` and deleted with `/` | Both use `TOKEN_COOKIE_PATH` |
| 7 | "Ver mi aviso" after publishing led to a 404 | The link had no slug and no route accepted a bare identifier | `/post/[id]` redirects to the canonical url |
| 8 | On `/posts/lost`, choosing "Encontrados" silently did nothing | The route segment always wins over the query | The type control becomes links on the type pages |
| 9 | Tapping a card or the share button did nothing, and drawing a route on the publish form lost points | The new bottom navigation is fixed to the viewport and covered whatever sat at the bottom of the screen | `scroll-padding-bottom` so the browser keeps scrolled-to content clear of the bar, and the floating publish button is hidden where the corner is interactive |
| 10 | Revealing a contact crashed the page into "This page couldn't load" | The condensing header changed the document height, the browser compensated the scroll position to keep content still, and the single threshold flipped the header back and forth until React gave up | Hysteresis band, wider than the height the header loses |
| 11 | The privacy page would have rendered but never worked | It was the only page with no client component, so it was the only one prerendered, and a prerendered page ships a nonce that no longer matches the per request policy | `connection()` in the root layout, so every page renders per request |

### Phase 1 of the redesign: what shipped

Mobile only, the brand, and the bottom navigation. The peach was redrawn three times before it stopped
looking like an apple: the cues that matter at 24 px are a silhouette taller than it is wide, a base that
narrows, a cleft that dips well below the lobes, and a leaf that does not sit on top of the cleft.
105 end to end tests, up from 97.

### Phase 2 of the redesign: what shipped

Two halves, one session. The first half is the data underneath the filters: the category and the tags are
read out of the text instead of asked for. The second half is the interface over it: two tabs, a debounced
search, and an ordering.

The category is no longer asked for. It is read.

- [x] `ListingCategory` enum dropped, `categories` table added, `listings.categoryId` and
      `listings.tags` added, GIN index on `tags`
- [x] `src/lib/tagger.ts`, pure logic with 20 unit tests
- [x] Category row created on first use, so the vocabulary grows with what people write
- [x] `notification_subscriptions` dropped: this site sends no mail, so the table had no reason to exist
- [x] Tags searchable, `search_text` carries them
- [x] Filter chips built from the tags two or more notices carry, as links with `aria-pressed`
- [x] "Qué es" removed from the publish form, and `listingCategorySchema` with it
- [x] Category and tags shown on the card and on the detail page
- [x] Two polished tabs: `/` is the lost tab and `/posts/lost` answers 308 to it
- [x] `/posts/[type]` replaced by `/posts/found`, since one value does not need a segment
- [x] 400 ms debounced search, `router.replace` in a transition, hidden inputs keep the no-js form
- [x] Ordering chips: `recent` and `oldest`, the default never travelling in a url
- [x] `id` added as a tie breaker so two avisos sharing a timestamp cannot swap pages
- [x] Bottom navigation down to three destinations, and `buildPageHref` moved to `src/lib/link-query.ts`
- [x] 404 no longer links to the route that moved

Gates: 215 unit, 37 integration, 111 E2E.

Two things the tests caught that are worth keeping in mind when the tagger is improved. The word that
names the thing becomes the category and is deliberately **not** offered as a filter chip, so a chip bar
never repeats the category. And the choice is not always the noun a human would pick: for "Llave con
llavero de madera" the category came out as `Llavero`, because the tagger weighs the description too and
"llavero" appears there. That is the correct behaviour for statistics, so the browser tests assert the
group exists and the wording is left to the tagger's own unit tests.

### Design review: the first time anyone looked at the product

Everything above was measured by tests. Green is a statement about buttons and responses, not
about whether a person understands the site, and nobody had looked at it until the owner said the
bottom bar made it feel like a native mobile app. He was right, and looking confirmed it and found
more. The screenshots are in `tests/.output/review/`, which is gitignored; they are taken with a
Pixel 5 profile against the production build with three real avisos published through the form.

| What | Where | Why it is wrong |
|---|---|---|
| The name appears three times | header, home hero, footer | The hero block was written before there was a header, and nobody removed it. A brand repeated twice on one screen reads as unfinished |
| Navigation exists in three places | bottom bar, in-page pills, footer | Perdidos and Encontrados are already a control inside the page. The bottom bar repeats it and adds nothing |
| The bottom bar itself | fixed bottom, translucent, icon over an 11px label, floating pill above it | That is the iOS tab bar and the Material FAB. On the web they say "app", and this is a site |
| The floating publish button covers a photo that is a link | list pages | Breaks section 3 rule 6 of `AGENTS.md`, which this project wrote for itself |
| The conjunction "o" is capitalised | account dialog divider | In Spanish "o" is never capitalised in running text. The string is correct and a CSS `uppercase` class breaks it |
| "Buscá por texto, tag o zona" | SEO description | "tag" is an anglicism in the one text that reaches a search engine |
| "Este endpoint acepta POST" | the 405 body | "recurso" is the Spanish word |
| "Aviso en ojete app" | OG image | The brand is "Ojete" |

"Humanos es gestión" in the footer reads as a typo to anyone who does not know the studio. It is
the studio's name and it stays; it is recorded here so nobody spends an hour on it.

The logo is not what the owner believed it was. `Wordmark` renders name, peach, sparkle, and the
sparkle **only exists on the home page**, behind a prop. The header and the footer render it
without. Three renderings of one mark, and no leading sparkle anywhere.

The privacy notice has four statements that are simply false, which is worse than the jargon the
owner objected to:

| It says | Reality |
|---|---|
| The description cites the GDPR | This is an Argentine site. The body correctly cites Ley 25.326 de Santa Fe |
| "when accounts with Google exist" | They exist. The file comment says "when accounts land" and they landed |
| "two cookies" | There are more now: the session cookie and the PKCE verifier |
| "every notice carries how many times it was opened and how many times a contact was asked for" | There is no counter in the schema. Not one, on either count |

It needs rewriting rather than correcting. The studio signs it off: it is a legal document.

### How it scales, which was asked and mostly answered itself

| Concern | State |
|---|---|
| 1000 tags | `LIMIT 24` with a minimum occurrence count. The cloud shows the 24 most used and does not grow |
| 1000 listings | The tag aggregation is an `UNNEST` over the active set and the GIN index covers the array. Trivial at this size |
| Pagination | Real. Capped at 50 per page and 500 pages, and a hand edited page number cannot exceed them |
| Search | **The only real cliff.** `search_text LIKE '%word%'` per word, with no trigram index. Invisible at 1000 rows, a sequential scan per word at 100000. Logged as a risk with the escape hatch written down (D45) |

The recommendation is to not add the trigram index yet. An index nobody needs costs on every write,
and the number to watch is the p95 of `GET /api/posts` after launch.

### The one thing nobody had asked about: the crop

The uploader uses `fit: "inside"` with `withoutEnlargement`, so the original aspect ratio is
preserved and nothing is cropped at upload. The crop happens at display, and it is **a different
crop in each place**: `aspect-4/3` with `object-cover` on the card, `aspect-3/2` with
`object-cover` on the detail page. The same photograph is cut two ways, and on a site whose whole
purpose is "is this mine?", losing the edges of the frame is a functional failure and not a
cosmetic one. The fix is one ratio everywhere and one crop at upload, with sharp's `position:
"attention"` choosing the region rather than the middle.

### The units, in the order they should be built

| # | Unit | Touches | Risk |
|---|---|---|---|
| 1 | Visible cleanup: the duplicate logo, the capitalised "o", three anglicisms | `page.tsx`, `AccountModal.tsx`, two SEO strings, the OG image | Low. The brand tests check the header has the mark, not that the hero repeats it |
| 2 | The privacy notice in plain language, with the four false claims removed | `privacidad/page.tsx` | Low in code, high in consequence. The studio approves the text |
| 3 | Filters that already exist behind no control | `ListingViews.tsx`, `search.spec.ts` | Low. `kind`, `from`/`to`, `category` and `limit` are already validated, tested and work in the URL. The pattern is `chipClass` + `Link` + `aria-pressed`, so this is copying two blocks |
| 4 | Remove the bottom bar | `BottomNav.tsx`, `layout.tsx`, `globals.css`, **4 test files and 8 tests**: `a11y`, `home`, `hydration`, `responsive` | The highest. See below |
| 5 | The recovery counter | new column, the resolve flow, `page.tsx` | Needs a decision before it can be honest |
| 6 | Image moderation | the upload route, a new outbound exception | Blocked on a policy decision |


**Units 1 and 2 shipped.** The hero wordmark is gone and the notice is rewritten. What the rewrite removed was not only jargon: it removed four false statements, and two sentences in the first draft of it were themselves wrong before the code was checked against them. It had claimed the notice publishes without a photo, and it said someone "accepts" before the contact is shown. The form refuses to publish without a photo, and the contact is shown on request, so both were corrected against the source before anything was committed. Verifying a privacy notice against the code is the only way it stays true; the four that had drifted are what happens when nobody does.
Unit 4 last because it is the only one that breaks tests. The accessibility part is not cosmetic:
that bar is currently the only `navigation` landmark holding "Publicar" and "Mapa", and without it

**Unit 3 shipped.** Three filters that had been validated, wired into the query and tested since the first day, with no control anybody could reach. Two of them needed nothing at all: `kind` and the date range were already in the url, so a chip was the whole change. The third needed one query: a category cloud with the same shape and the same caps as the tag cloud, joined on `categoryId` rather than read out of the tags array.

The category is one at a time and the tags stack, which is the deliberate difference. A lost key is also a lost thing that is also metal, so narrowing helps. The category is the site's own guess at what a notice is, and two of them together is a contradiction rather than a narrowing.

Two bugs were written and caught before anything was committed. The date row was first drawn only when a date was already applied, which made it impossible to ever apply one: the control that sets the filter was hidden behind having the filter. And the category test assumed that two notices about keys land in the same category, which the tagger does not promise and did not do. The test now asserts the filter rather than the tagger's judgement, which belongs to the tagger's own unit tests.
those two destinations have no landmark at all. That has to be answered before the unit is built,
not after.

Unit 5 is the count the owner asked for: "N santafesinos tuvieron Ojete", with the sparkle at both
ends, counting lost notices that were resolved. It cannot be built honestly as described, and the
reason is worth more than the feature. Marking a notice resolved is one button, and it means either
"someone found it" or "I gave up". Nothing in the data distinguishes the two, so the count would
claim credit for people who recovered nothing. The fix is one question at the moment of resolving,
"¿Lo recuperaste?" against "¿Dejás de buscar?", one nullable column, and counting only the first.
The query itself is trivial and the existing `(type, status, createdAt)` index covers it.

Unit 6 splits in two, and only one of them is automatable. NSFW is a solved problem:
Google Cloud Vision SafeSearch, which the owner already has an account for, a fraction of a cent per
image, rejecting only `VERY_LIKELY` on adult and violence. Whether a photograph **matches the text**
is not, and no API does it well; a false positive on "gato con collar verde" costs more than the
problem it solves. The honest answer is a report button with a takedown path, and there is no
report button at all, which is the larger gap of the two. There is also a policy blocker:
section 4 rule 5 of `AGENTS.md` denies outbound HTTP by default with the geocoder as the only
exception, so this would be the second one and it needs a host allowlist entry of its own.

### Open questions, in the order they block work

1. Where do "Publicar" and "Mapa" live if the bottom bar goes, and what is their landmark?
2. Is the logo symmetric, with sparkles at both ends, in all three places?
3. Does the resolve flow ask why, so the counter can be true?
4. Is Cloud Vision allowed as the second outbound exception?
5. The studio signs off the privacy text, not this file.

## 4. Decision log

| # | Date | Decision | Reason |
|---|---|---|---|
| D1 | 2026-10-04 | Next.js monolithic, no Express | One deploy, no CORS, shared types. Separation adds cost without benefit at this scale |
| D2 | 2026-10-04 | Vercel hosting | Native ISR, edge, previews, OG images |
| D3 | 2026-10-04 | Supabase PostgreSQL with PostGIS | Managed Postgres with branch-per-environment and geo support |
| D4 | 2026-10-04 | Backblaze B2 for photos | S3-compatible, cheap egress, CDN included |
| D5 | 2026-10-04 | Rate limiting only, no captcha | Publishing stays under 30 seconds. Captcha added later only if abuse appears |
| D6 | 2026-10-04 | English routes and code, Spanish UI | Consistency across the codebase with a Spanish-speaking audience |
| D7 | 2026-10-04 | Amicro for micro-interactions | Ready components instead of hand-written animation code |
| D8 | 2026-10-04 | Map in Phase 1 for publish and detail | Location is core value for lost and found. Exploration map stays in Phase 3 |
| D9 | 2026-10-04 | Free polyline plus predefined routes | Works for any bus line without blocking on data curation |
| D10 | 2026-10-04 | Amendments E1 to E9 accepted | Original SDD revised for privacy, leakage, and abuse risks |
| D11 | 2026-10-04 | Resolve endpoint in the MVP | Gives the `status` field a purpose and reduces duplicate posts |
| D12 | 2026-10-04 | Semantic versioning with `package.json` as the only source | `MINOR` for features, `PATCH` for fixes, `MAJOR` only for the production-ready release |
| D13 | 2026-10-04 | No repository or commits without an explicit request | Version control stays under user control |
| D14 | 2026-10-04 | TypeScript 6.0.3 and ESLint 9.39.5 instead of 7.x and 10.x | `typescript-eslint` peers cap at `<6.1.0` and `eslint-plugin-react` peers cap at `^9.7`. Newest versions the full lint pipeline supports |
| D15 | 2026-10-04 | `bun audit --audit-level=high` as the security gate | Bun has no `--omit=dev`, so the gate names the single documented dev-only advisory by GHSA instead |
| D16 | 2026-10-04 | Bun as the only toolchain, `tsc` for type checking | Explicit user decision. `packageManager` field pins the version, npm lockfile removed |
| D17 | 2026-10-04 | Static CSP with experimental SRI instead of nonces | Nonces force dynamic rendering and kill ISR on the listing pages. SRI keeps static output and removes `unsafe-inline` from `script-src` |
| D18 | 2026-10-04 | Amicro components deferred to M2 and M3 | The library ships as copy-paste source with no CLI, and the site is a client-rendered app. Components land with the first interactive UI, together with the `motion` dependency |
| D19 | 2026-10-04 | Palette split into `primary` plus `primary-dark` and `hoja` plus `hoja-dark` | `durazno` under white text measured 2.6:1 and `hoja` 4.0:1. Both now decoration only, with dedicated dark variants for surfaces |
| D20 | 2026-10-04 | Prisma 7.10.0 stable, not the 8.0 release candidate | An RC is not a stable release. Revisit when 8 goes stable and the adapter API settles |
| D21 | 2026-10-04 | Geo handled by a hand written SQL migration instead of Prisma extensions | Declaring `extensions = [postgis]` reported drift on managed providers and in the shadow database. PostGIS lives in `template1` locally and in CI, and is enabled once on Supabase |
| D22 | 2026-10-04 | npm overrides for `deepmerge-ts` 8.0.2 and `mysql2` 3.24.5 | Both carry high advisories through the Prisma CLI only. Patched versions exist, so no exception list entry is needed |
| D23 | 2026-10-04 | Generated Prisma client gitignored, `build` runs `prisma generate` first | Keeps generated code out of the tree while Vercel still gets a working client |
| D24 | 2026-10-04 | Vitest split into `unit` and `integration` projects | Unit tests need no database. Integration tests fail loudly instead of silently skipping when PostGIS is missing |
| D25 | 2026-10-04 | Predefined routes live in `src/data/lines/*.json`, imported by the client | The original `data/lines` path cannot be bundled by the map component. GeoJSON stays the format and stays hand editable |
| D26 | 2026-10-04 | Private token travels in an HttpOnly cookie, not in the response body | Client JavaScript never reads it, and it survives a refresh or a closed tab, which session storage does not. Scoped to `/published` with a ten minute lifetime |
| D27 | 2026-10-04 | Photo pipeline split into `image-sanitizer.ts` pure and `photo.ts` storage | The re-encode rules are testable with sharp alone, no bucket and no environment |
| D28 | 2026-10-04 | Rate limiting degrades to a per instance window instead of failing closed | Failing closed took publishing offline during a Redis outage. The shared counter stays authoritative when reachable, and `degraded` is reported for alerting |
| D29 | 2026-10-04 | `B2_ENDPOINT` override plus a local S3 server for development | The whole publishing path, including EXIF stripping, is verified locally without a Backblaze account. MinIO is gone from Docker Hub, so `s3rver` serves locally |
| D30 | 2026-10-04 | Photon called without the `lang` parameter | Photon only accepts de, en, fr and it and answers 400 otherwise. Spanish goes through the accept-language header |
| D31 | 2026-10-04 | Cache Components dropped in favour of `unstable_cache` and `revalidate` | With Cache Components the detail route became partially prerendered, so `notFound()` and `redirect()` could no longer set the HTTP status: a wrong slug answered 200 instead of 307, and a missing id answered 200 instead of 404. Correct status codes are a hard requirement of the spec |
| D32 | 2026-10-04 | The public view model carries ISO strings instead of `Date` | The data cache serializes results, so a cached `Date` comes back as a string and `relativeTime` crashed with `a.getTime is not a function` |
| D33 | 2026-10-04 | Mutations invalidate with `{ expire: 0 }` instead of the `max` profile | With stale-while-revalidate, resolving or deleting left one stale response where the user still saw an active listing. A person waiting on their own action needs the truth now |
| D34 | 2026-10-04 | Query functions split from cached wrappers | `use cache` and `unstable_cache` only exist inside the Next.js runtime. Keeping `run*` functions plain is what makes them testable against the real database |
| D35 | 2026-10-05 | The policy moved from `next.config.ts` to `src/proxy.ts`, with a nonce per request | A static `script-src 'self'` looks strict and passes every check that reads HTML, and leaves a site that renders but never hydrates. A nonce needs a fresh value per request, which only the proxy can produce |
| D36 | 2026-10-05 | Pages that ship client components render per request through `connection()` | A prerendered page carries scripts without a nonce, which the browser refuses. Only three pages had to change, and data caching is untouched |
| D37 | 2026-10-05 | `dangerouslyAllowLocalIP` exists, gated behind a private host and an explicit flag | The image optimizer blocks private addresses on purpose. Local development needs it, production never does, and the flag alone cannot weaken a public host |
| D38 | 2026-10-05 | `RATE_LIMIT_RELAXED=1` exists for the end to end suite only | The suite publishes more in ten minutes than the production limit allows in an hour. The flag is absent from `.env.example` and warns loudly on every boot |
| D39 | 2026-10-05 | Empty query values mean no filter, in the schema | A radio group always submits, so `type=` is what a normal search sends. Treating it as invalid made the search return everything, which looks like a successful search |
| D40 | 2026-10-05 | The type control becomes links on `/posts/{type}` | The route segment already fixes the type, so a radio group there accepted a choice and ignored it |
| D41 | 2026-10-05 | Sentry 11 with `dataCollection` spelled out, replacing `sendDefaultPii: false` | Version 11 removed the old option and its defaults collect more. Each category is switched off for a named reason: bodies carry the contact, query strings carry the token |
| D42 | 2026-10-05 | Search stays a literal substring match for now | It matches the documented `ILIKE` behaviour, and a folded column with a trigram index is a schema change that belongs to its own milestone. Recorded as a known limitation |
| D43 | 2026-10-05 | A folded `search_text` column, written by the application and matched one word at a time | `ILIKE` against the original columns meant `camara` found nothing for `Cámara` and two words in the wrong order found nothing at all. The folding lives in `foldForSearch` because Postgres has no immutable accent folding function for a generated column |
| D44 | 2026-10-05 | `search_text` is required with no default | A write path that forgets it becomes a type error instead of a notice that silently cannot be found. It is exactly the failure the integration tests hit while this was being built |
| D45 | 2026-10-05 | No trigram index yet | `ILIKE '%term%'` on one narrow column answers in milliseconds at this size and the data cache absorbs the repeats. `pg_trgm` is one more extension to enable on Supabase and in CI, and it is documented as the next step rather than paid for now |
| D46 | 2026-10-05 | Migrations run through a manual workflow, never on every push | A migration applied automatically by a branch would leave production expecting a schema the deploy does not have. Manual, after a person reads the diff |
| D47 | 2026-10-05 | The deploy sequence lives in `DEPLOY.md` | The order touches accounts and a database that cannot be undone. Writing it down once means the staging rehearsal and the production run follow the same steps |
| D48 | 2026-10-05 | `tests/fixtures` is generated and gitignored, not committed | The three fixture files are written by `bun run fixtures:images` with sharp, so their bytes follow the installed version. Committing them means a binary diff in the history whenever sharp changes a byte, for files no human reads. The E2E job already ran the command on its own. A missing fixture now fails with the command that builds it |
| D49 | 2026-10-05 | `.gitignore` covers database dumps and credentials under other extensions | `DEPLOY.md` tells you to take a `pg_dump` before a restore. A custom format dump holds every listing, contacts included as ciphertext, and nothing ignored it. Also added `*.key`, `*.p12`, `*.pfx`, `*.sqlite*`, `*.db` |
| D50 | 2026-10-05 | `CLAUDE.md` is removed and ignored | It was a one line `@AGENTS.md` pointer for a tool this project does not use. Next.js re-creates it on `next dev` when it detects an agent, so ignoring it keeps it out of the repository instead of leaving it to be re-added. `AGENTS.md` is the single set of rules |
| D51 | 2026-10-05 | Amicro stays deferred: `@subhanhq/amicro` publishes no binary | The command its own site documents fails with "could not determine executable to run". The components are copy paste source and they need `motion` as a runtime dependency. Adopting it is a decision for the phase that brings the carousel and the animated grid, and it goes through the dependency audit with it |
| D52 | 2026-10-05 | The site is designed for a phone only, one centred column everywhere | A desktop layout duplicates every decision and every test. On a larger screen the column is capped and centred, so there is one shape to keep correct. The desktop E2E project stays as a smoke check |
| D53 | 2026-10-05 | Navigation moves to a fixed bottom bar, and the header carries the brand only | The header was wordmark plus two links, which does not fit a 390 px screen next to a script wordmark. Putting navigation at the bottom means the condensed header has nothing to hide, and it gives the two type tabs a permanent home |
| D54 | 2026-10-05 | The floating publish button only appears on listing routes | It sits over the bottom right corner. On the publish form that corner is the map, on the detail page it is the contact button, and on the map page it is the whole surface. A floating control may not cover interactive content |
| D55 | 2026-10-05 | The condensing header uses a hysteresis band, 48 px to condense and 16 px to expand | Condensing changes the document height, the browser compensates the scroll position to keep content still, and a single threshold turns that compensation into an endless update loop. The browser suite found it as a crash while revealing a contact |
| D56 | 2026-10-05 | The root layout calls `connection()` so every page renders per request | The header and the bottom bar are client components, and a prerendered page would ship a stale nonce, which is the exact failure that broke hydration in M5. One line in the layout states the invariant for every route, present and future |
| D57 | 2026-10-05 | `scroll-padding-bottom` on `html` | The bottom bar is fixed to the viewport, so anything the browser scrolls into view has to keep clear of it. Without this, focusing a control leaves it under the bar and the tap lands on the navigation |
| D58 | 2026-10-05 | The site is called `Ojete`, not `ojete app` | The owner named it. `siteName`, every title, the Open Graph alt text, the header and two tests follow |
| D59 | 2026-10-05 | A privacy and data rights page at `/privacidad`, with the Instagram as the contact channel | The notice says what is stored, what is not, the two cookies that exist and what deleting an aviso means. There is no mail and no email address, so the channel is the private link or the Instagram |
| D60 | 2026-10-05 | The category is read out of the text and nobody is asked for it | The owner asked for it and for the argument: `OBJECT` and `PET` were two boxes that everyone answered wrong half the time, and the vocabulary of what people actually lose fits in neither. The category is nullable on purpose, because no category is an honest answer and a guess is not |
| D61 | 2026-10-05 | The tagger writes no vocabulary of things down | Only three lists are in the code, and none of them is a category: Spanish function words, the verbs people use to report a loss, and the vague nouns they reach for when they do not want to name the object. Everything else is discovered at runtime, so a site about mondadientes has never heard of mondadientes and still files them |
| D62 | 2026-10-05 | A tie on term weight is broken by position in the title | "Perdí las llaves en el parque" scores `llave` and `parque` the same. Breaking it alphabetically or by length handed the category to whichever noun was longer, so a park became a category. In Spanish the thing comes before the place, and word order is what carries that |
| D63 | 2026-10-05 | A tag is offered as a chip only from its second occurrence | With no threshold the first ten avisos fill the chip bar with words that filter down to exactly one result. That reads as a broken filter and teaches people not to touch it. The threshold is a number in one place, `MIN_TAG_OCCURRENCES` |
| D64 | 2026-10-05 | The category is not offered as a filter chip | It repeats the card's own category chip. Chips filter on the attributes, the category is read from the title, and a visitor who wants that kind of thing searches for its name |
| D65 | 2026-10-05 | Every list on the page is named with `aria-label` | Three `ul` elements now sit under `main`, and the responsive test that counted columns by `main ul li` started counting wrapped chips. Named lists are also what lets a test say what it means instead of reaching for a selector |
| D66 | 2026-10-05 | `/` is the lost tab and `/posts/lost` answers 308 to it | Someone who opens the site wants to know what was lost. A third view showing both was a tab that hid half of what you came for. The redirect lives in `next.config.ts` because it is the only place that can answer 308: `redirect()` in a page is a 307, which tells a crawler the move might be undone |
| D67 | 2026-10-05 | The type is fixed by the route and never travels in the query string | A hand edited `?type=FOUND` on `/` used to be obeyed. Now the route decides, so a shared link cannot smuggle in the other tab |
| D68 | 2026-10-05 | The tabs are links with `aria-current`, not `role="tab"` | `role="tab"` promises panels that follow the selection in place. These are separate urls that have to survive being shared, bookmarked and opened without javascript, and `aria-current="page"` is the honest marker |
| D69 | 2026-10-05 | Switching tab drops the filters | Carrying a search for "llave" into the found tab finds nothing, and a tab that lands on an empty list reads as a broken site rather than as a fresh start |
| D70 | 2026-10-05 | The search debounces 400 ms and navigates with `router.replace` in a transition, with no fetch and no AbortController | One request per pause instead of one per letter, and one history entry instead of one per letter, which would make the back button useless. A hand rolled request would mean reading the rendered list out of a string and replacing it: the same result with more code and a second place where the list can be wrong. `router.replace` inside a transition already discards a superseded result |
| D71 | 2026-10-05 | The search is still a real form, with the applied filters as hidden inputs | The debounce is an enhancement. With javascript off it is an ordinary `GET` form that carries the tags and the order with it, so the feature does not depend on the enhancement |
| D72 | 2026-10-05 | Two orderings, `recent` and `oldest`, and the default never in a url | Every option beyond those two would be an ordering nobody asked for, and an ordering nobody uses is a sort the database plans for on every request. Leaving the default out keeps the commonest link on the site short |
| D73 | 2026-10-05 | `id` breaks the ordering tie | Two avisos published in the same millisecond would otherwise swap places between page 1 and page 2, which looks like a pagination that loses results. The uuid is an arbitrary order, and an arbitrary order that does not move is exactly what is needed |
| D74 | 2026-10-05 | `buildPageHref` moved to `src/lib/link-query.ts` | Both a server component and a client component need it. Importing it from a view module drags that module's graph, and anything a client component pulls in has to survive being bundled for the browser |
| D75 | 2026-10-05 | The bottom bar has three destinations | With `/` being the lost tab, an "Inicio" tab was the same place under a different name, and a fourth tab would be a state between the two |
| D76 | 2026-10-05 | `pageOpenGraph` in `src/lib/site.ts` | Next merges page metadata over the layout field by field, and a page that declares `openGraph.title` came out without the `type` the layout set. A page that says anything about itself now says all of it |
| D77 | 2026-10-05 | The peach is the owner's artwork, a raster, and the hand-drawn SVG is gone | Explicitly requested. The drawing had been redrawn three times to stop reading as an apple, which is what a drawing this simple costs; a photograph does not have that problem. What is lost is resolution independence, so the derivation is explicit: see D78 |
| D78 | 2026-10-05 | Two derived files from one source, and a script that owns the difference | The interface renders by url, because a `data:` uri would put 9 kB of base64 into the html of every page with the wordmark. Satori cannot fetch a url while rendering, so the Open Graph images get the bytes inline from a server only module. Two consumers that cannot share one mechanism is the reason there are two files and not one |
| D79 | 2026-10-05 | `PeachLogo.tsx` may not import `node:fs`; the bytes live in `peach-og.ts` | The build failed with "the chunking context does not support external modules (request: node:fs)". The logo is in the browser graph, so anything it imports has to survive being bundled for the browser. The split is also the right shape: a rendering component and an asset reader |
| D80 | 2026-10-05 | The build script zeroes the colour under transparent pixels | The supplied artwork carries the peach's own shadow in the RGB channels of pixels whose alpha is zero. Most renderers premultiply and never look at it, so the file looks right in every tool, and anything that resamples in straight alpha drags that dark red into the visible edge. 8 478 of 16 000 pixels were affected |
| D81 | 2026-10-05 | The png encoder option `palette` is never named, not even as `false` | Measured, not guessed: naming it sends sharp down a different path that encodes the same pixels to 48 kB instead of 9 kB. A comment in the script so the next person does not "tidy" it back |
| D82 | 2026-10-05 | The tokens and the wordmark were left alone when the mark became a photograph | `#ff7a45` was already within a few points of the peach in the image, so the palette still belongs to the mark. What did change is that the mark is now a photograph next to a script wordmark, which mixes two visual languages. That is the owner's call and it stands |
| D83 | 2026-10-05 | Live updates arrive over SSE and the payload is a count, not a listing | The owner's decision was a button that says how many avisos are new. A card appearing at the top of a list moves the card the visitor is reading, and on a phone that shift loses a paragraph. The route sends `{count}` and nothing else, and the client refreshes |
| D84 | 2026-10-05 | The cursor is `createdAt` plus `id`, not a timestamp | Two avisos in the same millisecond are ordinary: double tapping the publish button is enough. A timestamp only cursor leaves the second one behind forever, and it never appears in anybody's live list. The integration suite pins exactly that, and it is the one test a simpler design could not pass |
| D85 | 2026-10-05 | The stream closes itself after 25 seconds and lets the browser reconnect | This runs on serverless, where a function is killed at a maximum life. A stream that lives until the platform kills it ends in an error the browser cannot tell from a network fault. Closing on our own terms is a clean end of stream, `EventSource` reconnects by itself and sends `Last-Event-ID`, so nothing published in between is missed |
| D86 | 2026-10-05 | The count is per tab and ignores the text search and the tags | A pill that crosses tabs teaches people to ignore it. One that counts avisos a search will never show is worse than no pill, so the wording stays on what is certain: avisos in this tab. Making it exact means a second implementation of the listing query that can disagree with it |
| D87 | 2026-10-05 | A rate limited stream answers 429 and lets the connection die | The alternative is a stream that stays open and silent, which needs the client to poll a second endpoint to learn it was throttled. One visitor losing their live updates is the correct outcome for abuse, and the site keeps serving |
| D88 | 2026-10-05 | The SSE framing lives in `src/lib/sse.ts` and the cursor logic in `src/services/notice-cursor.ts` | The framing is a handful of string rules that are one missing newline away from working in a test and dropping every message in production. The cursor is pure on purpose: importing it from the module that holds Prisma dragged env validation into a unit test about a string, which is what actually happened |
| D89 | 2026-10-05 | `NOTIFY` is recorded as the next step rather than built | It needs a dedicated `LISTEN` connection, a trigger on insert, and a pool that survives a restart: three more things to be wrong at three in the morning, for a range read an index answers in well under a millisecond |
| D90 | 2026-10-05 | The repository exists, with one initial commit and nothing pushed | Explicit owner instruction, which supersedes the rule against `git init` on our own. Remote `git@github.com:fr4ncisx/ojeteapp-v2.git`, branch `main`. **Nothing is pushed until the owner says so**, and the instruction is explicit about that |
| D91 | 2026-10-05 | One initial commit rather than a reconstructed history | The project was developed without version control, so any split would have fabricated states that never existed, and the intermediate ones would not have compiled. `WALKTHROUGH.md` already is the history: milestones, eleven defects, D1 to D89 and a session log |
| D92 | 2026-10-05 | `.gitattributes` normalizes line endings to LF | Without it every file is CRLF on Windows and LF on CI, so a diff between them is the whole file. It also matters for the shell scripts under `scripts/`, which a CRLF shebang stops the kernel from executing. The brand PNGs are marked binary: satori reads them at build time and a corrupted byte is a broken share preview |
| D93 | 2026-10-05 | Sign in is a magic link with PKCE, not a six digit code and not the implicit flow | The redirect carries `?code=`, never a token in the url, so a session cannot leak through history, referer or a shared link. A pasted code is a value a person can mistype and paste into the wrong box; `verifyOtp` is also not available in the installed supabase-js, 2.117. Confirmed end to end against the local stack: request, catcher, redirect, 303, cookies |
| D94 | 2026-10-05 | Rate limits run before the session check | The limiter is a cheap map lookup and `getUser()` is a round trip to the auth server. The other order spends the expensive call on requests that were never going to be allowed, which under load is how an auth service falls over |
| D95 | 2026-10-05 | `readSession` calls `getUser()` and never `getSession()` | `getSession()` trusts the cookie without asking anybody, so a session that was revoked or expired would keep working until the jwt says otherwise. One network call per read is the price of the answer being true |
| D96 | 2026-10-05 | The browser suite signs in once in `global-setup.ts` and shares a state file | The first version asked for a link per test and the suite throttled itself into failing: GoTrue allows one magic link per address every `max_frequency`, five seconds in the local stack, so the hundredth seed was rejected with "you can only request this after 0 seconds". Raising the limit would have hidden the shape of the problem. One real sign in before any test runs costs one email, and the run is 1.4 minutes shorter |
| D97 | 2026-10-05 | The session state file is generated and gitignored, like the image fixtures | It is a cookie jar, so it is a credential even when it is only good for an hour against a local database. `/tests/.auth/` sits next to `/tests/fixtures/` for the same reason: rebuilt on every clone and every CI job |
| D98 | 2026-10-05 | `gates.spec.ts` opts out of the shared session with `test.use` | The suite runs signed in because publishing needs it, and that would have quietly turned the 401 contract tests into assertions about an authenticated caller. The file states the empty state itself, so the test and its precondition sit together |
| D99 | 2026-10-05 | The catcher poll filters messages by `Created` | The catcher keeps every message it ever received. A poll that found nothing new yet would return the link from the previous run, whose code is already spent, and the failure would point at the callback instead of at a stale message. This was a latent bug before the rate limit made it visible on every test |
| D100 | 2026-10-05 | There are no Google credentials in the environment of the application | Supabase holds the OAuth client secret and the application only names the provider, so a client id and secret for Google are never a variable of this project. They exist locally only to configure the stack: `config.toml` references `env(GOOGLE_CLIENT_ID)`, the file stays committable, and in the hosted project they go in the authentication settings of the dashboard |
| D101 | 2026-10-05 | `skip_nonce_check` is true locally and has to go back to false in production | The nonce is what ties the callback to the request that started it. Skipping it is only safe when nothing else shares the origin, which is exactly what the local stack is |
| D102 | 2026-10-05 | One account dialog, owned by a provider in the root layout | The two gated flows are a form and a button on a notice, and neither can own the dialog it has to open. Two dialogs would be two dialogs that drift, and the drift would show up as a Spanish sentence that exists in one place and not the other |
| D103 | 2026-10-05 | The dialog is remounted with a fresh key on every open, never reset from an effect | Resetting on open means setting state during an effect, which costs an extra render and is what the lint rule is for. A fresh mount gets the same result for free, and it also means the dialog never opens on the screen of a link sent on a previous visit |
| D104 | 2026-10-05 | A 401 opens the dialog and nothing already typed is lost | The alternative is a line of red text that says "necesitás entrar a tu cuenta" and leaves the visitor to hunt for the account screen while holding a paragraph they wrote. The dialog opens on top of what they typed and they press send again |
| D105 | 2026-10-05 | The backdrop is blurred, and the focus trap is a real trap | A dialog that dims the page leaves the form behind it looking editable, and the instinct is to keep typing into a field that will not receive it. Blurring says the page is somewhere else. The trap exists because without it a Tab past the last control walks into the page behind, and a reader keeps hearing the publish form under a dialog that is still on top of it |
| D106 | 2026-10-05 | The dialog does not restore focus to a trigger that cannot take it | A form that disables its send button while the request is in flight loses focus the moment it does, and a disabled button cannot hold focus. Focusing it on close would be a silent no-op, and the test that pretended otherwise would be asserting a browser behaviour rather than the product's. The guard is the honest version, and the browser suite found it by failing |
| D107 | 2026-10-05 | There is no voluntary sign in button in the header | The header carries the brand alone, and a button beside it changes the header's height on scroll, which is the endless update loop the hysteresis band exists to avoid. An account is needed to publish and to see a contact, so those two answers are the entry points. It is a real gap rather than a decision with nothing behind it: somebody who wants an account before publishing has nowhere to ask for one |
| D108 | 2026-10-05 | The email shape moved to `src/validations/auth.ts` and both sides import it | It was an inline schema in the route, so the form would have written the sentence again, and a validation message written twice is one that drifts. The unit test pins the exact string for that reason, not only that an address is refused |
| D109 | 2026-10-05 | The header draws an "Entrar" button, and only for a visitor without an account | The two 401 answers are the entry points, which is enough for somebody who already wants to publish and not enough for somebody who wants an account and nothing else. The owner's call: one control in the header, restrained, and nothing that appears only on scroll |
| D110 | 2026-10-05 | The button is drawn from the cookie on the server, without the round trip `readSession` makes | `readSession` calls `getUser()` and verifies the token, which is right for a gate and the wrong price for a label on every page of the site. The gap is bounded and stated in the code: a cookie that outlived a sign out would hide the button, and the consequence is not a wall because both gated flows open the same dialog anyway |
| D111 | 2026-10-05 | The sign in button has a fixed height in both scroll states | Condensing the header changes the height of the document, the browser compensates the scroll position, and that is the loop the hysteresis band exists to break. A control whose height does not vary cannot widen the delta, so the band keeps its 32 pixels against a loss of 8. The browser suite asserts the budget rather than the pixels, because the pixels will move and the band is the invariant |
| D112 | 2026-10-05 | The photos will live on MinIO when there is a machine for it, and `s3rver` stays the development default | The owner's decision. It costs nothing in the code because MinIO speaks the same S3 protocol the local server does, so adopting it is six values in `.env`. Nothing is deployed, so there is no bucket to create and no account to open |
| D113 | 2026-10-05 | The object storage variables are named `OBJECT_STORAGE_*` and no host is derived from a region | The names used to carry `B2_` and the client built its host as `https://s3.{region}.backblazeb2.com`, which put one company's idea of where a bucket lives inside the storage layer. The owner's first question about the storage was "why not MinIO", and the honest answer was that the code said Backblaze in three places while running nothing of the sort. 75 references renamed, and `B2_ACCOUNT_ID` deleted rather than renamed: no code ever read it and MinIO has no equivalent |
| D114 | 2026-10-05 | `OBJECT_STORAGE_ENDPOINT` is required and `forcePathStyle` is always true | Path style addressing is what both servers in use need; a bucket inside a host name is a bucket neither can resolve. The flag used to be derived from whether an endpoint override was present, which was a second way of asking the same question, and Backblaze wanted the opposite. One reachable position is not a setting, so it is a constant with the reasoning next to it |
| D115 | 2026-10-05 | `README.md`, `DEPLOY.md` and `SDD.md` were corrected rather than left describing a container that no longer exists | The README told a new clone to `docker run` the PostGIS container the project abandoned in phase 4, on a port that is not the one in use, and to run `migrate dev` where `migrate deploy` is right. Documentation that lies is worse than documentation that is missing: whoever finds it believes it until it fails |
| D116 | 2026-10-05 | The end to end job runs the local Supabase stack instead of a `postgis` service container | The suite signs in with a real magic link before it does anything else, because publishing and revealing a contact are behind an account. A `postgis` container has no auth server and no mail catcher, so the job would have failed in `global-setup.ts` before the first test ran. The price is boot time on a cold runner, and the alternative was an end to end job that never signs in, which is a gate that is only tested where nobody looks |
| D117 | 2026-10-05 | There is no schema drift check after `migrate deploy`, on purpose | The one that was there compared the datasource with itself and was wrapped in `\|\| true`, so it could not fail. The real version compares the database against the schema file and would fail every run, because the geography columns and their spatial indexes are written by raw SQL and Prisma does not model them, per D21. A check that cannot be made to mean anything is worse than no check, because it reads as coverage. What verifies a migration landed is the integration suite, which asserts the geometry and the GIST index against the real database |
| D118 | 2026-10-06 | The design and usability review comes before any deploy work | The owner stopped the deploy sequence to point out that the site had been built to completion without anybody looking at it. He was right: every gate was green the whole time and none of them can tell whether a person understands the site. The screenshots in `tests/.output/review/` are the first artefact in this project produced by looking rather than by asserting |
| D119 | 2026-10-06 | The trigram index is not added yet, and the p95 of `GET /api/posts` is the number that decides it | Extends D45. The cliff is real and it is documented, but an index nobody needs is paid for on every write, and the search is not the bottleneck at a thousand rows. Paying for it before there is a measurement would be guessing |
| D120 | 2026-10-06 | The recovery counter is not built until the resolve flow asks why | The owner asked for "N santafesinos tuvieron Ojete". Marking a notice resolved is one button that means both "someone found it" and "I gave up", so the count would claim credit for people who recovered nothing. One question at the moment of resolving, one nullable column, and counting only "lo recuperaste" makes the sentence true. A counter that flatters is worse than no counter |
| D121 | 2026-10-06 | Whether a photo matches its text is not checked by a machine | No classifier does this well, and a false positive on "gato con collar verde" costs more than the abuse it prevents. NSFW is a different question and it is automatable with Cloud Vision SafeSearch. The gap that actually matters today is that there is no report button at all |
| D122 | 2026-10-06 | The home page no longer renders a second wordmark | The header is the brand and it is on every page. The hero block was written before the header existed and nobody removed it, so the name appeared twice on the first screen anybody sees. What is left is the line that says what the site is, which is what the page was for. The `sparkle` prop on `Wordmark` now has no caller, and it is the one the recovery counter needs, so it stays until D120 is resolved |
| D123 | 2026-10-06 | The privacy notice is written for a reader, not for a lawyer | Every sentence that needed a second read was rewritten, which is what removed "texto plano", "base de datos", "contadores" and "sesión abierta". Counting cookies was also dropped: it is the most technical thing on the page and it helps nobody, so the page says what each one does instead. The four false statements went with them, including the GDPR reference on an Argentine site and a promised view counter that is not in the schema. The studio signs this off, not the repository |
| D124 | 2026-10-06 | The category filter takes one value and the tag filter takes several | A lost key is also a lost thing and also metal, so stacking tags narrows and is useful. The category is the tagger's own judgement of what the notice is, so two categories at once is a contradiction rather than a narrowing. The filter was already validated as a single slug; the interface now matches what the schema could always do |
| D125 | 2026-10-06 | The date filter offers "Hoy" and "Esta semana" instead of a date picker | A date input on a phone is a small target that opens a calendar nobody thinks of as a filter, and the answer to "show me what is new today" should be a tap. The window is computed from the current time on each render rather than hardcoded, so it does not drift |
| D126 | 2026-10-06 | The category test asserts the filter and not the tagger's grouping | The first version seeded two avisos about keys and expected both in one category. The tagger decided otherwise, correctly: it can call one "Llave" and the other "Llaves". A test that asserts a judgement another module owns fails for a reason that has nothing to do with what it is testing, and the fix is to assert the mechanism: the category reaches the url, the chip shows as on, the result is never larger, and tapping again takes it off |
| D127 | 2026-10-06 | One photo box everywhere, and the whole photo is shown | The card drew a 4/3 box and the notice drew a 3/2 box, both with `object-cover`, so the same photograph was cut two different ways depending on where you were looking at it. On a site whose whole question is "is this the thing I lost", an edge that got cut is a functional failure and not a cosmetic one. Everything is 4/3 now and `object-contain`, so the box is the same and nothing is hidden. The uploader still uses `fit: "inside"`, so the stored file keeps the original ratio and nothing is destroyed at rest |
| D128 | 2026-10-06 | The lockup is symmetric and the mark is drawn the same way everywhere | The sparkle existed only at the right and only on the home page, so one brand was drawn three ways. The owner's description of the logo, a sparkle at each end, is what it is now: a `lockup` flag that puts one at each side, used by the header, the footer and the counter. One lockup in one component is the reason it is a flag and not three pieces |
| D129 | 2026-10-06 | Resolving a lost notice asks why, and the counter counts one of the two answers | Resolving used to be one button meaning both "someone found it" and "I gave up". The site wants to say how many people got their thing back and that number cannot be honest without the distinction. `RECOVERED`, `GAVE_UP` and `UNKNOWN`, where the third is what a row written before the question is counted as, because a backfill would be inventing data. Only lost notices are asked: a found notice was handed over, which is not a recovery and is not counted |
| D130 | 2026-10-06 | A resolve request without a body is accepted and stored as UNKNOWN | An old bookmarked private link, or a client from before the question, has to keep working. Refusing it would break the one thing on this site that cannot be asked for again, and the cost of guessing wrong on a missing reason is one uncounted notice |
| D131 | 2026-10-06 | The counter line is absent until somebody has recovered something | A zero reads as a failure rather than as a young site. There is nothing to say on day one, and a sentence with a zero in it says the site has never worked |
| D132 | 2026-10-06 | A notice does not have to carry a photograph | Three layers said no: the form returned "Subí una foto antes de publicar", the api required the key and the column was NOT NULL. A licence plate with nothing to photograph, a document, a set of keys on a ring, is the most common lost and found case in the country and the site could not accept it. The title and the zone already identify it, and the search folds accents so "patente AB123CD" is findable, so refusing the notice bought nothing. Nullable rather than an empty string, because an empty key is a photograph that does not exist and every reader would have to know that "" means no picture rather than a broken one. A key without a content type is refused rather than guessed at |
| D133 | 2026-10-06 | A notice with no picture says so, in words, under a drawn mark | The empty box has to look like a decision rather than a failure. The mark is the same drawn line as every icon on the site, never a symbol character, and the words carry the meaning: "Sin foto" on the card, "Esta persona no subió foto" on the notice. Nothing was written about why: a notice without a picture is not an excuse, it is a notice |
| D134 | 2026-10-06 | The photo fixtures are real photographs, downloaded, with a drawn fallback | They were a flat orange rectangle with the words "foto de prueba" on it. Enough to prove the upload path and useless for looking at the site, because a rectangle has no subject, no depth and no edges, and those are what a crop destroys. Picsum, pinned ids so a red test can be retold, a seed for a different look, `FIXTURE_PHOTOS=generated` for an offline machine, and a warning rather than a CI failure when the network is not there |
| D135 | 2026-10-06 | No notice may carry coordinates a person typed | The publish form had a latitude field and a longitude field, both free text numbers, and the help text offered coordinates as a second way in. A coordinate nobody checks against the map is a notice in the wrong place that still looks like an answer: one digit off puts a lost cat in the middle of the river. It is also not a thing anybody can do, because nobody who lost their keys knows the latitude of the corner. The map is the only way to place a notice and the address search is the only way to get close to one, because it resolves a thing a person can read. The fields are gone and the test asserts they are |
| D136 | 2026-10-06 | The bottom navigation is gone and the publish action moved to the header | A translucent bar with three tabs and a pill floating above it is the iOS tab bar plus the Material button, which is what made the owner read the site as an app. It also broke this project's own rule, because a fixed control sat on top of the photograph, which is a link. The elevation came with it: filled, rounded, primary, thumb sized, fixed height in both scroll states so the condensing band stays honest. `scroll-padding-bottom` went with the bar |
| D137 | 2026-10-06 | The map is a link beside the tabs and not a third tab | Perdidos and Encontrados are two views of one list, which is what a tab pair means. The map is a different kind of page, a full screen surface, so calling it a tab claims it filters this list when it does not. It sits outside the nav, which carries `aria-current` for the page you are on, and the footer keeps it as a second way in |
| D138 | 2026-10-06 | A contact is a way to be reached, not a string | One free text field meant typing "WhatsApp 341 555 1234" and getting that sentence back to read off a screen into another app. The kind is chosen first and the field asks for the shape the application needs: digits for WhatsApp, a handle for Instagram, an address for email. The reader gets a button that opens the application instead of a number to retype, with the value visible underneath because a link whose destination you cannot see is a link nobody trusts. A row written before the question is shown as it always was, because guessing which application it meant would be a guess |
| D139 | 2026-10-06 | WhatsApp numbers are normalised with the Argentine country code | A number without one opens the wrong conversation or none, and nobody types their own number with 54 in front of it. The code is added rather than asked for, and `wa.me` is what opens it. Instagram opens in the app when it is installed, email goes through `mailto:` so the mail client is the person's own |
| D140 | 2026-10-06 | The footer says Made in Santa Fe and names its author | "Perdidos y encontrados en Santa Fe, Argentina" repeated the name of the site next to the name of the site and said nothing. The copyright line read like a company that does not exist. A site that asks strangers to trust it with their phone number says who is behind it, so the handle links to the repository where the whole thing can be read |
| D141 | 2026-10-06 | Internal chat and a notification panel are planned, not built | The contact kinds keep the conversation outside the site: WhatsApp, Instagram, email. The owner's direction is a chat inside the platform with a notification panel, so nobody has to hand over a phone number at all. Three rules are already decided. The chat closes when the notice is marked resolved and it does not reopen, because a closed conversation that can be restarted is not closed. The history is stored, because a chat that cannot be read back is not a chat. And nothing here changes the contact kinds: the chat is the safer default and the button that opens WhatsApp stays for the person who prefers it |

## 5. Risks and open questions

| Item | State | Note |
|---|---:|---|
| Supabase free tier pauses idle databases | Open | E7 covers PITR. Confirm plan tier before launch |
| OSM and CARTO tile usage policy | Open | Fine at MVP traffic. Check fair-use limits before growth |
| Predefined bus line data | Open | Curate Santa Fe to Santo Tome from OSM, then extend |
| Token in confirmation page URL | Accepted | E4 keeps the API header-based. Magic-link exposure is unavoidable without accounts |
| Web Crypto availability on the runtime | Open | Verify AES-GCM support on Vercel Node runtime during M1 |
| Geocoder provider | Open | Photon proposed. Fallback is Nominatim with a compliant User-Agent |
| TypeScript 7 upgrade | Blocked | `typescript-eslint` declares `typescript >=4.8.4 <6.1.0`. Revisit when the peer range widens |
| ESLint 10 upgrade | Blocked | `eslint-plugin-react` 7.37.5 declares `eslint ^3 ... ^9.7`. Revisit with the plugin release that adds v10 |
| Search index | Open | No trigram index, by D45. Watch the p95 of `GET /api/posts` after launch, the migration comment says where to add it |
| Backblaze bucket CORS | Open | The browser uploads with a presigned `PUT`, which needs a CORS rule. The local server ships one. The rule to apply is written out in `DEPLOY.md` |
| CI has never run on GitHub | Open | The workflow is written, both YAML files parse, and every step passes locally in the same order. It has still never executed: the first push is the first run, and the end to end job now boots the Supabase stack on a cold runner, which is the part most likely to need a tweak. The owner is holding the push deliberately, to spend no runner minutes before the rest is ready |
| Staging and production deploy | Blocked | Not on the accounts alone any more. The owner stopped this sequence: the design, the usability and the user flow get approved first, per D118. After that it needs the accounts he creates: Vercel, Supabase with point in time recovery, an S3 compatible host for the photos, Upstash and Sentry |
| Dev-only high advisory in `braces` | Accepted | Reached through `eslint-config-next` to `fast-glob`. No patched version exists upstream, npm suggests downgrading Next config to 14.x. Lint-time only, absent from the production bundle. Runtime audit reports zero findings |
| `NODE_ENV=development` in the local shell | Open | Breaks `next build` prerendering with `useContext` errors. Build with `NODE_ENV=production` or remove it from the shell profile |
| Next.js agent files generator | Open | `next dev` re-adds its rules block to `AGENTS.md`. Keep our sections intact above the markers |
| `unrs-resolver` postinstall blocked by Bun | Accepted | Bun blocks install scripts by default and lint passes without it. Keep it blocked unless a resolver breaks, then add it to `trustedDependencies` deliberately |
| PostGIS in the Prisma shadow database | Open | `migrate dev` needs PostGIS in `template1`. Applied locally, and the CI service container does the same in both jobs |
| PostGIS on Supabase | Open | Must be enabled once from the Supabase SQL editor before the first migration deploys |
| Moderating uploaded photographs | Open | There is none today. NSFW is solvable with Cloud Vision SafeSearch, which would be the second exception to the outbound HTTP rule and needs a host allowlist entry. Whether a photograph matches its text is deliberately not automated, per D121, which leaves the report button as the real gap |
| The recovery counter cannot be true as specified | Open | Resolving a notice does not record whether anyone found it, so counting lost and resolved claims credit for people who gave up. D120 blocks the feature on one question in the resolve flow |
| `prisma migrate reset` requires explicit consent | Accepted | Prisma blocks destructive commands in AI harnesses. Never needed: the search migration was reconciled with one `ALTER COLUMN` on the local database instead of a reset |
| Local S3 server for development | Done | `s3rver` on port 4568 backs the local upload flow and now ships the CORS rule the real bucket needs. Both CI jobs run it |
| Backblaze bucket configuration | Open | Lifecycle rule for orphan cleanup and the public CDN URL are still pending in the real bucket. Both are in `DEPLOY.md` |
| Predefined bus line accuracy | Open | The bundled Santa Fe to Santo Tome line is an approximation and is flagged as such. Replace with OpenStreetMap `route=bus` data |

## 6. Session log

| Date | Milestone | What was done | Next step |
|---|---|---|---|
| 2026-10-04 | Planning | SDD drafted, stack fixed, amendments E1 to E9 accepted, docs created | Initialize the repo and run M0 |
| 2026-10-04 | M0 | Created `SDD.md`, `WALKTHROUGH.md`, `AGENTS.md`, `README.md`, `.env.example`, `.gitignore`, `.dockerignore` | Run `create-next-app`, then apply the design tokens |
| 2026-10-04 | M0 | Scaffolded Next.js 16.3.8 with React 19.2.8, Tailwind 4, `src` dir. Restored `AGENTS.md` after the generator replaced it. Pinned TypeScript 6.0.3 and ESLint 9.39.5 after hitting upstream peer walls. All five gates green | Design tokens, peach SVG logo, security headers, `src/lib/env.ts` |
| 2026-10-04 | M0 | Migrated to Bun 1.4.2 with `bun.lock`, removed `package-lock.json`, upgraded Vitest to 5.0.3. `tsc` is the typecheck gate. Audit gate names the ignored GHSA | Design tokens, peach SVG logo, security headers, `src/lib/env.ts` |
| 2026-10-04 | M0 | Design tokens, peach logo, `icon.svg`, Figtree, static CSP with SRI, validated env with 6 unit tests, header, footer, 404 with search, placeholder routes. Fixed two contrast failures in the hover palette. Version bumped to 0.1.0 | M1: Prisma schema, raw PostGIS migration, crypto, rate limits, B2 storage |
| 2026-10-04 | M1 | Prisma 7.10.0 with the `pg` adapter, schema and two migrations applied against a real PostGIS 3.5 container. Crypto, image, rate limit, storage and env libraries with 46 unit tests and 8 integration tests. Fixed two advisories with overrides. Version bumped to 0.2.0 | M2: publish flow, presigned upload, map picker, geocode proxy |
| 2026-10-04 | M2 | Publish flow verified end to end against a local S3 server: presign, PUT, create 201, HttpOnly cookie, `/published` link, and the stored photo re-encoded from 2400x1800 with EXIF to 1200x1600 without it. 127 unit tests. Version bumped to 0.3.0 | M3: listings, detail, contact reveal, delete, resolve, 404 |
| 2026-10-04 | M3 | Listings, filters, detail with read-only map, contact reveal, share, resolve and delete verified end to end. Tried Cache Components and reverted it: partial prerendering swallowed the 404 and the canonical redirect. Fixed a cache serialization crash by moving dates to ISO strings. 159 unit and 26 integration tests. Version bumped to 0.4.0 | M4: SEO, OG images, robots, sitemap, stubs |
| 2026-10-04 | M4 | `robots.txt`, dynamic `sitemap.xml`, static home OG image and per-listing OG image with the shared peach geometry, verified as rendered PNGs. `/map` stub and a 501 notifications contract for the next phases. Version bumped to 0.5.0 | M5: E2E, k6, CI, Sentry, deploy |
| 2026-10-05 | M5 | Playwright suite of 97 tests over every button, form and flow a visitor uses, in a desktop and a phone viewport, plus a policy and hydration guard. It found eight defects, including a policy that blocked hydration, photos the optimizer refused, a search that silently returned everything, an upload the policy refused, a zone that could not be published and a private link that would not hide. Fixed all of them, replaced Sentry's removed `sendDefaultPii` with an explicit `dataCollection` baseline, added CI in three jobs, Dependabot and the k6 script. 170 unit and 26 integration tests. Version bumped to 0.6.0 | Create the Vercel, Supabase, B2, Upstash and Sentry accounts, then staging |
| 2026-10-05 | M5 | Search folded: a required `search_text` column written by the application, one `contains` per word, so `camara` finds "Cámara" and two words match in any order. Verified in the browser, 185 unit and 30 integration tests. Added `DEPLOY.md` with the account sequence, the bucket CORS rule, the verification checklist, the restore procedure and the launch gate, plus a manual migration workflow. Version bumped to 0.7.0 | Create the accounts, deploy staging, rehearse the restore |
| 2026-10-05 | M5 | Audited `.gitignore` against every file on disk instead of trusting the patterns. Found the one that mattered: `DEPLOY.md` tells you to take a `pg_dump` before a restore and nothing ignored `*.dump`, so a `git add .` after a restore rehearsal would have pushed every listing. Added dumps, credentials under other extensions, generated fixtures, editor and OS residue. Removed the duplicate `/src/generated/prisma` and the redundant `/tests/load/.env`. Deleted `CLAUDE.md`, a pointer file for a tool the project does not use, which Next.js re-creates on `next dev`. `tests/fixtures` is now gitignored: the three files are written by `bun run fixtures:images` with sharp, so their bytes follow the installed version and committing them only churns the history. The E2E helper now fails with the command that builds them instead of an `ENOENT`. No version bump: repository hygiene only, nothing shipped changed | Create the repository and run `git status --porcelain` as the final check |
| 2026-10-05 | M5 | Redesign phase 1: the site is now a phone shaped column with a fixed bottom navigation, the brand is Pacifico next to a peach redrawn until it stopped reading as an apple, the header carries the brand alone and condenses on scroll, the floating publish button only appears where it cannot cover something interactive, and `/privacidad` states what is stored and how to erase it. Three defects found by the suite and fixed: the bottom bar swallowing taps, the condensing header looping until React crashed the page, and the privacy page being the one route left prerendered without a matching nonce. 105 end to end tests. Amicro did not land: the published package exposes no binary, so D18 stands and nothing was installed. No version bump, this session already moved to 0.7.0 | Phase 2: two tabs, debounced search, chips, dynamic categories and tags |
| 2026-10-05 | M5 | Redesign phase 2, part one: the category is read out of the text instead of asked for. Dropped the `ListingCategory` enum for a `categories` table the site fills in itself, added `tags` with a GIN index, and wrote `src/lib/tagger.ts`, pure logic that weighs a term by where it appears and breaks a tie on word order, with no vocabulary of things written down anywhere. Removed the "Qué es" control from the publish form and the fixed category radios, and put the filter chips back as tags two or more avisos carry. Dropped `notification_subscriptions`, which had no reason to exist on a site that sends no mail. The unit tests found two real defects in the tagger before it ever ran in a browser: the reporting verbs outranked the thing that was lost, and a park became a category because it was a longer noun. 205 unit, 33 integration and 106 E2E tests. No version bump, this session already moved to 0.7.0 | Phase 2, part two: the two type tabs, 400 ms debounced search, ordering |
| 2026-10-05 | M5 | Redesign phase 2, part two: the interface over the tags. `/` is now the lost tab and `/posts/lost` answers 308 to it from the config, because that is the only place that can be permanent, so there are two listing routes and not three. `/posts/[type]` became `/posts/found` rather than a segment that accepts one value. The tabs are links with `aria-current` and not `role="tab"`, because each one is a url that has to survive being shared and opened without javascript, and switching tab drops the filters on purpose. The search waits 400 ms after the last keystroke and navigates with `router.replace` inside a transition, with no fetch and no AbortController; it is still a real `GET` form with the applied filters as hidden inputs, so the debounce is an enhancement and not a dependency. Two orderings, with `id` as a tie breaker so two avisos sharing a timestamp cannot swap pages. Moved `buildPageHref` out of the view module, because a client component now needs it and everything a client component imports has to survive being bundled for the browser. The 404 was still linking to the route that moved, which is the one defect the suite caught: the browser suite refused it as a failed request because the redirect made Next prefetch the destination over https on a local http server. 215 unit, 37 integration and 111 E2E tests. No version bump, this session already moved to 0.7.0 | Phase 3: SSE with a database cursor, and the pill that says how many avisos are new |
| 2026-10-05 | M5 | The peach is now the owner's own artwork. The hand-drawn SVG and `peach-paths.ts` are gone, and with them the reason the drawing existed: it had been redrawn three times to stop reading as an apple, which is what a drawing this simple costs. The artwork is a 160 px png that already had a transparent background, so the first thing it needed was not a background removed but its own shadow erased: it carried the peach's colour in the RGB channels under alpha 0, and 8 478 pixels were affected. `bun run brand:peach` owns the difference between the two consumers that cannot share one mechanism, the interface by url at 9 kB and satori by inline bytes at 27 kB. Measured on the way: naming sharp's png `palette` option, even as `false`, encodes the same pixels to 48 kB. The build then failed with "the chunking context does not support external modules" because `node:fs` had reached the browser graph, so the bytes moved to a server only module. One false alarm worth recording: a screenshot looked like the mark was squashed, and measuring the boxes showed three exact squares. The 320 px Open Graph version is an upscale and cannot be otherwise; Lanczos3 with a light sharpen is as close as a soft rendered object gets. 215 unit, 37 integration and 111 E2E tests. No version bump, this session already moved to 0.7.0 | Phase 3: SSE with a database cursor, and the pill that says how many avisos are new |
| 2026-10-05 | M5 | Redesign phase 3: live updates. `GET /api/stream` is a real Server Sent Events stream that polls every three seconds and sends `{count}`. The cursor is `createdAt` plus `id`, because two avisos in the same millisecond are ordinary and a timestamp only cursor would leave the second one behind forever; the integration suite pins that case and it is the test a simpler design could not pass. The stream closes itself after 25 seconds because serverless kills long lived functions and a killed stream ends in an error the browser cannot tell from a network fault: closing on our own terms is a clean end of stream, `EventSource` reconnects by itself and sends `Last-Event-ID` back. `Last-Event-ID` is untrusted input, and a header that is not a cursor starts from now rather than from the beginning. The button sits in the flow and says how many avisos are new in this tab, and the count ignores the text search and the tags on purpose: making it exact means a second implementation of the listing query that can disagree with it. The framing lives in `src/lib/sse.ts` and the cursor in `src/services/notice-cursor.ts`, both pure, because importing the cursor from the module that holds Prisma dragged env validation into a unit test about a string, which is exactly what happened. `NOTIFY` is recorded as the next step and not built. 237 unit, 43 integration and 115 E2E tests. No version bump, this session already moved to 0.7.0 | Phase 4: Supabase local, session, the 401 gates, and the registration modal |
| 2026-10-05 | M5 | Phase 4: Supabase local replaces the `ojeteapp-postgis` container, so `auth.users` sits next to `listings` in one database. `auto_expose_new_tables = false` is the load bearing line in `config.toml`: the cloud default would serve `listings.contactCiphertext` and `deletionTokenHash` through PostgREST to anybody holding the public anon key. PostGIS moved to the `extensions` schema and the `options=` search path parameter came out of `DATABASE_URL`, because the Supabase `postgres` role already carries `extensions` in its own search path. Sign in is a magic link with PKCE, verified end to end: request, catcher, redirect, 303, cookies, no token in the url. The two gates came next, and the browser suite reached 119 green after the session work, which it did not at first. The failure was worth the hunt: the suite asked for a link per test, GoTrue allows one per address every five seconds, and the hundredth seed was rejected with "you can only request this after 0 seconds". Our own limiter was not involved; `RATE_LIMIT_RELAXED=1` already lifted it, and the number 0 is the tell, a limit rounded down to nothing. So the suite now signs in once in `global-setup.ts`, writes a gitignored state file and starts every context from it, which is 1.4 minutes faster because it is not making 119 round trips through the catcher. Two defects surfaced on the way: `gates.spec.ts` would have inherited the shared session and quietly asserted that an authenticated caller gets a 401, so the file opts out with `test.use`; and the catcher poll could hand back the link from the previous run, whose code is already spent, so it now filters by `Created`. Google is configured and verified as far as a browser can be verified from here: the redirect to `accounts.google.com` carries the client id and `redirect_uri=http://127.0.0.1:54321/auth/v1/callback`, byte for byte what the Google Cloud console has. No application code offers it yet. The credentials are not environment variables of the application, because Supabase holds the secret and the application only names the provider; locally they configure the stack through `env(...)` in the committed config, in the hosted project they go in the dashboard. All six gates green: 237 unit, 43 integration, 119 E2E, typecheck, lint, audit. No version bump and no commit: the owner asked for neither this session | The registration modal, and the Google button that has no caller yet |
| 2026-10-05 | M5 | Phase 4, last piece: the account dialog. Google was configured and verified yesterday and had no caller, so today the button exists: `signInWithOAuth` with the same callback and the same PKCE verifier as the emailed link, so both end at `/auth/callback` with a `?code=`. supabase-js is imported inside the click, not at the top of the module, because the dialog lives in the root layout and a static import would put it in the bundle of every page for the sake of a button most visitors never press. One provider owns the dialog because the two gated flows cannot: the publish form and the contact reveal are far apart in the tree, and a 401 from either opens the same one. A 401 opens the dialog rather than printing a line of red text, and nothing already typed is lost, which is the whole reason the gate can exist without being hostile. The backdrop is blurred rather than dimmed, because a dimmed page leaves the form behind it looking editable. The focus trap is real and the escape path is tested. The browser suite then found something the design got wrong: the dialog could not give focus back, because the publish form disables its send button while the request is in flight and a disabled button cannot hold focus, so the element to restore to was already gone. The fix is a guard, and the test asserts what is actually true, which is that the keyboard is released, because the version that asserted focus returned to the button was asserting a browser behaviour rather than the product. The email shape moved out of the route into `src/validations/auth.ts` so the sentence a visitor reads for a bad address is one sentence, and the unit test pins the exact words. `fillPublishForm` split out of `publishListing` so the gate tests can fill a form without a session, which is the only way to reach the dialog as a stranger. 246 unit, 43 integration and 127 E2E tests, typecheck, lint and audit green. No version bump and no commit: the owner asked for neither this session | Move the three CI workflows off the container that no longer exists, then the hosted accounts |

| 2026-10-06 | M5 | Design review. Every gate had been green since M5 and none of them can tell whether a person understands the site; the owner stopped the deploy sequence to say so, and he was right about the bottom bar before anyone had looked. Seven screenshots taken on a Pixel 5 profile against the production build with three avisos published through the real form, in `tests/.output/review/`. What looking found: the name three times on one screen, navigation in three places, Perdidos and Encontrados already a control in the page and therefore duplicated by the bar, the floating publish button sitting on top of a photo that is a link, which breaks the project's own rule 3.6. The logo is not what it was believed to be: `Wordmark` renders name, peach, sparkle and the sparkle exists only on the home page, behind a prop. Four statements on the privacy notice are false rather than merely technical, including a GDPR reference on an Argentine site, an account that already exists described as future, a cookie count, and a view counter that is not in the schema at all. Scaling answered: the tag cloud is capped at 24, the GIN index covers the array and pagination has real caps, so the only real cliff is the trigram-less search and D119 declines to pay for that index before there is a measurement. The crop nobody had asked about: the uploader preserves the ratio and the crop happens at display, differently on the card and on the detail page, which on this particular site is a functional failure and not a cosmetic one. Six units written down in the order they should be built, with the blast radius of the bar removal measured at 8 tests across 4 files, and the reason it is last. Five open questions recorded rather than guessed at, including the one that blocks the counter the owner asked for: resolving a notice does not record whether anyone found it, so the count would claim credit for people who gave up. D118 to D121, and no code touched |
| 2026-10-06 | M5 | Design review, units 1 and 2. The duplicate wordmark is gone: the hero block predated the header, so the name was on screen twice within a few centimetres. What replaced it is a comment explaining why there is nothing there, so the next person does not helpfully put it back. Four words of copy fixed: the conjunction "o" was being capitalised by a CSS class on top of a correctly written string, "tag" and "endpoint" became "etiqueta" and "recurso", and the per notice image alt said "ojete app". The privacy notice was rewritten from the ground up and the interesting part was not the tone. It had four statements that were false rather than merely technical: a GDPR reference on an Argentine site, an account described as future that exists, a cookie count, and a promise of view and contact counters that were never written. Two sentences in the first draft of the rewrite were also wrong, caught by checking against the source rather than by reading it again: the form refuses to publish without a photo, so the notice does not appear anyway, and the contact is shown on request rather than after someone accepts. Both are corrected. Counting cookies was dropped as the most technical thing on a page for people who do not use software. 247 unit, 43 integration and 130 E2E tests, typecheck, lint and audit green. Nothing pushed |
| 2026-10-06 | M5 | Design review, unit 3. Three filters that had been validated, wired into the query and tested since the first day and that nobody could reach, because no control existed. Two of them needed nothing: kind and the date range were already in the url, so a chip was the entire change. The third needed one query, a category cloud with the same shape and the same caps as the tag cloud, joined on categoryId rather than counted out of the tags array. Category is one at a time and tags stack, on purpose: a lost key is also a lost thing and also metal, so stacking narrows, while two categories at once is a contradiction rather than a narrowing. The date filter offers Hoy and Esta semana instead of a date picker, because a calendar is not what anybody thinks of when they want what is new today. Two bugs were written before anything was committed. The date row first rendered only when a date was already applied, which made it impossible to apply one: the control that sets the filter was behind the filter. And the category test assumed two avisos about keys land in one category, which the tagger does not promise and did not do, so it now asserts the mechanism and leaves the judgement to the module that owns it. 247 unit, 43 integration and 133 E2E tests, typecheck, lint and audit green. Nothing pushed |
| 2026-10-06 | M5 | Design review, the crop nobody had asked about. The card drew the photo in a 4/3 box and the notice drew the same photograph in a 3/2 box, both with object-cover, so the same picture was cut two different ways depending on where you were looking. Everything is 4/3 now and object-contain, so the box is the same everywhere and nothing is cut: an edge that disappears is a functional failure on a site whose whole question is whether that is the thing you lost. The uploader keeps `fit: "inside"`, so the stored file keeps its own ratio and nothing is destroyed at rest. The test compares the rendered box on the card and on the notice and reads the computed object-fit on both, so neither half can drift back on its own. Fixing the file left the describe block one closure short and the suite caught it as a test nested inside another test, which is the most confusing way a bracket error can present. 247 unit, 43 integration and 134 E2E tests, typecheck, lint and audit green. Nothing pushed |
| 2026-10-06 | M5 | Design review, unit 5: the counter and the lockup. The logo is symmetric now, a sparkle at each end, in the header, the footer and the counter, because the same brand was being drawn three different ways and the owner's own description of it was the one that was right. "N santafesinos tuvieron Ojete" counts lost notices whose owner said they recovered the thing, and nothing else. That needed a question the site did not ask before: closing a notice was one button meaning both "someone found it" and "I gave up", so the number could not have been honest. Resolving a lost notice now asks which one it was, a found notice is not asked because it was handed over rather than recovered, a row that predates the question is counted as neither, and a request without a body still works so an old bookmarked private link does not break. The line stays off the page until there is one, because a zero reads as a failure. Two things fought back: Prisma wanted the column and the enum named after the schema fields, so both carry a @map rather than editing a migration the database had already applied, and the new migration was marked rolled back and reapplied after it failed on a column name I had assumed instead of reading. 136 E2E tests, 247 unit, 43 integration, typecheck, lint and audit green. Nothing pushed |
| 2026-10-06 | M5 | Design review, a notice is not only a picture. The form refused to publish without a photograph, the api required the key and the column was NOT NULL, so the site could not accept the commonest lost and found case in Argentina: a licence plate with nothing to photograph but the domain, a document, a set of keys on a ring. The title and the zone already identify it and the search folds accents, so refusing the notice bought nothing and cost the thing the site exists for. Nullable rather than empty string, because an empty key is a photograph that does not exist and every reader would have to know it means no picture rather than a broken one; a key without a content type is refused rather than guessed at. The empty box names itself in words under a mark drawn in the same line as every icon on the site, never a symbol character: Sin foto on the card, Esta persona no subió foto on the notice. The fixtures used to be a flat orange rectangle with the words "foto de prueba" on it, which proved the upload path and hid everything worth looking at, since a rectangle has no subject and no edges and an edge is exactly what a crop destroys; they are now real photographs downloaded with a drawn fallback, pinned ids so a failing test can be retold, a seed to pick a different set, and a warning rather than a CI failure when the network is not there. The suite lost a test that asserted the old refusal and gained one that asserts a notice publishes without a picture. 137 E2E tests, 247 unit, 43 integration, typecheck, lint and audit green. Nothing pushed |
| 2026-10-06 | M5 | Design review, the bottom bar is gone and nobody types coordinates any more. The bar and the pill above it were the iOS tab bar plus the Material button, which is why the site read as an app, and they also broke rule 3.6 of this project: the pill sat on top of the photograph, which is a link. The publish action moved to the header with its elevation, its shape and its colour intact and a fixed height in both scroll states, so the condensing band is unaffected; the footer keeps it as a second way in. scroll-padding-bottom went with the bar. The map became a link beside the tabs rather than a third tab, because the two tabs are two views of one list and the map is a different kind of page, so calling it a tab would claim it filters something it does not. The critical one: the publish form had free text latitude and longitude fields and offered coordinates in its help text. A number nobody checks against the map is a notice in the wrong place that still looks like an answer, and one digit off puts a lost cat in the middle of the river. Nobody who lost their keys knows the latitude of the corner either. The map is now the only way to place a notice and the address search is the only way to get close to one, and the test asserts the fields are gone. Seven tests referenced the bar by name and one asserted the fields could be typed; all were rewritten rather than deleted, and one of them caught that the mobile viewport assertion I had just written was wrong because the suite runs signed in and the sign in button is correctly absent. 137 E2E tests, 247 unit, 43 integration, typecheck, lint and audit green. AGENTS.md was not touched: section 3 rule 6 still describes a bottom navigation that no longer exists. Nothing pushed |
| 2026-10-06 | M5 | Design review, contacts that open the application and a footer that says who made it. A contact is a way to be reached rather than a string: the kind is chosen first, the field asks for the shape the application needs, and the reader gets a button that opens WhatsApp, Instagram or the mail client instead of a number to retype off a screen. A row written before the kind is shown as it always was. Numbers are normalised with the Argentine country code, because nobody types their own number with 54 in front and without it the conversation opens wrong or not at all. The footer lost a tagline that repeated the name of the site next to the name of the site and a copyright that read like a company that does not exist; it says Made in Santa Fe and the handle links to the repository. The fixture migration cost a full pass over the suite's own data, which kept sending "WhatsApp 341 555 1234" into a field that now refuses it on purpose, including the helper defaults. 140 E2E tests, 250 unit, 43 integration, typecheck, lint and audit green. Nothing pushed |
## 7. Update rules

1. Mark a checkbox the moment the item is verified, not when it is written.
2. Move the milestone board and current state before writing the session log entry.
3. Record every new decision in the decision log on the same session.
4. Keep a blocked item visible with the reason, never silently skipped.
5. Never mark `DONE` while the CI pipeline is red.
