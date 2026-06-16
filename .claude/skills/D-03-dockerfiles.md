---
name: D-03-dockerfiles
description: 為所有服務建立 Dockerfile（multi-stage build）。包含 crawler-service（Python + uv）、stock-api-service（NestJS）、auth-service（NestJS）、apps/web（Vite + nginx）、apps/admin（Vite + nginx）。所有 image 設定非 root user 與 HEALTHCHECK。
---

# D-03｜各服務 Dockerfile

## 角色
DevOps / 基礎設施工程師

## 輸入
- 各服務程式碼完成（C-01 ~ C-10、A-01 ~ A-11、B-01 ~ B-08、FA ~ FC）

## 輸出
- 5 個 Dockerfile（multi-stage build，非 root user，HEALTHCHECK）

---

## 執行步驟

### Step 1｜crawler-service/Dockerfile

```dockerfile
FROM python:3.12-slim AS base

# 系統依賴
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc \
    libpq-dev \
    curl \
  && rm -rf /var/lib/apt/lists/*

# 安裝 uv
COPY --from=ghcr.io/astral-sh/uv:latest /uv /usr/local/bin/uv

WORKDIR /app

# 安裝 Python 依賴（利用 layer cache）
COPY pyproject.toml uv.lock* ./
RUN uv sync --frozen --no-dev

# 複製原始碼
COPY . .

# 建立非 root user
RUN useradd -m -u 1000 -s /bin/bash crawler
USER crawler

# 健康檢查（確認排程器正在運行）
HEALTHCHECK --interval=30s --timeout=10s --retries=3 \
  CMD python -c "import os; exit(0 if os.path.exists('/tmp/crawler.pid') else 1)" || exit 1

CMD ["uv", "run", "python", "main.py"]
```

---

### Step 2｜apps/stock-api-service/Dockerfile

```dockerfile
# ── Builder Stage ──
FROM node:20-slim AS builder

WORKDIR /app

# 安裝 pnpm
RUN npm install -g pnpm@9

# 複製 workspace 設定
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml* ./
COPY configs/ ./configs/

# 複製服務相關 package.json（利用 layer cache）
COPY apps/stock-api-service/package.json ./apps/stock-api-service/
COPY packages/types/package.json ./packages/types/
COPY packages/zod-schemas/package.json ./packages/zod-schemas/

# 安裝依賴
RUN pnpm install --frozen-lockfile --filter @taiwan-stock/stock-api-service...

# 複製原始碼並建置
COPY apps/stock-api-service/ ./apps/stock-api-service/
COPY packages/ ./packages/
RUN pnpm --filter @taiwan-stock/stock-api-service build

# ── Production Stage ──
FROM node:20-slim AS production

WORKDIR /app

RUN npm install -g pnpm@9

# 只複製生產所需檔案
COPY --from=builder /app/apps/stock-api-service/dist ./dist
COPY --from=builder /app/apps/stock-api-service/package.json .
COPY --from=builder /app/apps/stock-api-service/node_modules ./node_modules

# 非 root user
RUN useradd -m -u 1000 -s /bin/bash nestjs
USER nestjs

EXPOSE 3002

HEALTHCHECK --interval=15s --timeout=5s --retries=3 \
  CMD curl -f http://localhost:3002/health || exit 1

CMD ["node", "dist/main.js"]
```

---

### Step 3｜apps/auth-service/Dockerfile

