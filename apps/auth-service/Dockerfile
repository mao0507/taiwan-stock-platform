# ── Builder Stage ──
FROM node:20-slim AS builder

WORKDIR /app

RUN npm install -g pnpm@9

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml* ./
COPY configs/ ./configs/
COPY apps/admin/package.json ./apps/admin/
COPY apps/auth-service/package.json ./apps/auth-service/
COPY apps/stock-api-service/package.json ./apps/stock-api-service/
COPY apps/web/package.json ./apps/web/
COPY packages/api-client/package.json ./packages/api-client/
COPY packages/charts/package.json ./packages/charts/
COPY packages/types/package.json ./packages/types/
COPY packages/ui/package.json ./packages/ui/
COPY packages/zod-schemas/package.json ./packages/zod-schemas/

RUN pnpm install --frozen-lockfile --filter auth-service...

COPY apps/auth-service/ ./apps/auth-service/
COPY packages/ ./packages/
RUN pnpm --filter auth-service build

# ── Production Stage ──
FROM node:20-slim AS production

RUN apt-get update && apt-get install -y --no-install-recommends curl \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/apps/auth-service ./apps/auth-service
WORKDIR /app/apps/auth-service

USER node

EXPOSE 3001

HEALTHCHECK --interval=15s --timeout=5s --retries=3 \
  CMD curl -f http://localhost:3001/health || exit 1

CMD ["node", "dist/main.js"]
