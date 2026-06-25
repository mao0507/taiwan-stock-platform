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

RUN pnpm install --frozen-lockfile --filter @taiwan-stock/admin...

COPY apps/admin/ ./apps/admin/
COPY packages/ ./packages/

RUN pnpm --filter @taiwan-stock/admin build

# ── Production Stage（nginx）──
FROM nginx:1.25-alpine AS production

RUN apk add --no-cache curl

COPY --from=builder /app/apps/admin/dist /usr/share/nginx/html
COPY .docker/nginx/admin.conf.template /etc/nginx/templates/default.conf.template

EXPOSE 80

HEALTHCHECK --interval=15s --timeout=5s --retries=3 \
  CMD curl -f http://localhost:80/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
