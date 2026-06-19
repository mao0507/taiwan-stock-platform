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
