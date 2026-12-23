FROM oven/bun:1.5.0-alpine AS deps
WORKDIR /repo
COPY services/api/package.json services/api/bun.lock* ./services/api/
WORKDIR /repo/services/api
RUN bun install --production

FROM oven/bun:1.5.0-alpine AS runtime
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
WORKDIR /repo
COPY --from=deps /repo/services/api/node_modules ./services/api/node_modules
COPY services/api/package.json services/api/tsconfig.json ./services/api/
COPY services/api/src ./services/api/src
USER appuser
WORKDIR /repo/services/api
EXPOSE 4000
HEALTHCHECK --interval=10s --timeout=3s --start-period=15s --retries=6 \
  CMD wget -qO- http://127.0.0.1:4000/api/health > /dev/null || exit 1
CMD ["bun", "src/main.ts"]
