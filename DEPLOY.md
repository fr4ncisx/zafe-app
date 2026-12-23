# Deploy

This runbook records the current production requirements and operational procedures. The hosting
provider has not been selected. The Docker section documents a container option without choosing a
provider. Nothing here is automated on purpose: the first deploy touches a database that cannot be
undone, so each step waits for a person.

Read `AGENTS.md` for the operating rules. This file is only the order of the operations.

---

## 1. Accounts to create

| # | Service | What to create | What to write down |
|---|---|---|---|
| 1 | GitHub | The repository, if it does not exist yet | The clone url |
| 2 | PostgreSQL + PostGIS | One database per environment (Neon, Railway, AWS RDS, GCP Cloud SQL, or self-hosted Docker) with PostGIS enabled | `DATABASE_URL` and `DIRECT_URL` |
| 3 | S3-compatible storage (provider pending) | One bucket per environment after choosing a provider | Bucket name, bucket-scoped credentials, endpoint region, and public download base |
| 4 | Redis (TCP) | One Redis/Valkey instance per environment (Compose container or managed Redis) | `REDIS_URL` (`redis://` or `rediss://`) |
| 5 | Sentry | One project, `Next.js` platform | DSN, org, project, an auth token for source maps |
| 6 | Resend | Production API key for transactional magic link emails (optional if only Google OAuth is used) | `RESEND_API_KEY` |

Generate the crypto material **per environment**. Reusing a key between staging and production means
a staging leak decrypts in production.

```bash
openssl rand -base64 32   # CONTACT_ENCRYPTION_KEY
openssl rand -base64 32   # TOKEN_SECRET
```

---

## 2. Database, per environment

1. Provision a PostgreSQL instance (v16+) and ensure the `postgis` extension is enabled (`CREATE EXTENSION IF NOT EXISTS postgis;`).
   The schema migration creates a `geography` column and will fail without it.
2. Configure both connection strings:
   - `DATABASE_URL` for runtime access (connection pooler recommended in production)
   - `DIRECT_URL` for direct database tasks such as Prisma CLI migrations and backups
3. Turn on automated backups or point-in-time recovery. It is what makes the restore procedure in section 8 possible.
4. Run the migrations from a machine configured with the target environment's `DIRECT_URL` (and `DATABASE_URL`):

   ```bash
   bunx prisma migrate deploy
   ```

   The **Database migrations** workflow (`.github/workflows/migrate.yml`) runs manually against the
   selected GitHub Environment (`staging` or `production`) using its `DATABASE_URL` and `DIRECT_URL`
   secrets. Configure both secrets in the target GitHub Environment before dispatching it.

   Never `migrate dev` against production. It wants a shadow database and it wants to write.

---

## 3. Object storage, per environment

RustFS supports development and CI. Production needs an S3-compatible provider. Backblaze B2
remains an option for a future deployment.

- Provision a separate bucket per environment with public reads for photo objects, no public
  listing or writes, and an application credential scoped to read, write, and delete objects in
  that bucket. The browser uploads through the app, so upload CORS is unnecessary.
- Use the provider's S3 endpoint and region. Set `OBJECT_STORAGE_PUBLIC_BASE_URL` to the download
  base and use the same value at build time so the Next.js image configuration recognizes that host.
- Apply migrations before enabling photo cleanup. Schedule `bun run storage:cleanup` every five
  minutes from a checkout of the same release with production dependencies and a generated Prisma
  client. With the app image, run `bun --conditions=react-server /app/ops/cleanup-listing-photos.js`
  as the scheduled command with the same environment. Give the job 10 minutes to complete and
  monitor nonzero exits and backlog. Each run handles up to 25 objects. Failed deletions are
  eligible again after five minutes. Interrupted runs release their work for retry after one minute.
- Cleanup deletes registered unpublished photos after seven days and retries photos queued when
  the last referencing listing is deleted. Avoid global rules that delete photos based on upload
  date. If the future bucket uses object versioning, configure removal of noncurrent versions
  according to the retention policy. Verify the provider's deletion and caching behavior before
  setting expectations about how long copies may remain accessible.
- The app writes a one-hour cache directive on photo objects and sets a one-hour minimum for
  optimized images. Verify the effective headers for direct downloads and optimized images in the
  deployed environment.
