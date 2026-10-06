# AGENTS.md

Operating rules for any agent or contributor working in this repository.

Read `SDD.md` before designing anything. Update `WALKTHROUGH.md` before every commit.

---

## 1. Hard rules

1. **No emoji.** Not in UI, docs, comments, commit messages, identifiers, or metadata. The peach is the owner's own artwork, a 160 px png at `src/components/brand/peach.png`. The interface renders `public/brand/peach.png` by url; the Open Graph images read `src/components/brand/peach-og.png` through the server only `peach-og.ts`, because satori cannot fetch a url. Both derived files come from `bun run brand:peach`. Never edit a derived file, and never add a `node:fs` import to `PeachLogo.tsx`: it belongs in the browser graph.
2. **English in code, Spanish in the interface.** Routes, files, functions, types, commits, and docs are English. Every string rendered to the user is Spanish for Argentina.
3. **Latest stable versions only.** Check the current release before adding or upgrading a dependency. Never pin an outdated major on purpose.
4. **Security patches land the same day** they are published. A security advisory outranks the milestone plan.
5. **`bun run audit` must pass.** The gate ignores `GHSA-vfj7-8cjw-p6xm`, the documented dev-only advisory in `braces`. A new runtime dependency with a high or critical finding is not accepted. Dev-only advisories are tracked in `WALKTHROUGH.md` with a justification, never silenced silently.
6. **Bun is the only toolchain.** Bun installs, runs scripts, and executes binaries. Never use npm, yarn, pnpm, or npx. Type checking always goes through `tsc`, never through the transpiler.
7. **Never create a repository or a commit unless the user explicitly asks.** No `git init`, no `git commit`, no remote configuration. Prepare the work, report it, and wait.
8. **Never let scaffolding overwrite project documents.** `SDD.md`, `WALKTHROUGH.md`, `AGENTS.md`, and `README.md` belong to this project. Re-read and restore them if a generator replaces them.
9. **Answer with the conclusion first.** The owner reads on a phone. Every reply opens with the answer in a line or two, and the detail follows only if it is asked for. A long explanation of work that is already done and verified is noise, and so is restating a diff. Lead with what changed, what is green, and what needs the owner, in that order.


## 2. Server and client boundary

The single most likely source of a leak in this project is the server/client boundary. These rules are not stylistic.

1. `src/lib/prisma.ts`, `src/lib/crypto.ts`, `src/lib/env.ts`, and `src/lib/storage.ts` start with `import 'server-only'`. Never remove it.
2. Never place a secret behind `NEXT_PUBLIC_`. Anything with that prefix is public bundle content.
3. Prisma queries always use an explicit `select`. Listing and detail queries never select `contact`.
4. Never pass a full database record to a Client Component. Build a whitelisted view model first.
5. Route Handlers, Server Components, and the server side of Server Actions never reach the browser. Do not move business logic into a Client Component.
6. Any input a client can influence, including action ids, is untrusted. Validate with Zod and rate limit.
7. Never log `contact`, tokens, or decrypted values. Sentry runs with `sendDefaultPii: false`.

## 3. Architecture boundaries

```
src/app/**/route.ts   HTTP surface only: parse, Zod validate, rate limit, delegate, respond
src/services/         Business rules, transactions, geo queries
src/lib/              crypto, storage, rate limit, geo, slug, seo, env
src/validations/      Zod schemas shared by routes and forms
src/components/       Presentation. Client Components only where interaction requires it
src/prisma/           Schema, migrations, client
```

1. Calls go downward only. `route.ts` never imports another route.
2. `src/services/` never imports from `src/app/`.
3. Shared validation schemas live in `src/validations/` and are imported by both the route and the form.
4. Extraction of a separate backend happens only with a measurable reason: WebSockets, long jobs, or a second client. Not for tidiness.
5. One layout, phone shaped. The content column is capped and centred on a larger screen. Do not add a second breakpoint: two layouts mean every decision and every test exists twice.
6. A fixed or floating control may never cover something interactive. There is no fixed control at the bottom of the viewport: the bottom navigation and the floating publish button were both removed, because a translucent tab bar with a pill above it read as a native app and it covered the photograph on a card, which is a link. Publishing is a header link, the map is a link beside the tabs, and `html` carries no `scroll-padding-bottom`. If a fixed control ever comes back, the scroll padding comes back with it.
7. A header that changes height on scroll needs a hysteresis band. Condensing changes the document height, the browser compensates the scroll position, and a single threshold turns that into an endless update loop. The band must be wider than the height the header loses.

## 4. Data and security conventions

