"""Download a small set of OSRS Wiki item images into assets/items (for mockups and the site)."""
import os, urllib.parse, urllib.request
UA = {"User-Agent": "osrs-flipper companion assets (github.com/davidmd68-create/osrs-flipper)"}
FILES = ["Abyssal whip detail.png", "Twisted bow detail.png", "Bandos chestplate detail.png", "Dragon scimitar detail.png",
         "Armadyl godsword detail.png", "Toxic blowpipe detail.png", "Old school bond detail.png", "Coins 10000.png",
         "Abyssal whip.png", "Twisted bow.png", "Bandos chestplate.png", "Dragon scimitar.png", "Armadyl godsword.png", "Toxic blowpipe.png"]
os.makedirs("assets/items", exist_ok=True)
for f in FILES:
    url = "https://oldschool.runescape.wiki/images/" + urllib.parse.quote(f.replace(" ", "_"))
    out = "assets/items/" + f.lower().replace(" ", "_")
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
            open(out, "wb").write(r.read())
        print("ok", out)
    except Exception as e:  # noqa: BLE001
        print("fail", f, e)
