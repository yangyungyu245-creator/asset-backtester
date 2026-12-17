"""Download market data from yfinance into static JSON files."""

from __future__ import annotations

import argparse
import json
import math
import time
from datetime import datetime, time as clock, timedelta, timezone
from pathlib import Path
from typing import Any, Iterable

import pandas as pd
import yfinance as yf
from tqdm import tqdm

ROOT_DIR = Path(__file__).resolve().parents[1]
SCRIPTS_DIR = ROOT_DIR / "scripts"
DATA_DIR = ROOT_DIR / "public" / "data"
TICKERS_PATH = SCRIPTS_DIR / "tickers.json"
FX_SYMBOL = "KRW=X"
FX_SERIES = {
    "usdkrw": {
        "from": "USD",
        "to": "KRW",
        "file": "_fx_usdkrw.json",
        "candidates": ["KRW=X", "USDKRW=X"],
    },
    "jpykrw": {
        "from": "JPY",
        "to": "KRW",
        "file": "_fx_jpykrw.json",
        "candidates": ["JPYKRW=X", "KRWJPY=X"],
    },
    "eurkrw": {
        "from": "EUR",
        "to": "KRW",
        "file": "_fx_eurkrw.json",
        "candidates": ["EURKRW=X", "KRWEUR=X"],
    },
}

STAGE_ORDER = {
    "pilot": ["pilot"],
    "expanded": ["pilot", "expanded"],
    "full": ["pilot", "expanded", "full", "phase9", "community"],
    "phase9": ["phase9"],
}


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Fetch yfinance data as static JSON.")
    parser.add_argument(
        "--stage",
        choices=["pilot", "expanded", "full", "phase9"],
        default="pilot",
        help="Ticker stage to fetch. Later stages include earlier stages.",
    )
    parser.add_argument("--ticker", help="Fetch a single ticker symbol.")
    parser.add_argument("--fx-only", action="store_true", help="Fetch USD/KRW FX only.")
    parser.add_argument("--force", action="store_true", help="Overwrite existing ticker files.")
    return parser.parse_args()


def load_ticker_config() -> dict[str, list[dict[str, str]]]:
    with TICKERS_PATH.open("r", encoding="utf-8") as file:
        return json.load(file)


def stage_tickers(stage: str) -> list[dict[str, str]]:
    config = load_ticker_config()
    tickers: list[dict[str, str]] = []
    seen: set[str] = set()
    for stage_name in STAGE_ORDER[stage]:
        for item in config.get(stage_name, []):
            symbol = item["ticker"].upper()
            if symbol not in seen:
                seen.add(symbol)
                tickers.append(item)
    return tickers


def single_ticker(symbol: str) -> dict[str, str]:
    config = load_ticker_config()
    for items in config.values():
        for item in items:
            if item["ticker"].upper() == symbol.upper():
                return item
    return {"ticker": symbol.upper(), "name_ko": symbol.upper(), "category": "custom"}


