ARG BUN_IMAGE=oven/bun:1.4.4-alpine@sha256:4cf82f5686b196504fe119db3fcd9185b191f82ece82c40680e597228ec6070a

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
EXPOSE 3000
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
ARG OBJECT_STORAGE_PUBLIC_BASE_URL
ARG NEXT_PUBLIC_CARTO_API_KEY=""
ARG NEXT_PUBLIC_SENTRY_DSN=""
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
# Next.js evaluates server routes during compilation. Use disposable server-only values here;
# the runner stage is separate and receives real configuration only when the container starts.
RUN test -n "$NEXT_PUBLIC_SITE_URL" && \
    test -n "$OBJECT_STORAGE_PUBLIC_BASE_URL" && \
    DATABASE_URL="postgresql://build:build@127.0.0.1:5432/build" \
    DIRECT_URL="postgresql://build:build@127.0.0.1:5432/build" \
    CONTACT_ENCRYPTION_KEY="$(head -c 32 /dev/urandom | base64 | tr -d '\n')" \
    TOKEN_SECRET="$(head -c 32 /dev/urandom | base64 | tr -d '\n')" \
    OBJECT_STORAGE_ENDPOINT="http://127.0.0.1:9000" \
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
COPY --from=builder /app/src/lib/photo-recognition-worker.mjs ./src/lib/photo-recognition-worker.mjs
COPY --from=builder --chown=app:app /app/src/generated ./src/generated
USER app
EXPOSE 3000
CMD ["bun", "run", "start"]
