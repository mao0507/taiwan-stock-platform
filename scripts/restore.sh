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
