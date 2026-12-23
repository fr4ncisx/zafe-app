# AGENTS.md

Operating rules, architecture specifications, design patterns, and engineering standards for any agent or contributor working in this repository.

These standards define the target for new and modified work. They do not certify that every existing file already complies. Treat existing deviations as legacy gaps, not permission to introduce more.

---

## 1. Hard Engineering Rules

1. **No emoji.** Strictly forbidden across all surfaces: UI, documentation, commit messages, identifiers, source code, and metadata.
2. **Language boundaries.** English for all code, routes, filenames, functions, types, commits, and documentation. Argentine Spanish exclusively for all user-facing interface copy.
3. **Latest stable versions only.** Check current releases before adding or updating any dependency. Never intentionally pin outdated major releases.
4. **Immediate security remediation.** Security advisories take immediate priority over milestones and feature delivery; patches land the same day they are published.
5. **Zero audit vulnerability policy.** `bun run audit` must pass cleanly without high or critical findings (excepting documented development-only advisories tracked with formal justification).
6. **Bun is the sole toolchain.** Bun installs dependencies, runs scripts, and executes binaries (`bun install`, `bun run`, `bun test`, `bunx`). Never invoke npm, yarn, pnpm, or npx. Typechecking always runs through `tsc --noEmit`.
7. **Git and versioning.** Do not require or create a new task branch by default. Never initialize a repository, configure remotes, commit, push, or publish a release unless explicitly authorized. Never commit directly to `main`.
   - **Version source and release cadence:** Use `package.json` as the single source for the application version. Commits do not receive individual version increments. Finish and verify the complete implementation batch first, then assign one version to that batch based on its cumulative shipped changes. Put the single version update in a dedicated final commit of the release PR. Do not bump for documentation-only or CI/configuration-only changes that do not alter shipped behavior.
   - **GitHub baseline and consecutive versions:** Before choosing a version, compare the release commit's parent `package.json` version with the latest reachable `vMAJOR.MINOR.PATCH` tag. They must match; if they do not, stop and reconcile them. If there is no version tag yet, use the parent `package.json` version as the baseline. Advance exactly one SemVer level warranted by the complete release batch; never derive increments from commit count or skip versions.
   - **SemVer increments:** Use PATCH for backward-compatible fixes and MINOR for compatible features. Before the first stable `1.0.0` release, use MINOR for breaking changes and do not use MAJOR. After `1.0.0`, use MAJOR for breaking changes; MAJOR versions are reserved for stable releases.
   - **Versioned release flow and authorization:** Complete and verify the implementation commits, push the task branch, then add the version update as the final dedicated commit in the same PR and push it. The version bump belongs in the PR so `package.json` is correct when merged; do not create a tag or publish a release before merge. `.github/workflows/release-tag.yml` waits for the `Continuous integration` workflow to succeed on a push to `main`. It skips commits without a version change, validates that the change is exactly one consecutive SemVer increment from the parent and latest reachable version tag, and creates `v<package.json version>` on that successful `main` commit. It never changes `package.json` or publishes a GitHub release. This post-CI tag workflow is the standing authorization to create matching version tags under those checks; manual tags, GitHub releases, and deployments still require explicit authorization.
8. **Document persistence.** Never allow code generators or scaffolding scripts to overwrite core project documents (`AGENTS.md`, `README.md`).
9. **Conclusion first.** Open every response with the direct outcome in one or two lines. Technical context and diff details are provided only when requested.
10. **Purposeful comments.** Keep code expressive and self-documenting. Add comments only for non-obvious rationale, architectural constraints, external limitations, or security invariants. Do not restate the code, add line-by-line descriptions, or leave `// TODO` markers.
11. **Zero agentic residue in repository.** All scratch scripts (Python, shell, Node), intermediate test fixtures, and visual review captures must be stored in the operating system temp directory (`%TEMP%`, `C:\Users\fr4ncisx\AppData\Local\Temp`). Never write agent artifacts, scratch files, or temp folders inside the project repository.
12. **Comprehensive testing of all involved modules before any commit; full suite before publication.** Before creating any commit, thoroughly and completely test every module, service, endpoint, component, or script involved in or impacted by the changes. A commit must never be created based on partial checks, untested side effects, or assumptions. For every change to application code, scripts, test helpers, or other executable project code, inspect existing tests to confirm they still describe current behavior. Update tests that became stale and add deterministic tests for changed or new observable behavior when coverage is missing. A code change without relevant test coverage is incomplete unless the behavior cannot reasonably be tested; state the reason. During implementation, execute complete checks across all involved modules. Before any authorized commit or push after changing executable code or tests, run the complete local test suite against the exact content being committed or published: `bun run test`, `bun run test:integration`, and `bun run test:e2e`. All three must pass. If executable code or tests change after this verification, rerun tests for all touched modules and then rerun all three suites before creating the commit or pushing. If any suite fails or cannot run, stop before committing and report the blocker.

