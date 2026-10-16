# Deploy

Everything needed to take Zafé from this repository to production, in the order it has to
happen. Nothing here is automated on purpose: the first deploy touches a database that cannot be
undone, so each step waits for a person.

Read `AGENTS.md` for the operating rules. This file is only the order of the operations.

---

## 1. Accounts to create

| # | Service | What to create | What to write down |
|---|---|---|---|
| 1 | GitHub | The repository, if it does not exist yet | The clone url |
| 2 | Supabase | One project per environment, `staging` and `production`; configure Google under **Authentication → Providers** when offering Google sign-in | `DATABASE_URL` (pooler, port 6543) and `DIRECT_URL` (direct, port 5432) |
| 3 | MinIO, or any S3 compatible host | One bucket per environment | Bucket name, an access key that can write, read and delete, and the public base url of the bucket |
| 4 | Upstash Redis | One database per environment | REST url and REST token |
| 5 | Vercel | One project, connected to the repository | Project id, and the production domain |
| 6 | Sentry | One project, `Next.js` platform | DSN, org, project, an auth token for source maps |

Generate the crypto material **per environment**. Reusing a key between staging and production means
a staging leak decrypts in production.

```bash
openssl rand -base64 32   # CONTACT_ENCRYPTION_KEY
openssl rand -base64 32   # TOKEN_SECRET
```

---

## 2. Database, per environment

1. In the Supabase dashboard, open **Settings → Database → Extensions** and enable `postgis`. The
   schema migration creates a `geography` column and will fail without it.
2. Open **Settings → Database → Connection string** and copy both:
   - the **session pooler** string, port `6543`, into `DATABASE_URL` for runtime access and Prisma CLI migrations
   - the **direct** string, port `5432`, into `DIRECT_URL`; app validation requires it, and direct database tasks such as backups use it
3. Turn on **point-in-time recovery**. It is what makes the restore procedure in section 8 possible,
   and the free tier has to be confirmed to include it.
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

1. Create the bucket, private. Nothing reads it by listing.
2. Add the CORS rule below. **The browser uploads the photo straight to the bucket**, and without
   this rule every publish ends in "Falló la subida de la foto".

   | Setting | Value |
   |---|---|
   | Allowed origin | `https://your-domain` and `https://your-domain.vercel.app` |
   | Allowed methods | `PUT`, `GET`, `HEAD` |
   | Allowed headers | `*` |
   | Expose headers | `ETag` |
   | Max age | `3000` |

   In XML, for the dashboard's advanced editor:

   ```xml
   <?xml version="1.0" encoding="UTF-8"?>
   <CORSConfiguration>
     <CORSRule>
       <AllowedOrigin>https://your-domain</AllowedOrigin>
       <AllowedMethod>PUT</AllowedMethod>
       <AllowedMethod>GET</AllowedMethod>
       <AllowedMethod>HEAD</AllowedMethod>
       <AllowedHeader>*</AllowedHeader>
       <ExposeHeader>ETag</ExposeHeader>
       <MaxAgeSeconds>3000</MaxAgeSeconds>
     </CORSRule>
     <CORSRule>
       <AllowedOrigin>https://your-domain.vercel.app</AllowedOrigin>
       <AllowedMethod>PUT</AllowedMethod>
       <AllowedMethod>GET</AllowedMethod>
       <AllowedMethod>HEAD</AllowedMethod>
       <AllowedHeader>*</AllowedHeader>
       <ExposeHeader>ETag</ExposeHeader>
       <MaxAgeSeconds>3000</MaxAgeSeconds>
     </CORSRule>
   </CORSConfiguration>
   ```

3. Add the lifecycle rule that deletes orphans. A listing photo lives in `YYYY/MM/<uuid>.<ext>`, so
   one rule per day on the whole bucket, deleting anything older than two days, is enough: anything
   referenced by a live listing is younger than that.

4. Set `OBJECT_STORAGE_PUBLIC_BASE_URL` to the bucket's public download base, for example
   public address of the bucket. The image optimizer reads from it, so it has to be
   reachable without a key.

---

## 4. Environment variables

The server and Supabase authentication clients validate their settings in `src/lib/env.ts` and
`src/lib/supabase-env.ts`. Set the required values in both environments.

