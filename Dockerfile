# --- Stage 1: Base & Dependencies ---
FROM oven/bun:1.4-alpine AS deps
WORKDIR /app

# Install native dependencies required for build & compilation if needed
RUN apk add --no-cache libc6-compat

# Copy dependency manifests
COPY package.json bun.lock ./

# Install all dependencies strictly via Bun
RUN bun install --frozen-lockfile

# --- Stage 2: Builder ---
FROM oven/bun:1.4-alpine AS builder
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Generate Prisma Client
RUN bunx prisma generate

# Build Next.js in production mode
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
RUN bun run build

# --- Stage 3: Production Runner ---
FROM oven/bun:1.4-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"
ENV NEXT_TELEMETRY_DISABLED=1

# Add non-root system user for security
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

# Copy runtime assets and standalone build output
COPY --from=builder /app/public ./public
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder --chown=nextjs:nodejs /app/.next ./.next
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/src/generated ./src/generated

USER nextjs

EXPOSE 3000

CMD ["bun", "run", "start"]
