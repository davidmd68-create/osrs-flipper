"""Latest Old School news posts (Jagex RSS) for the update watch. Writes data/news.json."""
import json, re, urllib.request, xml.etree.ElementTree as ET
UA = {"User-Agent": "osrs-flipper companion news (github.com/davidmd68-create/osrs-flipper)"}
URL = "https://secure.runescape.com/m=news/latest_news.rss?oldschool=true"
with urllib.request.urlopen(urllib.request.Request(URL, headers=UA), timeout=60) as r:
    root = ET.fromstring(r.read())
items = []
for it in root.iter("item"):
    g = lambda t: (it.findtext(t) or "").strip()
    items.append({"t": g("title"), "d": g("pubDate"), "u": g("link"), "x": re.sub(r"<[^>]+>|\s+", " ", g("description")).strip()[:1200]})
json.dump({"items": items[:20]}, open("data/news.json", "w"), separators=(",", ":"))
print("news", len(items), items[0]["t"] if items else "")