| Variable | Where it comes from |
|---|---|
| `DATABASE_URL` | Supabase session pooler; read by the app and current Prisma CLI migration configuration |
| `DIRECT_URL` | Supabase direct connection; required by app validation and used for direct database tasks such as backups |
| `CONTACT_ENCRYPTION_KEY` | `openssl rand -base64 32`, unique per environment |
| `TOKEN_SECRET` | `openssl rand -base64 32`, unique per environment |
| `OBJECT_STORAGE_ENDPOINT` | S3-compatible server endpoint. Required in production and local development |
| `OBJECT_STORAGE_REGION` | S3 signing region. Use `us-east-1` when the server ignores regions |
| `OBJECT_STORAGE_ACCESS_KEY_ID`, `OBJECT_STORAGE_SECRET_ACCESS_KEY`, `OBJECT_STORAGE_BUCKET` | Credentials and bucket on the object storage server |
| `OBJECT_STORAGE_PUBLIC_BASE_URL` | Public base of the bucket or CDN, which is what the optimizer reads |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Upstash credentials in production. `compose.yaml` provides local Redis and an Upstash-compatible REST bridge; the container app uses the internal bridge address. |
| `GEOCODER_ALLOWED_HOSTS` | `nominatim.openstreetmap.org`, comma-separated allowlist for the Nominatim proxy |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase project URL and anon key for authentication |
| `NEXT_PUBLIC_SITE_URL` | The public origin, `https://your-domain` with no trailing slash |
| `NEXT_PUBLIC_CARTO_API_KEY` | Public map tile key. Optional; restrict it to the deployed origins |
| `NEXT_PUBLIC_SENTRY_DSN` | Sentry DSN. Optional when monitoring is not configured |
| `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN` | Sentry source-map upload values for builds that upload source maps |
| `ENABLE_API_DOCS` | `false` by default. Set to `true` only when production API docs should be public |

Two application variables are local-only and must stay unset in production:

| Variable | Why it must not be set |
|---|---|
| `ALLOW_PRIVATE_PHOTO_HOST` | The image optimizer refuses private hosts to avoid being an SSRF proxy. Only the local storage server on `127.0.0.1` needs it |
| `RATE_LIMIT_RELAXED` | Disables rate limiting entirely and warns on every boot |

`GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are read by the local Supabase stack only. For hosted
projects, configure the Google provider in the Supabase dashboard instead of adding these values
to the application environment.

---

## 5. Vercel

1. Import the repository. Set the package manager to **Bun**, which Vercel reads from
   `packageManager` in `package.json`.
2. Add the environment variables of the chosen environment to the project, and keep them out of
   preview deployments unless a preview is meant to write to production data. Previews pointing at
   the production bucket is how a preview URL leaks a listing into a real visitor's search.
3. Deploy. `bun run build` runs `prisma generate` and `next build`; no custom build command.
4. Attach the domain. `NEXT_PUBLIC_SITE_URL` has to be that domain before the deploy that matters,
   because the canonical urls, the sitemap and the Open Graph images are built from it.
5. After the domain is live, deploy once more so the canonicals and the sitemap use it.

---

## 5b. Docker (Containerized Production)

A multi-stage `Dockerfile` is provided for running Zafé in containerized environments.

1. Build the production image:

   ```bash
   docker build -t zafe \
     --build-arg NEXT_PUBLIC_SITE_URL=https://your-domain.example \
     --build-arg NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co \
     --build-arg NEXT_PUBLIC_SUPABASE_ANON_KEY=your-public-anon-key \
     --build-arg OBJECT_STORAGE_PUBLIC_BASE_URL=https://photos.example.com/zafe .
   ```

   The site url, Supabase public values, and photo base url are build arguments because Next.js
   embeds public configuration in the browser bundle and uses the photo host to configure its image
   optimizer. Rebuild the image when any of them changes. These values are public; do not pass server
   credentials as build arguments. The builder supplies temporary server-only placeholders for route
   analysis; the final image receives server credentials only when it starts through `--env-file`.
   If configured, also pass `NEXT_PUBLIC_CARTO_API_KEY` and `NEXT_PUBLIC_SENTRY_DSN` as build
   arguments; Next.js embeds those public values at build time too.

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

The image pins Bun 1.4.3 by its multi-platform digest. Build dependencies and production dependencies
are installed in separate stages; the final image contains only production dependencies and runs as
the non-root `app` user (UID 1001). The read-only root filesystem keeps writable temporary data in
`/tmp` and Next.js's image cache in bounded tmpfs mounts. The container drops Linux capabilities and
prevents privilege escalation. Public browser configuration is fixed into the image at build time;
server credentials are read at container startup. The sitemap is generated at request time from the
database, so building the image does not require a database connection.

The image has no `HEALTHCHECK` because the application has no dedicated health endpoint. Compose
continues to healthcheck the local Redis services. Add an app healthcheck after defining a lightweight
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

Point-in-time recovery on Supabase restores the whole database to a moment in time. It is the answer
to "someone deleted the table" and to "a deploy wrote bad rows".

1. Supabase dashboard → the project → **Settings → Database → Point-in-time recovery**.
2. Pick a moment before the damage. Take the newest one that is still before it.
3. Restore. Supabase restores into the same project, so the current data is gone: take a logical
   dump of whatever is still worth keeping first.

   ```bash
   pg_dump "$DIRECT_URL" --format=custom --file="before-restore-$(date +%F).dump"
   ```

4. Compare the dump against what was live and merge by hand if it is worth keeping. A restore is not
   a merge.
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
| A bad deploy | Vercel instant rollback, or redeploy the previous commit |
| A bad migration | A forward fix. `migrate deploy` never rolls back on its own |
| Bad rows written by a deploy | Restore to a point before the deploy, section 8 |
| A leaked secret | Rotate it: `CONTACT_ENCRYPTION_KEY` needs a re-encrypt of every contact, `TOKEN_SECRET` invalidates every outstanding private link |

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