---

### Photo moderation pilot

Keep `PHOTO_MODERATION_PILOT=0` until the evaluation passes and moderation coverage is assigned.
Enable with `PHOTO_MODERATION_PILOT=1` and assign `MODERATOR` (or `ADMIN`) role to authorized
accounts in the PostgreSQL `users` table. Moderators open `/moderation/photos`. Assign review coverage within the
24-hour review window and exclude moderators from their own cases. Run the cleanup command every
five minutes, including when the pilot is disabled. Pending image previews are encrypted in
Postgres and excluded from public storage and reporting. Clear expired previews, retain only
review audit metadata for up to 30 days, and protect and expire database backups under the
environment's retention policy. Resolve or expire pending reviews before rotating `TOKEN_SECRET`.

Run `bun run photo:evaluate <manifest.json>` against an independent held-out set containing
`allowed`, `document`, `card`, and `sexual` cases. Each entry has a unique `id`, relative image
`file`, `category`, `expected` decision (`approve`, `reject` or `review`), and normalized
`zones` (`x`, `y`, `width`, `height`) covering sensitive pixels after orientation for approved
documents or cards. Use fictitious documents, lawful evaluation images, no production uploads,
and separate calibration and evaluation sets. Have reviewers label the expected decision and
inspect false positives and any claimed mask coverage on the held-out set. The script runs the
real classifiers, checks pixels in annotated zones, reports counts per category, and exits
nonzero when a category or the overall evaluation fails the one-sided 95% confidence gate.
A partial set can validate tooling, but its results do not qualify for launch.

During the pilot, track aggregate automatic decisions, reviews and errors from
`photo.moderation.decision`, queue age from review timestamps, and false approvals and rejections
from sampled decisions with authorized review. If the review share consistently exceeds 5%,
compare the pilot distribution with evaluation cases and recalibrate on a separate set. Keep
ambiguous photos private while adjusting the decision thresholds.

## 4. Environment variables

The server validates its settings in `src/lib/env.ts`. Set the required values in both environments.

| Variable | Where it comes from |
|---|---|
| `APP_ENV`, `NEXT_PUBLIC_APP_ENV` | `staging` or `production`. When set to `staging`, `/robots.txt` disallows crawlers, pages emit `noindex`, responses include `X-Robots-Tag: noindex, nofollow`, and Sentry tags events under `staging` |
| `APP_RELEASE`, `NEXT_PUBLIC_APP_RELEASE` | Optional git SHA or SemVer tag used for Sentry release tracking |
| `DATABASE_URL` | PostgreSQL runtime connection string (`prisma.ts` sets `search_path=public,extensions` automatically) |
| `DIRECT_URL` | PostgreSQL direct connection string used by Prisma CLI migrations (`prisma7.config.ts`) and backups |
| `CONTACT_ENCRYPTION_KEY` | `openssl rand -base64 32`, unique per environment |
| `TOKEN_SECRET` | `openssl rand -base64 32`, unique per environment; hashes sessions, magic links, private management tokens, and photo review receipts |
| `OBJECT_STORAGE_ENDPOINT` | S3 endpoint for the selected provider; local development uses RustFS |
| `OBJECT_STORAGE_REGION` | Region used to sign S3 requests; it must match the endpoint |
| `OBJECT_STORAGE_ACCESS_KEY_ID`, `OBJECT_STORAGE_SECRET_ACCESS_KEY` | Bucket-scoped S3 application key and secret |
| `OBJECT_STORAGE_BUCKET` | S3 bucket name |
| `OBJECT_STORAGE_PUBLIC_BASE_URL` | Public base of the bucket or CDN, which is what the optimizer reads |
| `REDIS_URL` | Native TCP Redis connection string (`redis://` or `rediss://`) used for rate limiting and abuse tracking. Required in staging and production; `compose.yaml` provides local Redis on port 6379 |
| `GEOCODER_ALLOWED_HOSTS` | `nominatim.openstreetmap.org`, comma-separated allowlist for the Nominatim proxy |
| `RESEND_API_KEY` | Resend API key for sending magic login links. Required in staging/production unless Google OAuth is configured |
| `EMAIL_FROM` | Sender address (e.g. `Zafe <no-reply@zafe.app>`). |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | OAuth 2.0 Client credentials from Google Cloud Console (configured as a pair; required in staging/production unless `RESEND_API_KEY` is configured) |
| `NEXT_PUBLIC_SITE_URL` | The public origin, `https://your-domain` with no trailing slash |
| `NEXT_PUBLIC_CARTO_API_KEY` | Public map tile key. Optional; restrict it to the deployed origins |
| `NEXT_PUBLIC_SENTRY_DSN` | Sentry DSN. Optional when monitoring is not configured |
| `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN` | Sentry source-map upload values for builds that upload source maps |
| `ENABLE_API_DOCS` | `false` by default. Set to `true` only when production API docs should be public |