---

## 2. Agentic-Driven Development (ADD) & Task Workflow

This repository strictly applies **Agentic-Driven Development (ADD)** — an AI-native engineering discipline uniting **Test-Driven Development (TDD)**, **The Clean Coder** professional craftsmanship, and **Clean Architecture**. Under ADD, human engineers and autonomous coding agents work as disciplined pair programmers: speculative waterfall artifacts and static specifications (SDD) are replaced by executable contracts, deterministic tests, and living codebases.

### The Four Pillars of ADD

1. **Agentic Pairing Loop & Repository Truth:**
   - **Discover truth before editing:** Inspect Git status, actual source code, tests, and non-secret configuration before planning or modifying code. Never guess, assume, or hallucinate APIs, tools, or dependencies.
   - **Atomic, minimal verifiable changes:** Deliver the smallest complete change that fully satisfies requirements (KISS, YAGNI, Ponytail). Avoid speculative abstractions, wrappers, or "for later" code nobody asked for.
   - **Zero agentic residue:** Temporary scripts, captures, fixtures, and scratch files must strictly live in `%TEMP%`, never inside the repository.
   - **Conclusion first:** Lead every interaction with direct outcomes in 1-2 lines.

2. **Test-Driven Development (TDD as Executable Specification):**
   - **Executable tests over static specs:** Requirements and acceptance criteria are codified directly as automated tests rather than disconnected specification documents.
   - **The Three Laws of TDD (Uncle Bob):**
     1. You may not write any production code until you have written a failing unit or integration test.
     2. You may not write more of a unit test than is sufficient to fail, and compilation/type failures are considered failures.
     3. You may not write more production code than is sufficient to pass the currently failing test.
   - **F.I.R.S.T. Clean Test Properties:** Tests must be Fast (milliseconds execution), Independent (no shared mutable state; run in any order), Repeatable (deterministic across local, container, and CI), Self-validating (binary pass/fail without manual log inspection), and Timely (written immediately prior to the production code).
   - **Red-Green-Refactor:** For observable behavior changes, write a focused failing test first, implement the minimum code to make it pass, and then refactor cleanly without altering behavior.
   - **Deterministic test pyramid:** Unit tests (`bun run test`), real-service integration tests (`bun run test:integration`), and browser journey E2E tests (`bun run test:e2e`). All three must pass cleanly before any publication.

3. **The Clean Coder (Professional Ethics & Craftsmanship):**
   - **Uncompromising Definition of Done:** A feature or fix is not done until tests pass, edge cases and trust boundaries are validated, types pass in `strict: true`, lint passes, and regressions are checked.
   - **The Discipline of Saying "No" (Professional Courage):** Engineers and autonomous agents hold fiduciary responsibility for system health. Under pressure of deadlines or perceived urgency, professionals firmly say "No" to compromising test coverage, shipping untested side effects, or delivering fragile hacks.
   - **Deterministic Commitments:** Professional commitments are binary and grounded in empirical verification (passing tests, clean builds, zero vulnerabilities). Never substitute deterministic verification with aspirational promises ("I will try").
   - **Boy Scout Rule:** Leave touched code cleaner, more readable, and better structured than you found it.
   - **Professional honesty under pressure:** Never commit fragile hacks, bypass security controls, or make false claims of verification. Always disclose skipped checks, operational assumptions, and residual risks.

4. **Clean Architecture & Domain Isolation:**
   - **Strict downward separation:** UI and HTTP surfaces call downward into domain services and infrastructure. Business workflows reside in `src/services/` and never import from UI components or HTTP routes.
   - **Contract sharing & Dependency Inversion:** Shared Zod schemas (`src/validations/`) and TypeScript interfaces (`src/types/`) govern inputs and outputs across boundaries.

### Workflow & Synchronization Standards

