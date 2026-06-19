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
