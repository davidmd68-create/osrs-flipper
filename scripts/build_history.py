"""Build data/summary.json: a year of OSRS Wiki price history for every item.

Efficient bulk method: the Wiki's /24h and /6h endpoints return ALL items for one time bucket.
  - 365 daily buckets  (/24h?timestamp=...)  -> 7/30/365-day trends, year low/high, volatility, 30-day sparkline
  - 90 days of 6h buckets (/6h?timestamp=...) -> overnight track record
Raw buckets are kept in .cache/ (saved between runs by GitHub Actions cache), so after the first run
only the few new buckets are downloaded each day.

Output: {"t": unix, "n": items, "d": {id: [t7, t30, t365, lo365, hi365, vol30, on_median, on_winrate, on_nights, avgvol30]},
         "s": {id: [30 daily mid prices]}}
"""
import json, os, statistics, sys, time, urllib.request
from datetime import datetime, timezone

API = "https://prices.runescape.wiki/api/v1/osrs/"
UA = "osrs-flipper daily history (github.com/davidmd68-create/osrs-flipper)"
CACHE = ".cache"
DAYS, ON_DAYS, PAUSE = 365, 90, 0.25


def get(path, tries=4):
    for k in range(tries):
        try:
            req = urllib.request.Request(API + path, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except Exception as e:  # noqa: BLE001
            if k == tries - 1:
                print("failed", path, e, file=sys.stderr)
                return None
            time.sleep(3 * (k + 1))


def bucket(step, ts):
    """Return {id: [avgHigh, avgLow, highVol, lowVol]} for one bucket, from cache or the API."""
    path = f"{CACHE}/{step}/{ts}.json"
    if os.path.exists(path):
        with open(path) as f:
            return json.load(f)
    j = get(f"{step}?timestamp={ts}")
    time.sleep(PAUSE)
    if not j or "data" not in j:
        return None
    out = {i: [v.get("avgHighPrice"), v.get("avgLowPrice"), v.get("highPriceVolume") or 0, v.get("lowPriceVolume") or 0]
           for i, v in j["data"].items()}
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as f:
        json.dump(out, f, separators=(",", ":"))
    return out


def prune(step, keep):
    d = f"{CACHE}/{step}"
    if os.path.isdir(d):
        for fn in os.listdir(d):
            if int(fn.split(".")[0]) not in keep:
                os.remove(os.path.join(d, fn))


def tax(p):
    return 0 if p < 50 else min(int(p * 0.02), 5_000_000)


def mid(v):
    h, l = v[0], v[1]
    return (h + l) / 2 if h and l else (h or l)


def chg(m, days):
    if len(m) < days + 3:
        return None
    now, then = statistics.mean(m[-3:]), statistics.mean(m[-days - 3:-days])
    return round(now / then - 1, 4) if then else None


def main():
    now = int(time.time())
    today = now - now % 86400
    d_ts = [today - 86400 * k for k in range(DAYS, 0, -1)]          # complete days, oldest first
    six = now - now % 21600
    s_ts = [six - 21600 * k for k in range(ON_DAYS * 4, 0, -1)]      # complete 6h buckets
    prune("24h", set(d_ts)); prune("6h", set(s_ts))

    days = []
    for n, ts in enumerate(d_ts, 1):
        b = bucket("24h", ts)
        if b is not None:
            days.append((ts, b))
        if n % 50 == 0:
            print("24h", n, "/", len(d_ts))
    sixes = []
    for n, ts in enumerate(s_ts, 1):
        b = bucket("6h", ts)
        if b is not None:
            sixes.append((ts, b))
        if n % 60 == 0:
            print("6h", n, "/", len(s_ts))
    print("buckets:", len(days), "daily,", len(sixes), "6h")
    if len(days) < 30:
        sys.exit("not enough history downloaded")

    # per-item daily series
    series = {}
    for ts, b in days:
        for i, v in b.items():
            p = mid(v)
            if p:
                series.setdefault(i, []).append((p, v[2] + v[3]))

    # overnight: buy at avg low over 00-12 UTC (6pm-6am Central), sell at avg high 12-18 UTC (6am-noon Central)
    nights = {}
    by_day = {}
    for ts, b in sixes:
        dt = datetime.fromtimestamp(ts, tz=timezone.utc)
        by_day.setdefault(dt.date(), {})[dt.hour] = b
    for day, hb in by_day.items():
        if 12 not in hb:
            continue
        for i, v in hb[12].items():
            sell = v[0]
            lows = [hb[h][i][1] for h in (0, 6) if h in hb and i in hb[h] and hb[h][i][1]]
            if sell and lows:
                nights.setdefault(i, []).append((sell - tax(sell)) / statistics.mean(lows) - 1)

    out, spark = {}, {}
    for i, s in series.items():
        if len(s) < 10:
            continue
        m = [p for p, _ in s]
        vols = [v for _, v in s[-30:]]
        if statistics.mean(vols) < 3:
            continue
        rets = [m[k] / m[k - 1] - 1 for k in range(max(1, len(m) - 30), len(m))]
        nt = nights.get(i, [])
        on = [round(statistics.median(nt), 4), round(sum(r > 0 for r in nt) / len(nt), 3), len(nt)] if len(nt) >= 5 else [None, None, len(nt)]
        out[i] = [chg(m, 7), chg(m, 30), round(m[-1] / m[0] - 1, 4), round(min(m)), round(max(m)),
                  round(statistics.pstdev(rets), 4) if len(rets) > 2 else None, on[0], on[1], on[2], round(statistics.mean(vols))]
        spark[i] = [round(p) for p in m[-30:]]
    os.makedirs("data", exist_ok=True)
    with open("data/summary.json", "w") as f:
        json.dump({"t": now, "n": len(out), "days": len(days), "d": out, "s": spark}, f, separators=(",", ":"))
    print("wrote", len(out), "items")


if __name__ == "__main__":
    main()
