// Overnight GE Flipper - shared trade tracker (Cloudflare Worker + D1)
//
// POST /dink/<personKey>      Dink webhook target (one secret link per person): GE trades, plus LOGIN/LEVEL/QUEST for live profiles
// GET  /api/trades?since=ms   Everyone's GE trades            (header X-Group: <group code>)
// GET  /api/events?since=ms   Loot, kill counts, slayer, deaths, PK, pets, XP snapshots (header X-Group)
// GET  /api/people            Group members and last activity (header X-Group)
// GET  /api/state/<name>      Shared app data, e.g. watchlist (header X-Group)
// PUT  /api/state/<name>      Save shared app data            (header X-Group)
// GET  /api/player/<rsn>     WikiSync + hiscores for a player (header X-Group), cached 10 minutes
// GET  /health                Quick check
//
// Secrets (set with `wrangler secret put`): GROUP_CODE  - the code everyone types into the site once
//                                           PEOPLE      - JSON {"<personKey>": "Dave", "<personKey2>": "Brett"}

const EVENT_TYPES = ["LOOT", "KILL_COUNT", "COLLECTION", "PET", "SLAYER", "DEATH", "PLAYER_KILL", "CLUE"];
let eventsReady = false;
async function ensureEvents(env) {
  if (eventsReady) return;
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL,
    person TEXT NOT NULL, type TEXT NOT NULL, data TEXT NOT NULL)`).run();
  await env.DB.prepare(`CREATE INDEX IF NOT EXISTS events_ts ON events (ts)`).run();
  eventsReady = true;
}
async function addEvent(env, person, type, data) {
  await ensureEvents(env);
  let d = JSON.stringify(data || {}); if (d.length > 8000) d = d.slice(0, 8000);
  await env.DB.prepare(`INSERT INTO events (ts, person, type, data) VALUES (?1, ?2, ?3, ?4)`).bind(Date.now(), person, type, d).run();
}

const json = (obj, status = 200, extra = {}) =>
  new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json", ...extra } });

function cors(req, env) {
  const origin = req.headers.get("origin") || "";
  const allowed = (env.ALLOWED_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean);
  const ok = allowed.includes(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin);
  return ok ? {
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "GET,PUT,OPTIONS",
    "access-control-allow-headers": "content-type,x-group",
    "access-control-max-age": "86400",
    vary: "origin",
  } : {};
}

async function readDink(req) {
  const ct = req.headers.get("content-type") || "";
  if (ct.includes("multipart/form-data")) {
    const form = await req.formData();
    const p = form.get("payload_json");
    return p ? JSON.parse(typeof p === "string" ? p : await p.text()) : null;
  }
  if (ct.includes("application/json")) return await req.json();
  return null;
}

function people(env) {
  try { return JSON.parse(env.PEOPLE || "{}"); } catch { return {}; }
}

function sameCode(a, b) { // constant-time compare
  if (!a || !b || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const c = cors(req, env);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: c });
    if (url.pathname === "/health") return json({ ok: true }, 200, c);

    // ---- Dink webhook ----
    const dm = url.pathname.match(/^\/dink\/([A-Za-z0-9_-]{8,64})$/);
    if (dm && req.method === "POST") {
      const person = people(env)[dm[1]];
      if (!person) return json({ error: "unknown link" }, 404);
      let body;
      try { body = await readDink(req); } catch { return json({ error: "bad payload" }, 400); }
      // Activity events: loot, kill counts, slayer, deaths, PK, pets, clues
      if (body && body.extra && EVENT_TYPES.includes(body.type)) {
        await addEvent(env, person, body.type, body.extra);
        return json({ ok: true, event: body.type });
      }
      // XP snapshot on login (for weekly group competitions)
      if (body && body.type === "LOGIN" && body.extra && body.extra.skills && body.extra.skills.experience) {
        await addEvent(env, person, "XP", { total: body.extra.skills.totalExperience || 0, xp: body.extra.skills.experience });
      }
      if (body && body.type === "LEVEL" && body.extra && body.extra.levelledSkills) await addEvent(env, person, "LEVEL", { skills: body.extra.levelledSkills });
      if (body && body.type === "QUEST" && body.extra && body.extra.questName) await addEvent(env, person, "QUEST", { quest: body.extra.questName });
      // Live profile: levels on login and level-ups, quest names on completion
      if (body && body.extra && ["LOGIN", "LEVEL", "QUEST"].includes(body.type)) {
        const key = "profile_" + person.toLowerCase().replace(/[^a-z0-9_-]/g, "");
        const row = await env.DB.prepare(`SELECT value FROM state WHERE name = ?1`).bind(key).first();
        const p = row ? JSON.parse(row.value) : { quests: [], levels: {} };
        const x = body.extra;
        p.player = String(body.playerName || p.player || "").slice(0, 32);
        if (body.type === "LOGIN" && x.skills) {
          p.levels = x.skills.levels || p.levels; p.experience = x.skills.experience || p.experience;
          p.questCount = x.questCount || p.questCount; p.questPoints = x.questPoints || p.questPoints; p.login = Date.now();
        }
        if (body.type === "LEVEL" && x.allSkills) p.levels = { ...p.levels, ...x.allSkills };
        if (body.type === "LEVEL" && x.levelledSkills) p.levels = { ...p.levels, ...x.levelledSkills };
        if (body.type === "QUEST" && x.questName) {
          p.quests = [...new Set([...(p.quests || []), String(x.questName).slice(0, 80)])];
          if (x.completedQuests) p.questCount = { completed: x.completedQuests, total: x.totalQuests };
        }
        p.updated = Date.now();
        await env.DB.prepare(`INSERT INTO state (name, value, ts) VALUES (?1, ?2, ?3)
             ON CONFLICT(name) DO UPDATE SET value = excluded.value, ts = excluded.ts`).bind(key, JSON.stringify(p), Date.now()).run();
        return json({ ok: true, profile: true });
      }
      if (!body || body.type !== "GRAND_EXCHANGE" || !body.extra || !body.extra.item) {
        return json({ ok: true, ignored: true }); // other Dink notifications are accepted and dropped
      }
      const x = body.extra, it = x.item;
      const id = Number(it.id), qty = Number(it.quantity), price = Number(it.priceEach);
      if (!Number.isFinite(id) || !Number.isFinite(qty) || !Number.isFinite(price) || qty < 0) {
        return json({ error: "bad item" }, 400);
      }
      await env.DB.prepare(
        `INSERT INTO trades (ts, person, player, account_hash, slot, status, item_id, item_name, qty, price_each,
                             target_price, target_qty, seller_tax, market_price)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14)`
      ).bind(
        Date.now(), person, String(body.playerName || "").slice(0, 32), String(body.dinkAccountHash || "").slice(0, 80),
        Number(x.slot) || null, String(x.status || "").slice(0, 24), id, String(it.name || "").slice(0, 80), qty, price,
        Number(x.targetPrice) || null, Number(x.targetQuantity) || null, Number(x.sellerTax) || 0, Number(x.marketPrice) || null
      ).run();
      return json({ ok: true });
    }

    // ---- Site API (group code required) ----
    if (url.pathname.startsWith("/api/")) {
      if (!sameCode(req.headers.get("x-group") || "", env.GROUP_CODE || "")) return json({ error: "wrong group code" }, 401, c);

      if (url.pathname === "/api/trades" && req.method === "GET") {
        const since = Number(url.searchParams.get("since") || 0);
        const { results } = await env.DB.prepare(
          `SELECT id, ts, person, player, slot, status, item_id, item_name, qty, price_each, target_price, target_qty, seller_tax
           FROM trades WHERE ts > ?1 ORDER BY ts LIMIT 5000`
        ).bind(since).all();
        return json({ now: Date.now(), trades: results }, 200, c);
      }
      if (url.pathname === "/api/events" && req.method === "GET") {
        await ensureEvents(env);
        const since = Number(url.searchParams.get("since") || 0);
        const { results } = await env.DB.prepare(`SELECT id, ts, person, type, data FROM events WHERE ts > ?1 ORDER BY ts LIMIT 5000`).bind(since).all();
        return json({ now: Date.now(), events: results.map(r => ({ ...r, data: JSON.parse(r.data) })) }, 200, c);
      }
      const pm = url.pathname.match(/^\/api\/player\/([A-Za-z0-9 _-]{1,12})$/);
      if (pm && req.method === "GET") {
        const rsn = decodeURIComponent(pm[1]).trim();
        const cache = caches.default, key = new Request("https://cache.local/player/" + encodeURIComponent(rsn.toLowerCase()));
        const hit = await cache.match(key);
        if (hit) { const r = new Response(hit.body, hit); for (const [k, v] of Object.entries(c)) r.headers.set(k, v); return r; }
        const ua = { "User-Agent": "osrs-flipper companion (github.com/davidmd68-create/osrs-flipper)" };
        const grab = async u => { try { const r = await fetch(u, { headers: ua }); return r.ok ? await r.json() : { error: r.status }; } catch (e) { return { error: String(e) }; } };
        const [wikisync, hiscores] = await Promise.all([
          grab("https://sync.runescape.wiki/runelite/player/" + encodeURIComponent(rsn) + "/STANDARD"),
          grab("https://secure.runescape.com/m=hiscore_oldschool/index_lite.json?player=" + encodeURIComponent(rsn)),
        ]);
        const res = json({ rsn, fetched: Date.now(), wikisync, hiscores }, 200, { "cache-control": "max-age=600" });
        await cache.put(key, res.clone());
        for (const [k, v] of Object.entries(c)) res.headers.set(k, v);
        return res;
      }
      if (url.pathname === "/api/people" && req.method === "GET") {
        const { results } = await env.DB.prepare(
          `SELECT person, MAX(ts) AS last, COUNT(*) AS n FROM trades GROUP BY person`
        ).all();
        const names = [...new Set(Object.values(people(env)))];
        return json({ people: names.map(n => ({ name: n, ...(results.find(r => r.person === n) || { last: null, n: 0 }) })) }, 200, c);
      }
      const sm = url.pathname.match(/^\/api\/state\/([a-z0-9_-]{1,40})$/);
      if (sm) {
        if (req.method === "GET") {
          const row = await env.DB.prepare(`SELECT value, ts FROM state WHERE name = ?1`).bind(sm[1]).first();
          return json(row ? { value: JSON.parse(row.value), ts: row.ts } : { value: null, ts: 0 }, 200, c);
        }
        if (req.method === "PUT") {
          const text = await req.text();
          if (text.length > 200000) return json({ error: "too large" }, 413, c);
          try { JSON.parse(text); } catch { return json({ error: "not JSON" }, 400, c); }
          const ts = Date.now();
          await env.DB.prepare(
            `INSERT INTO state (name, value, ts) VALUES (?1, ?2, ?3)
             ON CONFLICT(name) DO UPDATE SET value = excluded.value, ts = excluded.ts`
          ).bind(sm[1], text, ts).run();
          return json({ ok: true, ts }, 200, c);
        }
      }
    }
    return json({ error: "not found" }, 404, c);
  },
};
