# 台股盤後資料收集站 — DevOps Agent Skill 文件

> 涵蓋 D-01 ~ D-08，共 8 個 Agent Skill

---


---

---
name: D-01-stocks-db-init
description: 建立 stocks DB（TimescaleDB）的完整初始化腳本，包含 extension 啟用、所有 enum 型別、資料表建立、hypertable 設定、retention policy、索引建立、init.sql 冪等執行。需在 Phase 0 完成後最早執行。
---

# D-01｜stocks DB 初始化腳本

## 角色
DevOps / 基礎設施工程師

## 輸入
- Phase 0 完成（docker-compose.yml 已設定 timescaledb）
- stocks DB Schema 設計確認

## 輸出
- `db/stocks/init.sql` — 完整冪等初始化腳本
- `db/stocks/seed_stocks.sql` — 初始股票清單（可選）

---

## 目錄結構

```
db/
├── stocks/
│   ├── init.sql          # 主要初始化腳本
│   └── seed_stocks.sql   # 初始股票資料（可選）
└── members/
    └── init.sql          # 由 D-02 建立
```

---

## 執行步驟

### Step 1｜db/stocks/init.sql

```sql
-- ============================================================
-- 台股盤後資料站 — stocks DB 初始化腳本
-- TimescaleDB 版本
-- 冪等：可重複執行不報錯
-- ============================================================

-- ── 啟用 TimescaleDB Extension ──
CREATE EXTENSION IF NOT EXISTS timescaledb;
CREATE EXTENSION IF NOT EXISTS "pgcrypto";  -- 供 gen_random_uuid() 使用

-- ── Enum 型別 ──
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'market_enum') THEN
    CREATE TYPE market_enum AS ENUM ('TWSE', 'TPEX');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'news_source_enum') THEN
    CREATE TYPE news_source_enum AS ENUM ('mops', 'cnyes', 'yahoo', 'moneydj', 'twse');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'news_category_enum') THEN
    CREATE TYPE news_category_enum AS ENUM (
      'major_announcement', 'market_news', 'analyst', 'official'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'crawler_status_enum') THEN
    CREATE TYPE crawler_status_enum AS ENUM ('success', 'failed', 'partial');
  END IF;
END $$;

-- ── stocks 表（股票基本資料）──
CREATE TABLE IF NOT EXISTS stocks (
  id           VARCHAR(10)   PRIMARY KEY,
  name         VARCHAR(50)   NOT NULL,
  market       market_enum   NOT NULL,
  sector       VARCHAR(50),
  listing_date DATE,
  is_active    BOOLEAN       NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_stocks_market    ON stocks (market);
CREATE INDEX IF NOT EXISTS idx_stocks_sector    ON stocks (sector);
CREATE INDEX IF NOT EXISTS idx_stocks_is_active ON stocks (is_active) WHERE is_active = TRUE;

-- ── daily_quotes 表（每日行情）──
CREATE TABLE IF NOT EXISTS daily_quotes (
  date              DATE          NOT NULL,
  stock_id          VARCHAR(10)   NOT NULL,
  open              NUMERIC(12,2) NOT NULL,
  high              NUMERIC(12,2) NOT NULL,
  low               NUMERIC(12,2) NOT NULL,
  close             NUMERIC(12,2) NOT NULL,
  volume            BIGINT        NOT NULL,
  value             BIGINT        NOT NULL,
  change            NUMERIC(8,2),
  change_pct        NUMERIC(8,2),
  transaction_count INTEGER,
  PRIMARY KEY (date, stock_id)
);

-- TimescaleDB hypertable
SELECT create_hypertable(
  'daily_quotes', 'date',
  chunk_time_interval => INTERVAL '7 days',
  if_not_exists => TRUE
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_daily_quotes_stock_date
  ON daily_quotes (stock_id, date DESC);

-- ── market_index 表（大盤指數）──
CREATE TABLE IF NOT EXISTS market_index (
  date             DATE          PRIMARY KEY,
  taiex_close      NUMERIC(12,2) NOT NULL,
  taiex_change     NUMERIC(10,2) NOT NULL,
  taiex_change_pct NUMERIC(8,2)  NOT NULL,
  total_volume     BIGINT        NOT NULL,
  total_value      BIGINT        NOT NULL,
  up_count         INTEGER       NOT NULL,
  down_count       INTEGER       NOT NULL,
  flat_count       INTEGER       NOT NULL,
  limit_up_count   INTEGER       NOT NULL,
  limit_down_count INTEGER       NOT NULL
);

SELECT create_hypertable(
  'market_index', 'date',
  chunk_time_interval => INTERVAL '30 days',
  if_not_exists => TRUE
);

-- ── institutional_trading 表（三大法人）──
CREATE TABLE IF NOT EXISTS institutional_trading (
  date         DATE        NOT NULL,
  stock_id     VARCHAR(10) NOT NULL,
  foreign_buy  BIGINT      NOT NULL,
  foreign_sell BIGINT      NOT NULL,
  foreign_net  BIGINT      NOT NULL,
  trust_buy    BIGINT      NOT NULL,
  trust_sell   BIGINT      NOT NULL,
  trust_net    BIGINT      NOT NULL,
  dealer_buy   BIGINT      NOT NULL,
  dealer_sell  BIGINT      NOT NULL,
  dealer_net   BIGINT      NOT NULL,
  total_net    BIGINT      NOT NULL,
  PRIMARY KEY (date, stock_id)
);

SELECT create_hypertable(
  'institutional_trading', 'date',
  chunk_time_interval => INTERVAL '7 days',
  if_not_exists => TRUE
);

CREATE INDEX IF NOT EXISTS idx_inst_stock_date
  ON institutional_trading (stock_id, date DESC);

-- ── margin_trading 表（融資融券）──
CREATE TABLE IF NOT EXISTS margin_trading (
  date           DATE        NOT NULL,
  stock_id       VARCHAR(10) NOT NULL,
  margin_balance BIGINT      NOT NULL,
  margin_change  BIGINT      NOT NULL,
  margin_limit   BIGINT      NOT NULL,
  short_balance  BIGINT      NOT NULL,
  short_change   BIGINT      NOT NULL,
  short_limit    BIGINT      NOT NULL,
  offset         BIGINT,
  PRIMARY KEY (date, stock_id)
);

SELECT create_hypertable(
  'margin_trading', 'date',
  chunk_time_interval => INTERVAL '7 days',
  if_not_exists => TRUE
);

CREATE INDEX IF NOT EXISTS idx_margin_stock_date
  ON margin_trading (stock_id, date DESC);

-- ── sector_performance 表（類股）──
CREATE TABLE IF NOT EXISTS sector_performance (
  date        DATE          NOT NULL,
  sector_name VARCHAR(50)   NOT NULL,
  index_value NUMERIC(12,2) NOT NULL,
  change      NUMERIC(10,2) NOT NULL,
  change_pct  NUMERIC(8,2)  NOT NULL,
  volume      BIGINT,
  value       BIGINT,
  PRIMARY KEY (date, sector_name)
);

SELECT create_hypertable(
  'sector_performance', 'date',
  chunk_time_interval => INTERVAL '30 days',
  if_not_exists => TRUE
);

CREATE INDEX IF NOT EXISTS idx_sector_date
  ON sector_performance (date DESC);

-- ── news 表（新聞）──
CREATE TABLE IF NOT EXISTS news (
  id                UUID              PRIMARY KEY DEFAULT gen_random_uuid(),
  title             VARCHAR(500)      NOT NULL,
  summary           TEXT,
  source            news_source_enum  NOT NULL,
  url               VARCHAR(1000)     NOT NULL,
  published_at      TIMESTAMPTZ       NOT NULL,
  crawled_at        TIMESTAMPTZ       NOT NULL DEFAULT NOW(),
  category          news_category_enum NOT NULL,
  is_mops_permanent BOOLEAN           NOT NULL DEFAULT FALSE,
  CONSTRAINT uq_news_url UNIQUE (url)
);

SELECT create_hypertable(
  'news', 'published_at',
  chunk_time_interval => INTERVAL '30 days',
  if_not_exists => TRUE
);

CREATE INDEX IF NOT EXISTS idx_news_source      ON news (source);
CREATE INDEX IF NOT EXISTS idx_news_category    ON news (category);
CREATE INDEX IF NOT EXISTS idx_news_published   ON news (published_at DESC);

-- 保留政策：一般新聞 180 天（MOPS 永久保留由應用層控制）
SELECT add_retention_policy(
  'news',
  INTERVAL '180 days',
  if_not_exists => TRUE
);

-- ── news_stock_relations 表（新聞與股票關聯）──
CREATE TABLE IF NOT EXISTS news_stock_relations (
  news_id  UUID        NOT NULL REFERENCES news(id) ON DELETE CASCADE,
  stock_id VARCHAR(10) NOT NULL,
  PRIMARY KEY (news_id, stock_id)
);

CREATE INDEX IF NOT EXISTS idx_news_stock_stock_id
  ON news_stock_relations (stock_id);

-- ── crawler_logs 表（爬蟲執行紀錄）──
CREATE TABLE IF NOT EXISTS crawler_logs (
  id             SERIAL          PRIMARY KEY,
  crawler_name   VARCHAR(100)    NOT NULL,
  run_at         TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
  status         crawler_status_enum NOT NULL,
  records_count  INTEGER,
  error_message  TEXT,
  duration_ms    INTEGER
);

CREATE INDEX IF NOT EXISTS idx_crawler_logs_name   ON crawler_logs (crawler_name);
CREATE INDEX IF NOT EXISTS idx_crawler_logs_run_at ON crawler_logs (run_at DESC);
CREATE INDEX IF NOT EXISTS idx_crawler_logs_status ON crawler_logs (status);

-- ── updated_at 自動更新觸發器（stocks 表）──
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS stocks_updated_at ON stocks;
CREATE TRIGGER stocks_updated_at
  BEFORE UPDATE ON stocks
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- 完成
-- ============================================================
DO $$
BEGIN
  RAISE NOTICE 'stocks DB initialized successfully';
END $$;
```

