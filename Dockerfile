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
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
RUN bun run build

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