def json_dump(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as file:
        json.dump(payload, file, ensure_ascii=False, separators=(",", ":"))


def safe_float(value: Any, digits: int = 4) -> float | None:
    if value is None:
        return None
    try:
        numeric = float(value)
    except (TypeError, ValueError):
        return None
    if math.isnan(numeric) or math.isinf(numeric):
        return None
    return round(numeric, digits)


PRICE_SIGNIFICANT_DIGITS = 6


def price_value(value: Any, currency: str) -> float | int | None:
    """수정주가를 유효숫자 6자리로 저장한다.

    예전에는 소수 둘째 자리(원화는 정수)로 반올림했다. 수정주가는 분할·배당을 거슬러 올라가며 작아지기 때문에
    오래된 구간에서 0.00이 되거나(WMT 1973년, DOGE 2017~2020년) 0.04처럼 한 자리만 남아 수익률이 크게 틀어졌다.
    유효숫자로 자르면 가격 크기와 상관없이 상대 오차가 100만분의 1 수준으로 일정하다.
    """
    numeric = safe_float(value, 12)
    if numeric is None:
        return None
    if numeric == 0:
        return 0
    digits = PRICE_SIGNIFICANT_DIGITS - int(math.floor(math.log10(abs(numeric)))) - 1
    rounded = round(numeric, digits)
    if currency == "KRW" and digits <= 0:
        return int(rounded)
    return rounded


SPIKE_RATIO = 2.5
SPIKE_REVERT_TOLERANCE = 0.3


def clean_prices(symbol: str, rows: list[list[Any]]) -> tuple[list[list[Any]], list[str]]:
    """야후 원천 데이터의 알려진 오류를 걸러낸다. 무엇을 했는지는 notes로 돌려준다(파일에 기록).

    1) 0 이하 가격: 야후의 수정주가가 음수로 나오는 구간이 있다(SK하이닉스 2000~2002년 — 2003년 감자 이전).
       음수 가격으로는 수익률을 정의할 수 없으므로, 마지막 0 이하 가격 다음 날부터만 쓴다.
    2) 하루짜리 튐: 하루 만에 2.5배 넘게 움직였다가 다음 날 원래 수준(±30%)으로 돌아오면 입력 오류로 보고
       전날 가격으로 바꾼다(MARA 2012-09-10: 104 → 30.16 → 104). 분할·급등처럼 유지되는 변화는 건드리지 않는다.
    """
    notes: list[str] = []
    last_bad = -1
    for index, (_, price) in enumerate(rows):
        if price is None or price <= 0:
            last_bad = index
    if last_bad >= 0:
        dropped = last_bad + 1
        notes.append(f"0 이하 수정주가 때문에 {rows[last_bad][0]} 이전 {dropped}일을 제외")
        rows = rows[last_bad + 1 :]

    fixed = 0
    for index in range(1, len(rows) - 1):
        before, current, after = rows[index - 1][1], rows[index][1], rows[index + 1][1]
        ratio = current / before
        if (ratio > SPIKE_RATIO or ratio < 1 / SPIKE_RATIO) and abs(after / before - 1) <= SPIKE_REVERT_TOLERANCE:
            rows[index] = [rows[index][0], before]
            fixed += 1
    if fixed:
        notes.append(f"하루 만에 되돌아온 튐 {fixed}건을 전날 가격으로 대체")
    for note in notes:
        print(f"[clean] {symbol}: {note}")
    return rows, notes


def date_string(value: Any) -> str | None:
    if value is None:
        return None
    if isinstance(value, (int, float)):
        if value <= 0:
            return None
        return datetime.fromtimestamp(value, tz=timezone.utc).date().isoformat()
    # 야후의 일별 시세는 "거래소 현지 자정"(예: 2026-11-30 00:00+09:00)으로 온다. 이것을 UTC로 바꾸면
    # 한국·일본 종목은 전날(11-29 15:00Z)이 되어 날짜가 하루씩 앞당겨진다. 시간대가 붙은 값은 현지 날짜를 그대로 쓴다.
    parsed = pd.to_datetime(value, errors="coerce")
    if pd.isna(parsed):
        return None
    return parsed.date().isoformat()


CORRECTIONS_PATH = Path(__file__).resolve().parent / "price_corrections.json"
CORRECTION_MIN_CHANGE = 0.03


def load_corrections() -> dict[str, list[dict[str, Any]]]:
    if not CORRECTIONS_PATH.exists():
        return {}
    with CORRECTIONS_PATH.open("r", encoding="utf-8") as file:
        raw = json.load(file)
    return {key: value for key, value in raw.items() if isinstance(value, list)}


def apply_corrections(
    symbol: str,
    rows: list[list[Any]],
    history: pd.DataFrame,
    currency: str,
    rules: list[dict[str, Any]],
) -> tuple[list[list[Any]], list[str], set[str]]:
    """price_corrections.json의 종목별 규칙을 적용한다. (가격, 기록, 뺄 배당 날짜)를 돌려준다.

    자동 규칙(clean_prices)으로는 구분할 수 없는 오류 — 분할·감자·분사가 잘못 반영된 구간 — 를 다룬다.
    - scale_days: 지정한 날짜의 가격에 factor를 곱한다. 그날이 실제로 튀어 있을 때만.
    - rebase_before: date 직전 가격 ÷ date 가격이 prev_over_next가 되도록 date 이전 전체를 같은 비율로 옮긴다.
    - rebuild_before: date 이전을 야후 종가와 배당으로 다시 계산한 뒤 rebase_before처럼 맞춘다
      (수정주가의 배당 조정 자체가 틀린 경우).
    - drop_dividends: 현금 배당이 아닌 기록(분사 가치)을 배당 목록에서 뺀다.
    보정 폭이 3% 미만이면 원천이 고쳐진 것으로 보고 건너뛴다.
    """
    notes: list[str] = []
    dropped_dividends: set[str] = set()
    rows = [list(row) for row in rows]
    index_of = {row[0]: position for position, row in enumerate(rows)}

    def rescale(start: int, stop: int, factor: float) -> None:
        for position in range(start, stop):
            rows[position][1] = price_value(rows[position][1] * factor, currency)

    for rule in rules:
        kind = rule.get("type")
        if kind == "drop_dividends":
            dropped_dividends.update(rule.get("dates", []))
            notes.append(f"배당 기록 제외 {', '.join(rule.get('dates', []))}: {rule.get('reason', '')}")
            continue
        if kind == "scale_days":
            fixed = []
            for day in rule.get("dates", []):
                position = index_of.get(day)
                if position is None or position == 0:
                    continue
                ratio = rows[position][1] / rows[position - 1][1]
                if 0.75 < ratio < 1.33:
                    continue
                rescale(position, position + 1, float(rule["factor"]))
                fixed.append(day)
            if fixed:
                notes.append(f"{', '.join(fixed)} 가격 보정: {rule.get('reason', '')}")
            continue
        if kind in ("rebase_before", "rebuild_before"):
            day = rule["date"]
            position = index_of.get(day)
            if position is None or position == 0:
                print(f"[warn] {symbol}: 보정 기준일 {day}이 데이터에 없어 건너뜀")
                continue
            target = float(rule["prev_over_next"])
            current = rows[position - 1][1] / rows[position][1]
            if abs(target / current - 1) < CORRECTION_MIN_CHANGE:
                print(f"[clean] {symbol}: {day} 보정 불필요(원천이 이미 맞음)")
                continue
            if kind == "rebuild_before":
                frame = history.reset_index()
                closes: dict[str, float] = {}
                payouts: dict[str, float] = {}
                for _, record in frame.iterrows():
                    record_day = date_string(record.get("Date"))
                    close = safe_float(record.get("Close"), 8)
                    if record_day is None or close is None or close <= 0:
                        continue
                    closes[record_day] = close
                    payout = safe_float(record.get("Dividends"), 8)
                    if payout:
                        payouts[record_day] = payout
                close_to_real = float(rule.get("close_to_real", 1))
                dividend_to_real = float(rule.get("dividend_to_real", 1))
                factor = 1.0
                for cursor in range(position - 1, -1, -1):
                    cursor_day = rows[cursor][0]
                    close = closes.get(cursor_day)
                    if close is None:
                        continue
                    rows[cursor][1] = close * factor
                    payout = payouts.get(cursor_day)
                    if payout and cursor > 0:
                        previous_close = closes.get(rows[cursor - 1][0])
                        if previous_close:
                            cut = payout * dividend_to_real / (previous_close * close_to_real)
                            if 0 < cut < 0.5:
                                factor *= 1 - cut
                current = rows[position - 1][1] / rows[position][1]
            rescale(0, position, target / current)
            notes.append(f"{day} 이전 가격 재조정: {rule.get('reason', '')}")
            continue
        print(f"[warn] {symbol}: 알 수 없는 보정 규칙 {kind}")

    for note in notes:
        print(f"[clean] {symbol}: {note[:80]}")
    return rows, notes, dropped_dividends


def history_prices(history: pd.DataFrame, currency: str = "USD") -> list[list[Any]]:
    rows: list[list[Any]] = []
    if history.empty:
        return rows

    clean_history = history.reset_index()
    for _, row in clean_history.iterrows():
        adj_close = price_value(row.get("Adj Close", row.get("Close")), currency)
        day = date_string(row.get("Date"))
        if day is None or adj_close is None:
            continue
        rows.append([day, adj_close])
    return rows


# 거래소 시간대별 정규장 마감 시각(현지). 여기 없는 시간대(암호화폐 UTC, 환율 Europe/London)는 하루가 다 지나야 끝난 것으로 본다.
MARKET_CLOSE = {
    "America/New_York": clock(16, 0),
    "Asia/Seoul": clock(15, 30),
    "Asia/Tokyo": clock(15, 30),
}
# 마감 동시호가와 야후의 시세 지연(약 20분)이 지나야 종가로 믿는다.
CLOSE_BUFFER = timedelta(minutes=30)


def drop_unfinished_bar(symbol: str, history: pd.DataFrame, now: datetime | None = None) -> pd.DataFrame:
    """아직 끝나지 않은 날의 봉을 뺀다.

    야후는 장중에도 그날 봉을 "지금 가격"으로 채워 준다. 이 작업은 예약 시각보다 몇 시간씩 늦게 돌기도 해서
    그대로 저장하면 종가가 아닌 값이 종가로 남는다(2026-12-14: 암호화폐 5종과 환율).
    """
    if history.empty:
        return history
    now = now or datetime.now(timezone.utc)
    index = pd.DatetimeIndex(history.index)
    if index.tz is None:
        index = index.tz_localize("UTC")
    close = MARKET_CLOSE.get(str(index.tz))

    def finished(stamp: pd.Timestamp) -> bool:
        day = stamp.date() if close else stamp.date() + timedelta(days=1)
        end = pd.Timestamp(datetime.combine(day, close or clock(0, 0))).tz_localize(index.tz)
        return now >= end + CLOSE_BUFFER

    keep = len(index)
    while keep > 0 and not finished(index[keep - 1]):
        keep -= 1
    if keep < len(index):
        dropped = ", ".join(stamp.date().isoformat() for stamp in index[keep:])
        print(f"[clean] {symbol}: 끝나지 않은 날 제외 {dropped}")
    return history.iloc[:keep]


def dividend_rows(dividends: pd.Series) -> list[list[Any]]:
    rows: list[list[Any]] = []
    if dividends.empty:
        return rows

    for index, amount in dividends.items():
        day = date_string(index)
        value = safe_float(amount)
        if day is None or value is None or value == 0:
            continue
        rows.append([day, value])
    return rows


def retry(operation_name: str, callback: Any, max_attempts: int = 3) -> Any:
    delays = [1, 3, 9]
    last_error: Exception | None = None
    for attempt in range(max_attempts):
        try:
            return callback()
        except Exception as error:  # noqa: BLE001 - keep ticker-level collection alive.
            last_error = error
            if attempt < max_attempts - 1:
                time.sleep(delays[attempt])
    raise RuntimeError(f"{operation_name} failed after {max_attempts} attempts") from last_error


def get_info(ticker: yf.Ticker) -> dict[str, Any]:
    def load() -> dict[str, Any]:
        try:
            return ticker.get_info()
        except AttributeError:
            return ticker.info

    try:
        info = retry("info", load)
        return info if isinstance(info, dict) else {}
    except Exception as error:  # noqa: BLE001
        print(f"[warn] info fetch failed: {error}")
        return {}


def infer_exchange(symbol: str, info: dict[str, Any]) -> str:
    exchange = info.get("exchange") or info.get("fullExchangeName")
    if isinstance(exchange, str) and exchange:
        return exchange
    if symbol.endswith(".KS"):
        return "KSC"
    if symbol.endswith(".KQ"):
        return "KOE"
    return "NASDAQ"


def infer_currency(symbol: str, info: dict[str, Any]) -> str:
    currency = info.get("currency")
    if isinstance(currency, str) and currency:
        return currency
    if symbol.endswith(".KS") or symbol.endswith(".KQ"):
        return "KRW"
    return "USD"


def fetch_ticker(item: dict[str, str]) -> dict[str, Any]:
    symbol = item["ticker"].upper()
    ticker = yf.Ticker(symbol)
    info = get_info(ticker)
    currency = infer_currency(symbol, info)
    history = retry(
        f"{symbol} history",
        lambda: ticker.history(period="max", auto_adjust=False, actions=True),
    )
    history = drop_unfinished_bar(symbol, history)
    prices, quality_notes = clean_prices(symbol, history_prices(history, currency))
    dropped_dividends: set[str] = set()
    rules = load_corrections().get(symbol, [])
    if rules and prices:
        prices, correction_notes, dropped_dividends = apply_corrections(symbol, prices, history, currency, rules)
        quality_notes = quality_notes + correction_notes
    if not prices:
        raise RuntimeError(f"{symbol} has no price rows")
    if any(price <= 0 for _, price in prices):
        raise RuntimeError(f"{symbol} still has non-positive prices after cleaning")

    dividends = retry(f"{symbol} dividends", lambda: ticker.dividends)
    dividend_data = [row for row in dividend_rows(dividends) if row[0] not in dropped_dividends]

    data_start = prices[0][0]
    data_end = prices[-1][0]
    first_trade_ms = info.get("firstTradeDateMilliseconds")
    ipo_date = date_string(info.get("firstTradeDateEpochUtc"))
    if ipo_date is None and isinstance(first_trade_ms, (int, float)):
        ipo_date = date_string(first_trade_ms / 1000)
    ipo_date = ipo_date or date_string(info.get("firstTradeDate")) or data_start

    payload = {
        "ticker": symbol,
        "name": info.get("longName") or info.get("shortName") or symbol,
        "name_ko": item.get("name_ko", symbol),
        "exchange": infer_exchange(symbol, info),
        "currency": currency,
        "category": item.get("category", "custom"),
        "ipo_date": ipo_date,
        "data_start": data_start,
        "data_end": data_end,
        "price_schema": ["date", "adj_close"],
        "prices": prices,
        "dividends": dividend_data,
    }
    if quality_notes:
        payload["data_quality"] = quality_notes
    json_dump(DATA_DIR / f"{symbol}.json", payload)
    return payload


def fetch_fx_series(series_key: str, config: dict[str, Any]) -> dict[str, Any]:
    best_symbol = config["candidates"][0]
    best_rates: list[list[Any]] = []
    failures: list[str] = []
    for symbol in config["candidates"]:
        try:
            ticker = yf.Ticker(symbol)
            history = retry(
                f"{symbol} FX history",
                lambda: ticker.history(period="max", auto_adjust=False, actions=False),
            )
            history = drop_unfinished_bar(symbol, history)
            rates = history_prices(history, "USD")
            if rates and (not best_rates or rates[0][0] < best_rates[0][0]):
                best_symbol = symbol
                best_rates = rates
        except Exception as error:  # noqa: BLE001
            failures.append(f"{symbol}: {error}")

    rates = best_rates
    if not rates:
        raise RuntimeError(f"USD/KRW FX has no rows. Failures: {failures}")

    payload = {
        "from": config["from"],
        "to": config["to"],
        "source": best_symbol,
        "data_start": rates[0][0],
        "data_end": rates[-1][0],
        "price_schema": ["date", "rate"],
        "rates": rates,
    }
    json_dump(DATA_DIR / config["file"], payload)
    return payload


def fetch_all_fx() -> list[dict[str, Any]]:
    payloads = []
    for key, config in FX_SERIES.items():
        try:
            payloads.append(fetch_fx_series(key, config))
        except Exception as error:  # noqa: BLE001
            print(f"[warn] {key} fetch failed: {error}")
    return payloads


def existing_ticker_payloads() -> Iterable[dict[str, Any]]:
    for path in sorted(DATA_DIR.glob("*.json")):
        if path.name.startswith("_") or path.name == "index.json":
            continue
        try:
            with path.open("r", encoding="utf-8") as file:
                payload = json.load(file)
        except json.JSONDecodeError:
            continue
        if isinstance(payload, dict) and payload.get("ticker"):
            yield payload


def update_index() -> dict[str, Any]:
    tickers = []
    for payload in existing_ticker_payloads():
        tickers.append(
            {
                "ticker": payload.get("ticker"),
                "name": payload.get("name"),
                "name_ko": payload.get("name_ko"),
                "exchange": payload.get("exchange"),
                "currency": payload.get("currency"),
                "category": payload.get("category"),
                "ipo_date": payload.get("ipo_date"),
            }
        )
    tickers.sort(key=lambda item: item["ticker"])
    index = {
        "tickers": tickers,
        "last_updated": datetime.now(timezone.utc).replace(microsecond=0).isoformat(),
    }
    json_dump(DATA_DIR / "index.json", index)
    return index


def collect(
    items: list[dict[str, str]], force: bool = False
) -> tuple[list[str], list[str], list[tuple[str, str]]]:
    successes: list[str] = []
    skipped: list[str] = []
    failures: list[tuple[str, str]] = []
    for item in tqdm(items, desc="Fetching tickers", unit="ticker"):
        symbol = item["ticker"].upper()
        target = DATA_DIR / f"{symbol}.json"
        if target.exists() and not force:
            skipped.append(symbol)
            continue
        try:
            fetch_ticker(item)
            successes.append(symbol)
        except Exception as error:  # noqa: BLE001
            failures.append((symbol, str(error)))
        time.sleep(0.2)
    return successes, skipped, failures


def main() -> None:
    args = parse_args()

    if args.fx_only:
        payloads = fetch_all_fx()
        update_index()
        for fx in payloads:
            print(f"FX {fx['from']}/{fx['to']} source: {fx.get('source')}")
            print(f"FX rows: {len(fx['rates'])}")
        return

    items = [single_ticker(args.ticker)] if args.ticker else stage_tickers(args.stage)
    successes, skipped, failures = collect(items, args.force)

    try:
        for fx in fetch_all_fx():
            print(f"FX {fx['from']}/{fx['to']} source: {fx.get('source')}")
            print(f"FX rows: {len(fx['rates'])}")
    except Exception as error:  # noqa: BLE001
        failures.append((FX_SYMBOL, str(error)))

    index = update_index()
    print(f"Success: {len(successes)}/{len(items)}")
    print(f"Skipped: {len(skipped)}/{len(items)}")
    print(f"Index tickers: {len(index['tickers'])}")
    if failures:
        print("Failures:")
        for symbol, message in failures:
            print(f"- {symbol}: {message}")
        if len(successes) == 0 and len(skipped) == 0:
            raise SystemExit(1)
        print("[warn] Some symbols failed, but available data was updated.")


if __name__ == "__main__":
    main()