---

### Step 2｜db/stocks/seed_stocks.sql（初始股票清單範例）

```sql
-- 初始常見股票清單（部分示範）
-- 完整清單建議從 TWSE/TPEX API 取得後批次匯入
INSERT INTO stocks (id, name, market, sector, is_active)
VALUES
  ('2330', '台積電',   'TWSE', '半導體', TRUE),
  ('2317', '鴻海',     'TWSE', '電子零組件', TRUE),
  ('2454', '聯發科',   'TWSE', '半導體', TRUE),
  ('2881', '富邦金',   'TWSE', '金融', TRUE),
  ('2882', '國泰金',   'TWSE', '金融', TRUE),
  ('2412', '中華電',   'TWSE', '通信', TRUE),
  ('2308', '台達電',   'TWSE', '電子零組件', TRUE),
  ('2303', '聯電',     'TWSE', '半導體', TRUE),
  ('1301', '台塑',     'TWSE', '塑膠', TRUE),
  ('2891', '中信金',   'TWSE', '金融', TRUE)
ON CONFLICT (id) DO UPDATE SET
  name      = EXCLUDED.name,
  market    = EXCLUDED.market,
  sector    = EXCLUDED.sector,
  is_active = EXCLUDED.is_active,
  updated_at = NOW();
```

---

### Step 3｜執行腳本

```bash
# 方式一：直接執行（需 psql 可用）
psql $DATABASE_URL -f db/stocks/init.sql

# 方式二：透過 Docker
docker exec -i timescaledb psql -U stocks_user -d stocks_db < db/stocks/init.sql

# 方式三：透過 Makefile
make migrate  # 見 D-08
```

---

## 驗收檢查

| 項目 | 指令 | 預期結果 |
|------|------|---------|
| 腳本冪等 | 執行兩次 init.sql | 第二次無錯誤 |
| hypertable 確認 | `SELECT * FROM timescaledb_information.hypertables;` | 顯示 6 個 hypertable |
| 索引確認 | `\d daily_quotes` | 顯示 2 個索引 |
| retention policy | `SELECT * FROM timescaledb_information.jobs;` | news 有 retention job |
| 觸發器 | UPDATE stocks SET name=name WHERE id='2330' | updated_at 自動更新 |

---

## 注意事項
- `IF NOT EXISTS` 確保腳本冪等，可在 CI/CD 中安全重複執行
- `chunk_time_interval => INTERVAL '7 days'` 適合台股盤後資料（每日新增）
- news 的 retention policy 只刪除 `published_at > 180 天` 的資料，`is_mops_permanent = TRUE` 的需應用層保護
- `gen_random_uuid()` 需要 `pgcrypto` extension


---

---
name: D-02-members-db-init
description: 建立 members DB（PostgreSQL）的完整初始化腳本，包含 users/watchlists/user_alerts/refresh_tokens 表建立、唯一索引（含 partial index）、TypeORM migration 設定。需在 Phase 0 完成後執行，與 D-01 可並行。
---

# D-02｜members DB 初始化腳本

## 角色
DevOps / 基礎設施工程師

## 輸入
- Phase 0 完成（docker-compose.yml 已設定 postgres-members）
- members DB Schema 設計確認

## 輸出
- `db/members/init.sql` — 完整冪等初始化腳本
- Auth Service TypeORM migration 設定

---

## 執行步驟

### Step 1｜db/members/init.sql

```sql
-- ============================================================
-- 台股盤後資料站 — members DB 初始化腳本
-- PostgreSQL 15+
-- 冪等：可重複執行不報錯
-- ============================================================

-- ── Extension ──
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ── Enum 型別 ──
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'auth_provider_enum') THEN
    CREATE TYPE auth_provider_enum AS ENUM ('local', 'google', 'both');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'alert_type_enum') THEN
    CREATE TYPE alert_type_enum AS ENUM (
      'price_above', 'price_below', 'volume_above'
    );
  END IF;
END $$;

-- ── users 表 ──
CREATE TABLE IF NOT EXISTS users (
  id            UUID              PRIMARY KEY DEFAULT gen_random_uuid(),
  email         VARCHAR(255)      NOT NULL,
  password_hash VARCHAR(255),                    -- Google 登入為 NULL
  nickname      VARCHAR(50)       NOT NULL,
  google_id     VARCHAR(100),                    -- Google OAuth ID
  avatar_url    VARCHAR(500),
  auth_provider auth_provider_enum NOT NULL DEFAULT 'local',
  is_active     BOOLEAN           NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ       NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ       NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_users_email UNIQUE (email)
);

-- Google ID 唯一索引（只在非 NULL 時生效）
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_id
  ON users (google_id)
  WHERE google_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_users_is_active
  ON users (is_active)
  WHERE is_active = TRUE;

-- ── watchlists 表 ──
CREATE TABLE IF NOT EXISTS watchlists (
  id       UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id  UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  stock_id VARCHAR(10) NOT NULL,
  note     TEXT,
  added_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_watchlist_user_stock UNIQUE (user_id, stock_id)
);

CREATE INDEX IF NOT EXISTS idx_watchlists_user_id ON watchlists (user_id);

-- ── user_alerts 表 ──
CREATE TABLE IF NOT EXISTS user_alerts (
  id           UUID             PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID             NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  stock_id     VARCHAR(10)      NOT NULL,
  alert_type   alert_type_enum  NOT NULL,
  threshold    NUMERIC(12,2)    NOT NULL,
  is_triggered BOOLEAN          NOT NULL DEFAULT FALSE,
  is_active    BOOLEAN          NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ      NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_alerts_user_stock
  ON user_alerts (user_id, stock_id);

CREATE INDEX IF NOT EXISTS idx_user_alerts_active
  ON user_alerts (is_active)
  WHERE is_active = TRUE;

-- ── refresh_tokens 表 ──
CREATE TABLE IF NOT EXISTS refresh_tokens (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash VARCHAR(255) NOT NULL,              -- SHA-256 hash of raw token
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,                        -- NULL = 未撤銷
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_refresh_token_hash UNIQUE (token_hash)
);

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id   ON refresh_tokens (user_id);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_expires_at ON refresh_tokens (expires_at);

-- ── updated_at 自動更新觸發器 ──
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS users_updated_at ON users;
CREATE TRIGGER users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- 完成
-- ============================================================
DO $$
BEGIN
  RAISE NOTICE 'members DB initialized successfully';
END $$;
```

