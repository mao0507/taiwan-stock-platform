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