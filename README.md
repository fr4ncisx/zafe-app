<div align="center">
<img src="public/brand/zafe-logo.png" alt="Zafé" width="260">

<p><strong>Community lost-and-found platform for the Santa Fe and Paraná metropolitan areas.</strong><br>
Publish lost or found objects and pets in seconds, browse on an interactive map, and reconnect safely with encrypted contacts and automated AI photo privacy.</p>

<p>
  <a href="https://nextjs.org"><img src="https://img.shields.io/badge/Next.js_16.4.6-000000?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 16.4.6"></a>
  <a href="https://react.dev"><img src="https://img.shields.io/badge/React_19.3.0-087ea4?style=flat-square&logo=react&logoColor=white" alt="React 19.3.0"></a>
  <a href="https://www.typescriptlang.org"><img src="https://img.shields.io/badge/TypeScript_6.0.3-3178c6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 6.0.3"></a>
  <a href="https://tailwindcss.com"><img src="https://img.shields.io/badge/Tailwind_CSS_4.3.3-06b6d4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4.3.3"></a>
  <a href="https://leafletjs.com"><img src="https://img.shields.io/badge/Leaflet_1.9.4-199900?style=flat-square&logo=leaflet&logoColor=white" alt="Leaflet 1.9.4"></a>
</p>
<p>
  <a href="https://nestjs.com"><img src="https://img.shields.io/badge/NestJS_12.7.6-e0234e?style=flat-square&logo=nestjs&logoColor=white" alt="NestJS 12.7.6"></a>
  <a href="https://fastify.dev"><img src="https://img.shields.io/badge/Fastify_5-000000?style=flat-square&logo=fastify&logoColor=white" alt="Fastify 5"></a>
  <a href="https://bun.sh"><img src="https://img.shields.io/badge/Bun_1.5.0-fbf0df?style=flat-square&logo=bun&logoColor=14151a" alt="Bun 1.5.0"></a>
  <a href="https://fastapi.tiangolo.com"><img src="https://img.shields.io/badge/FastAPI_0.168.4-009688?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI 0.168.4"></a>
  <a href="https://www.python.org"><img src="https://img.shields.io/badge/Python_3.12-3776ab?style=flat-square&logo=python&logoColor=white" alt="Python 3.12"></a>
  <a href="https://docs.astral.sh/uv/"><img src="https://img.shields.io/badge/uv_0.13.9-de5fe9?style=flat-square&logo=uv&logoColor=white" alt="uv 0.13.9"></a>
</p>
<p>
  <a href="https://www.postgresql.org"><img src="https://img.shields.io/badge/PostGIS_16--3.5-4169e1?style=flat-square&logo=postgresql&logoColor=white" alt="PostGIS 16-3.5"></a>
  <a href="https://www.prisma.io"><img src="https://img.shields.io/badge/Prisma_7.10.0-2d3748?style=flat-square&logo=prisma&logoColor=white" alt="Prisma 7.10.0"></a>
  <a href="https://redis.io"><img src="https://img.shields.io/badge/Redis_8.10.2-dc382d?style=flat-square&logo=redis&logoColor=white" alt="Redis 8.10.2"></a>
  <a href="https://rustfs.com"><img src="https://img.shields.io/badge/RustFS_1.0.4-f97316?style=flat-square&logo=amazons3&logoColor=white" alt="RustFS 1.0.4"></a>
  <a href="https://www.docker.com"><img src="https://img.shields.io/badge/Docker_Compose_v2-2496ed?style=flat-square&logo=docker&logoColor=white" alt="Docker Compose v2"></a>
</p>

<p>
  <a href="DEPLOY.md"><strong>Deploy Guide</strong></a> ·
  <a href="#privacy"><strong>Privacy</strong></a> ·
  <a href="#terms"><strong>Terms</strong></a>
</p>
</div>

---

## Interface Preview

<div align="center">
<img src="public/brand/readme-bento.webp" alt="Zafé visual demo — Home, Map, Notice Detail, Publish flow, Private Link, My Listings, and Notice Management" width="100%">
</div>

---

## What is Zafé?

When someone loses keys, a wallet, a backpack, or a pet in **Santa Fe or Paraná**, notices usually get scattered across ephemeral social media stories, WhatsApp groups, and unsearchable posts. **Zafé** centralizes lost and found notices in one fast, mobile-first public board built around privacy and real neighborhood geography.

