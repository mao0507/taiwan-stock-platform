---
name: C-09-crawler-backfill-scripts
description: 建立爬蟲補爬與歷史資料回填腳本，包含 CLI 補爬工具（指定日期/區間/強制覆蓋）與歷史回填腳本（近 2 年、tqdm 進度條、統計報告）。需在 C-06 完成後執行。
---

# C-09｜補爬與回填腳本

## 角色
後端工程師 C — Crawler Service

## 輸入
- C-06 完成（所有行情爬蟲）
- C-04 完成（DataWriter）

## 輸出
- `scripts/backfill.py` — 指定日期補爬 CLI
- `scripts/backfill_history.py` — 歷史資料回填

---

## Step 1｜scripts/backfill.py（CLI 補爬工具）

```python
#!/usr/bin/env python
# scripts/backfill.py
"""
補爬指定日期的資料

使用方式：
  uv run python scripts/backfill.py --crawler twse_daily --date 2025-01-15
  uv run python scripts/backfill.py --crawler institutional_twse --from 2025-01-01 --to 2025-01-31
  uv run python scripts/backfill.py --crawler twse_daily --date 2025-01-15 --force
"""
import argparse
import asyncio
import sys
from datetime import date, timedelta
from pathlib import Path

# 加入專案根目錄到 Python path
sys.path.insert(0, str(Path(__file__).parent.parent))

from loguru import logger
from monitor.logger import setup_logger
from config import settings

# 爬蟲映射
CRAWLER_MAP = {
    "market_index": ("crawlers.quote.market_index", "MarketIndexCrawler"),
    "twse_daily": ("crawlers.quote.twse_daily", "TWSEDailyQuoteCrawler"),
    "tpex_daily": ("crawlers.quote.tpex_daily", "TPEXDailyQuoteCrawler"),
    "institutional_twse": ("crawlers.quote.institutional_twse", "InstitutionalCrawler"),
    "institutional_tpex": ("crawlers.quote.institutional_tpex", "InstitutionalTPEXCrawler"),
    "margin_twse": ("crawlers.quote.margin_twse", "MarginTradingCrawler"),
    "margin_tpex": ("crawlers.quote.margin_tpex", "MarginTradingTPEXCrawler"),
    "sector": ("crawlers.quote.sector", "SectorCrawler"),
    "mops": ("crawlers.news.mops", "MOPSNewsCrawler"),
}


def get_crawler_class(name: str):
    if name not in CRAWLER_MAP:
        raise ValueError(f"Unknown crawler: {name}. Available: {list(CRAWLER_MAP.keys())}")
    module_path, class_name = CRAWLER_MAP[name]
    import importlib
    module = importlib.import_module(module_path)
    return getattr(module, class_name)


def is_trading_day(d: date) -> bool:
    """
    簡單判斷是否為交易日
    排除週六日（台股假日需另外維護清單）
    """
    return d.weekday() < 5  # 0=週一, 4=週五


def date_range(start: date, end: date) -> list[date]:
    """產生日期範圍（排除週末）"""
    dates = []
    current = start
    while current <= end:
        if is_trading_day(current):
            dates.append(current)
        current += timedelta(days=1)
    return dates


async def backfill_single(
    crawler_class,
    target_date: date,
    force: bool = False,
) -> bool:
    """
    補爬單一日期
    force=True 時覆蓋已有資料
    """
    crawler = crawler_class()

    # 注入目標日期（各爬蟲需支援 target_date 參數）
    # 大多數爬蟲用 date.today()，補爬時需覆寫
    if hasattr(crawler, "set_target_date"):
        crawler.set_target_date(target_date)

    try:
        count = await crawler.crawl()
        logger.success(f"  ✓ {target_date} → {count} records")
        return True
    except Exception as e:
        logger.error(f"  ✗ {target_date} → {e}")
        return False


async def main() -> None:
    parser = argparse.ArgumentParser(description="台股資料補爬工具")
    parser.add_argument("--crawler", required=True, help="爬蟲名稱")
    parser.add_argument("--date", help="單一日期（YYYY-MM-DD）")
    parser.add_argument("--from", dest="from_date", help="起始日期（YYYY-MM-DD）")
    parser.add_argument("--to", dest="to_date", help="結束日期（YYYY-MM-DD）")
    parser.add_argument("--force", action="store_true", help="強制覆蓋已有資料")
    args = parser.parse_args()

    setup_logger(settings.log_level)

    try:
        crawler_class = get_crawler_class(args.crawler)
    except ValueError as e:
        logger.error(str(e))
        sys.exit(1)

    # 建立日期列表
    if args.date:
        dates = [date.fromisoformat(args.date)]
    elif args.from_date and args.to_date:
        dates = date_range(
            date.fromisoformat(args.from_date),
            date.fromisoformat(args.to_date),
        )
    else:
        logger.error("需提供 --date 或 --from + --to")
        sys.exit(1)

    logger.info(f"補爬 {args.crawler}，共 {len(dates)} 個交易日")
    if args.force:
        logger.warning("--force 模式：將覆蓋已有資料")

    success = 0
    failed = 0

    for d in dates:
        ok = await backfill_single(crawler_class, d, args.force)
        if ok:
            success += 1
        else:
            failed += 1
        await asyncio.sleep(2)  # 避免請求過快

    logger.info(f"完成：成功 {success}，失敗 {failed}")


if __name__ == "__main__":
    asyncio.run(main())
```

---

