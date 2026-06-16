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