---

### Step 2｜TypeORM Migration 設定（Auth Service）

```typescript
// apps/auth-service/src/common/database/database.module.ts
// 補充 migration 設定
import { TypeOrmModule } from '@nestjs/typeorm'
import { ConfigModule, ConfigService } from '@nestjs/config'

TypeOrmModule.forRootAsync({
  imports: [ConfigModule],
  inject: [ConfigService],
  useFactory: (config: ConfigService) => ({
    type: 'postgres',
    url: config.get<string>('DATABASE_URL'),
    entities: [__dirname + '/entities/*.entity{.ts,.js}'],
    migrations: [__dirname + '/migrations/*{.ts,.js}'],
    synchronize: false,
    migrationsRun: false,    // 不自動執行 migration（手動控制）
    logging: ['error', 'warn'],
  }),
})
```

建立 `data-source.ts`（TypeORM CLI 用）：
```typescript
// apps/auth-service/data-source.ts
import { DataSource } from 'typeorm'
import * as dotenv from 'dotenv'

dotenv.config()

export const AppDataSource = new DataSource({
  type: 'postgres',
  url: process.env['DATABASE_URL'],
  entities: ['src/common/database/entities/*.entity.ts'],
  migrations: ['src/common/database/migrations/*.ts'],
  synchronize: false,
})
```

`package.json` 加入 migration scripts：
```json
{
  "scripts": {
    "migration:generate": "typeorm-ts-node-commonjs migration:generate -d data-source.ts",
    "migration:run": "typeorm-ts-node-commonjs migration:run -d data-source.ts",
    "migration:revert": "typeorm-ts-node-commonjs migration:revert -d data-source.ts"
  }
}
```

---

### Step 3｜初始 Migration（src/common/database/migrations/）

```typescript
// src/common/database/migrations/1700000000000-InitialSchema.ts
import type { MigrationInterface, QueryRunner } from 'typeorm'

export class InitialSchema1700000000000 implements MigrationInterface {
  name = 'InitialSchema1700000000000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 執行 init.sql 的內容（避免重複，直接執行 SQL 檔案）
    const fs = await import('fs')
    const path = await import('path')
    const sql = fs.readFileSync(
      path.join(__dirname, '../../../../../../db/members/init.sql'),
      'utf8',
    )
    await queryRunner.query(sql)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE IF EXISTS refresh_tokens;
      DROP TABLE IF EXISTS user_alerts;
      DROP TABLE IF EXISTS watchlists;
      DROP TABLE IF EXISTS users;
      DROP TYPE IF EXISTS alert_type_enum;
      DROP TYPE IF EXISTS auth_provider_enum;
    `)
  }
}
```

---

## 驗收檢查

| 項目 | 指令 | 預期結果 |
|------|------|---------|
| 腳本冪等 | 執行兩次 init.sql | 第二次無錯誤 |
| 表建立確認 | `\dt` | 顯示 4 個表 |
| Partial index | `\d users` | google_id 有 partial unique index |
| CASCADE 刪除 | 刪除 user → 查 watchlists | watchlists 自動刪除 |
| 觸發器 | UPDATE users SET nickname='test' | updated_at 更新 |
| Migration run | `pnpm migration:run` | 成功執行無錯誤 |
| Migration revert | `pnpm migration:revert` | 所有表被刪除 |

---

## 注意事項
- `password_hash` 允許 NULL，Google 登入使用者無密碼
- `google_id` 的 partial unique index（`WHERE google_id IS NOT NULL`）允許多個 NULL 值，但非 NULL 值必須唯一
- `refresh_tokens` 存 SHA-256 hash，即使 DB 洩漏也無法直接使用 token
- TypeORM `migrationsRun: false` 確保不自動執行 migration，由 `make migrate` 指令控制


---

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

---
name: D-05-nginx-reverse-proxy
description: 設定 Nginx 反向代理，將 /api/stock/ 導向 stock-api-service:3002、/api/auth/ 導向 auth-service:3001、/ 導向前端、/admin/ 導向 admin。包含 gzip 壓縮、靜態資源快取、rate limiting、SPA 路由支援。需在 D-04 完成後執行。
---

# D-05｜Nginx 反向代理設定

## 角色
DevOps / 基礎設施工程師

## 輸入
- D-04 完成（docker-compose.yml，nginx service 已設定）

## 輸出
- `.docker/nginx/nginx.conf`
- `.docker/nginx/conf.d/default.conf`

---

## 執行步驟

### Step 1｜.docker/nginx/nginx.conf

```nginx
# .docker/nginx/nginx.conf

user  nginx;
worker_processes  auto;
error_log  /var/log/nginx/error.log warn;
pid        /var/run/nginx.pid;

events {
  worker_connections  1024;
  use epoll;
  multi_accept on;
}

