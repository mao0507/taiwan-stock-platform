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
COPY packages/types/package.json ./packages/types/
COPY packages/zod-schemas/package.json ./packages/zod-schemas/
COPY packages/api-client/package.json ./packages/api-client/
COPY packages/ui/package.json ./packages/ui/
COPY packages/charts/package.json ./packages/charts/

RUN pnpm install --frozen-lockfile --filter @taiwan-stock/web...

COPY apps/web/ ./apps/web/
COPY packages/ ./packages/

# 設定環境變數（建置時注入 API URL）
ARG VITE_STOCK_API_URL=https://api.yourdomain.com
ARG VITE_AUTH_API_URL=https://api.yourdomain.com
ENV VITE_STOCK_API_URL=$VITE_STOCK_API_URL
ENV VITE_AUTH_API_URL=$VITE_AUTH_API_URL

RUN pnpm --filter @taiwan-stock/web build

# ── Production Stage（nginx）──
FROM nginx:1.25-alpine AS production

RUN apk add --no-cache curl

# 複製建置產物
COPY --from=builder /app/apps/web/dist /usr/share/nginx/html

# nginx 設定（SPA 路由支援）
COPY .docker/nginx/web.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

HEALTHCHECK --interval=15s --timeout=5s --retries=3 \
  CMD curl -f http://localhost:80/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
