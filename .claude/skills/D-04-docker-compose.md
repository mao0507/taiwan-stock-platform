---
name: D-04-docker-compose
description: 建立完整的 docker-compose.yml 整合所有服務，包含 timescaledb、postgres-members、redis、crawler-service、stock-api-service、auth-service、web、admin、nginx。設定 healthcheck、depends_on condition、volumes、環境變數。需在 D-03 完成後執行。
---

# D-04｜docker-compose 整合

## 角色
DevOps / 基礎設施工程師

## 輸入
- D-03 完成（所有 Dockerfile）
- D-01、D-02 完成（DB 初始化腳本）

## 輸出
- `docker-compose.yml`（正式環境）
- `docker-compose.override.yml`（開發環境）
- `docker-compose.prod.yml`（正式補充設定）

---

## 執行步驟

### Step 1｜docker-compose.yml

```yaml
# docker-compose.yml
version: '3.9'

networks:
  taiwan-stock:
    driver: bridge

volumes:
  timescaledb_data:
  members_db_data:
  redis_data:

services:

  # ── TimescaleDB（stocks DB）──
  timescaledb:
    image: timescale/timescaledb:latest-pg15
    container_name: ts_timescaledb
    environment:
      POSTGRES_DB: stocks_db
      POSTGRES_USER: stocks_user
      POSTGRES_PASSWORD: ${STOCKS_DB_PASSWORD:-stocks_pass}
      POSTGRES_INITDB_ARGS: "--encoding=UTF-8 --locale=en_US.UTF-8"
    volumes:
      - timescaledb_data:/var/lib/postgresql/data
      - ./db/stocks/init.sql:/docker-entrypoint-initdb.d/01-init.sql:ro
    ports:
      - "${TIMESCALEDB_PORT:-5432}:5432"
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U stocks_user -d stocks_db"]
      interval: 10s
      timeout: 5s
      retries: 5
      start_period: 30s
    restart: unless-stopped
    networks:
      - taiwan-stock

  # ── PostgreSQL（members DB）──
  postgres-members:
    image: postgres:15-alpine
    container_name: ts_postgres_members
    environment:
      POSTGRES_DB: members_db
      POSTGRES_USER: members_user
      POSTGRES_PASSWORD: ${MEMBERS_DB_PASSWORD:-members_pass}
    volumes:
      - members_db_data:/var/lib/postgresql/data
      - ./db/members/init.sql:/docker-entrypoint-initdb.d/01-init.sql:ro
    ports:
      - "${MEMBERS_DB_PORT:-5433}:5432"
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U members_user -d members_db"]
      interval: 10s
      timeout: 5s
      retries: 5
      start_period: 20s
    restart: unless-stopped
    networks:
      - taiwan-stock

  # ── Redis ──
  redis:
    image: redis:7-alpine
    container_name: ts_redis
    command: >
      redis-server
      --maxmemory 256mb
      --maxmemory-policy allkeys-lru
      --save 60 1000
    volumes:
      - redis_data:/data
    ports:
      - "${REDIS_PORT:-6379}:6379"
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 5s
      retries: 3
    restart: unless-stopped
    networks:
      - taiwan-stock

  # ── Crawler Service ──
  crawler-service:
    build:
      context: ./crawler-service
      dockerfile: Dockerfile
    container_name: ts_crawler
    environment:
      DATABASE_URL: postgresql+asyncpg://stocks_user:${STOCKS_DB_PASSWORD:-stocks_pass}@timescaledb:5432/stocks_db
      REDIS_URL: redis://redis:6379
      LOG_LEVEL: ${LOG_LEVEL:-INFO}
      RETRY_COUNT: ${CRAWLER_RETRY_COUNT:-3}
      REQUEST_DELAY_MIN: ${REQUEST_DELAY_MIN:-1.0}
      REQUEST_DELAY_MAX: ${REQUEST_DELAY_MAX:-3.0}
      ALERT_EMAIL: ${ALERT_EMAIL:-}
      SLACK_WEBHOOK_URL: ${SLACK_WEBHOOK_URL:-}
    depends_on:
      timescaledb:
        condition: service_healthy
      redis:
        condition: service_healthy
    restart: unless-stopped
    networks:
      - taiwan-stock

  # ── Stock API Service ──
  stock-api-service:
    build:
      context: .
      dockerfile: apps/stock-api-service/Dockerfile
    container_name: ts_stock_api
    environment:
      DATABASE_URL: postgresql://stocks_user:${STOCKS_DB_PASSWORD:-stocks_pass}@timescaledb:5432/stocks_db
      REDIS_URL: redis://redis:6379
      PORT: 3002
      NODE_ENV: ${NODE_ENV:-production}
      SWAGGER_ENABLED: ${SWAGGER_ENABLED:-false}
    ports:
      - "3002:3002"
    depends_on:
      timescaledb:
        condition: service_healthy
      redis:
        condition: service_healthy
    restart: unless-stopped
    networks:
      - taiwan-stock
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:3002/health"]
      interval: 15s
      timeout: 5s
      retries: 3
      start_period: 20s

  # ── Auth Service ──
  auth-service:
    build:
      context: .
      dockerfile: apps/auth-service/Dockerfile
    container_name: ts_auth
    environment:
      DATABASE_URL: postgresql://members_user:${MEMBERS_DB_PASSWORD:-members_pass}@postgres-members:5432/members_db
      JWT_SECRET: ${JWT_SECRET}
      JWT_ACCESS_EXPIRES_IN: ${JWT_ACCESS_EXPIRES_IN:-15m}
      JWT_REFRESH_EXPIRES_DAYS: ${JWT_REFRESH_EXPIRES_DAYS:-7}
      GOOGLE_CLIENT_ID: ${GOOGLE_CLIENT_ID:-}
      GOOGLE_CLIENT_SECRET: ${GOOGLE_CLIENT_SECRET:-}
      GOOGLE_CALLBACK_URL: ${GOOGLE_CALLBACK_URL}
      FRONTEND_URL: ${FRONTEND_URL}
      PORT: 3001
      NODE_ENV: ${NODE_ENV:-production}
      SWAGGER_ENABLED: ${SWAGGER_ENABLED:-false}
    ports:
      - "3001:3001"
    depends_on:
      postgres-members:
        condition: service_healthy
    restart: unless-stopped
    networks:
      - taiwan-stock
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:3001/health"]
      interval: 15s
      timeout: 5s
      retries: 3
      start_period: 20s

  # ── Frontend Web ──
  web:
    build:
      context: .
      dockerfile: apps/web/Dockerfile
      args:
        VITE_STOCK_API_URL: ${VITE_STOCK_API_URL:-/api/stock}
        VITE_AUTH_API_URL: ${VITE_AUTH_API_URL:-/api/auth}
    container_name: ts_web
    ports:
      - "3000:80"
    depends_on:
      - stock-api-service
      - auth-service
    restart: unless-stopped
    networks:
      - taiwan-stock

  # ── Admin ──
  admin:
    build:
      context: .
      dockerfile: apps/admin/Dockerfile
    container_name: ts_admin
    ports:
      - "3003:80"
    restart: unless-stopped
    networks:
      - taiwan-stock

  # ── Nginx（Reverse Proxy）──
  nginx:
    image: nginx:1.25-alpine
    container_name: ts_nginx
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./.docker/nginx/nginx.conf:/etc/nginx/nginx.conf:ro
      - ./.docker/nginx/conf.d:/etc/nginx/conf.d:ro
      - ./.docker/ssl:/etc/nginx/ssl:ro      # SSL 憑證（正式環境）
    depends_on:
      - web
      - admin
      - stock-api-service
      - auth-service
    restart: unless-stopped
    networks:
      - taiwan-stock
    healthcheck:
      test: ["CMD", "nginx", "-t"]
      interval: 30s
      timeout: 10s
      retries: 3
```