http {
  include       /etc/nginx/mime.types;
  default_type  application/octet-stream;

  # ── 日誌格式 ──
  log_format main '$remote_addr - $remote_user [$time_local] '
                   '"$request" $status $body_bytes_sent '
                   '"$http_referer" "$http_user_agent" '
                   '$request_time';

  access_log /var/log/nginx/access.log main;

  # ── 效能 ──
  sendfile        on;
  tcp_nopush      on;
  tcp_nodelay     on;
  keepalive_timeout 65;
  server_tokens   off;   # 不洩露 nginx 版本

  # ── Gzip 壓縮 ──
  gzip              on;
  gzip_vary         on;
  gzip_proxied      any;
  gzip_comp_level   6;
  gzip_min_length   1024;
  gzip_types
    text/plain
    text/css
    text/xml
    application/json
    application/javascript
    application/xml+rss
    application/atom+xml
    image/svg+xml;

  # ── Rate Limiting（防止 API 濫用）──
  limit_req_zone $binary_remote_addr zone=api:10m rate=60r/m;
  limit_req_zone $binary_remote_addr zone=auth:10m rate=20r/m;

  # ── 上游服務 ──
  upstream stock_api {
    server stock-api-service:3002;
    keepalive 32;
  }

  upstream auth_api {
    server auth-service:3001;
    keepalive 16;
  }

  upstream web_app {
    server web:80;
  }

  upstream admin_app {
    server admin:80;
  }

  include /etc/nginx/conf.d/*.conf;
}
```

---

### Step 2｜.docker/nginx/conf.d/default.conf

```nginx
# .docker/nginx/conf.d/default.conf

# ── HTTP → HTTPS 重導向（正式環境）──
# server {
#   listen 80;
#   server_name yourdomain.com;
#   return 301 https://$host$request_uri;
# }

# ── 主要伺服器 ──
server {
  listen 80;
  # listen 443 ssl http2;  # 正式環境啟用
  server_name localhost;

  # SSL 憑證（正式環境啟用）
  # ssl_certificate     /etc/nginx/ssl/fullchain.pem;
  # ssl_certificate_key /etc/nginx/ssl/privkey.pem;
  # ssl_protocols TLSv1.2 TLSv1.3;
  # ssl_ciphers ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256;

  # ── 安全 Headers ──
  add_header X-Frame-Options "SAMEORIGIN";
  add_header X-Content-Type-Options "nosniff";
  add_header Referrer-Policy "strict-origin-when-cross-origin";

  # ── Stock API ──
  location /api/stock/ {
    limit_req zone=api burst=30 nodelay;

    proxy_pass         http://stock_api/api/;
    proxy_http_version 1.1;
    proxy_set_header   Connection "";
    proxy_set_header   Host $host;
    proxy_set_header   X-Real-IP $remote_addr;
    proxy_set_header   X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header   X-Forwarded-Proto $scheme;

    # 超時設定
    proxy_connect_timeout 10s;
    proxy_send_timeout    30s;
    proxy_read_timeout    30s;

    # Swagger（只在開發環境對外）
    # location /api/stock/docs {
    #   deny all;  # 正式環境關閉
    # }
  }

  # ── Auth API ──
  location /api/auth/ {
    limit_req zone=auth burst=10 nodelay;

    proxy_pass         http://auth_api/api/;
    proxy_http_version 1.1;
    proxy_set_header   Connection "";
    proxy_set_header   Host $host;
    proxy_set_header   X-Real-IP $remote_addr;
    proxy_set_header   X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header   X-Forwarded-Proto $scheme;

    proxy_connect_timeout 10s;
    proxy_send_timeout    30s;
    proxy_read_timeout    30s;
  }

  # ── Google OAuth Callback（需保留完整路徑）──
  location /api/auth/google/ {
    proxy_pass         http://auth_api/api/auth/google/;
    proxy_set_header   Host $host;
    proxy_set_header   X-Real-IP $remote_addr;
    proxy_set_header   X-Forwarded-Proto $scheme;
  }

  # ── Admin 後台 ──
  location /admin/ {
    # IP 白名單（正式環境建議限制）
    # allow 1.2.3.4;
    # deny all;

    proxy_pass         http://admin_app/;
    proxy_set_header   Host $host;
    proxy_set_header   X-Real-IP $remote_addr;

    # SPA 路由
    proxy_intercept_errors on;
    error_page 404 = /admin/index.html;
  }

  # ── 前端靜態資源（hashed filename 長期快取）──
  location ~* \.(js|css|woff2|woff|ttf|png|jpg|svg|ico)$ {
    proxy_pass         http://web_app;
    proxy_set_header   Host $host;

    proxy_cache_bypass $http_pragma;
    add_header Cache-Control "public, max-age=31536000, immutable";
  }

  # ── 前端 SPA（其他所有路徑）──
  location / {
    proxy_pass         http://web_app;
    proxy_http_version 1.1;
    proxy_set_header   Host $host;
    proxy_set_header   X-Real-IP $remote_addr;
    proxy_set_header   Upgrade $http_upgrade;
    proxy_set_header   Connection "upgrade";

    proxy_connect_timeout 10s;
    proxy_read_timeout    30s;
  }

  # ── 健康檢查端點（不計入 log）──
  location /nginx-health {
    access_log off;
    return 200 'ok';
    add_header Content-Type text/plain;
  }
}
```

---

### Step 3｜路由對照表

| 請求路徑 | 代理目標 | 說明 |
|---------|---------|------|
| `/api/stock/*` | `stock-api:3002/api/*` | 行情 API（rate limit: 60/min）|
| `/api/auth/*` | `auth-service:3001/api/*` | 認證 API（rate limit: 20/min）|
| `/api/auth/google/*` | `auth-service:3001/api/auth/google/*` | Google OAuth（不截斷路徑）|
| `/admin/*` | `admin:80/*` | 後台管理 |
| `/*.js`, `/*.css` | `web:80` | 靜態資源（長期快取）|
| `/*` | `web:80` | 前端 SPA |

---

### Step 4｜測試 nginx 設定

```bash
# 驗證設定語法
docker exec ts_nginx nginx -t

# 重載設定（不重啟）
docker exec ts_nginx nginx -s reload

# 查看 access log
docker logs ts_nginx --follow

# 測試各路徑
curl http://localhost/                          # 前端
curl http://localhost/api/stock/market/overview # Stock API
curl http://localhost/api/auth/health           # Auth Service
curl http://localhost/admin/                    # Admin
curl http://localhost/nginx-health              # Nginx 健康
```

---

## 驗收檢查

| 項目 | 測試方式 | 預期結果 |
|------|---------|---------|
| 語法檢查 | `nginx -t` | `syntax is ok` |
| 前端可訪問 | `curl localhost/` | 回傳 HTML |
| Stock API | `curl localhost/api/stock/health` | `{"status":"ok"}` |
| Auth API | `curl localhost/api/auth/health` | `{"status":"ok"}` |
| Admin | `curl localhost/admin/` | 回傳 HTML |
| Rate limit | 快速呼叫 API 超過 60 次 | 503 Too Many Requests |
| 靜態快取 | 查看回應 header | `Cache-Control: max-age=31536000` |
| gzip | `curl -H "Accept-Encoding: gzip" localhost/api/stock/market/overview` | 回應含 `Content-Encoding: gzip` |

---

## 注意事項
- Auth rate limit 設為 20/min（比 API 更嚴），防止暴力破解
- Google OAuth callback 需獨立 location block，確保路徑不被截斷
- `server_tokens off` 隱藏 nginx 版本號，減少資訊洩露
- 正式環境需開啟 SSL 並將 HTTP 重導向 HTTPS


---

---
name: D-06-environment-variables
description: 建立完整的環境變數管理方案，包含根目錄 .env.example 文件化所有變數、NestJS Joi 啟動驗證、env 完整性檢查腳本。確保缺少必要環境變數時服務拒絕啟動並提供明確提示。需在 D-04 完成後執行。
---

# D-06｜環境變數管理

## 角色
DevOps / 基礎設施工程師

## 輸入
- D-04 完成（docker-compose.yml，已列出所有環境變數）

## 輸出
- `.env.example`（完整說明版）
- NestJS Joi 啟動驗證（Stock API + Auth Service）
- `scripts/check-env.sh`（啟動前檢查腳本）

---

## 執行步驟

### Step 1｜.env.example（完整版含說明）

```bash
# ============================================================
# 台股盤後資料站 — 環境變數設定
# 複製此檔案為 .env 並填入實際值
# ============================================================

# ──────────────────────────────────────
# 資料庫設定
# ──────────────────────────────────────

# stocks DB（TimescaleDB）密碼
# 正式環境請使用強密碼（至少 16 字元，含特殊字元）
STOCKS_DB_PASSWORD=stocks_pass_change_in_prod

# members DB（PostgreSQL）密碼
MEMBERS_DB_PASSWORD=members_pass_change_in_prod

# 資料庫對外 port（本地開發用，正式環境可不開放）
TIMESCALEDB_PORT=5432
MEMBERS_DB_PORT=5433

# ──────────────────────────────────────
# Redis 設定
# ──────────────────────────────────────
REDIS_PORT=6379

# ──────────────────────────────────────
# JWT 設定（必填）
# ──────────────────────────────────────

# JWT 簽名密鑰 - 至少 32 字元，使用強隨機字串
# 產生方式：node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
JWT_SECRET=CHANGE_THIS_TO_A_RANDOM_32_CHAR_STRING

# Access Token 過期時間
JWT_ACCESS_EXPIRES_IN=15m

# Refresh Token 過期天數
JWT_REFRESH_EXPIRES_DAYS=7

# ──────────────────────────────────────
# Google OAuth 設定
# ──────────────────────────────────────

# 在 Google Cloud Console 申請
# https://console.cloud.google.com/apis/credentials
GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-your-google-client-secret

# Google OAuth Callback URL（必須與 Google Console 設定一致）
# 開發環境
GOOGLE_CALLBACK_URL=http://localhost:3001/api/auth/google/callback
# 正式環境
# GOOGLE_CALLBACK_URL=https://yourdomain.com/api/auth/google/callback

# ──────────────────────────────────────
# 前端 URL 設定
# ──────────────────────────────────────

# Auth Service 登入後 Redirect 目標
FRONTEND_URL=http://localhost:3000

# 前端 Vite 環境變數（Build time 注入）
VITE_STOCK_API_URL=http://localhost:3002
VITE_AUTH_API_URL=http://localhost:3001

# ──────────────────────────────────────
# 爬蟲設定
# ──────────────────────────────────────

# 爬蟲失敗重試次數
CRAWLER_RETRY_COUNT=3

# 請求間隨機延遲範圍（秒）
REQUEST_DELAY_MIN=1.0
REQUEST_DELAY_MAX=3.0

# 連續失敗 N 次後觸發告警
ALERT_FAIL_THRESHOLD=3

# ──────────────────────────────────────
# 告警設定（可選）
# ──────────────────────────────────────

# 失敗告警 Email（留空則不發送）
ALERT_EMAIL=

# Slack Webhook URL（留空則不發送）
# 在 Slack App 設定中取得
SLACK_WEBHOOK_URL=

# ──────────────────────────────────────
# 應用設定
# ──────────────────────────────────────

# 環境：development | production
NODE_ENV=production

# 日誌等級：DEBUG | INFO | WARNING | ERROR
LOG_LEVEL=INFO

# 是否啟用 Swagger UI（正式環境建議關閉）
SWAGGER_ENABLED=false
```

---

### Step 2｜NestJS Joi 環境變數驗證（Stock API）

```typescript
// apps/stock-api-service/src/config/env.validation.ts
import * as Joi from 'joi'

export const envValidationSchema = Joi.object({
  // 必填
  DATABASE_URL: Joi.string().required().description('stocks DB 連線字串'),
  REDIS_URL: Joi.string().required().description('Redis 連線字串'),
  PORT: Joi.number().default(3002),
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('production'),

  // 選填（有預設值）
  SWAGGER_ENABLED: Joi.string().valid('true', 'false').default('false'),
}).options({ allowUnknown: true })  // 允許其他環境變數存在
```

```typescript
// apps/stock-api-service/src/app.module.ts（更新）
import { ConfigModule } from '@nestjs/config'
import { envValidationSchema } from './config/env.validation'

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: envValidationSchema,
      validationOptions: {
        abortEarly: false,  // 一次顯示所有錯誤
      },
    }),
    // ...其他模組
  ],
})
export class AppModule {}
```

---

### Step 3｜NestJS Joi 環境變數驗證（Auth Service）

```typescript
// apps/auth-service/src/config/env.validation.ts
import * as Joi from 'joi'

export const envValidationSchema = Joi.object({
  // 必填
  DATABASE_URL: Joi.string().required(),
  JWT_SECRET: Joi.string().min(32).required()
    .description('JWT 密鑰，至少 32 字元'),

  // 選填（有預設值）
  JWT_ACCESS_EXPIRES_IN: Joi.string().default('15m'),
  JWT_REFRESH_EXPIRES_DAYS: Joi.number().integer().default(7),
  PORT: Joi.number().default(3001),
  NODE_ENV: Joi.string().valid('development', 'production', 'test').default('production'),
  SWAGGER_ENABLED: Joi.string().valid('true', 'false').default('false'),
  FRONTEND_URL: Joi.string().uri().default('http://localhost:3000'),

  // Google OAuth（選填，但啟用時必須同時提供三個）
  GOOGLE_CLIENT_ID: Joi.string().when('GOOGLE_CLIENT_SECRET', {
    is: Joi.exist(),
    then: Joi.required(),
  }),
  GOOGLE_CLIENT_SECRET: Joi.string(),
  GOOGLE_CALLBACK_URL: Joi.string().uri().when('GOOGLE_CLIENT_ID', {
    is: Joi.exist(),
    then: Joi.required(),
  }),
}).options({ allowUnknown: true })
```

安裝 Joi：
```bash
pnpm add joi @types/joi --filter @taiwan-stock/stock-api-service
pnpm add joi @types/joi --filter @taiwan-stock/auth-service
```

---

### Step 4｜scripts/check-env.sh

```bash
#!/usr/bin/env bash
# scripts/check-env.sh
# 啟動前確認所有必要環境變數已設定

set -euo pipefail

# 顏色
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'  # No Color

# 必填變數清單（無預設值）
REQUIRED_VARS=(
  "STOCKS_DB_PASSWORD"
  "MEMBERS_DB_PASSWORD"
  "JWT_SECRET"
  "GOOGLE_CALLBACK_URL"
  "FRONTEND_URL"
)

# 強密碼警告（預設值仍在使用）
WEAK_DEFAULTS=(
  "stocks_pass_change_in_prod:STOCKS_DB_PASSWORD"
  "members_pass_change_in_prod:MEMBERS_DB_PASSWORD"
  "CHANGE_THIS_TO_A_RANDOM_32_CHAR_STRING:JWT_SECRET"
)

echo "🔍 檢查環境變數..."
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

ERRORS=0

# 檢查必填變數
for var in "${REQUIRED_VARS[@]}"; do
  if [ -z "${!var:-}" ]; then
    echo -e "${RED}❌ 缺少必填變數：${var}${NC}"
    ERRORS=$((ERRORS + 1))
  else
    echo -e "${GREEN}✓  ${var}${NC}"
  fi
done

# 檢查弱密碼
echo ""
echo "🔐 安全性檢查..."
for pair in "${WEAK_DEFAULTS[@]}"; do
  default="${pair%%:*}"
  varname="${pair##*:}"
  if [ "${!varname:-}" = "$default" ]; then
    echo -e "${YELLOW}⚠️  警告：${varname} 仍使用預設值，正式環境請更換！${NC}"
  fi
done

# JWT_SECRET 長度檢查
if [ -n "${JWT_SECRET:-}" ] && [ ${#JWT_SECRET} -lt 32 ]; then
  echo -e "${RED}❌ JWT_SECRET 至少需要 32 字元（目前：${#JWT_SECRET}）${NC}"
  ERRORS=$((ERRORS + 1))
fi

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

if [ $ERRORS -gt 0 ]; then
  echo -e "${RED}❌ 發現 ${ERRORS} 個錯誤，請修正後重試${NC}"
  echo "   參考：cat .env.example"
  exit 1
else
  echo -e "${GREEN}✅ 環境變數檢查通過${NC}"
  exit 0
fi
```

```bash
chmod +x scripts/check-env.sh
```

---

### Step 5｜Makefile 整合（見 D-08）

```makefile
# 啟動前自動執行環境變數檢查
up: check-env
  docker compose up -d

check-env:
  @bash scripts/check-env.sh
```

---

## 驗收檢查

| 項目 | 測試方式 | 預期結果 |
|------|---------|---------|
| Joi 驗證 | 刪除 JWT_SECRET 啟動 Auth Service | `Configuration validation error: JWT_SECRET is required` |
| Joi 弱密碼 | JWT_SECRET 設為 12 字元 | `JWT_SECRET length must be at least 32` |
| check-env.sh | 清空 JWT_SECRET 執行 | 顯示 ❌ 錯誤並 exit 1 |
| check-env.sh | 使用預設密碼 | 顯示 ⚠️ 警告但不阻止 |
| check-env.sh | 全部正確 | 顯示 ✅ 並 exit 0 |
| .env.example | 查看 | 每個變數都有說明 |

---

## 注意事項
- `.env` 加入 `.gitignore`，只 commit `.env.example`
- `JWT_SECRET` 生產環境產生方式：`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
- Joi 驗證在 NestJS 啟動時執行，錯誤會在 terminal 清楚顯示所有缺失變數
- `check-env.sh` 設計為 exit 1 on error，可整合到 CI/CD pipeline


---

---
name: D-07-backup-restore
description: 建立 TimescaleDB 資料備份與還原腳本，包含 backup.sh（pg_dump + gzip 壓縮 + 時間戳命名）、restore.sh（interactive 確認）、cleanup-backups.sh（清除 30 天前備份）、cron 排程設定。需在 D-04 完成後執行。
---

# D-07｜資料備份與還原

## 角色
DevOps / 基礎設施工程師

## 輸入
- D-04 完成（docker-compose.yml，timescaledb + postgres-members 服務）

## 輸出
- `scripts/backup.sh`
- `scripts/restore.sh`
- `scripts/cleanup-backups.sh`
- cron 排程設定

---

## 執行步驟

### Step 1｜scripts/backup.sh

```bash
#!/usr/bin/env bash
# scripts/backup.sh
# 備份 stocks DB 和 members DB
#
# 使用方式：
#   bash scripts/backup.sh                    # 備份兩個 DB
#   bash scripts/backup.sh --db stocks        # 只備份 stocks DB
#   bash scripts/backup.sh --db members       # 只備份 members DB

set -euo pipefail

# ── 設定 ──
BACKUP_DIR="${BACKUP_DIR:-./backups}"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
RETENTION_DAYS="${RETENTION_DAYS:-30}"

# 從 .env 載入（若存在）
if [ -f .env ]; then
  # 只載入需要的變數，避免覆蓋 shell 環境
  STOCKS_DB_PASSWORD="${STOCKS_DB_PASSWORD:-$(grep STOCKS_DB_PASSWORD .env | cut -d'=' -f2)}"
  MEMBERS_DB_PASSWORD="${MEMBERS_DB_PASSWORD:-$(grep MEMBERS_DB_PASSWORD .env | cut -d'=' -f2)}"
fi

STOCKS_DB_URL="${STOCKS_DB_URL:-postgresql://stocks_user:${STOCKS_DB_PASSWORD:-stocks_pass}@localhost:5432/stocks_db}"
MEMBERS_DB_URL="${MEMBERS_DB_URL:-postgresql://members_user:${MEMBERS_DB_PASSWORD:-members_pass}@localhost:5433/members_db}"

# ── 顏色 ──
GREEN='\033[0;32m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m'

# ── 建立備份目錄 ──
mkdir -p "$BACKUP_DIR/stocks" "$BACKUP_DIR/members"

# ── 備份函式 ──
backup_db() {
  local db_name="$1"
  local db_url="$2"
  local backup_file="${BACKUP_DIR}/${db_name}/${db_name}_${TIMESTAMP}.sql.gz"

  echo -e "${BLUE}📦 備份 ${db_name} DB...${NC}"
  local start=$(date +%s)

  if pg_dump "$db_url" \
    --no-owner \
    --no-acl \
    --format=plain \
    | gzip -9 > "$backup_file"; then

    local size
    size=$(du -sh "$backup_file" | cut -f1)
    local end=$(date +%s)
    local duration=$((end - start))

    echo -e "${GREEN}✅ ${db_name} 備份完成${NC}"
    echo "   檔案：${backup_file}"
    echo "   大小：${size}，耗時：${duration}s"
  else
    echo -e "${RED}❌ ${db_name} 備份失敗${NC}"
    rm -f "$backup_file"
    return 1
  fi
}

# ── 決定備份哪些 DB ──
DB_TARGET="${1:-all}"
case "${DB_TARGET}" in
  --db=stocks|stocks)
    backup_db "stocks" "$STOCKS_DB_URL"
    ;;
  --db=members|members)
    backup_db "members" "$MEMBERS_DB_URL"
    ;;
  all|*)
    backup_db "stocks" "$STOCKS_DB_URL"
    backup_db "members" "$MEMBERS_DB_URL"
    ;;
esac

echo ""
echo -e "${GREEN}✅ 備份作業完成 (${TIMESTAMP})${NC}"
echo "   備份目錄：${BACKUP_DIR}"
```

---

### Step 2｜scripts/restore.sh

```bash
#!/usr/bin/env bash
# scripts/restore.sh
# 從備份檔還原資料庫
#
# 使用方式：
#   bash scripts/restore.sh ./backups/stocks/stocks_20250101_030000.sql.gz

set -euo pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

# ── 參數檢查 ──
if [ $# -eq 0 ]; then
  echo "使用方式：$0 <backup_file.sql.gz>"
  echo "範例：$0 ./backups/stocks/stocks_20250101_030000.sql.gz"
  exit 1
fi

BACKUP_FILE="$1"

if [ ! -f "$BACKUP_FILE" ]; then
  echo -e "${RED}❌ 找不到備份檔：${BACKUP_FILE}${NC}"
  exit 1
fi

# ── 判斷是哪個 DB ──
if [[ "$BACKUP_FILE" == *"stocks"* ]]; then
  DB_NAME="stocks"
  DB_URL="${STOCKS_DB_URL:-postgresql://stocks_user:${STOCKS_DB_PASSWORD:-stocks_pass}@localhost:5432/stocks_db}"
elif [[ "$BACKUP_FILE" == *"members"* ]]; then
  DB_NAME="members"
  DB_URL="${MEMBERS_DB_URL:-postgresql://members_user:${MEMBERS_DB_PASSWORD:-members_pass}@localhost:5433/members_db}"
else
  echo -e "${RED}❌ 無法判斷備份檔對應的資料庫（檔名應含 stocks 或 members）${NC}"
  exit 1
fi

FILE_SIZE=$(du -sh "$BACKUP_FILE" | cut -f1)
echo -e "${YELLOW}⚠️  即將還原資料庫${NC}"
echo "   資料庫：${DB_NAME}"
echo "   備份檔：${BACKUP_FILE}（${FILE_SIZE}）"
echo ""
echo -e "${RED}⚠️  警告：此操作將覆蓋現有資料，且無法復原！${NC}"
echo ""
read -rp "請輸入 'yes' 確認還原：" confirm

if [ "$confirm" != "yes" ]; then
  echo "已取消還原"
  exit 0
fi

echo ""
echo "🔄 還原中..."
start=$(date +%s)

if gunzip -c "$BACKUP_FILE" | psql "$DB_URL" > /dev/null 2>&1; then
  end=$(date +%s)
  duration=$((end - start))
  echo -e "${GREEN}✅ 還原完成（耗時 ${duration}s）${NC}"
else
  echo -e "${RED}❌ 還原失敗，請檢查 DB 連線與備份檔格式${NC}"
  exit 1
fi
```

---

### Step 3｜scripts/cleanup-backups.sh

```bash
#!/usr/bin/env bash
# scripts/cleanup-backups.sh
# 清除超過 N 天的備份檔

set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${RETENTION_DAYS:-30}"

echo "🧹 清除 ${RETENTION_DAYS} 天前的備份..."

# 找到並刪除舊備份
OLD_FILES=$(find "$BACKUP_DIR" -name "*.sql.gz" -mtime +"$RETENTION_DAYS" 2>/dev/null || true)

if [ -z "$OLD_FILES" ]; then
  echo "✅ 無需清除（無超過 ${RETENTION_DAYS} 天的備份）"
else
  echo "$OLD_FILES" | while read -r file; do
    echo "  🗑️  刪除：${file}"
    rm -f "$file"
  done
  echo "✅ 清除完成"
fi

# 顯示目前備份狀況
echo ""
echo "📂 目前備份狀況："
find "$BACKUP_DIR" -name "*.sql.gz" -exec ls -lh {} \; 2>/dev/null || echo "  （無備份檔案）"
```

---

### Step 4｜cron 排程設定

有兩種設定方式：

**方式 A：Docker 容器內 cron（適合純 Docker 環境）**

建立 `scripts/backup-cron/Dockerfile`：
```dockerfile
FROM alpine:3.19

RUN apk add --no-cache postgresql-client bash

COPY scripts/backup.sh /usr/local/bin/backup.sh
COPY scripts/cleanup-backups.sh /usr/local/bin/cleanup-backups.sh
RUN chmod +x /usr/local/bin/backup.sh /usr/local/bin/cleanup-backups.sh

# crontab：每日凌晨 3 點備份，每日凌晨 4 點清除
RUN echo "0 3 * * * /usr/local/bin/backup.sh >> /var/log/backup.log 2>&1" >> /etc/crontabs/root
RUN echo "0 4 * * * /usr/local/bin/cleanup-backups.sh >> /var/log/backup.log 2>&1" >> /etc/crontabs/root

CMD ["crond", "-f", "-d", "8"]
```

**方式 B：Host cron（推薦，更可靠）**

```bash
# 編輯 crontab
crontab -e

# 加入以下行
# 每日凌晨 3 點備份
0 3 * * * cd /path/to/project && BACKUP_DIR=./backups bash scripts/backup.sh >> /var/log/tw-stock-backup.log 2>&1

# 每日凌晨 4 點清除 30 天前的備份
0 4 * * * cd /path/to/project && bash scripts/cleanup-backups.sh >> /var/log/tw-stock-backup.log 2>&1
```

---

### Step 5｜備份驗證腳本

```bash
#!/usr/bin/env bash
# scripts/verify-backup.sh
# 驗證備份檔完整性

set -euo pipefail

BACKUP_FILE="${1:-}"

if [ -z "$BACKUP_FILE" ]; then
  # 找最新的備份
  BACKUP_FILE=$(find ./backups/stocks -name "*.sql.gz" -newer /dev/null | sort | tail -1)
fi

if [ -z "$BACKUP_FILE" ]; then
  echo "❌ 找不到備份檔"
  exit 1
fi

echo "🔍 驗證備份：${BACKUP_FILE}"

# 測試 gzip 完整性
if gunzip -t "$BACKUP_FILE" 2>/dev/null; then
  echo "✅ gzip 完整性：OK"
else
  echo "❌ gzip 損壞，備份不完整"
  exit 1
fi

# 確認 SQL 內容
LINE_COUNT=$(gunzip -c "$BACKUP_FILE" | wc -l)
echo "✅ SQL 行數：${LINE_COUNT}"

# 確認有 daily_quotes 資料
if gunzip -c "$BACKUP_FILE" | grep -q "daily_quotes"; then
  echo "✅ 包含 daily_quotes 資料"
else
  echo "⚠️  未找到 daily_quotes 資料（可能是空 DB）"
fi

echo ""
echo "✅ 備份驗證通過"
```

---

## 驗收檢查

| 項目 | 指令 | 預期結果 |
|------|------|---------|
| 備份 stocks | `bash scripts/backup.sh stocks` | 產生 .sql.gz 檔案 |
| 備份兩個 DB | `bash scripts/backup.sh` | 兩個 .sql.gz 檔案 |
| 備份大小 | `ls -lh backups/stocks/` | 合理大小（非 0 bytes）|
| 備份驗證 | `bash scripts/verify-backup.sh` | ✅ 通過 |
| 還原測試 | `bash scripts/restore.sh <file>` | 輸入 'yes' 後還原成功 |
| 取消還原 | 輸入非 'yes' | 取消，資料不變 |
| 清除備份 | `RETENTION_DAYS=0 bash scripts/cleanup-backups.sh` | 所有備份刪除 |
| cron 執行 | 設定後等待觸發時間 | log 顯示備份成功 |

---

## 注意事項
- 備份前確認磁碟空間足夠（`df -h`），避免備份到一半失敗
- 正式環境建議將備份同步到雲端儲存（AWS S3、GCS）避免機器損壞
- `pg_dump --no-owner --no-acl` 確保備份檔可在不同 role 的 DB 上還原
- TimescaleDB 的 hypertable 資料會正確包含在 pg_dump 輸出中


---

---
name: D-08-makefile-readme
description: 建立完整 Makefile（含所有常用指令）與 README.md（專案架構圖、快速啟動步驟、API 文件連結、服務 port 對照表、爬蟲排程說明）。需在所有其他 Agent 完成後最後執行。
---

# D-08｜Makefile + README

## 角色
DevOps / 基礎設施工程師

## 輸入
- 所有 Agent 完成（D-01 ~ D-07 及所有後端、前端）

## 輸出
- `Makefile`（根目錄）
- `README.md`（根目錄）

---

## 執行步驟

### Step 1｜Makefile

```makefile
# ============================================================
# 台股盤後資料收集站 — Makefile
# 使用方式：make <target>
# ============================================================

.PHONY: help dev build up down logs ps \
        migrate seed crawl-history \
        backup restore clean check-env lint type-check

# 預設：顯示說明
.DEFAULT_GOAL := help

# 顏色
CYAN  := \033[0;36m
GREEN := \033[0;32m
RESET := \033[0m

# ── 說明 ──
help:
	@echo ""
	@echo "$(CYAN)台股盤後資料收集站$(RESET)"
	@echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
	@echo ""
	@echo "$(GREEN)開發$(RESET)"
	@echo "  make dev           啟動開發環境（含 Swagger、hot reload）"
	@echo "  make lint          執行所有服務 lint 檢查"
	@echo "  make type-check    執行所有服務型別檢查"
	@echo ""
	@echo "$(GREEN)部署$(RESET)"
	@echo "  make build         建置所有 Docker image"
	@echo "  make up            啟動正式環境（背景執行）"
	@echo "  make down          停止所有服務"
	@echo "  make ps            查看服務狀態"
	@echo "  make logs          查看所有服務 log（即時）"
	@echo "  make logs s=<svc>  查看特定服務 log（如 make logs s=stock-api-service）"
	@echo ""
	@echo "$(GREEN)資料庫$(RESET)"
	@echo "  make migrate       執行 Auth Service TypeORM migration"
	@echo "  make seed          匯入初始股票清單"
	@echo "  make crawl-history 回填近 2 年歷史資料（首次部署用，耗時約 45 分鐘）"
	@echo ""
	@echo "$(GREEN)備份$(RESET)"
	@echo "  make backup        備份所有 DB"
	@echo "  make backup-stocks 只備份 stocks DB"
	@echo "  make backup-members 只備份 members DB"
	@echo "  make cleanup-backups 清除 30 天前的備份"
	@echo ""
	@echo "$(GREEN)維護$(RESET)"
	@echo "  make check-env     檢查環境變數"
	@echo "  make clean         清除所有 container 與 volume（危險）"
	@echo ""

# ── 開發環境 ──
dev: check-env
	@echo "🚀 啟動開發環境..."
	docker compose up

dev-d: check-env
	docker compose up -d
	@echo "✅ 開發環境已在背景啟動"
	@echo "   Stock API Swagger：http://localhost:3002/api/docs"
	@echo "   Auth API Swagger：http://localhost:3001/api/docs"
	@echo "   前端：http://localhost:3000"
	@echo "   Admin：http://localhost:3003"

# ── 建置 ──
build:
	@echo "🏗️  建置所有 Docker image..."
	docker compose build --no-cache
	@echo "✅ 建置完成"

# ── 正式環境 ──
up: check-env
	@echo "🚀 啟動正式環境..."
	docker compose -f docker-compose.yml up -d
	@echo "✅ 服務啟動中，執行 make ps 查看狀態"

down:
	@echo "🛑 停止所有服務..."
	docker compose down
	@echo "✅ 服務已停止"

ps:
	docker compose ps

logs:
ifdef s
	docker compose logs -f $(s)
else
	docker compose logs -f
endif

# ── 資料庫 ──
migrate:
	@echo "🗄️  執行 TypeORM migration..."
	docker compose exec auth-service pnpm migration:run
	@echo "✅ Migration 完成"

migrate-revert:
	@echo "⏪ 回滾最後一次 migration..."
	docker compose exec auth-service pnpm migration:revert

seed:
	@echo "🌱 匯入初始股票清單..."
	docker exec ts_timescaledb psql -U stocks_user -d stocks_db \
	  -f /docker-entrypoint-initdb.d/seed_stocks.sql
	@echo "✅ 完成"

crawl-history:
	@echo "📥 開始回填歷史資料（約 45 分鐘）..."
	@echo "   按 Ctrl+C 可中斷（已寫入的資料不會遺失）"
	docker compose exec crawler-service uv run python scripts/backfill_history.py

crawl-backfill:
	@echo "使用方式：make crawl-backfill CRAWLER=twse_daily DATE=2025-01-15"
	docker compose exec crawler-service uv run python scripts/backfill.py \
	  --crawler $(CRAWLER) --date $(DATE)

# ── 備份 ──
backup:
	@echo "💾 備份所有資料庫..."
	bash scripts/backup.sh
	@echo "✅ 備份完成，位於 ./backups/"

backup-stocks:
	bash scripts/backup.sh stocks

backup-members:
	bash scripts/backup.sh members

cleanup-backups:
	bash scripts/cleanup-backups.sh

# ── 環境檢查 ──
check-env:
	@bash scripts/check-env.sh

# ── 程式碼品質 ──
lint:
	@echo "🔍 執行 lint..."
	pnpm --filter './apps/**' --filter './packages/**' lint
	uv run ruff check crawler-service/
	@echo "✅ Lint 通過"

type-check:
	@echo "🔍 執行型別檢查..."
	pnpm --filter './apps/**' --filter './packages/**' type-check
	@echo "✅ 型別檢查通過"

# ── 清除（危險）──
clean:
	@echo "⚠️  此操作將刪除所有 container 和 volume（資料將遺失）！"
	@read -p "確認請輸入 'yes'：" confirm && [ "$$confirm" = "yes" ] || exit 1
	docker compose down -v --remove-orphans
	docker system prune -f
	@echo "✅ 清除完成"
```

---

### Step 2｜README.md

````markdown
# 台股盤後資料收集站

每日自動爬取 TWSE / TPEX 盤後資料，提供個股 K 線、三大法人、融資融券、選股篩選器與個股新聞。

---

## 技術棧

| 層級 | 技術 |
|------|------|
| 爬蟲 | Python 3.12 + uv + APScheduler |
| 行情 API | NestJS + TypeScript + TimescaleDB |
| 認證 API | NestJS + TypeScript + PostgreSQL + JWT + Google OAuth |
| 快取 | Redis |
| 前端 | Vue3 + TypeScript + Vite + shadcn-ui + TradingView + ECharts |
| 容器化 | Docker + Nginx |
| 套件管理 | pnpm Monorepo + Turborepo |

---

## 快速啟動

### 前置需求

- Docker & Docker Compose v2
- Node.js 20+ & pnpm 9+
- Python 3.12+（爬蟲開發用）

### 1. 複製設定檔

```bash
cp .env.example .env
# 編輯 .env，填入必要設定（JWT_SECRET、Google OAuth 等）
```

### 2. 啟動服務

```bash
# 開發環境（含 Swagger）
make dev

# 或背景執行
make dev-d
```

### 3. 初始化資料

```bash
# 執行 TypeORM migration（members DB）
make migrate

# 匯入初始股票清單
make seed

# 回填近 2 年歷史資料（首次部署，約 45 分鐘）
make crawl-history
```

---

## 服務 Port 對照

| 服務 | Port | 說明 |
|------|------|------|
| Nginx | 80 | 對外入口（正式環境）|
| Frontend Web | 3000 | 前端主站 |
| Stock API | 3002 | 行情資料 API |
| Auth Service | 3001 | 認證服務 |
| Admin | 3003 | 後台管理介面 |
| TimescaleDB | 5432 | stocks DB |
| PostgreSQL | 5433 | members DB |
| Redis | 6379 | 快取 |

---

## API 文件

| 服務 | Swagger UI（開發環境）|
|------|---------------------|
| 行情 API | http://localhost:3002/api/docs |
| 認證 API | http://localhost:3001/api/docs |

> 正式環境 `SWAGGER_ENABLED=false`，文件不對外開放。

---

## 爬蟲排程

| 時間 | 爬蟲 | 資料 |
|------|------|------|
| 08:00 | CnyesNewsCrawler | 盤前新聞 |
| 09:00~13:30 / 15分 | MOPSNewsCrawler | 重大訊息 |
| 09:00~13:30 / 30分 | CnyesNewsCrawler | 盤中新聞 |
| 14:35 | MarketIndexCrawler | 大盤指數 |
| 14:40 | TWSEDailyQuoteCrawler | 上市行情 |
| 14:45 | TPEXDailyQuoteCrawler | 上櫃行情 |
| 15:30 | InstitutionalCrawler | 三大法人 |
| 16:00 | MarginTradingCrawler | 融資融券 |
| 16:10 | MOPSNewsCrawler | 盤後補爬 |

---

## 歷史資料回填

初次部署時，執行以下指令回填近 2 年資料：

```bash
make crawl-history
```

回填指定日期：

```bash
make crawl-backfill CRAWLER=twse_daily DATE=2025-01-15
```

---

## 資料備份

```bash
# 手動備份
make backup

# 備份位置
ls ./backups/stocks/    # stocks DB 備份
ls ./backups/members/   # members DB 備份
```

cron 排程（每日凌晨 3 點自動備份）：
```bash
crontab -e
# 加入：
0 3 * * * cd /path/to/project && make backup >> /var/log/ts-backup.log 2>&1
0 4 * * * cd /path/to/project && make cleanup-backups >> /var/log/ts-backup.log 2>&1
```

---

## 專案架構

```
taiwan-stock-platform/
├── crawler-service/      # Python 爬蟲（uv）
├── apps/
│   ├── stock-api-service/ # NestJS 行情 API（port 3002）
│   ├── auth-service/      # NestJS 認證 API（port 3001）
│   ├── web/               # Vue3 前端（port 3000）
│   └── admin/             # Vue3 後台（port 3003）
├── packages/
│   ├── types/             # 共用 TypeScript 型別
│   ├── zod-schemas/       # Zod 驗證 schema
│   ├── api-client/        # axios API 封裝
│   ├── ui/                # 共用 UI 元件（shadcn-vue）
│   └── charts/            # 圖表元件（TradingView + ECharts）
├── configs/
│   ├── tsconfig/          # 共用 tsconfig
│   ├── eslint-config/     # 共用 ESLint
│   └── tailwind-config/   # 共用 Tailwind
├── db/
│   ├── stocks/init.sql    # TimescaleDB 初始化
│   └── members/init.sql   # PostgreSQL 初始化
├── scripts/               # 備份、回填腳本
├── .docker/nginx/         # Nginx 設定
├── docker-compose.yml
├── Makefile
└── .env.example
```

---

## 常見問題

**Q: 首次啟動後爬蟲無資料怎麼辦？**
A: 執行 `make crawl-history` 回填歷史資料，或等待當日盤後爬蟲自動執行。

**Q: Google 登入無法使用？**
A: 確認 `.env` 中的 `GOOGLE_CLIENT_ID`、`GOOGLE_CLIENT_SECRET`、`GOOGLE_CALLBACK_URL` 已正確設定，且 Callback URL 已加入 Google Console 允許列表。

**Q: DB 連線失敗？**
A: 確認 `docker compose ps` 中 timescaledb 和 postgres-members 狀態為 `healthy`，並確認 `.env` 中密碼設定正確。

---

## 貢獻指南

1. Fork 此 repository
2. 建立 feature branch：`git checkout -b feature/your-feature`
3. 確認 lint 通過：`make lint`
4. 確認型別檢查通過：`make type-check`
5. 提交 Pull Request

---

*資料來源：台灣證券交易所（TWSE）、櫃買中心（TPEX）、公開資訊觀測站（MOPS）*
````

---

## 驗收檢查

| 項目 | 指令 | 預期結果 |
|------|------|---------|
| make help | `make` | 顯示所有可用指令說明 |
| make dev | `make dev` | 先執行 check-env，再啟動服務 |
| make logs | `make logs s=stock-api-service` | 顯示該服務 log |
| make backup | `make backup` | 產生備份檔案 |
| make clean | `make clean` | 輸入 yes 才執行清除 |
| README 快速啟動 | 照著步驟執行 | 30 分鐘內完成環境建立 |

---

## 注意事項
- `make clean` 加入二次確認防止誤操作
- `make logs s=<service>` 使用 `ifdef` 判斷是否指定特定服務
- README 使用表格呈現 port 對照、爬蟲排程，清晰易讀
- `make crawl-history` 提示使用者按 Ctrl+C 可中斷（不會遺失已寫入資料）

