# AGENTS.md

Operating rules, architecture specifications, design patterns, and engineering standards for any agent or contributor working in this repository.

---

## 1. Hard Engineering Rules

1. **No emoji.** Strictly forbidden across all surfaces: UI, documentation, commit messages, identifiers, source code, and metadata.
2. **Language boundaries.** English for all code, routes, filenames, functions, types, commits, and documentation. Argentine Spanish exclusively for all user-facing interface copy.
3. **Latest stable versions only.** Check current releases before adding or updating any dependency. Never intentionally pin outdated major releases.
4. **Immediate security remediation.** Security advisories take immediate priority over milestones and feature delivery; patches land the same day they are published.
5. **Zero audit vulnerability policy.** `bun run audit` must pass cleanly without high or critical findings (excepting documented development-only advisories tracked with formal justification).
6. **Bun is the sole toolchain.** Bun installs dependencies, runs scripts, and executes binaries (`bun install`, `bun run`, `bun test`, `bunx`). Never invoke npm, yarn, pnpm, or npx. Typechecking always runs through `tsc --noEmit`.
7. **Strict Git governance.** Never initialize a repository, create commits, push, or configure remotes unless explicitly instructed by the user. Prepare code, verify, report, and wait.
8. **Document persistence.** Never allow code generators or scaffolding scripts to overwrite core project documents (`AGENTS.md`, `README.md`).
9. **Conclusion first.** Open every response with the direct outcome in one or two lines. Technical context and diff details are provided only when requested.
10. **Zero comments in source code.** Code must be expressive, strongly typed, and self-documenting. Never include trivial comments, line-by-line descriptions, redundant overviews, or `// TODO` markers.
11. **Zero agentic residue in repository.** All scratch scripts (Python, shell, Node), intermediate test fixtures, and visual review captures must be stored in the operating system temp directory (`%TEMP%`, `C:\Users\fr4ncisx\AppData\Local\Temp`). Never write agent artifacts, scratch files, or temp folders inside the project repository.
12. **On-demand E2E testing.** Never execute Playwright or full end-to-end test suites automatically on routine verification. Run unit and integration tests only when needed to verify the specific touched changes. E2E tests are executed solely when explicitly requested by the user.

---

## 2. Enterprise Clean Architecture & Layer Boundaries

The codebase enforces strict separation of concerns following Clean Architecture and unidirectional downward dependency flow:

```
src/components/       Presentation: Reusable UI components, Server Components by default.
                      Client Components strictly where interactivity is required.
src/app/**/route.ts   HTTP Surface: Request parsing, Zod schema validation, rate limiting,
                      delegation to domain services, and HTTP response mapping.
src/services/         Domain & Application Layer: Use cases, business workflows, transactions,
                      and domain orchestration. Never imports from Presentation or HTTP routes.
src/lib/              Infrastructure: Database client, object storage, cryptography,
                      geocoding, rate limiters, environment configuration.
src/validations/      Shared Contracts: Runtime Zod validation schemas shared between layers.
src/types/            Shared Contracts: Domain types and TypeScript type definitions.
prisma/               Data Persistence: Prisma schema, SQL migrations, database seed scripts.
```

### Architectural Constraints
1. **Unidirectional calls downward only:** Outer presentation and HTTP layers call downward into domain services and infrastructure. A route handler never imports another route handler or component.
2. **Domain isolation:** `src/services/` never imports from `src/app/` or `src/components/`. Business workflows remain decoupled from HTTP transports and UI frameworks.
3. **Shared validation schemas:** Input contracts reside in `src/validations/` and are imported by both routes and client forms.
4. **Separation of concerns:** Business rules, database transactions, and data sanitization belong exclusively in the domain layer (`src/services/`), never inside UI components.

---

## 3. Software Design Patterns

