"""FinMind 歷史基本面：多年月營收 / 財報(EPS/獲利) / 股利。

FinMind 開放 API（api.finmindtrade.com）含多年歷史，逐檔查詢。
無 token 也可用但有流量限制 → 採 on-demand（看個股時補該股歷史）。
可設 FINMIND_TOKEN 提高額度。

單位對齊既有表：營收/財報金額存「千元」（FinMind 給「元」→ /1000）。
年月/年度存民國（與 TWSE 爬蟲一致）。
"""

import httpx
from loguru import logger

from config import settings
from pipeline.writer import DataWriter

API = "https://api.finmindtrade.com/api/v4/data"

# FinMind 財報 type → 我們的欄位
FIN_MAP = {
    "Revenue": "revenue",
    "GrossProfit": "gross_profit",
    "OperatingIncome": "op_income",
    "PreTaxIncome": "pretax_income",
    "IncomeAfterTaxes": "net_income",
    "EPS": "eps",
}


async def _fetch(dataset: str, stock_id: str, start_date: str) -> list:
    params = {"dataset": dataset, "data_id": stock_id, "start_date": start_date}
    if settings.finmind_token:
        params["token"] = settings.finmind_token
    async with httpx.AsyncClient(timeout=40, verify=False) as c:
        r = await c.get(API, params=params)
        r.raise_for_status()
        d = r.json()
        if d.get("status") != 200:
            raise RuntimeError(f"FinMind {dataset}: {d.get('msg')}")
        return d.get("data", [])


def _q_from_date(date_str: str) -> tuple[int, int] | None:
    """'2026-03-31' → (year, quarter)。"""
    try:
        y, m, _ = date_str.split("-")
        q = {"03": 1, "06": 2, "09": 3, "12": 4}.get(m)
        return (int(y), q) if q else None
    except ValueError:
        return None


def _roc_year(西元: int) -> str:
    return str(西元 - 1911)


async def fetch_revenue(stock_id: str, start: str) -> int:
    rows = await _fetch("TaiwanStockMonthRevenue", stock_id, start)
    rows.sort(key=lambda r: (r["revenue_year"], r["revenue_month"]))
    records = []
    by_ym: dict[tuple, int] = {}
    for r in rows:
        by_ym[(r["revenue_year"], r["revenue_month"])] = int(r["revenue"])
    for r in rows:
        y, m = r["revenue_year"], r["revenue_month"]
        rev = int(r["revenue"])
        prev_m = by_ym.get((y, m - 1) if m > 1 else (y - 1, 12))
        prev_y = by_ym.get((y - 1, m))
        records.append({
            "stock_id": stock_id,
            "year_month": f"{_roc_year(y):>3}{m:02d}".replace(" ", "0"),
            "revenue": rev // 1000,  # 元 → 千元
            "mom_pct": round((rev - prev_m) / prev_m * 100, 2) if prev_m else None,
            "yoy_pct": round((rev - prev_y) / prev_y * 100, 2) if prev_y else None,
            "cum_revenue": None,
            "cum_yoy_pct": None,
        })
    return await DataWriter.write_monthly_revenue(records)


async def fetch_financials(stock_id: str, start: str) -> int:
    rows = await _fetch("TaiwanStockFinancialStatements", stock_id, start)
    # 長表 → 以 date 聚合 {type: value}
    by_date: dict[str, dict] = {}
    for r in rows:
        t = r.get("type")
        if t in FIN_MAP:
            by_date.setdefault(r["date"], {})[FIN_MAP[t]] = r.get("value")
    records = []
    for date_str, vals in by_date.items():
        yq = _q_from_date(date_str)
        if not yq:
            continue
        y, q = yq
        records.append({
            "stock_id": stock_id, "year": y, "quarter": q,
            "revenue": _k(vals.get("revenue")),
            "gross_profit": _k(vals.get("gross_profit")),
            "op_income": _k(vals.get("op_income")),
            "pretax_income": _k(vals.get("pretax_income")),
            "net_income": _k(vals.get("net_income")),
            "eps": round(vals["eps"], 2) if vals.get("eps") is not None else None,
        })
    return await DataWriter.write_financials(records)


async def fetch_dividends(stock_id: str, start: str) -> int:
    rows = await _fetch("TaiwanStockDividend", stock_id, start)
    dedup: dict[tuple, dict] = {}
    for r in rows:
        year_raw = str(r.get("year", ""))
        # '106年' or '114年第4季'
        roc = "".join(ch for ch in year_raw.split("年")[0] if ch.isdigit())
        if not roc:
            continue
        period = "1"
        if "第" in year_raw and "季" in year_raw:
            period = "".join(ch for ch in year_raw.split("第")[1].split("季")[0] if ch.isdigit()) or "1"
        cash = (r.get("CashEarningsDistribution") or 0) + (r.get("CashStatutorySurplus") or 0)
        stock = (r.get("StockEarningsDistribution") or 0) + (r.get("StockStatutorySurplus") or 0)
        dedup[(roc, period)] = {
            "stock_id": stock_id, "dividend_year": roc, "period": period,
            "cash_dividend": round(cash, 4), "stock_dividend": round(stock, 4),
        }
    return await DataWriter.write_dividends(list(dedup.values()))


def _k(v) -> int | None:
    """元 → 千元。"""
    return int(v / 1000) if v is not None else None


async def fetch_stock_history(stock_id: str, start: str = "2019-01-01") -> dict:
    """補單一股票的多年歷史。回各資料筆數。"""
    out = {}
    for name, fn in (("revenue", fetch_revenue), ("financials", fetch_financials), ("dividends", fetch_dividends)):
        try:
            out[name] = await fn(stock_id, start)
        except Exception as e:
            logger.warning(f"[FinMind] {stock_id} {name} 失敗: {e}")
            out[name] = 0
    logger.info(f"[FinMind] {stock_id} 歷史: {out}")
    return out