Two application variables are local-only and must stay unset in production:

| Variable | Why it must not be set |
|---|---|
| `ALLOW_PRIVATE_PHOTO_HOST` | The image optimizer refuses private hosts to avoid being an SSRF proxy. Local RustFS on `127.0.0.1` needs it; leave it unset in production |
| `RATE_LIMIT_RELAXED` | Disables rate limiting entirely and warns on every boot |

Configure Google OAuth in Google Cloud Console under **APIs & Services → Credentials** with Authorized redirect URI pointing to `${NEXT_PUBLIC_SITE_URL}/auth/callback`. Local development uses the autonomous local auth adapter and does not require Google credentials.

---

## 5. Application deployment

The production hosting provider has not been selected. The Docker instructions below document the
available container path; add provider-specific build, environment, domain, and rollback steps after
a hosting decision is made.

### Docker (Containerized Production)

A multi-stage `Dockerfile` is provided for running Zafé in containerized environments.

1. Build the production image:

   ```bash
   docker build -t zafe \
     --build-arg NEXT_PUBLIC_SITE_URL=https://your-domain.example \
     --build-arg OBJECT_STORAGE_PUBLIC_BASE_URL=https://photos.example.com/zafe .
   ```

   The site url and photo base url are build arguments because Next.js embeds public configuration in
   the browser bundle and uses the photo host to configure its image optimizer. Rebuild the image when
   any of them changes. These values are public; do not pass server credentials as build arguments.
   The builder supplies temporary server-only placeholders for route analysis; the final image receives
   server credentials only when it starts through `--env-file`. If configured, also pass
   `NEXT_PUBLIC_CARTO_API_KEY` and `NEXT_PUBLIC_SENTRY_DSN` as build arguments.

2. Run the container with validated environment variables:

   ```bash
   docker run -d --name zafe \
     --read-only \
     --tmpfs /tmp:rw,noexec,nosuid,size=64m,uid=1001,gid=1001 \
     --tmpfs /app/.next/cache:rw,noexec,nosuid,size=256m,uid=1001,gid=1001 \
     --cap-drop=ALL \
     --security-opt=no-new-privileges:true \
     -p 3000:3000 --env-file .env zafe
   ```

The image pins Bun 1.4.4 by its multi-platform digest. Build dependencies and production dependencies
are installed in separate stages; the final image contains only production dependencies and runs as
the non-root `app` user (UID 1001). The read-only root filesystem keeps writable temporary data in
`/tmp` and Next.js's image cache in bounded tmpfs mounts. The container drops Linux capabilities and
prevents privilege escalation. Public browser configuration is fixed into the image at build time;
server credentials are read at container startup. The sitemap is generated at request time from the
database, so building the image does not require a database connection.

The image defines a `HEALTHCHECK` against `GET /api/health`, which checks PostgreSQL and Redis
connectivity with bounded timeouts and returns `200` (`ok`) or `503` (`degraded`) without exposing
secrets or listing data. Compose also healthchecks local PostGIS, Redis, and RustFS services.
Production hosting selection and deployment automation remain deferred future work.

---

## 6. Sentry

1. Create the project with the **Next.js** platform.
2. Paste the DSN into `NEXT_PUBLIC_SENTRY_DSN`. Without it nothing is sent: the sdk is not even
   imported.
3. For readable production stack traces, create an auth token and set `SENTRY_ORG`,
   `SENTRY_PROJECT` and `SENTRY_AUTH_TOKEN` in the project settings. Source maps upload during the
   build.