1. **Adapter Pattern:** External third-party integrations (e.g., Object Storage, Geocoding providers, Authentication systems) are wrapped in adapter modules under `src/lib/`. The domain interacts with unified internal interfaces, allowing underlying providers to be swapped without domain refactoring.
2. **Facade Pattern:** Complex multi-step operations (e.g., entity creation involving geocoding, text tokenization, and asset upload authorization) are encapsulated behind cohesive service facades in `src/services/`.
3. **Repository / Query Object Pattern:** Database access is abstracted into explicit query functions in `src/services/`. Queries enforce strict projections (`select`), preventing leaky data models and unintended field exposure.
4. **Dependency Inversion & Typed Contracts:** Dependencies point toward shared Zod schemas and TypeScript interfaces (`src/validations/`, `src/types/`), establishing compile-time and runtime type safety.
5. **Single Source of Truth:** Application configuration originates from validated environment modules (`src/lib/env.ts`). Package versioning derives exclusively from `package.json`.

---

## 4. Server and Client Boundaries (Next.js App Router)

The boundary between server execution and the client bundle is strictly enforced to prevent data and credential leaks:

1. **Server-only enforcement:** Infrastructure modules (`src/lib/prisma.ts`, `src/lib/crypto.ts`, `src/lib/env.ts`, `src/lib/storage.ts`) must open with `import 'server-only'`.
2. **Zero secret leakage:** Never prefix sensitive environment variables with `NEXT_PUBLIC_`. Variables with `NEXT_PUBLIC_` are baked into the public browser bundle.
3. **Selective database projections:** Database queries must specify an explicit `select` clause. Never query or leak sensitive columns to public endpoints.
4. **Whitelisted View Models (DTOs):** Never pass raw database entities to Client Components. Transform records into whitelisted Data Transfer Objects (DTOs) first.
5. **Untrusted client input:** All client-provided data (route parameters, headers, payloads, query strings) is untrusted. Validate immediately using Zod schemas and enforce rate limits.
6. **Zero PII in logs:** Sensitive credentials, contact data, authentication tokens, and decrypted values must never be logged. Sentry operates with `sendDefaultPii: false`.

---

## 5. Universal Security & OWASP Top 10 Standards

1. **Cryptographic standards:**
   - Sensitive personal information is stored exclusively as AES-256-GCM ciphertext with a versioned key prefix. Plaintext sensitive data must never persist in the database.
   - Authentication tokens and capability secrets are hashed via HMAC-SHA256 and compared using constant-time evaluation (`crypto.timingSafeEqual`) to eliminate timing attacks.
2. **Content Security Policy (CSP):**
   - Implemented via middleware/proxy generating a cryptographic per-request nonce.
   - Scripts and styles require valid nonces or strict allowlists. Pages shipping client components render dynamically per request to ensure valid nonces.
3. **Strict file upload pipeline:**
   - Uploads use presigned URLs with strict content-type enforcement and file size caps.
   - Server-side validation inspects binary magic bytes, strips EXIF and geolocation metadata, and converts media to standardized secure formats (e.g. WebP).
4. **Network hardening:**
   - Outbound HTTP from server functions is blocked by default, with exceptions strictly limited to allowlisted hosts.
5. **Strict TypeScript:**
   - `strict: true` across the entire codebase. The `any` type is strictly forbidden. Utilize generics, utility types, and type guards.

---

## 6. Premium UI/UX Engineering & Design Systems

1. **Mobile-first responsive architecture:** All layouts, interactions, and grids are engineered primarily for mobile viewports, scaling up fluidly to containerized desktop screens (`max-w-md` content container).
2. **Strict design tokenization (Zero arbitrary values):**
   - Arbitrary bracket notation (e.g. `h-[...]`, `w-[...]`, `text-[...]`, `p-[...]`, `duration-[...]`) is strictly prohibited in Tailwind markup.
   - Sizing, spacing, typography, and colors must exclusively use native Tailwind scale tokens and semantic elevation tokens from `globals.css` (`shadow-card`, `shadow-float`).
3. **Universal Accessibility (WCAG 2.2 AAA):**
   - Complete keyboard navigability with visible, high-contrast focus rings (`focus-visible:outline-2 focus-visible:outline-offset-2`).
   - Semantic HTML elements (`<header>`, `<main>`, `<article>`, `<nav>`, `<button>`) with accurate ARIA states (`aria-hidden`, `aria-expanded`).
   - Touch targets must meet or exceed 44x44px.
