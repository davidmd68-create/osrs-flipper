"""Build companion data from the OSRS Wiki's structured data tables (Bucket API).

Outputs (all small, compact JSON for the site):
  data/recipes.json   training recipes: output, skill, level, xp, ticks, materials
  data/mmg.json       money-making guides: inputs/outputs, time, recurrence, requirements
  data/quests.json    quest requirements: skills, prerequisite quests, difficulty, length
  data/drops.json     drop tables for bosses and slayer monsters: item, avg qty, rate
  data/slayer.json    slayer monsters: level, category, masters, hitpoints
Licence: OSRS Wiki content is CC BY-NC-SA 3.0. Attributed on the site. Review before any commercial use.
"""
import json, re, sys, time, urllib.parse, urllib.request

API = "https://oldschool.runescape.wiki/api.php"
UA = {"User-Agent": "osrs-flipper companion data (github.com/davidmd68-create/osrs-flipper)"}
SKILLS = ["Attack", "Strength", "Defence", "Ranged", "Prayer", "Magic", "Runecraft", "Construction", "Hitpoints", "Agility",
          "Herblore", "Thieving", "Crafting", "Fletching", "Slayer", "Hunter", "Mining", "Smithing", "Fishing", "Cooking",
          "Firemaking", "Woodcutting", "Farming", "Sailing"]
BOSSES = ['Obor', 'Bryophyta', 'Scurrius', 'Giant Mole', 'Deranged archaeologist', 'Sarachnis', 'King Black Dragon', 'Kalphite Queen',
          'Dagannoth Rex', 'Dagannoth Prime', 'Dagannoth Supreme', 'Chaos Elemental', 'Crazy archaeologist', 'Chaos Fanatic', 'Scorpia',
          'Kraken', 'Thermonuclear smoke devil', 'Abyssal Sire', 'Cerberus', 'Alchemical Hydra', 'Vorkath', 'Zulrah', 'General Graardor',
          "K'ril Tsutsaroth", 'Commander Zilyana', "Kree'arra", 'Corporeal Beast', 'Phantom Muspah', 'Duke Sucellus', 'The Leviathan',
          'Vardorvis', 'The Whisperer', 'Tormented Demon', 'Araxxor', 'Amoxliatl', 'The Hueycoatl', 'Callisto', 'Artio', "Vet'ion",
          "Calvar'ion", 'Venenatis', 'Spindel', 'Skotizo', 'Hespori', 'Nex', 'The Nightmare']


def bucket(query, page=5000):
    out, off = [], 0
    while True:
        q = query + ".limit(%d).offset(%d).run()" % (page, off)
        url = API + "?" + urllib.parse.urlencode({"action": "bucket", "format": "json", "query": q})
        for attempt in range(4):
            try:
                with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r:
                    j = json.load(r)
                break
            except Exception as e:  # noqa: BLE001
                print("retry", attempt, e, file=sys.stderr); time.sleep(5 * (attempt + 1))
        else:
            raise SystemExit("bucket query failed: " + query[:80])
        if "error" in j:
            raise SystemExit("bucket error: %s  query: %s" % (j["error"], query[:120]))
        rows = j.get("bucket") or []
        out += rows; off += page
        if len(rows) < page:
            return out
        time.sleep(1)


def js(v):
    if isinstance(v, str):
        try:
            return json.loads(v)
        except ValueError:
            return v
    return v


def num(v, d=0.0):
    try:
        return float(str(v).replace(",", ""))
    except (TypeError, ValueError):
        return d


def clean(name):
    return re.sub(r"\s+", " ", str(name or "")).strip()


SCP = re.compile(r"\{\{\s*SCP\s*\|\s*([A-Za-z]+)\s*\|\s*(\d+)", re.I)
SCP_HTML = re.compile(r'data-skill="([A-Za-z]+)"[^>]*data-level="(\d+)"')
LINK = re.compile(r"\[\[([^\]|#]+)")


def wiki_text(v, cap=240):
    """Wiki markup -> plain text: [[a|b]] -> b, {{SCP|Skill|50}} -> 50 Skill, other templates and HTML dropped."""
    if isinstance(v, (list, tuple)):
        v = ", ".join(str(x) for x in v)
    t = str(v or "")
    t = re.sub(r"\{\{\s*SCP\s*\|\s*([A-Za-z]+)\s*\|\s*(\d+)[^}]*\}\}", lambda m: m.group(2) + " " + m.group(1).capitalize(), t, flags=re.I)
    t = re.sub(r"\{\{\s*plink[pt]?\s*\|\s*([^|}]+)[^}]*\}\}", r"\1", t, flags=re.I)
    t = re.sub(r"\{\{[^{}]*\}\}", "", t)
    t = re.sub(r"\[\[(?:[^\]|]*\|)?([^\]]+)\]\]", r"\1", t)
    t = re.sub(r"<br\s*/?>", "; ", t)
    t = re.sub(r"<[^>]+>", "", t)
    t = re.sub(r"'{2,}", "", t)
    t = re.sub(r"(^|\n)\s*[*#]+\s*", r"\1", t)
    t = clean(t.replace("\n", "; ")).strip("; ")
    return t[:cap]


