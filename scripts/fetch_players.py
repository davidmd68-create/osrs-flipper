"""Fetch WikiSync profiles (levels, quests, diaries) for the group's players into data/players/<rsn>.json.

The list of names lives in data/players.json: {"players": ["xqodxzammx", ...]}.
WikiSync data is public for anyone who uses the WikiSync RuneLite plugin.
"""
import json, os, sys, time, urllib.parse, urllib.request

UA = {"User-Agent": "osrs-flipper companion (github.com/davidmd68-create/osrs-flipper)"}


def main():
    cfg = json.load(open("data/players.json"))
    os.makedirs("data/players", exist_ok=True)
    for rsn in cfg.get("players", []):
        url = "https://sync.runescape.wiki/runelite/player/" + urllib.parse.quote(rsn) + "/STANDARD"
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
                d = json.load(r)
        except Exception as e:  # noqa: BLE001
            print("failed", rsn, e, file=sys.stderr)
            continue
        keep = {"username": d.get("username"), "timestamp": d.get("timestamp"), "levels": d.get("levels"),
                "quests": d.get("quests"), "achievement_diaries": d.get("achievement_diaries"),
                "combat_achievements": d.get("combat_achievements"), "fetched": int(time.time())}
        json.dump(keep, open("data/players/" + rsn.lower().replace(" ", "_") + ".json", "w"), separators=(",", ":"))
        print("ok", rsn, keep["levels"] and sum(keep["levels"].values()))
        time.sleep(1)


if __name__ == "__main__":
    main()
