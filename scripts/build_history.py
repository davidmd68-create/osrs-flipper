"""Build data/summary.json: a year of OSRS Wiki price history, summarised per item.

Runs daily in GitHub Actions. For every item that trades at least MIN_VOL times a day it fetches:
  - 24h timeseries (up to 365 daily points)  -> 7/30/365-day trends, year low/high, volatility
  - 6h timeseries (up to 365 points, ~90 days) -> overnight track record

Output: {"t": unix_time, "d": {item_id: [t7, t30, t365, lo365, hi365, vol30, on_median, on_winrate, on_nights, avgvol30]}}
"""
import json, os, statistics, sys, time, urllib.request
from datetime import datetime, timezone

API = "https://prices.runescape.wiki/api/v1/osrs/"
UA = "osrs-flipper daily history (github.com/davidmd68-create/osrs-flipper)"
MIN_VOL = 10
PAUSE = 0.12


def get(path, tries=4):
    for k in range(tries):
        try:
            req = urllib.request.Request(API + path, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.load(r)
        except Exception as e:  # noqa: BLE001
            if k == tries - 1:
                print("failed", path, e, file=sys.stderr)
                return None
            time.sleep(2 * (k + 1))


def tax(p):
    return 0 if p < 50 else min(int(p * 0.02), 5_000_000)


def mid(pt):
    h, l = pt.get("avgHighPrice"), pt.get("avgLowPrice")
    if h and l:
        return (h + l) / 2
    return h or l


def chg(series, days):
    """Average of the last 3 days vs the average of 3 days around `days` ago."""
    if len(series) < days + 3:
        return None
    now = statistics.mean(series[-3:])
    then = statistics.mean(series[-days - 3:-days])
    return round(now / then - 1, 4) if then else None


def daily_stats(pts):
    pts = [p for p in pts if mid(p)]
    if len(pts) < 10:
        return None
    m = [mid(p) for p in pts]
    rets = [m[i] / m[i - 1] - 1 for i in range(max(1, len(m) - 30), len(m)) if m[i - 1]]
    vols = [(p.get("highPriceVolume") or 0) + (p.get("lowPriceVolume") or 0) for p in pts[-30:]]
    t365 = round(m[-1] / m[0] - 1, 4) if m[0] else None
    return [chg(m, 7), chg(m, 30), t365, round(min(m)), round(max(m)),
            round(statistics.pstdev(rets), 4) if len(rets) > 2 else None, round(statistics.mean(vols))]


def overnight(pts):
    """Buy at the night's average low (6pm-6am Central = 00:00-12:00 UTC), sell at the morning's
    average high (6am-noon Central = 12:00-18:00 UTC), after GE tax."""
    by = {}
    for p in pts:
        dt = datetime.fromtimestamp(p["timestamp"], tz=timezone.utc)
        by.setdefault(dt.date(), {})[dt.hour] = p
    res = []
    for day in sorted(by):
        b = by[day]
        lows = [b[h]["avgLowPrice"] for h in (0, 6) if h in b and b[h].get("avgLowPrice")]
        sell = b.get(12, {}).get("avgHighPrice")
        if lows and sell:
            buy = statistics.mean(lows)
            res.append((sell - tax(sell)) / buy - 1)
    if len(res) < 5:
        return [None, None, len(res)]
    return [round(statistics.median(res), 4), round(sum(r > 0 for r in res) / len(res), 3), len(res)]


def main():
    day = get("24h")
    if not day:
        sys.exit("could not load 24h prices")
    ids = [int(i) for i, v in day["data"].items()
           if (v.get("highPriceVolume") or 0) + (v.get("lowPriceVolume") or 0) >= MIN_VOL]
    limit = int(os.environ.get("ITEM_LIMIT", "0"))
    if limit:
        ids = ids[:limit]
    print("items:", len(ids))
    out = {}
    for n, i in enumerate(ids, 1):
        d = get(f"timeseries?id={i}&timestep=24h")
        time.sleep(PAUSE)
        h = get(f"timeseries?id={i}&timestep=6h")
        time.sleep(PAUSE)
        ds = daily_stats(d["data"]) if d else None
        if not ds:
            continue
        on = overnight(h["data"]) if h else [None, None, 0]
        t7, t30, t365, lo, hi, vol, av = ds
        out[str(i)] = [t7, t30, t365, lo, hi, vol, on[0], on[1], on[2], av]
        if n % 250 == 0:
            print(n, "done")
    os.makedirs("data", exist_ok=True)
    with open("data/summary.json", "w") as f:
        json.dump({"t": int(time.time()), "n": len(out), "d": out}, f, separators=(",", ":"))
    print("wrote", len(out), "items")


if __name__ == "__main__":
    main()
