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
    mp = get("mapping") or []
    limits = {str(x["id"]): x["limit"] for x in mp if x.get("limit")}
    fp, fpn, bt = self_check(days, sixes, limits)
    print("measured fill/profit rates:", fp, fpn, "backtest nights:", len(bt))
    btsum = None
    if bt:
        rois = [p / i for _, i, p in bt]
        btsum = {"nights": len(bt), "avg": round(statistics.mean(rois), 4), "win": round(sum(r > 0 for r in rois) / len(rois), 3),
                 "total": sum(p for *_, p in bt), "last": bt[-14:]}
    write_calibration(fp, fpn, bt)
    with open("data/summary.json", "w") as f:
        json.dump({"t": now, "n": len(out), "days": len(days), "fp": fp, "fpn": fpn, "bt": btsum,
                   "d": out, "s": spark}, f, separators=(",", ":"))
    print("wrote", len(out), "items")


# ---------- self-check: how did each confidence level actually do? ----------
SHARE, PER_ITEM, BT_BUDGET, BT_SLOTS = 0.15, 1_250_000, 10_000_000, 8
PRIOR = {"H": 0.85, "M": 0.55, "L": 0.30}


def conf(q, win, stab, vol):
    pct = q / win
    if pct <= .05 and stab < .04 and vol >= 1000:
        return "H"
    if pct <= .15 and stab < .08:
        return "M"
    return "L"


def self_check(days, sixes, limits):
    """Replay the plan rule on each of the last ~90 nights and score what really happened.
    Buy offer = yesterday's avg low + 1, sell target = yesterday's avg high - 1 (same rule as the site).
    Filled if the night's (6pm-6am Central) average low reached our offer; share of night volume caps the fill.
    Sold at the lower of the target and the morning (6am-noon Central) average high, after tax."""
    dmap = dict(days)
    by_day = {}
    for ts, b in sixes:
        dt = datetime.fromtimestamp(ts, tz=timezone.utc)
        by_day.setdefault(dt.date(), {})[dt.hour] = b
    score = {"H": [], "M": [], "L": []}
    nights = []
    for day in sorted(by_day):
        hb = by_day[day]
        if 12 not in hb or not (0 in hb or 6 in hb):
            continue
        d0 = int(datetime(day.year, day.month, day.day, tzinfo=timezone.utc).timestamp())
        prev, prev2 = dmap.get(d0 - 86400), dmap.get(d0 - 2 * 86400)
        if not prev:
            continue
        cands = []
        for i, v in prev.items():
            hi, lo, hv, lv = v
            if not hi or not lo:
                continue
            b, s = lo + 1, hi - 1
            m = s - b - tax(s)
            if m <= 0 or not (.005 <= m / b <= .35) or hv + lv < 150:
                continue
            win = min(hv, lv) * 8 / 24
            if win < 1:
                continue
            q = min(limits.get(i, 10**9), int(win * SHARE), int(PER_ITEM // b))
            if q < 1:
                continue
            p2 = prev2.get(i) if prev2 else None
            stab = abs(hi / p2[0] - 1) if p2 and p2[0] else .05
            c = conf(q, win, stab, hv + lv)
            lows = [hb[h][i][1] for h in (0, 6) if h in hb and i in hb[h] and hb[h][i][1]]
            nvol = sum(hb[h][i][3] for h in (0, 6) if h in hb and i in hb[h])
            fq = min(1.0, nvol * .25 / q) if lows and min(lows) <= b else 0.0
            mo = hb[12].get(i)
            if fq and mo and mo[0]:
                sp = min(s, mo[0])
                ratio = max(-1.0, min(1.0, (sp - tax(sp) - b) / m))
            else:
                sp, ratio = None, 0.0
            real = fq * ratio
            score[c].append(real)
            cands.append((q * m * PRIOR[c], c, q, b, m, real))
        nights.append((str(day), cands))
    fp = {c: round(min(.95, max(.02, statistics.mean(v))), 3) if len(v) >= 50 else PRIOR[c] for c, v in score.items()}
    n = {c: len(v) for c, v in score.items()}
    # backtest a 10M Balanced plan with the measured rates
    bt = []
    for day, cands in nights[-60:]:
        ranked = sorted(cands, key=lambda x: x[2] * x[4] * fp[x[1]], reverse=True)
        left, inv, prof, k = BT_BUDGET, 0, 0, 0
        for _, c, q, b, m, real in ranked:
            if k >= BT_SLOTS:
                break
            qq = min(q, int(left // b))
            if qq < 1 or qq * b < PER_ITEM * .25:
                continue
            left -= qq * b; inv += qq * b; prof += qq * m * real; k += 1
        if inv:
            bt.append([day, int(inv), int(prof)])
    return fp, n, bt


def write_calibration(fp, n, bt):
    path = "data/calibration.json"
    log = []
    if os.path.exists(path):
        with open(path) as f:
            log = json.load(f).get("log", [])
    today = datetime.now(timezone.utc).date().isoformat()
    log = [e for e in log if e["date"] != today] + [{"date": today, "fp": fp, "n": n,
           "bt_avg": round(statistics.mean(p / i for _, i, p in bt), 4) if bt else None}]
    with open(path, "w") as f:
        json.dump({"log": log[-180:]}, f, separators=(",", ":"))


if __name__ == "__main__":
    main()