1. **Select task-specific skills.** Before planning or editing, inspect available skill descriptions and select the most specific skills that materially match the requested work. Read the complete instructions for each selected skill before acting, follow its applicable workflow, and state which skills apply and why.
   - Discovery and task breakdown: `interview-me` when requirements are ambiguous; `planning-and-task-breakdown` when complex work needs an implementation plan divided into verifiable tasks.
   - Next.js and interface work: `next-best-practices` or `nextjs-react-typescript` for framework code; `frontend-ui-engineering` for interface implementation; `accessibility` for WCAG 2.2 AAA checks.
   - API, data, and security work: `api-and-interface-design` for API contracts; Prisma skills for database work; `security-and-hardening` or `security-audit` for security reviews.
   - Tests and failures: `test-driven-development` for behavior changes; frontend testing skills for UI tests; `debugging-and-error-recovery` when investigating failures.
   - Performance, CI, and delivery: `performance-optimization` for measured performance; `ci-cd-and-automation` for workflows; `git-workflow-and-versioning` for release workflows; `shipping-and-launch` for launch preparation.
   - Documentation and product copy: `documentation-and-adrs` for project decisions; `ux-writing` for user copy; `surgical-readme-writer` when editing documentation.
2. **Define the task.** Identify the outcome, constraints, and observable acceptance criteria before editing. State a specific technical role for the task. Outline the approach and verification. Ask only when missing information materially affects correctness or safety.
3. **Keep scope controlled.** Preserve unrelated tracked and untracked work. Avoid speculative features, unrelated refactors, and dependency changes. Do not overwrite existing work without authorization.
4. **Discover repository truth.** Before implementation, inspect Git status, relevant source, tests, scripts, non-secret configuration, and Markdown. Identify existing source-of-truth documents and established utilities before adding new ones.
5. **Search efficiently.** Use `rg` and `rg --files` as the default tools for searching repository text and filenames. Keep command output focused and bounded.
6. **Strict Total Synchronization Policy:** When behavior, architecture, infrastructure, or configuration changes, immediately review and update all affected canonical documents (`AGENTS.md`, `README.md`, `DEPLOY.md`, `Dockerfile`, `compose.yaml`, `.env.example`). Keep documented variables, ports, container services (RustFS, Redis, PostGIS), defaults, commands, examples, and operational steps 100% aligned across the entire repository to prevent AI hallucinations and stale context. Never read or update actual `.env` files.

---

## 3. Enterprise Clean Architecture & Layer Boundaries

New and modified code must follow strict separation of concerns and unidirectional downward dependency flow:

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
services/api/         NestJS + Fastify Backend API: Modular DI controllers, guards, pipes,
                      Swagger/OpenAPI, Prisma 7, Redis, S3, and Media Guard orchestration.
services/media-guard/ Python FastAPI AI Microservice: ONNX NSFW, RapidOCR, and zxing-cpp
                      barcode detection managed with uv (Python 3.12).
