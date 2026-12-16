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
//                                           VAPID_PRIVATE_JWK - phone alerts key (JSON); DISCORD_WEBHOOK - optional clan feed
// Cron trigger: every 5 minutes (timers and clan plan reminders)
//                                           PEOPLE      - JSON {"<personKey>": "Dave", "<personKey2>": "Brett"}

const EVENT_TYPES = ["LOOT", "KILL_COUNT", "COLLECTION", "PET", "SLAYER", "DEATH", "PLAYER_KILL", "CLUE", "ACHIEVEMENT_DIARY", "COMBAT_ACHIEVEMENT", "TRADE"];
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
    "access-control-allow-methods": "GET,PUT,POST,OPTIONS",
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


// ===================== Phone alerts (Web Push), timers, clan reminders, Discord feed =====================
// Push is sent with no payload (so no message encryption is needed): the phone wakes up, and the site's
// service worker fetches the alert text from /api/alerts. Only one secret is needed: VAPID_PRIVATE_JWK.
let pushReady = false;
async function ensurePush(env) {
  if (pushReady) return;
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS push_subs (endpoint TEXT PRIMARY KEY, person TEXT NOT NULL, ts INTEGER NOT NULL)`).run();
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS alerts (id INTEGER PRIMARY KEY AUTOINCREMENT, person TEXT NOT NULL, ts INTEGER NOT NULL,
    title TEXT NOT NULL, body TEXT NOT NULL, url TEXT, seen INTEGER DEFAULT 0)`).run();
  await env.DB.prepare(`CREATE INDEX IF NOT EXISTS alerts_person ON alerts (person, ts)`).run();
  pushReady = true;
}
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64u = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), c => c.charCodeAt(0));
function vapidJwk(env) { try { const j = JSON.parse(env.VAPID_PRIVATE_JWK || ""); return j.d && j.x && j.y ? j : null; } catch { return null; } }
function vapidPublic(jwk) { const x = fromB64u(jwk.x), y = fromB64u(jwk.y), out = new Uint8Array(65); out[0] = 4; out.set(x, 1); out.set(y, 33); return b64u(out); }
async function vapidHeader(env, endpoint) {
  const jwk = vapidJwk(env); if (!jwk) return null;
  const key = await crypto.subtle.importKey("jwk", { ...jwk, ext: true }, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const enc = o => b64u(new TextEncoder().encode(JSON.stringify(o)));
  const unsigned = enc({ typ: "JWT", alg: "ES256" }) + "." + enc({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: "https://davidmd68-create.github.io/osrs-flipper/" });
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(unsigned));
  return "vapid t=" + unsigned + "." + b64u(sig) + ", k=" + vapidPublic(jwk);
}
async function notify(env, person, title, body, url) {
  await ensurePush(env);
  await env.DB.prepare(`INSERT INTO alerts (person, ts, title, body, url) VALUES (?1, ?2, ?3, ?4, ?5)`).bind(person, Date.now(), String(title).slice(0, 80), String(body).slice(0, 240), String(url || "").slice(0, 200)).run();
  const { results } = await env.DB.prepare(`SELECT endpoint FROM push_subs WHERE person = ?1`).bind(person).all();
  for (const r of results) {
    try {
      const auth = await vapidHeader(env, r.endpoint); if (!auth) return;
      const res = await fetch(r.endpoint, { method: "POST", headers: { Authorization: auth, TTL: "86400", Urgency: "normal", "Content-Length": "0" } });
      if (res.status === 404 || res.status === 410) await env.DB.prepare(`DELETE FROM push_subs WHERE endpoint = ?1`).bind(r.endpoint).run();
    } catch { /* one bad device shouldn't stop the rest */ }
  }
}
async function discord(env, content) {
  if (!env.DISCORD_WEBHOOK || !/^https:\/\/(discord|discordapp)\.com\/api\/webhooks\//.test(env.DISCORD_WEBHOOK)) return;
  try { await fetch(env.DISCORD_WEBHOOK, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ content: String(content).slice(0, 1900), allowed_mentions: { parse: [] } }) }); } catch { }
}
const gp = n => { n = Math.round(n || 0); return n >= 1e9 ? (n / 1e9).toFixed(2) + "B" : n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1e3 ? Math.round(n / 1e3) + "K" : String(n); };
const SITE = "https://davidmd68-create.github.io/osrs-flipper/";
// Dink events worth sharing with the clan / the player's phone
// Keep each person's account summary current from activity messages (diaries, combat tasks, slayer, collection log, pets)
async function profileFromEvent(env, person, body) {
  const x = body.extra || {}, t = body.type; if (!["ACHIEVEMENT_DIARY", "COMBAT_ACHIEVEMENT", "SLAYER", "COLLECTION", "PET"].includes(t)) return;
  const key = "profile_" + person.toLowerCase().replace(/[^a-z0-9_-]/g, "");
  const row = await env.DB.prepare(`SELECT value FROM state WHERE name = ?1`).bind(key).first(); const p = row ? JSON.parse(row.value) : { quests: [], levels: {} };
  const add = (k, v, cap) => { p[k] = [...new Set([...(p[k] || []), v])].slice(-cap); };
  if (t === "ACHIEVEMENT_DIARY" && x.area) { add("diaryDone", x.area + "|" + (x.difficulty || ""), 60); if (x.tasksCompleted != null) p.diaryTasks = { completed: x.tasksCompleted, total: x.tasksTotal }; if (x.total != null) p.diaries = { completed: x.total, total: (p.diaries && p.diaries.total) || 48 }; }
  if (t === "COMBAT_ACHIEVEMENT" && x.task) { add("caTasks", String(x.task).slice(0, 80), 700); if (x.totalPoints != null) p.caPoints = { completed: x.totalPoints, total: x.totalPossiblePoints || (p.caPoints && p.caPoints.total) || null }; if (x.currentTier) p.caTier = x.currentTier; }
  if (t === "SLAYER") { p.slayer = { ...(p.slayer || {}), points: x.slayerPoints != null ? Number(x.slayerPoints) : (p.slayer || {}).points }; p.lastTask = { task: x.slayerTask, done: x.slayerCompleted, kills: x.killCount, monster: x.monster, ts: Date.now() }; }
  if (t === "COLLECTION" && x.itemName) { add("clogItems", String(x.itemName).slice(0, 80), 2000); if (x.completedEntries != null) p.clog = { completed: x.completedEntries, total: x.totalEntries }; if (x.currentRank) p.clogRank = { rank: x.currentRank, next: x.nextRank, need: x.logsNeededForNextRank }; }
  if (t === "PET" && x.petName) p.pets = [...(p.pets || []).filter(q => q.name !== x.petName), { name: x.petName }];
  p.updated = Date.now();
  await env.DB.prepare(`INSERT INTO state (name, value, ts) VALUES (?1, ?2, ?3) ON CONFLICT(name) DO UPDATE SET value = excluded.value, ts = excluded.ts`).bind(key, JSON.stringify(p), Date.now()).run();
}
async function onDinkEvent(env, person, body) {
  const x = body.extra || {}, t = body.type;
  if (t === "LOOT") { const v = (x.items || []).reduce((a, i) => a + (i.priceEach || 0) * (i.quantity || 0), 0), min = Number(env.DISCORD_MIN_LOOT || 1000000);
    if (v >= min) { const top = (x.items || []).slice().sort((a, b) => b.priceEach * b.quantity - a.priceEach * a.quantity)[0] || {}; await discord(env, "💰 **" + person + "** got " + (top.name || "loot") + " from " + (x.source || "a kill") + " (" + gp(v) + ")"); } }
  if (t === "PET") await discord(env, "🐾 **" + person + "** got a pet" + (x.petName ? ": " + x.petName : "") + "!");
  if (t === "COLLECTION" && x.itemName) await discord(env, "📗 **" + person + "** logged a new collection log slot: " + x.itemName);
  if (t === "LEVEL" && x.levelledSkills) { const big = Object.entries(x.levelledSkills).filter(([, l]) => l >= 90 || l % 10 === 0); if (big.length) await discord(env, "⬆️ **" + person + "** reached " + big.map(([s, l]) => l + " " + s).join(", ") + (big.some(([, l]) => l === 99) ? " 🎉" : "")); }
  if (t === "QUEST" && x.questName) await discord(env, "📜 **" + person + "** finished " + x.questName);
  if (t === "ACHIEVEMENT_DIARY" && x.area) await discord(env, "📘 **" + person + "** completed the " + x.area + " " + (x.difficulty || "") + " diary!");
  if (t === "COMBAT_ACHIEVEMENT" && x.task) await discord(env, "⚔️ **" + person + "** completed a combat task: " + x.task + (x.tier ? " (" + x.tier + ")" : ""));
  if (t === "CLUE") { const v = (x.items || []).reduce((a, i) => a + (i.priceEach || 0) * (i.quantity || 0), 0); if (v >= Number(env.DISCORD_MIN_LOOT || 1000000)) await discord(env, "🗝️ **" + person + "** opened a " + (x.clueType || "") + " clue worth " + gp(v)); }
}
async function onGeTrade(env, person, x) {
  const st = String(x.status || "");
  if (st === "BOUGHT" || st === "SOLD") {
    const it = x.item || {};
    await notify(env, person, st === "BOUGHT" ? "Buy offer filled" : "Sell offer filled", (st === "BOUGHT" ? "Bought " : "Sold ") + (it.quantity || 0).toLocaleString() + " × " + (it.name || "item") + " at " + Number(it.priceEach || 0).toLocaleString() + " gp", SITE + "#morn");
  }
}
// Shared state changes the clan should hear about (diffed against the previous value)
async function onStatePut(env, name, before, after) {
  if (name === "clan_plans" && Array.isArray(after)) {
    const old = new Set((before || []).map(p => p.id));
    for (const p of after.filter(p => !old.has(p.id))) await discord(env, "📅 **" + p.by + "** posted a clan plan: **" + p.what + "** <t:" + Math.floor(p.when / 1000) + ":F>" + (p.world ? " · World " + p.world : "") + (p.note ? " · " + p.note : "") + "\nRSVP: " + SITE + "#cnews");
  }
  if (name === "clan_goals" && Array.isArray(after)) {
    const old = new Map((before || []).map(g => [g.id, g]));
    for (const g of after) { const o = old.get(g.id);
      if (!o) await discord(env, "🎯 **" + g.by + "** started a clan goal: **" + (g.title || g.kind + " " + (g.what || "")) + "**. Join it: " + SITE + "#cgoals");
      else if (g.doneAt && !o.doneAt) await discord(env, "🏆 Clan goal complete: **" + (g.title || g.what || "goal") + "**. Nice work, everyone!"); }
  }
  if (name === "clan_trades" && Array.isArray(after)) {
    const old = new Set((before || []).map(t => t.id));
    for (const t of after.filter(t => !old.has(t.id))) await discord(env, "🤝 **" + t.who + "** is " + (t.side === "sell" ? "selling " : "buying ") + t.qty + " × " + t.item + " at " + Number(t.price).toLocaleString() + " gp each (no GE tax). " + SITE + "#ctrade");
  }
}
// Every 5 minutes: timers that are ready, and clan plans starting soon
async function scheduled(env) {
  const get = async n => { const r = await env.DB.prepare(`SELECT value FROM state WHERE name = ?1`).bind(n).first(); return r ? JSON.parse(r.value) : null; };
  const put = async (n, v) => env.DB.prepare(`INSERT INTO state (name, value, ts) VALUES (?1, ?2, ?3) ON CONFLICT(name) DO UPDATE SET value = excluded.value, ts = excluded.ts`).bind(n, JSON.stringify(v), Date.now()).run();
  const now = Date.now();
  for (const person of new Set(Object.values(people(env)))) {
    const key = "timers_" + person.toLowerCase().replace(/[^a-z0-9_-]/g, ""), list = await get(key); if (!Array.isArray(list)) continue;
    let changed = false;
    for (const t of list) if (t.due && t.due <= now && !t.sent && t.alert !== false) { await notify(env, person, t.name + " is ready", t.note || "Time for your run.", SITE + "#timers"); t.sent = now; changed = true; }
    if (changed) await put(key, list);
  }
  const plans = await get("clan_plans");
  if (Array.isArray(plans)) { let changed = false;
    for (const p of plans) if (!p.remind && p.when > now && p.when - now <= 15 * 60e3) {
      for (const who of new Set([...(p.going || []), ...(p.maybe || [])])) await notify(env, who, "Starting soon: " + p.what, "In about " + Math.max(1, Math.round((p.when - now) / 60e3)) + " minutes" + (p.world ? ", World " + p.world : "") + ".", SITE + "#cnews");
      await discord(env, "⏰ **" + p.what + "** starts <t:" + Math.floor(p.when / 1000) + ":R>" + (p.world ? " on World " + p.world : "") + ". Going: " + ((p.going || []).join(", ") || "nobody yet"));
      p.remind = now; changed = true; }
    if (changed) await put("clan_plans", plans); }
}

