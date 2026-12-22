"""소식 추적용 일별 종가를 한 번에 받는다 (기획서 §3-1).

대상: index.json의 us_stock · intl_stock · kr_stock + 기준 지수(SPY, 069500.KS).
출처는 fetch_data.py와 같다(yfinance, 수정주가). 끝나지 않은 날의 봉은 fetch_data.py의
drop_unfinished_bar를 그대로 써서 뺀다.

기획서는 period="6mo"였지만 시장 대비(β)에 250거래일이 필요해 "2y"로 받는다. 요청은 여전히 묶음 한 번이다.

실행: python scripts/catalyst/fetch_prices.py --out scripts/catalyst/out/prices.json
"""

from __future__ import annotations

import argparse
import json
import math
import sys
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd
import yfinance as yf

ROOT_DIR = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT_DIR / "scripts"))

from fetch_data import drop_unfinished_bar  # noqa: E402

BENCHMARKS = ["SPY", "069500.KS"]
CATEGORIES = {"us_stock", "intl_stock", "kr_stock"}


def market_tz(symbol: str) -> str:
    if symbol.endswith(".KS") or symbol.endswith(".KQ"):
        return "Asia/Seoul"
    if symbol.endswith(".T"):
        return "Asia/Tokyo"
    return "America/New_York"


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", required=True)
    parser.add_argument("--period", default="2y")
    args = parser.parse_args()

    index = json.loads((ROOT_DIR / "public" / "data" / "index.json").read_text(encoding="utf-8"))
    symbols = [t["ticker"] for t in index["tickers"] if t["category"] in CATEGORIES]
    symbols += [b for b in BENCHMARKS if b not in symbols]

    now = datetime.now(timezone.utc)
    frame = yf.download(symbols, period=args.period, interval="1d", auto_adjust=True, progress=False, threads=True, group_by="ticker")

    series: dict[str, list[list]] = {}
    missing: list[str] = []
    for symbol in symbols:
        try:
            closes = frame[symbol]["Close"].dropna()
        except KeyError:
            missing.append(symbol)
            continue
        if closes.empty:
            missing.append(symbol)
            continue
        history = closes.to_frame()
        history.index = pd.DatetimeIndex(history.index).tz_localize(None).tz_localize(market_tz(symbol))
        history = drop_unfinished_bar(symbol, history, now)
        rows = []
        for stamp, value in history["Close"].items():
            price = float(value)
            if math.isfinite(price) and price > 0:
                rows.append([stamp.date().isoformat(), round(price, 6)])
        if len(rows) < 2:
            missing.append(symbol)
            continue
        series[symbol] = rows

    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps({"fetchedAt": now.isoformat(timespec="seconds"), "source": "Yahoo Finance (yfinance, 수정주가)", "missing": missing, "series": series}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    last = {m: max((rows[-1][0] for s, rows in series.items() if market_tz(s) == m), default=None) for m in ("America/New_York", "Asia/Seoul", "Asia/Tokyo")}
    print(f"[prices] {len(series)}/{len(symbols)}종목, 마지막 봉 {last}, 빠짐 {missing}")
    if len(series) < len(symbols) * 0.8:
        raise SystemExit("가격을 받지 못한 종목이 20%를 넘는다")


if __name__ == "__main__":
    main()