### How it works
- **Publish in 3 guided steps:** describe the item or pet, mark the exact pin, an approximate radius, or a local bus route on the map, and attach a photo (optional).
- **Privacy by default:** contact details (WhatsApp, Instagram, or email) are encrypted at rest with AES-256-GCM and are never exposed in public HTML, feeds, or sitemaps. Only signed-in visitors can reveal a contact, protected by rate limits.
- **Automated AI photo protection:** uploaded photos pass through an isolated AI service that blocks NSFW content and automatically redacts sensitive text (DNI/CUIL numbers, bank cards) and QR/barcodes before publishing, stripping EXIF/GPS metadata.
- **Frictionless management:** sign in with a passwordless email link or Google, or use the one-time private management link to mark a notice as recovered or delete it permanently.
- **Real-time neighborhood discovery:** filter by lost/found, accent-insensitive multi-word search, category chips, tags, or explore clustered pins directly on the interactive map with live SSE updates.

---

## Architecture

Zafé is split into three decoupled services with **0% backend code in Next.js**:

| Service | Stack | Port | Role |
| --- | --- | --- | --- |
| **Web Frontend** (`src/`) | Next.js 16.4.6, React 19.3.0, Tailwind CSS 4.3.3, Leaflet 1.9.4 | `:3000` | SSR, SEO, CSP nonce proxy, UI, and `/api/*` rewrite proxy |
| **Backend API** (`services/api/`) | NestJS 12.7.6, Fastify 5, Bun 1.5.0, Prisma 7.10.0, Redis, S3 | `:4000` | Auth, listings, encrypted contacts, rate limits, S3/WebP uploads, SSE, Swagger (`/docs`) |
| **AI Media Guard** (`services/media-guard/`) | Python 3.12, FastAPI 0.168.4, `uv 0.13.9`, ONNX, RapidOCR, `zxing-cpp` | `:8000` | Internal photo inspection (NSFW short-circuit, DNI/card OCR, QR/barcode boxes) |
| **Infrastructure** (`compose.yaml`) | PostGIS 16-3.5, Redis 8.10.2, RustFS 1.0.4 | `:54322` / `:6379` / `:9000` | Spatial DB, rate-limit/cache store, and S3 object storage with strict CPU/RAM/PID limits |

---

## Quickstart

Requires **Bun 1.5+**, **uv**, and **Docker Compose v2** (used only for PostGIS, Redis, and RustFS locally).

<details open>
<summary><b>1. Install dependencies and configure <code>.env</code></b></summary>

```sh
git clone https://github.com/fr4ncisx/zafe-app.git zafe
cd zafe
bun install
bun --cwd services/api install
cd services/media-guard && uv sync && cd ../..
cp .env.example .env
```

Generate two 32-byte base64 keys for `CONTACT_ENCRYPTION_KEY` and `TOKEN_SECRET` in `.env`:

```sh
openssl rand -base64 32
openssl rand -base64 32
```

</details>

<details>
<summary><b>2. Start the full stack with auto-reload</b></summary>

```sh
bun run dev:stack
```

Boots `postgis`, `redis`, and `rustfs` in Docker, runs Prisma migrations, initializes the RustFS bucket, and starts all three apps locally with auto-reload (`http://localhost:3000`, `http://127.0.0.1:4000/docs`, `http://127.0.0.1:8000/health`).

Stop infrastructure cleanly when finished:

```sh
docker compose down -v
```

</details>

---

## Commands

| Task | Command |
| --- | --- |
| Start local dev stack | `bun run dev:stack` |
| Frontend lint, types & unit tests | `bun run typecheck && bun run lint && bun run test` |
| Backend API types & tests | `bun --cwd services/api run typecheck && bun run test:api` |
| AI Media Guard lint & tests | `cd services/media-guard && uv run ruff check . && uv run pytest -v` |
| Full-stack Playwright E2E | `E2E_ALLOW_DISPOSABLE_DATABASE=1 bun run test:e2e` |
| Production deployment guide | See [DEPLOY.md](DEPLOY.md) |

---

## Privacy

- **Encrypted contacts:** contact details (WhatsApp, Instagram, or email) are encrypted at rest with AES-256-GCM and never appear in public HTML, API feeds, or sitemaps. Only signed-in users can reveal a contact, subject to rate limiting.
- **Photo protection:** uploaded photos are stripped of EXIF/GPS metadata, converted to WebP, screened for NSFW content, and automatically redacted for sensitive text (DNI/CUIL, bank cards) and QR/barcodes.
- **Minimal data retention:** passwordless sign-in stores only the email/session hash needed to authenticate; notices can be marked as resolved or permanently deleted at any time via the owner account or private link.

---

## Terms

- **Community purpose:** Zafé is a free lost-and-found board for the Santa Fe and Paraná metro areas. Notices must describe genuine lost or found objects or pets.
- **Prohibited content:** commercial spam, abusive language, explicit/NSFW imagery, and unredacted personal documents or financial cards are prohibited and blocked.
- **No custody or warranty:** Zafé connects neighbors directly and does not take custody of items, verify ownership, or mediate exchanges. Verify identity and ownership safely before handing over any item.
