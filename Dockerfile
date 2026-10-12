ARG BUN_IMAGE=oven/bun:1.4.3-alpine@sha256:629e17411f1f129dbec3af78d5af9c9f2a937435c80349437206c6b0b7422373

FROM ${BUN_IMAGE} AS base
WORKDIR /app
RUN addgroup --system --gid 1001 app && \
    adduser --system --uid 1001 --ingroup app app && \
    mkdir -p /home/app && \
    chown -R app:app /app /home/app
ENV HOME=/home/app

FROM base AS deps
USER root
RUN apk add --no-cache libc6-compat
USER app
COPY --chown=app:app package.json bun.lock ./
RUN bun install --frozen-lockfile

FROM deps AS development
COPY --chown=app:app . .
RUN bunx prisma generate
ENV NODE_ENV=development
ENV NEXT_TELEMETRY_DISABLED=1
EXPOSE 3000 4568
CMD ["bun", "run", "dev", "--hostname", "0.0.0.0"]

FROM base AS production-deps
COPY --chown=app:app package.json bun.lock ./
RUN bun install --production --frozen-lockfile

FROM base AS builder
USER root
RUN apk add --no-cache libc6-compat
USER app
COPY --from=deps --chown=app:app /app/node_modules ./node_modules
COPY --chown=app:app . .
RUN bunx prisma generate
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ARG OBJECT_STORAGE_PUBLIC_BASE_URL
ARG NEXT_PUBLIC_CARTO_API_KEY=""
ARG NEXT_PUBLIC_SENTRY_DSN=""
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
# Next.js evaluates server routes during compilation. Use disposable server-only values here;
# the runner stage is separate and receives real configuration only when the container starts.
RUN test -n "$NEXT_PUBLIC_SITE_URL" && \
    test -n "$NEXT_PUBLIC_SUPABASE_URL" && \
    test -n "$NEXT_PUBLIC_SUPABASE_ANON_KEY" && \
    test -n "$OBJECT_STORAGE_PUBLIC_BASE_URL" && \
    DATABASE_URL="postgresql://build:build@127.0.0.1:5432/build" \
    DIRECT_URL="postgresql://build:build@127.0.0.1:5432/build" \
    CONTACT_ENCRYPTION_KEY="$(head -c 32 /dev/urandom | base64 | tr -d '\n')" \
    TOKEN_SECRET="$(head -c 32 /dev/urandom | base64 | tr -d '\n')" \
    OBJECT_STORAGE_ENDPOINT="http://127.0.0.1:4568" \
    OBJECT_STORAGE_REGION="us-east-1" \
    OBJECT_STORAGE_ACCESS_KEY_ID="build-only" \
    OBJECT_STORAGE_SECRET_ACCESS_KEY="build-only" \
    OBJECT_STORAGE_BUCKET="build-only" \
    GEOCODER_ALLOWED_HOSTS="nominatim.openstreetmap.org" \
    UPSTASH_REDIS_REST_URL="https://build-only.invalid" \
    UPSTASH_REDIS_REST_TOKEN="build-only" \
    bun run build

FROM base AS runner
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=production-deps --chown=app:app /app/node_modules ./node_modules
COPY --from=builder /app/public ./public
COPY --from=builder /app/package.json ./package.json
COPY --from=builder --chown=app:app /app/.next ./.next
COPY --from=builder /app/prisma ./prisma
COPY --from=builder --chown=app:app /app/src/generated ./src/generated
USER app
EXPOSE 3000
CMD ["bun", "run", "start"]