---

### Step 2｜docker-compose.override.yml（開發環境）

```yaml
# docker-compose.override.yml
# 此檔案只在 docker-compose up 時自動套用（開發環境用）

services:
  # 開發環境開啟 Swagger
  stock-api-service:
    environment:
      NODE_ENV: development
      SWAGGER_ENABLED: "true"
    # 掛載原始碼 volume（hot reload）
    volumes:
      - ./apps/stock-api-service/src:/app/src:ro

  auth-service:
    environment:
      NODE_ENV: development
      SWAGGER_ENABLED: "true"
    volumes:
      - ./apps/auth-service/src:/app/src:ro

  # 開發環境直接用 node 跑（不用 dist）
  crawler-service:
    environment:
      LOG_LEVEL: DEBUG

  # 開發環境不需要 nginx（各服務直接用 port 訪問）
  nginx:
    profiles:
      - production  # 只在 production profile 啟動
```

---

### Step 3｜.env.example（完整版）

```bash
# ── Database ──
STOCKS_DB_PASSWORD=stocks_pass_change_in_prod
MEMBERS_DB_PASSWORD=members_pass_change_in_prod
TIMESCALEDB_PORT=5432
MEMBERS_DB_PORT=5433

# ── Redis ──
REDIS_PORT=6379

# ── JWT（必填，至少 32 字元）──
JWT_SECRET=your-super-secret-jwt-key-min-32-chars-change-this
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_DAYS=7

# ── Google OAuth ──
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_CALLBACK_URL=http://localhost:3001/api/auth/google/callback

# ── App URLs ──
FRONTEND_URL=http://localhost:3000
VITE_STOCK_API_URL=http://localhost:3002
VITE_AUTH_API_URL=http://localhost:3001

# ── 爬蟲設定 ──
CRAWLER_RETRY_COUNT=3
REQUEST_DELAY_MIN=1.0
REQUEST_DELAY_MAX=3.0

# ── 告警（可選）──
ALERT_EMAIL=
SLACK_WEBHOOK_URL=

# ── 應用設定 ──
NODE_ENV=production
LOG_LEVEL=INFO
SWAGGER_ENABLED=false
```

---

## 驗收檢查

| 項目 | 指令 | 預期結果 |
|------|------|---------|
| 所有服務啟動 | `docker compose up -d` | 9 個 container 全部啟動 |
| 健康檢查 | `docker compose ps` | 所有服務 `healthy` |
| DB 連線 | Stock API 健康 | `/health` 回 200 |
| 服務依賴 | 先停 timescaledb | stock-api 自動停止 |
| 開發覆蓋 | `docker compose up` | Swagger 啟用 |
| 正式模式 | `docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d` | nginx 在前，Swagger 關閉 |

---

## 注意事項
- `JWT_SECRET` 是必填且高度敏感，不可使用預設值（`docker compose config` 會顯示警告）
- `depends_on condition: service_healthy` 確保 DB 完全就緒後才啟動後端服務
- 開發環境用 `docker-compose.override.yml` 自動覆蓋（不需手動指定 `-f`）
- `./db/stocks/init.sql:/docker-entrypoint-initdb.d/` 只在**首次**啟動時執行（volume 已存在則跳過）


---