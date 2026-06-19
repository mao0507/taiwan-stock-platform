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