```dockerfile
# ── Builder Stage ──
FROM node:20-slim AS builder

WORKDIR /app

RUN npm install -g pnpm@9

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml* ./
COPY configs/ ./configs/
COPY apps/auth-service/package.json ./apps/auth-service/

RUN pnpm install --frozen-lockfile --filter @taiwan-stock/auth-service...

COPY apps/auth-service/ ./apps/auth-service/
COPY packages/ ./packages/
RUN pnpm --filter @taiwan-stock/auth-service build

# ── Production Stage ──
FROM node:20-slim AS production

WORKDIR /app

RUN npm install -g pnpm@9

COPY --from=builder /app/apps/auth-service/dist ./dist
COPY --from=builder /app/apps/auth-service/package.json .
COPY --from=builder /app/apps/auth-service/node_modules ./node_modules

RUN useradd -m -u 1000 -s /bin/bash nestjs
USER nestjs

EXPOSE 3001

HEALTHCHECK --interval=15s --timeout=5s --retries=3 \
  CMD curl -f http://localhost:3001/health || exit 1

CMD ["node", "dist/main.js"]
```

---

### Step 4｜apps/web/Dockerfile

```dockerfile
# ── Builder Stage ──
FROM node:20-slim AS builder

WORKDIR /app

RUN npm install -g pnpm@9

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml* ./
COPY configs/ ./configs/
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

# 複製建置產物
COPY --from=builder /app/apps/web/dist /usr/share/nginx/html

# nginx 設定（SPA 路由支援）
COPY .docker/nginx/web.conf /etc/nginx/conf.d/default.conf

# 非 root user（nginx 官方 image 已設定 nginx user）
EXPOSE 80

HEALTHCHECK --interval=15s --timeout=5s --retries=3 \
  CMD curl -f http://localhost:80/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
```

---

### Step 5｜apps/admin/Dockerfile

```dockerfile
# ── Builder Stage ──
FROM node:20-slim AS builder

WORKDIR /app

RUN npm install -g pnpm@9

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml* ./
COPY configs/ ./configs/
COPY apps/admin/package.json ./apps/admin/
COPY packages/ui/package.json ./packages/ui/

RUN pnpm install --frozen-lockfile --filter @taiwan-stock/admin...

COPY apps/admin/ ./apps/admin/
COPY packages/ ./packages/

RUN pnpm --filter @taiwan-stock/admin build

# ── Production Stage（nginx）──
FROM nginx:1.25-alpine AS production

COPY --from=builder /app/apps/admin/dist /usr/share/nginx/html
COPY .docker/nginx/admin.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

HEALTHCHECK --interval=15s --timeout=5s --retries=3 \
  CMD curl -f http://localhost:80/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
```

---

### Step 6｜nginx 靜態服務設定

```nginx
# .docker/nginx/web.conf
server {
  listen 80;
  root /usr/share/nginx/html;
  index index.html;

  # SPA 路由：所有路徑導向 index.html
  location / {
    try_files $uri $uri/ /index.html;
  }

  # 靜態資源快取（hashed filename）
  location ~* \.(js|css|png|jpg|svg|ico|woff2)$ {
    expires 1y;
    add_header Cache-Control "public, immutable";
  }

  # gzip
  gzip on;
  gzip_types text/plain text/css application/javascript application/json;
  gzip_min_length 1024;
}
```

---

## 驗收檢查

| 服務 | 指令 | 預期結果 |
|------|------|---------|
| crawler-service | `docker build -t crawler ./crawler-service` | Build 成功 |
| stock-api | `docker build -t stock-api .` | Build 成功，dist/ 存在 |
| auth-service | `docker build -t auth .` | Build 成功 |
| web | `docker build -t web ./apps/web` | Build 成功，nginx 可服務 |
| admin | `docker build -t admin ./apps/admin` | Build 成功 |
| healthcheck | `docker inspect <container> --format='{{.State.Health.Status}}'` | `healthy` |
| 非 root user | `docker exec <container> whoami` | 非 root |

---

## 注意事項
- multi-stage build 大幅減少最終 image 大小（builder 包含 devDeps，production 只含 dist）
- `pnpm install --filter A...` 安裝 A 及其所有依賴（workspace 套件），不安裝無關套件
- `VITE_*` 環境變數在 **build time** 注入，不在 runtime（Vite 的限制）
- curl 作為 HEALTHCHECK 工具，需確認 image 中已安裝（`node:20-slim` 和 `nginx:alpine` 都有）


---