```

### Architectural Constraints
1. **Unidirectional calls downward only:** Outer presentation and HTTP layers call downward into domain services and infrastructure. A route handler never imports another route handler or component.
2. **Domain isolation:** `src/services/` never imports from `src/app/` or `src/components/`. Business workflows remain decoupled from HTTP transports and UI frameworks.
3. **Shared validation schemas:** Input contracts reside in `src/validations/` and are imported by both routes and client forms.
4. **Separation of concerns:** Business rules, database transactions, and data sanitization belong exclusively in the domain layer (`src/services/`), never inside UI components.

---

## 4. Software Design Patterns

1. **Adapter Pattern:** External third-party integrations (e.g., Object Storage, Geocoding providers, Authentication systems) are wrapped in adapter modules under `src/lib/`. The domain interacts with unified internal interfaces, allowing underlying providers to be swapped without domain refactoring.
2. **Facade Pattern:** Complex multi-step operations (e.g., entity creation involving geocoding, text tokenization, and asset upload authorization) are encapsulated behind cohesive service facades in `src/services/`.
3. **Repository / Query Object Pattern:** Database access is abstracted into explicit query functions in `src/services/`. Queries enforce strict projections (`select`), preventing leaky data models and unintended field exposure.
4. **Dependency Inversion & Typed Contracts:** Dependencies point toward shared Zod schemas and TypeScript interfaces (`src/validations/`, `src/types/`), establishing compile-time and runtime type safety.
5. **Single Source of Truth:** Application configuration originates from validated environment modules (`src/lib/env.ts`). Package versioning derives exclusively from `package.json`.
6. **Clean Code 2025 (Atomic Function Design & Flow Hygiene):**
   - **Atomic functions & Single Responsibility (SRP):** Functions must be small, do one thing, do it well, and do it only. If a function contains sections identifiable by blank lines or discrete sub-steps, decompose them into focused helper functions.
   - **Single Level of Abstraction Principle (SLAP):** All statements within a function must operate at the same conceptual abstraction level. High-level business flows must delegate low-level data transformation, cryptographic operations, or string parsing to downstream utilities.
   - **Zero flag arguments:** Never pass boolean flags to alter internal execution branching. Split the operation into explicit, intention-revealing functions (e.g., prefer `publishListing()` and `draftListing()` over `saveListing(isPublished: boolean)`).
   - **Isolated error handling:** Error handling is an isolated concern. Dedicated error handling or `try/catch` wrappers must not intermingle with normal business logic flow.
   - **Immutability & Pure Data Flow:** Prefer pure transformations and immutability over parameter mutation. Never pass or return unexpected `null` or `undefined` primitives across architectural boundaries; use typed Result objects, Option types, or explicit Zod contracts.

---

## 5. Server and Client Boundaries (Next.js App Router)

The boundary between server execution and the client bundle is strictly enforced to prevent data and credential leaks:

1. **Server-only enforcement:** Infrastructure modules (`src/lib/prisma.ts`, `src/lib/crypto.ts`, `src/lib/env.ts`, `src/lib/storage.ts`) must open with `import 'server-only'`.
2. **Zero secret leakage:** Never prefix sensitive environment variables with `NEXT_PUBLIC_`. Variables with `NEXT_PUBLIC_` are baked into the public browser bundle.
3. **Selective database projections:** Database queries must specify an explicit `select` clause. Never query or leak sensitive columns to public endpoints.
4. **Whitelisted View Models (DTOs):** Never pass raw database entities to Client Components. Transform records into whitelisted Data Transfer Objects (DTOs) first.
5. **Untrusted client input:** All client-provided data (route parameters, headers, payloads, query strings) is untrusted. Validate immediately using Zod schemas and enforce rate limits.
6. **Protect telemetry.** Never log credentials, contact data, authentication tokens, or decrypted values. Configure Sentry's current data-collection options to exclude user data, cookies, request and response headers, request bodies, URL query parameters, and database query data.

---

## 6. Security and Local Infrastructure

Use the OWASP Top 10 as a threat-review baseline. Do not claim OWASP or other security compliance without verification and evidence.

1. **Cryptographic standards:**
   - Sensitive personal information is stored exclusively as AES-256-GCM ciphertext with a versioned key prefix. Plaintext sensitive data must never persist in the database.
   - Authentication tokens and capability secrets are hashed via HMAC-SHA256 and compared using constant-time evaluation (`crypto.timingSafeEqual`) to eliminate timing attacks.
2. **Content Security Policy (CSP):**
   - Implemented via middleware/proxy generating a cryptographic per-request nonce.
   - Scripts and styles require valid nonces or strict allowlists. Pages shipping client components render dynamically per request to ensure valid nonces.
3. **Strict file upload pipeline:**
   - Uploads use presigned URLs with strict content-type enforcement and file size caps.
   - Server-side validation inspects binary magic bytes, strips EXIF and geolocation metadata, and converts media to standardized secure formats (e.g. WebP).
4. **Outbound requests:**
   - Validate and allowlist destinations for server-side requests that use untrusted input. Keep existing integrations explicit; do not claim that all outbound traffic is blocked unless the project enforces it.
5. **Strict TypeScript:**
   - `strict: true` across the entire codebase. The `any` type is strictly forbidden. Utilize generics, utility types, and type guards.
6. **Service scope:**
   - Add third-party or local services only when a project requirement or existing integration needs them. Do not provision infrastructure preemptively.
   - When local infrastructure is required, use the established Docker Compose conventions, health checks, documented start and stop commands, and safe sample configuration. Always execute `docker compose down -v` after completing local testing or work sessions to prevent lingering processes and orphaned test volumes. Never use production credentials for local work or automated checks.
7. **Secret files and ignore rules:**
   - Never read, print, search, parse, summarize, or expose actual `.env` files or other secret-bearing configuration. Non-secret templates such as `.env.example` may be inspected.
   - Never put secrets in source, fixtures, examples, logs, or analytics. Use placeholders in documentation and test data.
   - Keep `.gitignore` aligned with local secrets, credentials, generated files, and build artifacts while preserving required source, lockfiles, assets, and fixtures. When changing ignore rules or handling a possible secret leak, validate paths by filename only with `git check-ignore`; do not open a tracked secret to investigate it.

---

## 7. Premium UI/UX Engineering & Design Systems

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
     - Color pairings must guarantee effortless human readability. Primary body text requires a minimum 7:1 contrast ratio against background surfaces (`text-foreground` on light backgrounds).
     - Pale or desaturated greens are strictly prohibited for text on light backgrounds due to visual strain and accessibility failure.
     - Secondary copy must maintain at least 4.5:1 to 7:1 contrast ratios (`text-foreground/80`).
     - Tonal backgrounds (`bg-leaf-dark/5`, `bg-alerta/5`) must always pair with high-contrast text tokens (`text-foreground`).

---

## 8. Quality Gates & Definition of Done

A task is complete when its applicable quality gates pass. Select checks based on the touched behavior and report any requested or applicable checks that could not be run.

- [ ] For every executable-code change, inspect whether existing tests still match the intended behavior; update stale assertions and add deterministic coverage for new or changed observable behavior when missing. For behavior changes, use a focused failing test first; add regression coverage for bug fixes. If behavior cannot reasonably be tested, record why.
- [ ] Name tests after observable behavior and cover relevant edge cases, failure paths, and authorization boundaries.
- [ ] Use only repository-defined commands. Never invent scripts.
- [ ] During implementation, run only tests covering the changed behavior; do not rerun the full suite on each iteration.
- [ ] Before creating any commit or pushing after changing executable code or tests, ensure every module involved in or impacted by the change has been tested completely, and run `bun run test`, `bun run test:integration`, and `bun run test:e2e` against the exact content being committed or published. All three must pass cleanly without regressions. Rerun tests for all touched modules after any subsequent edit.
- [ ] If a required suite fails or cannot run, stop before committing or pushing and report the blocker. Inspect the intended diff without exposing secrets.
- [ ] For API and data changes, verify relevant contracts, migrations, and access controls.
- [ ] For UI changes, verify relevant responsive behavior, keyboard access, semantics, and loading, empty, and error states.
- [ ] Ensure new and touched functions adhere to SRP, maintain a Single Level of Abstraction (SLAP), and eliminate boolean flag parameters.
- [ ] Verify that tests satisfy F.I.R.S.T. properties (Fast, Independent, Repeatable, Self-validating, Timely) and follow the Three Laws of TDD.

- [ ] Validate untrusted API input with the shared Zod contracts where applicable.
- [ ] TypeScript check passes with `bun run typecheck` when relevant.
- [ ] ESLint passes with `bun run lint` when relevant.
- [ ] Unit tests pass with `bun run test` before committing or pushing executable-code or test changes.
- [ ] Integration tests pass with `bun run test:integration` before committing or pushing executable-code or test changes.
- [ ] E2E tests pass with `bun run test:e2e` before committing or pushing executable-code or test changes; GitHub Actions also runs the configured E2E suite on pull requests.
- [ ] Production build passes with `bun run build` when relevant.
- [ ] Run `bun run audit` when dependency or security changes make it relevant; document accepted development-only advisories.
- [ ] For a versioned release, confirm the PR's final commit updates `package.json`, the main CI workflow succeeds, and the automatic tag is the single appropriate SemVer increment from the latest reachable tag and points to the successful `main` commit.
- [ ] Verify secrets, sensitive telemetry, and accessibility concerns within the change's scope.
- [ ] After completing local testing or workflows involving Docker, ensure all containers, networks, and volumes are torn down cleanly with `docker compose down -v`.
- [ ] Store any requested visual-review captures in `%TEMP%`, never in the repository.
- [ ] Report changed behavior, files, checks and results, checks not run, limitations, assumptions, and required manual steps. Never claim an action or check that did not happen.

---

## 9. Toolchain Commands

| Task | Command |
|---|---|
| Install dependencies | `bun install` |
| Dev server | `bun run dev` |
| Full local stack | `bun run dev:stack` |
| Stop full local stack | `bun run dev:stack:stop` |
| Production build | `bun run build` |
| Lint | `bun run lint` |
| Typecheck | `bun run typecheck` |
| Unit tests | `bun run test` |
| Integration tests | `bun run test:integration` |
| E2E tests | `bun run test:e2e` |
| Database migration (local PostGIS) | `bunx prisma migrate deploy` |
| Database migration (production) | `bunx prisma migrate deploy` |
| Database studio | `bunx prisma studio` |
| Security dependency audit | `bun run audit` |
| Local database service start (PostGIS Compose) | `bun run db:start` |
| Local database service stop (PostGIS Compose) | `bun run db:stop` |
| Docker build (multi-stage) | `docker build -t zafe .` |
| Docker run (production container) | See the hardened command in `DEPLOY.md` |

---

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