def skills_in(text):
    out = {}
    for rx in (SCP, SCP_HTML):
        for s, l in rx.findall(text or ""):
            s = s.capitalize()
            if s in SKILLS:
                out[s] = max(out.get(s, 0), int(l))
    return out


def recipes():
    rows = bucket("bucket('recipe').select('page_name','production_json','uses_facility','uses_tool')")
    out = []
    for r in rows:
        p = js(r.get("production_json"))
        if not isinstance(p, dict) or not p.get("skills"):
            continue
        sk = [s for s in p["skills"] if clean(s.get("name")) in SKILLS]
        if not sk:
            continue
        s = sk[0]
        xp = num(s.get("experience"))
        if xp <= 0:
            continue
        o = p.get("output") or {}
        mats = [[clean(m.get("name")), num(m.get("quantity"), 1)] for m in p.get("materials") or [] if m.get("name")]
        out.append({"n": clean(o.get("name")) or clean(r.get("page_name")), "oq": num(o.get("quantity"), 1), "s": clean(s.get("name")),
                    "l": int(num(s.get("level"), 1)), "xp": xp, "t": num(p.get("ticks"), 0), "m": mats, "mem": bool(p.get("members")),
                    "pg": clean(r.get("page_name")),
                    "f": ", ".join(clean(x) for x in (js(r.get("uses_facility")) or []) if x) if isinstance(js(r.get("uses_facility")), list) else clean(js(r.get("uses_facility")) or "")})
    print("recipes", len(out))
    return out


def mmg():
    rows = bucket("bucket('money_making_guide').select('page_name','value','recurring','json')")
    out, keys = [], {}
    for r in rows:
        j = js(r.get("json"))
        if isinstance(j, dict):
            for k, v in j.items():
                if v not in (None, "", [], {}):
                    keys[k] = keys.get(k, 0) + 1
    print("money-making json keys:", sorted(keys.items(), key=lambda kv: -kv[1]))
    for r in rows:
        j = js(r.get("json"))
        if not isinstance(j, dict):
            continue
        io = lambda k: [[clean(x.get("name")), num(x.get("qty"), 1), bool(x.get("isph")), num(x.get("value"))] for x in j.get(k) or [] if x.get("name")]
        out.append({"pg": clean(r.get("page_name")).replace("Money making guide/", ""), "a": clean(re.sub(r"<[^>]+>", "", re.sub(r"\[\[(?:[^\]|]*\|)?([^\]]+)\]\]", r"\1", j.get("activity", "")))),
                    "cat": clean(j.get("category")), "mem": bool(j.get("members")), "time": num(j.get("time"), 60),
                    "rec": clean(j.get("recurrence")), "in": io("inputs"), "out": io("outputs"), "sk": skills_in(j.get("skill", "")),
                    "q": [clean(x) for x in LINK.findall(j.get("quest", "") or "")], "v": num(r.get("value")),
                    "o": wiki_text(j.get("other")), "it": wiki_text(j.get("item")), "int": wiki_text(j.get("intensity")),
                    "loc": wiki_text(j.get("location")), "pk": bool(j.get("isperkill"))})
    print("money-making guides", len(out), "recurring", sum(1 for x in out if x["rec"]))
    return out


def quests():
    rows = bucket("bucket('quest').select('page_name','json')")
    norm = lambda n: clean(str(n).replace("_", " ").replace("/", " - "))
    for r in rows:
        r["page_name"] = norm(r.get("page_name"))
    names = {r["page_name"] for r in rows}
    out = {}
    for r in rows:
        j = js(r.get("json"))
        if not isinstance(j, dict):
            continue
        req = j.get("requirements") or ""
        links = [norm(x) for x in LINK.findall(req)]   # subquests become "Recipe for Disaster - Freeing King Awowogei" (WikiSync naming)
        pre = sorted({x for x in links if x in names and x != r["page_name"]})
        out[clean(r.get("page_name"))] = {"sk": skills_in(req), "pre": pre, "d": clean(j.get("difficulty")), "len": clean(j.get("length"))}
    print("quests", len(out))
    return out


