"""Build data/gear.json and data/monsters.json for the gear planner.

Sources:
  - OSRS Wiki DPS calculator data (weirdgloop/osrs-dps-calc): current equipment and monster stats
  - data/reqs.json (scripts/cache_reqs.py): wield requirements read from the live game cache
  - osrsreboxed-db (0xNeffarion): fallback requirements if the cache read is unavailable
  - QUEST_LOCKS below: common GE-tradeable gear that also needs a quest to wield
Run weekly by GitHub Actions; can also be run by hand.
"""
import json, os, sys, urllib.request

DPS = "https://raw.githubusercontent.com/weirdgloop/osrs-dps-calc/main/cdn/json/"
REB = "https://raw.githubusercontent.com/0xNeffarion/osrsreboxed-db/master/docs/items-json-slot/items-{}.json"
SLOTS = ["weapon", "2h", "head", "body", "legs", "feet", "hands", "cape", "neck", "ring", "ammo", "shield"]
WIELD_SKILLS = {"attack", "strength", "defence", "ranged", "magic", "prayer", "hitpoints", "agility", "slayer"}
UA = {"User-Agent": "osrs-flipper gear planner (github.com/davidmd68-create/osrs-flipper)"}

QUEST_LOCKS = {
    "Dragon scimitar": "Monkey Madness I",
    "Dragon dagger": "Lost City", "Dragon dagger(p)": "Lost City", "Dragon dagger(p+)": "Lost City", "Dragon dagger(p++)": "Lost City",
    "Dragon longsword": "Lost City",
    "Dragon battleaxe": "Heroes' Quest", "Dragon mace": "Heroes' Quest",
    "Dragon sq shield": "Legends' Quest",
    "Rune platebody": "Dragon Slayer I", "Green d'hide body": "Dragon Slayer I", "Blue d'hide body": "Dragon Slayer I",
    "Red d'hide body": "Dragon Slayer I", "Black d'hide body": "Dragon Slayer I",
    "Archer helm": "The Fremennik Trials", "Berserker helm": "The Fremennik Trials", "Farseer helm": "The Fremennik Trials", "Warrior helm": "The Fremennik Trials",
    "Helm of neitiznot": "The Fremennik Isles",
    "Proselyte sallet": "The Slug Menace", "Proselyte hauberk": "The Slug Menace", "Proselyte cuisse": "The Slug Menace", "Proselyte tasset": "The Slug Menace",
    "Dragon halberd": "Regicide*",   # * = started is enough (partial completion)
}


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r:
        return json.load(r)


def main():
    eq = get(DPS + "equipment.json")
    cache = None
    if os.path.exists("data/reqs.json"):
        cache = {int(k): v for k, v in json.load(open("data/reqs.json"))["reqs"].items()}
        print("using game-cache requirements for", len(cache), "items")
    mons = get(DPS + "monsters.json")
    reqs = {}
    for s in SLOTS:
        try:
            for k, v in get(REB.format(s)).items():
                e = v.get("equipment") or {}
                reqs[int(k)] = e.get("requirements") or {}
        except Exception as e:  # noqa: BLE001
            print("requirements fetch failed for", s, e, file=sys.stderr)
    out = []
    for x in eq:
        if not x.get("id") or x["id"] < 0:
            continue
        o, d, b = x["offensive"], x["defensive"], x["bonuses"]
        # Newer items: wield requirements are item params in the game cache (keep combat/wield skills only;
        # the same params also hold "skill to make" levels such as Crafting for battlestaves).
        # Older items: their requirements live in client scripts, so fall back to osrsreboxed-db.
        cr = {k: v for k, v in (cache or {}).get(x["id"], {}).items() if k in WIELD_SKILLS}
        r = cr if cr else reqs.get(x["id"], {} if cache is not None else None)
        rec = {"id": x["id"], "n": x["name"], "v": x.get("version") or "", "s": x["slot"], "c": x.get("category") or "",
               "sp": x.get("speed") or 0, "th": bool(x.get("isTwoHanded")),
               "o": [o["stab"], o["slash"], o["crush"], o["magic"], o["ranged"]],
               "d": [d["stab"], d["slash"], d["crush"], d["magic"], d["ranged"]],
               "b": [b["str"], b["ranged_str"], b["magic_str"], b["prayer"]]}
        if r is None:
            rec["ru"] = 1          # requirements unknown (item newer than the requirements data)
        elif r:
            rec["r"] = r
        if x["name"] in QUEST_LOCKS:
            rec["q"] = QUEST_LOCKS[x["name"]]
        out.append(rec)
    mout = []
    for m in mons:
        sk, df = m["skills"], m["defensive"]
        mout.append({"id": m["id"], "n": m["name"], "v": m.get("version") or "", "l": m.get("level") or 0, "hp": sk.get("hp") or 0,
                     "def": sk.get("def") or 0, "mag": sk.get("magic") or 0, "sz": m.get("size") or 1,
                     "d": [df.get("stab", 0), df.get("slash", 0), df.get("crush", 0), df.get("magic", 0),
                           df.get("light", 0), df.get("standard", 0), df.get("heavy", 0)],
                     "mo": (m.get("offensive") or {}).get("magic", 0),
                     "a": m.get("attributes") or [], "w": m.get("weakness"), "sl": bool(m.get("is_slayer_monster")),
                     "mh": m.get("max_hit") or "", "st": m.get("style") or []})
    os.makedirs("data", exist_ok=True)
    json.dump(out, open("data/gear.json", "w"), separators=(",", ":"))
    json.dump(mout, open("data/monsters.json", "w"), separators=(",", ":"))
    print("gear", len(out), "with reqs", sum(1 for x in out if "r" in x), "unknown", sum(1 for x in out if "ru" in x), "monsters", len(mout))


if __name__ == "__main__":
    main()