4. **Layout stability (CLS = 0):**
   - Fixed or sticky elements that condense, expand, or toggle during user interaction must provide a matching static spacer in the document flow, preventing document height changes, layout jumps, or overlapping interactive text.
   - Hysteresis thresholds must be implemented on scroll state observers to prevent oscillations and render loops.
5. **Motion and animation physics:**
   - CSS transitions for interactive states must remain bounded to 150-200ms with standard easing curves (`ease-out`).
   - Modal and drawer dialogs utilize damped harmonic spring physics.
   - Full compliance with `@media (prefers-reduced-motion: reduce)`: all transitions and animations must stop immediately (`motion-reduce:duration-0`).
6. **Unobstructed interactivity:** Fixed or floating controls must never obscure underlying interactive elements, cards, or text.
7. **Clinical UX Writing, Visual Centering & Chromatic Accessibility:**
   - **Zero brand redundancy:** Never duplicate application brand names ("Zafé") or brand marks in content bodies, cards, or confirmation views if the layout header or footer already displays them.
   - **Semantic precision in actions (CTAs):** Buttons and action controls must describe their concrete outcome unambiguously. Never use deceptive or ambiguous labels like "Ocultar" for operations that discard, consume, or invalidate temporary tokens.
   - **Zero administrative or corporate jargon:** Never use bureaucratic terms like "administración", "panel", "gestión corporativa", or "operar". Use clear, human, direct verbs focused on the user's task ("dar de baja", "ver en tu perfil", "marcar como resuelto").
   - **Geometric visual centering:** Focus views and confirmation layouts must maintain strict geometric centering (`max-w-md mx-auto items-center text-center`) with balanced whitespace and symmetric interactive controls.
   - **Strict human chromatic accessibility (WCAG 2.2 AAA):**
     - Color pairings must guarantee effortless human readability. Primary body text requires a minimum 7:1 contrast ratio against background surfaces (`text-texto` on light backgrounds).
     - Pale or desaturated greens are strictly prohibited for text on light backgrounds due to visual strain and accessibility failure.
     - Secondary copy must maintain at least 4.5:1 to 7:1 contrast ratios (`text-texto/80`).
     - Tonal backgrounds (`bg-hoja-dark/5`, `bg-alerta/5`) must always pair with high-contrast text tokens (`text-texto`).

---

## 7. Quality Gates & Definition of Done

A task is complete only when all quality gates pass:

- [ ] Input boundary enforced via runtime Zod schema validation
- [ ] TypeScript strict check passes cleanly (`bun run typecheck`)
- [ ] ESLint passes cleanly with zero warnings or errors (`bun run lint`)
- [ ] Unit tests pass for touched scope when applicable (`bun run test`)
- [ ] Integration tests pass for touched scope when applicable (`bun run test:integration`)
- [ ] E2E tests executed strictly on-demand when explicitly requested by the user (`bun run test:e2e`)
- [ ] Production build succeeds without errors (`bun run build`)
- [ ] Security audit passes with zero high/critical vulnerabilities (`bun run audit`)
- [ ] Zero secrets in client bundles and zero PII in logs
- [ ] WCAG accessibility verified (keyboard path, focus rings, contrast)
- [ ] Visual verification conducted on mobile profile with artifacts saved to `%TEMP%`

---

## 8. Toolchain Commands

| Task | Command |
|---|---|
| Install dependencies | `bun install` |
| Dev server | `bun run dev` |
| Production build | `bun run build` |
| Lint | `bun run lint` |
| Typecheck | `bun run typecheck` |
| Unit tests | `bun run test` |
| Integration tests | `bun run test:integration` |
| E2E tests | `bun run test:e2e` |
| Database migration (local) | `bunx prisma migrate dev` |
| Database migration (production) | `bunx prisma migrate deploy` |
| Database studio | `bunx prisma studio` |
| Security dependency audit | `bun run audit` |
| Local database service start | `bun run db:start` |
| Local database service stop | `bun run db:stop` |
| Docker build (multi-stage) | `docker build -t zafe .` |
| Docker run (production container) | `docker run -p 3000:3000 --env-file .env zafe` |

---

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
