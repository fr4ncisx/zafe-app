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
| 3 | Backblaze B2 | One bucket per environment | Bucket name, bucket-scoped application key, endpoint region, and public download base |
| 4 | Upstash Redis | One database per environment | REST url and REST token |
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
   - `DATABASE_URL` for runtime access and Prisma CLI migrations (connection pooler recommended in production)
   - `DIRECT_URL` for direct database tasks such as backups and migrations
3. Turn on automated backups or point-in-time recovery. It is what makes the restore procedure in section 8 possible.
4. Run the migrations from a machine configured with the target environment's `DATABASE_URL`:

   ```bash
   bunx prisma migrate deploy
   ```

   The **Database migrations** workflow is not ready to use: its current job does not pass the
   selected GitHub Environment's `DATABASE_URL` to Prisma. Configure that mapping before running
   migrations through Actions.

   Never `migrate dev` against production. It wants a shadow database and it wants to write.

---

## 3. Object storage, per environment

1. Create one B2 bucket per environment and set its type to **public**. The image optimizer downloads
   photo URLs without credentials. Public buckets permit downloads; writes and deletes still require
   credentials. Do not put private or personal files in this bucket.
2. Create an application key scoped to that bucket with **Read and Write** access. Do not enable
   access to all bucket names and do not use the account master key. Record the bucket's S3 endpoint
   and region; see Backblaze's
   [S3-compatible API](https://www.backblaze.com/docs/cloud-storage-s3-compatible-api) and
   [application-key setup](https://www.backblaze.com/docs/cloud-storage-create-and-manage-application-keys).
3. Photo uploads now pass through the application's authenticated analyze/finalize routes.
   The browser does not upload to the bucket directly, so bucket upload CORS is not required
   for the publishing flow. Keep public read access limited to finalized photo objects and
   restrict writes to the application's bucket-scoped credential.
4. Set the bucket's version lifecycle to **Keep only the latest version**. B2's S3 `DeleteObject`
   hides an object by adding a delete marker; it does not immediately erase the stored version.
   Keeping only the latest version lets B2 remove older versions after they have been hidden, while
   retaining the current photo for every active notice. See Backblaze's
   [S3 Delete Object behavior](https://www.backblaze.com/apidocs/s3-delete-object) and
   [lifecycle rules](https://www.backblaze.com/docs/en/cloud-storage-lifecycle-rules).

   Do not add a rule that hides files a number of days after upload. New listings expire after 60
   days, while records with no `expiresAt` remain visible indefinitely. The current app has no
   database-aware orphan collector, so abandoned uploads that are still the latest object version
   will remain stored until a collector can compare object keys with retained listing photo keys.

   The app and Next.js image optimizer cache photos for one hour. A deleted photo stops resolving at
   the B2 object URL, but a browser or image cache may continue serving its cached copy until that
   hour expires.

5. Set `OBJECT_STORAGE_ENDPOINT` to `https://s3.<region>.backblazeb2.com`,
   `OBJECT_STORAGE_REGION` to the region from the bucket endpoint, and `OBJECT_STORAGE_BUCKET` to the
   bucket name. Set `OBJECT_STORAGE_PUBLIC_BASE_URL` to the public download base copied from B2, for
   example `https://f000.backblazeb2.com/file/<bucket>`. If you want a custom photo domain, configure
   and test the required CDN or domain mapping separately.

   Uploaded objects use a one-hour `Cache-Control` lifetime, and the Next.js image optimizer uses
   the same minimum cache lifetime. Next.js cannot immediately invalidate optimized images, so a
   deleted photo may remain in a browser or image cache until that interval expires. See the
   [Next.js image caching behavior](https://nextjs.org/docs/app/api-reference/components/image#minimumcachettl).

6. Estimate stored GB-months, public downloads, and S3 requests from the expected photo volume and
   traffic. Compare those estimates with [current B2 pricing](https://www.backblaze.com/cloud-storage/pricing).
   Published free allowances and egress charges can change; public image downloads count toward the
   account's usage.

---

## 4. Environment variables

The server validates its settings in `src/lib/env.ts`. Set the required values in both environments.

| Variable | Where it comes from |
|---|---|
| `DATABASE_URL` | PostgreSQL runtime connection pooler string; read by the app and Prisma CLI migration configuration |
| `DIRECT_URL` | PostgreSQL direct connection string; required by app validation and used for direct database tasks such as backups |
| `CONTACT_ENCRYPTION_KEY` | `openssl rand -base64 32`, unique per environment |
| `TOKEN_SECRET` | `openssl rand -base64 32`, unique per environment |
| `OBJECT_STORAGE_ENDPOINT` | Backblaze B2 S3 endpoint for the bucket's region; local development uses RustFS |
| `OBJECT_STORAGE_REGION` | B2 region used to sign S3 requests; it must match the endpoint |
| `OBJECT_STORAGE_ACCESS_KEY_ID`, `OBJECT_STORAGE_SECRET_ACCESS_KEY` | Bucket-scoped B2 application key and secret |
| `OBJECT_STORAGE_BUCKET` | B2 bucket name |
| `OBJECT_STORAGE_PUBLIC_BASE_URL` | Public base of the bucket or CDN, which is what the optimizer reads |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Upstash credentials in production. `compose.yaml` provides local Redis and an Upstash-compatible REST bridge; the container app uses the internal bridge address. |
| `GEOCODER_ALLOWED_HOSTS` | `nominatim.openstreetmap.org`, comma-separated allowlist for the Nominatim proxy |
| `RESEND_API_KEY` | Resend API key for sending magic login links. Optional if only Google OAuth is used. |
| `EMAIL_FROM` | Sender address (e.g. `Zafe <no-reply@zafe.app>`). |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | OAuth 2.0 Client credentials from Google Cloud Console. |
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

The image has no `HEALTHCHECK` because the application has no dedicated health endpoint. Compose
healthchecks local Redis and RustFS services. Add an app healthcheck after defining a lightweight
endpoint that does not depend on listing data or external services.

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
- [ ] Object storage lifecycle rule active
- [ ] Sentry alerts configured on the error rate
- [ ] CI green on the default branch
- [ ] Custom domain live, `NEXT_PUBLIC_SITE_URL` matching it
- [ ] Release notes prepared, version moved to `1.0.0`

### Photo review runtime

Photo analysis uses local OCR language packages and ZXing-WASM. Keep the installed production dependencies and `src/lib/photo-recognition-worker.mjs` in the runtime image. The Dockerfile copies the worker explicitly. Allow worker threads and a writable OS temporary directory for language-model copies; original photos and OCR text are never written there. Each process runs at most one analysis with a 30-second OCR timeout; capacity exhaustion returns 503 without a queue. No additional environment variables or paid OCR service are required. Benchmark memory and latency on the eventual deployment before setting replica limits.