export default {
  async scheduled(event, env, ctx) { ctx.waitUntil(scheduled(env)); },
  async fetch(req, env, ctx) {
    const later = p => { if (ctx && ctx.waitUntil) ctx.waitUntil(p.catch(() => {})); };
    const url = new URL(req.url);
    const c = cors(req, env);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: c });
    if (url.pathname === "/health") return json({ ok: true }, 200, c);

    // ---- Our RuneLite plugin (read-only): worn gear, bank value, GE slots. Same personal link as Dink + "/plugin" ----
    const pl = url.pathname.match(/^\/dink\/([A-Za-z0-9_-]{8,64})\/plugin$/);
    if (pl && req.method === "POST") {
      const person = people(env)[pl[1]];
      if (!person) return json({ error: "unknown link" }, 404);
      const text = await req.text(); if (text.length > 60000) return json({ error: "too large" }, 413);
      let b; try { b = JSON.parse(text); } catch { return json({ error: "bad payload" }, 400); }
      if (!b || !["GEAR", "BANK", "OFFERS"].includes(b.type) || typeof b.data !== "object") return json({ error: "bad payload" }, 400);
      const key = "plugin_" + person.toLowerCase().replace(/[^a-z0-9_-]/g, ""), now = Date.now();
      const row = await env.DB.prepare(`SELECT value FROM state WHERE name = ?1`).bind(key).first(); const st = row ? JSON.parse(row.value) : {};
      st[b.type.toLowerCase()] = { ...b.data, ts: now };
      const put = (n, v) => env.DB.prepare(`INSERT INTO state (name, value, ts) VALUES (?1, ?2, ?3) ON CONFLICT(name) DO UPDATE SET value = excluded.value, ts = excluded.ts`).bind(n, JSON.stringify(v), now).run();
      await put(key, st);
      if (b.type === "BANK" && Number.isFinite(b.data.value)) {   // one point per day for the bank value chart
        const hk = "bankhist_" + person.toLowerCase().replace(/[^a-z0-9_-]/g, ""), h = await env.DB.prepare(`SELECT value FROM state WHERE name = ?1`).bind(hk).first();
        const list = h ? JSON.parse(h.value) : [], day = new Date(now).toISOString().slice(0, 10);
        if (list.length && list[list.length - 1].d === day) list[list.length - 1].v = b.data.value; else list.push({ d: day, v: b.data.value });
        await put(hk, list.slice(-400));
      }
      return json({ ok: true });
    }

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
        later(onDinkEvent(env, person, body));
        await profileFromEvent(env, person, body);
        return json({ ok: true, event: body.type });
      }
      // Session markers for the session recap
      if (body && body.type === "LOGOUT") { await addEvent(env, person, "LOGOUT", {}); return json({ ok: true, event: "LOGOUT" }); }
      if (body && body.type === "LOGIN") await addEvent(env, person, "LOGIN", { world: body.extra && body.extra.world || null });
      // XP snapshot on login (for weekly group competitions)
      if (body && body.type === "LOGIN" && body.extra && body.extra.skills && body.extra.skills.experience) {
        await addEvent(env, person, "XP", { total: body.extra.skills.totalExperience || 0, xp: body.extra.skills.experience });
      }
      if (body && body.type === "LEVEL" && body.extra && body.extra.levelledSkills) await addEvent(env, person, "LEVEL", { skills: body.extra.levelledSkills });
      if (body && body.type === "QUEST" && body.extra && body.extra.questName) await addEvent(env, person, "QUEST", { quest: body.extra.questName });
      if (body && (body.type === "LEVEL" || body.type === "QUEST")) later(onDinkEvent(env, person, body));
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
          p.totalLevel = x.skills.totalLevel || p.totalLevel; p.totalXp = x.skills.totalExperience || p.totalXp; if (x.world) p.world = x.world;
          for (const k of ["collectionLog", "combatAchievementPoints", "achievementDiary", "achievementDiaryTasks", "slayer", "barbarianAssault"]) if (x[k]) p[{ collectionLog: "clog", combatAchievementPoints: "caPoints", achievementDiary: "diaries", achievementDiaryTasks: "diaryTasks", slayer: "slayer", barbarianAssault: "ba" }[k]] = x[k];
          if (Array.isArray(x.pets) && x.pets.length) p.pets = x.pets.slice(0, 80).map(q => ({ name: String(q.name || "").slice(0, 40), id: q.itemId }));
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
      later(onGeTrade(env, person, x));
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
      // ---- Phone alerts ----
      const names = new Set(Object.values(people(env)));
      if (url.pathname === "/api/push/key" && req.method === "GET") { const j = vapidJwk(env); return json({ key: j ? vapidPublic(j) : null }, 200, c); }
      if (url.pathname === "/api/push/subscribe" && req.method === "POST") {
        const b = await req.json().catch(() => ({}));
        if (!names.has(b.person) || !/^https:\/\//.test(b.endpoint || "") || b.endpoint.length > 600) return json({ error: "bad subscription" }, 400, c);
        await ensurePush(env);
        await env.DB.prepare(`INSERT INTO push_subs (endpoint, person, ts) VALUES (?1, ?2, ?3) ON CONFLICT(endpoint) DO UPDATE SET person = excluded.person, ts = excluded.ts`).bind(b.endpoint, b.person, Date.now()).run();
        return json({ ok: true }, 200, c);
      }
      if (url.pathname === "/api/push/unsubscribe" && req.method === "POST") { const b = await req.json().catch(() => ({})); await ensurePush(env); await env.DB.prepare(`DELETE FROM push_subs WHERE endpoint = ?1`).bind(String(b.endpoint || "")).run(); return json({ ok: true }, 200, c); }
      if (url.pathname === "/api/push/test" && req.method === "POST") { const b = await req.json().catch(() => ({})); if (!names.has(b.person)) return json({ error: "who?" }, 400, c); await notify(env, b.person, "Alerts are on", "This device will get alerts for GE offers, timers and clan plans.", SITE); return json({ ok: true, key: !!vapidJwk(env) }, 200, c); }
      if (url.pathname === "/api/alerts" && req.method === "GET") {
        const who = url.searchParams.get("person") || ""; if (!names.has(who)) return json({ alerts: [] }, 200, c);
        await ensurePush(env);
        const { results } = await env.DB.prepare(`SELECT id, ts, title, body, url FROM alerts WHERE person = ?1 AND seen = 0 AND ts > ?2 ORDER BY ts DESC LIMIT 5`).bind(who, Date.now() - 86400000).all();
        if (results.length) await env.DB.prepare(`UPDATE alerts SET seen = 1 WHERE person = ?1 AND id <= ?2`).bind(who, results[0].id).run();
        return json({ alerts: results }, 200, c);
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
          let after; try { after = JSON.parse(text); } catch { return json({ error: "not JSON" }, 400, c); }
          let before = null;
          if (["clan_plans", "clan_goals", "clan_trades"].includes(sm[1])) { const row = await env.DB.prepare(`SELECT value FROM state WHERE name = ?1`).bind(sm[1]).first(); before = row ? JSON.parse(row.value) : []; }
          const ts = Date.now();
          await env.DB.prepare(
            `INSERT INTO state (name, value, ts) VALUES (?1, ?2, ?3)
             ON CONFLICT(name) DO UPDATE SET value = excluded.value, ts = excluded.ts`
          ).bind(sm[1], text, ts).run();
          if (before) later(onStatePut(env, sm[1], before, after));
          return json({ ok: true, ts }, 200, c);
        }
      }
    }
    return json({ error: "not found" }, 404, c);
  },
};