def slayer_and_drops():
    mons = bucket("bucket('infobox_monster').select('page_name','name','hitpoints','slayer_level','slayer_category','assigned_by','combat_level')")
    sl = {}
    for m in mons:
        cat = js(m.get("slayer_category"))
        if not cat:
            continue
        cat = cat if isinstance(cat, list) else [cat]
        ab = js(m.get("assigned_by")) or []
        ab = ab if isinstance(ab, list) else [ab]
        name = clean(m.get("name") or m.get("page_name"))
        e = sl.setdefault(name, {"n": name, "pg": clean(m.get("page_name")), "lv": 0, "cat": sorted({clean(c) for c in cat}),
                                 "by": sorted({clean(a) for a in ab}), "hp": 0, "cb": 0})
        e["lv"] = max(e["lv"], int(num(m.get("slayer_level"))))
        e["hp"] = max(e["hp"], int(num(js(m.get("hitpoints")) if not isinstance(js(m.get("hitpoints")), list) else js(m.get("hitpoints"))[0])))
        e["cb"] = max(e["cb"], int(num(js(m.get("combat_level")) if not isinstance(js(m.get("combat_level")), list) else js(m.get("combat_level"))[0])))
    slayer = sorted(sl.values(), key=lambda x: x["n"])
    print("slayer monsters", len(slayer))
    pages = set(BOSSES) | {x["pg"] for x in slayer}
    rows = bucket("bucket('dropsline').select('page_name','item_name','drop_json')")
    drops, clues = {}, {}
    for r in rows:
        pg = clean(r.get("page_name"))
        it = clean(r.get("item_name"))
        cm = re.match(r"^Clue scroll \((beginner|easy|medium|hard|elite|master)\)$", it, re.I)
        if cm:   # where each clue tier drops, and how often
            d = js(r.get("drop_json")); rate = parse_rate(d.get("Rarity")) if isinstance(d, dict) else None
            if rate: clues.setdefault(cm.group(1).lower(), []).append([pg, rate])
        if pg not in pages:
            continue
        d = js(r.get("drop_json"))
        if not isinstance(d, dict):
            continue
        rate = parse_rate(d.get("Rarity"))
        if rate is None:
            continue
        ql, qh = qty(d.get("Drop Quantity"), d.get("Quantity High"))
        src = clean(d.get("Dropped from"))
        drops.setdefault(pg, []).append([clean(r.get("item_name")), round((ql + qh) / 2, 3), rate, int(num(d.get("Rolls"), 1)) or 1, src])
    print("drop tables", len(drops), "lines", sum(len(v) for v in drops.values()))
    for k in clues:
        best = {}
        for pg, rate in clues[k]: best[pg] = max(best.get(pg, 0), rate)
        clues[k] = sorted(([p, round(r, 6)] for p, r in best.items()), key=lambda x: -x[1])[:60]
    json.dump(clues, open("data/clues.json", "w"), separators=(",", ":"))
    print("clue sources", {k: len(v) for k, v in clues.items()}, {k: v[:2] for k, v in clues.items()})
    return slayer, drops


def parse_rate(s):
    s = str(s or "").strip().lower()
    if s in ("always",):
        return 1.0
    m = re.match(r"^([\d.,]+)\s*/\s*([\d.,]+)$", s)
    if m:
        a, b = num(m.group(1)), num(m.group(2))
        return a / b if b else None
    return None   # "varies", "unknown", "once": not used in averages


def qty(lo, hi):
    s = str(lo or "1").replace(",", "")
    m = re.match(r"^(\d+)\s*[-–]\s*(\d+)", s)
    if m:
        return float(m.group(1)), float(m.group(2))
    a = num(re.sub(r"[^\d.]", "", s.split(";")[0]) or 1, 1)
    b = num(hi, a) or a
    return a, max(a, b)


def combat_achievements():
    rows = bucket("bucket('combat_achievement').select('id','name','monster','task','tier','type')")
    out = []
    for r in rows:
        try: i = int(r.get("id"))
        except (TypeError, ValueError): continue
        out.append({"id": i, "n": clean(r.get("name")), "m": clean(r.get("monster")), "t": wiki_text(r.get("task"), 200), "tier": clean(r.get("tier")), "ty": clean(r.get("type"))})
    print("combat achievements", len(out), out[:2])
    return sorted(out, key=lambda x: x["id"])


def collection_log():
    rows = bucket("bucket('collection_log_source').select('item_id','item_name','sources','rates','kinds')")
    out = []
    for r in rows:
        srcs = r.get("sources") or []; rates = r.get("rates") or []
        if isinstance(srcs, str): srcs = [srcs]
        if isinstance(rates, str): rates = [rates]
        out.append({"id": int(r["item_id"]) if str(r.get("item_id") or "").isdigit() else None, "n": clean(r.get("item_name")), "s": [clean(s) for s in srcs][:6], "r": [clean(x) for x in rates][:6]})
    print("collection log items", len(out), out[:2])
    return out


def main():
    rec = recipes(); json.dump(rec, open("data/recipes.json", "w"), separators=(",", ":"))
    mm = mmg(); json.dump(mm, open("data/mmg.json", "w"), separators=(",", ":"))
    qs = quests(); json.dump(qs, open("data/quests.json", "w"), separators=(",", ":"))
    sl, dr = slayer_and_drops()
    json.dump(sl, open("data/slayer.json", "w"), separators=(",", ":"))
    json.dump(dr, open("data/drops.json", "w"), separators=(",", ":"))
    json.dump(combat_achievements(), open("data/cas.json", "w"), separators=(",", ":"))
    json.dump(collection_log(), open("data/clog.json", "w"), separators=(",", ":"))
    mm2 = qs.get("Monkey Madness II")
    print("check MM2", json.dumps(mm2)[:400])
    print("check Vorkath drops", len(dr.get("Vorkath", [])), dr.get("Vorkath", [])[:3])
    print("check recipe sample", [r for r in rec if r["n"].startswith("Prayer potion")][:2])


if __name__ == "__main__":
    main()
