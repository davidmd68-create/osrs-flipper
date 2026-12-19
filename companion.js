// Companion: Home dashboard, navigation, and the companion tools
// (Your edge, Fill check, Dumps & spikes, Membership, Game news, Money makers & runs, Skills, Goals, Slayer,
//  Group competition, Loot & drops). Data: OSRS Wiki (prices + data tables, CC BY-NC-SA 3.0), Dink via our tracker.
(function () {
'use strict';
const A = () => window.APP, $ = id => document.getElementById(id);
const fmt = n => A().fmt(n), esc = s => A().esc(String(s == null ? '' : s)), IMG = i => A().IMG(i || '');
const DAY = 864e5, HOUR = 36e5;
const SKILLS = ['Attack', 'Strength', 'Defence', 'Ranged', 'Prayer', 'Magic', 'Runecraft', 'Construction', 'Hitpoints', 'Agility', 'Herblore', 'Thieving', 'Crafting', 'Fletching', 'Slayer', 'Hunter', 'Mining', 'Smithing', 'Fishing', 'Cooking', 'Firemaking', 'Woodcutting', 'Farming', 'Sailing'];
const XP = (() => { const t = [0, 0]; let p = 0; for (let l = 1; l < 99; l++) { p += Math.floor(l + 300 * Math.pow(2, l / 7)); t.push(Math.floor(p / 4)); } return t; })();
const S = { get(k, d) { try { const v = localStorage.getItem('cp_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem('cp_' + k, JSON.stringify(v)); } catch { } } };
const DATA = {};
const load = n => DATA[n] || (DATA[n] = fetch('data/' + n + '.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null));
const pc = x => (x > 0 ? '+' : '') + (x * 100).toFixed(1) + '%';
const sgn = x => (x >= 0 ? '+' : '−') + fmt(Math.abs(x));
const hrsTxt = h => h == null || !isFinite(h) ? '—' : h < 1 ? Math.round(h * 60) + ' min' : h < 48 ? h.toFixed(1) + ' h' : Math.round(h / 24) + ' days';
const ago = t => { const m = (Date.now() - t) / 6e4; return m < 60 ? Math.max(1, Math.round(m)) + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };

// ---------- Prices by item name ----------
let NAME = null;
function byName(n) { if (!NAME) { NAME = {}; for (const m of A().map()) NAME[m.name.toLowerCase()] = m; } return NAME[String(n || '').toLowerCase()]; }
function buyPx(n, fb) { if (/^coins$/i.test(n)) return 1; const m = byName(n), l = m && A().LAT()[m.id]; return l && (l.high || l.low) ? (l.high || l.low) : (fb || null); }   // what you pay
function sellPx(n, fb) { if (/^coins$/i.test(n)) return 1; const m = byName(n), l = m && A().LAT()[m.id]; if (l && (l.low || l.high)) { const p = l.low || l.high; return p - A().tax(p); } return fb || null; } // what you get, after tax

// ---------- Player profile (WikiSync snapshot + live Dink + edits) ----------
const PF = { lv: {}, xp: {}, done: new Set(), rsn: '', src: '', ready: false };
async function profile(force) {
  if (PF.ready && !force) return PF;
  const rsn = (A().defaultRsn() || S.get('rsn', '') || '').toLowerCase(); PF.rsn = rsn;
  let snap = null, live = null;
  if (rsn) snap = await fetch('data/players/' + encodeURIComponent(rsn.replace(/ /g, '_')) + '.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null);
  try { live = await A().live(); } catch { }
  let edits = {}; try { edits = JSON.parse(localStorage.getItem('gp_lv_' + rsn) || '{}') || {}; } catch { }
  PF.lv = Object.assign({}, snap ? snap.levels : {}, live && live.levels || {}, edits);
  PF.xp = live && live.experience || {};
  let qe = []; try { qe = JSON.parse(localStorage.getItem('gp_q_' + rsn) || '[]') || []; } catch { }
  PF.done = new Set([...(snap ? snap.done : []), ...(live && live.quests || []), ...qe]);
  PF.src = live && live.levels ? 'Live from RuneLite' : snap ? 'WikiSync snapshot' : 'No profile yet';
  PF.when = live && (live.login || live.updated) || (snap && Date.parse(snap.timestamp)) || 0;
  PF.ready = true; return PF;
}
const lvl = s => PF.lv[s] || (s === 'Hitpoints' ? 10 : 1);
const xpOf = s => PF.xp[s] || XP[lvl(s)];
function combat() { const L = lvl; const base = .25 * (L('Defence') + L('Hitpoints') + Math.floor(L('Prayer') / 2)); return Math.floor(base + Math.max(.325 * (L('Attack') + L('Strength')), .325 * Math.floor(L('Ranged') * 1.5), .325 * Math.floor(L('Magic') * 1.5))); }

// ---------- Navigation: Home | Money | Planner | Group | Brett's Corner ----------
const GROUPS = [
  ['home', 'Home', 'Home', 'Amulet of glory', [['home', 'Home'], ['timers', 'Timers'], ['tips', 'Did you know']]],
  ['brett', "Brett's Corner", 'Brett', 'Blue partyhat', [['plan', 'Flip plan'], ['morn', 'My trades'], ['mkt', 'Market'], ['hist', 'Results'], ['edge', 'Your edge'], ['brett', "Brett's picks"]]],
  ['combat', 'Combat', 'Combat', 'Rune scimitar', [['char', 'My character'], ['gear', 'Gear planner'], ['bosses', 'Bossing'], ['mykills', 'My kills'], ['slayer', 'Slayer'], ['pk', 'PK'], ['clues', 'Clues'], ['clog', 'Collection log']]],
  ['skills', 'Skills', 'Skills', 'Prayer potion(4)', [['overview', 'All skills'], ['xp', 'XP tracker'], ['skills', 'Cheapest training']]],
  ['quests', 'Quests', 'Quests', 'Holy symbol', [['goals', 'Goal planner'], ['quests', 'Quest list'], ['diaries', 'Diaries'], ['ca', 'Combat tasks']]],
  ['money', 'Money', 'Money', 'Gold ore', [['runs', 'Money makers'], ['alch', 'High alch']]],
  ['group', 'Clan', 'Clan', 'Ring of wealth', [['cnews', 'Newsboard'], ['cmembers', 'Members'], ['cgoals', 'Clan goals'], ['ctrade', 'Trade board'], ['csplit', 'Loot splits'], ['comp', 'Competition'], ['loot', 'Loot & drops'], ['feedback', 'Feedback']]]];
const NEW = { char: ['My character', 'My character', 'What you\'re wearing, and a dressing room to try any gear: full stats, requirements, cost, damage and how it looks, before you buy.', 'Rune full helm'],
  home: ['Home', 'Your companion', 'Everything for your account today: progress, money, gear and your group.', 'Amulet of glory'],
  runs: ['Money makers', 'Money guide', 'Every way to make money in the game: what it pays at today\'s prices, and the skills, quests and items you need.', 'Gold ore'],
  cnews: ['Newsboard', 'Clan newsboard', 'What\'s on in the game, what the clan has planned, and what we can all do together right now.', 'Ring of wealth'],
  mykills: ['My kills', 'My kills', 'Your real boss results from Dink: kill times, personal bests, GP per hour and dry streaks.', 'Dragon warhammer'],
  diaries: ['Diaries', 'Achievement Diaries', 'Every diary tier: how far along you are, and which are closest to done.', 'Explorer\'s ring 4'],
  ca: ['Combat tasks', 'Combat Achievements', 'Every combat task, what you\'ve done, and easy wins at bosses you already kill.', 'Ghommal\'s hilt 1'],
  xp: ['XP tracker', 'XP tracker', 'Your gains today, this week and this month, your best day, and time to 99 at your own pace.', 'Lamp'],
  clues: ['Clues', 'Clue scrolls', 'Your clan\'s real casket values and the best places to get each tier.', 'Reward casket (hard)'],
  clog: ['Collection log', 'Collection log', 'What you\'ve logged and the easiest slots to get next from what you already kill.', 'Collection log'],
  timers: ['Timers', 'Timers and alerts', 'Farming, birdhouse and weekly timers, plus phone alerts for timers, GE offers and clan plans.', 'Watch'],
  tips: ['Did you know', 'Did you know?', 'Tips that apply to your account, for new players and veterans alike. Tap any tip for the full story.', 'Book of knowledge'],
  cmembers: ['Members', 'Clan members', 'Everyone\'s progress side by side, live from Dink: levels, quests, diaries, combat tasks, collection log, Slayer and pets.', 'Ring of wealth'],
  ctrade: ['Trade board', 'Clan trade board', 'Buy and sell with clanmates: no GE tax, no buy limits, fair middle prices. In-game gold only.', 'Coins'],
  csplit: ['Loot splits', 'Loot splits', 'Split group drops fairly at today\'s prices and track who has been paid.', 'Zaryte vambraces'],
  cgoals: ['Clan goals', 'Clan goals', 'Goals the whole clan works on together, with progress filled in automatically.', 'Lamp'],
  edge: ['Your edge', 'Your edge', 'What actually works for you: your own flipping record, item by item.', 'Ring of wealth'],
  skills: ['Skills', 'Skills', 'The cheapest and fastest ways to train, at today\'s prices and your levels.', 'Prayer potion(4)'],
  goals: ['Goals', 'Goals', 'Pick a quest goal and see every quest and level still in the way.', 'Holy symbol'],
  slayer: ['Slayer', 'Slayer', 'Your task: where to go, what it\'s worth, and the gear to bring.', 'Slayer ring (8)'],
  comp: ['Competition', 'This week\'s competition', 'Friendly weekly leaderboards: flip profit, XP gained and loot. No wagering.', 'Ring of dueling(8)'],
  feedback: ['Feedback', 'Feedback inbox', 'Problems and ideas from the group, plus errors the site caught by itself. Fixed ones get marked done.', 'Papyrus'],
  bosses: ['Bossing', 'Bossing', 'Every boss ranked for you: kill time and GP per hour with the best gear your budget buys.', 'Dragon warhammer'],
  pk: ['PK', 'Player killing', 'Your PK record from Dink, plus gear and risk planning for your build.', 'Rune scimitar'],
  overview: ['All skills', 'All skills', 'Every skill at a glance: XP to the next level and to 99, and the cheapest way there.', 'Prayer potion(4)'],
  quests: ['Quest list', 'Quest list', 'Every quest: what you can start right now, what is blocked and why, and what is done.', 'Holy symbol'],
  alch: ['High alch', 'High alch', 'Items that make money with High Level Alchemy at live prices, with buy limits.', 'Nature rune'],
  loot: ['Loot & drops', 'Loot & drops', 'Drops, kill counts, pets and deaths, recorded automatically by Dink.', 'Dragon chainbody'] };
const viewGroup = v => (GROUPS.find(g => g[4].some(x => x[0] === v)) || GROUPS[0])[0];
let CUR = 'home';
function show(v) {
  document.querySelectorAll('main > section[id^="v-"]').forEach(s => { s.hidden = s.id !== 'v-' + v; });
  CUR = v; const g = viewGroup(v); S.set('last_' + g, v);
  document.querySelectorAll('#mnav button').forEach(b => b.setAttribute('aria-selected', b.dataset.m === g));
  const G = GROUPS.find(x => x[0] === g), sub = $('subnav');
  sub.innerHTML = G[4].length > 1 ? G[4].map(([id, l]) => '<button data-go="' + id + '"' + (id === v ? ' aria-pressed="true"' : '') + '>' + esc(l) + '</button>').join('') : '';
  sub.hidden = G[4].length < 2;
  const sb = $('setbox'); if (sb) sb.style.display = v === 'plan' ? '' : 'none';
  if (RENDER[v]) RENDER[v]();
  setTimeout(sectionize, 60);
}
const go = v => { const b = $('t-' + v); if (b) b.click(); else show(v); };
function buildNav() {
  const tabs = document.querySelector('.tabs');
  // keep the original (now hidden) per-view buttons: other code and the tour click them
  const views = [...new Set(GROUPS.flatMap(g => g[4].map(x => x[0])).concat(['help']))];
  for (const v of views) { let b = $('t-' + v); if (!b) { b = document.createElement('button'); b.id = 't-' + v; tabs.append(b); } b.style.display = 'none'; b.onclick = () => show(v); }
  const nav = document.createElement('div'); nav.id = 'mnav'; nav.className = 'tabs'; nav.setAttribute('role', 'tablist');
  nav.innerHTML = GROUPS.map(([id, l, s]) => '<button role="tab" data-m="' + id + '"><span class="tl">' + esc(l) + '</span><span class="ts">' + esc(s) + '</span></button>').join('');
  tabs.before(nav); tabs.style.display = 'none';
  const sub = document.createElement('div'); sub.id = 'subnav'; sub.className = 'subnav'; nav.after(sub);
  nav.addEventListener('click', e => { const b = e.target.closest('button[data-m]'); if (!b) return; const G = GROUPS.find(x => x[0] === b.dataset.m), last = S.get('last_' + G[0], ''); go(G[4].some(x => x[0] === last) ? last : G[4][0][0]); window.scrollTo({ top: 0 }); });
  // icons for the main tabs
  for (const [id, , , icon] of GROUPS) { const m = byName(icon); if (m) { const i = document.createElement('img'); i.src = IMG(m.icon); i.alt = ''; nav.querySelector('[data-m="' + id + '"]').prepend(i); } }
  // new sections
  const main = document.querySelector('main');
  for (const [v, [, title, sub2, icon]] of Object.entries(NEW)) {
    if ($('v-' + v)) continue;
    const s = document.createElement('section'); s.id = 'v-' + v; s.hidden = true;
    const m = byName(icon);
    s.innerHTML = '<div class="sec-hero">' + (m ? '<img src="' + IMG(m.icon) + '" alt="">' : '') + '<div><b>' + esc(title) + '</b><span>' + esc(sub2) + '</span></div></div><div id="' + v + '-body"><p>Loading…</p></div>';
    main.append(s);
  }
  // flipping settings live inside the Flip plan, not the site header
  const sb = $('setbox'), vp = $('v-plan'); if (sb && vp) { const hero = vp.querySelector('.sec-hero'); vp.insertBefore(sb, hero ? hero.nextSibling : vp.firstChild); sb.style.marginTop = '12px'; }
  // the market tab gets dumps, membership and news above the lookup
  const mk = $('v-mkt'); if (mk && !$('mk-extra')) { const d = document.createElement('div'); d.id = 'mk-extra'; const hero = mk.querySelector('.sec-hero'); mk.insertBefore(d, hero ? hero.nextSibling : mk.firstChild); }
  // results tab: competition and loot have their own screens; Your edge moved to Money
}

// ---------- Generic helpers ----------
function card(title, body, opts = {}) { return '<div class="card' + (opts.cls ? ' ' + opts.cls : '') + '">' + (title ? '<div class="hd">' + (opts.icon ? '<img src="' + IMG(opts.icon) + '" alt="">' : '') + '<div><h3>' + title + '</h3>' + (opts.tag || '') + '</div></div>' : '') + body + '</div>'; }
const iconOf = n => { const m = byName(n) || byName('Gold bar'); return m ? m.icon : ''; };
const lk = (n, label) => { const m = byName(n); return m ? '<a href="#" data-lkgo="' + m.id + '" style="color:inherit">' + esc(label || n) + '</a>' : esc(label || n); };
const tbl = (head, rows) => '<div class="scroll"><table class="bk"><thead><tr>' + head.map(h => '<th>' + h + '</th>').join('') + '</tr></thead><tbody>' + (rows.join('') || '<tr><td colspan="' + head.length + '">Nothing yet.</td></tr>') + '</tbody></table></div>';
function people() { const G = A().G(); return [...new Set([...(G.people || []).map(p => p.name), ...(G.trades || []).map(t => t.person)])]; }
function me() { return A().G().me || ''; }

// ---------- Events from the tracker (loot, KC, slayer, deaths, PK, levels, quests, XP) ----------
let EV = { list: [], last: 0, t: 0 };
async function events() {
  const G = A().G(); if (!G.on || !G.code) return [];
  if (Date.now() - EV.t < 60e3) return EV.list;
  try { const j = await A().gFetch('/api/events?since=' + EV.last); if (j.events && j.events.length) { const seen = new Set(EV.list.map(e => e.id)); for (const e of j.events) if (!seen.has(e.id)) EV.list.push(e); EV.last = Math.max(...EV.list.map(e => e.ts)); } EV.t = Date.now(); } catch { }
  return EV.list;
}
const lootValue = e => (e.data.items || []).reduce((a, x) => a + (x.priceEach || 0) * (x.quantity || 0), 0);

// =====================================================================================
// 1. YOUR EDGE: personal flip analytics
// =====================================================================================
function flipsFor(who) { const { D } = A().gData(); return D.flips.filter(f => !who || who === 'All' || f.person === who); }
function edgeStats(fl) {
  const by = {};
  for (const f of fl) {
    const k = f.id, cost = f.b * f.q, hold = f.bt ? Math.max(.05, (f.ts - f.bt) / HOUR) : null;
    const e = by[k] = by[k] || { id: k, n: f.n, flips: 0, q: 0, p: 0, win: 0, cost: 0, hold: [], tax: 0 };
    e.flips++; e.q += f.q; e.p += f.p; e.win += f.p > 0 ? 1 : 0; e.cost += cost; if (hold != null) e.hold.push(hold); e.tax += A().tax(f.s) * f.q;
  }
  return Object.values(by).map(e => { const h = e.hold.length ? e.hold.reduce((a, b) => a + b, 0) / e.hold.length : null; return { ...e, h, rd: h ? e.p / e.cost / (h / 24) : null }; });
}
function renderEdge() {
  const G = A().G(), el = $('edge-body');
  if (!G.on) { el.innerHTML = '<p class="warn">Turn on <b>Clan sync</b> at the top to see your own record. Flips are recorded automatically by Dink.</p>'; return; }
  const who = S.get('edge_who', me() || 'All'), ps = people();
  const fl = flipsFor(who), st = edgeStats(fl).sort((a, b) => b.p - a.p);
  const tot = fl.reduce((a, f) => a + f.p, 0), wins = fl.filter(f => f.p > 0).length, tax = st.reduce((a, e) => a + e.tax, 0);
  const holds = fl.filter(f => f.bt).map(f => (f.ts - f.bt) / HOUR), avgHold = holds.length ? holds.reduce((a, b) => a + b, 0) / holds.length : null;
  const hours = Array.from({ length: 24 }, () => ({ n: 0, r: 0 }));
  for (const f of fl) if (f.bt) { const h = new Date(f.bt).getHours(); hours[h].n++; hours[h].r += f.p / (f.b * f.q); }
  const bestH = hours.map((x, h) => ({ h, n: x.n, r: x.n ? x.r / x.n : 0 })).filter(x => x.n >= 2).sort((a, b) => b.r - a.r).slice(0, 3);
  const losers = st.filter(e => e.p < 0 && e.flips >= 2);
  el.innerHTML = '<div class="chips" style="margin-top:10px">' + ['All', ...ps].map(n => '<button data-edgewho="' + esc(n) + '"' + (n === who ? ' style="outline:3px solid var(--acc)"' : '') + '>' + esc(n) + '</button>').join('') + '</div>' +
    (fl.length ? '<div class="sum" style="margin-top:12px"><div><span>Profit after tax</span><b class="' + (tot >= 0 ? 'up' : 'dn') + '">' + sgn(tot) + '</b><span>' + fl.length + ' flips</span></div><div><span>Win rate</span><b>' + Math.round(wins / fl.length * 100) + '%</b><span>flips that made money</span></div><div><span>Average hold</span><b>' + hrsTxt(avgHold) + '</b><span>buy fill to sale</span></div><div><span>GE tax paid</span><b>' + fmt(tax) + '</b><span>2% on sales</span></div></div>' +
      (bestH.length ? '<p class="ex" style="font-style:normal;margin-top:10px">Your best times to buy (by return per flip): ' + bestH.map(x => '<b>' + String(x.h).padStart(2, '0') + ':00</b> (' + pc(x.r) + ', ' + x.n + ' flips)').join(' · ') + '</p>' : '') +
      (losers.length ? '<p class="warn">Items that keep losing you money: ' + losers.map(e => lk(e.n) + ' (' + sgn(e.p) + ' over ' + e.flips + ')').join(', ') + '. They are tagged on your flip plan.</p>' : '') +
      '<h2>Item by item</h2>' + tbl(['Item', 'Flips', 'Win rate', 'Profit', 'Avg hold', 'Return per day<span class="qm" tabindex="0" role="button">?<span class="tipbox">Profit divided by gold tied up, per day held. Higher means the item earns faster for the cash it needs.</span></span>'],
        st.map(e => '<tr><td>' + lk(e.n) + '</td><td>' + e.flips + '</td><td>' + Math.round(e.win / e.flips * 100) + '%</td><td class="' + (e.p >= 0 ? 'up' : 'dn') + '">' + sgn(e.p) + '</td><td>' + hrsTxt(e.h) + '</td><td>' + (e.rd != null ? pc(e.rd) : '—') + '</td></tr>'))
      : '<p style="margin-top:12px">No completed flips yet for ' + esc(who) + '. Once a buy and its sale both come through Dink, they show up here.</p>');
}
function cardTag(id) {
  const out = [];
  try {
    const G = A().G(); if (G.on && me()) { const e = edgeStats(flipsFor(me())).find(x => x.id === id); if (e && e.flips >= 2) out.push(e.p < 0 ? '<span class="tag L" title="Your own record on this item">You lost ' + fmt(-e.p) + ' over ' + e.flips + '</span>' : '<span class="tag H" title="Your own record on this item">Your record ' + sgn(e.p) + '</span>'); }
    if (NEWS_IDS.has(id)) out.push('<span class="tag M" title="Mentioned in recent game news. Prices often move on update day.">In the news</span>');
  } catch { }
  return out.length ? ' ' + out.join(' ') : '';
}

// =====================================================================================
// 2. FILL CHECK: will my buy offer fill?
// =====================================================================================
const TS = {};
async function series(id) { const c = TS[id]; if (c && Date.now() - c.t < 5 * 6e4) return c.d; const j = await fetch('https://prices.runescape.wiki/api/v1/osrs/timeseries?timestep=5m&id=' + id).then(r => r.json()).catch(() => null); const d = j && j.data || []; TS[id] = { t: Date.now(), d }; return d; }
const SHARE = .25;   // assume we get about a quarter of the matching sell volume (other buyers compete at the same price)
function fillCheck(d, price, qty, hours) {
  const last = d.filter(x => x.timestamp * 1000 > Date.now() - DAY && x.avgLowPrice && x.lowPriceVolume);
  if (last.length < 12) return null;
  const span = Math.max(1, (Date.now() - last[0].timestamp * 1000) / HOUR), k = hours / span * SHARE;
  const vol = p => last.reduce((a, x) => a + (x.avgLowPrice <= p ? x.lowPriceVolume : 0), 0);
  const exp = vol(price) * k, chance = Math.min(1, exp / qty);
  const prices = [...new Set(last.map(x => x.avgLowPrice))].sort((a, b) => a - b);
  const need = prices.find(p => vol(p) * k >= qty);
  return { chance, exp, need };
}
// Fill-aware pricing (added after reviewing Dec 14-15: 4 of 10 picks never filled, one by just 18 gp).
// If an offer is unlikely to fill in the trading window, raise the buy price to where recent trades say it
// will fill, but only while at least half the margin survives. Thin markets lose High confidence.
async function smartFill() {
  const plan = A().plan(); if (!plan.length) return false;
  const hrs = A().hrs(); let changed = false;
  for (const p of plan) {
    if (p._sf) continue; p._sf = true;
    const d = await series(p.id), last = d.filter(x => x.timestamp * 1000 > Date.now() - DAY);
    p.cov = last.filter(x => x.lowPriceVolume > 0).length / 288;
    const f = fillCheck(d, p.b, p.q, hrs);
    if (f && f.chance < .9 && f.need && f.need > p.b) {
      const m2 = p.s - A().tax(p.s) - f.need;
      if (m2 > 0 && m2 >= p.m * .5) { const cost0 = p.q * p.b; p.b0 = p.b; p.b = f.need; p.m = m2; p.q = Math.max(1, Math.floor(cost0 / p.b)); }
    }
    const f2 = fillCheck(d, p.b, p.q, hrs); p.fillc = f2 ? f2.chance : null;
    if (p.cov < .25 && p.c === 'H') { p.c = 'M'; p.thin = 1; }
    p.cost = p.q * p.b; p.pro = p.q * p.m; p.exp = p.pro * Math.min(p.rate, p.fillc != null ? Math.max(p.fillc, .05) : p.rate);
    changed = true;
  }
  // Swap out picks that still won't fill for the next-best candidates that will (keeps the budget working)
  const plan2 = A().plan(), inPlan = new Set(plan2.map(p => p.id)), pool = A().back().filter(i => !inPlan.has(i.id)); let tries = 0;
  for (let k = 0; k < plan2.length && tries < 12; k++) {
    const p = plan2[k]; if (p.fillc == null || p.fillc >= .3) continue;
    for (; pool.length && tries < 12;) {
      const i = pool.shift(); tries++; if (inPlan.has(i.id) || !i.b) continue;
      const q = Math.min(i.q0 || i.q || 1, Math.floor(p.cost / i.b)); if (q < 1) continue;
      const d = await series(i.id), f = fillCheck(d, i.b, q, hrs); if (!f || f.chance < .6) continue;
      const last = d.filter(x => x.timestamp * 1000 > Date.now() - DAY), cov = last.filter(x => x.lowPriceVolume > 0).length / 288;
      const n = { ...i, q, _sf: true, cov, fillc: f.chance, swapped: p.n };
      if (cov < .25 && n.c === 'H') { n.c = 'M'; n.thin = 1; }
      n.cost = q * n.b; n.pro = q * n.m; n.exp = n.pro * Math.min(n.rate, Math.max(f.chance, .05));
      plan2[k] = n; inPlan.add(n.id); changed = true; break;
    }
  }
  return changed;
}
let fillBusy = false;
async function annotateFills() {
  if (fillBusy) return; fillBusy = true;
  try {
    if (await smartFill()) { A().planRefresh(); }
    const hrs = A().hrs();
    for (const c of document.querySelectorAll('#plan .card')) {
      const btn = c.querySelector('[data-placed]'); if (!btn || c.querySelector('.fillchk')) continue;
      const id = +btn.dataset.placed, p = A().plan().find(x => x.id === id); if (!p) continue;
      const d = await series(id), f = fillCheck(d, p.b, p.q, hrs);
      const el = document.createElement('p'); el.className = 'fillchk'; el.style.cssText = 'font-size:13px;margin:6px 0 0;color:var(--mut)';
      el.innerHTML = (p.swapped ? '<b style="color:var(--gold2)">Swapped in</b> for ' + esc(p.swapped) + ', which was unlikely to fill. ' : '') + (p.b0 ? '<b style="color:var(--gold2)">Buy raised from ' + p.b0.toLocaleString() + ' to ' + p.b.toLocaleString() + '</b> so it actually fills. ' : '') + (p.thin ? '<b style="color:var(--gold2)">Thin market:</b> trades in only ' + Math.round(p.cov * 100) + '% of 5-minute windows today. ' : '') + (f ? 'Fill check: about <b style="color:var(--ink)">' + Math.round(f.chance * 100) + '%</b> of ' + p.q.toLocaleString() + ' likely to fill in ' + (hrs < 1 ? Math.round(hrs * 60) + ' min' : hrs + ' h') + '.' + (f.chance < .9 && f.need ? ' To fill all, offer about <b style="color:var(--ink)">' + f.need.toLocaleString() + '</b> gp.' : '') + ' <span class="qm" tabindex="0" role="button">?<span class="tipbox">From the last 24 hours of trades: how much sold at or below your offer price, scaled to your trading time, assuming you win about 1 in 4 of those sales against other buyers.</span></span>'
        : 'Fill check: not enough recent trades to estimate.');
      const act = c.querySelector('.act'); if (act) act.after(el);
    }
    for (const c of document.querySelectorAll('#g-open .card')) {
      if (c.querySelector('.fillchk') || !/Buying/.test(c.innerText)) continue;
      const nm = c.querySelector('h3') && c.querySelector('h3').textContent, m = byName(nm); if (!m) continue;
      const kv = c.innerText.match(/Filled so far\s*([\d,]+)(?:\s*of\s*([\d,]+))?[\s\S]*Offer price\s*([\d,]+)/); if (!kv) continue;
      const done = +kv[1].replace(/,/g, ''), want = kv[2] ? +kv[2].replace(/,/g, '') : 0, price = +kv[3].replace(/,/g, ''); if (!want || want <= done) continue;
      const f = fillCheck(await series(m.id), price, want - done, A().hrs()); if (!f) continue;
      const el = document.createElement('p'); el.className = 'fillchk'; el.style.cssText = 'font-size:13px;margin:6px 0 0';
      el.innerHTML = f.chance >= .9 ? 'On track: the rest should fill at this price.' : 'Only about <b>' + Math.round(f.chance * 100) + '%</b> of the rest likely to fill.' + (f.need ? ' Raise to about <b>' + f.need.toLocaleString() + '</b> gp to fill it.' : '');
      c.append(el);
    }
  } finally { fillBusy = false; }
}

// =====================================================================================
// 6 + 10 + 11. MARKET EXTRAS: dumps & spikes, membership with gold, game news
// =====================================================================================
let FIVE = null, FIVE_T = 0, NEWS_IDS = new Set(), SEEN_DUMP = S.get('seen_dump', {});
async function fiveMin() { if (FIVE && Date.now() - FIVE_T < 110e3) return FIVE; const j = await fetch('https://prices.runescape.wiki/api/v1/osrs/5m').then(r => r.json()).catch(() => null); if (j) { FIVE = j.data; FIVE_T = Date.now(); } return FIVE; }
function moves() {
  const D = A().D24(), F = FIVE || {}, out = { dump: [], spike: [], thin: [] };
  for (const id in F) {
    const f = F[id], d = D[id], m = A().byId(+id); if (!f || !d || !m || !d.avgLowPrice || !d.avgHighPrice) continue;
    const vol24 = (d.highPriceVolume || 0) + (d.lowPriceVolume || 0);
    if (d.avgLowPrice < 5000) continue;
    const minV = Math.max(5, vol24 / 288 * .5), real = (ch, v) => vol24 >= 500 && v >= minV && Math.abs(ch) <= .6;
    if (f.avgLowPrice && f.lowPriceVolume >= 3) {
      const ch = f.avgLowPrice / d.avgLowPrice - 1;
      if (ch <= -.08) (real(ch, f.lowPriceVolume) ? out.dump : out.thin).push({ id: +id, m, ch, p: f.avgLowPrice, ref: d.avgLowPrice, sell: d.avgHighPrice, v: f.lowPriceVolume, vol24 });
    }
    if (f.avgHighPrice && f.highPriceVolume >= 3) {
      const ch = f.avgHighPrice / d.avgHighPrice - 1;
      if (ch >= .1) (real(ch, f.highPriceVolume) ? out.spike : out.thin).push({ id: +id, m, ch, p: f.avgHighPrice, ref: d.avgHighPrice, v: f.highPriceVolume, vol24 });
    }
  }
  out.dump.sort((a, b) => a.ch - b.ch); out.spike.sort((a, b) => b.ch - a.ch); out.thin.sort((a, b) => Math.abs(b.ch) - Math.abs(a.ch));
  return out;
}
async function renderMarketExtras() {
  const el = $('mk-extra'); if (!el) return;
  await fiveMin(); const mv = moves(), L = A().LAT();
  // alerts for new dumps
  if (S.get('dump_alerts', 0)) for (const x of mv.dump.slice(0, 5)) { if (!SEEN_DUMP[x.id] || Date.now() - SEEN_DUMP[x.id] > 6 * HOUR) { SEEN_DUMP[x.id] = Date.now(); A().alertOut('Dump: ' + x.m.name, 'Trading ' + pc(x.ch) + ' below its 24h average at ' + x.p.toLocaleString() + ' gp'); } }
  S.set('seen_dump', SEEN_DUMP);
  const row = (x, dump) => { const margin = dump ? x.sell - A().tax(x.sell) - x.p : null; return '<tr><td><img src="' + IMG(x.m.icon) + '" alt="" style="width:22px;height:22px;vertical-align:middle;margin-right:6px">' + lk(x.m.name) + '</td><td class="' + (dump ? 'dn' : 'up') + '">' + pc(x.ch) + '</td><td>' + x.p.toLocaleString() + '</td><td>' + x.ref.toLocaleString() + '</td>' + (dump ? '<td class="' + (margin > 0 ? 'up' : 'dn') + '">' + (margin > 0 ? '+' : '') + margin.toLocaleString() + '</td>' : '') + '<td>' + x.v.toLocaleString() + '</td></tr>'; };
  // membership with gold
  const bond = L[13190] ? L[13190].high : 0;
  let cover = '';
  try { const fl = flipsFor(me()).filter(f => f.ts > Date.now() - 14 * DAY), p14 = fl.reduce((a, f) => a + f.p, 0); if (fl.length && bond) cover = '<span>Your flips (last 14 days): ' + sgn(p14) + ' = ' + Math.round(p14 / bond * 100) + '% of a bond</span>'; } catch { }
  // news
  const news = await load('news');
  el.innerHTML = '<div class="sum" style="margin-top:14px"><div><span>Old school bond</span><b>' + fmt(bond) + '</b><span>14 days of membership</span></div><div><span>Membership with gold</span><b>' + fmt(bond / 14) + '</b><span>per day · ' + fmt(bond / 14 * 30) + ' per 30 days</span></div>' + (cover ? '<div><span>Paid by flipping?</span><b>' + cover.replace(/<\/?span>/g, '').split('=')[1] + '</b>' + cover + '</div>' : '') + '</div>' +
    '<h2>Dumps right now<span class="qm" tabindex="0" role="button">?<span class="tipbox">Items worth 5,000 gp or more selling at least 8% under their 24-hour average in the last 5 minutes, with real volume (500+ trades a day and normal 5-minute activity). Moves bigger than 60% are treated as possible manipulation. "Margin to average" is the 24h average sell price, after tax, minus today\'s dump price. Check the GE window before buying: a dump can keep falling.</span></span></h2>' +
    '<label style="flex-direction:row;align-items:center;gap:8px;font-weight:400;font-size:14px"><input type="checkbox" id="dumpAlert" style="width:18px;height:18px;min-height:0"' + (S.get('dump_alerts', 0) ? ' checked' : '') + '> Alert me about new dumps (uses the Alerts button at the top)</label>' +
    tbl(['Item', 'Vs 24h', 'Selling at', '24h average', 'Margin to average', '5-min trades'], mv.dump.slice(0, 10).map(x => row(x, true))) +
    '<h2>Spikes right now</h2>' + tbl(['Item', 'Vs 24h', 'Buying at', '24h average', '5-min trades'], mv.spike.slice(0, 8).map(x => row(x, false))) +
    (mv.thin.length ? '<p class="warn" style="font-size:14px">Thin-market warning: ' + mv.thin.slice(0, 6).map(x => esc(x.m.name) + ' ' + pc(x.ch)).join(', ') + '. Big moves on items with few trades are often manipulation. Avoid.</p>' : '') +
    (news && news.items && news.items.length ? '<h2>Game news<span class="qm" tabindex="0" role="button">?<span class="tipbox">Latest Old School news posts. Tradeable items named in a post are listed under it and tagged "In the news" on your flip plan. Prices often move on update day.</span></span></h2>' + newsHtml(news) : '');
  const cb = $('dumpAlert'); if (cb) cb.onchange = () => { S.set('dump_alerts', cb.checked ? 1 : 0); if (cb.checked) A().toast('Dump alerts on. Make sure Alerts (top of page) are turned on too.'); };
}
const STOP = new Set(['bones', 'coal', 'logs', 'feather', 'feathers', 'needle', 'hammer', 'bucket', 'knife', 'chisel', 'rope', 'spade', 'jug', 'cake', 'bread', 'pie', 'egg', 'water', 'clay', 'tin', 'iron', 'gold', 'silver', 'copper', 'bronze', 'steel', 'black', 'white', 'rune', 'runes', 'coins', 'key', 'map', 'staff', 'cape', 'boots', 'gloves', 'shield', 'potion', 'leather', 'ashes', 'shark', 'cheese', 'mushroom', 'seaweed', 'grapes', 'eye', 'tooth', 'axe', 'pickaxe', 'harpoon', 'net', 'tiara', 'book', 'ring', 'amulet', 'necklace', 'bracelet', 'arrow', 'bolts', 'bow', 'crossbow', 'sword', 'dagger', 'mace', 'whip', 'claws', 'spear', 'hasta', 'banana', 'cabbage', 'onion', 'potato', 'tomato', 'cog', 'barrel', 'chest', 'present', 'plank', 'nails', 'string', 'hat', 'mask', 'scroll', 'trident', 'crystal', 'shards', 'shard', 'scale', 'scales', 'sack', 'sacks', 'herb', 'seed', 'seeds']);
let NEWS_MATCH = null;
function newsMatches(text) {
  if (!NEWS_MATCH) { NEWS_MATCH = A().map().filter(m => m.name.length >= 6 && !STOP.has(m.name.toLowerCase()) && !/\(\d\)$/.test(m.name)).sort((a, b) => b.name.length - a.name.length); }
  const t = ' ' + text.toLowerCase().replace(/[^a-z0-9' ]/g, ' ').replace(/\s+/g, ' ') + ' ', hit = [];
  let rest = t;
  for (const m of NEWS_MATCH) { const k = ' ' + m.name.toLowerCase().replace(/[^a-z0-9' ]/g, ' ') + ' '; if (rest.includes(k)) { hit.push(m); rest = rest.split(k).join(' '); if (hit.length >= 12) break; } }
  return hit;
}
function newsHtml(news) {
  return news.items.slice(0, 6).map(n => { const ms = newsMatches(n.t + ' ' + n.x), d = Date.parse(n.d); if (Date.now() - d < 7 * DAY) ms.forEach(m => NEWS_IDS.add(m.id));
    return '<div class="card" style="margin-top:8px"><h3 style="margin:0"><a href="' + esc(n.u) + '" target="_blank" rel="noopener" style="color:inherit">' + esc(n.t) + '</a></h3><small style="color:var(--mut)">' + (d ? new Date(d).toLocaleDateString() : '') + '</small>' +
      (ms.length ? '<p style="font-size:14px;margin:6px 0 0">Items mentioned: ' + ms.map(m => '<a href="#" data-lkgo="' + m.id + '">' + esc(m.name) + '</a>').join(', ') + '</p>' : '') + '</div>'; }).join('');
}

// =====================================================================================
// 8. MONEY MAKERS & RUNS
// =====================================================================================
function questNames() { return DATA._qn || null; }
async function reqCheck(g) {
  const qs = await load('quests'); const QN = new Set(Object.keys(qs || {}));
  const sk = Object.entries(g.sk || {}).filter(([s, l]) => lvl(s) < l).map(([s, l]) => s + ' ' + l);
  const q = (g.q || []).filter(x => QN.has(x) && !PF.done.has(x));
  return { ok: !sk.length && !q.length, miss: [...sk, ...q] };
}
// A "charge" is a cost the Wiki names after a weapon (e.g. 200 x Scythe of vitur = 200 charges). If the item's GE price is
// far above the Wiki's unit value, it's a charge: keep the Wiki's per-charge value instead of pricing a whole weapon.
let CI = null;
function itemCI(n) {   // case-insensitive item lookup that also tries the uncharged/empty GE version
  if (!CI) { CI = new Map(); for (const m of A().map()) CI.set(m.name.toLowerCase(), m); }
  const k = String(n || '').toLowerCase().trim();
  return CI.get(k) || CI.get(k + ' (uncharged)') || CI.get(k + ' (empty)') || CI.get(k.replace(/^the /, '')) || null;
}
const ciPrice = n => { const m = itemCI(n), l = m && A().LAT()[m.id]; return l ? (l.high || l.low || 0) : 0; };
const isCharge = (n, v) => { if (!(v > 0)) return false; const p = ciPrice(n); return p > v * 20; };
// Gear a method assumes: weapons it burns charges of, plus items named after "using"/"with" in its title.
function gearOf(g) {
  const names = new Set(g.in.filter(([n, , , v]) => isCharge(n, v)).map(([n]) => n));
  const m = String(g.a || '').match(/\b(?:using|with)\s+(.+)$/i);
  if (m) for (const part of m[1].split(/,|\band\b|\//)) { const p = part.replace(/\(.*?\)/g, '').replace(/^(a|an|the)\s+/i, '').trim(); if (p && itemCI(p)) names.add(itemCI(p).name); }
  const list = [...names].map(n => ({ n: (itemCI(n) || { name: n }).name, p: ciPrice(n) })).filter(x => x.p > 0);
  return { list, total: list.reduce((a, x) => a + x.p, 0) };
}
const BIG_GEAR = 50e6;
function mmgProfit(g) {
  const side = (list, isOut) => { let live = 0, wiki = 0, miss = 0; for (const [n, q, , v] of list) { const p = isCharge(n, v) ? v : isOut ? sellPx(n, v) : buyPx(n, v); if (p == null) miss++; live += (p || 0) * q; wiki += (v || 0) * q; } return { live, wiki, miss }; };
  const o = side(g.out, true), i = side(g.in, false);
  const near = (a, b) => Math.abs(a - b) <= Math.max(2000, Math.abs(b) * .03);
  if (near(o.wiki - i.wiki, g.v)) return { live: o.live - i.live, consistent: true, miss: o.miss + i.miss };
  // Boss guides list drops per kill and supplies per hour; the Wiki's own total tells us the kills per hour it assumed.
  if (g.pk && o.wiki > 0) { const k = (g.v + i.wiki) / o.wiki; if (k >= 0.2 && k <= 3000) return { live: o.live * k - i.live, consistent: true, miss: o.miss + i.miss, kph: k }; }
  return { live: o.live - i.live, consistent: false, miss: o.miss + i.miss };
}
const recurMs = s => { const m = String(s).toLowerCase().match(/([\d.]+)\s*(minute|hour|day|week)/); if (!m) return /daily|day/.test(s) ? DAY : /week/.test(s) ? 7 * DAY : null; return +m[1] * { minute: 6e4, hour: HOUR, day: DAY, week: 7 * DAY }[m[2]]; };
function runsReady(mm) { const RT = S.get('runs', {}); return (mm || []).filter(g => g.rec && RT[g.pg]).map(g => ({ g, at: RT[g.pg] + (recurMs(g.rec) || 0) })).filter(x => x.at <= Date.now()); }

// =====================================================================================
// 3. SKILLS: GP per XP at live prices
// =====================================================================================
async function renderSkills() {
  const el = $('skills-body'); await profile(); const rc = await load('recipes'); if (!rc) { el.innerHTML = '<p>Recipe data is still building.</p>'; return; }
  const skills = [...new Set(rc.map(r => r.s))].filter(s => !['Attack', 'Strength', 'Defence', 'Ranged', 'Hitpoints'].includes(s)).sort();
  const sk = S.get('sk_skill', 'Prayer'), cur = lvl(sk), tgt = Math.min(99, Math.max(cur + 1, S.get('sk_tgt_' + sk, Math.min(99, cur + 5))));
  const need = Math.max(0, XP[tgt] - xpOf(sk)), sort = S.get('sk_sort', 'cheap');
  let skipped = 0;
  // Prayer methods whose extra costs (spell runes, wine, Magic levels) aren't in the recipe data are hidden rather than mis-priced
  const incomplete = r => r.s === 'Prayer' && (/offering|dark altar|libation/i.test(r.f || '') || /^ensouled/i.test(r.n));
  let hiddenPrayer = 0;
  const rows = rc.filter(r => r.s === sk && r.l <= Math.max(cur + 5, 1)).filter(r => incomplete(r) ? (hiddenPrayer++, false) : true).map(r => {
    let cost = 0, ok = true; for (const [n, q] of r.m) { const p = buyPx(n); if (p == null) { ok = false; break; } cost += p * q; }
    if (!ok) { skipped++; return null; }
    if (!r.m.length && r.s === 'Prayer') { const p = buyPx(r.n); if (p == null) { skipped++; return null; } cost = p; }   // bones/ashes: the item itself is used up
    const consumed = !r.m.length && r.s === 'Prayer', outP = consumed ? null : sellPx(r.n), gain = outP != null ? outP * r.oq : 0;
    const net = gain - cost, gpxp = -net / r.xp, xph = r.t > 0 ? r.xp * 3600 / (r.t * .6) : null;
    return { r, net, gpxp, xph, sellable: consumed || outP != null, locked: r.l > cur };
  }).filter(Boolean);
  // drop exact duplicates
  const seen = new Set(), uniq = rows.filter(x => { const k = x.r.n + '|' + x.r.xp + '|' + x.r.f + '|' + x.r.m.map(m => m[0]).join(','); if (seen.has(k)) return false; seen.add(k); return true; });
  uniq.sort((a, b) => (a.locked - b.locked) || (sort === 'fast' ? (b.xph || 0) - (a.xph || 0) : a.gpxp - b.gpxp));
  el.innerHTML = '<div class="f" style="max-width:760px;margin-top:10px"><label>Skill<select id="skSel">' + skills.map(s => '<option' + (s === sk ? ' selected' : '') + '>' + s + '</option>').join('') + '</select></label><label>Goal level<input id="skTgt" inputmode="numeric" value="' + tgt + '"></label><label>Sort by<select id="skSort"><option value="cheap"' + (sort === 'cheap' ? ' selected' : '') + '>Cheapest per XP</option><option value="fast"' + (sort === 'fast' ? ' selected' : '') + '>Fastest XP</option></select></label></div>' +
    '<div class="sum" style="margin-top:12px"><div><span>' + esc(sk) + ' level</span><b>' + cur + '</b><span>' + PF.src + '</span></div><div><span>XP to level ' + tgt + '</span><b>' + fmt(need) + '</b></div><div><span>Cheapest method</span><b>' + (uniq.find(x => !x.locked) ? esc(uniq.filter(x => !x.locked).sort((a, b) => a.gpxp - b.gpxp)[0].r.n) : '—') + '</b>' + (uniq.find(x => !x.locked) ? '<span>' + gpx(uniq.filter(x => !x.locked).sort((a, b) => a.gpxp - b.gpxp)[0].gpxp) + ' per XP</span>' : '') + '</div></div>' +
    tbl(['Method', 'Level', 'XP each', 'GP per XP<span class="qm" tabindex="0" role="button">?<span class="tipbox">Cost per XP at live prices: materials at the instant-buy price, minus what the product sells for after tax. Negative means you make money while training.</span></span>', 'XP/hour', 'Cost to goal', 'Time to goal'],
      uniq.slice(0, 40).map(x => '<tr' + (x.locked ? ' style="opacity:.5"' : '') + '><td>' + lk(x.r.n) + (x.r.f ? ' <small style="color:var(--mut)">at ' + esc(x.r.f) + '</small>' : '') + (x.r.m.length ? '<br><small style="color:var(--mut)">' + esc(x.r.m.map(m => (m[1] !== 1 ? m[1] + '× ' : '') + m[0]).join(' + ')) + '</small>' : '') + (x.sellable ? '' : ' <small style="color:var(--mut)">(product not sellable)</small>') + '</td><td>' + x.r.l + (x.locked ? ' 🔒' : '') + '</td><td>' + x.r.xp + '</td><td class="' + (x.gpxp <= 0 ? 'up' : '') + '">' + gpx(x.gpxp) + '</td><td>' + (x.xph ? fmt(x.xph) : '—') + '</td><td class="' + (x.gpxp <= 0 ? 'up' : 'dn') + '">' + (need ? sgn(-x.gpxp * need) : '—') + '</td><td>' + (x.xph && need ? hrsTxt(need / x.xph) : '—') + '</td></tr>')) +
    '<p class="ex" style="font-style:normal;font-size:13px">XP/hour assumes no banking or walking, so real rates are lower for bank-heavy methods. ' + (skipped ? skipped + ' methods with ingredients that aren\'t on the GE are hidden. ' : '') + (hiddenPrayer ? 'Offering spells, the Dark Altar, the libation bowl and ensouled heads are hidden until their rune and ingredient costs are in the data. ' : '') + 'Combat skills: use Gear → Train. Data: OSRS Wiki recipes (CC BY-NC-SA 3.0) and live GE prices.</p>';
  $('skSel').onchange = e => { S.set('sk_skill', e.target.value); renderSkills(); };
  $('skTgt').onchange = e => { S.set('sk_tgt_' + sk, Math.max(1, Math.min(99, parseInt(e.target.value) || cur + 1))); renderSkills(); };
  $('skSort').onchange = e => { S.set('sk_sort', e.target.value); renderSkills(); };
}
const gpx = v => v <= 0 ? '+' + Math.abs(v).toFixed(Math.abs(v) < 10 ? 1 : 0) + ' gp profit' : Math.abs(v).toFixed(Math.abs(v) < 10 ? 1 : 0) + ' gp';

// =====================================================================================
// 5. GOALS: quest requirement tree
// =====================================================================================
const qn = n => String(n).replace(/_/g, ' ').replace(/\//g, ' - ').replace(/\s+/g, ' ').trim();
function questTree(qs, name, acc = new Set()) { const q = qs[name]; if (!q) return acc; for (const p0 of q.pre) { const p = qn(p0); if (acc.has(p)) continue; acc.add(p); questTree(qs, qs[p] ? p : p0, acc); } return acc; }
async function renderGoals() {
  const el = $('goals-body'); await profile(); const qs = await load('quests'); if (!qs) { el.innerHTML = '<p>Quest data is still building.</p>'; return; }
  const names = Object.keys(qs).sort(), goal = S.get('goal', 'Monkey Madness II'), q = qs[goal];
  const tree = [...questTree(qs, goal)];
  const doneQ = n => PF.done.has(n) || (n.includes(' - ') && PF.done.has(n)) || (!n.includes(' - ') && PF.done.has(n));
  const todo = tree.filter(n => !doneQ(n)), done = tree.filter(doneQ);
  const skillNeed = {}; for (const n of [goal, ...todo]) { const r = qs[n] || qs[n.split(' - ')[0]]; if (!r) continue; for (const [s, l] of Object.entries(r.sk)) skillNeed[s] = Math.max(skillNeed[s] || 0, l); }
  const gaps = Object.entries(skillNeed).map(([s, l]) => ({ s, l, cur: lvl(s), xp: Math.max(0, XP[l] - xpOf(s)) })).sort((a, b) => b.xp - a.xp);
  const short = gaps.filter(g => g.cur < g.l);
  // order quests: ones whose own prerequisites are done first
  const order = todo.map(n => { const r = qs[n] || qs[n.split(' - ')[0]] || { pre: [], sk: {} }; const blocked = r.pre.filter(p => !doneQ(p)).length, lv = Object.entries(r.sk).filter(([s, l]) => lvl(s) < l); return { n, r, blocked, lv }; }).sort((a, b) => a.blocked - b.blocked || a.lv.length - b.lv.length);
  const isDone = PF.done.has(goal);
  el.innerHTML = '<div class="f" style="max-width:640px;margin-top:10px"><label>Goal quest<input id="goalIn" list="goalList" value="' + esc(goal) + '" autocomplete="off"><datalist id="goalList">' + names.map(n => '<option value="' + esc(n) + '">').join('') + '</datalist></label></div>' +
    (isDone ? '<p class="warn" style="margin-top:12px">You\'ve already completed ' + esc(goal) + '. Pick another goal.</p>' :
      '<div class="sum" style="margin-top:12px"><div><span>Quests still to do</span><b>' + todo.length + '</b><span>of ' + tree.length + ' required</span></div><div><span>Levels short</span><b>' + short.length + '</b><span>' + short.map(g => g.s).join(', ') + '</span></div><div><span>Difficulty · length</span><b>' + esc(q ? q.d : '') + '</b><span>' + esc(q ? q.len : '') + '</span></div><div><span>Profile</span><b>' + PF.done.size + ' quests done</b><span>' + PF.src + '</span></div></div>' +
      (short.length ? '<h2>Levels to train</h2>' + tbl(['Skill', 'You', 'Needed', 'XP to go', ''], short.map(g => '<tr><td>' + g.s + '</td><td>' + g.cur + '</td><td>' + g.l + '</td><td>' + fmt(g.xp) + '</td><td>' + (['Attack', 'Strength', 'Defence', 'Ranged', 'Magic', 'Hitpoints'].includes(g.s) ? '<button class="alt" data-go="gear" style="min-height:32px;padding:2px 10px;font-size:13px">Plan gear</button>' : '<button class="alt" data-skgo="' + g.s + '|' + g.l + '" style="min-height:32px;padding:2px 10px;font-size:13px">Cheapest way</button>') + '</td></tr>')) : '<p style="margin-top:12px">Your levels already meet every requirement.</p>') +
      '<h2>Quests in a sensible order</h2>' + tbl(['Quest', 'Ready?', 'Difficulty'], order.map(o => '<tr><td><a href="https://oldschool.runescape.wiki/w/' + encodeURIComponent(o.n.split(' - ')[0].replace(/ /g, '_')) + '" target="_blank" rel="noopener" style="color:inherit">' + esc(o.n) + '</a></td><td>' + (o.blocked ? '<span class="dn">after ' + o.blocked + ' more quest' + (o.blocked > 1 ? 's' : '') + '</span>' : o.lv.length ? '<span class="dn">needs ' + esc(o.lv.map(([s, l]) => s + ' ' + l).join(', ')) + '</span>' : '<b class="up">Ready now</b>') + '</td><td>' + esc(o.r.d || '') + '</td></tr>')) +
      (done.length ? '<details style="margin-top:12px"><summary>Already done (' + done.length + ')</summary><p style="font-size:14px">' + done.map(esc).join(', ') + '</p></details>' : '')) +
    '<p class="ex" style="font-style:normal;font-size:13px">Requirements from the OSRS Wiki quest data (CC BY-NC-SA 3.0); boostable levels are counted as needed. Completed quests update automatically through Dink, or tick them in Gear → My levels and quests.</p>';
  const inp = $('goalIn'); inp.onchange = () => { if (qs[inp.value]) { S.set('goal', inp.value); renderGoals(); } };
}
async function goalSummary() { const qs = await load('quests'); if (!qs) return null; const goal = S.get('goal', 'Monkey Madness II'); if (PF.done.has(goal)) return { goal, done: true }; const tree = [...questTree(qs, goal)], todo = tree.filter(n => !PF.done.has(n)); const need = {}; for (const n of [goal, ...todo]) { const r = qs[n] || qs[n.split(' - ')[0]]; if (r) for (const [s, l] of Object.entries(r.sk)) need[s] = Math.max(need[s] || 0, l); } const short = Object.entries(need).filter(([s, l]) => lvl(s) < l); return { goal, todo: todo.length, total: tree.length, short }; }

// =====================================================================================
// 7. SLAYER
// =====================================================================================
async function renderSlayer() {
  const el = $('slayer-body'); await profile(); const [sl, dr] = await Promise.all([load('slayer'), load('drops')]); if (!sl) { el.innerHTML = '<p>Slayer data is still building.</p>'; return; }
  const cats = [...new Set(sl.flatMap(m => m.cat))].filter(c => c !== 'Bosses').sort(), task = S.get('task', 'Abyssal Demons');
  const mons = sl.filter(m => m.cat.includes(task)).sort((a, b) => a.lv - b.lv || a.cb - b.cb);
  const sLv = lvl('Slayer');
  const rows = mons.map(m => { const gp = lootPerKill(dr, m.pg); return '<tr' + (m.lv > sLv ? ' style="opacity:.5"' : '') + '><td><a href="https://oldschool.runescape.wiki/w/' + encodeURIComponent(m.pg.replace(/ /g, '_')) + '" target="_blank" rel="noopener" style="color:inherit">' + esc(m.n) + '</a></td><td>' + (m.lv || 1) + (m.lv > sLv ? ' 🔒' : '') + '</td><td>' + m.cb + '</td><td>' + m.hp + '</td><td>' + (gp != null ? fmt(gp) : '—') + '</td><td>' + esc(m.by.map(x => x[0].toUpperCase() + x.slice(1)).join(', ')) + '</td><td><button class="alt" data-slgear="' + esc(m.n) + '" style="min-height:32px;padding:2px 10px;font-size:13px">Plan gear</button></td></tr>'; });
  el.innerHTML = '<div class="f" style="max-width:640px;margin-top:10px"><label>Your task<select id="taskSel">' + cats.map(c => '<option' + (c === task ? ' selected' : '') + '>' + esc(c) + '</option>').join('') + '</select></label></div>' +
    '<div class="sum" style="margin-top:12px"><div><span>Slayer level</span><b>' + sLv + '</b><span>' + PF.src + '</span></div><div><span>Slayer XP per kill</span><b>= monster HP</b><span>for most monsters</span></div></div>' +
    tbl(['Monster', 'Slayer level', 'Combat', 'Hitpoints', 'Loot per kill<span class="qm" tabindex="0" role="button">?<span class="tipbox">Average value of the drop table at live GE prices (instant-sell, after tax). Untradeable drops count as 0.</span></span>', 'Assigned by', ''], rows) +
    '<p class="ex" style="font-style:normal;font-size:13px">Plan gear opens the Gear planner against that monster with your budget and levels. Data: OSRS Wiki monster and drop data (CC BY-NC-SA 3.0).</p>';
  $('taskSel').onchange = e => { S.set('task', e.target.value); renderSlayer(); };
  el.insertAdjacentHTML('afterbegin', await liveStrip('slayer'));
  el.insertAdjacentHTML('beforeend', await slayerAdvisorHtml(sl, dr));
  el.querySelectorAll('[data-slm]').forEach(b => b.onclick = () => { S.set('sl_master', b.dataset.slm); renderSlayer(); });
}
function lootPerKill(dr, page, pref) {
  const lines = dr && dr[page]; if (!lines || !lines.length) return null;
  const srcs = [...new Set(lines.map(l => l[4]))], use = pref ? srcs.find(s => s.toLowerCase().includes(pref)) : (srcs.find(s => /post-quest|standard|normal/i.test(s)) || srcs[0]);
  let v = 0; for (const [n, q, rate, rolls, src] of lines) { if (src !== use) continue; const p = sellPx(n); if (p) v += p * q * rate * (rolls || 1); }
  return v;
}

// =====================================================================================
// 14. COMPETITION   9. LOOT & DROPS
// =====================================================================================
function weekStart() { const d = new Date(); d.setUTCHours(0, 0, 0, 0); const dow = (d.getUTCDay() + 6) % 7; return d.getTime() - dow * DAY; }
async function renderComp() {
  const el = $('comp-body'), G = A().G();
  if (!G.on) { el.innerHTML = '<p class="warn">Turn on <b>Clan sync</b> to join the weekly competition.</p>'; return; }
  const ev = await events(), ws = weekStart(), ps = people();
  const flips = flipsFor('All').filter(f => f.ts >= ws);
  const board = ps.map(p => {
    const fp = flips.filter(f => f.person === p).reduce((a, f) => a + f.p, 0);
    const xs = ev.filter(e => e.person === p && e.type === 'XP').sort((a, b) => a.ts - b.ts);
    const before = xs.filter(e => e.ts < ws).pop() || xs.find(e => e.ts >= ws), after = xs[xs.length - 1];
    const xp = before && after && after.ts >= ws ? (after.data.total || 0) - (before.data.total || 0) : null;
    const loot = ev.filter(e => e.person === p && e.type === 'LOOT' && e.ts >= ws).reduce((a, e) => a + lootValue(e), 0);
    return { p, fp, xp, loot };
  });
  const medal = (arr, k) => { const s = [...arr].filter(x => x[k] != null).sort((a, b) => b[k] - a[k]); return x => { const i = s.indexOf(x); return i === 0 && x[k] > 0 ? ' 🥇' : i === 1 && x[k] > 0 ? ' 🥈' : i === 2 && x[k] > 0 ? ' 🥉' : ''; }; };
  const mf = medal(board, 'fp'), mx = medal(board, 'xp'), ml = medal(board, 'loot');
  const end = new Date(ws + 7 * DAY);
  el.innerHTML = '<p style="margin-top:12px">Week of ' + new Date(ws).toLocaleDateString(undefined, { timeZone: 'UTC' }) + ' · resets ' + end.toLocaleString(undefined, { weekday: 'long', hour: 'numeric', minute: '2-digit' }) + '. Just for fun: no entry fees, no prizes in gold.</p>' +
    tbl(['Player', 'Flip profit', 'XP gained<span class="qm" tabindex="0" role="button">?<span class="tipbox">Total XP from Dink login snapshots: the first login this week (or last week\'s last) compared with the latest. Needs Dink\'s Login notifier.</span></span>', 'Loot value'], board.map(b => '<tr><td><b>' + esc(b.p) + '</b></td><td class="' + (b.fp >= 0 ? 'up' : 'dn') + '">' + sgn(b.fp) + mf(b) + '</td><td>' + (b.xp != null ? fmt(b.xp) + mx(b) : '—') + '</td><td>' + fmt(b.loot) + ml(b) + '</td></tr>'));
}
async function renderLoot() {
  const el = $('loot-body'), G = A().G();
  if (!G.on) { el.innerHTML = '<p class="warn">Turn on <b>Clan sync</b> to see loot. In Dink, turn on the Loot, Kill Count, Collection Log, Pet, Slayer, Death and Player Kill notifiers with your same link.</p>'; return; }
  const ev = await events(), who = S.get('loot_who', 'All'), ps = people(), mine = e => who === 'All' || e.person === who;
  const L = ev.filter(e => mine(e) && e.type === 'LOOT'), KC = {}, wk = Date.now() - 7 * DAY;
  for (const e of ev.filter(e => mine(e) && e.type === 'KILL_COUNT')) { const k = e.person + '|' + e.data.boss; KC[k] = { who: e.person, boss: e.data.boss, n: e.data.count, pb: e.data.isPersonalBest ? e.data.time : null, ts: e.ts }; }
  const deaths = ev.filter(e => mine(e) && e.type === 'DEATH'), pks = ev.filter(e => mine(e) && e.type === 'PLAYER_KILL'), pets = ev.filter(e => mine(e) && e.type === 'PET'), cl = ev.filter(e => mine(e) && e.type === 'COLLECTION');
  const bySrc = {}; for (const e of L) { const s = e.data.source || 'Unknown'; bySrc[s] = bySrc[s] || { s, v: 0, n: 0 }; bySrc[s].v += lootValue(e); bySrc[s].n++; }
  const big = L.flatMap(e => (e.data.items || []).map(x => ({ e, x, v: (x.priceEach || 0) * (x.quantity || 0) }))).sort((a, b) => b.v - a.v).slice(0, 10);
  const lost = deaths.reduce((a, e) => a + (e.data.valueLost || 0), 0);
  el.innerHTML = '<div class="chips" style="margin-top:10px">' + ['All', ...ps].map(n => '<button data-lootwho="' + esc(n) + '"' + (n === who ? ' style="outline:3px solid var(--acc)"' : '') + '>' + esc(n) + '</button>').join('') + '</div>' +
    '<div class="sum" style="margin-top:12px"><div><span>Loot value</span><b class="up">' + fmt(L.reduce((a, e) => a + lootValue(e), 0)) + '</b><span>last 7 days: ' + fmt(L.filter(e => e.ts > wk).reduce((a, e) => a + lootValue(e), 0)) + '</span></div><div><span>Deaths</span><b>' + deaths.length + '</b><span>' + fmt(lost) + ' lost</span></div><div><span>Player kills</span><b>' + pks.length + '</b></div><div><span>Pets · collection log</span><b>' + pets.length + ' · ' + cl.length + '</b><span>new slots logged</span></div></div>' +
    '<h2>Best drops</h2>' + tbl(['When', 'Who', 'Item', 'From', 'Value', 'Rarity'], big.map(b => '<tr><td>' + ago(b.e.ts) + '</td><td>' + esc(b.e.person) + '</td><td>' + lk(b.x.name, (b.x.quantity > 1 ? b.x.quantity + ' × ' : '') + b.x.name) + '</td><td>' + esc(b.e.data.source || '') + '</td><td>' + fmt(b.v) + '</td><td>' + (b.e.data.rarestProbability && b.x === (b.e.data.items || [])[0] ? '1 in ' + Math.round(1 / b.e.data.rarestProbability).toLocaleString() : '') + '</td></tr>')) +
    '<h2>Loot by source</h2>' + tbl(['Source', 'Drops', 'Total value', 'Average'], Object.values(bySrc).sort((a, b) => b.v - a.v).slice(0, 20).map(s => '<tr><td>' + esc(s.s) + '</td><td>' + s.n + '</td><td>' + fmt(s.v) + '</td><td>' + fmt(s.v / s.n) + '</td></tr>')) +
    '<h2>Kill counts</h2>' + tbl(['Who', 'Boss', 'Kill count', 'Personal best', 'Updated'], Object.values(KC).sort((a, b) => b.n - a.n).map(k => '<tr><td>' + esc(k.who) + '</td><td>' + esc(k.boss) + '</td><td>' + (k.n || 0).toLocaleString() + '</td><td>' + esc(k.pb || '') + '</td><td>' + ago(k.ts) + '</td></tr>'));
}

// =====================================================================================
// HOME
// =====================================================================================
async function bankCard() {
  const G = A().G(); if (!G.on || !me()) return '';
  try { const k = me().toLowerCase().replace(/[^a-z0-9_-]/g, ''), [p, h] = await Promise.all([stateGet('plugin_' + k), stateGet('bankhist_' + k)]); const b = p && p.bank; if (!b) return '';
    const hist = h || [], wk = hist.filter(x => Date.parse(x.d) <= Date.now() - 7 * DAY).pop(), ch = wk ? b.value - wk.v : null;
    return '<div class="sum" style="margin-top:10px"><div><span>Bank value (from RuneLite)</span><b>' + fmt(b.value) + '</b><span>' + (ch != null ? '<span class="' + (ch >= 0 ? 'up' : 'dn') + '">' + (ch >= 0 ? '+' : '−') + fmt(Math.abs(ch)) + '</span> this week · ' : '') + 'updated ' + ago(b.ts) + '</span></div>' +
      (b.top && b.top[0] ? '<div><span>Most valuable item</span><b>' + esc((A().byId(b.top[0].id) || {}).name || 'Item') + '</b><span>' + fmt(b.top[0].v) + '</span></div>' : '') + '</div>'; } catch { return ''; }
}
async function renderHome() {
  const el = $('home-body'); await profile(); const G = A().G(), mm = await load('mmg'), gs = await goalSummary(); try { await dinkStatus(); } catch { }
  const total = SKILLS.reduce((a, s) => a + (PF.lv[s] || (s === 'Hitpoints' ? 10 : 1)), 0);
  const todo = [];
  const lp = A().lastPlan(); const placed = lp ? lp.p.filter(p => !p.sold).length : 0;
  if (placed) todo.push(['Gold bar', '<b>' + placed + ' offer' + (placed > 1 ? 's' : '') + ' on the GE.</b> Check the sell advice.', 'morn']);
  const tmReady = Object.entries(A().TM()).filter(([, t]) => t + 4 * HOUR <= Date.now()).length; if (tmReady) todo.push(['Gold bar', '<b>' + tmReady + ' buy limit' + (tmReady > 1 ? 's' : '') + ' reset.</b> You can buy again.', 'morn']);
  if (DINK && DINK.onlyGe) todo.unshift(['Ring of wealth', '<b>Dink is only sending GE trades.</b> Login, levels, quests and loot aren\'t arriving. <a href="#" data-showsetup="1">See which switches to turn on</a>', 'home']);
  try { for (const l of await clanHomeLines()) todo.push(l); } catch { }
  try { const rt = await readyTimers(); if (rt.length) todo.push([rt[0].icon || 'Ranarr seed', '<b>' + (rt.length === 1 ? esc(rt[0].name) + ' is ready.' : rt.length + ' timers are ready: ' + rt.slice(0, 3).map(x => esc(x.name)).join(', ') + '.') + '</b>', 'timers']); } catch { }
  for (const r of runsReady(mm).slice(0, 3)) { const pr = mmgProfit(r.g); todo.push(['Ranarr seed', '<b>' + esc(r.g.a || r.g.pg) + ' is ready.</b> ' + (pr.consistent ? sgn(pr.live) + ' at today\'s prices.' : ''), 'runs']); }
  if (gs && !gs.done) todo.push(['Holy symbol', '<b>' + esc(gs.goal) + ':</b> ' + gs.todo + ' quest' + (gs.todo === 1 ? '' : 's') + ' and ' + gs.short.length + ' level' + (gs.short.length === 1 ? '' : 's') + ' to go' + (gs.short.length ? ' (' + gs.short.slice(0, 3).map(([s, l]) => s + ' ' + l).join(', ') + ')' : '') + '.', 'goals']);
  const p0 = A().plan()[0]; if (p0) todo.push([p0.n, '<b>Top flip:</b> ' + esc(p0.n) + ', buy at ' + p0.b.toLocaleString() + ' gp, likely +' + fmt(p0.exp) + '.', 'plan']);
  if (!G.on) todo.push(['Ring of wealth', '<b>Connect your account:</b> turn on Clan sync and Dink so trades, loot, levels and quests record themselves.', 'hist']);
  // group feed
  let feed = [];
  if (G.on) {
    const ev = await events();
    feed = ev.filter(e => ['LOOT', 'LEVEL', 'QUEST', 'PET', 'COLLECTION', 'KILL_COUNT'].includes(e.type)).map(e => ({ ts: e.ts, t: e.type === 'LOOT' ? esc(e.person) + ' got ' + esc(((e.data.items || []).sort((a, b) => b.priceEach * b.quantity - a.priceEach * a.quantity)[0] || {}).name || 'loot') + ' (' + fmt(lootValue(e)) + ') from ' + esc(e.data.source || '') : e.type === 'LEVEL' ? esc(e.person) + ' reached ' + Object.entries(e.data.skills || {}).map(([s, l]) => s + ' ' + l).join(', ') : e.type === 'QUEST' ? esc(e.person) + ' completed ' + esc(e.data.quest) : e.type === 'PET' ? esc(e.person) + ' got a pet: ' + esc(e.data.petName || '') : e.type === 'COLLECTION' ? esc(e.person) + ' logged ' + esc(e.data.itemName || '') : esc(e.person) + ': ' + esc(e.data.boss || '') + ' kill ' + (e.data.count || '') }))
      .concat(flipsFor('All').slice(-30).map(f => ({ ts: f.ts, t: esc(f.person) + ' flipped ' + esc(f.n) + ' for ' + sgn(f.p) })))
      .sort((a, b) => b.ts - a.ts).slice(0, 10);
  }
  await fiveMin(); const mv = moves(), L = A().LAT();
  const tools = [['plan', 'Blue partyhat', "Brett's Corner", 'The flipping desk: plan, trades, market, results'], ['gear', 'Rune scimitar', 'Gear planner', 'Best gear for your budget: train, boss, PK'], ['bosses', 'Dragon warhammer', 'Bossing', 'Every boss ranked by GP/hour for you'], ['slayer', 'Slayer ring (8)', 'Slayer', 'Your task, its loot and your gear'], ['overview', 'Prayer potion(4)', 'All skills', 'XP to go and the cheapest way'], ['goals', 'Holy symbol', 'Goal planner', 'Every quest and level to your goal'], ['quests', 'Holy symbol', 'Quest list', 'What you can start right now'], ['runs', 'Gold ore', 'Money guide', 'Every way to make money and what it needs'], ['cnews', 'Ring of wealth', 'Clan newsboard', 'Plans, game news, what we can do together'], ['cgoals', 'Lamp', 'Clan goals', 'Goals the clan chases together'], ['ctrade', 'Coins', 'Trade board', 'Trade with clanmates, no GE tax'], ['csplit', 'Zaryte vambraces', 'Loot splits', 'Fair shares for group drops'], ['alch', 'Nature rune', 'High alch', 'Profitable alchs right now'], ['loot', 'Dragon chainbody', 'Loot & drops', 'Drops, kill counts, pets'], ['comp', 'Ring of dueling(8)', 'Competition', 'This week with your group']];
  el.innerHTML = greetHtml() + (setupNeeded() ? setupHtml() : '') + whatsNewHtml() +
    '<div class="sum" style="margin-top:12px"><div><span>Character</span><b>' + esc(PF.rsn || 'Not set') + '</b><span>' + PF.src + (PF.when ? ' · ' + ago(PF.when) : '') + '</span></div><div><span>Combat · total level</span><b>' + combat() + ' · ' + total.toLocaleString() + '</b></div><div><span>Quests done</span><b>' + PF.done.size + '</b>' + (gs && !gs.done ? '<span>goal: ' + esc(gs.goal) + '</span>' : '') + '</div><div><span>Bond</span><b>' + fmt(L[13190] ? L[13190].high : 0) + '</b><span>' + fmt((L[13190] ? L[13190].high : 0) / 14) + ' per member day</span></div></div>' +
    (await bankCard()) + (await sessionHtml()) + '<h2>Today for you</h2><div class="plan">' + todo.map(([ic, t, v]) => '<div class="card rowc"><img src="' + IMG(iconOf(ic)) + '" alt="" style="width:36px;height:36px;object-fit:contain;flex:none"><div style="flex:1">' + t + '</div><button class="alt" data-go="' + v + '" style="min-height:36px;padding:2px 12px">Open</button></div>').join('') + '</div>' +
    (mv.dump.length ? '<h2>Market pulse</h2><p style="margin:6px 0">Dumping right now: ' + mv.dump.slice(0, 4).map(x => lk(x.m.name) + ' <span class="dn">' + pc(x.ch) + '</span>').join(' · ') + ' <a href="#" data-go="mkt">See all</a></p>' : '') +
    (feed.length ? '<h2>Your group</h2><ul class="feed" style="padding:0">' + feed.map(f => '<li style="list-style:none;padding:7px 0;border-bottom:1px solid var(--line);font-size:15px">' + f.t + ' <small style="color:var(--mut)">' + ago(f.ts) + '</small></li>').join('') + '</ul>' : '') +
    '<h2>Tools</h2><div class="plan">' + tools.concat(setupNeeded() ? [] : [['home', 'Ring of wealth', 'Setup guide', 'Dink checklist and your character name']]).map(([v, ic, t, d]) => '<button class="card tool rowc" data-go="' + v + '" style="text-align:left;cursor:pointer;font:inherit;color:inherit"><img src="' + IMG(iconOf(ic)) + '" alt="" style="width:36px;height:36px;object-fit:contain;flex:none;pointer-events:none"><span style="pointer-events:none"><b style="display:block">' + esc(t) + '</b><small style="color:var(--mut)">' + esc(d) + '</small></span></button>').join('') + '</div>';
  wireSetup(); const w = $('wnX'); if (w) w.onclick = () => { S.set('seen_version', VERSION); w.closest('#wnew').remove(); };
}

// =====================================================================================
// COMBAT: Bossing ranking and PK
// =====================================================================================
let BOSS_CACHE = null;
// Access rules (kept by hand; check against the Wiki before public launch)
const BOSS_REQ = { 'Abyssal Sire': { sl: 85 }, 'Kraken': { sl: 87 }, 'Cerberus': { sl: 91 }, 'Thermonuclear smoke devil': { sl: 93 }, 'Alchemical Hydra': { sl: 95 }, 'Araxxor': { sl: 92 },
  'Vorkath': { q: 'Dragon Slayer II' }, 'Duke Sucellus': { q: 'Desert Treasure II - The Fallen Empire' }, 'The Leviathan': { q: 'Desert Treasure II - The Fallen Empire' }, 'Vardorvis': { q: 'Desert Treasure II - The Fallen Empire' }, 'The Whisperer': { q: 'Desert Treasure II - The Fallen Empire' },
  'Phantom Muspah': { q: 'Secrets of the North' }, 'Tormented Demon': { q: 'While Guthix Sleeps' }, 'Zulrah': { q: 'Regicide', note: 'needs Regicide started' }, 'Hespori': { lv: ['Farming', 65] } };
const GROUP_BOSS = new Set(['Nex', 'The Nightmare', 'The Hueycoatl']), WILDY = new Set(['Callisto', 'Artio', "Vet'ion", "Calvar'ion", 'Venenatis', 'Spindel', 'Chaos Elemental', 'Crazy archaeologist', 'Chaos Fanatic', 'Scorpia']);
function bossAccess(n) { const r = BOSS_REQ[n]; if (!r) return null; if (r.sl && lvl('Slayer') < r.sl) return 'Needs ' + r.sl + ' Slayer'; if (r.lv && lvl(r.lv[0]) < r.lv[1]) return 'Needs ' + r.lv[1] + ' ' + r.lv[0];
  if (r.q && !PF.done.has(r.q) && !(r.note && [...PF.done].some(q => q.startsWith(r.q)))) return r.note ? r.note[0].toUpperCase() + r.note.slice(1) : 'Needs ' + r.q; return null; }
async function renderBosses() {
  const el = $('bosses-body'); if (!window.GP) { el.innerHTML = '<p>Loading…</p>'; return; }
  const budget = S.get('boss_budget', '50m');
  el.innerHTML = '<div class="f" style="max-width:640px;margin-top:10px"><label>Gear budget<input id="bbBudget" value="' + esc(budget) + '" inputmode="numeric"></label><label>&nbsp;<button id="bbGo">Rank bosses for me</button></label></div><p id="bbMsg" style="font-size:14px;color:var(--mut)">Uses your levels and quests, live gear prices and each boss\'s drop table. Takes about a minute the first time.</p><div id="bbOut"></div>';
  $('bbGo').onclick = () => rankBosses();
  if (BOSS_CACHE && BOSS_CACHE.budget === budget) drawBosses(BOSS_CACHE.rows);
}
// Supplies per hour for a boss: from the OSRS Wiki money-making guides for that boss (food, potions, ammo, charges),
// priced live. Several guides (different setups) -> the middle value.
async function suppliesFor(boss) {
  const mm = await load('mmg'); if (!mm) return null;
  const k = boss.toLowerCase().replace(/^the /, '');
  const gs = mm.filter(g => !g.rec && /^Combat/.test(g.cat) && new RegExp('^killing (the )?' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i').test(g.pg) && g.in.length);
  if (!gs.length) return null;
  const costs = gs.map(g => g.in.reduce((a, [n, q, , v]) => a + (isCharge(n, v) ? v : (buyPx(n, v) || 0)) * q, 0)).sort((a, b) => a - b);
  return { cost: costs[Math.floor(costs.length / 2)], n: gs.length };
}
async function rankBosses() {
  const raw = $('bbBudget').value; S.set('boss_budget', raw);
  const b = String(raw).toLowerCase().replace(/[, gp]/g, '').match(/^([\d.]+)([kmb]?)$/); const budget = b ? +b[1] * ({ k: 1e3, m: 1e6, b: 1e9 }[b[2]] || 1) : 0;
  if (!budget) return A().toast('Enter a budget like 50m.');
  if (!document.querySelector('#v-gear .gp-modes')) return;
  GP.init();
  const dr = await load('drops'), names = GP.bosses();
  $('bbGo').disabled = true;
  const res = await GP.rankTargets(names, budget, (i, n) => { $('bbMsg').textContent = 'Working… ' + i + ' of ' + n + ' bosses'; });
  await profile(); const sup = {}; for (const r of res) sup[r.n] = await suppliesFor(r.n);
  const rows = res.map(r => { const v = lootPerKill(dr, r.n), kph = 3600 / (r.kill + r.gap), s = sup[r.n]; const gross = v != null ? v * kph : null; return { ...r, v, kph, sup: s ? s.cost : null, gross, gph: gross != null ? gross - (s ? s.cost : 0) : null, lock: bossAccess(r.n), grp: GROUP_BOSS.has(r.n), wild: WILDY.has(r.n) }; });
  BOSS_CACHE = { budget: raw, rows }; $('bbGo').disabled = false; $('bbMsg').textContent = 'Ranked ' + rows.length + ' bosses for a ' + fmt(budget) + ' budget.';
  drawBosses(rows);
}
function drawBosses(rows) {
  const s = S.get('boss_sort', 'gph'); rows = rows.slice().sort((a, b) => (!!a.lock - !!b.lock) || (a.grp - b.grp) || (s === 'kill' ? a.kill - b.kill : (b.gph || 0) - (a.gph || 0)));
  $('bbOut').innerHTML = '<div class="chips"><button data-bsort="gph"' + (s === 'gph' ? ' style="outline:3px solid var(--acc)"' : '') + '>Most GP/hour</button><button data-bsort="kill"' + (s === 'kill' ? ' style="outline:3px solid var(--acc)"' : '') + '>Fastest kills</button></div>' +
    tbl(['Boss', 'Best style', 'Weapon', 'Kill time', 'Kills/hour', 'Loot per kill', 'Supplies/hour<span class="qm" tabindex="0" role="button">?<span class="tipbox">Food, potions, ammo and charges per hour from the OSRS Wiki money-making guides for that boss, at live prices. — means no guide lists supplies for it, so nothing is subtracted.</span></span>', 'GP/hour after supplies', ''], rows.map(r => '<tr' + (r.lock ? ' style="opacity:.5"' : '') + '><td><b>' + esc(r.n) + '</b>' + (r.lock ? '<br><small class="dn">🔒 ' + esc(r.lock) + '</small>' : '') + (r.grp ? '<br><small style="color:var(--mut)">Group boss: loot is shared</small>' : '') + (r.wild ? '<br><small class="dn">Wilderness: PKers can attack you</small>' : '') + '</td><td>' + ({ melee: 'Melee', ranged: 'Ranged', magic: 'Magic' })[r.st] + '</td><td>' + lk(r.weapon || '') + '</td><td>' + Math.round(r.kill) + 's</td><td>' + Math.floor(r.kph) + '</td><td>' + (r.v != null ? fmt(r.v) : '—') + '</td><td>' + (r.sup != null ? '<span class="dn">−' + fmt(r.sup) + '</span>' : '—') + '</td><td class="' + ((r.gph || 0) >= 0 ? 'up' : 'dn') + '">' + (r.gph != null ? (r.gph < 0 ? '−' : '') + fmt(Math.abs(r.gph)) : '—') + '</td><td><button class="alt" data-slgear="' + esc(r.n) + '" style="min-height:30px;padding:2px 10px;font-size:13px">Gear</button></td></tr>')) +
    '<p class="ex" style="font-style:normal;font-size:13px">Locked bosses and group bosses are listed last. Theoretical: no prayers, potions or special attacks; one minute between kills; supplies are subtracted where a Wiki money-making guide lists them. Group bosses show the full drop as if solo. Boss mechanics, unlock quests and safe-spotting are not modelled, so treat this as a shortlist and check the Wiki strategy page before going.</p>';
}
async function renderPk() {
  const el = $('pk-body'), G = A().G();
  const ev = G.on ? await events() : [], mine = e => e.person === me();
  const kills = ev.filter(e => mine(e) && e.type === 'PLAYER_KILL'), deaths = ev.filter(e => mine(e) && e.type === 'DEATH' && e.data.isPvp);
  const pkLoot = ev.filter(e => mine(e) && e.type === 'LOOT' && /player/i.test(e.data.category || '')).reduce((a, e) => a + lootValue(e), 0), lost = deaths.reduce((a, e) => a + (e.data.valueLost || 0), 0);
  el.innerHTML = '<div class="row" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button data-pkplan="1">Plan a PK setup and see my risk</button></div>' +
    (G.on ? '<div class="sum" style="margin-top:12px"><div><span>Player kills</span><b>' + kills.length + '</b></div><div><span>PvP deaths</span><b>' + deaths.length + '</b></div><div><span>PK loot</span><b class="up">' + fmt(pkLoot) + '</b></div><div><span>Net PK profit</span><b class="' + (pkLoot - lost >= 0 ? 'up' : 'dn') + '">' + sgn(pkLoot - lost) + '</b><span>loot minus gear lost</span></div></div>' +
      '<h2>Recent fights</h2>' + tbl(['When', 'Result', 'Opponent', 'Details'], kills.map(e => ({ ts: e.ts, r: '<span class="up">Kill</span>', o: e.data.victimName, d: 'Level ' + (e.data.victimCombatLevel || '?') + ' · world ' + (e.data.world || '?') })).concat(deaths.map(e => ({ ts: e.ts, r: '<span class="dn">Death</span>', o: e.data.killerName, d: 'Lost ' + fmt(e.data.valueLost || 0) }))).sort((a, b) => b.ts - a.ts).slice(0, 30).map(x => '<tr><td>' + ago(x.ts) + '</td><td>' + x.r + '</td><td>' + esc(x.o || '') + '</td><td>' + esc(x.d) + '</td></tr>'))
      : '<p class="warn" style="margin-top:12px">Join the group and turn on Dink\'s Player Kills, Death and Loot notifiers to track your PK record.</p>') +
    '<p class="ex" style="font-style:normal;font-size:13px">Safety: only risk what you can afford to lose, and remember items kept on death depend on your skull and Protect Item.</p>';
}

// =====================================================================================
// SKILLS overview, QUEST list, HIGH ALCH
// =====================================================================================
const COMBAT_SK = ['Attack', 'Strength', 'Defence', 'Ranged', 'Magic', 'Hitpoints'];
async function renderOverview() {
  const el = $('overview-body'); await profile();
  const rows = SKILLS.filter(s => s !== 'Sailing' || PF.lv.Sailing).map(s => { const l = lvl(s), x = xpOf(s); return { s, l, x, next: l < 99 ? XP[l + 1] - x : 0, to99: Math.max(0, XP[99] - x) }; });
  const total = rows.reduce((a, r) => a + r.l, 0), xp99 = rows.filter(r => r.l >= 99).length;
  el.innerHTML = '<div class="sum" style="margin-top:12px"><div><span>Total level</span><b>' + total.toLocaleString() + '</b><span>' + PF.src + '</span></div><div><span>Combat level</span><b>' + combat() + '</b></div><div><span>Skills at 99</span><b>' + xp99 + '</b></div><div><span>Lowest skill</span><b>' + esc(rows.slice().sort((a, b) => a.l - b.l)[0].s) + '</b><span>level ' + rows.slice().sort((a, b) => a.l - b.l)[0].l + '</span></div></div>' +
    tbl(['Skill', 'Level', 'XP', 'To next level', 'To 99', 'Progress to 99', ''], rows.sort((a, b) => a.l - b.l).map(r => '<tr><td><b>' + r.s + '</b></td><td>' + r.l + '</td><td>' + (PF.xp[r.s] ? fmt(r.x) : '≈ ' + fmt(r.x)) + '</td><td>' + (r.next ? fmt(r.next) : '—') + '</td><td>' + (r.to99 ? fmt(r.to99) : '99') + '</td><td><div style="width:120px;height:8px;border-radius:4px;background:var(--line);display:inline-block;vertical-align:middle"><div style="height:100%;border-radius:4px;background:var(--gold);width:' + Math.min(100, r.x / XP[99] * 100).toFixed(1) + '%"></div></div></td><td>' + (COMBAT_SK.includes(r.s) ? '<button class="alt" data-gptrain="' + r.s + '" style="min-height:30px;padding:2px 10px;font-size:13px">Train</button>' : '<button class="alt" data-skgo="' + r.s + '|' + Math.min(99, r.l + 1) + '" style="min-height:30px;padding:2px 10px;font-size:13px">Cheapest way</button>') + '</td></tr>')) +
    '<p class="ex" style="font-style:normal;font-size:13px">' + (Object.keys(PF.xp).length ? 'Exact XP from your last RuneLite login.' : '≈ means XP is estimated from your level until Dink sends your login.') + '</p>';
}
async function renderQuests() {
  const el = $('quests-body'); await profile(); const qs = await load('quests'); if (!qs) { el.innerHTML = '<p>Quest data is still building.</p>'; return; }
  const f = S.get('q_filter', 'ready'), q = S.get('q_search', '').toLowerCase();
  const rows = Object.entries(qs).filter(([n]) => !/ - /.test(n) || PF.done.has(n) || true).map(([n, r]) => {
    const done = PF.done.has(n), preMiss = r.pre.filter(p => !PF.done.has(p)), lvMiss = Object.entries(r.sk).filter(([s, l]) => lvl(s) < l);
    return { n, r, done, preMiss, lvMiss, ready: !done && !preMiss.length && !lvMiss.length };
  });
  const cnt = { ready: rows.filter(x => x.ready).length, blocked: rows.filter(x => !x.done && !x.ready).length, done: rows.filter(x => x.done).length };
  const show = rows.filter(x => (f === 'all' || (f === 'ready' && x.ready) || (f === 'blocked' && !x.done && !x.ready) || (f === 'done' && x.done)) && (!q || x.n.toLowerCase().includes(q)))
    .sort((a, b) => (a.preMiss.length + a.lvMiss.length) - (b.preMiss.length + b.lvMiss.length) || a.n.localeCompare(b.n));
  const DIFF = { Novice: 1, Intermediate: 2, Experienced: 3, Master: 4, Grandmaster: 5, Special: 3 };
  el.innerHTML = '<div class="chips" style="margin-top:10px">' + [['ready', 'Ready now (' + cnt.ready + ')'], ['blocked', 'Blocked (' + cnt.blocked + ')'], ['done', 'Done (' + cnt.done + ')'], ['all', 'All']].map(([k, l]) => '<button data-qf="' + k + '"' + (k === f ? ' style="outline:3px solid var(--acc)"' : '') + '>' + l + '</button>').join('') + '</div><label style="max-width:320px;margin-top:8px">Search quests<input id="qSearch" value="' + esc(q) + '" autocomplete="off"></label>' +
    tbl(['Quest', 'Status', 'Difficulty', 'Length', ''], show.map(x => '<tr><td><a href="https://oldschool.runescape.wiki/w/' + encodeURIComponent(x.n.split(' - ')[0].replace(/ /g, '_')) + '" target="_blank" rel="noopener" style="color:inherit">' + esc(x.n) + '</a></td><td>' + (x.done ? '<span class="up">Done</span>' : x.ready ? '<b class="up">Ready now</b>' : '<span class="dn">' + esc([...x.lvMiss.map(([s, l]) => s + ' ' + l), ...x.preMiss.slice(0, 3)].join(', ') + (x.preMiss.length > 3 ? ' +' + (x.preMiss.length - 3) + ' quests' : '')) + '</span>') + '</td><td>' + esc(x.r.d) + '</td><td>' + esc(x.r.len) + '</td><td>' + (x.done ? '' : '<button class="alt" data-setgoal="' + esc(x.n) + '" style="min-height:30px;padding:2px 10px;font-size:13px">Set as goal</button>') + '</td></tr>')) +
    '<p class="ex" style="font-style:normal;font-size:13px">"Ready now" means you meet every listed quest and level requirement (some items or boostable levels may still apply; check the Wiki page). Data: OSRS Wiki (CC BY-NC-SA 3.0).</p>';
  const si = $('qSearch'); si.oninput = () => { S.set('q_search', si.value); clearTimeout(si._t); si._t = setTimeout(() => { renderQuests().then(() => { const n = $('qSearch'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }); }, 250); };
}
function renderAlch() {
  const el = $('alch-body'), L = A().LAT(), D = A().D24(), nat = buyPx('Nature rune') || 0, mag = lvl('Magic');
  const rows = A().map().filter(m => m.highalch && L[m.id] && L[m.id].high).map(m => { const p = L[m.id].high, pr = m.highalch - p - nat, d = D[m.id] || {}, vol = (d.highPriceVolume || 0) + (d.lowPriceVolume || 0); return { m, p, pr, vol, lim: m.limit || 0 }; })
    .filter(x => x.pr > 0 && x.vol >= 100).sort((a, b) => b.pr * Math.min(b.lim || 1e9, 1200 * 4) - a.pr * Math.min(a.lim || 1e9, 1200 * 4)).slice(0, 60);
  el.innerHTML = (mag < 55 ? '<p class="warn" style="margin-top:12px">High Level Alchemy needs 55 Magic. You have ' + mag + '.</p>' : '') +
    '<div class="sum" style="margin-top:12px"><div><span>Nature rune</span><b>' + fmt(nat) + '</b><span>live buy price</span></div><div><span>Casts per hour</span><b>~1,200</b><span>at full speed</span></div><div><span>Magic XP per cast</span><b>65</b><span>~78K XP/hour</span></div></div>' +
    tbl(['Item', 'Buy at', 'Alch value', 'Profit per cast', 'Buy limit (4h)', 'Profit per limit', 'Trades/day'], rows.map(x => '<tr><td><img src="' + IMG(x.m.icon) + '" alt="" style="width:22px;height:22px;vertical-align:middle;margin-right:6px">' + lk(x.m.name) + '</td><td>' + x.p.toLocaleString() + '</td><td>' + x.m.highalch.toLocaleString() + '</td><td class="up">+' + x.pr.toLocaleString() + '</td><td>' + (x.lim ? x.lim.toLocaleString() : '?') + '</td><td class="up">+' + fmt(x.pr * (x.lim || 0)) + '</td><td>' + fmt(x.vol) + '</td></tr>')) +
    '<p class="ex" style="font-style:normal;font-size:13px">Profit = alch value − instant-buy price − one nature rune. Sorted by profit across one buy limit (or 4 hours of casting). Thin margins vanish fast: check the GE price before buying a full limit.</p>';
}

// =====================================================================================
// TESTING TOOLS: setup guide, feedback, automatic error reports, what's new
// =====================================================================================
const VERSION = '2026-12-16f';
const WHATS_NEW = ['My kills (Combat): your real kill times, personal bests, GP per hour and dry streaks', 'Deaths and player kills on the PK page', 'Trade log: clan trades close their board posts and mark loot-split payments by themselves', 'Today\'s session on Home',
  'Clan → Members: everyone\'s progress live from Dink', 'Diaries, combat tasks, collection log and Slayer now update by themselves from Dink',
  'Diaries and Combat tasks (Quests), XP tracker (Skills), Clues and Collection log (Combat), and a block and skip advisor on Slayer',
  'Timers: farming, birdhouses and weekly runs (Home → Timers)', 'Phone alerts for timers, filled GE offers and clan plans, even with the site closed',
  'Did you know? A tip banner across the top, one tip a minute. Tap a tip for the full story',
  'New look: Gilded Obsidian', 'Clan trade board: buy and sell with clanmates with no GE tax or buy limits', 'Loot splits for group drops, and flip claims so clanmates don\'t bid against each other',
  'Clan: a newsboard with game news, clan plans you can RSVP to, and what you can all do together', 'Clan goals: start a goal, others join, and progress fills in by itself', 'Money guide: every money maker in the game with the skills, quests and items you need', 'Gear planner: Wilderness revenant weapons and quest-unlocked gear',
  'Home dashboard: what to do today, market pulse and your group\'s activity',
  'Planner: Skills (cost per XP), Goals (quest tree to Monkey Madness II and more), Slayer, Gear with boss GP/hour',
  'Money makers with run timers, dumps and spikes, game news, and a fill check on every flip',
  'Group: weekly competition and loot & drops from Dink', 'Install it like an app from your browser menu'];
async function stateGet(n) { try { const j = await A().gFetch('/api/state/' + n); return j.value; } catch { return null; } }
async function statePut(n, v) { return A().gFetch('/api/state/' + n, { method: 'PUT', body: JSON.stringify(v) }); }
async function stateAppend(n, item, cap) { const cur = (await stateGet(n)) || []; cur.push(item); await statePut(n, cur.slice(-cap)); }
async function loadRsnMap() { const G = A().G(); if (!G.on) return; const m = await stateGet('rsn_map'); if (m) window.RSN_LIVE = m; }
// What each Dink notifier has actually sent us, so people can see which switches are on.
const DINK_TYPES = [['Grand Exchange', 'GE'], ['Login (Custom Metadata Handler)', 'LOGIN'], ['Levels', 'LEVEL'], ['Quests', 'QUEST'], ['Loot', 'LOOT'], ['Kill Count', 'KILL_COUNT'], ['Collection Log', 'COLLECTION'], ['Pet', 'PET'], ['Slayer', 'SLAYER'], ['Death', 'DEATH'], ['Player Kills', 'PLAYER_KILL'], ['Clue', 'CLUE'], ['Achievement Diary', 'ACHIEVEMENT_DIARY'], ['Combat Achievements', 'COMBAT_ACHIEVEMENT'], ['Player Trades', 'TRADE']];
const DINK_OFTEN = new Set(['LOGIN', 'LOOT', 'KILL_COUNT']);   // these fire on almost every play session
let DINK = null;
async function dinkStatus() {
  const G = A().G(), mine = me(); if (!G.on || !mine) return (DINK = null);
  const ev = await events(), prof = await stateGet('profile_' + mine.toLowerCase().replace(/[^a-z0-9_-]/g, '')).catch(() => null);
  const last = t => t === 'GE' ? Math.max(0, ...(G.trades || []).filter(x => x.person === mine).map(x => x.ts || 0))
    : t === 'LOGIN' ? Math.max((prof && prof.login) || 0, ...ev.filter(e => e.person === mine && e.type === 'XP').map(e => e.ts))
    : Math.max(0, ...ev.filter(e => e.person === mine && e.type === t).map(e => e.ts));
  const rows = DINK_TYPES.map(([n, t]) => ({ n, t, ts: last(t) }));
  const any = rows.some(r => r.ts > Date.now() - 7 * DAY), ge = rows[0].ts, login = rows[1].ts;
  return (DINK = { rows, any, onlyGe: ge > Date.now() - 2 * DAY && login < Date.now() - DAY && !rows.slice(2).some(r => r.ts > Date.now() - DAY), player: prof && prof.player });
}
function dinkHtml() {
  if (!DINK) return '';
  return '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:4px 12px;margin:8px 0;font-size:14px">' + DINK.rows.map(r => '<span>' + (r.ts ? '<b class="up">✓</b> ' : '<b style="color:var(--mut)">–</b> ') + esc(r.n) + ' <small style="color:var(--mut)">' + (r.ts ? ago(r.ts) : DINK_OFTEN.has(r.t) ? 'nothing yet: check it\'s on' : 'nothing yet') + '</small></span>').join('') + '</div>' +
    (DINK.onlyGe ? '<p class="warn" style="font-size:14px;margin:6px 0">Dink is only sending <b>Grand Exchange</b> trades. In Dink\'s settings, paste your link into <b>Advanced → Custom Metadata Handler</b> (for logins), then open each section and tick its <b>Enable</b> box (Levels, Quests, Loot, Kill Count and the rest).</p>' : '');
}
function setupNeeded() { const G = A().G(); return !S.get('setup_done', 0) || !G.on || !G.me; }
function setupHtml() {
  const G = A().G(), connected = G.on && G.code, ps = (G.people || []).map(p => p.name), rsn = A().defaultRsn();
  const step = (n, done, title, body) => '<div style="display:flex;gap:12px;padding:10px 0;border-bottom:1px solid var(--line)"><b style="flex:none;width:28px;height:28px;border-radius:50%;display:grid;place-items:center;background:' + (done ? 'var(--jade,#2fbf71)' : 'var(--gold)') + ';color:#1d1606">' + (done ? '✓' : n) + '</b><div style="flex:1"><b>' + title + '</b>' + body + '</div></div>';
  return '<div class="card" id="setup" style="margin-top:14px;border-color:var(--gold)"><h3 style="margin:0">Get set up (about 3 minutes)</h3>' +
    step(1, connected, 'Join the group', connected ? '<p style="margin:4px 0 0;font-size:14px">Connected.</p>' : '<div class="f" style="margin-top:6px"><label>Group code (Dave sends it)<input id="su-code" autocomplete="off"></label><label>&nbsp;<button id="su-join">Join</button></label></div><p id="su-msg" style="font-size:14px;margin:4px 0 0"></p>') +
    step(2, connected && G.me, 'Who are you?', connected ? '<div class="f" style="margin-top:6px"><label>Your name<select id="su-me"><option value="">Choose…</option>' + ps.map(p => '<option' + (p === G.me ? ' selected' : '') + '>' + esc(p) + '</option>').join('') + '</select></label><label>Character name<input id="su-rsn" value="' + esc(rsn) + '" placeholder="In-game name"></label><label>&nbsp;<button id="su-save">Save</button></label></div><p style="font-size:13px;color:var(--mut);margin:4px 0 0">Not on the list? Ask Dave for your personal link first.</p>' : '<p style="margin:4px 0 0;font-size:14px;color:var(--mut)">After step 1.</p>') +
    step(3, !!(DINK && DINK.any && !DINK.onlyGe), 'Connect RuneLite with Dink (records everything automatically)', dinkHtml() + '<ol style="margin:6px 0 0;padding-left:20px;font-size:14px;line-height:1.6"><li>In RuneLite, open the <b>Plugin Hub</b>, search <b>Dink</b>, install it.</li><li>Open Dink\'s settings. Paste the <b>personal link Dave sent you</b> into <b>Primary Webhook URLs</b>. Keep it private: anyone with it can post as you.</li><li>Open <b>Advanced</b> and paste the <b>same link</b> into <b>Custom Metadata Handler</b>. That sends your levels, quests and account stats each time you log in.</li><li>Every notifier starts switched off. Open each section and tick its <b>Enable</b> box: <b>Grand Exchange</b> (set <b>Min Value</b> to 1, <b>In Progress Spacing</b> to 0 so part-fills show live, and tick <b>Include Cancelled</b>), <b>Levels</b>, <b>Quests</b>, <b>Loot</b>, <b>Kill Count</b>, <b>Collection Log</b>, <b>Pet</b>, <b>Slayer</b>, <b>Death</b>, <b>Player Kills</b>, <b>Clue</b>, <b>Achievement Diary</b>, <b>Combat Tasks</b>, <b>Player Trades</b>.</li><li>Log out and back in once so your levels arrive.</li></ol><p style="font-size:13px;color:var(--mut);margin:4px 0 0">Dink only reads what the game shows you and sends it to us. It never plays for you, and it\'s on RuneLite\'s approved Plugin Hub.</p>') +
    step(4, false, 'Optional: your quest list', '<p style="margin:4px 0 0;font-size:14px">Install the <b>WikiSync</b> plugin from the Plugin Hub and log in once, then tell Dave. That loads quests you finished before today. New quests come in automatically through Dink.</p>') +
    '<div class="row" style="display:flex;gap:8px;margin-top:10px"><button id="su-done">I\'m set up, hide this</button></div></div>';
}
function wireSetup() {
  const j = $('su-join'); if (j) j.onclick = async () => { $('g-code').value = $('su-code').value.trim(); $('su-msg').textContent = 'Connecting…'; $('g-save').click();
    for (let i = 0; i < 30 && !(A().G().on && (A().G().people || []).length); i++) await new Promise(r => setTimeout(r, 300));
    $('su-msg').textContent = A().G().on ? '' : 'That code didn\'t work. Check it with Dave.'; renderHome(); };
  const sv = $('su-save'); if (sv) sv.onclick = async () => { const me = $('su-me').value, rsn = $('su-rsn').value.trim().toLowerCase(); if (!me) return A().toast('Choose your name first.');
    const sel = $('g-me'); if (sel && ![...sel.options].some(o => o.value === me)) sel.insertAdjacentHTML('beforeend', '<option>' + esc(me) + '</option>'); if (sel) { sel.value = me; sel.dispatchEvent(new Event('change')); }
    if (rsn) { const m = (await stateGet('rsn_map')) || {}; m[me] = rsn; await statePut('rsn_map', m); window.RSN_LIVE = m; }
    PF.ready = false; A().toast('Saved. Welcome, ' + me + '!'); renderHome(); };
  const d = $('su-done'); if (d) d.onclick = () => { S.set('setup_done', 1); renderHome(); };
}
// feedback
function feedbackButton() {
  const b = document.createElement('button'); b.id = 'fbBtn'; b.textContent = 'Feedback'; b.title = 'Report a problem or share an idea';
  b.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:70;min-height:40px;padding:6px 14px;background:var(--gold);color:#1d1606;border-radius:999px;box-shadow:0 4px 16px #0007';
  document.body.append(b);
  const box = document.createElement('div'); box.id = 'fbBox'; box.className = 'card';
  box.style.cssText = 'display:none;position:fixed;right:14px;bottom:64px;z-index:71;width:min(92vw,380px);background:var(--bg);box-shadow:0 8px 30px #000a';
  const open = on => { box.style.display = on ? 'flex' : 'none'; };
  box.innerHTML = '<h3 style="margin:0">Feedback</h3><div class="chips" id="fbType"><button data-fbt="Problem" style="outline:3px solid var(--acc)">Problem</button><button data-fbt="Idea">Idea</button></div><textarea id="fbText" rows="4" placeholder="What happened, or what would make this better?" style="width:100%;font:inherit;padding:8px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:inherit"></textarea><div class="row" style="display:flex;gap:8px"><button id="fbSend">Send</button><button class="alt" id="fbX">Cancel</button></div><p id="fbMsg" style="font-size:13px;margin:0"></p>';
  document.body.append(box);
  let type = 'Problem';
  b.onclick = () => open(box.style.display === 'none');
  $('fbX').onclick = () => open(false);
  box.addEventListener('click', e => { if (e.target.dataset.fbt) { type = e.target.dataset.fbt; box.querySelectorAll('[data-fbt]').forEach(x => x.style.outline = x === e.target ? '3px solid var(--acc)' : ''); } });
  $('fbSend').onclick = async () => { const text = $('fbText').value.trim(); if (!text) return; const G = A().G();
    if (!G.on) { $('fbMsg').textContent = 'Join the group first (Home → Get set up) so your note reaches Dave.'; return; }
    try { await stateAppend('feedback', { ts: Date.now(), who: G.me || '?', type, text: text.slice(0, 2000), view: CUR, ua: navigator.userAgent.slice(0, 120) }, 300); $('fbText').value = ''; $('fbMsg').textContent = 'Sent. Thank you!'; setTimeout(() => { open(false); $('fbMsg').textContent = ''; }, 1500); }
    catch (e) { $('fbMsg').textContent = 'Could not send: ' + e.message; } };
}
// automatic error reports (max 5 per visit, each message once)
const ERR_SEEN = new Set();
function reportError(msg, src) {
  const G = A() && A().G(); if (!G || !G.on || ERR_SEEN.size >= 5) return; const k = String(msg).slice(0, 200); if (ERR_SEEN.has(k)) return; ERR_SEEN.add(k);
  stateAppend('errors', { ts: Date.now(), who: G.me || '?', msg: k, src: String(src || '').slice(0, 200), view: CUR, v: VERSION }, 200).catch(() => { });
}
window.addEventListener('error', e => reportError(e.message, (e.filename || '').split('/').pop() + ':' + e.lineno));
window.addEventListener('unhandledrejection', e => reportError('Promise: ' + (e.reason && e.reason.message || e.reason)));
async function renderFeedback() {
  const el = $('feedback-body'), G = A().G();
  if (!G.on) { el.innerHTML = '<p class="warn">Join the group to see feedback.</p>'; return; }
  const [fb, er] = await Promise.all([stateGet('feedback'), stateGet('errors')]), done = (await stateGet('feedback_done')) || [];
  const row = (x, i) => '<tr' + (done.includes(x.ts) ? ' style="opacity:.5"' : '') + '><td>' + ago(x.ts) + '</td><td>' + esc(x.who) + '</td><td>' + esc(x.type) + '</td><td style="white-space:normal;text-align:left">' + esc(x.text) + '</td><td>' + esc(x.view || '') + '</td><td><button class="alt" data-fbdone="' + x.ts + '" style="min-height:30px;padding:2px 10px;font-size:13px">' + (done.includes(x.ts) ? 'Reopen' : 'Done') + '</button></td></tr>';
  el.innerHTML = '<h2>Problems and ideas</h2>' + tbl(['When', 'Who', 'Type', 'Note', 'Screen', ''], (fb || []).slice().reverse().map(row)) +
    '<h2>Errors the site caught</h2>' + tbl(['When', 'Who', 'Error', 'Where', 'Screen'], (er || []).slice().reverse().slice(0, 50).map(x => '<tr><td>' + ago(x.ts) + '</td><td>' + esc(x.who) + '</td><td style="white-space:normal;text-align:left">' + esc(x.msg) + '</td><td>' + esc(x.src) + '</td><td>' + esc(x.view || '') + '</td></tr>'));
}
document.addEventListener('click', async e => { const t = e.target.closest('[data-fbdone]'); if (!t) return; const d = (await stateGet('feedback_done')) || [], ts = +t.dataset.fbdone; const i = d.indexOf(ts); i >= 0 ? d.splice(i, 1) : d.push(ts); await statePut('feedback_done', d); renderFeedback(); });
function whatsNewHtml() { if (S.get('seen_version', '') === VERSION) return ''; return '<div class="card" id="wnew" style="margin-top:14px"><h3 style="margin:0">What\'s new</h3><ul style="margin:6px 0 0;padding-left:20px;font-size:15px;line-height:1.6">' + WHATS_NEW.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul><div class="row" style="display:flex;gap:8px"><button class="alt" id="wnX">Got it</button></div></div>'; }

// =====================================================================================
// CLAN: shared goals, newsboard, plans with RSVPs, things to do together
// =====================================================================================
const MP = {};   // member profiles, cached 2 minutes
async function memberProfile(name) {
  const c = MP[name]; if (c && Date.now() - c.t < 120e3) return c;
  const live = await stateGet('profile_' + name.toLowerCase().replace(/[^a-z0-9_-]/g, ''));
  const map = Object.assign({}, typeof RSN_MAP !== 'undefined' ? RSN_MAP : {}, window.RSN_LIVE || {}), rsn = String(map[name] || '').toLowerCase();
  const snap = rsn ? await fetch('data/players/' + encodeURIComponent(rsn.replace(/ /g, '_')) + '.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null) : null;
  const p = { t: Date.now(), name, rsn, lv: Object.assign({}, snap ? snap.levels : {}, live && live.levels || {}), done: new Set([...(snap ? snap.done : []), ...(live && live.quests || [])]) };
  if (name === me()) { await profile(); Object.assign(p.lv, PF.lv); PF.done.forEach(q => p.done.add(q)); }
  p.known = Object.keys(p.lv).length > 0;
  return (MP[name] = p);
}
const mlv = (p, s) => p.lv[s] || (s === 'Hitpoints' ? 10 : 1);
function mCombat(p) { const L = s => mlv(p, s); const base = .25 * (L('Defence') + L('Hitpoints') + Math.floor(L('Prayer') / 2)); return Math.floor(base + Math.max(.325 * (L('Attack') + L('Strength')), .325 * Math.floor(L('Ranged') * 1.5), .325 * Math.floor(L('Magic') * 1.5))); }
// Entry requirements checked on the OSRS Wiki (December 2026). Only hard requirements are enforced; advice goes in the note.
const TOGETHER = [
  { n: 'Chambers of Xeric', k: 'Raid', ic: 'Twisted bow', sz: '1 to 100', note: 'No entry requirements. Great first raid to learn as a group.' },
  { n: 'Tombs of Amascut', k: 'Raid', ic: "Tumeken's shadow (uncharged)", sz: '1 to 8', note: 'No entry requirements. You choose the raid level, so it scales to the group.' },
  { n: 'Theatre of Blood', k: 'Raid', ic: 'Scythe of vitur (uncharged)', sz: '1 to 5', note: 'No entry requirements. Entry mode is the friendly way to learn it.' },
  { n: 'Nex', k: 'Boss', ic: 'Torva full helm', sz: 'Group', req: { lv: { Agility: 70, Strength: 70, Ranged: 70, Hitpoints: 70 }, q: ['Desert Treasure I'] }, note: 'Also needs The Frozen Door miniquest (we can\'t check miniquests yet).' },
  { n: 'The Nightmare', k: 'Boss', ic: "Inquisitor's great helm", sz: '1 to 80', req: { q: ['Priest in Peril'] }, note: 'Only needs access to Morytania (Priest in Peril).' },
  { n: 'Corporeal Beast', k: 'Boss', ic: 'Spectral spirit shield', sz: 'Group', note: 'No requirements. A private instance costs 200K.' },
  { n: 'The Hueycoatl', k: 'Boss', ic: 'Dragon hunter wand', sz: 'Group', note: 'No hard requirements; the game warns under 85 combat or 43 Prayer. 50K entry.' },
  { n: 'Wintertodt', k: 'Skilling boss', ic: 'Tome of fire (empty)', sz: 'Group', req: { lv: { Firemaking: 50 } } },
  { n: 'Tempoross', k: 'Skilling boss', ic: 'Fish barrel', sz: 'Group', req: { lv: { Fishing: 35 } } },
  { n: 'Guardians of the Rift', k: 'Minigame', ic: 'Abyssal needle', sz: 'Group', req: { lv: { Runecraft: 27 }, q: ['Temple of the Eye'] } },
  { n: 'Volcanic Mine', k: 'Minigame', ic: 'Numulite', sz: '1 to 4', req: { lv: { Mining: 50 }, q: ['Bone Voyage'] }, note: 'Bone Voyage is what gets you to Fossil Island.' },
  { n: 'Pest Control', k: 'Minigame', ic: 'Void knight top', sz: 'Group', req: { cb: 40 } },
  { n: 'Barbarian Assault', k: 'Minigame', ic: 'Fighter torso', sz: '5', note: 'No requirements. A full team of five is best.' },
  { n: 'Castle Wars', k: 'Minigame', ic: 'Castle wars ticket', sz: 'Teams', note: 'No requirements.' }];
function reqMiss(p, r) {
  if (!r) return []; const out = [];
  for (const [s, l] of Object.entries(r.lv || {})) if (mlv(p, s) < l) out.push({ t: 'lv', s, l, txt: l + ' ' + s + ' (has ' + mlv(p, s) + ')' });
  for (const q of r.q || []) if (!p.done.has(q)) out.push({ t: 'q', q, txt: q });
  if (r.cb && mCombat(p) < r.cb) out.push({ t: 'cb', txt: 'Combat ' + r.cb + ' (has ' + mCombat(p) + ')' });
  return out;
}
const parseAmt = s => { const m = String(s || '').trim().toLowerCase().replace(/,/g, '').match(/^([\d.]+)\s*([kmb]?)$/); return m ? Math.round(+m[1] * ({ k: 1e3, m: 1e6, b: 1e9 }[m[2]] || 1)) : NaN; };
const normBoss = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const GOAL_KINDS = { kc: ['Boss kills together', 'Dragon warhammer'], level: ['Everyone reaches a level', 'Prayer potion(4)'], quest: ['Everyone finishes a quest', 'Holy symbol'],
  loot: ['Loot value together', 'Dragon chainbody'], flip: ['Flip profit together', 'Blue partyhat'], xp: ['XP gained together', 'Lamp'], custom: ['Something else (tick when done)', 'Papyrus'] };
const goalTitle = g => g.title || ({ kc: fmt(g.target) + ' ' + g.what + ' kills together', level: 'Everyone ' + g.target + ' ' + g.what, quest: 'Everyone finishes ' + g.what,
  loot: fmt(g.target) + ' loot together', flip: fmt(g.target) + ' flip profit together', xp: fmt(g.target) + ' XP together' }[g.kind] || 'Clan goal');
async function goalProgress(g, ev) {
  const ms = g.members && g.members.length ? g.members : people(), since = g.created, per = [];
  for (const m of ms) {
    let v = 0, ok = false;
    if (g.kind === 'kc') {
      const xs = ev.filter(e => e.person === m && e.type === 'KILL_COUNT' && normBoss(e.data.boss) === normBoss(g.what)).sort((a, b) => a.ts - b.ts);
      const before = xs.filter(e => e.ts < since).pop(), after = xs.filter(e => e.ts >= since);
      if (after.length) v = Math.max(0, (after[after.length - 1].data.count || 0) - (before ? before.data.count || 0 : (after[0].data.count || 1) - 1));
    } else if (g.kind === 'loot') v = ev.filter(e => e.person === m && e.type === 'LOOT' && e.ts >= since).reduce((a, e) => a + lootValue(e), 0);
    else if (g.kind === 'flip') v = flipsFor(m).filter(f => f.ts >= since).reduce((a, f) => a + f.p, 0);
    else if (g.kind === 'xp') { const xs = ev.filter(e => e.person === m && e.type === 'XP').sort((a, b) => a.ts - b.ts); const b0 = xs.filter(e => e.ts < since).pop() || xs.find(e => e.ts >= since), a0 = xs[xs.length - 1]; v = b0 && a0 && a0.ts >= since ? Math.max(0, (a0.data.total || 0) - (b0.data.total || 0)) : 0; }
    else if (g.kind === 'level') { const p = await memberProfile(m); v = mlv(p, g.what); ok = v >= g.target; }
    else if (g.kind === 'quest') { const p = await memberProfile(m); ok = p.done.has(g.what); v = ok ? 1 : 0; }
    else if (g.kind === 'custom') { ok = !!(g.done || {})[m]; v = ok ? 1 : 0; }
    per.push({ m, v, ok });
  }
  const together = ['kc', 'loot', 'flip', 'xp'].includes(g.kind), total = per.reduce((a, x) => a + x.v, 0);
  const pct = together ? Math.min(1, total / (g.target || 1)) : per.length ? per.filter(x => x.ok).length / per.length : 0;
  return { per, together, total, pct };
}
async function clanEdit(name, fn) { const list = (await stateGet(name)) || []; fn(list); await statePut(name, list); }
const bar = pct => '<div style="height:10px;border-radius:6px;background:var(--line);overflow:hidden;margin:8px 0 4px"><div style="height:100%;width:' + Math.round(pct * 100) + '%;background:' + (pct >= 1 ? 'var(--jade,#2fbf71)' : 'var(--gold)') + '"></div></div>';
const iconTag = n => { const i = iconOf(n); return i ? '<img src="' + IMG(i) + '" alt="" style="width:32px;height:32px;object-fit:contain;flex:none">' : ''; };
async function renderClanGoals() {
  const el = $('cgoals-body'), G = A().G();
  if (!G.on) { el.innerHTML = '<p class="warn">Turn on <b>Clan sync</b> at the top to see and join clan goals.</p>'; return; }
  const [list, ev, qs] = await Promise.all([stateGet('clan_goals'), events(), load('quests')]), goals = list || [], mine = me();
  const open = goals.filter(g => !g.closed), shut = goals.filter(g => g.closed);
  const cards = [];
  for (const g of open.sort((a, b) => b.created - a.created)) {
    const pr = await goalProgress(g, ev), joined = (g.members || []).includes(mine);
    if (pr.pct >= 1 && !g.doneAt) clanEdit('clan_goals', l => { const x = l.find(y => y.id === g.id); if (x && !x.doneAt) x.doneAt = Date.now(); }).catch(() => { });
    const fmtV = x => g.kind === 'level' ? x.v + ' / ' + g.target : g.kind === 'quest' || g.kind === 'custom' ? (x.ok ? 'Done' : 'Not yet') : fmt(x.v);
    cards.push('<div class="card" style="margin-top:10px' + (pr.pct >= 1 ? ';border-color:var(--jade,#2fbf71)' : '') + '"><div style="display:flex;gap:10px;align-items:center">' + iconTag(GOAL_KINDS[g.kind] ? GOAL_KINDS[g.kind][1] : 'Papyrus') +
      '<div style="flex:1"><h3 style="margin:0">' + esc(goalTitle(g)) + (pr.pct >= 1 ? ' <span class="tag H">Done together!</span>' : '') + '</h3><small style="color:var(--mut)">' + esc(GOAL_KINDS[g.kind] ? GOAL_KINDS[g.kind][0] : '') + ' · started by ' + esc(g.by) + ' ' + ago(g.created) + (g.note ? ' · ' + esc(g.note) : '') + '</small></div><b style="font-size:20px">' + Math.round(pr.pct * 100) + '%</b></div>' +
      bar(pr.pct) + (pr.together ? '<small style="color:var(--mut)">' + fmt(pr.total) + ' of ' + fmt(g.target) + ' since the goal started</small>' : '<small style="color:var(--mut)">' + pr.per.filter(x => x.ok).length + ' of ' + pr.per.length + ' members there</small>') +
      '<div class="chips" style="margin-top:8px">' + pr.per.map(x => '<span class="tag ' + (x.ok || (pr.together && x.v > 0) ? 'H' : 'L') + '">' + esc(x.m) + ': ' + esc(fmtV(x)) + '</span>').join('') + '</div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="' + (joined ? 'alt' : '') + '" data-cgjoin="' + g.id + '">' + (joined ? 'Leave' : 'Join this goal') + '</button>' +
      (g.kind === 'custom' && joined ? '<button class="alt" data-cgtick="' + g.id + '">' + ((g.done || {})[mine] ? 'Untick my part' : 'I did my part') + '</button>' : '') +
      (g.kind === 'quest' && !pr.per.find(x => x.m === mine && x.ok) ? '<button class="alt" data-setgoal="' + esc(g.what) + '">Plan this quest</button>' : '') +
      (g.kind === 'level' ? '<button class="alt" data-skgo="' + esc(g.what) + '|' + g.target + '">Cheapest way there</button>' : '') +
      '<button class="alt" data-cgclose="' + g.id + '">' + (pr.pct >= 1 ? 'Finish and archive' : 'Archive') + '</button></div></div>');
  }
  const bossNames = [...new Set([...(window.GP && GP.bosses ? GP.bosses() : []), ...ev.filter(e => e.type === 'KILL_COUNT').map(e => e.data.boss)])].filter(Boolean).sort();
  const skills = SKILLS.slice();
  el.innerHTML = '<p style="margin-top:12px">Goals the whole clan works on. Progress fills in by itself from Dink (kills, levels, quests, loot, XP) and your flips. Anyone can start one; join the ones you\'re in on.</p>' +
    (cards.join('') || '<p class="card" style="margin-top:10px">No clan goals yet. Start the first one below.</p>') +
    '<details class="card" style="margin-top:14px" id="cg-new"' + (open.length ? '' : ' open') + '><summary style="cursor:pointer;font-weight:700">Start a clan goal</summary>' +
    '<div class="f" style="margin-top:10px"><label>Type<select id="cg-kind">' + Object.entries(GOAL_KINDS).map(([k, [l]]) => '<option value="' + k + '">' + esc(l) + '</option>').join('') + '</select></label>' +
    '<label id="cg-what-l">Boss<input id="cg-what" list="cg-list" autocomplete="off"></label><label id="cg-tgt-l">Target<input id="cg-tgt" inputmode="numeric" placeholder="e.g. 50"></label>' +
    '<label>Note (optional)<input id="cg-note" maxlength="120" placeholder="e.g. Fridays after work"></label></div>' +
    '<datalist id="cg-list"></datalist><div style="display:flex;gap:8px;margin-top:10px"><button id="cg-add">Start goal</button><span id="cg-msg" style="align-self:center;color:var(--mut)"></span></div></details>' +
    (shut.length ? '<details style="margin-top:14px"><summary style="cursor:pointer">Archived goals (' + shut.length + ')</summary>' + shut.slice(-20).reverse().map(g => '<p style="margin:6px 0">' + esc(goalTitle(g)) + ' · ' + esc(g.by) + ' · <a href="#" data-cgclose="' + g.id + '">Reopen</a></p>').join('') + '</details>' : '');
  const kind = $('cg-kind'), whatL = $('cg-what-l'), tgtL = $('cg-tgt-l'), dl = $('cg-list');
  const setKind = () => { const k = kind.value;
    whatL.style.display = ['kc', 'level', 'quest', 'custom'].includes(k) ? '' : 'none'; tgtL.style.display = ['quest', 'custom'].includes(k) ? 'none' : '';
    whatL.firstChild.textContent = { kc: 'Boss', level: 'Skill', quest: 'Quest', custom: 'What is it?' }[k] || '';
    $('cg-tgt').placeholder = { kc: 'e.g. 50 kills', level: 'e.g. 70', loot: 'e.g. 50m', flip: 'e.g. 100m', xp: 'e.g. 5m' }[k] || '';
    const opts = k === 'kc' ? bossNames : k === 'level' ? skills : k === 'quest' ? Object.keys(qs || {}).sort() : [];
    dl.innerHTML = opts.map(o => '<option value="' + esc(o) + '">').join(''); };
  kind.onchange = setKind; setKind();
  const pre = S.get('cg_prefill', null); if (pre) { S.set('cg_prefill', null); kind.value = pre.kind; setKind(); $('cg-what').value = pre.what || ''; $('cg-tgt').value = pre.target || ''; $('cg-new').open = true; $('cg-new').scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  $('cg-add').onclick = async () => {
    const k = kind.value, what = $('cg-what').value.trim(), raw = $('cg-tgt').value, msg = $('cg-msg');
    const target = k === 'level' ? Math.round(+raw) : parseAmt(raw);
    if (['kc', 'level', 'quest', 'custom'].includes(k) && !what) return msg.textContent = 'Fill in the ' + whatL.firstChild.textContent.toLowerCase() + '.';
    if (k === 'level' && !skills.includes(what)) return msg.textContent = 'Pick a skill from the list.';
    if (k === 'quest' && qs && !qs[what]) return msg.textContent = 'Pick a quest from the list.';
    if (!['quest', 'custom'].includes(k) && !(target > 0)) return msg.textContent = 'Enter a target number.';
    if (k === 'level' && (target < 2 || target > 99)) return msg.textContent = 'Levels go from 2 to 99.';
    const g = { id: Date.now() + Math.floor(Math.random() * 1000), kind: k, what: k === 'custom' ? '' : what, title: k === 'custom' ? what.slice(0, 80) : '', target: target || 1, note: $('cg-note').value.trim().slice(0, 120), by: mine, created: Date.now(), members: [mine], done: {} };
    msg.textContent = 'Saving…'; await clanEdit('clan_goals', l => l.push(g)); A().toast('Clan goal started.'); renderClanGoals();
  };
}
async function renderClanNews() {
  const el = $('cnews-body'), G = A().G(), mine = me();
  const [news, plansRaw] = await Promise.all([load('news'), G.on ? stateGet('clan_plans') : null]);
  const ev = G.on ? await events() : [], ps = G.on ? people() : [];
  const profs = {}; for (const p of ps) profs[p] = await memberProfile(p);
  // 1. Plans
  const now = Date.now(), plans = (plansRaw || []).filter(p => p.when > now - 3 * HOUR).sort((a, b) => a.when - b.when);
  const planCard = p => { const going = p.going || [], maybe = p.maybe || [], st = going.includes(mine) ? 'going' : maybe.includes(mine) ? 'maybe' : '';
    return '<div class="card" style="margin-top:8px"><div style="display:flex;gap:10px;align-items:center">' + iconTag((TOGETHER.find(t => t.n === p.what) || {}).ic || 'Ring of dueling(8)') + '<div style="flex:1"><h3 style="margin:0">' + esc(p.what) + '</h3><small style="color:var(--mut)">' +
      new Date(p.when).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + (p.when < now ? ' · happening now' : ' · in ' + hrsTxt((p.when - now) / HOUR)) + (p.world ? ' · World ' + esc(p.world) : '') + ' · posted by ' + esc(p.by) + '</small>' + (p.note ? '<p style="margin:4px 0 0;font-size:14px">' + esc(p.note) + '</p>' : '') + '</div></div>' +
      '<p style="margin:8px 0 0;font-size:14px"><b>Going:</b> ' + (going.map(esc).join(', ') || 'nobody yet') + (maybe.length ? ' · <b>Maybe:</b> ' + maybe.map(esc).join(', ') : '') + '</p>' +
      (G.on ? '<div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap"><button' + (st === 'going' ? '' : ' class="alt"') + ' data-cprsvp="' + p.id + '|going">I\'m in</button><button' + (st === 'maybe' ? '' : ' class="alt"') + ' data-cprsvp="' + p.id + '|maybe">Maybe</button>' + (st ? '<button class="alt" data-cprsvp="' + p.id + '|out">Can\'t make it</button>' : '') + (p.by === mine ? '<button class="alt" data-cpdel="' + p.id + '">Cancel plan</button>' : '') + '</div>' : '') + '</div>'; };
  // 2. Things we can do together
  const togetherRows = TOGETHER.map(t => {
    const cells = ps.map(p => { const pr = profs[p]; if (!pr.known) return '<span class="tag" title="No levels yet: connect Dink or WikiSync">' + esc(p) + ' ?</span>'; const m = reqMiss(pr, t.req);
      return '<span class="tag ' + (m.length ? 'L' : 'H') + '" title="' + esc(m.length ? 'Needs ' + m.map(x => x.txt).join(', ') : 'Ready') + '">' + esc(p) + (m.length ? ' ✕' : ' ✓') + '</span>'; }).join(' ');
    const blocked = ps.map(p => ({ p, m: profs[p].known ? reqMiss(profs[p], t.req) : [] })).filter(x => x.m.length);
    const first = blocked.length ? blocked[0].m[0] : null;
    const fix = first ? (first.t === 'q' ? '<button class="alt" data-cgpre="quest|' + esc(first.q) + '|">Clan goal: ' + esc(first.q) + '</button>' : first.t === 'lv' ? '<button class="alt" data-cgpre="level|' + esc(first.s) + '|' + first.l + '">Clan goal: ' + first.l + ' ' + esc(first.s) + '</button>' : '') : '';
    return '<div class="card" style="margin-top:8px"><div style="display:flex;gap:10px;align-items:center">' + iconTag(t.ic) + '<div style="flex:1"><h3 style="margin:0">' + esc(t.n) + ' <small style="color:var(--mut);font-weight:400">' + esc(t.k) + ' · ' + esc(/\d/.test(t.sz) ? t.sz + ' players' : t.sz) + '</small></h3>' +
      '<small style="color:var(--mut)">' + esc(t.note || (t.req ? 'Needs ' + [...Object.entries(t.req.lv || {}).map(([s, l]) => l + ' ' + s), ...(t.req.q || []), ...(t.req.cb ? ['combat ' + t.req.cb] : [])].join(', ') : 'No requirements')) + '</small></div></div>' +
      (ps.length ? '<div class="chips" style="margin-top:8px">' + cells + '</div>' : '') +
      '<div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">' + (G.on ? '<button data-cpplan="' + esc(t.n) + '">Plan it</button>' : '') + fix + '</div></div>';
  });
  // 3. Game news
  const GROUPY = /raid|boss|clan|group|league|deadman|event|competition|minigame|wilderness|team|party|holiday|christmas|festive|community/i;
  const newsCards = (news && news.items || []).slice(0, 8).map(n => { const d = Date.parse(n.d), grp = GROUPY.test(n.t + ' ' + n.x);
    return '<div class="card" style="margin-top:8px"><h3 style="margin:0"><a href="' + esc(n.u) + '" target="_blank" rel="noopener" style="color:inherit">' + esc(n.t) + '</a>' + (grp ? ' <span class="tag M">Clan worthy</span>' : '') + '</h3><small style="color:var(--mut)">' + (d ? new Date(d).toLocaleDateString() : '') + '</small><p style="margin:6px 0 0;font-size:14px">' + esc(n.x || '') + '</p>' +
      (G.on && grp ? '<button class="alt" style="margin-top:8px" data-cpplan="' + esc(n.t.slice(0, 80)) + '">Plan this with the clan</button>' : '') + '</div>'; });
  // 4. Clan activity
  const feed = ev.filter(e => ['LEVEL', 'QUEST', 'PET', 'COLLECTION', 'LOOT', 'KILL_COUNT'].includes(e.type) && !(e.type === 'LOOT' && lootValue(e) < 100000)).sort((a, b) => b.ts - a.ts).slice(0, 12).map(e => {
    const w = '<b>' + esc(e.person) + '</b> ';
    const t = e.type === 'LEVEL' ? w + 'reached ' + Object.entries(e.data.skills || {}).map(([s, l]) => l + ' ' + s).join(', ') : e.type === 'QUEST' ? w + 'finished ' + esc(e.data.quest) : e.type === 'PET' ? w + 'got a pet!' : e.type === 'COLLECTION' ? w + 'logged a new collection log slot' + (e.data.itemName ? ': ' + esc(e.data.itemName) : '') :
      e.type === 'LOOT' ? w + 'got ' + fmt(lootValue(e)) + ' of loot from ' + esc(e.data.source || 'somewhere') : w + 'killed ' + esc(e.data.boss) + ' (' + (e.data.count || 0).toLocaleString() + ' kc)';
    return '<p style="margin:6px 0;font-size:15px">' + t + ' <small style="color:var(--mut)">' + ago(e.ts) + '</small></p>'; });
  el.innerHTML = '<h2>Clan plans<span class="qm" tabindex="0" role="button">?<span class="tipbox">Post a time to raid, boss or play a minigame together. Everyone sees it here and on Home, and can say I\'m in or Maybe. Times show in each person\'s own time zone.</span></span></h2>' +
    (G.on ? (plans.map(planCard).join('') || '<p>No plans yet. Pick something below and tap <b>Plan it</b>.</p>') +
      '<details class="card" id="cp-new" style="margin-top:10px"><summary style="cursor:pointer;font-weight:700">Post a plan</summary><div class="f" style="margin-top:10px"><label>What<input id="cp-what" list="cp-list" maxlength="80" placeholder="e.g. Tombs of Amascut"></label><label>When<input id="cp-when" type="datetime-local"></label><label>World (optional)<input id="cp-world" maxlength="4" inputmode="numeric"></label><label>Note (optional)<input id="cp-note" maxlength="140" placeholder="e.g. Bring a DWH"></label></div><datalist id="cp-list">' + TOGETHER.map(t => '<option value="' + esc(t.n) + '">').join('') + '</datalist><div style="display:flex;gap:8px;margin-top:10px"><button id="cp-add">Post plan</button><span id="cp-msg" style="align-self:center;color:var(--mut)"></span></div></details>'
      : '<p class="warn">Turn on <b>Clan sync</b> at the top to post and join plans.</p>') +
    '<h2>Things we can do together<span class="qm" tabindex="0" role="button">?<span class="tipbox">Raids, group bosses and minigames, with who can join right now from their levels and quests. ✓ means ready; hover or tap ✕ to see what\'s missing. Turn a missing step into a clan goal so you all get there together.</span></span></h2>' + togetherRows.join('') +
    '<h2>Game news</h2>' + (newsCards.join('') || '<p>No news loaded yet.</p>') +
    (G.on ? '<h2>Clan activity</h2><div class="card">' + (feed.join('') || '<p>Nothing yet. Activity shows up once Dink is connected.</p>') + '</div>' : '') +
    '<p class="ex" style="font-style:normal;font-size:13px">News: Jagex news feed. Requirements: OSRS Wiki (CC BY-NC-SA 3.0).</p>';
  const add = $('cp-add'); if (add) add.onclick = async () => {
    const what = $('cp-what').value.trim(), when = Date.parse($('cp-when').value), msg = $('cp-msg');
    if (!what) return msg.textContent = 'What are we doing?'; if (!(when > Date.now() - HOUR)) return msg.textContent = 'Pick a date and time.';
    const p = { id: Date.now() + Math.floor(Math.random() * 1000), what: what.slice(0, 80), when, world: $('cp-world').value.replace(/\D/g, '').slice(0, 4), note: $('cp-note').value.trim().slice(0, 140), by: mine, going: [mine], maybe: [] };
    msg.textContent = 'Posting…'; await clanEdit('clan_plans', l => { l.push(p); l.splice(0, Math.max(0, l.length - 100)); }); A().toast('Plan posted.'); renderClanNews();
  };
  const pre = S.get('cp_prefill', ''); if (pre && $('cp-new')) { S.set('cp_prefill', ''); $('cp-what').value = pre; const d = new Date(Date.now() + DAY); d.setHours(19, 0, 0, 0); $('cp-when').value = new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); $('cp-new').open = true; $('cp-new').scrollIntoView({ behavior: 'smooth', block: 'center' }); }
}
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-cgjoin],[data-cgtick],[data-cgclose],[data-cgpre],[data-cprsvp],[data-cpdel],[data-cpplan]'); if (!t) return; e.preventDefault();
  const mine = me(); if (!mine && !t.dataset.cgpre && !t.dataset.cpplan) return A().toast('Pick your name in Home → Get set up first.');
  t.disabled = true;
  try {
    if (t.dataset.cgjoin) { const id = +t.dataset.cgjoin; await clanEdit('clan_goals', l => { const g = l.find(x => x.id === id); if (g) { g.members = g.members || []; const i = g.members.indexOf(mine); i >= 0 ? g.members.splice(i, 1) : g.members.push(mine); } }); renderClanGoals(); }
    if (t.dataset.cgtick) { const id = +t.dataset.cgtick; await clanEdit('clan_goals', l => { const g = l.find(x => x.id === id); if (g) { g.done = g.done || {}; g.done[mine] = g.done[mine] ? 0 : Date.now(); } }); renderClanGoals(); }
    if (t.dataset.cgclose) { const id = +t.dataset.cgclose; await clanEdit('clan_goals', l => { const g = l.find(x => x.id === id); if (g) g.closed = g.closed ? 0 : Date.now(); }); renderClanGoals(); }
    if (t.dataset.cgpre) { const [kind, what, target] = t.dataset.cgpre.split('|'); S.set('cg_prefill', { kind, what, target }); go('cgoals'); }
    if (t.dataset.cpplan) { S.set('cp_prefill', t.dataset.cpplan); if (CUR === 'cnews') renderClanNews(); else go('cnews'); }
    if (t.dataset.cprsvp) { const [id, st] = t.dataset.cprsvp.split('|'); await clanEdit('clan_plans', l => { const p = l.find(x => x.id === +id); if (!p) return; p.going = (p.going || []).filter(x => x !== mine); p.maybe = (p.maybe || []).filter(x => x !== mine); if (st === 'going') p.going.push(mine); if (st === 'maybe') p.maybe.push(mine); }); renderClanNews(); }
    if (t.dataset.cpdel) { const id = +t.dataset.cpdel; await clanEdit('clan_plans', l => { const i = l.findIndex(x => x.id === id && x.by === mine); if (i >= 0) l.splice(i, 1); }); A().toast('Plan cancelled.'); renderClanNews(); }
  } catch (err) { A().toast('Could not save: ' + err.message); }
  t.disabled = false;
}, true);
async function clanHomeLines() {
  const G = A().G(); if (!G.on) return [];
  const [plans, goals] = await Promise.all([stateGet('clan_plans'), stateGet('clan_goals')]), out = [], now = Date.now();
  for (const p of (plans || []).filter(p => p.when > now - HOUR && p.when < now + 2 * DAY).sort((a, b) => a.when - b.when).slice(0, 2))
    out.push(['Ring of dueling(8)', '<b>Clan plan: ' + esc(p.what) + '</b> ' + new Date(p.when).toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' }) + ' · ' + (p.going || []).length + ' going' + ((p.going || []).includes(me()) ? ' (you\'re in)' : ''), 'cnews']);
  const open = (goals || []).filter(g => !g.closed); if (open.length) out.push(['Ring of wealth', '<b>' + open.length + ' clan goal' + (open.length > 1 ? 's' : '') + ' in progress.</b> ' + esc(goalTitle(open[open.length - 1])), 'cgoals']);
  return out;
}

// =====================================================================================
// MONEY GUIDE: every Wiki money maker, with your requirements
// =====================================================================================
const MM_TYPE = c => /^Combat/.test(c) ? 'Combat' : /^Farming/.test(c) ? 'Farming' : /^Processing/.test(c) ? 'Processing' : /^Collecting/.test(c) ? 'Collecting' : /^(Skilling|Hunter|Cooking)/.test(c) ? 'Skilling' : 'Other';
let MMC = null;
async function renderRuns() {
  const el = $('runs-body'); await profile(); const [mm, qs] = await Promise.all([load('mmg'), load('quests')]);
  if (!mm) { el.innerHTML = '<p>Money-making data is still building. Check back in a few minutes.</p>'; return; }
  const QN = new Set(Object.keys(qs || {})), RT = S.get('runs', {});
  const rows = mm.map(g => {
    const pr = mmgProfit(g), est = !pr.consistent, gp = est ? g.v : pr.live;
    const sk = Object.entries(g.sk || {}).map(([s, l]) => ({ s, l, have: lvl(s), ok: lvl(s) >= l }));
    const qq = (g.q || []).map(q => ({ q, ok: PF.done.has(q), known: QN.has(q) }));
    const missSk = sk.filter(x => !x.ok), missQ = qq.filter(x => !x.ok && x.known);
    const miss = missSk.length + missQ.length, gap = missSk.reduce((a, x) => a + x.l - x.have, 0);
    const st = !miss ? 'ready' : miss <= 2 && missSk.every(x => x.l - x.have <= 10) ? 'almost' : 'locked';
    const gear = gearOf(g);
    return { g, pr, est, gp, sk, qq, miss, gap, st, gear, big: gear.total >= BIG_GEAR, type: g.rec ? 'Runs' : MM_TYPE(g.cat) };
  });
  MMC = rows;
  const runs = rows.filter(x => x.g.rec && !x.est).sort((a, b) => (a.st !== 'ready') - (b.st !== 'ready') || b.gp - a.gp);
  const wiki = pg => 'https://oldschool.runescape.wiki/w/Money_making_guide/' + encodeURIComponent(pg.replace(/ /g, '_'));
  const runRow = x => { const ms = recurMs(x.g.rec), last = RT[x.g.pg], ready = !last || !ms || Date.now() - last >= ms;
    return '<tr><td><a href="' + wiki(x.g.pg) + '" target="_blank" rel="noopener" style="color:inherit">' + esc(x.g.a || x.g.pg) + '</a>' + (x.st === 'ready' ? '' : '<br><small class="dn">Needs ' + esc([...x.sk.filter(s => !s.ok).map(s => s.l + ' ' + s.s), ...x.qq.filter(q => !q.ok && q.known).map(q => q.q)].slice(0, 3).join(', ')) + '</small>') + '</td><td class="' + (x.gp >= 0 ? 'up' : 'dn') + '">' + sgn(x.gp) + '</td><td>' + (ms ? hrsTxt(ms / HOUR) : esc(x.g.rec)) + '</td><td>' + Math.round(x.g.time) + ' min</td><td>' + (ready ? '<b class="up">Ready</b>' : 'in ' + hrsTxt((last + ms - Date.now()) / HOUR)) + '</td><td><button class="alt" data-rundone="' + esc(x.g.pg) + '" style="min-height:32px;padding:2px 10px;font-size:13px">Did it</button></td></tr>'; };
  const readyRuns = runs.filter(x => x.st === 'ready');
  const nReady = rows.filter(x => x.st === 'ready' && !x.g.rec).length, best = rows.filter(x => x.st === 'ready' && !x.g.rec && !x.est && !x.big).sort((a, b) => b.gp - a.gp)[0];
  const close = rows.filter(x => x.st === 'almost' && !x.g.rec && !x.est && !x.big && best && x.gp > best.gp).sort((a, b) => a.gap - b.gap || b.gp - a.gp)[0];
  el.innerHTML = '<div class="sum" style="margin-top:12px"><div><span>You can do now</span><b>' + nReady + '</b><span>of ' + rows.filter(x => !x.g.rec).length + ' money makers</span></div>' +
    (best ? '<div><span>Best for you right now<span class="qm" tabindex="0" role="button">?<span class="tipbox">Highest live profit you meet the requirements for, leaving out methods that assume 50M+ of gear (tick Show end-game gear methods below to see those in the list).</span></span></span><b class="up">' + sgn(best.gp) + '/hr</b><span>' + esc(best.g.a || best.g.pg) + '</span></div>' : '') +
    (close ? '<div><span>Best next unlock</span><b class="up">' + sgn(close.gp) + '/hr</b><span>' + esc(close.g.a || close.g.pg) + ': needs ' + esc([...close.sk.filter(s => !s.ok).map(s => s.l + ' ' + s.s), ...close.qq.filter(q => !q.ok && q.known).map(q => q.q)].join(', ')) + '</span></div>' : '') + '</div>' +
    '<h2>Your daily and weekly runs<span class="qm" tabindex="0" role="button">?<span class="tipbox">Profit per run at live GE prices (inputs at the instant-buy price, outputs at the instant-sell price after tax). Tap Did it when you finish a run; the timer says when it\'s ready again, and Home reminds you.</span></span></h2>' +
    tbl(['Run', 'Profit per run', 'Repeats every', 'Takes', 'Status', ''], (readyRuns.length ? readyRuns : runs).slice(0, 15).map(runRow)) +
    '<h2>Every way to make money<span class="qm" tabindex="0" role="button">?<span class="tipbox">All ' + rows.length + ' OSRS Wiki money-making guides. Tap one to see the skills, quests and items it needs (green = you have it), what goes in and what comes out. Profit is re-priced live when our maths matches the Wiki\'s; otherwise we show the Wiki\'s own figure with ≈.</span></span></h2>' +
    '<div class="chips" id="mm-st" style="margin-top:8px"></div><div class="f" style="margin-top:8px"><label>Type<select id="mm-type">' + ['All', 'Combat', 'Skilling', 'Processing', 'Collecting', 'Farming', 'Runs', 'Other'].map(t => '<option>' + t + '</option>').join('') + '</select></label>' +
    '<label>Sort<select id="mm-sort"><option value="gp">Most profit</option><option value="easy">Easiest to unlock</option><option value="short">Shortest</option><option value="az">A to Z</option></select></label><label>Search<input id="mm-q" placeholder="e.g. Vorkath, herb, ores" autocomplete="off"></label>' +
    '<label style="flex-direction:row;align-items:center;gap:8px;font-weight:400;font-size:14px"><input type="checkbox" id="mmF2p" style="width:18px;height:18px;min-height:0"> Free-to-play only</label><label style="flex-direction:row;align-items:center;gap:8px;font-weight:400;font-size:14px"><input type="checkbox" id="mmBig" style="width:18px;height:18px;min-height:0"> Show end-game gear methods (50M+)</label></div><div id="mm-list"></div>' +
    '<p class="ex" style="font-style:normal;font-size:13px">Data: OSRS Wiki money-making guides (CC BY-NC-SA 3.0), re-priced with live GE prices. ≈ = the Wiki\'s own estimate, not re-priced.</p>';
  const F = Object.assign({ st: 'ready', type: 'All', sort: 'gp', q: '', f2p: S.get('mm_f2p', 0), n: 30 }, S.get('mm_f', {}));
  $('mm-type').value = F.type; $('mm-sort').value = F.sort; $('mm-q').value = F.q; $('mmF2p').checked = !!F.f2p;
  const save = () => { S.set('mm_f', { st: F.st, type: F.type, sort: F.sort, q: F.q }); S.set('mm_f2p', F.f2p ? 1 : 0); };
  $('mm-type').onchange = e => { F.type = e.target.value; F.n = 30; save(); drawMM(F); };
  $('mm-sort').onchange = e => { F.sort = e.target.value; save(); drawMM(F); };
  $('mm-q').oninput = e => { F.q = e.target.value; F.n = 30; save(); drawMM(F); };
  $('mmF2p').onchange = e => { F.f2p = e.target.checked; F.n = 30; save(); drawMM(F); };
  $('mmBig').checked = !!S.get('mm_big', 0); F.big = !!S.get('mm_big', 0); $('mmBig').onchange = e => { F.big = e.target.checked; S.set('mm_big', F.big ? 1 : 0); F.n = 30; drawMM(F); };
  $('mm-st').onclick = e => { const b = e.target.closest('[data-mmst]'); if (!b) return; F.st = b.dataset.mmst; F.n = 30; save(); drawMM(F); };
  $('mm-list').onclick = e => { const b = e.target.closest('[data-mmmore]'); if (!b) return; F.n += 30; drawMM(F); };
  drawMM(F);
}
function drawMM(F) {
  const q = F.q.trim().toLowerCase();
  const base = MMC.filter(x => (F.type === 'All' || x.type === F.type) && (!F.f2p || !x.g.mem) && (F.big || !x.big) && (!q || (x.g.a + ' ' + x.g.pg + ' ' + x.g.out.map(o => o[0]).join(' ') + ' ' + x.g.in.map(o => o[0]).join(' ')).toLowerCase().includes(q)));
  const cnt = s => base.filter(x => s === 'all' || x.st === s).length;
  $('mm-st').innerHTML = [['ready', 'Ready now'], ['almost', 'Almost there'], ['locked', 'Locked'], ['all', 'Everything']].map(([k, l]) => '<button data-mmst="' + k + '"' + (F.st === k ? ' style="outline:3px solid var(--acc)"' : ' class="alt"') + '>' + l + ' (' + cnt(k) + ')</button>').join('');
  const list = base.filter(x => F.st === 'all' || x.st === F.st).sort((a, b) => F.sort === 'easy' ? a.miss - b.miss || a.gap - b.gap || b.gp - a.gp : F.sort === 'short' ? a.g.time - b.g.time || b.gp - a.gp : F.sort === 'az' ? (a.g.a || a.g.pg).localeCompare(b.g.a || b.g.pg) : b.gp - a.gp);
  const chip = (ok, txt, act) => '<span class="tag ' + (ok ? 'H' : 'L') + '">' + (ok ? '✓ ' : '✕ ') + txt + '</span>' + (act || '');
  const io = arr => arr.map(([n, qn, ph, v]) => { const m = byName(n); return '<div style="display:flex;gap:8px;align-items:center;margin:4px 0">' + (m ? '<img src="' + IMG(m.icon) + '" alt="" style="width:26px;height:26px;object-fit:contain">' : '') + '<span>' + (isCharge(n, v) ? lk(n) + ' charges' + (qn !== 1 ? ' (' + (+qn).toLocaleString(undefined, { maximumFractionDigits: 1 }) + ')' : '') : (qn !== 1 ? (+qn).toLocaleString(undefined, { maximumFractionDigits: 2 }) + ' × ' : '') + lk(n)) + '</span><small style="color:var(--mut);margin-left:auto">' + (v ? fmt(v * qn) : '') + '</small></div>'; }).join('') || '<p style="margin:4px 0;color:var(--mut)">Nothing</p>';
  const card = x => { const g = x.g, out0 = (g.out[0] || [])[0], badge = x.st === 'ready' ? '<span class="tag H">Ready</span>' : x.st === 'almost' ? '<span class="tag M">Almost: ' + x.miss + ' to go</span>' : '<span class="tag L">Needs ' + x.miss + '</span>';
    return '<details class="card" style="margin-top:8px"><summary style="cursor:pointer;list-style:none;display:flex;gap:10px;align-items:center">' + iconTag(out0 || 'Coins') +
      '<div style="flex:1;min-width:0"><b>' + esc(g.a || g.pg) + '</b><br><small style="color:var(--mut)">' + esc(g.cat || x.type) + (g.mem ? ' · Members' : ' · F2P') + (g.rec ? ' · repeats ' + esc(g.rec) : '') + (g.int ? ' · ' + esc(g.int) + ' effort' : '') + (x.big ? ' · <span class="tag M">' + fmt(x.gear.total) + ' of gear</span>' : '') + '</small></div>' +
      '<div style="text-align:right"><b class="' + (x.gp >= 0 ? 'up' : 'dn') + '" title="' + (x.est ? 'The Wiki\'s own estimate; we couldn\'t re-price it exactly' : 'Re-priced at live GE prices') + '">' + (x.est ? '≈' : '') + sgn(x.gp) + (g.rec ? '/run' : '/hr') + '</b><br>' + badge + '</div></summary>' +
      '<div style="margin-top:10px">' + (x.gear.list.length ? '<p style="margin:0 0 8px;font-size:14px"><b>Gear this assumes:</b> ' + x.gear.list.map(i => lk(i.n) + ' (' + fmt(i.p) + ')').join(', ') + (x.gear.list.length > 1 ? ' · about ' + fmt(x.gear.total) + ' in total' : '') + '</p>' : '') + '<b>What you need</b><div class="chips" style="margin-top:6px;gap:6px">' +
      (x.sk.map(s => chip(s.ok, s.l + ' ' + esc(s.s) + (s.ok ? '' : ' (you ' + s.have + ')'), s.ok ? '' : '<button class="alt" style="min-height:28px;padding:2px 8px;font-size:12px" data-skgo="' + esc(s.s) + '|' + s.l + '">Train it</button>')).join('') +
      x.qq.map(q => !q.known ? '<span class="tag">' + esc(q.q) + '</span>' : chip(q.ok, esc(q.q), q.ok ? '' : '<button class="alt" style="min-height:28px;padding:2px 8px;font-size:12px" data-setgoal="' + esc(q.q) + '">Plan quest</button>')).join('') || '<span class="tag H">No skill or quest requirements</span>') + '</div>' +
      (g.o ? '<p style="margin:8px 0 0;font-size:14px"><b>Also:</b> ' + esc(g.o) + '</p>' : '') + (g.it ? '<p style="margin:6px 0 0;font-size:14px"><b>Bring:</b> ' + esc(g.it) + '</p>' : '') + (g.loc ? '<p style="margin:6px 0 0;font-size:14px"><b>Where:</b> ' + esc(g.loc) + '</p>' : '') +
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin-top:10px"><div><b>Costs you ' + (g.rec ? 'per run' : 'per hour') + '</b>' + io(g.in) + '</div><div><b>You get' + (x.pr.kph ? ' per kill (about ' + Math.round(x.pr.kph) + ' kills/hr)' : '') + '</b>' + io(g.out) + '</div></div>' +
      '<p style="margin:8px 0 0;font-size:14px">About ' + Math.round(g.time) + ' min · <a href="https://oldschool.runescape.wiki/w/Money_making_guide/' + encodeURIComponent(g.pg.replace(/ /g, '_')) + '" target="_blank" rel="noopener">Full guide on the Wiki</a></p></div></details>'; };
  $('mm-list').innerHTML = (list.slice(0, F.n).map(card).join('') || '<p class="card" style="margin-top:8px">Nothing matches. Try Everything or clear the search.</p>') + (list.length > F.n ? '<button class="alt" data-mmmore="1" style="margin-top:10px">Show 30 more (' + (list.length - F.n) + ' left)</button>' : '');
}

// =====================================================================================
// CLAN BENEFITS: member trade board, loot splits, flip claims
// All trades happen in the game's own trade window, for in-game gold only. No real money, ever.
// =====================================================================================
const live = n => { const m = itemCI(n), l = m && A().LAT()[m.id]; return m && l ? { m, hi: l.high || l.low || 0, lo: l.low || l.high || 0 } : null; };
const fairPrice = n => { const x = live(n); return x ? Math.round((x.hi + x.lo) / 2) : 0; };
const SAFE = '<p class="warn" style="margin-top:12px;font-size:14px">In-game gold only, never real money. Trade in the game\'s own trade window and check the second screen before accepting. No "trust trades" or lending.</p>';
async function renderClanTrade() {
  const el = $('ctrade-body'), G = A().G(), mine = me();
  try { await autoMatchTrades(); } catch { }
  if (!G.on) { el.innerHTML = '<p class="warn">Turn on <b>Clan sync</b> at the top to use the trade board.</p>'; return; }
  const list = ((await stateGet('clan_trades')) || []).filter(t => !t.done).sort((a, b) => b.ts - a.ts);
  const row = t => { const x = live(t.item), tax = A().tax(t.price), save = tax * t.qty, vsBuy = x ? (x.hi - t.price) * t.qty : 0;
    return '<div class="card" style="margin-top:8px"><div style="display:flex;gap:10px;align-items:center">' + iconTag(x ? x.m.name : 'Coins') + '<div style="flex:1"><h3 style="margin:0">' + (t.side === 'sell' ? 'Selling ' : 'Buying ') + t.qty.toLocaleString() + ' × ' + lk(t.item) + '</h3>' +
      '<small style="color:var(--mut)">' + esc(t.who) + ' · ' + ago(t.ts) + ' · ' + t.price.toLocaleString() + ' gp each (' + fmt(t.price * t.qty) + ')' + (x ? ' · GE now ' + x.lo.toLocaleString() + ' to ' + x.hi.toLocaleString() : '') + '</small>' + (t.note ? '<p style="margin:4px 0 0;font-size:14px">' + esc(t.note) + '</p>' : '') + '</div></div>' +
      '<p style="margin:8px 0 0;font-size:14px">' + (save > 0 ? 'Seller skips <b class="up">' + fmt(save) + '</b> of GE tax' : 'No GE tax at this price') + (vsBuy > 0 ? ' · buyer pays <b class="up">' + fmt(vsBuy) + '</b> less than buying instantly' : '') + ' · no buy limit.</p>' +
      (t.taker ? '<p style="margin:6px 0 0;font-size:14px"><b>' + esc(t.taker) + '</b> is taking it. Meet in game and trade.</p>' : '') +
      '<div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">' + (t.who !== mine && !t.taker ? '<button data-ctake="' + t.id + '">' + (t.side === 'sell' ? 'I\'ll buy it' : 'I\'ll sell it') + '</button>' : '') + (t.taker === mine ? '<button class="alt" data-ctake="' + t.id + '">Back out</button>' : '') +
      (t.who === mine ? '<button class="alt" data-cdone="' + t.id + '">Traded, close it</button><button class="alt" data-cdel="' + t.id + '">Remove</button>' : '') + '</div></div>'; };
  el.innerHTML = '<p style="margin-top:12px">Trade with clanmates instead of the GE: the seller skips the 2% GE tax, the buyer skips the buy limit and the wait, and you both get a fair middle price.</p>' + SAFE +
    '<details class="card" id="ct-new" style="margin-top:12px"' + (list.length ? '' : ' open') + '><summary style="cursor:pointer;font-weight:700">Post a trade</summary><div class="chips" style="margin-top:10px"><button data-ctside="sell">I\'m selling</button><button class="alt" data-ctside="buy">I\'m buying</button></div>' +
    '<div class="f" style="margin-top:8px"><label>Item<input id="ct-item" list="ct-items" autocomplete="off" placeholder="e.g. Abyssal whip"></label><label>How many<input id="ct-qty" inputmode="numeric" value="1"></label><label>Price each (gp)<input id="ct-price" inputmode="numeric"></label><label>Note (optional)<input id="ct-note" maxlength="120" placeholder="e.g. on after 8pm, world 330"></label></div>' +
    '<p id="ct-hint" style="margin:6px 0 0;font-size:14px;color:var(--mut)">Pick an item and we\'ll fill in the fair middle price.</p><div style="display:flex;gap:8px;margin-top:10px"><button id="ct-add">Post it</button><span id="ct-msg" style="align-self:center;color:var(--mut)"></span></div></details>' +
    '<datalist id="ct-items"></datalist><h2>Open trades</h2>' + (list.map(row).join('') || '<p>No open trades. Post the first one.</p>') + (await tradeLogHtml());
  let side = 'sell';
  el.querySelectorAll('[data-ctside]').forEach(b => b.onclick = () => { side = b.dataset.ctside; el.querySelectorAll('[data-ctside]').forEach(x => x.className = x === b ? '' : 'alt'); });
  const item = $('ct-item');
  item.onfocus = () => { if (!$('ct-items').children.length) $('ct-items').innerHTML = A().map().filter(m => A().LAT()[m.id]).map(m => '<option value="' + esc(m.name) + '">').join(''); };
  item.onchange = () => { const x = live(item.value); if (!x) { $('ct-hint').textContent = 'Pick an item from the list.'; return; } $('ct-price').value = fairPrice(item.value);
    $('ct-hint').innerHTML = 'Fair middle price ' + fairPrice(item.value).toLocaleString() + ' gp (GE instant sell ' + x.lo.toLocaleString() + ', instant buy ' + x.hi.toLocaleString() + ').'; };
  $('ct-add').onclick = async () => { const x = live(item.value), qty = Math.round(+$('ct-qty').value), price = Math.round(+String($('ct-price').value).replace(/[^\d]/g, '')), msg = $('ct-msg');
    if (!x) return msg.textContent = 'Pick an item from the list.'; if (!(qty > 0)) return msg.textContent = 'Enter how many.'; if (!(price > 0)) return msg.textContent = 'Enter a price.';
    msg.textContent = 'Posting…'; const t = { id: Date.now() + Math.floor(Math.random() * 1000), side, item: x.m.name, qty, price, note: $('ct-note').value.trim().slice(0, 120), who: mine, ts: Date.now() };
    await clanEdit('clan_trades', l => { l.push(t); l.splice(0, Math.max(0, l.length - 200)); }); A().toast('Trade posted.'); renderClanTrade(); };
}
const BIG_SOURCES = /chambers of xeric|theatre of blood|tombs of amascut|nex|nightmare|corporeal|hueycoatl|royal titans|nightmare|god wars|kree|graardor|zilyana|k'ril|callisto|vet'ion|venenatis|scorpia|chaos elemental|wintertodt|tempoross|guardians of the rift/i;
async function renderClanSplit() {
  const el = $('csplit-body'), G = A().G(), mine = me();
  try { await autoMatchTrades(); } catch { }
  if (!G.on) { el.innerHTML = '<p class="warn">Turn on <b>Clan sync</b> at the top to split loot.</p>'; return; }
  const [ev, saved] = await Promise.all([events(), stateGet('clan_splits')]), ps = people();
  const drops = ev.filter(e => e.type === 'LOOT' && BIG_SOURCES.test(e.data.source || '')).sort((a, b) => b.ts - a.ts).slice(0, 15)
    .flatMap(e => (e.data.items || []).filter(x => (x.priceEach || 0) * (x.quantity || 0) >= 100000).map(x => ({ e, x })));
  const open = (saved || []).filter(s => !s.closed).sort((a, b) => b.ts - a.ts);
  const splitCard = s => { const paid = s.paid || {}, owed = s.who.filter(w => w !== s.holder);
    return '<div class="card" style="margin-top:8px"><div style="display:flex;gap:10px;align-items:center">' + iconTag(s.item) + '<div style="flex:1"><h3 style="margin:0">' + (s.qty > 1 ? s.qty + ' × ' : '') + lk(s.item) + ' <small style="color:var(--mut);font-weight:400">from ' + esc(s.src || 'a group kill') + '</small></h3><small style="color:var(--mut)">' + esc(s.holder) + ' has it · worth ' + fmt(s.value) + ' after tax · ' + s.who.length + ' ways · ' + ago(s.ts) + '</small></div><b style="font-size:20px" class="up">' + fmt(s.share) + '</b></div>' +
      '<p style="margin:8px 0 0;font-size:14px">' + esc(s.holder) + ' sells it and pays each person <b>' + s.share.toLocaleString() + ' gp</b>:</p><div class="chips" style="margin-top:6px">' + owed.map(w => '<span class="tag ' + (paid[w] ? 'H' : 'M') + '">' + esc(w) + (paid[w] ? ' paid ✓' : ' waiting') + '</span>' + (s.holder === mine && !paid[w] ? '<button class="alt" style="min-height:28px;padding:2px 8px;font-size:12px" data-cspaid="' + s.id + '|' + esc(w) + '">Mark paid</button>' : '')).join(' ') + '</div>' +
      (s.holder === mine || s.by === mine ? '<div style="margin-top:8px"><button class="alt" data-csclose="' + s.id + '">' + (owed.every(w => paid[w]) ? 'All paid, close it' : 'Close') + '</button></div>' : '') + '</div>'; };
  el.innerHTML = '<p style="margin-top:12px">Group bosses and raids drop one big item for the whole team. The usual way is a split: whoever got the drop sells it and pays everyone an equal share. This works it out at today\'s GE price after tax and tracks who has been paid.</p>' + SAFE +
    (open.length ? '<h2>Open splits</h2>' + open.map(splitCard).join('') : '') +
    '<h2>Split a drop</h2><div class="card" id="cs-card">' + (drops.length ? '<p style="margin:0 0 8px;font-size:14px">Recent group drops from Dink (tap one to fill it in):</p><div class="chips">' + drops.slice(0, 10).map(({ e, x }, i) => '<button class="alt" data-csdrop="' + i + '">' + esc(e.person) + ': ' + esc(x.name) + '</button>').join('') + '</div>' : '<p style="margin:0 0 8px;font-size:14px;color:var(--mut)">Group drops show up here once Dink sends loot from raids and group bosses. You can also type one in.</p>') +
    '<div class="f" style="margin-top:8px"><label>Item<input id="cs-item" list="ct-items2" autocomplete="off" placeholder="e.g. Zaryte vambraces"></label><label>How many<input id="cs-qty" inputmode="numeric" value="1"></label><label>Who got it<select id="cs-holder">' + ps.map(p => '<option' + (p === mine ? ' selected' : '') + '>' + esc(p) + '</option>').join('') + '</select></label><label>Where from<input id="cs-src" maxlength="60" placeholder="e.g. Nex"></label></div>' +
    '<p style="margin:10px 0 4px;font-weight:600">Who was there</p><div class="chips" id="cs-who">' + ps.map(p => '<label style="flex-direction:row;align-items:center;gap:6px;font-weight:400"><input type="checkbox" value="' + esc(p) + '" checked style="width:18px;height:18px;min-height:0"> ' + esc(p) + '</label>').join('') + '<label style="flex-direction:row;align-items:center;gap:6px;font-weight:400">+ others not on the site <input id="cs-extra" inputmode="numeric" value="0" style="width:60px"></label></div>' +
    '<p id="cs-out" style="margin:10px 0 0;font-size:16px"></p><div style="display:flex;gap:8px;margin-top:10px"><button id="cs-save">Post this split</button><span id="cs-msg" style="align-self:center;color:var(--mut)"></span></div><datalist id="ct-items2"></datalist></div>';
  const calc = () => { const x = live($('cs-item').value), qty = Math.max(1, Math.round(+$('cs-qty').value || 1)), who = [...el.querySelectorAll('#cs-who input[type=checkbox]:checked')].map(i => i.value), extra = Math.max(0, Math.round(+$('cs-extra').value || 0)), n = who.length + extra;
    if (!x || !n) { $('cs-out').textContent = x ? 'Tick who was there.' : 'Pick the item.'; return null; }
    const each = x.lo - A().tax(x.lo), value = each * qty, share = Math.floor(value / n);
    $('cs-out').innerHTML = 'Worth <b>' + fmt(value) + '</b> after GE tax (instant-sell ' + x.lo.toLocaleString() + ' each). <b class="up">' + share.toLocaleString() + ' gp</b> each, ' + n + ' ways.';
    return { item: x.m.name, qty, value, share, who, extra }; };
  $('cs-card').addEventListener('input', calc); $('cs-card').addEventListener('change', calc);
  $('cs-item').onfocus = () => { if (!$('ct-items2').children.length) $('ct-items2').innerHTML = A().map().filter(m => A().LAT()[m.id]).map(m => '<option value="' + esc(m.name) + '">').join(''); };
  el.querySelectorAll('[data-csdrop]').forEach(b => b.onclick = () => { const d = drops[+b.dataset.csdrop]; $('cs-item').value = d.x.name; $('cs-qty').value = d.x.quantity || 1; $('cs-holder').value = d.e.person; $('cs-src').value = d.e.data.source || ''; calc(); });
  $('cs-save').onclick = async () => { const r = calc(), msg = $('cs-msg'); if (!r) return msg.textContent = 'Fill in the item and who was there.';
    const s = { id: Date.now() + Math.floor(Math.random() * 1000), ...r, holder: $('cs-holder').value, src: $('cs-src').value.trim().slice(0, 60), by: mine, ts: Date.now(), paid: {} };
    if (!s.who.includes(s.holder)) s.who.push(s.holder);
    msg.textContent = 'Posting…'; await clanEdit('clan_splits', l => { l.push(s); l.splice(0, Math.max(0, l.length - 200)); }); A().toast('Split posted.'); renderClanSplit(); };
}
// Flip claims: two clanmates bidding on the same item push its price up for both. Claim it, and everyone else sees it on their plan.
let CLAIMS = { v: {}, t: 0 };
async function claims(force) { if (!A().G().on) return {}; if (force || Date.now() - CLAIMS.t > 60e3) { CLAIMS = { v: (await stateGet('flip_claims')) || {}, t: Date.now() }; } const now = Date.now(); for (const k of Object.keys(CLAIMS.v)) if (now - CLAIMS.v[k].ts > 12 * HOUR) delete CLAIMS.v[k]; return CLAIMS.v; }
async function annotateClaims(force) {
  if (!A().G().on) return; const C = await claims(force), mine = me();
  for (const c of document.querySelectorAll('#plan .card')) {
    const btn = c.querySelector('[data-placed]'); if (!btn) continue; const id = btn.dataset.placed, cl = C[id];
    let el = c.querySelector('.claimchk'); if (!el) { el = document.createElement('p'); el.className = 'claimchk'; el.style.cssText = 'font-size:13px;margin:6px 0 0'; const act = c.querySelector('.act'); (act || btn).after(el); }
    el.innerHTML = !cl ? '<a href="#" data-claim="' + id + '">Claim this flip</a> <span style="color:var(--mut)">so clanmates don\'t bid against you</span>'
      : cl.who === mine ? '<span class="tag H">You claimed this</span> <a href="#" data-claim="' + id + '">Release</a>'
      : '<span class="tag M">' + esc(cl.who) + ' is flipping this</span> <span style="color:var(--mut)">(' + ago(cl.ts) + '). Bidding too raises the price for both of you; pick another if you can.</span>';
  }
}
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-ctake],[data-cdone],[data-cdel],[data-cspaid],[data-csclose],[data-claim]'); if (!t) return; e.preventDefault();
  const mine = me(); if (!mine) return A().toast('Pick your name in Home → Get set up first.');
  try {
    if (t.dataset.ctake) { const id = +t.dataset.ctake; await clanEdit('clan_trades', l => { const x = l.find(y => y.id === id); if (x) x.taker = x.taker === mine ? '' : (x.taker || mine); }); renderClanTrade(); }
    if (t.dataset.cdone) { const id = +t.dataset.cdone; await clanEdit('clan_trades', l => { const x = l.find(y => y.id === id && y.who === mine); if (x) x.done = Date.now(); }); A().toast('Closed. Nice trade.'); renderClanTrade(); }
    if (t.dataset.cdel) { const id = +t.dataset.cdel; await clanEdit('clan_trades', l => { const i = l.findIndex(y => y.id === id && y.who === mine); if (i >= 0) l.splice(i, 1); }); renderClanTrade(); }
    if (t.dataset.cspaid) { const [id, w] = t.dataset.cspaid.split('|'); await clanEdit('clan_splits', l => { const s = l.find(y => y.id === +id); if (s) { s.paid = s.paid || {}; s.paid[w] = Date.now(); } }); renderClanSplit(); }
    if (t.dataset.csclose) { const id = +t.dataset.csclose; await clanEdit('clan_splits', l => { const s = l.find(y => y.id === id); if (s) s.closed = Date.now(); }); renderClanSplit(); }
    if (t.dataset.claim) { const id = t.dataset.claim; const C = (await stateGet('flip_claims')) || {}; if (C[id] && C[id].who === mine) delete C[id]; else if (!C[id] || Date.now() - C[id].ts > 12 * HOUR) C[id] = { who: mine, ts: Date.now() }; await statePut('flip_claims', C); await annotateClaims(true); }
  } catch (err) { A().toast('Could not save: ' + err.message); }
}, true);
// Home greeting in the house voice: warm, game-literate, short.
function greetHtml() {
  const G = A().G(), raw = G.me || PF.rsn || '', name = raw ? raw.replace(/\b\w/g, c => c.toUpperCase()) : 'adventurer';
  const lines = [['Welcome back, ' + name + '.', 'Your bank misses you. Your GE slots miss you more.'], ['Good to see you, ' + name + '.', 'The Grand Exchange didn\'t sleep. Neither did your offers.'],
    ['Back again, ' + name + '.', 'Gielinor saved you a seat.'], ['Hey ' + name + '.', 'Coffee first, then gold.'], ['Welcome back, ' + name + '.', 'Your clan has been busy. Here\'s what matters today.']];
  const [a, b] = lines[Math.floor(Date.now() / DAY) % lines.length];
  return '<p class="greet">' + esc(a) + '<small>' + esc(b) + '</small></p>';
}

// =====================================================================================
// DID YOU KNOW: a banner under the header, one tip at a time (60 s each), plus a page that explains each tip in detail.
// Curated tips live in data/tips.json (each checked on the OSRS Wiki). Live tips are built from today's prices, news and your account.
// =====================================================================================
const DYK_MS = 60e3, DYK_TAG = { N: ['New player', 'M'], P: ['Pro tip', 'H'], L: ['Live', 'M'], Y: ['For you', 'H'] };
const TOOL_FOR = { Money: ['runs', 'Money guide'], Combat: ['gear', 'Gear planner'], Slayer: ['slayer', 'Slayer'], Skilling: ['skills', 'Cheapest training'], Questing: ['goals', 'Goal planner'], Clan: ['cnews', 'Clan newsboard'] };
let DYK = { list: [], i: -1, timer: null, start: 0, paused: false, left: DYK_MS };
const dykApplies = t => {
  if (t.q && !PF.done.has(t.q)) return false;
  if (t.nq && PF.done.has(t.nq)) return false;
  for (const [s, l] of Object.entries(t.min || {})) if (lvl(s) < l) return false;
  for (const [s, l] of Object.entries(t.max || {})) if (lvl(s) > l) return false;
  return true;
};
async function liveTips() {
  const out = [], L = A().LAT(), G = A().G();
  try {   // best high alch right now
    const nat = buyPx('Nature rune') || 0, D = A().D24();
    const best = A().map().filter(m => m.highalch && L[m.id] && L[m.id].high && ((D[m.id] || {}).highPriceVolume || 0) + ((D[m.id] || {}).lowPriceVolume || 0) >= 100)
      .filter(m => !/\bset\b|\(set\)/i.test(m.name)).map(m => ({ m, pr: m.highalch - L[m.id].high - nat })).filter(x => x.pr > 0).sort((a, b) => b.pr * Math.min(b.m.limit || 1e4, 4800) - a.pr * Math.min(a.m.limit || 1e4, 4800))[0];
    if (best) out.push({ id: 'live-alch', k: 'L', c: 'Money', t: 'Right now, high-alching ' + best.m.name + ' makes about ' + fmt(best.pr) + ' per cast after the nature rune' + (best.m.limit ? ' (buy limit ' + best.m.limit.toLocaleString() + ' every 4 hours)' : '') + '.', w: 'High_Level_Alchemy', go: ['alch', 'High alch'] });
  } catch { }
  const bond = L[13190] && L[13190].high; if (bond) out.push({ id: 'live-bond', k: 'L', c: 'Money', t: 'A bond costs ' + fmt(bond) + ' today. That\'s about ' + fmt(bond / 14) + ' of gold per day of membership.', w: 'Old_school_bond', go: ['mkt', 'Market'] });
  try {   // best money maker the player can do now (without end-game gear)
    const mm = await load('mmg'), qs = await load('quests'), QN = new Set(Object.keys(qs || {}));
    if (mm) { let best = null; for (const g of mm) { if (g.rec) continue; if (Object.entries(g.sk || {}).some(([s, l]) => lvl(s) < l)) continue; if ((g.q || []).some(q => QN.has(q) && !PF.done.has(q))) continue; const pr = mmgProfit(g); if (!pr.consistent) continue; if (gearOf(g).total >= BIG_GEAR) continue; if (!best || pr.live > best.v) best = { g, v: pr.live }; }
      if (best) out.push({ id: 'live-mm', k: 'Y', c: 'Money', t: 'With your levels and quests, ' + (best.g.a || best.g.pg) + ' makes about ' + fmt(best.v) + ' an hour at today\'s prices.', w: 'Money_making_guide/' + best.g.pg.replace(/ /g, '_'), go: ['runs', 'Money guide'] }); }
  } catch { }
  try { const gs = await goalSummary(); if (gs && !gs.done && gs.todo) out.push({ id: 'live-goal', k: 'Y', c: 'Questing', t: 'You\'re ' + gs.todo + ' quest' + (gs.todo === 1 ? '' : 's') + (gs.short.length ? ' and ' + gs.short.length + ' level goal' + (gs.short.length === 1 ? '' : 's') : '') + ' away from ' + gs.goal + '.', w: gs.goal.replace(/ /g, '_'), go: ['goals', 'Goal planner'] }); } catch { }
  try { const n = await load('news'); const x = n && n.items && n.items[0]; if (x && Date.now() - Date.parse(x.d) < 10 * DAY) out.push({ id: 'live-news-' + Date.parse(x.d), k: 'L', c: 'News', t: 'New from Jagex: ' + x.t + '.', url: x.u, go: ['cnews', 'Clan newsboard'] }); } catch { }
  if (G.on) { try { const [tr, pl] = await Promise.all([stateGet('clan_trades'), stateGet('clan_plans')]); const ot = (tr || []).filter(t => !t.done && t.who !== me()).length, op = (pl || []).filter(p => p.when > Date.now()).length;
    if (ot) out.push({ id: 'live-trades', k: 'Y', c: 'Clan', t: ot + ' clanmate trade' + (ot > 1 ? 's are' : ' is') + ' open on the trade board. No GE tax, no buy limit.', go: ['ctrade', 'Trade board'] });
    if (op) out.push({ id: 'live-plans', k: 'Y', c: 'Clan', t: 'Your clan has ' + op + ' plan' + (op > 1 ? 's' : '') + ' coming up. Tap to RSVP.', go: ['cnews', 'Clan newsboard'] }); } catch { } }
  return out;
}
async function dykBuild() {
  await profile(); const data = await load('tips'), seen = S.get('dyk_seen', {});
  const base = (data && data.tips || []).filter(dykApplies), live = await liveTips();
  const fresh = base.filter(t => !seen[t.id]).sort(() => Math.random() - .5), old = base.filter(t => seen[t.id]).sort((a, b) => seen[a.id] - seen[b.id]);
  const list = []; const pool = [...fresh, ...old]; let li = 0;
  for (let i = 0; i < pool.length; i++) { if (i % 5 === 2 && li < live.length) list.push(live[li++]); list.push(pool[i]); }
  while (li < live.length) list.push(live[li++]);
  DYK.list = list; DYK.all = [...live, ...base]; DYK.total = (data && data.tips || []).length;
}
function dykBanner() {
  if ($('dyk')) return;
  const bar = document.createElement('div'); bar.id = 'dyk'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'Did you know');
  bar.innerHTML = '<div class="dyk-in w"><span class="dyk-h">Did you know?</span><span class="dyk-tag tag"></span><a href="#" class="dyk-t" title="Tap for the full story"></a><span class="dyk-nav"><button class="alt" data-dyk="-1" aria-label="Previous tip">‹</button><button class="alt" data-dyk="1" aria-label="Next tip">›</button><button class="alt" data-dyk="all" title="See every tip">All</button></span></div><div class="dyk-bar"><i></i></div>';
  const hdr = document.querySelector('header'); (hdr || document.body.firstChild).after(bar);
  const st = document.createElement('style'); st.textContent = '#dyk{background:linear-gradient(90deg,#17130b,#100f12 40%,#17130b);border-bottom:1px solid #3a311f;position:relative}' +
    '.dyk-in{display:flex;align-items:center;gap:10px;padding:9px 16px;min-height:52px}.dyk-h{font:700 14px Cinzel,Georgia,serif;color:var(--gold2);white-space:nowrap;flex:none}' +
    '.dyk-tag{flex:none;font-size:11px}.dyk-t{flex:1;color:#efe6d0;text-decoration:none;font-size:15px;line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;transition:opacity .4s}' +
    '.dyk-t:hover{color:#fff;text-decoration:underline;text-decoration-color:#d8b24a88}.dyk-t.fade{opacity:0}.dyk-nav{display:flex;gap:4px;flex:none}.dyk-nav button{min-height:30px!important;padding:0 10px!important;font-size:15px}' +
    '.dyk-bar{height:2px;background:#ffffff08}.dyk-bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#c99a2e,#f2d77e)}' +
    '@media(max-width:700px){.dyk-h{display:none}.dyk-in{padding:8px 10px}.dyk-t{font-size:14px}.dyk-nav button[data-dyk="all"]{display:none}}' +
    '@media(prefers-reduced-motion:reduce){.dyk-t{transition:none}}';
  document.head.append(st);
  bar.addEventListener('mouseenter', () => dykPause(true)); bar.addEventListener('mouseleave', () => dykPause(false));
  bar.addEventListener('focusin', () => dykPause(true)); bar.addEventListener('focusout', () => dykPause(false));
  document.addEventListener('visibilitychange', () => dykPause(document.hidden));
  bar.addEventListener('click', e => { const b = e.target.closest('[data-dyk]'); if (b) { e.preventDefault(); if (b.dataset.dyk === 'all') { S.set('dyk_open', ''); go('tips'); } else dykShow(DYK.i + +b.dataset.dyk); return; }
    const t = e.target.closest('.dyk-t'); if (t) { e.preventDefault(); const tip = DYK.list[DYK.i]; if (tip) { S.set('dyk_open', tip.id); DYK.openTip = tip; go('tips'); window.scrollTo({ top: 0, behavior: 'smooth' }); } } });
}
function dykShow(i) {
  if (!DYK.list.length) return; DYK.i = (i + DYK.list.length) % DYK.list.length; const t = DYK.list[DYK.i], el = document.querySelector('#dyk .dyk-t'), tg = document.querySelector('#dyk .dyk-tag');
  el.classList.add('fade');
  setTimeout(() => { el.textContent = t.t; const [l, c] = DYK_TAG[t.k] || DYK_TAG.N; tg.textContent = l; tg.className = 'dyk-tag tag ' + c; el.classList.remove('fade'); }, 250);
  const seen = S.get('dyk_seen', {}); seen[t.id] = Date.now(); S.set('dyk_seen', seen);
  DYK.left = DYK_MS; DYK.start = Date.now(); dykTick();
}
function dykTick() {
  clearTimeout(DYK.timer); const bar = document.querySelector('#dyk .dyk-bar i'); if (!bar) return;
  bar.style.transition = 'none'; bar.style.width = (100 * (1 - DYK.left / DYK_MS)) + '%';
  if (DYK.paused) return;
  requestAnimationFrame(() => { bar.style.transition = 'width ' + DYK.left + 'ms linear'; bar.style.width = '100%'; });
  DYK.start = Date.now(); DYK.timer = setTimeout(() => dykShow(DYK.i + 1), DYK.left);
}
function dykPause(on) { if (on === DYK.paused) return; if (on) { DYK.left = Math.max(1000, DYK.left - (Date.now() - DYK.start)); DYK.paused = true; clearTimeout(DYK.timer); dykTick(); } else { DYK.paused = false; dykTick(); } }
async function dykInit() { dykBanner(); await dykBuild(); dykShow(0); setInterval(async () => { const cur = DYK.list[DYK.i]; await dykBuild(); const j = cur ? DYK.list.findIndex(t => t.id === cur.id) : -1; DYK.i = j >= 0 ? j : DYK.i; }, 30 * 60e3); }
// ----- The detail page -----
const WIKI_CACHE = {};
async function wikiSummary(page) {
  if (!page) return null; if (WIKI_CACHE[page]) return WIKI_CACHE[page];
  const u = 'https://oldschool.runescape.wiki/api.php?action=query&format=json&origin=*&redirects=1&prop=extracts%7Cpageimages&exintro=1&explaintext=1&exsentences=6&piprop=thumbnail&pithumbsize=160&titles=' + encodeURIComponent(decodeURIComponent(page).replace(/_/g, ' '));
  try { const j = await fetch(u).then(r => r.json()); const p = Object.values(j.query.pages || {})[0]; if (!p || p.missing !== undefined) return (WIKI_CACHE[page] = null);
    return (WIKI_CACHE[page] = { title: p.title, text: p.extract || '', img: p.thumbnail && p.thumbnail.source, url: 'https://oldschool.runescape.wiki/w/' + encodeURIComponent(p.title.replace(/ /g, '_')) }); } catch { return null; }
}
function tipTool(t) {
  if (t.go) return t.go;
  if (t.c === 'Questing' && (t.nq || t.q)) return ['goals', 'Plan ' + (t.nq || t.q), t.nq || t.q];
  return TOOL_FOR[t.c] || null;
}
async function renderTips() {
  const el = $('tips-body'); if (!DYK.all) await dykBuild();
  const all = DYK.all || [], openId = S.get('dyk_open', ''), open = (DYK.openTip && DYK.openTip.id === openId ? DYK.openTip : null) || all.find(t => t.id === openId);
  const f = S.get('dyk_f', 'All'), q = (S.get('dyk_q', '') || '').toLowerCase();
  const cats = ['All', 'For you', 'New player', 'Pro tip', ...[...new Set(all.map(t => t.c))].sort()];
  const shown = all.filter(t => (f === 'All' || (f === 'For you' && (t.k === 'Y' || t.k === 'L')) || (f === 'New player' && t.k === 'N') || (f === 'Pro tip' && t.k === 'P') || t.c === f) && (!q || t.t.toLowerCase().includes(q)));
  el.innerHTML = '<div id="tip-detail"></div><h2>Every tip that applies to you<span class="qm" tabindex="0" role="button">?<span class="tipbox">Tips are checked against your levels and quests, so you only see ones that apply (' + all.length + ' right now, out of ' + (DYK.total || 0) + ' in the list plus live ones). Tap any tip for the full story.</span></span></h2>' +
    '<div class="chips" style="margin-top:8px">' + cats.map(c => '<button data-dykf="' + esc(c) + '"' + (c === f ? '' : ' class="alt"') + '>' + esc(c) + '</button>').join('') + '</div>' +
    '<div class="f" style="margin-top:8px"><label>Search tips<input id="dyk-q" value="' + esc(q) + '" placeholder="e.g. alch, teleport, slayer" autocomplete="off"></label></div>' +
    shown.map(t => { const [l, c] = DYK_TAG[t.k] || DYK_TAG.N; return '<a href="#" class="card rowc" data-dykopen="' + t.id + '" style="margin-top:8px;text-decoration:none;color:inherit;display:flex;gap:10px;align-items:center"><span class="tag ' + c + '" style="flex:none">' + l + '</span><span style="flex:1">' + esc(t.t) + '</span><small style="color:var(--mut);flex:none">' + esc(t.c) + '</small></a>'; }).join('') +
    '<p class="ex" style="font-style:normal;font-size:13px">Tips and summaries: OSRS Wiki (CC BY-NC-SA 3.0). Live tips use today\'s GE prices.</p>';
  const qi = $('dyk-q'); qi.oninput = () => { S.set('dyk_q', qi.value); clearTimeout(qi._t); qi._t = setTimeout(() => { renderTips().then(() => { const n = $('dyk-q'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }); }, 250); };
  if (open) await tipDetail(open);
}
async function tipDetail(t) {
  const box = $('tip-detail'); if (!box) return; const [l, c] = DYK_TAG[t.k] || DYK_TAG.N, tool = tipTool(t);
  box.innerHTML = '<div class="card" style="margin-top:12px;border-color:#5a4a26!important"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span class="tag ' + c + '">' + l + '</span><small style="color:var(--mut)">' + esc(t.c) + '</small></div>' +
    '<p style="font:600 20px/1.4 Outfit,sans-serif;margin:10px 0 0;color:#f3e9cf">' + esc(t.t) + '</p><div id="tip-wiki" style="margin-top:12px;color:var(--mut)">' + (t.w ? 'Loading the details from the Wiki…' : '') + '</div>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">' + (tool ? '<button data-' + (tool[2] ? 'setgoal="' + esc(tool[2]) + '"' : 'go="' + tool[0] + '"') + '>' + esc(tool[1]) + '</button>' : '') +
    (t.url ? '<a href="' + esc(t.url) + '" target="_blank" rel="noopener" style="align-self:center">Read the full news post</a>' : '') + '<button class="alt" data-dykclose="1">Close</button></div></div>';
  if (!t.w) return;
  const s = await wikiSummary(t.w), wb = $('tip-wiki'); if (!wb) return;
  wb.innerHTML = s ? '<div style="display:flex;gap:14px;align-items:flex-start">' + (s.img ? '<img src="' + esc(s.img) + '" alt="" style="width:96px;height:96px;object-fit:contain;flex:none;background:radial-gradient(circle at 50% 40%,#5a4b36,#2c2419 75%);border:1px solid #6b5a3f;border-radius:12px;padding:6px">' : '') +
    '<div style="flex:1"><b style="color:var(--ink);font-size:16px">' + esc(s.title) + '</b>' + s.text.split(/\n+/).filter(Boolean).slice(0, 3).map(p => '<p style="margin:6px 0 0;font-size:15px;line-height:1.55;color:#d9d0bb">' + esc(p) + '</p>').join('') +
    '<p style="margin:10px 0 0"><a href="' + esc(s.url) + '" target="_blank" rel="noopener">Read the full guide on the OSRS Wiki</a> <small style="color:var(--mut)">· text from the OSRS Wiki, CC BY-NC-SA 3.0</small></p></div></div>'
    : '<a href="https://oldschool.runescape.wiki/w/' + esc(t.w) + '" target="_blank" rel="noopener">Read about it on the OSRS Wiki</a>';
}
document.addEventListener('click', e => {
  const o = e.target.closest('[data-dykopen]'); if (o) { e.preventDefault(); S.set('dyk_open', o.dataset.dykopen); const t = (DYK.all || []).find(x => x.id === o.dataset.dykopen); if (t) { tipDetail(t); $('tip-detail').scrollIntoView({ behavior: 'smooth', block: 'start' }); } return; }
  const f = e.target.closest('[data-dykf]'); if (f) { e.preventDefault(); S.set('dyk_f', f.dataset.dykf); renderTips(); return; }
  const c = e.target.closest('[data-dykclose]'); if (c) { e.preventDefault(); S.set('dyk_open', ''); $('tip-detail').innerHTML = ''; }
});

// =====================================================================================
// TIMERS + PHONE ALERTS
// Growth times are the OSRS Wiki totals (Seeds page, December 2026). Real crops can land up to ~30 minutes either side,
// because each player's farming ticks are offset, so timers say "ready around".
// =====================================================================================
const TIMER_SETS = [
  ['Runs', [['Herb run', 80, 'Ranarr seed'], ['Birdhouse run', 50, 'Bird nest'], ['Giant seaweed', 40, 'Giant seaweed'], ['Allotments (potato, onion, cabbage, tomato)', 40, 'Potato seed'], ['Sweetcorn or strawberry', 60, 'Sweetcorn seed'], ['Watermelon', 80, 'Watermelon seed'], ['Snape grass', 70, 'Snape grass seed']]],
  ['Trees', [['Oak tree', 160, 'Acorn'], ['Willow tree', 240, 'Willow seed'], ['Maple tree', 320, 'Maple seed'], ['Yew tree', 400, 'Yew seed'], ['Magic tree', 480, 'Magic seed'], ['Fruit trees', 960, 'Palm tree seed'], ['Calquat', 1280, 'Calquat tree seed'], ['Celastrus', 800, 'Celastrus seed'], ['Crystal tree', 480, 'Crystal acorn'], ['Teak', 4480, 'Teak seed'], ['Mahogany', 5120, 'Mahogany seed'], ['Spirit tree', 3840, 'Spirit seed'], ['Redwood', 6400, 'Redwood tree seed']]],
  ['Other farming', [['Redberry bush', 100, 'Redberry seed'], ['Cadavaberry bush', 120, 'Cadavaberry seed'], ['Dwellberry bush', 140, 'Dwellberry seed'], ['Jangerberry, whiteberry or poison ivy', 160, 'Whiteberry seed'], ['Cactus', 560, 'Cactus seed'], ['Potato cactus', 70, 'Potato cactus seed'], ['Hespori', 1920, 'Hespori seed']]],
  ['Weekly and daily', [['Tears of Guthix (weekly)', 7 * 1440, 'Stone bowl'], ['Daily reset (00:00 UTC)', 'utc', 'Battlestaff']]]];
const tKey = () => 'timers_' + (me() || 'local').toLowerCase().replace(/[^a-z0-9_-]/g, '');
async function timersGet() { const G = A().G(); if (G.on && me()) { try { return (await stateGet(tKey())) || []; } catch { } } return S.get('timers_local', []); }
async function timersPut(list) { const G = A().G(); S.set('timers_local', list); if (G.on && me()) await statePut(tKey(), list); }
const untilUtcMidnight = () => { const d = new Date(); d.setUTCHours(24, 0, 0, 0); return d.getTime(); };
const minsTxt = m => m >= 1440 ? (Math.round(m / 144) / 10) + ' days' : m >= 60 ? Math.floor(m / 60) + 'h' + (m % 60 ? ' ' + (m % 60) + 'm' : '') : m + 'm';
async function renderTimers() {
  const el = $('timers-body'), list = await timersGet(), now = Date.now(), G = A().G();
  const sub = await pushState();
  const row = t => { const left = t.due - now, total = t.due - t.start, pct = Math.max(0, Math.min(1, 1 - left / (total || 1)));
    return '<div class="card" style="margin-top:8px' + (left <= 0 ? ';border-color:#5fd39a88!important' : '') + '"><div style="display:flex;gap:10px;align-items:center">' + iconTag(t.icon || 'Ranarr seed') + '<div style="flex:1"><b>' + esc(t.name) + '</b><br><small style="color:var(--mut)">' + (left <= 0 ? '<b class="up">Ready</b> since ' + ago(t.due) : 'Ready around ' + new Date(t.due).toLocaleString(undefined, { weekday: left > 20 * HOUR ? 'short' : undefined, hour: 'numeric', minute: '2-digit' }) + ' · in ' + hrsTxt(left / HOUR)) + '</small>' + bar(pct) + '</div></div>' +
      '<div style="display:flex;gap:8px;margin-top:6px;flex-wrap:wrap"><button data-tmrestart="' + t.id + '">' + (left <= 0 ? 'Done, start again' : 'Restart') + '</button><button class="alt" data-tmdel="' + t.id + '">Remove</button></div></div>'; };
  el.innerHTML = '<div class="card" style="margin-top:12px"><h3 style="margin:0">Phone alerts</h3><p style="margin:6px 0 0;font-size:14px">Get a notification when a timer is ready, a GE offer fills (from Dink), or a clan plan is about to start, even with the site closed.</p>' +
    '<p id="pa-msg" style="margin:8px 0 0;font-size:14px">' + esc(sub.msg) + '</p><div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">' + (sub.on ? '<button class="alt" id="pa-test">Send a test</button><button class="alt" id="pa-off">Turn off on this device</button>' : sub.can ? '<button id="pa-on">Turn on alerts on this device</button>' : '') + '</div></div>' +
    '<h2>Your timers<span class="qm" tabindex="0" role="button">?<span class="tipbox">Growth times are the OSRS Wiki totals. Each player\'s farming ticks are offset by up to about 30 minutes, so treat "ready around" as a guide. ' + (G.on ? 'Timers are saved to your account, so alerts reach your phone.' : 'Turn on Clan sync to get timer alerts on your phone.') + '</span></span></h2>' +
    (list.length ? list.slice().sort((a, b) => a.due - b.due).map(row).join('') : '<p>No timers yet. Start one below when you plant or finish a run.</p>') +
    '<h2>Start a timer</h2>' + TIMER_SETS.map(([g, items]) => '<p style="margin:10px 0 4px;font-weight:700">' + g + '</p><div class="chips">' + items.map(([n, m, ic]) => '<button class="alt" data-tmadd="' + esc(n) + '|' + m + '|' + esc(ic) + '">' + esc(n) + ' <small style="opacity:.7">' + (m === 'utc' ? 'midnight UTC' : minsTxt(m)) + '</small></button>').join('') + '</div>').join('') +
    '<details class="card" style="margin-top:12px"><summary style="cursor:pointer;font-weight:700">Custom timer</summary><div class="f" style="margin-top:8px"><label>Name<input id="tm-name" maxlength="40" placeholder="e.g. Contract at the Farming Guild"></label><label>Hours<input id="tm-h" inputmode="numeric" value="0"></label><label>Minutes<input id="tm-m" inputmode="numeric" value="30"></label></div><button id="tm-add" style="margin-top:8px">Start</button></details>' +
    '<p class="ex" style="font-style:normal;font-size:13px">Growth times: OSRS Wiki (CC BY-NC-SA 3.0).</p>';
  const on = $('pa-on'); if (on) on.onclick = () => enableAlerts().then(renderTimers);
  const off = $('pa-off'); if (off) off.onclick = () => disableAlerts().then(renderTimers);
  const tst = $('pa-test'); if (tst) tst.onclick = async () => { $('pa-msg').textContent = 'Sending…'; try { const r = await A().gFetch('/api/push/test', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ person: me() }) }); $('pa-msg').textContent = r.key ? 'Sent. It should pop up in a few seconds.' : 'Saved, but alerts aren\'t switched on yet: Dave still needs to add the alerts key in Cloudflare.'; } catch (e) { $('pa-msg').textContent = 'Could not send: ' + e.message; } };
  $('tm-add').onclick = async () => { const n = $('tm-name').value.trim(), m = Math.round((+$('tm-h').value || 0) * 60 + (+$('tm-m').value || 0)); if (!n || !(m > 0)) return A().toast('Add a name and a time.'); await addTimer(n, m, 'Watch'); };
  clearInterval(renderTimers._iv); renderTimers._iv = setInterval(() => { if (CUR === 'timers') renderTimers(); else clearInterval(renderTimers._iv); }, 60e3);
}
async function addTimer(name, mins, icon) {
  const list = await timersGet(), now = Date.now(), due = mins === 'utc' ? untilUtcMidnight() : now + mins * 60e3;
  list.push({ id: now + Math.floor(Math.random() * 1000), name, mins, icon, start: now, due, sent: 0 }); await timersPut(list.slice(-40)); A().toast(name + ': timer started.'); renderTimers();
}
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-tmadd],[data-tmrestart],[data-tmdel]'); if (!t) return; e.preventDefault();
  if (t.dataset.tmadd) { const [n, m, ic] = t.dataset.tmadd.split('|'); return addTimer(n, m === 'utc' ? 'utc' : +m, ic); }
  const list = await timersGet(), id = +(t.dataset.tmrestart || t.dataset.tmdel), i = list.findIndex(x => x.id === id); if (i < 0) return;
  if (t.dataset.tmdel) list.splice(i, 1); else { const x = list[i], now = Date.now(); x.start = now; x.due = x.mins === 'utc' ? untilUtcMidnight() : now + x.mins * 60e3; x.sent = 0; }
  await timersPut(list); renderTimers();
}, true);
async function readyTimers() { try { return (await timersGet()).filter(t => t.due <= Date.now()); } catch { return []; } }
// ----- push subscription -----
const urlB64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
async function saveCfg() { try { const G = A().G(); await (await caches.open('cp-cfg')).put('cfg', new Response(JSON.stringify({ url: G.url, code: G.code, me: me() }))); } catch { } }
async function pushState() {
  const G = A().G();
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !window.Notification) return { can: false, msg: /iPhone|iPad/.test(navigator.userAgent) ? 'On iPhone: tap Share → Add to Home Screen, open the site from that icon, then come back here to turn alerts on.' : 'This browser can\'t do phone alerts. Try Chrome, Edge or Firefox.' };
  if (!G.on || !me()) return { can: false, msg: 'Turn on Clan sync and pick your name first (Home → Get set up).' };
  if (Notification.permission === 'denied') return { can: false, msg: 'Notifications are blocked for this site. Allow them in your browser\'s site settings, then reload.' };
  const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
  if (sub) { saveCfg(); return { can: true, on: true, msg: 'Alerts are on for this device.' }; }
  return { can: true, on: false, msg: 'Alerts are off on this device.' };
}
async function enableAlerts() {
  try {
    const perm = await Notification.requestPermission(); if (perm !== 'granted') return A().toast('Notifications weren\'t allowed.');
    const { key } = await A().gFetch('/api/push/key'); if (!key) return A().toast('Alerts aren\'t switched on yet: Dave needs to add the alerts key in Cloudflare.');
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64(key) });
    await A().gFetch('/api/push/subscribe', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint, person: me() }) });
    await saveCfg(); A().toast('Alerts are on for this device.');
  } catch (err) { A().toast('Could not turn on alerts: ' + err.message); }
}
async function disableAlerts() {
  try { const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription(); if (sub) { await A().gFetch('/api/push/unsubscribe', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => { }); await sub.unsubscribe(); } A().toast('Alerts are off for this device.'); } catch (err) { A().toast(err.message); }
}

// =====================================================================================
// DIARIES, COMBAT ACHIEVEMENTS, XP TRACKER, CLUES, COLLECTION LOG, SLAYER ADVISOR
// =====================================================================================
async function snapshot() { const rsn = (A().defaultRsn() || PF.rsn || '').toLowerCase(); if (!rsn) return null; return load('players/' + rsn.replace(/ /g, '_')); }
const DIARY_TIERS = ['Easy', 'Medium', 'Hard', 'Elite'];
async function renderDiaries() {
  const el = $('diaries-body'); await profile(); const snap = await snapshot(), ev = A().G().on ? await events() : [];
  const live = await acct(me()), strip = await liveStrip('diaries');
  if (!snap || !snap.diaries) { el.innerHTML = strip + '<p class="warn" style="margin-top:12px">' + (strip ? 'For tier-by-tier detail, ' : 'No diary data yet. ') + ' install the <b>WikiSync</b> plugin in RuneLite, log in once, and tell Dave so your diaries load. New diary tiers you finish also come in through Dink (Achievement Diary notifier).</p>'; return; }
  const mine = me(), done = new Set([...ev.filter(e => e.person === mine && e.type === 'ACHIEVEMENT_DIARY').map(e => (e.data.area || '') + '|' + (e.data.difficulty || '')), ...((live && live.diaryDone) || [])].map(s => s.toLowerCase()));
  const rows = Object.entries(snap.diaries).sort().map(([reg, tiers]) => ({ reg, tiers: DIARY_TIERS.map(t => { const s = tiers[t] || ''; const n = [...s].filter(c => c === '1').length, tot = s.length, complete = (tot && n === tot) || [...done].some(d => { const [a, b] = d.split('|'); return b === t.toLowerCase() && (a === reg.toLowerCase() || reg.toLowerCase().startsWith(a) || a.startsWith(reg.toLowerCase().split(' ')[0])); }); return { t, n: complete ? tot : n, tot, complete }; }) }));
  const close = rows.flatMap(r => r.tiers.filter(t => !t.complete && t.tot).map(t => ({ reg: r.reg, ...t, left: t.tot - t.n }))).sort((a, b) => (b.n > 0) - (a.n > 0) || b.n / b.tot - a.n / a.tot || DIARY_TIERS.indexOf(a.t) - DIARY_TIERS.indexOf(b.t) || a.left - b.left).slice(0, 6);
  const page = reg => 'https://oldschool.runescape.wiki/w/' + encodeURIComponent(reg.replace(/ /g, '_') + '_Diary');
  const tiersDone = rows.reduce((a, r) => a + r.tiers.filter(t => t.complete).length, 0);
  el.innerHTML = strip + '<div class="sum" style="margin-top:12px"><div><span>Tiers complete</span><b>' + tiersDone + ' / ' + rows.length * 4 + '</b><span>as of ' + new Date(snap.timestamp).toLocaleDateString() + ' (WikiSync)</span></div><div><span>Tasks done</span><b>' + rows.reduce((a, r) => a + r.tiers.reduce((b, t) => b + t.n, 0), 0) + '</b></div></div>' +
    '<h2>Closest to done<span class="qm" tabindex="0" role="button">?<span class="tipbox">Tiers you\'ve started, furthest along first. Open the Wiki page and type your name into its WikiSync box: it ticks off the tasks you\'ve done and shows the rest with their requirements.</span></span></h2>' +
    close.map(c => '<div class="card rowc" style="margin-top:8px"><div style="flex:1"><b>' + esc(c.reg) + ' ' + c.t + '</b><br><small style="color:var(--mut)">' + c.n + ' of ' + c.tot + ' tasks · ' + c.left + ' to go</small>' + bar(c.n / c.tot) + '</div><a href="' + page(c.reg) + '#' + c.t + '" target="_blank" rel="noopener">Tasks and rewards</a></div>').join('') +
    '<h2>Every diary</h2>' + tbl(['Region', ...DIARY_TIERS, ''], rows.map(r => '<tr><td><b>' + esc(r.reg) + '</b></td>' + r.tiers.map(t => '<td>' + (t.complete ? '<span class="tag H">Done</span>' : t.n + ' / ' + t.tot) + '</td>').join('') + '<td><a href="' + page(r.reg) + '" target="_blank" rel="noopener">Wiki</a></td></tr>')) +
    '<p class="ex" style="font-style:normal;font-size:13px">Progress: WikiSync, plus tiers Dink reports as finished since. Task lists and rewards: OSRS Wiki.</p>';
}
const CA_TIERS = ['Easy', 'Medium', 'Hard', 'Elite', 'Master', 'Grandmaster'], CA_PTS = { Easy: 1, Medium: 2, Hard: 3, Elite: 4, Master: 5, Grandmaster: 6 };
async function renderCombatTasks() {
  const el = $('ca-body'); await profile(); const [cas, snap] = await Promise.all([load('cas'), snapshot()]), ev = A().G().on ? await events() : [];
  if (!cas) { el.innerHTML = '<p>Combat achievement data is still building.</p>'; return; }
  const mine = me(), live = await acct(mine), doneIds = new Set((snap && snap.ca) || []), doneNames = new Set([...ev.filter(e => e.person === mine && e.type === 'COMBAT_ACHIEVEMENT').map(e => String(e.data.task || '')), ...((live && live.caTasks) || [])].map(s => s.toLowerCase()));
  const isDone = c => doneIds.has(c.id) || doneNames.has(c.n.toLowerCase());
  const kcBosses = new Set(ev.filter(e => e.person === mine && e.type === 'KILL_COUNT').map(e => String(e.data.boss || '').toLowerCase()));
  const f = S.get('ca_tier', 'Easy'), q = (S.get('ca_q', '') || '').toLowerCase();
  const pts = cas.filter(isDone).reduce((a, c) => a + (CA_PTS[c.tier] || 0), 0);
  const mineFirst = cas.filter(c => !isDone(c) && kcBosses.has(c.m.toLowerCase()) && CA_TIERS.indexOf(c.tier) <= 2).slice(0, 12);
  const list = cas.filter(c => (f === 'All' || c.tier === f) && (!q || (c.n + ' ' + c.m + ' ' + c.t).toLowerCase().includes(q))).sort((a, b) => isDone(a) - isDone(b) || a.m.localeCompare(b.m));
  el.innerHTML = (await liveStrip('ca')) + '<div class="sum" style="margin-top:12px"><div><span>Tasks done</span><b>' + cas.filter(isDone).length + ' / ' + cas.length + '</b></div><div><span>Points</span><b>' + pts + '</b><span>Easy 1 · Medium 2 · Hard 3 · Elite 4 · Master 5 · GM 6</span></div>' +
    CA_TIERS.map(t => { const all = cas.filter(c => c.tier === t), d = all.filter(isDone).length; return '<div><span>' + t + '</span><b>' + d + ' / ' + all.length + '</b></div>'; }).join('') + '</div>' +
    (mineFirst.length ? '<h2>Easy wins at bosses you already kill</h2>' + mineFirst.map(c => '<div class="card" style="margin-top:6px"><b>' + esc(c.n) + '</b> <span class="tag M">' + c.tier + '</span> <small style="color:var(--mut)">' + esc(c.m) + ' · ' + esc(c.ty) + '</small><p style="margin:4px 0 0;font-size:14px">' + esc(c.t) + '</p></div>').join('') : '') +
    '<h2>All tasks</h2><div class="chips">' + ['All', ...CA_TIERS].map(t => '<button data-catier="' + t + '"' + (t === f ? '' : ' class="alt"') + '>' + t + '</button>').join('') + '</div><div class="f" style="margin-top:8px"><label>Search<input id="ca-q" value="' + esc(q) + '" placeholder="e.g. Vorkath, perfect, speed" autocomplete="off"></label></div>' +
    tbl(['', 'Task', 'Boss', 'Type', 'What to do'], list.slice(0, 150).map(c => '<tr' + (isDone(c) ? ' style="opacity:.5"' : '') + '><td>' + (isDone(c) ? '✓' : '') + '</td><td><a href="https://oldschool.runescape.wiki/w/' + encodeURIComponent(c.n.replace(/ /g, '_')) + '" target="_blank" rel="noopener" style="color:inherit">' + esc(c.n) + '</a></td><td>' + esc(c.m) + '</td><td>' + esc(c.ty) + '</td><td style="white-space:normal;text-align:left">' + esc(c.t) + '</td></tr>')) +
    (list.length > 150 ? '<p>Showing 150 of ' + list.length + '. Search to narrow it down.</p>' : '') + '<p class="ex" style="font-style:normal;font-size:13px">Tasks: OSRS Wiki. Your progress: WikiSync, plus tasks Dink reports (Combat Achievements notifier).</p>';
  el.querySelectorAll('[data-catier]').forEach(b => b.onclick = () => { S.set('ca_tier', b.dataset.catier); renderCombatTasks(); });
  const qi = $('ca-q'); qi.oninput = () => { S.set('ca_q', qi.value); clearTimeout(qi._t); qi._t = setTimeout(() => renderCombatTasks().then(() => { const n = $('ca-q'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }), 300); };
}
// ----- XP tracker -----
const XP99 = 13034431;
async function renderXp() {
  const el = $('xp-body'), G = A().G(); await profile();
  if (!G.on) { el.innerHTML = '<p class="warn" style="margin-top:12px">Turn on Clan sync and Dink\'s Login notifier. Each login saves your XP, and this page tracks your gains.</p>'; return; }
  const ps = people(), who = S.get('xp_who', me() || ps[0]), ev = (await events()).filter(e => e.person === who && e.type === 'XP' && e.data && e.data.xp).sort((a, b) => a.ts - b.ts);
  const picker = '<div class="chips" style="margin-top:10px">' + ps.map(p => '<button data-xpwho="' + esc(p) + '"' + (p === who ? '' : ' class="alt"') + '>' + esc(p) + '</button>').join('') + '</div>';
  if (ev.length < 2) { el.innerHTML = picker + '<p style="margin-top:12px">' + esc(who) + ' needs at least two logins with Dink\'s Login notifier on before gains show up. ' + (DINK && DINK.rows[1].ts === 0 ? 'Dink hasn\'t sent a login yet, so that notifier looks switched off. ' : '') + (ev.length ? 'One saved so far.' : '') + '</p>'; wireXp(); return; }
  const last = ev[ev.length - 1], now = Date.now();
  const since = ms => { const b = ev.filter(e => e.ts <= now - ms).pop() || ev[0]; return { b, gains: Object.fromEntries(Object.keys(last.data.xp).map(s => [s, (last.data.xp[s] || 0) - (b.data.xp[s] || 0)])) }; };
  const W = { Today: DAY, 'This week': 7 * DAY, 'This month': 30 * DAY }, per = Object.fromEntries(Object.entries(W).map(([k, ms]) => [k, since(ms)]));
  const days = {}; for (let i = 1; i < ev.length; i++) { const d = new Date(ev[i].ts).toDateString(); days[d] = (days[d] || 0) + Math.max(0, (ev[i].data.total || 0) - (ev[i - 1].data.total || 0)); }
  const best = Object.entries(days).sort((a, b) => b[1] - a[1])[0];
  const pace = since(14 * DAY), spanDays = Math.max(1, (last.ts - pace.b.ts) / DAY);
  const skills = Object.keys(last.data.xp).filter(s => s !== 'Overall').sort((a, b) => (per['This week'].gains[b] || 0) - (per['This week'].gains[a] || 0));
  const pts = ev.map(e => [e.ts, e.data.total || 0]), x0 = pts[0][0], x1 = pts[pts.length - 1][0], y0 = pts[0][1], y1 = pts[pts.length - 1][1];
  const svg = '<svg viewBox="0 0 600 120" style="width:100%;height:120px;margin-top:8px" role="img" aria-label="Total XP over time"><polyline fill="none" stroke="#d8b24a" stroke-width="2.5" points="' + pts.map(([x, y]) => (20 + 560 * (x - x0) / Math.max(1, x1 - x0)).toFixed(1) + ',' + (110 - 95 * (y - y0) / Math.max(1, y1 - y0)).toFixed(1)).join(' ') + '"/></svg>';
  el.innerHTML = picker + '<div class="sum" style="margin-top:12px">' + Object.keys(W).map(k => '<div><span>' + k + '</span><b class="up">+' + fmt(Object.values(per[k].gains).reduce((a, v) => a + Math.max(0, v), 0)) + '</b><span>XP</span></div>').join('') + (best ? '<div><span>Best day</span><b>+' + fmt(best[1]) + '</b><span>' + esc(best[0]) + '</span></div>' : '') + '</div>' +
    '<h2>Total XP</h2><div class="card">' + svg + '<small style="color:var(--mut)">' + new Date(x0).toLocaleDateString() + ' to ' + new Date(x1).toLocaleDateString() + ' · ' + ev.length + ' logins saved</small></div>' +
    '<h2>By skill<span class="qm" tabindex="0" role="button">?<span class="tipbox">Gains between saved logins. "Time to 99" uses your average daily XP in that skill over the last 14 days.</span></span></h2>' +
    tbl(['Skill', 'Today', 'This week', 'This month', 'XP now', 'Time to 99 at your pace'], skills.map(s => { const xp = last.data.xp[s] || 0, rate = (pace.gains[s] || 0) / spanDays, left = XP99 - xp;
      return '<tr><td>' + esc(s) + '</td>' + Object.keys(W).map(k => '<td class="' + (per[k].gains[s] > 0 ? 'up' : '') + '">' + (per[k].gains[s] > 0 ? '+' + fmt(per[k].gains[s]) : '—') + '</td>').join('') + '<td>' + fmt(xp) + '</td><td>' + (left <= 0 ? '<span class="tag H">99</span>' : rate > 0 ? hrsTxt(left / rate * 24) : '—') + '</td></tr>'; }));
  wireXp();
}
function wireXp() { document.querySelectorAll('[data-xpwho]').forEach(b => b.onclick = () => { S.set('xp_who', b.dataset.xpwho); renderXp(); }); }
// ----- Clues -----
const CLUE_TIERS = ['beginner', 'easy', 'medium', 'hard', 'elite', 'master'];
async function renderClues() {
  const el = $('clues-body'), G = A().G(); await profile(); const src = await load('clues'), ev = G.on ? await events() : [];
  const clues = ev.filter(e => e.type === 'CLUE'), tier = S.get('clue_tier', 'hard');
  const val = e => (e.data.items || []).reduce((a, x) => a + (x.priceEach || 0) * (x.quantity || 0), 0);
  const stat = CLUE_TIERS.map(t => { const xs = clues.filter(e => String(e.data.clueType || '').toLowerCase() === t), mine = xs.filter(e => e.person === me()); return { t, n: xs.length, mine: mine.length, avg: xs.length ? xs.reduce((a, e) => a + val(e), 0) / xs.length : 0, best: xs.reduce((m, e) => Math.max(m, val(e)), 0) }; });
  const srcs = (src && src[tier]) || [];
  el.innerHTML = '<p style="margin-top:12px">Your clan\'s real clue results from Dink (Clue notifier), and the best places to get each tier from the Wiki\'s drop tables.</p>' +
    tbl(['Tier', 'You', 'Clan', 'Average casket (clan)', 'Best casket'], stat.map(s => '<tr><td><b>' + s.t[0].toUpperCase() + s.t.slice(1) + '</b></td><td>' + s.mine + '</td><td>' + s.n + '</td><td>' + (s.n ? fmt(s.avg) : '—') + '</td><td>' + (s.n ? fmt(s.best) : '—') + '</td></tr>')) +
    (stat.some(s => s.n) ? '' : '<p style="color:var(--mut);font-size:14px">No clues logged yet. In Dink, turn on the <b>Clue</b> notifier with your same link.</p>') +
    '<h2>Where to get them</h2><div class="chips">' + CLUE_TIERS.map(t => '<button data-cluet="' + t + '"' + (t === tier ? '' : ' class="alt"') + '>' + t[0].toUpperCase() + t.slice(1) + '</button>').join('') + '</div>' +
    tbl(['Monster or source', 'Drop rate'], srcs.slice(0, 25).map(([p, r]) => '<tr><td><a href="https://oldschool.runescape.wiki/w/' + encodeURIComponent(p.replace(/ /g, '_')) + '" target="_blank" rel="noopener" style="color:inherit">' + esc(p) + '</a></td><td>1 in ' + Math.round(1 / r).toLocaleString() + '</td></tr>')) +
    '<p style="margin-top:10px"><a href="https://oldschool.runescape.wiki/w/Treasure_Trails" target="_blank" rel="noopener">Clue steps and solutions on the OSRS Wiki</a> · RuneLite\'s built-in Clue Scroll plugin shows each step in game.</p><p class="ex" style="font-style:normal;font-size:13px">Sources and rates: OSRS Wiki drop tables. Casket values: your clan\'s Dink reports at the GE price when opened.</p>';
  el.querySelectorAll('[data-cluet]').forEach(b => b.onclick = () => { S.set('clue_tier', b.dataset.cluet); renderClues(); });
}
// ----- Collection log -----
async function renderClog() {
  const el = $('clog-body'), G = A().G(); await profile(); const [cl, snap] = await Promise.all([load('clog'), snapshot()]), ev = G.on ? await events() : [];
  if (!cl) { el.innerHTML = '<p>Collection log data is still building.</p>'; return; }
  const who = S.get('clog_who', me() || ''), ps = G.on ? people() : [];
  const lp = await acct(who);
  const got = new Set([...((lp && lp.clogItems) || []).map(s => s.toLowerCase()), ...ev.filter(e => e.type === 'COLLECTION' && e.person === who).map(e => String(e.data.itemName || '').toLowerCase()), ...((who === me() && snap && snap.clog) || []).map(x => String(x.name || x).toLowerCase())]);
  const kc = new Set(ev.filter(e => e.person === who && e.type === 'KILL_COUNT').map(e => String(e.data.boss || '').toLowerCase()));
  const rateOf = r => { const m = String(r || '').replace(/,/g, '').match(/([\d.]+)\s*\/\s*([\d.]+)/); return m ? +m[1] / +m[2] : 0; };
  const next = cl.filter(i => !got.has(i.n.toLowerCase()) && i.s.some(s => kc.has(s.toLowerCase()))).map(i => { let best = 0, from = ''; i.s.forEach((s, k) => { const r = rateOf(i.r[k]); if (kc.has(s.toLowerCase()) && r > best) { best = r; from = s; } }); return { i, best, from }; }).filter(x => x.best > 0).sort((a, b) => b.best - a.best).slice(0, 20);
  const recent = ev.filter(e => e.type === 'COLLECTION' && (!who || e.person === who)).sort((a, b) => b.ts - a.ts).slice(0, 20);
  el.innerHTML = (ps.length ? '<div class="chips" style="margin-top:10px">' + ps.map(p => '<button data-clogwho="' + esc(p) + '"' + (p === who ? '' : ' class="alt"') + '>' + esc(p) + '</button>').join('') + '</div>' : '') +
    (who === me() ? await liveStrip('clog') : '') + '<div class="sum" style="margin-top:12px"><div><span>Slots logged (known here)</span><b>' + got.size + '</b><span>of ' + cl.length + ' items</span></div></div>' +
    '<p style="font-size:14px;color:var(--mut)">We see new slots as Dink reports them (Collection Log notifier). For your full log, open the collection log in game with WikiSync on, then tell Dave.</p>' +
    '<h2>Easiest next slots<span class="qm" tabindex="0" role="button">?<span class="tipbox">Items you haven\'t logged from bosses and monsters you already kill (from your Dink kill counts), best drop rate first.</span></span></h2>' +
    (next.length ? tbl(['Item', 'From', 'Rate'], next.map(x => '<tr><td>' + lk(x.i.n) + '</td><td>' + esc(x.from) + '</td><td>1 in ' + Math.round(1 / x.best).toLocaleString() + '</td></tr>')) : '<p>Nothing yet. This fills in once Dink has sent some kill counts.</p>') +
    '<h2>Recently logged</h2>' + tbl(['When', 'Who', 'Item'], recent.map(e => '<tr><td>' + ago(e.ts) + '</td><td>' + esc(e.person) + '</td><td>' + lk(e.data.itemName || '') + '</td></tr>')) +
    '<p class="ex" style="font-style:normal;font-size:13px">Item sources and rates: OSRS Wiki.</p>';
  el.querySelectorAll('[data-clogwho]').forEach(b => b.onclick = () => { S.set('clog_who', b.dataset.clogwho); renderClog(); });
}
// ----- Slayer block and skip advisor -----
const MASTERS = [['Turael', 0, 0], ['Mazchna', 20, 0], ['Vannaka', 40, 0], ['Chaeldar', 70, 0], ['Konar', 75, 0], ['Nieve', 85, 0], ['Duradel', 100, 50]];
async function slayerAdvisorHtml(sl, dr) {
  const cb = combat(), sLv = lvl('Slayer'), avail = MASTERS.filter(([, c, s]) => cb >= c && sLv >= s), master = S.get('sl_master', (avail[avail.length - 1] || MASTERS[0])[0]);
  const cats = [...new Set(sl.filter(m => m.by.some(b => b.toLowerCase() === master.toLowerCase())).flatMap(m => m.cat))].filter(c => c !== 'Bosses');
  const cname = c => c.replace(/['"`]*UNIQ.*$/, '').trim();
  const rows = cats.map(c => { const all = sl.filter(m => m.cat.includes(c) && m.lv <= sLv && m.by.some(b => b.toLowerCase() === master.toLowerCase())); if (!all.length) return { c, locked: true };
    const BN = new Set([...(window.GP && GP.bosses ? GP.bosses() : []), ...WILDY, ...GROUP_BOSS, ...Object.keys(BOSS_REQ), 'Skotizo', 'Vanstrom Klause', 'Scorpia', 'Kalphite Queen', 'Sarachnis', 'Giant Mole', 'King Black Dragon', 'Dagannoth Rex', 'Dagannoth Prime', 'Dagannoth Supreme'].map(s => s.toLowerCase())), ms = all.filter(m => !m.cat.includes('Bosses') && !BN.has(m.n.toLowerCase()) && m.hp < 1000); if (!ms.length) return { c, bossOnly: true };   // regular task monsters first; bosses only if nothing else counts
    const best = ms.map(m => ({ m, gpx: (lootPerKill(dr, m.pg) || 0) / Math.max(1, m.hp) })).sort((a, b) => b.gpx - a.gpx)[0]; return { c, best, gpx: best.gpx }; });
  const open = rows.filter(r => !r.locked && !r.bossOnly).sort((a, b) => b.gpx - a.gpx), locked = rows.filter(r => r.locked);
  const top = open.slice(0, 8), low = open.slice(-8).reverse();
  return '<h2>Block and skip advisor<span class="qm" tabindex="0" role="button">?<span class="tipbox">Ranks each task this master gives by loot per Slayer XP (average drop value at live prices ÷ monster Hitpoints, since Slayer XP equals HP for most monsters), using the best monster you can kill for that task. It doesn\'t know task weights or kill speed, so use it as a guide.</span></span></h2>' +
    '<div class="chips">' + MASTERS.map(([n, c, s]) => '<button data-slm="' + n + '"' + (n === master ? '' : ' class="alt"') + (cb >= c && sLv >= s ? '' : ' disabled title="Needs combat ' + c + (s ? ' and ' + s + ' Slayer' : '') + '"') + '>' + n + '</button>').join('') + '</div>' +
    '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;margin-top:8px"><div class="card"><b class="up">Worth doing</b>' + top.map(r => '<p style="margin:6px 0 0;font-size:14px">' + esc(cname(r.c)) + ' <small style="color:var(--mut)">' + esc(r.best.m.n) + ' · ' + r.gpx.toFixed(1) + ' gp per XP</small></p>').join('') + '</div>' +
    '<div class="card"><b class="dn">Consider blocking or skipping</b>' + low.map(r => '<p style="margin:6px 0 0;font-size:14px">' + esc(cname(r.c)) + ' <small style="color:var(--mut)">' + esc(r.best.m.n) + ' · ' + r.gpx.toFixed(1) + ' gp per XP</small></p>').join('') + '</div></div>' +
    (locked.length ? '<p style="font-size:14px;color:var(--mut);margin-top:8px">Not unlocked yet at ' + sLv + ' Slayer: ' + locked.map(r => esc(cname(r.c))).join(', ') + '.</p>' : '');
}

// =====================================================================================
// ACCOUNT SYNC: live account summary from Dink (login totals + activity), per member
// =====================================================================================
const AS = {};
async function acct(name) {   // the raw live profile the tracker keeps for this member
  if (!name || !A().G().on) return null; const c = AS[name]; if (c && Date.now() - c.t < 60e3) return c.v;
  const v = await stateGet('profile_' + name.toLowerCase().replace(/[^a-z0-9_-]/g, '')).catch(() => null); AS[name] = { t: Date.now(), v }; return v;
}
const frac = o => o && o.total ? o.completed + ' / ' + o.total : (o && o.completed != null ? String(o.completed) : '—');
const pctOf = o => o && o.total ? o.completed / o.total : 0;
async function syncLine(p) {
  if (!p) return '<p style="font-size:13px;color:var(--mut)">No live account data yet. Turn on Dink with your link in <b>Advanced → Custom Metadata Handler</b>, then log in.</p>';
  return '<p style="font-size:13px;color:var(--mut)">Live from Dink · last login ' + (p.login ? ago(p.login) : 'not yet') + ' · updates every login and as things happen.</p>';
}
async function renderMembers() {
  const el = $('cmembers-body'), G = A().G();
  if (!G.on) { el.innerHTML = '<p class="warn" style="margin-top:12px">Turn on <b>Clan sync</b> at the top to see the clan.</p>'; return; }
  const ps = people(), rows = [];
  for (const n of ps) rows.push({ n, p: await acct(n) });
  const card = ({ n, p }) => {
    if (!p) return '<div class="card" style="margin-top:8px"><h3 style="margin:0">' + esc(n) + '</h3><p style="font-size:14px;color:var(--mut);margin:6px 0 0">Not connected yet. Needs Dink with the personal link in Primary Webhook URLs and Advanced → Custom Metadata Handler.</p></div>';
    const lv = p.levels || {}, total = p.totalLevel || Object.values(lv).reduce((a, b) => a + b, 0);
    const stat = (label, val, sub, pct) => '<div><span>' + label + '</span><b>' + val + '</b>' + (sub ? '<span>' + sub + '</span>' : '') + (pct != null ? bar(pct) : '') + '</div>';
    return '<div class="card" style="margin-top:10px"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap"><h3 style="margin:0">' + esc(n) + ' <small style="color:var(--mut);font-weight:400">' + esc(p.player || '') + '</small></h3><small style="color:var(--mut)">' + (p.login ? 'last login ' + ago(p.login) + (p.world ? ' · W' + p.world : '') : 'no login yet') + '</small></div>' +
      '<div class="sum" style="margin-top:8px">' + stat('Total level', total ? total.toLocaleString() : '—', p.totalXp ? fmt(p.totalXp) + ' XP' : '') + stat('Quest points', frac(p.questPoints), p.questCount ? p.questCount.completed + ' quests' : '', pctOf(p.questPoints)) +
      stat('Diaries', frac(p.diaries), p.diaryTasks ? p.diaryTasks.completed + ' tasks' : '', pctOf(p.diaries)) + stat('Combat tasks', p.caPoints ? p.caPoints.completed + ' pts' : '—', p.caTier ? esc(p.caTier) : '', pctOf(p.caPoints)) +
      stat('Collection log', frac(p.clog), p.clogRank ? esc(p.clogRank.rank) : '', pctOf(p.clog)) + stat('Slayer', p.slayer ? (p.slayer.points || 0).toLocaleString() + ' pts' : '—', p.slayer && p.slayer.streak != null ? 'streak ' + p.slayer.streak : '') +
      stat('Pets', p.pets ? p.pets.length : '—', p.pets && p.pets.length ? p.pets.slice(0, 3).map(x => esc(x.name)).join(', ') : '') + '</div></div>';
  };
  const has = rows.filter(r => r.p);
  const lead = (k, f) => { const s = has.filter(r => f(r.p) > 0).sort((a, b) => f(b.p) - f(a.p))[0]; return s ? '<span class="tag H">' + k + ': ' + esc(s.n) + '</span>' : ''; };
  el.innerHTML = '<p style="margin-top:12px">Everyone\'s progress, live from Dink. It updates each time someone logs in and as diaries, combat tasks, Slayer tasks, collection log slots and pets happen.</p>' +
    (has.length > 1 ? '<div class="chips">' + lead('Most quest points', p => (p.questPoints || {}).completed || 0) + lead('Most diaries', p => (p.diaries || {}).completed || 0) + lead('Most combat task points', p => (p.caPoints || {}).completed || 0) + lead('Biggest collection log', p => (p.clog || {}).completed || 0) + lead('Most pets', p => (p.pets || []).length) + '</div>' : '') +
    rows.map(card).join('');
}
// small live-summary strips reused on the progress pages
async function liveStrip(kind) {
  const p = await acct(me()); if (!p) return '';
  if (kind === 'diaries' && (p.diaries || p.diaryTasks)) return '<div class="sum" style="margin-top:12px"><div><span>Diaries complete (Dink)</span><b>' + frac(p.diaries) + '</b>' + bar(pctOf(p.diaries)) + '</div><div><span>Diary tasks (Dink)</span><b>' + frac(p.diaryTasks) + '</b>' + bar(pctOf(p.diaryTasks)) + '</div></div>' + await syncLine(p);
  if (kind === 'ca' && p.caPoints) return '<div class="sum" style="margin-top:12px"><div><span>Combat task points (Dink)</span><b>' + frac(p.caPoints) + '</b>' + (p.caTier ? '<span>' + esc(p.caTier) + ' tier</span>' : '') + bar(pctOf(p.caPoints)) + '</div></div>' + await syncLine(p);
  if (kind === 'clog' && p.clog) return '<div class="sum" style="margin-top:12px"><div><span>Collection log (Dink)</span><b>' + frac(p.clog) + '</b>' + (p.clogRank ? '<span>' + esc(p.clogRank.rank) + (p.clogRank.need ? ' · ' + p.clogRank.need + ' to ' + esc(p.clogRank.next || 'next rank') : '') + '</span>' : '') + bar(pctOf(p.clog)) + '</div></div>' + await syncLine(p);
  if (kind === 'slayer' && (p.slayer || p.lastTask)) return '<div class="sum" style="margin-top:12px"><div><span>Slayer points</span><b>' + ((p.slayer || {}).points || 0).toLocaleString() + '</b></div><div><span>Task streak</span><b>' + ((p.slayer || {}).streak != null ? p.slayer.streak : '—') + '</b></div>' + (p.lastTask ? '<div><span>Last task finished</span><b style="font-size:16px">' + esc(p.lastTask.task || '') + '</b><span>' + ago(p.lastTask.ts) + '</span></div>' : '') + '</div>' + await syncLine(p);
  return '';
}

// =====================================================================================
// REAL RESULTS FROM DINK: my kills (GP/hr, kill times, PBs, dry streaks), deaths & PK log, trade log, session recap
// =====================================================================================
const isoSecs = s => { const m = String(s || '').match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:([\d.]+)S)?$/); return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : null; };
const mmss = s => { if (s == null) return '—'; const t = Math.round(s); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
const normN = s => String(s || '').toLowerCase().replace(/^the /, '').replace(/[^a-z0-9]/g, '');
async function renderMyKills() {
  const el = $('mykills-body'), G = A().G();
  if (!G.on) { el.innerHTML = '<p class="warn" style="margin-top:12px">Turn on Clan sync and Dink\'s Kill Count and Loot notifiers.</p>'; return; }
  const ps = people(), who = S.get('mk_who', me() || ps[0]), ev = (await events()).filter(e => e.person === who), clog = await load('clog');
  const kc = ev.filter(e => e.type === 'KILL_COUNT').sort((a, b) => a.ts - b.ts), loot = ev.filter(e => e.type === 'LOOT');
  const lp = await acct(who), got = new Set(((lp && lp.clogItems) || []).map(s => s.toLowerCase()));
  const bosses = {};
  for (const e of kc) { const k = normN(e.data.boss); const b = bosses[k] = bosses[k] || { n: e.data.boss, kc: 0, logged: 0, times: [], pb: null, ts: [] };
    b.kc = Math.max(b.kc, e.data.count || 0); b.logged++; b.ts.push(e.ts); const t = isoSecs(e.data.time); if (t) b.times.push(t); const pb = isoSecs(e.data.personalBest) || (e.data.isPersonalBest ? t : null); if (pb && (!b.pb || pb < b.pb)) b.pb = pb; }
  for (const e of loot) { const k = normN(e.data.source); if (!bosses[k]) continue; const b = bosses[k]; b.loot = (b.loot || 0) + lootValue(e); b.drops = (b.drops || 0) + 1; }
  const rows = Object.values(bosses).map(b => {
    // kills per hour from back-to-back kills (gaps under 15 minutes count as one trip)
    let secs = 0, kills = 0; for (let i = 1; i < b.ts.length; i++) { const d = (b.ts[i] - b.ts[i - 1]) / 1000; if (d < 900) { secs += d; kills++; } }
    const kph = secs > 120 ? kills / secs * 3600 : null, perKill = b.drops ? b.loot / Math.max(b.drops, b.logged) : null;
    // dry streaks: collection log items from this boss you haven't logged, at your kill count
    const dry = (clog || []).filter(i => !got.has(i.n.toLowerCase())).map(i => { const k = i.s.findIndex(s => normN(s) === normN(b.n)); if (k < 0) return null; const m = String(i.r[k] || '').replace(/,/g, '').match(/([\d.]+)\s*\/\s*([\d.]+)/); if (!m) return null; const rate = +m[1] / +m[2]; return rate > 0 ? { n: i.n, rate, x: b.kc * rate } : null; }).filter(Boolean).sort((a, c) => c.x - a.x);
    return { ...b, kph, perKill, gph: kph && perKill != null ? kph * perKill : null, avg: b.times.length ? b.times.reduce((a, t) => a + t, 0) / b.times.length : null, dry };
  }).sort((a, b) => b.logged - a.logged);
  const picker = '<div class="chips" style="margin-top:10px">' + ps.map(p => '<button data-mkwho="' + esc(p) + '"' + (p === who ? '' : ' class="alt"') + '>' + esc(p) + '</button>').join('') + '</div>';
  if (!rows.length) { el.innerHTML = picker + '<p style="margin-top:12px">No boss kills logged for ' + esc(who) + ' yet. In Dink, tick <b>Enable Kill Count</b> and <b>Enable loot</b>; kills show up here as they happen.</p>'; wireMk(); return; }
  el.innerHTML = picker + '<p style="margin-top:12px">Your real results from Dink, not estimates. Kill times come from the game\'s own timer; GP/hour uses back-to-back kills (breaks over 15 minutes start a new trip).</p>' +
    tbl(['Boss', 'Kill count', 'Logged here', 'Avg kill', 'Best', 'Kills/hour', 'Loot per kill', 'GP/hour', ''], rows.map(r => '<tr><td><b>' + esc(r.n) + '</b></td><td>' + (r.kc || 0).toLocaleString() + '</td><td>' + r.logged + '</td><td>' + mmss(r.avg) + '</td><td>' + mmss(r.pb) + '</td><td>' + (r.kph ? r.kph.toFixed(1) : '—') + '</td><td>' + (r.perKill != null ? fmt(r.perKill) : '—') + '</td><td class="up">' + (r.gph != null ? fmt(r.gph) : '—') + '</td><td><button class="alt" data-slgear="' + esc(r.n) + '" style="min-height:30px;padding:2px 10px;font-size:13px">Gear</button></td></tr>')) +
    '<h2>Dry streaks<span class="qm" tabindex="0" role="button">?<span class="tipbox">For each collection log item you haven\'t logged, your kill count times its drop rate. 1× means you\'re right at the expected rate; 2× means twice as long as average. Luck has no memory, so every kill has the same chance.</span></span></h2>' +
    (rows.some(r => r.dry.length) ? rows.filter(r => r.dry.length).map(r => '<div class="card" style="margin-top:8px"><b>' + esc(r.n) + '</b> <small style="color:var(--mut)">' + (r.kc || 0).toLocaleString() + ' kc</small><div class="chips" style="margin-top:6px">' + r.dry.slice(0, 6).map(d => '<span class="tag ' + (d.x >= 2 ? 'L' : d.x >= 1 ? 'M' : 'H') + '">' + esc(d.n) + ': ' + d.x.toFixed(2) + '× (1/' + Math.round(1 / d.rate).toLocaleString() + ')</span>').join('') + '</div></div>').join('') : '<p>Shows once kill counts arrive for bosses with collection log items.</p>') +
    '<p class="ex" style="font-style:normal;font-size:13px">Drop rates: OSRS Wiki collection log data. Logged items: Dink collection log messages.</p>';
  wireMk();
}
function wireMk() { document.querySelectorAll('[data-mkwho]').forEach(b => b.onclick = () => { S.set('mk_who', b.dataset.mkwho); renderMyKills(); }); }
// ----- Deaths and PK log (added to the PK page) -----
async function deathsHtml(who) {
  const ev = (await events()).filter(e => e.person === who), deaths = ev.filter(e => e.type === 'DEATH').sort((a, b) => b.ts - a.ts), pks = ev.filter(e => e.type === 'PLAYER_KILL').sort((a, b) => b.ts - a.ts);
  const wk = Date.now() - 7 * DAY, mo = Date.now() - 30 * DAY, sum = (xs, f) => xs.reduce((a, e) => a + (f(e) || 0), 0);
  const killers = {}; for (const d of deaths) { const k = d.data.killerName || (d.data.isPvp ? 'a player' : 'unknown'); killers[k] = (killers[k] || 0) + 1; }
  const topK = Object.entries(killers).sort((a, b) => b[1] - a[1])[0];
  const gearVal = e => Object.values(e.data.victimEquipment || {}).reduce((a, x) => a + ((x && x.priceEach) || 0) * ((x && x.quantity) || 1), 0);
  const where = d => { const l = d.data.location || {}; return l.regionId ? 'region ' + l.regionId + (l.plane ? ', floor ' + l.plane : '') : ''; };
  return '<h2>Deaths</h2>' + (deaths.length ? '<div class="sum"><div><span>Lost this week</span><b class="dn">' + fmt(sum(deaths.filter(d => d.ts > wk), d => d.data.valueLost)) + '</b><span>' + deaths.filter(d => d.ts > wk).length + ' deaths</span></div><div><span>Lost this month</span><b class="dn">' + fmt(sum(deaths.filter(d => d.ts > mo), d => d.data.valueLost)) + '</b></div>' + (topK ? '<div><span>Killed most by</span><b style="font-size:16px">' + esc(topK[0]) + '</b><span>' + topK[1] + ' times</span></div>' : '') + '</div>' +
    tbl(['When', 'Killed by', 'PvP', 'Value lost', 'Kept', 'Where'], deaths.slice(0, 20).map(d => '<tr><td>' + ago(d.ts) + '</td><td>' + esc(d.data.killerName || '—') + '</td><td>' + (d.data.isPvp ? 'Yes' : '') + '</td><td class="dn">' + fmt(d.data.valueLost || 0) + '</td><td style="white-space:normal">' + esc((d.data.keptItems || []).map(x => x.name).slice(0, 4).join(', ')) + '</td><td>' + esc(where(d)) + '</td></tr>')) : '<p>No deaths logged. Dink sends these when the Death notifier is on.</p>') +
    '<h2>Player kills</h2>' + (pks.length ? tbl(['When', 'Victim', 'Combat', 'Their gear value', 'World', 'Your HP after'], pks.slice(0, 20).map(p => '<tr><td>' + ago(p.ts) + '</td><td>' + esc(p.data.victimName || '') + '</td><td>' + (p.data.victimCombatLevel || '') + '</td><td>' + fmt(gearVal(p)) + '</td><td>' + (p.data.world || '') + '</td><td>' + (p.data.myHitpoints != null ? p.data.myHitpoints : '') + '</td></tr>')) : '<p>No player kills logged yet. Dink sends these when the Player Kills notifier is on.</p>');
}
// ----- Trade log: closes trade board deals and marks loot-split payments -----
async function rsnToPerson() { const m = {}; for (const p of people()) { const a = await acct(p); if (a && a.player) m[a.player.toLowerCase()] = p; } const map = Object.assign({}, typeof RSN_MAP !== 'undefined' ? RSN_MAP : {}, window.RSN_LIVE || {}); for (const [p, r] of Object.entries(map)) m[String(r).toLowerCase()] = p; return m; }
async function tradeLogHtml() {
  const mine = me(), ev = (await events()).filter(e => e.type === 'TRADE'), mapR = await rsnToPerson(), mineT = ev.filter(e => e.person === mine).sort((a, b) => b.ts - a.ts);
  if (!ev.length) return '<h2>Your in-game trades</h2><p style="font-size:14px">Turn on Dink\'s <b>Player Trades → Enable Trades</b> and your trades show here. Clan trades then close their board posts and mark loot-split payments as paid by themselves.</p>';
  const lop = e => { const g = e.data.givenValue || 0, r = e.data.receivedValue || 0; return g > 1e6 && g > 3 * Math.max(r, 1); };
  return '<h2>Your in-game trades</h2>' + tbl(['When', 'With', 'You gave', 'You got', ''], mineT.slice(0, 20).map(e => { const who = mapR[String(e.data.counterparty || '').toLowerCase()];
    return '<tr><td>' + ago(e.ts) + '</td><td>' + esc(e.data.counterparty || '') + (who ? ' <span class="tag H">' + esc(who) + '</span>' : '') + '</td><td>' + fmt(e.data.givenValue || 0) + '<br><small style="color:var(--mut)">' + esc((e.data.givenItems || []).map(x => (x.quantity > 1 ? x.quantity.toLocaleString() + ' × ' : '') + x.name).slice(0, 3).join(', ')) + '</small></td><td>' + fmt(e.data.receivedValue || 0) + '<br><small style="color:var(--mut)">' + esc((e.data.receivedItems || []).map(x => (x.quantity > 1 ? x.quantity.toLocaleString() + ' × ' : '') + x.name).slice(0, 3).join(', ')) + '</small></td><td>' + (lop(e) ? '<span class="tag L">Lopsided: check this was meant</span>' : '') + '</td></tr>'; }));
}
async function autoMatchTrades() {   // runs quietly when the Clan screens open
  if (!A().G().on) return; const ev = (await events()).filter(e => e.type === 'TRADE'); if (!ev.length) return; const mapR = await rsnToPerson();
  const tr = (await stateGet('clan_trades')) || [], sp = (await stateGet('clan_splits')) || []; let ct = false, cs = false;
  for (const e of ev) { const other = mapR[String(e.data.counterparty || '').toLowerCase()]; if (!other) continue; const me1 = e.person;
    const gave = e.data.givenItems || [], recv = e.data.receivedItems || [], coins = arr => arr.filter(x => /^coins$/i.test(x.name)).reduce((a, x) => a + x.quantity, 0);
    for (const t of tr) { if (t.done || t.ts > e.ts) continue; const seller = t.side === 'sell' ? t.who : t.taker, buyer = t.side === 'sell' ? t.taker : t.who; if (!seller || !buyer) continue;
      const itemsTo = me1 === seller && other === buyer ? gave : me1 === buyer && other === seller ? recv : null; if (!itemsTo) continue;
      if (itemsTo.some(x => x.name.toLowerCase() === t.item.toLowerCase() && x.quantity >= t.qty)) { t.done = e.ts; t.auto = 1; ct = true; } }
    for (const s of sp) { if (s.closed || s.ts > e.ts || me1 !== s.holder) continue; s.paid = s.paid || {}; if (!s.paid[other] && s.who.includes(other) && coins(gave) >= s.share * 0.98) { s.paid[other] = e.ts; cs = true; } }
  }
  if (ct) await statePut('clan_trades', tr); if (cs) await statePut('clan_splits', sp);
}
// ----- Session recap on Home -----
async function sessionHtml() {
  const G = A().G(), mine = me(); if (!G.on || !mine) return '';
  const ev = (await events()).filter(e => e.person === mine), start = new Date(); start.setHours(0, 0, 0, 0); const t0 = start.getTime(), today = ev.filter(e => e.ts >= t0);
  if (!today.length) return '';
  // time played: LOGIN..LOGOUT pairs today (an open session counts up to its last activity)
  const marks = ev.filter(e => e.type === 'LOGIN' || e.type === 'LOGOUT').sort((a, b) => a.ts - b.ts); let played = 0, on = null;
  for (const m of marks) { if (m.type === 'LOGIN') on = Math.max(m.ts, t0); else if (on != null) { if (m.ts > t0) played += m.ts - on; on = null; } }
  if (on != null) played += Math.max(0, Math.max(...today.map(e => e.ts)) - on);
  const xs = ev.filter(e => e.type === 'XP').sort((a, b) => a.ts - b.ts), before = xs.filter(e => e.ts < t0).pop() || xs.find(e => e.ts >= t0), last = xs[xs.length - 1];
  const xp = before && last && last !== before ? (last.data.total || 0) - (before.data.total || 0) : null;
  const lootV = today.filter(e => e.type === 'LOOT').reduce((a, e) => a + lootValue(e), 0), lv = today.filter(e => e.type === 'LEVEL').flatMap(e => Object.entries(e.data.skills || {}));
  const kills = today.filter(e => e.type === 'KILL_COUNT').length, deaths = today.filter(e => e.type === 'DEATH'), lost = deaths.reduce((a, d) => a + (d.data.valueLost || 0), 0);
  const parts = [played > 60e3 ? '<div><span>Played today</span><b>' + hrsTxt(played / HOUR) + '</b></div>' : '', xp ? '<div><span>XP gained</span><b class="up">+' + fmt(xp) + '</b><span>since today\'s first login</span></div>' : '',
    lootV ? '<div><span>Loot</span><b class="up">' + fmt(lootV) + '</b></div>' : '', lv.length ? '<div><span>Levels</span><b>' + lv.length + '</b><span>' + esc(lv.slice(0, 3).map(([s, l]) => l + ' ' + s).join(', ')) + '</span></div>' : '',
    kills ? '<div><span>Boss kills</span><b>' + kills + '</b></div>' : '', deaths.length ? '<div><span>Deaths</span><b class="dn">' + deaths.length + '</b><span>' + fmt(lost) + ' lost</span></div>' : ''].filter(Boolean);
  return parts.length ? '<h2>Today\'s session</h2><div class="sum">' + parts.join('') + '</div>' : '';
}

// =====================================================================================
// QUICK SEARCH (top of every page): site pages, GE items, monsters, quests, tips and the OSRS Wiki.
// Natural questions ("girl who sells accumulators") are cleaned to their key words before asking the Wiki.
// =====================================================================================
const QS_KEYS = { char: 'character wearing worn equipment dress up try on outfit build stats look fashionscape', plan: 'flip flipping buy sell margin overnight profit', morn: 'trades offers holdings watchlist timers', mkt: 'price lookup item market report ge grand exchange', hist: 'results ledger profit leaderboard',
  edge: 'record win rate', brett: 'picks brett', gear: 'gear setup equipment best in slot bis budget armour weapon train', bosses: 'boss bossing kill gp hour', mykills: 'kills personal best pb kc kill count dry',
  slayer: 'slayer task master', pk: 'pk pvp wilderness player killing deaths', clues: 'clue scroll casket', clog: 'collection log', overview: 'skills levels 99', xp: 'xp experience tracker gains',
  skills: 'training cheapest fastest', goals: 'quest goal plan', quests: 'quest list', diaries: 'achievement diary diaries', ca: 'combat achievements tasks', runs: 'money making makers gp',
  alch: 'high alch alchemy nature rune', timers: 'timer farming herb run birdhouse alerts', tips: 'did you know tips', home: 'home today session', cnews: 'news events plans rsvp', cmembers: 'members friends progress',
  cgoals: 'clan goals', ctrade: 'trade board buy sell clanmates', csplit: 'loot split share', comp: 'competition leaderboard', loot: 'loot drops pets', feedback: 'feedback bug problem idea' };
const QS_STOP = /\b(who|whom|what|whats|where|wheres|when|why|how|which|is|are|was|the|a|an|to|do|does|did|i|can|could|you|me|my|find|get|gets|getting|buy|buys|sell|sells|selling|sold|seller|shop|store|npc|girl|guy|man|woman|lady|person|dude|of|for|in|on|at|from|with|about|there|place|located|location)\b/gi;
let QS = { mons: null, wikiSeq: 0, sel: -1 };
const qsNorm = s => s.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
const qsHit = (text, words) => { const t = qsNorm(text); return words.every(w => t.includes(w)); };
async function qsLocal(q) {
  const words = qsNorm(q).split(' ').filter(Boolean); if (!words.length) return [];
  const key = qsNorm(q.replace(QS_STOP, ' ')).split(' ').filter(w => w.length > 1), kw = key.length ? key : words;
  const sing = kw.map(w => w.length > 4 && /[^s]s$/.test(w) ? w.slice(0, -1) : w);
  const match = n => qsHit(n, kw) || qsHit(n, sing), rank = n => (qsNorm(n).startsWith(kw.join(' ')) ? 0 : 1) + qsNorm(n).length / 100;
  const out = [];
  // pages
  for (const g of GROUPS) for (const [id, l] of g[4]) { const N = NEW[id] || []; if (match(l + ' ' + g[1] + ' ' + (N[1] || '') + ' ' + (QS_KEYS[id] || ''))) out.push({ k: 'Page', t: l, s: N[2] || g[1], a: 'data-qsgo="' + id + '"', icon: N[3] || g[3] }); }
  // GE items
  const map = (window.APP && APP.map()) || [];
  out.push(...map.filter(m => match(m.name)).sort((a, b) => rank(a.name) - rank(b.name)).slice(0, 6).map(m => { const p = APP.LAT()[m.id]; return { k: 'Item', t: m.name, s: p && p.high ? 'GE ' + fmt(p.high) + ' · tap for price, history and flip check' : 'Price lookup', a: 'data-qsitem="' + m.id + '"', img: m.icon }; }));
  // monsters and bosses
  if (!QS.mons) QS.mons = load('monsters').then(m => [...new Set((m || []).filter(x => x.hp > 0).map(x => x.n))]);
  const mons = await QS.mons, bosses = new Set((window.GP && GP.bosses()) || []);
  out.push(...mons.filter(match).sort((a, b) => (bosses.has(b) - bosses.has(a)) || rank(a) - rank(b)).slice(0, 4).map(n => ({ k: bosses.has(n) ? 'Boss' : 'Monster', t: n, s: 'Best gear for your budget, kill time and GP/hour', a: 'data-qsmon="' + esc(n) + '"', icon: 'Rune scimitar' })));
  // quests
  const qs = await load('quests');
  out.push(...Object.keys(qs || {}).filter(match).sort((a, b) => rank(a) - rank(b)).slice(0, 4).map(n => ({ k: 'Quest', t: n, s: 'Plan it: every quest and level still in the way', a: 'data-setgoal="' + esc(n) + '"', icon: 'Holy symbol' })));
  // tips
  if (!DYK.all) { try { await dykBuild(); } catch { } }
  out.push(...(DYK.all || []).filter(t => match(t.t + ' ' + (t.c || ''))).slice(0, 3).map(t => ({ k: 'Tip', t: t.t, s: t.c, a: 'data-qstip="' + esc(t.id) + '"', icon: 'Book of knowledge' })));
  return out;
}
async function qsWiki(q) {
  const clean = qsNorm(q.replace(QS_STOP, ' ')), sing = clean.split(' ').map(w => w.length > 4 && /[^s]s$/.test(w) ? w.slice(0, -1) : w).join(' ');
  const ask = s => s ? fetch('https://oldschool.runescape.wiki/api.php?action=query&format=json&origin=*&list=search&srlimit=6&srprop=snippet&srsearch=' + encodeURIComponent(s)).then(r => r.json()).then(j => j.query.search).catch(() => []) : Promise.resolve([]);
  const lists = await Promise.all([ask(sing), ask(clean !== sing ? clean : ''), ask(qsNorm(q) !== clean ? q : '')]), seen = new Set(), out = [];
  for (const l of lists) for (const x of l) if (!seen.has(x.title) && !/League\/|\/Strategies$|Ultimate Ironman Guide/.test(x.title)) { seen.add(x.title); out.push(x); }
  return out.slice(0, 6);
}
function qsRow(r, i) {
  const ic = r.img ? IMG(r.img) : r.icon ? IMG((APP.map().find(m => m.name === r.icon) || {}).icon || '') : '';
  return '<a href="#" class="qs-r" data-qsi="' + i + '" ' + r.a + '>' + (ic ? '<img src="' + ic + '" alt="">' : '<span class="qs-ph"></span>') + '<span class="qs-tx"><b>' + esc(r.t) + '</b><small>' + esc(r.s || '') + '</small></span><span class="qs-k">' + r.k + '</span></a>';
}
async function qsWikiCard(title, el) {
  el.innerHTML = '<p class="qs-load">Loading from the OSRS Wiki…</p>';
  const s = await wikiSummary(title.replace(/ /g, '_'));
  el.innerHTML = s ? '<div class="qs-wk">' + (s.img ? '<img src="' + esc(s.img) + '" alt="">' : '') + '<div><b>' + esc(s.title) + '</b>' + s.text.split(/\n+/).filter(Boolean).slice(0, 3).map(p => '<p>' + esc(p) + '</p>').join('') +
    '<p><a href="' + esc(s.url) + '" target="_blank" rel="noopener">Read the full page on the OSRS Wiki</a> <small>· OSRS Wiki, CC BY-NC-SA 3.0</small></p></div></div>' : '<p>No summary found. <a href="https://oldschool.runescape.wiki/w/' + encodeURIComponent(title.replace(/ /g, '_')) + '" target="_blank" rel="noopener">Open it on the Wiki</a></p>';
}
let QS_T = null;
async function qsRun() {
  const inp = $('qs-in'), box = $('qs-box'), q = inp.value.trim(); QS.sel = -1;
  if (q.length < 2) { box.hidden = true; return; }
  box.hidden = false; const seq = ++QS.wikiSeq;
  const loc = await qsLocal(q); if (seq !== QS.wikiSeq) return;
  QS.rows = loc;
  box.innerHTML = '<div id="qs-wiki"><div class="qs-h">From the OSRS Wiki</div><div id="qs-ans"><p class="qs-load">Searching the Wiki…</p></div><div id="qs-wl"></div></div>' +
    (loc.length ? '<div class="qs-h">On this site</div>' + loc.map(qsRow).join('') : '<p class="qs-load">Nothing on this site matches. The Wiki results are above.</p>');
  const wk = await qsWiki(q); if (seq !== QS.wikiSeq) return;
  if (!wk.length) { $('qs-ans').innerHTML = '<p class="qs-load">The Wiki has no match. Try fewer words, e.g. an item or NPC name.</p>'; return; }
  qsWikiCard(wk[0].title, $('qs-ans'));
  $('qs-wl').innerHTML = wk.slice(1).length ? '<div class="qs-more">Also on the Wiki: ' + wk.slice(1).map(x => '<a href="#" data-qswk="' + esc(x.title) + '">' + esc(x.title) + '</a>').join(' · ') + '</div>' : '';
}
function qsClose() { const b = $('qs-box'); if (b) b.hidden = true; }
function qsInit() {
  const w = document.querySelector('header .w'); if (!w || $('qs-in')) return;
  const st = document.createElement('style');
  st.textContent = '#qs{position:relative;margin:14px 0 4px;max-width:760px}#qs-in{width:100%;font-size:16px;padding:12px 14px 12px 40px;border-radius:12px}#qs-ic{position:absolute;left:13px;top:13px;width:18px;height:18px;pointer-events:none}}' +
    '#qs-box{position:absolute;left:0;right:0;top:calc(100% + 6px);z-index:60;background:#141a23;border:1px solid #5a4a26;border-radius:14px;box-shadow:0 18px 40px #000a;max-height:72vh;overflow:auto;padding:8px}' +
    '.qs-h{font:600 12px Outfit,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:var(--gold);margin:8px 8px 4px}.qs-r{display:flex;gap:10px;align-items:center;padding:8px;border-radius:10px;color:#ece5d3;text-decoration:none}' +
    '.qs-r:hover,.qs-r.on{background:#232c3a}.qs-r img,.qs-ph{width:28px;height:28px;object-fit:contain;flex:none}.qs-tx{flex:1;min-width:0}.qs-tx b{display:block;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.qs-tx small{color:#a59d8a;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.qs-k{font-size:11px;color:#cdb37a;border:1px solid #5a4a26;border-radius:999px;padding:1px 8px;flex:none}.qs-load{color:#a59d8a;margin:6px 8px}.qs-wk{display:flex;gap:12px;padding:6px 8px;align-items:flex-start}.qs-wk img{width:72px;height:72px;object-fit:contain;flex:none;background:radial-gradient(circle at 50% 40%,#5a4b36,#2c2419 75%);border:1px solid #6b5a3f;border-radius:10px;padding:4px}' +
    '.qs-wk b{color:#f3e9cf;font-size:16px}.qs-wk p{margin:6px 0 0;font-size:14px;line-height:1.5;color:#d9d0bb}.qs-wk small{color:#a59d8a}.qs-more{padding:4px 8px 8px;font-size:13px;color:#a59d8a}.qs-more a{color:#e9c46a}#qs-wiki{border-bottom:1px solid #2a3240;padding-bottom:6px;margin-bottom:4px}';
  document.head.append(st);
  const d = document.createElement('div'); d.id = 'qs';
  d.innerHTML = '<svg id="qs-ic" viewBox="0 0 18 18" fill="none" stroke="#e2b552" stroke-width="2" aria-hidden="true"><circle cx="8" cy="8" r="6"/><path d="M12.5 12.5L17 17"/></svg><input id="qs-in" type="search" autocomplete="off" placeholder="Search everything: items, monsters, quests, pages, or ask, e.g. who sells Ava\'s accumulator" aria-label="Search the site and the OSRS Wiki"><div id="qs-box" hidden></div>';
  const tl = w.querySelector('.tag-line'); (tl || w.querySelector('.brand')).after(d);
  const inp = $('qs-in');
  inp.addEventListener('input', () => { clearTimeout(QS_T); QS_T = setTimeout(qsRun, 250); });
  inp.addEventListener('focus', () => { if (inp.value.trim().length > 1 && $('qs-box').innerHTML) $('qs-box').hidden = false; });
  inp.addEventListener('keydown', e => {
    const rs = [...document.querySelectorAll('#qs-box .qs-r')];
    if (e.key === 'Escape') { qsClose(); inp.blur(); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!rs.length) return; QS.sel = (QS.sel + (e.key === 'ArrowDown' ? 1 : -1) + rs.length) % rs.length; rs.forEach((r, i) => r.classList.toggle('on', i === QS.sel)); rs[QS.sel].scrollIntoView({ block: 'nearest' }); }
    if (e.key === 'Enter') { e.preventDefault(); clearTimeout(QS_T); if (QS.sel >= 0 && rs[QS.sel]) rs[QS.sel].click(); else qsRun(); }
  });
  document.addEventListener('keydown', e => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); inp.focus(); } });
  document.addEventListener('click', e => {
    if (!e.target.closest('#qs')) { qsClose(); return; }
    const a = e.target.closest('[data-qsgo],[data-qsmon],[data-qstip],[data-qswk],[data-qsitem],[data-setgoal]'); if (!a) return;
    if (a.dataset.qswk) { e.preventDefault(); qsWikiCard(a.dataset.qswk, $('qs-ans')); return; }
    e.preventDefault(); qsClose();
    if (a.dataset.qsgo) go(a.dataset.qsgo);
    if (a.dataset.qsitem) { const x = document.createElement('a'); x.dataset.lkgo = a.dataset.qsitem; x.hidden = true; document.body.append(x); x.click(); x.remove(); return; }   // opens the Market item lookup
    if (a.dataset.qsmon) { go('gear'); setTimeout(() => window.GP && GP.setTarget(a.dataset.qsmon), 50); }
    if (a.dataset.qstip) { go('tips'); setTimeout(() => { const t = (DYK.all || []).find(x => x.id === a.dataset.qstip); if (t && $('tip-detail')) { tipDetail(t); $('tip-detail').scrollIntoView({ behavior: 'smooth', block: 'start' }); } }, 400); }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}

// =====================================================================================
// LAYOUT v2: compact full-width top bar, profile menu (top right), one sticky nav row,
// and in-page section tabs so long pages switch panels instead of scrolling.
// =====================================================================================
const PREF = () => S.get('prefs', { start: 'home', dyk: 1, tabs: 1 });
function layoutInit() {
  if ($('pf')) return;
  const hdr = document.querySelector('header'), w = hdr && hdr.querySelector('.w'); if (!w) return;
  const st = document.createElement('style'); st.id = 'layout-v2';
  st.textContent = `
.w{max-width:min(1880px,100%)!important;padding:0 clamp(12px,2vw,32px)!important}
header{position:sticky;top:0;z-index:70;padding:0!important}
header .w{display:flex;align-items:center;gap:16px;min-height:60px;flex-wrap:nowrap}
header .brand{gap:10px!important;flex:none}header .crest{width:34px!important;height:34px!important}
header h1{font-size:21px!important;white-space:nowrap;line-height:1.1}header h1 .by{display:inline!important;font-size:13px!important;margin:0 0 0 8px!important}
header .tag-line,header>.w>#st{display:none}
#qs{flex:1;margin:0!important;max-width:720px}#qs-in{padding:9px 14px 9px 38px!important;font-size:15px!important}#qs-ic{top:11px!important}
#qs-box{max-height:min(78vh,760px)!important}
#hdr-right{display:flex;align-items:center;gap:10px;margin-left:auto;flex:none}
#hdr-st{font-size:12px;color:#9fa7b2;white-space:nowrap;max-width:230px;overflow:hidden;text-overflow:ellipsis}
#pfBtn{display:flex;align-items:center;gap:8px;background:#ffffff08!important;border:1px solid #4a3f28!important;color:#efe6d0!important;border-radius:999px!important;padding:4px 12px 4px 4px!important;min-height:40px}
#pfBtn .av{width:32px;height:32px;border-radius:50%;background:linear-gradient(180deg,#f2d77e,#c99a2e);color:#1a1405;display:grid;place-items:center;font:700 15px Cinzel,serif}
#pf{position:absolute;right:clamp(12px,2vw,32px);top:62px;width:min(420px,94vw);max-height:calc(100vh - 80px);overflow:auto;background:#141a23;border:1px solid #5a4a26;border-radius:16px;box-shadow:0 18px 40px #000b;padding:14px;z-index:80}
#pf h4{margin:14px 0 6px;font:700 13px Cinzel,serif;color:var(--gold2);letter-spacing:.04em}#pf h4:first-child{margin-top:0}
#pf .pf-row{display:flex;gap:8px;flex-wrap:wrap}#pf .pf-row button{flex:1;min-width:150px;margin:0!important}
#pf label{display:flex!important;flex-direction:row!important;justify-content:space-between;align-items:center;gap:10px;margin:6px 0;font-size:14px;color:#d9d0bb;text-align:left}#pf label input[type=checkbox]{width:18px;height:18px;min-height:0;margin:0;flex:none}#pf label select{width:auto;flex:none}
#pf select{max-width:200px}#pf #grpBox{max-width:none!important;margin-top:8px!important}
#pf .pf-id{display:flex;gap:10px;align-items:center}#pf .pf-id .av{width:44px;height:44px;font-size:20px;border-radius:50%;background:linear-gradient(180deg,#f2d77e,#c99a2e);color:#1a1405;display:grid;place-items:center;font-family:Cinzel,serif;font-weight:700}
#pf .pf-id b{display:block;color:#f3e9cf;font-size:16px}#pf .pf-id small{color:#a59d8a}
#navrow{position:sticky;top:var(--hdrH,60px);z-index:60;display:flex;align-items:center;gap:10px;background:color-mix(in srgb,var(--bg) 92%,transparent);backdrop-filter:blur(8px);border-bottom:1px solid var(--line);margin:0 calc(-1 * clamp(12px,2vw,32px));padding:6px clamp(12px,2vw,32px)}
#navrow #mnav{position:static!important;border:0!important;margin:0!important;padding:0!important;background:none!important;backdrop-filter:none!important;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;flex:none}
#navrow #mnav button{padding:6px 10px!important;min-height:38px}
#navrow .nv-sep{width:1px;align-self:stretch;background:var(--line);flex:none;margin:4px 2px}
#navrow #subnav{margin:0!important;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;flex:1}#navrow #subnav button{min-height:32px!important;padding:2px 12px!important;flex:none;font-size:14px}
.sec-hero{margin:12px 0 6px!important;padding:8px 12px!important;gap:10px!important}.sec-hero img{width:30px!important;height:30px!important}.sec-hero b{display:inline!important;font-size:17px!important;margin-right:10px}.sec-hero span{font-size:13px!important}
#dyk .dyk-in{min-height:38px!important;padding:5px clamp(12px,2vw,32px)!important}#dyk .dyk-t{-webkit-line-clamp:1!important;font-size:14px!important}#dyk .dyk-nav button{min-height:26px!important}
body.no-dyk #dyk{display:none}
.ptabs{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0 10px;position:sticky;top:calc(var(--hdrH,60px) + var(--navH,50px));z-index:40;background:color-mix(in srgb,var(--bg) 92%,transparent);backdrop-filter:blur(6px);padding:6px 0}
.ptabs button{min-height:32px!important;padding:2px 14px!important;border-radius:999px!important;background:var(--card2)!important;color:var(--mut)!important;border:1px solid var(--line)!important;font-weight:600;font-size:14px}
.ptabs button[aria-pressed=true]{color:#1a1405!important;background:linear-gradient(180deg,#f2d77e,#c99a2e)!important;border-color:transparent!important}
.ptab-hide,.pg-hide{display:none!important}
.pgr{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:8px 0 14px;font-size:14px;color:var(--mut)}.pgr button{min-height:30px!important;padding:2px 12px!important;font-size:13px;background:var(--card2)!important;color:var(--ink)!important;border:1px solid var(--line)!important}.pgr button:disabled{opacity:.4}.pgr label{display:flex!important;flex-direction:row!important;align-items:center;gap:6px;margin-left:auto}.pgr select{width:auto;min-height:30px}
@media(max-width:1100px){header h1 .by{display:none!important}#hdr-st{display:none}}
@media(max-width:700px){#navrow #mnav{position:fixed!important;left:0;right:0;bottom:0;top:auto;display:grid!important;grid-template-columns:repeat(7,minmax(0,1fr));gap:0;background:var(--card)!important;border-top:1px solid var(--line)!important;padding:4px 2px calc(4px + env(safe-area-inset-bottom))!important;z-index:60;overflow:visible}#navrow #mnav button{min-width:0;padding:4px 0!important;min-height:52px}
 header .w{gap:8px;min-height:54px}header h1{display:none}#pfBtn .nm{display:none}#pfBtn{padding:4px!important}#pf{top:58px}
 #navrow{position:static;padding:0;border:0;margin:0;background:none;backdrop-filter:none!important}#navrow .nv-sep{display:none}#navrow #subnav{position:sticky;top:var(--hdrH,54px);padding:6px 0}
 .ptabs{top:var(--hdrH,54px);flex-wrap:nowrap;overflow-x:auto}.ptabs button{flex:none}}
`;
  document.head.append(st);
  // top bar: brand | search | status + profile
  const right = document.createElement('div'); right.id = 'hdr-right';
  right.innerHTML = '<span id="hdr-st"></span><button id="pfBtn" type="button" aria-haspopup="true" aria-expanded="false"><span class="av">?</span><span class="nm">Profile</span></button>';
  w.append(right);
  const pf = document.createElement('div'); pf.id = 'pf'; pf.hidden = true; pf.setAttribute('role', 'dialog'); pf.setAttribute('aria-label', 'Profile and settings');
  pf.innerHTML = '<div class="pf-id"><span class="av">?</span><div><b id="pf-name">Not signed in</b><small id="pf-sub">Connect Clan sync to link your character</small></div></div>' +
    '<h4>Clan sync</h4><div class="pf-row" id="pf-grp"></div>' +
    '<h4>Alerts</h4><div class="pf-row" id="pf-alert"></div>' +
    '<h4>Preferences</h4><label>Start page<select id="pf-start"></select></label><label>Show "Did you know" banner<input type="checkbox" id="pf-dyk"></label><label>Split long pages into tabs<input type="checkbox" id="pf-tabs"></label>' +
    '<div class="pf-row" style="margin-top:6px"><button class="alt" type="button" data-qsgo="plan" id="pf-flip">Flip settings</button><button class="alt" type="button" id="pf-char">My character</button></div>' +
    '<h4>Help</h4><div class="pf-row" id="pf-help"></div>' +
    '<p style="margin:12px 0 0;font-size:12px;color:#8f8775">Fan-made. Not affiliated with Jagex.</p>';
  hdr.append(pf);
  const mv = (id, where) => { const el = $(id); if (el) { el.style.marginTop = '0'; where.append(el); } };
  mv('grpBtn', $('pf-grp')); mv('alertBtn', $('pf-alert')); mv('helpBtn', $('pf-help')); mv('tour', $('pf-help'));
  const gb = $('grpBox'); if (gb) $('pf-grp').after(gb);
  // status line mirrors #st
  const src = $('st'), mirror = () => { const t = (src.textContent || '').replace(/ · refreshes.*$/, ''); $('hdr-st').textContent = t; $('hdr-st').title = src.textContent; };
  if (src) { mirror(); new MutationObserver(mirror).observe(src, { childList: true, characterData: true, subtree: true }); }
  // preferences
  const P = PREF(), views = GROUPS.flatMap(g => g[4].map(([id, l]) => [id, g[1] + ' › ' + l]));
  $('pf-start').innerHTML = views.map(([id, l]) => '<option value="' + id + '"' + (id === P.start ? ' selected' : '') + '>' + esc(l) + '</option>').join('');
  $('pf-dyk').checked = !!P.dyk; $('pf-tabs').checked = !!P.tabs; document.body.classList.toggle('no-dyk', !P.dyk);
  const saveP = () => { const p = { start: $('pf-start').value, dyk: $('pf-dyk').checked ? 1 : 0, tabs: $('pf-tabs').checked ? 1 : 0 }; S.set('prefs', p); document.body.classList.toggle('no-dyk', !p.dyk); sectionize(true); };
  ['pf-start', 'pf-dyk', 'pf-tabs'].forEach(id => $(id).addEventListener('change', saveP));
  $('pf-char').onclick = () => { pfClose(); go('char'); };
  $('pf-flip').onclick = () => { pfClose(); go('plan'); };
  const pfOpen = () => { pfIdentity(); pf.hidden = false; $('pfBtn').setAttribute('aria-expanded', 'true'); };
  const pfClose = () => { pf.hidden = true; $('pfBtn').setAttribute('aria-expanded', 'false'); };
  window.pfClose = pfClose;
  $('pfBtn').onclick = e => { e.stopPropagation(); pf.hidden ? pfOpen() : pfClose(); };
  document.addEventListener('click', e => { if (!pf.hidden && !e.target.closest('#pf,#pfBtn')) pfClose(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') pfClose(); });
  ['helpBtn', 'tour'].forEach(id => { const b = $(id); if (b) b.addEventListener('click', pfClose); });
  // the Flip plan gets a heading so it can sit in its own tab next to All flips
  const sbx = $('setbox'); if (sbx && !$('plan-h')) { const h = document.createElement('h2'); h.id = 'plan-h'; h.textContent = 'Your plan'; sbx.before(h); }
  // one sticky nav row: main groups | sub pages
  const nav = $('mnav'), sub = $('subnav');
  if (nav && sub) { const row = document.createElement('div'); row.id = 'navrow'; nav.before(row); row.append(nav); const sep = document.createElement('span'); sep.className = 'nv-sep'; row.append(sep, sub); }
  const setH = () => { document.documentElement.style.setProperty('--hdrH', hdr.offsetHeight + 'px'); const r = $('navrow'); if (r) document.documentElement.style.setProperty('--navH', (getComputedStyle(r).position === 'sticky' ? r.offsetHeight : 0) + 'px'); };
  setH(); addEventListener('resize', setH); setTimeout(setH, 800);
  pfIdentity(); setInterval(pfIdentity, 30e3);
  // re-split pages whenever their content changes
  const mo = new MutationObserver(() => { clearTimeout(SECT_T); SECT_T = setTimeout(sectionize, 120); });
  mo.observe(document.querySelector('main'), { childList: true, subtree: true });
}
function pfIdentity() {
  const G = A().G(), nm = G.me || '', rsn = (A().defaultRsn && A().defaultRsn()) || '';
  document.querySelectorAll('#pfBtn .av,#pf .pf-id .av').forEach(e => e.textContent = (nm || '?')[0].toUpperCase());
  const n = document.querySelector('#pfBtn .nm'); if (n) n.textContent = nm || 'Profile';
  if ($('pf-name')) { $('pf-name').textContent = nm || 'Not signed in'; $('pf-sub').textContent = nm ? (rsn ? 'Character: ' + rsn : 'Character not linked yet') + (G.on ? ' · Clan sync on' : '') : 'Connect Clan sync to link your character'; }
}

// Long tables and long card lists show one page at a time, with a pager, instead of a long scroll.
function paginate(sec) {
  if (!sec || !PREF().tabs) return;
  const lists = [];
  sec.querySelectorAll('table').forEach(t => { const tb = t.tBodies[0]; if (tb && tb.rows.length > 20 && t.offsetParent) lists.push({ box: tb, items: [...tb.rows], anchor: t.closest('.scroll') || t, per: 15 }); });
  sec.querySelectorAll('div').forEach(d => {
    if (!d.offsetParent || d.children.length < 17 || d.closest('table,#ch-res,.ch-grid,.ptabs,#qs,#pf,#navrow,.pgr')) return;
    const by = {}; for (const c of d.children) { const k = c.tagName + '.' + c.className.replace(/\bpg-hide\b/, '').trim(); by[k] = (by[k] || 0) + 1; }
    const [k, n] = Object.entries(by).sort((a, b) => b[1] - a[1])[0]; if (n < 17) return;
    lists.push({ box: d, items: [...d.children].filter(c => c.tagName + '.' + c.className.replace(/\bpg-hide\b/, '').trim() === k), anchor: d, per: 12 });
  });
  lists.forEach((L, i) => {
    const key = 'pg_' + CUR + '_' + i, sig = L.items.length + '|' + (L.items[0] && L.items[0].textContent.slice(0, 40)), next = L.anchor.nextElementSibling;
    if (next && next.classList.contains('pgr') && next.dataset.sig === sig) return;
    if (next && next.classList.contains('pgr')) next.remove();
    const st = S.get(key, { p: 0, n: L.per }), bar = document.createElement('div'); bar.className = 'pgr'; bar.dataset.sig = sig;
    const draw = () => { const n = st.n || L.items.length, pages = Math.max(1, Math.ceil(L.items.length / n)); st.p = Math.min(st.p, pages - 1);
      L.items.forEach((it, j) => it.classList.toggle('pg-hide', !(j >= st.p * n && j < (st.p + 1) * n)));
      bar.innerHTML = '<button type="button" data-pg="-1"' + (st.p ? '' : ' disabled') + '>‹ Prev</button><span>' + (st.p * n + 1) + '–' + Math.min(L.items.length, (st.p + 1) * n) + ' of ' + L.items.length + '</span><button type="button" data-pg="1"' + (st.p < pages - 1 ? '' : ' disabled') + '>Next ›</button><label>Show<select>' + [L.per, L.per * 2, L.per * 4, 0].map(v => '<option value="' + v + '"' + (v === st.n ? ' selected' : '') + '>' + (v || 'All') + '</option>').join('') + '</select></label>';
      S.set(key, st); };
    bar.addEventListener('click', e => { const b = e.target.closest('[data-pg]'); if (!b) return; st.p += +b.dataset.pg; draw(); const y = L.anchor.getBoundingClientRect().top + scrollY - 140; if (scrollY > y) scrollTo({ top: y, behavior: 'smooth' }); });
    bar.addEventListener('change', e => { st.n = +e.target.value; st.p = 0; draw(); });
    L.anchor.after(bar); draw();
  });
}
// In-page tabs: a view with 2+ big headed sections shows one section at a time.
let SECT_T = null;
function sectionize(force) {
  const on = !!PREF().tabs, v = CUR, sec = $('v-' + v); if (!sec || sec.hidden) return;
  setTimeout(() => paginate(sec), 0);
  if (!on) { sec.querySelectorAll('.ptab-hide,.pg-hide').forEach(e => e.classList.remove('ptab-hide', 'pg-hide')); sec.querySelectorAll('.ptabs,.pgr').forEach(e => e.remove()); return; }
  // find the container whose children hold the most headed blocks (an h2, or a box with an h2 inside)
  const okH = h => !h.closest('.card,table,.ptabs,#ch-wrap');
  const isHead = c => !c.hidden && !c.classList.contains('ptabs') && !c.classList.contains('pgr') && c.tagName !== 'STYLE' && (c.tagName === 'H2' ? okH(c) : [...c.querySelectorAll('h2')].some(okH));
  let parent = null, heads = [];
  for (const E of [sec, ...sec.querySelectorAll('div,section')]) { if (E.closest('.card,#ch-wrap,#qs,.ptabs')) continue; const hh = [...E.children].filter(isHead); if (hh.length > heads.length) { parent = E; heads = hh; } }
  if (heads.length < 2) { sec.querySelectorAll('.ptabs').forEach(e => e.remove()); sec.querySelectorAll('.ptab-hide').forEach(e => e.classList.remove('ptab-hide')); return; }
  const titles = heads.map(h0 => { const h = h0.tagName === 'H2' ? h0 : [...h0.querySelectorAll('h2')].find(okH); const c = h.cloneNode(true); c.querySelectorAll('.qm,.tipbox,small,button').forEach(x => x.remove()); return c.textContent.trim().replace(/\s+/g, ' ').slice(0, 40); });
  sec.querySelectorAll('.ptabs').forEach(b => { if (b.parentElement !== parent) { b.remove(); sec.querySelectorAll('.ptab-hide').forEach(e => e.classList.remove('ptab-hide')); } });
  const key = 'ptab_' + v, existing = parent.querySelector(':scope > .ptabs');
  if (existing && !force && existing.dataset.sig === titles.join('|')) return;   // already split for this content
  if (existing) existing.remove();
  // groups: [before first h2] stays visible; each h2 owns the siblings up to the next h2
  const kids = [...parent.children], groups = []; let cur = null;
  for (const k of kids) { if (heads.includes(k)) { cur = { h: k, els: [k] }; groups.push(cur); } else if (cur) cur.els.push(k); }
  const bar = document.createElement('div'); bar.className = 'ptabs'; bar.dataset.sig = titles.join('|'); bar.setAttribute('role', 'tablist');
  const DEF = { mkt: 'Look up any item' }; let pick = S.get(key, titles.includes(DEF[v]) ? DEF[v] : titles[0]); if (!titles.includes(pick) && pick !== '*') pick = titles.includes(DEF[v]) ? DEF[v] : titles[0];
  bar.innerHTML = titles.map(t => '<button type="button" data-ptab="' + esc(t) + '" aria-pressed="' + (t === pick) + '">' + esc(t) + '</button>').join('') + '<button type="button" data-ptab="*" aria-pressed="' + (pick === '*') + '" title="Show every section on one long page">Show all</button>';
  parent.insertBefore(bar, groups[0].h);
  const apply = p => { groups.forEach((g, i) => g.els.forEach(e => e.classList.toggle('ptab-hide', p !== '*' && titles[i] !== p))); bar.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.ptab === p)); };
  apply(pick);
  bar.addEventListener('click', e => { const b = e.target.closest('[data-ptab]'); if (!b) return; S.set(key, b.dataset.ptab); apply(b.dataset.ptab); setTimeout(() => paginate(sec), 0); const y = bar.getBoundingClientRect().top + scrollY - (parseInt(getComputedStyle(document.documentElement).getPropertyValue('--hdrH')) || 60) - 60; if (scrollY > y) scrollTo({ top: y, behavior: 'smooth' }); });
}

// =====================================================================================
// MY CHARACTER: what you're wearing (RuneLite plugin) and a dressing room to try any gear,
// with in-game-style equipment stats, requirements, cost, damage against any monster and worn previews.
// =====================================================================================
const CH_SLOTS = [['head', 'Head'], ['cape', 'Cape'], ['neck', 'Neck'], ['ammo', 'Ammo'], ['weapon', 'Weapon'], ['body', 'Body'], ['shield', 'Shield'], ['legs', 'Legs'], ['hands', 'Hands'], ['feet', 'Feet'], ['ring', 'Ring']];
const CH_GRID = ['. head .', 'cape neck ammo', 'weapon body shield', '. legs .', 'hands feet ring'];
const CH = { set: null, slot: 'all', q: '', tab: 'find', target: S.get('ch_target', 'Gemstone Crab'), boost: S.get('ch_boost', 1), worn: null, wornTs: 0, mode: 'build', looks: {} };
const chItems = () => (window.GP && GP.gear && GP.gear()) || [];
const chById = id => chItems().find(x => x.id === id);
const chSaved = () => S.get('ch_set', {});
function chSet() { if (!CH.set) { const s = chSaved(); CH.set = {}; for (const [k] of CH_SLOTS) if (s[k]) { const it = chById(s[k]); if (it) CH.set[k] = it; } } return CH.set; }
function chSave() { const o = {}; for (const [k, it] of Object.entries(CH.set || {})) if (it) o[k] = it.id; S.set('ch_set', o); }
const chImg = it => { const m = A().byId(it.id); return IMG(m ? m.icon : it.n + '.png'); };
const chPrice = it => { const p = A().LAT()[it.id]; return p ? p.high || p.low || 0 : 0; };
const chName = it => it.n + (it.v && !/^(normal|charged|worn|new)$/i.test(it.v) ? ' (' + it.v.toLowerCase() + ')' : '');
const chSgn = n => (n > 0 ? '+' : '') + n;
function chTotals(set) {
  const o = [0, 0, 0, 0, 0], d = [0, 0, 0, 0, 0], b = [0, 0, 0, 0];
  for (const it of Object.values(set)) if (it) { it.o.forEach((v, i) => o[i] += v); it.d.forEach((v, i) => d[i] += v); it.b.forEach((v, i) => b[i] += v); }
  return { o, d, b };
}
const chKnown = it => !!(it.r && Object.keys(it.r).length) || !!it.q;
function chReqs(it) {
  const lv = (window.GP && GP.profile && GP.profile().lv) || {}, done = (window.GP && GP.profile && GP.profile().done) || new Set(), miss = [];
  for (const [k, v] of Object.entries(it.r || {})) { const K = k[0].toUpperCase() + k.slice(1); if ((lv[K] || 1) < v) miss.push(v + ' ' + K); }
  if (it.q) { const q = it.q.replace('*', ''); if (!done.has(q)) miss.push(q); }
  return miss;
}
async function chWorn(force) {
  if (!force && Date.now() - CH.wornTs < 60e3) return CH.worn;
  CH.wornTs = Date.now(); CH.worn = null;
  const k = me().toLowerCase().replace(/[^a-z0-9_-]/g, ''); if (!k) return null;
  const p = await stateGet('plugin_' + k), items = p && p.gear && p.gear.items; if (!items || !items.length) return null;
  const set = {}; for (const x of items) { const it = chById(x.id); if (it && !set[it.s]) set[it.s] = it; }
  CH.worn = { set, ts: p.gear.ts }; return CH.worn;
}
async function chLooks(set) {
  const need = Object.values(set).filter(it => it && !(it.n in CH.looks)).map(it => it.n); if (!need.length) return;
  const titles = need.flatMap(n => ['File:' + n + ' equipped male.png', 'File:' + n + ' equipped.png', 'File:' + n + ' detail.png']);
  for (let i = 0; i < titles.length; i += 45) {
    try { const j = await fetch('https://oldschool.runescape.wiki/api.php?action=query&format=json&origin=*&prop=imageinfo&iiprop=url&iiurlwidth=220&titles=' + encodeURIComponent(titles.slice(i, i + 45).join('|'))).then(r => r.json());
      const norm = {}; for (const x of (j.query.normalized || [])) norm[x.to] = x.from;
      for (const p of Object.values(j.query.pages || {})) { if (p.missing !== undefined || !p.imageinfo) continue; const t = (norm[p.title] || p.title).replace(/^File:/, ''), m = t.match(/^(.*) (equipped male|equipped|detail)\.png$/); if (!m) continue;
        const L = CH.looks[m[1]] || (CH.looks[m[1]] = {}); if (m[2] === 'detail') L.det = p.imageinfo[0].thumburl; else if (!L.eq || m[2] === 'equipped male') L.eq = p.imageinfo[0].thumburl; } } catch { }
  }
  for (const n of need) if (!CH.looks[n]) CH.looks[n] = {};
}
async function renderChar() {
  const el = $('char-body'); if (!el) return;
  if (!chItems().length) { el.innerHTML = '<p>Loading item data…</p>'; if (window.GP) await GP.init(); if (!chItems().length) { el.innerHTML = '<p class="warn">Item data did not load. Refresh the page.</p>'; return; } }
  chSet(); const worn = await chWorn();
  if (!$('ch-wrap')) {
    el.innerHTML = '<div id="ch-wrap"><div class="ch-col ch-left"><div class="ch-mode" role="tablist"><button data-chmode="build">Dressing room</button><button data-chmode="worn">Wearing now</button></div><div id="ch-doll"></div><div id="ch-acts"></div></div>' +
      '<div class="ch-col ch-mid"><div class="ch-tabs" role="tablist"><button data-chtab="find">Find items</button><button data-chtab="look">How it looks</button><button data-chtab="builds">Saved builds</button></div><div id="ch-panel"></div></div>' +
      '<div class="ch-col ch-right"><div id="ch-stats"></div><div id="ch-dmg"></div></div></div>';
    chStyle();
  }
  chDraw();
}
function chActive() { return CH.mode === 'worn' && CH.worn ? CH.worn.set : chSet(); }
function chDraw() {
  const set = chActive(), worn = CH.mode === 'worn';
  document.querySelectorAll('[data-chmode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.chmode === CH.mode));
  document.querySelectorAll('[data-chtab]').forEach(b => b.setAttribute('aria-pressed', b.dataset.chtab === CH.tab));
  const th = set.weapon && set.weapon.th;
  $('ch-doll').innerHTML = (worn && !CH.worn ? '<p class="ch-note">Your worn gear shows here once our RuneLite plugin is installed (it sends what you have on). Until then, use the Dressing room.</p>' : worn ? '<p class="ch-note">Live from RuneLite · ' + ago(CH.worn.ts) + '</p>' : '') +
    '<div class="ch-grid" style="grid-template-areas:' + CH_GRID.map(r => '\'' + r + '\'').join(' ') + '">' + CH_SLOTS.map(([k, l]) => {
      const it = set[k], blocked = k === 'shield' && th;
      return '<button class="ch-slot' + (CH.slot === k ? ' on' : '') + (it ? ' full' : '') + '" style="grid-area:' + k + '" data-chslot="' + k + '" title="' + esc(it ? chName(it) : blocked ? 'Two-handed weapon' : l + ' (empty)') + '">' +
        (it ? '<img src="' + chImg(it) + '" alt="" onerror="this.style.visibility=\'hidden\'">' + (worn ? '' : '<span class="ch-x" data-chdel="' + k + '" title="Take off">×</span>') : '<span class="ch-empty">' + (blocked ? '2h' : l) + '</span>') + '</button>'; }).join('') + '</div>';
  const cost = Object.values(set).reduce((a, it) => a + (it ? chPrice(it) * (it.s === 'ammo' ? 500 : 1) : 0), 0), miss = Object.values(set).filter(Boolean).flatMap(it => chReqs(it).map(m => [chName(it), m]));
  $('ch-acts').innerHTML = '<div class="ch-cost"><span>Build cost at GE prices</span><b>' + fmt(cost) + '</b><small>Ammo priced for 500. Untradeable items show 0.</small></div>' +
    (miss.length ? '<div class="ch-miss"><b>You can\'t wear all of this yet</b>' + miss.slice(0, 6).map(([n, m]) => '<span>' + esc(n) + ': needs ' + esc(m) + '</span>').join('') + '</div>' : Object.values(set).some(Boolean) ? '<div class="ch-ok">✓ You meet the requirements for every item.</div>' : '') +
    (worn ? (CH.worn ? '<button class="alt" data-chcopy="1">Copy into the Dressing room</button>' : '') : '<div class="ch-btns"><button class="alt" data-chplanner="1" title="Load the set the Gear planner suggests">Load Gear planner set</button>' + (CH.worn ? '<button class="alt" data-chcopy="1">Start from what I wear</button>' : '') + '<button class="alt" data-chclear="1">Clear</button></div>');
  chStats(set); chPanel(); chDmg(set);
}
function chStats(set) {
  const { o, d, b } = chTotals(set), w = set.weapon, row = (l, v, cls) => '<div class="ch-st' + (cls ? ' ' + cls : '') + '"><span>' + l + '</span><b class="' + (v > 0 ? 'pos' : v < 0 ? 'neg' : '') + '">' + v + '</b></div>';
  $('ch-stats').innerHTML = '<h3 class="ch-h">Equipment stats</h3><div class="ch-stgrid"><div><h4>Attack bonus</h4>' + ['Stab', 'Slash', 'Crush', 'Magic', 'Ranged'].map((l, i) => row(l, chSgn(o[i]))).join('') + '</div>' +
    '<div><h4>Defence bonus</h4>' + ['Stab', 'Slash', 'Crush', 'Magic', 'Ranged'].map((l, i) => row(l, chSgn(d[i]))).join('') + '</div>' +
    '<div><h4>Other bonuses</h4>' + row('Melee strength', chSgn(b[0])) + row('Ranged strength', chSgn(b[1])) + row('Magic damage', chSgn(b[2] / 10) + '%') + row('Prayer', chSgn(b[3])) + '</div>' +
    '<div><h4>Weapon</h4>' + (w ? row('Attack speed', (w.sp || 4) + ' ticks (' + ((w.sp || 4) * 0.6).toFixed(1) + 's)') + row('Type', esc(w.c || '—')) + row('Hands', w.th ? 'Two-handed' : 'One-handed') : '<p class="ch-note">No weapon</p>') + '</div></div>';
}
async function chDmg(set) {
  const box = $('ch-dmg'); if (!box) return;
  const r = window.GP && GP.calc ? GP.calc(set, CH.target, { boost: CH.boost }) : null, mons = (window.GP && GP.monsters && GP.monsters()) || [];
  box.innerHTML = '<h3 class="ch-h">Against a monster</h3><div class="ch-tgt"><input id="ch-mon" list="ch-mons" value="' + esc(CH.target) + '" autocomplete="off" aria-label="Monster"><datalist id="ch-mons">' + [...new Set(mons.filter(m => m.hp > 0).map(m => m.n))].sort().map(n => '<option value="' + esc(n) + '">').join('') + '</datalist>' +
    '<label class="ch-chk"><input type="checkbox" id="ch-boost"' + (CH.boost ? ' checked' : '') + '> Best potion and prayer</label></div>' +
    (!set.weapon ? '<p class="ch-note">Add a weapon to see damage.</p>' : !r ? '<p class="ch-note">No combat stats on record for that monster.</p>' : r.need ? '<p class="ch-miss" style="display:block">This weapon needs ' + esc(r.need) + ' in the Ammo slot. Click the Ammo slot to pick some.</p>' :
      '<div class="ch-dm"><div><span>Style</span><b>' + esc(({ melee: 'Melee', ranged: 'Ranged', magic: 'Magic' })[r.st]) + '</b><small>' + esc(r.style || '') + '</small></div><div><span>Max hit</span><b>' + r.max + '</b></div><div><span>Accuracy</span><b>' + Math.round(r.acc * 100) + '%</b></div><div><span>Damage / sec</span><b class="p">' + r.dps.toFixed(2) + '</b></div>' +
      '<div><span>Time to kill</span><b>' + (r.kill ? (r.kill < 90 ? Math.round(r.kill) + 's' : (r.kill / 60).toFixed(1) + ' min') : '—') + '</b><small>' + r.hp + ' hitpoints</small></div></div>' +
      (r.boostName ? '<p class="ch-note">Includes ' + esc(r.boostName) + '.</p>' : '') + (r.ammo && r.ammo.price ? '<p class="ch-note">Ammo: about ' + fmt(r.ammo.cost) + '/hour' + (r.ammo.save ? ' with ' + esc(r.ammo.dev.n) + ' saving ' + Math.round(r.ammo.save * 100) + '%' : ' (no Ava\'s device)') + '.</p>' : '') +
      '<button class="alt" data-chgear="1">Compare with the best gear for my budget</button>');
}
function chPanel() {
  const p = $('ch-panel'); if (!p) return;
  if (CH.tab === 'find') {
    const slots = [['all', 'All']].concat(CH_SLOTS);
    p.innerHTML = '<div class="ch-find"><input id="ch-q" placeholder="Search any item, e.g. dragon, bandos, whip" value="' + esc(CH.q) + '" autocomplete="off"><div class="ch-chips">' + slots.map(([k, l]) => '<button data-chf="' + k + '" aria-pressed="' + (CH.slot === k) + '">' + l + '</button>').join('') + '</div></div><div id="ch-res"></div>';
    chResults(); const q = $('ch-q'); q.oninput = () => { CH.q = q.value; CH.more = 0; clearTimeout(CH.qt); CH.qt = setTimeout(chResults, 150); };
  } else if (CH.tab === 'look') chLookPanel(p);
  else chBuildsPanel(p);
}
function chResults() {
  const box = $('ch-res'); if (!box) return;
  const q = qsNorm(CH.q || ''), words = q.split(' ').filter(Boolean), seen = new Set(), sorter = CH.slot === 'all' ? null : CH.slot;
  const key = it => { const s = it.s; if (s === 'weapon') return Math.max(...it.o) + it.b[0] + it.b[1] + it.b[2] / 10; if (s === 'ammo') return it.b[1]; return it.o.reduce((a, c) => a + c, 0) + it.d.reduce((a, c) => a + c, 0) / 4 + it.b[0] + it.b[1] + it.b[2] / 10 + it.b[3]; };
  const CH_SKIP = /pete kayer|\s\(?(100|75|50|25|0)\)?$|deadman|\((bh|cr|beta|lms|or)\)|\(bh\b|corrupted|perfected|attuned|\(basic\)|wilderness champion amulet|trailblazer|\bleague|\(last man standing\)|\bbeta\b/i;
  const list0 = chItems().filter(it => !CH_SKIP.test(it.n + ' ' + (it.v || '')) && !/^(broken|locked|inactive|uncharged|empty|used)/i.test(it.v || '') && (!sorter || it.s === sorter || sorter === 'ammo' && /dart/i.test(it.n) && it.c === 'Thrown' && !/blowpipe/i.test(it.n) && chSet().weapon && /blowpipe/i.test(chSet().weapon.n)) && (!words.length || words.every(w => it.n.toLowerCase().includes(w))))
    .filter(it => { const k = it.n + '|' + it.v; if (seen.has(k)) return false; seen.add(k); return true; })
    .map(it => [it, chReqs(it).length ? 2 : chKnown(it) ? 0 : 1]).sort((a, b) => (words.length && a[0].n.toLowerCase().startsWith(q) ? 0 : 1) - (words.length && b[0].n.toLowerCase().startsWith(q) ? 0 : 1) || a[1] - b[1] || key(b[0]) - key(a[0])).map(x => x[0]); const total = list0.length; const list = list0.slice(0, CH.more ? 90 : 24);   // what you can wear first, then the strongest
  const stat = it => { const s = it.s; if (s === 'weapon') { const i = it.o.indexOf(Math.max(...it.o)); return chSgn(it.o[i]) + ' ' + ['stab', 'slash', 'crush', 'magic', 'ranged'][i] + (it.b[0] ? ' · ' + chSgn(it.b[0]) + ' str' : '') + (it.b[1] ? ' · ' + chSgn(it.b[1]) + ' rng str' : '') + (it.b[2] ? ' · ' + chSgn(it.b[2] / 10) + '% mag dmg' : '') + ' · speed ' + (it.sp || 4); }
    const parts = []; const om = Math.max(...it.o); if (om) parts.push(chSgn(om) + ' ' + ['stab', 'slash', 'crush', 'magic', 'ranged'][it.o.indexOf(om)]); const dm = it.d.reduce((a, c) => a + c, 0); if (dm) parts.push(chSgn(dm) + ' def total'); if (it.b[0]) parts.push(chSgn(it.b[0]) + ' str'); if (it.b[1]) parts.push(chSgn(it.b[1]) + ' rng str'); if (it.b[2]) parts.push(chSgn(it.b[2] / 10) + '% mag dmg'); if (it.b[3]) parts.push(chSgn(it.b[3]) + ' pray'); return parts.join(' · ') || 'No combat bonuses'; };
  box.innerHTML = list.length ? list.map(it => { const miss = chReqs(it), p = chPrice(it); return '<a href="#" class="ch-it" data-cheq="' + it.id + '"><img src="' + chImg(it) + '" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'"><span class="ch-itx"><b>' + esc(chName(it)) + '</b><small>' + esc(stat(it)) + '</small></span><span class="ch-itr"><span>' + (p ? fmt(p) : 'untradeable') + '</span>' + (miss.length ? '<small class="dn">needs ' + esc(miss.slice(0, 2).join(', ')) + '</small>' : chKnown(it) ? '<small class="up">can wear</small>' : '<small style="color:var(--mut)">no listed reqs</small>') + '</span></a>'; }).join('') : '<p class="ch-note">No items match.</p>';
  if (total > list.length) box.insertAdjacentHTML('beforeend', '<button class="alt ch-more" data-chmore="1" style="grid-column:1/-1">Show more (' + total + ' match)</button>');
}
async function chLookPanel(p) {
  const set = chActive(), items = CH_SLOTS.map(([k]) => set[k]).filter(Boolean);
  if (!items.length) { p.innerHTML = '<p class="ch-note">Put some gear on to see how it looks.</p>'; return; }
  p.innerHTML = '<p class="ch-note">Loading pictures from the OSRS Wiki…</p>'; await chLooks(set); if (CH.tab !== 'look') return;
  p.innerHTML = '<div class="ch-looks">' + items.map(it => { const L = CH.looks[it.n] || {}; return '<figure><div class="ch-pic">' + (L.eq ? '<img src="' + esc(L.eq) + '" alt="">' : L.det ? '<img src="' + esc(L.det) + '" alt="" class="det">' : '<img src="' + chImg(it) + '" alt="" class="ic">') + '</div><figcaption>' + esc(chName(it)) + '<small>' + (L.eq ? 'Worn' : L.det ? 'Item art' : 'Icon') + '</small></figcaption></figure>'; }).join('') + '</div>' +
    '<p class="ch-note">Each picture shows one item on a standard character (OSRS Wiki renders). To see the whole outfit on your own character, install the free <b>Fashionscape</b> plugin from the RuneLite Plugin Hub: it lets you try items on in game, and only you can see it.</p>';
}
function chBuildsPanel(p) {
  const B = S.get('ch_builds', {}), names = Object.keys(B);
  p.innerHTML = '<div class="ch-find"><input id="ch-bn" placeholder="Name this build, e.g. Gemstone Crab ranged"><button data-chsave="1">Save current build</button></div>' +
    (names.length ? names.map(n => { const ids = Object.values(B[n]), cost = ids.reduce((a, id) => { const it = chById(id); return a + (it ? chPrice(it) * (it.s === 'ammo' ? 500 : 1) : 0); }, 0);
      return '<div class="ch-build"><div class="ch-bimgs">' + ids.slice(0, 11).map(id => { const it = chById(id); return it ? '<img src="' + chImg(it) + '" alt="" title="' + esc(chName(it)) + '">' : ''; }).join('') + '</div><div class="ch-bx"><b>' + esc(n) + '</b><small>' + fmt(cost) + '</small></div><button class="alt" data-chload="' + esc(n) + '">Load</button><button class="alt" data-chdelb="' + esc(n) + '">Delete</button></div>'; }).join('') : '<p class="ch-note">No saved builds yet. Make a set in the Dressing room and save it here.</p>');
}
function chStyle() {
  if ($('ch-css')) return; const st = document.createElement('style'); st.id = 'ch-css';
  st.textContent = `#ch-wrap{display:grid;grid-template-columns:minmax(260px,300px) minmax(0,1fr) minmax(300px,380px);gap:16px;margin-top:10px;align-items:start}
.ch-col{background:linear-gradient(180deg,#17151b,#111014);border:1px solid #2c2820;border-radius:16px;padding:14px;min-width:0}
.ch-left,.ch-right{position:sticky;top:calc(var(--hdrH,60px) + var(--navH,50px) + 10px)}
.ch-mode,.ch-tabs,.ch-chips{display:flex;gap:6px;flex-wrap:wrap}.ch-mode button,.ch-tabs button,.ch-chips button{min-height:32px!important;padding:2px 12px!important;border-radius:999px!important;background:var(--card2)!important;color:var(--mut)!important;border:1px solid var(--line)!important;font-weight:600;font-size:14px}
.ch-mode button[aria-pressed=true],.ch-tabs button[aria-pressed=true],.ch-chips button[aria-pressed=true]{color:#1a1405!important;background:linear-gradient(180deg,#f2d77e,#c99a2e)!important;border-color:transparent!important}
.ch-chips button{min-height:28px!important;padding:1px 10px!important;font-size:13px}
.ch-grid{display:grid;grid-template-columns:repeat(3,64px);grid-auto-rows:64px;gap:10px 14px;justify-content:center;margin:16px auto 8px;padding:18px 10px;background:radial-gradient(circle at 50% 30%,#3b3124,#1d1812 80%);border:2px solid #4a3d26;border-radius:14px;box-shadow:inset 0 0 18px #000a}
.ch-slot{position:relative;width:64px;height:64px;padding:0!important;min-height:0!important;border-radius:10px!important;background:radial-gradient(circle at 50% 40%,#5a4b36,#2c2419 75%)!important;border:1px solid #6b5a3f!important;display:grid;place-items:center;cursor:pointer}
.ch-slot.on{outline:2px solid var(--gold2);outline-offset:2px}.ch-slot img{width:46px;height:46px;object-fit:contain;filter:drop-shadow(0 2px 2px #000a)}
.ch-empty{font-size:11px;color:#a59071;text-transform:uppercase;letter-spacing:.05em}
.ch-x{position:absolute;top:-7px;right:-7px;width:20px;height:20px;border-radius:50%;background:#2a1414;border:1px solid #a55;color:#f2bbbb;font-size:14px;line-height:18px;display:none}.ch-slot:hover .ch-x{display:block}
.ch-note{color:var(--mut);font-size:13px;margin:8px 0}.ch-cost{display:flex;flex-direction:column;margin-top:6px}.ch-cost span{font-size:13px;color:var(--mut)}.ch-cost b{font:600 26px Outfit,sans-serif;color:var(--gold2)}.ch-cost small{color:#8f8775;font-size:12px}
.ch-miss{margin-top:10px;padding:8px 10px;border:1px solid #6a3a2a;border-radius:10px;background:#2a1712;font-size:13px;display:flex;flex-direction:column;gap:2px}.ch-miss b{color:#ffb4a0}.ch-ok{margin-top:10px;color:var(--jade);font-size:14px}
.ch-btns{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}.ch-btns button,#ch-acts>button{min-height:32px!important;padding:2px 10px!important;font-size:13px;margin-top:8px}
.ch-find{display:flex;flex-direction:column;gap:8px;margin-top:10px}.ch-find input{width:100%}
#ch-res{margin-top:8px;display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:6px}
.ch-it{display:flex;gap:10px;align-items:center;padding:6px 8px;border-radius:10px;border:1px solid #2a2620;color:var(--ink);text-decoration:none;background:#ffffff05}.ch-it:hover{border-color:#5a4a26;background:#ffffff0a}
.ch-it img{width:34px;height:34px;object-fit:contain;flex:none;background:radial-gradient(circle at 50% 40%,#5a4b36,#2c2419 75%);border:1px solid #6b5a3f;border-radius:8px;padding:2px}
.ch-itx{flex:1;min-width:0}.ch-itx b{display:block;font-weight:600;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ch-itx small{display:block;color:var(--mut);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ch-itr{display:flex;flex-direction:column;align-items:flex-end;font-size:13px;flex:none}.ch-itr small{font-size:11px}
.ch-h{margin:0 0 8px;font:700 15px Cinzel,serif;color:var(--gold2)}.ch-stgrid{display:grid;grid-template-columns:1fr 1fr;gap:8px 16px}.ch-stgrid h4{margin:6px 0 2px;font-size:12px;color:#cdb37a;text-transform:uppercase;letter-spacing:.06em}
.ch-st{display:flex;justify-content:space-between;font-size:13px;padding:1px 0;border-bottom:1px dashed #2a2620}.ch-st span{color:var(--mut)}.ch-st b{font-variant-numeric:tabular-nums}.ch-st b.pos{color:#8fe3b3}.ch-st b.neg{color:#ff9d8a}
#ch-dmg{margin-top:14px;padding-top:12px;border-top:1px solid #2a2620}.ch-tgt{display:flex;flex-direction:column;gap:6px}.ch-chk{display:flex!important;flex-direction:row!important;gap:6px;align-items:center;font-size:13px;color:var(--mut)}.ch-chk input{width:18px;height:18px;min-height:0;margin:0}
.ch-dm{display:grid;grid-template-columns:repeat(auto-fill,minmax(100px,1fr));gap:8px;margin-top:10px}.ch-dm div{background:#ffffff06;border:1px solid #2a2620;border-radius:10px;padding:6px 8px}.ch-dm span{display:block;font-size:11px;color:var(--mut)}.ch-dm b{font:600 20px Outfit,sans-serif}.ch-dm b.p{color:var(--acc)}.ch-dm small{display:block;font-size:11px;color:#8f8775}
#ch-dmg button{min-height:32px!important;padding:2px 10px!important;font-size:13px;margin-top:8px}
.ch-looks{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px;margin-top:12px}.ch-looks figure{margin:0;text-align:center}
.ch-pic{height:260px;display:grid;place-items:center;background:radial-gradient(circle at 50% 35%,#3b3124,#141016 80%);border:1px solid #3a311f;border-radius:12px;overflow:hidden}.ch-pic img{max-height:250px;max-width:100%;object-fit:contain}.ch-pic img.det{max-height:150px}.ch-pic img.ic{width:72px}
.ch-looks figcaption{font-size:13px;margin-top:6px}.ch-looks figcaption small{display:block;color:var(--mut);font-size:11px}
.ch-build{display:flex;gap:10px;align-items:center;padding:8px;border:1px solid #2a2620;border-radius:12px;margin-top:8px}.ch-bimgs{display:flex;flex-wrap:wrap;gap:2px;width:190px}.ch-bimgs img{width:28px;height:28px;object-fit:contain}.ch-bx{flex:1}.ch-bx b{display:block}.ch-bx small{color:var(--mut)}.ch-build button{min-height:30px!important;padding:2px 10px!important;font-size:13px}
@media(max-width:1200px){#ch-wrap{grid-template-columns:minmax(250px,290px) minmax(0,1fr)}.ch-right{grid-column:1/-1;position:static}}
@media(max-width:760px){#ch-wrap{grid-template-columns:1fr}.ch-left{position:static}#ch-res{grid-template-columns:1fr}}`;
  document.head.append(st);
}
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-chmore],[data-chmode],[data-chtab],[data-chslot],[data-chdel],[data-chf],[data-cheq],[data-chclear],[data-chcopy],[data-chplanner],[data-chsave],[data-chload],[data-chdelb],[data-chgear]'); if (!t || !t.closest('#v-char')) return;
  e.preventDefault(); const set = chSet();
  if (t.dataset.chmore) { CH.more = 1; return chResults(); }
  if (t.dataset.chdel) { e.stopPropagation(); delete set[t.dataset.chdel]; chSave(); return chDraw(); }
  if (t.dataset.chmode) { CH.mode = t.dataset.chmode; if (CH.mode === 'worn') await chWorn(true); return chDraw(); }
  if (t.dataset.chtab) { CH.tab = t.dataset.chtab; return chDraw(); }
  if (t.dataset.chslot) { CH.slot = CH.slot === t.dataset.chslot ? 'all' : t.dataset.chslot; CH.tab = 'find'; if (CH.mode === 'worn') CH.mode = 'build'; return chDraw(); }
  if (t.dataset.chf) { CH.slot = t.dataset.chf; return chDraw(); }
  if (t.dataset.cheq) { const it = chItems().find(x => x.id === +t.dataset.cheq); if (!it) return; CH.mode = 'build'; const bp = set.weapon && /blowpipe/i.test(set.weapon.n), dart = / dart( \(p\+*\))?$/i.test(it.n) || /dart/i.test(it.n) && it.c === 'Thrown' && !/blowpipe/i.test(it.n);
    // blowpipe darts go in the ammo slot, like the game
    if (dart && bp && (CH.slot === 'ammo' || CH.slot === 'all')) set.ammo = it; else { set[it.s] = it; if (it.s === 'weapon' && it.th) delete set.shield; } if (it.s === 'shield' && set.weapon && set.weapon.th) delete set.weapon; chSave(); return chDraw(); }
  if (t.dataset.chclear) { CH.set = {}; chSave(); return chDraw(); }
  if (t.dataset.chcopy && CH.worn) { CH.set = { ...CH.worn.set }; CH.mode = 'build'; chSave(); return chDraw(); }
  if (t.dataset.chplanner) { const r = window.GP && GP.lastSet && GP.lastSet(); if (r) { CH.set = { ...r }; chSave(); chDraw(); } else { toastMsg('Open the Gear planner once so it can pick a set, then load it here.'); } return; }
  if (t.dataset.chsave) { const n = ($('ch-bn').value || '').trim() || 'Build ' + (Object.keys(S.get('ch_builds', {})).length + 1); const B = S.get('ch_builds', {}), o = {}; for (const [k, it] of Object.entries(set)) if (it) o[k] = it.id; B[n] = o; S.set('ch_builds', B); return chPanel(); }
  if (t.dataset.chload) { const o = S.get('ch_builds', {})[t.dataset.chload] || {}; CH.set = {}; for (const [k, id] of Object.entries(o)) { const it = chById(id); if (it) CH.set[k] = it; } CH.mode = 'build'; chSave(); return chDraw(); }
  if (t.dataset.chdelb) { const B = S.get('ch_builds', {}); delete B[t.dataset.chdelb]; S.set('ch_builds', B); return chPanel(); }
  if (t.dataset.chgear) { go('gear'); setTimeout(() => window.GP && GP.setTarget(CH.target), 50); }
});
document.addEventListener('change', e => {
  if (e.target.id === 'ch-mon') { const v = e.target.value.trim(), m = ((window.GP && GP.monsters()) || []).find(x => x.n.toLowerCase() === v.toLowerCase() && x.hp > 0); if (m) { CH.target = m.n; S.set('ch_target', m.n); chDmg(chActive()); } }
  if (e.target.id === 'ch-boost') { CH.boost = e.target.checked ? 1 : 0; S.set('ch_boost', CH.boost); chDmg(chActive()); }
});
const toastMsg = m => { try { A().toast(m); } catch { alert(m); } };

// ---------- Renderers, events, startup ----------
const RENDER = { char: renderChar, bosses: renderBosses, mykills: renderMyKills, pk: async () => { await renderPk(); const el = $('pk-body'); if (A().G().on && me()) el.insertAdjacentHTML('beforeend', await deathsHtml(me())); }, overview: renderOverview, quests: renderQuests, alch: renderAlch, feedback: renderFeedback, home: renderHome, edge: renderEdge, runs: renderRuns, tips: renderTips, timers: renderTimers, diaries: renderDiaries, ca: renderCombatTasks, xp: renderXp, clues: renderClues, clog: renderClog, cnews: renderClanNews, cmembers: renderMembers, cgoals: renderClanGoals, ctrade: renderClanTrade, csplit: renderClanSplit, skills: renderSkills, goals: renderGoals, slayer: renderSlayer, comp: renderComp, loot: renderLoot, mkt: renderMarketExtras, plan: () => { setTimeout(annotateFills, 300); setTimeout(() => annotateClaims(), 900); }, morn: () => setTimeout(annotateFills, 300) };
document.addEventListener('click', e => { const s = e.target.closest('[data-showsetup]'); if (!s) return; e.preventDefault(); S.set('setup_done', 0); renderHome().then(() => { const x = $('setup'); if (x) x.scrollIntoView({ behavior: 'smooth', block: 'start' }); }); }, true);
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-go],[data-edgewho],[data-lootwho],[data-rundone],[data-skgo],[data-slgear],[data-bsort],[data-pkplan],[data-gptrain],[data-qf],[data-setgoal]'); if (!t) return;
  if (t.dataset.bsort) { S.set('boss_sort', t.dataset.bsort); if (BOSS_CACHE) drawBosses(BOSS_CACHE.rows); }
  if (t.dataset.pkplan) { go('gear'); if (window.GP) GP.setMode('pk'); }
  if (t.dataset.gptrain) { go('gear'); if (window.GP) { GP.setMode('train'); const sel = $('gp-skill'); if (sel) { sel.value = t.dataset.gptrain; sel.dispatchEvent(new Event('change')); } } }
  if (t.dataset.qf) { S.set('q_filter', t.dataset.qf); renderQuests(); }
  if (t.dataset.setgoal) { S.set('goal', t.dataset.setgoal); go('goals'); }
  if (t.dataset.go) { e.preventDefault(); e.stopImmediatePropagation(); if (t.closest('.tool') && t.textContent.includes('Setup guide')) S.set('setup_done', 0); go(t.dataset.go); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  if (t.dataset.edgewho) { S.set('edge_who', t.dataset.edgewho); renderEdge(); }
  if (t.dataset.lootwho) { S.set('loot_who', t.dataset.lootwho); renderLoot(); }
  if (t.dataset.rundone) { const RT = S.get('runs', {}); RT[t.dataset.rundone] = Date.now(); S.set('runs', RT); renderRuns(); }
  if (t.dataset.skgo) { const [s, l] = t.dataset.skgo.split('|'); S.set('sk_skill', s); S.set('sk_tgt_' + s, +l); go('skills'); }
  if (t.dataset.slgear) { go('gear'); if (window.GP && GP.setTarget) GP.setTarget(t.dataset.slgear); }
}, true);
function observe() {
  const mo = new MutationObserver(() => { if (CUR === 'plan' || CUR === 'morn') { setTimeout(annotateFills, 200); setTimeout(() => annotateClaims(), 700); } });
  for (const id of ['plan', 'g-open']) { const n = $(id); if (n) mo.observe(n, { childList: true }); }
}
const THEME_FONTS = { chill: 'Quicksand:wght@700', rock: 'Metal+Mania&family=Oswald:wght@600', gym: 'Anton', beach: 'Pacifico&family=Fredoka:wght@600', neon: 'Orbitron:wght@700', viking: 'Pirata+One' };
function applyTheme(t) {
  if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme;
  S.set('theme', t || '');
  if (t && THEME_FONTS[t] && !document.getElementById('font-' + t)) { const l = document.createElement('link'); l.id = 'font-' + t; l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=' + THEME_FONTS[t] + '&display=swap'; document.head.append(l); }
  const sel = $('themeSel'); if (sel) sel.value = t || '';
}
async function init() {
  delete document.documentElement.dataset.theme; S.set('theme', '');   // one site theme now: Gilded Obsidian
  for (let i = 0; i < 100 && !(A() && A().map().length); i++) await new Promise(r => setTimeout(r, 200));   // wait for item data
  buildNav(); qsInit(); layoutInit(); observe(); feedbackButton(); await loadRsnMap();
  const want = location.hash.replace('#', ''), st0 = PREF().start; go(want && $('t-' + want) ? want : ($('t-' + st0) || $('v-' + st0)) ? st0 : 'home');
  dykInit(); pushState().catch(() => { });
  load('news').then(n => { if (n) newsHtml(n); });   // fills the "In the news" tags
  setInterval(() => { if (RENDER[CUR] && ['home', 'mkt'].includes(CUR)) RENDER[CUR](); }, 120e3);
  setInterval(async () => { if (S.get('dump_alerts', 0) && CUR !== 'mkt') { await fiveMin(); renderMarketExtras(); } }, 120e3);
}
window.CP = { cardTag, go, profile, supplies: suppliesFor, lootPerKill: async (page, pref) => lootPerKill(await load('drops'), page, pref), _t: { fillCheck, moves, mmgProfit, edgeStats, questTree, XP } };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
