ARG BUN_IMAGE=oven/bun:1.5.0-alpine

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
ARG NEXT_PUBLIC_SITE_URL
ARG OBJECT_STORAGE_PUBLIC_BASE_URL
ARG NEXT_PUBLIC_SENTRY_DSN=""
ARG NEXT_PUBLIC_APP_ENV=""
ARG NEXT_PUBLIC_APP_RELEASE=""
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
RUN test -n "$NEXT_PUBLIC_SITE_URL" && \
    test -n "$OBJECT_STORAGE_PUBLIC_BASE_URL" && \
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
USER app
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["bun", "-e", "fetch('http://127.0.0.1:3000/robots.txt').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"]
CMD ["bun", "run", "start"]
