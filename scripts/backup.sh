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
