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
