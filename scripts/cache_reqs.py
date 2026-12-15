"""Read equipment level requirements straight from the live OSRS game cache (via archive.openrs2.org).

The game stores wield requirements as item params (skill id + level pairs). This is the same data the
game client uses, so it stays correct for new items. Writes data/reqs.json: {item_id: {"attack": 70, ...}}.
"""
import bz2, gzip, json, os, struct, sys, urllib.request

UA = {"User-Agent": "osrs-flipper gear planner (github.com/davidmd68-create/osrs-flipper)"}
SKILLS = ["attack", "defence", "strength", "hitpoints", "ranged", "prayer", "magic", "cooking", "woodcutting", "fletching",
          "fishing", "firemaking", "crafting", "smithing", "mining", "herblore", "agility", "thieving", "slayer", "farming",
          "runecraft", "hunter", "construction", "sailing"]
# (skill param, level param) pairs used by the game for equip requirements
REQ_PARAMS = [(434, 436), (435, 437), (191, 613), (579, 610), (614, 615)]


def get(url, raw=False):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=180) as r:
        b = r.read()
    return b if raw else json.loads(b)


def container(b):
    comp, clen = b[0], struct.unpack(">i", b[1:5])[0]
    if comp == 0:
        return b[5:5 + clen]
    d = b[9:9 + clen]
    return bz2.decompress(b"BZh1" + d) if comp == 1 else gzip.decompress(d)


class R:
    def __init__(s, d): s.d, s.p = d, 0
    def u8(s): v = s.d[s.p]; s.p += 1; return v
    def u16(s): v = struct.unpack(">H", s.d[s.p:s.p + 2])[0]; s.p += 2; return v
    def i32(s): v = struct.unpack(">i", s.d[s.p:s.p + 4])[0]; s.p += 4; return v
    def big(s): return s.i32() & 0x7fffffff if s.d[s.p] & 0x80 else s.u16()


def index_files(d, group):
    r = R(d); fmt = r.u8()
    if fmt >= 6: r.i32()
    flags = r.u8(); sm = r.big if fmt >= 7 else r.u16
    n = sm(); gids, a = [], 0
    for _ in range(n): a += sm(); gids.append(a)
    if flags & 1: r.p += 4 * n
    r.p += 4 * n                       # checksums
    if flags & 8: r.p += 4 * n         # uncompressed checksums
    if flags & 2: r.p += 64 * n        # digests
    if flags & 4: r.p += 8 * n         # lengths
    r.p += 4 * n                       # versions
    counts = [sm() for _ in range(n)]
    for gi, g in enumerate(gids):
        ids, a = [], 0
        for _ in range(counts[gi]): a += sm(); ids.append(a)
        if g == group: return ids
    raise SystemExit("group not in index")


def split(d, n):
    chunks = d[-1]; p = len(d) - 1 - chunks * n * 4
    sizes = []
    for _ in range(chunks):
        s, row = 0, []
        for _ in range(n): s += struct.unpack(">i", d[p:p + 4])[0]; p += 4; row.append(s)
        sizes.append(row)
    out, q = [bytearray() for _ in range(n)], 0
    for c in range(chunks):
        for f in range(n): out[f] += d[q:q + sizes[c][f]]; q += sizes[c][f]
    return out


def params(b):
    """Params (opcode 249) are written last, just before the 0 terminator: find the block that ends exactly there."""
    if not b or b[-1] != 0: return {}
    for p in range(len(b) - 2, -1, -1):
        if b[p] != 249: continue
        try:
            r, out = R(b), {}; r.p = p + 1
            for _ in range(r.u8()):
                s = r.u8()
                if s not in (0, 1): raise ValueError
                k = (r.u8() << 16) | r.u16()
                if s: e = b.index(0, r.p); out[k] = b[r.p:e].decode("cp1252"); r.p = e + 1
                else: out[k] = r.i32()
            if r.p == len(b) - 1: return out
        except (ValueError, IndexError, struct.error):
            pass
    return {}


def main():
    caches = get("https://archive.openrs2.org/caches.json")
    live = sorted([c for c in caches if c.get("game") == "oldschool" and c.get("environment") == "live" and c.get("language") == "en"],
                  key=lambda c: c.get("timestamp") or "", reverse=True)
    cid = live[0]["id"]; print("cache", cid, live[0].get("timestamp"), live[0].get("builds"))
    base = "https://archive.openrs2.org/caches/runescape/%d/archives/" % cid
    ids = index_files(container(get(base + "255/groups/2.dat", True)), 10)
    files = split(container(get(base + "2/groups/10.dat", True)), len(ids))
    allp = {i: params(bytes(f)) for i, f in zip(ids, files)}
    print("items", len(ids), "with params", sum(1 for v in allp.values() if v))
    for t in [4151, 4587, 1127, 11832, 26382, 2503, 4708, 20997, 29796, 28316]:
        print("calib", t, allp.get(t))
    reqs = {}
    for i, p in allp.items():
        r = {}
        for sk, lv in REQ_PARAMS:
            if sk in p and lv in p and isinstance(p[sk], int) and 0 <= p[sk] < len(SKILLS) and isinstance(p[lv], int) and 1 <= p[lv] <= 99:
                r[SKILLS[p[sk]]] = max(r.get(SKILLS[p[sk]], 0), p[lv])
        if r: reqs[i] = r
    print("items with requirements", len(reqs))
    os.makedirs("data", exist_ok=True)
    json.dump({"cache": cid, "reqs": reqs}, open("data/reqs.json", "w"), separators=(",", ":"))


if __name__ == "__main__":
    main()