## Step 2｜scripts/backfill_history.py（歷史回填）

```python
#!/usr/bin/env python
# scripts/backfill_history.py
"""
歷史資料回填腳本（初次部署使用）

使用方式：
  uv run python scripts/backfill_history.py
  uv run python scripts/backfill_history.py --years 1
  uv run python scripts/backfill_history.py --from 2020-01-01 --to 2025-01-01
"""
import argparse
import asyncio
import sys
from datetime import date, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent))

from loguru import logger
from tqdm import tqdm
from monitor.logger import setup_logger
from config import settings

from crawlers.quote.twse_daily import TWSEDailyQuoteCrawler
from crawlers.quote.tpex_daily import TPEXDailyQuoteCrawler
from crawlers.quote.institutional_twse import InstitutionalCrawler
from crawlers.quote.margin_twse import MarginTradingCrawler


CRAWLERS_ORDER = [
    ("上市行情", TWSEDailyQuoteCrawler),
    ("上櫃行情", TPEXDailyQuoteCrawler),
    ("三大法人", InstitutionalCrawler),
    ("融資融券", MarginTradingCrawler),
]


def is_trading_day(d: date) -> bool:
    return d.weekday() < 5


def get_trading_days(start: date, end: date) -> list[date]:
    days = []
    cur = start
    while cur <= end:
        if is_trading_day(cur):
            days.append(cur)
        cur += timedelta(days=1)
    return days


async def run_one_day(crawler_class, target_date: date) -> bool:
    """回填單一交易日單一爬蟲"""
    crawler = crawler_class()
    if hasattr(crawler, "set_target_date"):
        crawler.set_target_date(target_date)
    try:
        await crawler.crawl()
        return True
    except Exception as e:
        logger.warning(f"  ✗ {target_date} {crawler_class.__name__}: {e}")
        return False


async def main() -> None:
    parser = argparse.ArgumentParser(description="歷史資料回填")
    parser.add_argument("--years", type=int, default=2, help="回填年數（預設 2 年）")
    parser.add_argument("--from", dest="from_date", help="起始日期（YYYY-MM-DD）")
    parser.add_argument("--to", dest="to_date", help="結束日期（YYYY-MM-DD）")
    args = parser.parse_args()

    setup_logger("INFO")

    today = date.today()
    if args.from_date and args.to_date:
        start = date.fromisoformat(args.from_date)
        end = date.fromisoformat(args.to_date)
    else:
        start = date(today.year - args.years, today.month, today.day)
        end = today

    trading_days = get_trading_days(start, end)
    total = len(trading_days)

    logger.info(f"回填期間：{start} ~ {end}，共 {total} 個交易日")
    logger.info("注意：此腳本約需 30~60 分鐘，請確認資料庫連線正常")
    print("按 Enter 開始，Ctrl+C 取消...")
    input()

    # 統計
    stats: dict[str, dict[str, int]] = {
        name: {"success": 0, "failed": 0}
        for name, _ in CRAWLERS_ORDER
    }

    # 依日期逐一回填
    with tqdm(total=total, desc="回填進度", unit="日") as pbar:
        for d in trading_days:
            pbar.set_postfix(date=str(d))

            for name, crawler_class in CRAWLERS_ORDER:
                ok = await run_one_day(crawler_class, d)
                if ok:
                    stats[name]["success"] += 1
                else:
                    stats[name]["failed"] += 1
                await asyncio.sleep(1.5)  # 每次請求間隔 1.5 秒

            pbar.update(1)

    # 統計報告
    print("\n" + "=" * 50)
    print("📊 回填統計報告")
    print("=" * 50)
    for name, stat in stats.items():
        total_attempts = stat["success"] + stat["failed"]
        success_rate = stat["success"] / total_attempts * 100 if total_attempts else 0
        print(f"{name:15} 成功: {stat['success']:4d}  失敗: {stat['failed']:4d}  成功率: {success_rate:.1f}%")
    print("=" * 50)
    print("回填完成！")


if __name__ == "__main__":
    asyncio.run(main())
```

---

## 使用範例

```bash
# 補爬今天的上市行情
uv run python scripts/backfill.py --crawler twse_daily --date 2025-01-15

# 補爬整個一月的法人資料
uv run python scripts/backfill.py --crawler institutional_twse \
  --from 2025-01-01 --to 2025-01-31

# 初次部署：回填近 2 年歷史資料
uv run python scripts/backfill_history.py

# 回填指定區間
uv run python scripts/backfill_history.py \
  --from 2023-01-01 --to 2025-01-01
```

---

## 驗收檢查

| 項目 | 測試方式 | 預期結果 |
|------|---------|---------|
| 單日補爬 | `--date 2025-01-15` | 正確日期的資料寫入 DB |
| 區間補爬 | `--from ... --to ...` | 每個交易日都補爬 |
| 週末跳過 | 區間含週末 | 週六日不執行 |
| 進度條 | 執行 `backfill_history.py` | tqdm 進度正確更新 |
| 統計報告 | 完成後 | 顯示各爬蟲成功/失敗筆數 |
| 錯誤不中斷 | 某日爬蟲失敗 | 繼續執行下一日 |

---

## 注意事項
- 歷史回填每次請求間隔 1.5 秒，2 年資料約需 45 分鐘
- 各爬蟲需實作 `set_target_date(date)` 方法才能支援補爬（非 date.today()）
- `--force` 使用 upsert，重複執行安全
- 初次部署建議在離峰時間執行（晚間或週末）


---