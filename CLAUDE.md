# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

### Full Stack (Docker)
```bash
make dev              # 啟動開發環境（含 Swagger、hot reload）
make dev-d            # 背景啟動
make down             # 停止所有服務
make ps               # 查看服務狀態
make logs s=<svc>     # 查看特定服務 log（如 make logs s=stock-api-service）
make lint             # TS + Python lint（eslint + ruff）
make type-check       # TypeScript 型別檢查
make build            # 建置所有 Docker image
```

### TypeScript (pnpm Monorepo)
```bash
pnpm --filter stock-api-service dev        # 單獨啟動 stock-api-service
pnpm --filter auth-service dev             # 單獨啟動 auth-service
pnpm --filter web dev                      # 單獨啟動前端
pnpm --filter stock-api-service test       # 執行單服務測試
pnpm --filter stock-api-service test:cov   # 含 coverage
```

### Python Crawler
```bash
cd crawler-service
uv run python main.py              # 啟動爬蟲（含排程）
uv run pytest                      # 執行測試（80% coverage 門檻）
uv run pytest tests/test_foo.py    # 執行單一測試檔
uv run ruff check .                # Lint
uv run ruff format .               # Format
```

### Database
```bash
make migrate          # 執行 auth-service TypeORM migration（members DB）
make migrate-revert   # 回滾最後一次 migration
make seed             # 匯入初始股票清單
make crawl-history    # 回填近 2 年歷史資料（首次部署，~45 分鐘）
make crawl-backfill CRAWLER=twse_daily DATE=2025-01-15   # 回填指定日期
```

## Architecture

### Service Map

| 服務 | Port | 技術 | 資料庫 |
|------|------|------|--------|
| stock-api-service | 3002 | NestJS + TypeORM | TimescaleDB (5432) |
| auth-service | 3001 | NestJS + TypeORM + Passport | PostgreSQL (5433) |
| web | 3000 | Vue 3 + Vite + Pinia | — |
| admin | 3003 | Vue 3 + Vite | — |
| crawler-service | — | Python + APScheduler | TimescaleDB |
| Nginx | 80 | Reverse proxy | — |

Nginx proxies all traffic and injects `X-Admin-Key` header for admin API authentication.

### Two Databases (Critical)

**stocks DB (TimescaleDB)** — 行情資料，無 migration：`db/stocks/init.sql` 初始化，TimescaleDB hypertable 按日期分區。Crawler 和 stock-api-service 共用。

**members DB (PostgreSQL)** — 會員資料，auth-service 獨佔，使用 TypeORM migrations（`apps/auth-service/data-source.ts`）。

### stock-api-service Modules (`apps/stock-api-service/src/`)

- `market/` — 大盤指數
- `stocks/` — 個股 K 線行情
- `institutional/` — 三大法人
- `margin/` — 融資融券
- `broker/` — 分點（券商買賣超）
- `fundamentals/` — 基本面（財報、ETF、行事曆 calendar.controller）
- `score/` — 個股評分
- `backtest/` — 回測
- `screener/` — 選股篩選器
- `news/` — 個股新聞
- `admin/` — 管理後台 API（受 `AdminKeyGuard` 保護，需 `X-Admin-Key` header）
- `common/database/` — TypeORM 連線模組（TimescaleDB）
- `common/redis/` — ioredis 快取模組

### auth-service Modules (`apps/auth-service/src/`)

- `auth/` — JWT + Google OAuth（Passport strategies，`/auth/login`、`/auth/google`）
- `users/` — 用戶 CRUD
- `watchlist/` — 自選股清單
- `alerts/` — 到價/事件提醒

### Python Crawler Pipeline (`crawler-service/`)

爬蟲資料流：`Crawler → pipeline/validator.py → pipeline/cleaner.py → pipeline/writer.py`

- `crawlers/base/` — `BaseCrawler`（含 retry/backoff、crawler_logs 寫入）
- `crawlers/quote/` — TWSE/TPEX 行情、大盤指數、三大法人、融資融券、分點（broker.py）、類股（sector.py）
- `crawlers/fundamental/` — 財報（FinMind）、ETF
- `crawlers/news/` — Cnyes、MoneyDJ、Yahoo、MOPS/TWSE 公告，含去重（deduplicator）與個股關聯抽取
- `pipeline/redis_publisher.py` — 爬蟲完成後發布 Redis channel 通知 stock-api-service 清除快取
- `monitor/alert.py` — 連續失敗 3 次觸發 Email/Telegram 告警
- `scheduler/jobs.py` — APScheduler 排程（詳見 README 排程表）

### Frontend Monorepo (`packages/`)

共用 packages（透過 pnpm workspace 引用）：
- `packages/types/` — 共用 TypeScript 型別
- `packages/zod-schemas/` — Zod 驗證 schema
- `packages/api-client/` — axios 封裝，自動帶 JWT token
- `packages/ui/` — shadcn-vue 元件
- `packages/charts/` — TradingView K 線 + ECharts（三大法人、融資、指數熱力圖）

`web/src/stores/` — Pinia stores（auth、watchlist、市場資料）  
`web/src/router/` — Vue Router + navigation guard（JWT 驗證）

## Key Conventions

**Admin API 保護**：`stock-api-service` 的 admin 端點由 `AdminKeyGuard`（shared secret key）保護，secret 透過 Nginx proxy header 注入，非直接對外暴露。

**crawler_logs 表**：每次爬蟲執行（成功/失敗）都寫入 TimescaleDB 的 `crawler_logs` 表，admin dashboard 讀取此表顯示爬蟲健康狀態。

**Swagger 僅開發環境**：`SWAGGER_ENABLED=false` 時不掛載 Swagger，production 不對外開放。`/api/docs` 僅在 dev 可用。

**TypeORM `synchronize: false`**：兩個 NestJS 服務都關閉 auto-sync，schema 變更必須透過 migration（auth-service）或手動 SQL（stocks DB）。

**uv 取代 pip**：crawler-service 用 `uv` 管理 Python 依賴，不要用 `pip install`。