1. `contact` is stored only as AES-256-GCM ciphertext with a versioned key prefix. Plaintext contact never touches the database.
2. Private tokens are stored as `HMAC-SHA256(token, TOKEN_SECRET)` and compared with `timingSafeEqual`.
3. Tokens travel in the `x-delete-token` header. The query string is reserved for the human confirmation page.
4. Uploads are presigned with a fixed content type, size cap, server-side magic byte check, and EXIF removal.
5. Outbound HTTP is denied by default. The only exception is the geocoder proxy with a strict host allowlist.
6. Geo columns and indexes come from raw SQL migrations. Prisma does not model `geography`.
7. Listing queries never return `contact`. Contact leaves the server only through `POST /api/contact/:id` after the dual rate limit.
8. The Content Security Policy lives in `src/proxy.ts` with a nonce per request. Any page that ships a client component must render per request, or the browser refuses to run its scripts. The root layout calls `connection()` so this holds for every route without anyone remembering it. Do not remove that call to make a page static: a page that renders and never hydrates is worse than a slow one.
9. Sentry collects nothing identifying: no request bodies, no cookies, no headers, no query strings, no IP, no replay. Every category is switched off on purpose in `sentry.server.config.ts`.
10. `category` and `tags` are read out of the text by `src/lib/tagger.ts`, inside the create transaction. No client sends them and no form asks for them. Never write a list of things people lose: the only lists in that file are Spanish function words, the verbs of reporting a loss, and the vague nouns people use when they would rather not name the object. A category is nullable on purpose, and a null one is the honest answer.

## 5. Versioning

Semantic versioning with a single source of truth: the `version` field in `package.json`. No other file stores the version number.

| Bump | Trigger | Examples |
|---|---|---|
| `MAJOR` | Only a stable release ready for real production | `0.x.y` to `1.0.0` when Phase 1 goes live with CI green, tests passing, monitoring, and verified backups. After `1.0.0`, a breaking change in routes, API, or schema |
| `MINOR` | Backwards-compatible functionality | New route, endpoint, component, page, or milestone scope |
| `PATCH` | No change in behavior | Bug fix, security patch, dependency bump, documentation, refactor, performance, accessibility |

1. Development starts at `0.0.0`. Below `1.0.0`, a breaking change ships inside a `MINOR` bump and is listed in the pull request body.
2. `1.0.0` is declared only when every M0 through M5 item in `WALKTHROUGH.md` is done, the production deploy is verified, and the restore procedure has been tested once.
3. A security patch ships immediately as `PATCH`, out of milestone order, ahead of any in-progress feature.
4. Never rewrite, reuse, or renumber a published version. Never bump without a matching entry in `WALKTHROUGH.md`.
5. One work session produces at most one version bump.

## 6. Commands

| Task | Command |
|---|---|
| Install dependencies | `bun install` |
| Dev server | `bun run dev` |
| Production build | `bun run build` |
| Lint | `bun run lint` |
| Typecheck | `bun run typecheck` |
| Typecheck, watch mode | `bun run typecheck:watch` |
| Unit tests | `bun run test` |
| Integration tests | `bun run test:integration` |
| E2E tests | `bun run test:e2e` |
| Load test | `k6 run tests/load/listings.js` |
| Migration, local | `bunx prisma migrate dev` |
| Migration, production | `bunx prisma migrate deploy` |
| Database browser | `bunx prisma studio` |
| Dependency audit | `bun run audit` |
| Add a dependency | `bun add <package>` |
| Add a dev dependency | `bun add -d <package>` |
| Local object storage | `bun run storage:local` |
| Sample photo with EXIF | `bun run photo:sample` |
| Inspect a stored photo | `bun run photo:inspect <file>` |
| Image fixtures for the E2E suite | `bun run fixtures:images`. The files under `tests/fixtures` are generated and gitignored, so every clone and every CI job builds them |

Never run `prisma migrate dev` against production. Production uses `migrate deploy` only. Type checking is always `tsc`; `next build` type checking is a second gate, never a replacement.

## 7. Workflow

1. Read `WALKTHROUGH.md` and pick the first unchecked item of the current milestone.
2. Implement the smallest change that satisfies it.
3. Add or update the test that covers the change in the same work unit.
4. Run `bun run lint`, `bun run typecheck`, and `bun run test` before reporting.
5. Update `WALKTHROUGH.md`: check the box, move the status, add a session log row.
6. Apply at most one version bump per session, following section 5.
7. Report the work unit with its proposed message in the format `feat(scope): what changed`. Commit, push, and pull request only on explicit request.

## 8. Definition of done

An item is done when all of the following hold:

- [ ] Behavior implemented with Zod validation at the input boundary
- [ ] Tests covering the new behavior, green locally and in CI
- [ ] Lint and typecheck clean
- [ ] No secret in client code, no PII in logs
- [ ] Accessibility checked: keyboard path, labels, contrast, focus
- [ ] No performance regression on the public routes
- [ ] `WALKTHROUGH.md` updated
- [ ] Version bumped when the change is releasable, per section 5

## 9. Out of scope

Unless the user asks explicitly, do not implement Phase 2 email alerts or the Phase 3 exploration map beyond stubs. Do not add authentication, roles, messaging, payments, or coverage outside Santa Fe. Do not introduce a separate backend service.

---

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