4. Confirm the baseline stayed restrictive: an error report must contain no cookies, no request
   body, no query string and no IP. Trigger an error on a preview and read the event.

---

## 7. Verification before calling it live

Do this on staging first, then on the production url. Each step is a thing a visitor does.

| # | Check | How |
|---|---|---|
| 1 | The home page answers with a nonce policy | `curl -sI https://your-domain` shows `content-security-policy` with `strict-dynamic` |
| 2 | The site hydrates | Open it in a browser, click a card |
| 3 | Photos load through the optimizer | A card shows its picture, and `/_next/image` answers 200 in the network tab |
| 4 | Publishing works end to end | Publish a notice with a photo. The success screen shows the private link |
| 5 | The private link resolves and deletes | Open it, mark it resolved, then delete it. The detail page answers 404 afterwards |
| 6 | The contact is not in the listing response | `curl -s https://your-domain/api/posts?limit=1` has no `contact` |
| 7 | The contact reveals on demand | Click "Ver contacto" on the published notice |
| 8 | Rate limits are on | Publishing more than five notices in ten minutes answers 429. Do not run this in production with real data at hand, use the preview |
| 9 | Crawlers see the right urls | `/robots.txt` and `/sitemap.xml` answer, and the sitemap holds the published notice |
| 10 | Error monitoring is on | Trigger a 404 on a nonsense url and find the event in Sentry |
| 11 | Migrations are applied | `bunx prisma migrate status` against production reports no pending migration |

Delete the notices created by steps 4 and 5 through their private links. Production starts empty.

---

## 8. Restore procedure

Automated backups or point-in-time recovery restore the database to a moment in time. It is the answer
to "someone deleted the table" and to "a deploy wrote bad rows".

1. Access your database provider's management console (or Docker volume backup).
2. Pick a moment before the damage. Take the newest one that is still before it.
3. Before restoring, take a logical dump of whatever is still live:

   ```bash
   pg_dump "$DIRECT_URL" --format=custom --file="before-restore-$(date +%F).dump"
   ```

4. Restore to the chosen checkpoint. Compare the dump against what was live and merge by hand if needed.
5. Verify after the restore:

   ```bash
   bunx prisma migrate status
   curl -s "$NEXT_PUBLIC_SITE_URL/api/posts?limit=1"
   ```

6. Record the incident.

**This procedure has to be rehearsed once before production**, on staging, with a restore that is
then thrown away. A restore nobody has ever run is a plan, not a procedure.

---

## 9. Rollback

| What broke | What to do |
|---|---|
| A bad deploy | Use the selected hosting provider's rollback procedure or redeploy the previous known-good image or commit |
| A bad migration | A forward fix. `migrate deploy` never rolls back on its own |
| Bad rows written by a deploy | Restore to a point before the deploy, section 8 |
| A leaked secret | Rotate it: `CONTACT_ENCRYPTION_KEY` needs a re-encrypt of every contact, `TOKEN_SECRET` invalidates every outstanding private link and pending photo review or draft photo receipt |

Rolling back the code but not the database is usually enough, because every migration in this project
is additive.

---

## 10. Launch checklist

Everything below is what turns the version into `1.0.0`.

- [ ] Staging verified, section 7
- [ ] Production verified, section 7
- [ ] Point-in-time recovery enabled **and rehearsed**
- [ ] Restore procedure walked once, section 8
- [ ] A real notice published by a real person on a real phone, deleted with its private link
- [ ] Scheduled photo cleanup verified and monitored
- [ ] Sentry alerts configured on the error rate
- [ ] CI green on the default branch
- [ ] Custom domain live, `NEXT_PUBLIC_SITE_URL` matching it
- [ ] Release notes prepared, version moved to `1.0.0`

### Photo review runtime

Photo analysis uses local OCR language packages and ZXing-WASM. Keep the installed production dependencies and `src/lib/photo-recognition-worker.mjs` in the runtime image. The Dockerfile copies the worker explicitly. Allow worker threads and a writable OS temporary directory for language-model copies; original photos and OCR text are never written there. Each process runs at most one analysis with a 30-second OCR timeout; capacity exhaustion returns 503 without a queue. No additional environment variables or paid OCR service are required. Benchmark memory and latency on the eventual deployment before setting replica limits.
