#!/usr/bin/env bash
# scripts/check-env.sh
# 啟動前確認所有必要環境變數已設定

set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."
if [ -f .env ]; then
  set -a
  source .env
  set +a
fi

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

REQUIRED_VARS=(
  "STOCKS_DB_PASSWORD"
  "MEMBERS_DB_PASSWORD"
  "JWT_SECRET"
  "GOOGLE_CALLBACK_URL"
  "FRONTEND_URL"
)

WEAK_DEFAULTS=(
  "stocks_pass_change_in_prod:STOCKS_DB_PASSWORD"
  "members_pass_change_in_prod:MEMBERS_DB_PASSWORD"
  "CHANGE_THIS_TO_A_RANDOM_32_CHAR_STRING:JWT_SECRET"
)

echo "🔍 檢查環境變數..."
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

ERRORS=0

for var in "${REQUIRED_VARS[@]}"; do
  if [ -z "${!var:-}" ]; then
    echo -e "${RED}❌ 缺少必填變數：${var}${NC}"
    ERRORS=$((ERRORS + 1))
  else
    echo -e "${GREEN}✓  ${var}${NC}"
  fi
done

echo ""
echo "🔐 安全性檢查..."
for pair in "${WEAK_DEFAULTS[@]}"; do
  default="${pair%%:*}"
  varname="${pair##*:}"
  if [ "${!varname:-}" = "$default" ]; then
    echo -e "${YELLOW}⚠️  警告：${varname} 仍使用預設值，正式環境請更換！${NC}"
  fi
done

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
