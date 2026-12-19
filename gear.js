// Gear planner: Train / Boss / PK. Budget-based gear selection using OSRS combat formulas.
// Data: data/gear.json, data/monsters.json (built by scripts/build_gear.py), live GE prices from the main app.
(function () {
'use strict';
const A = () => window.APP;                       // main-app helpers (prices, mapping, formatting)
const $ = id => document.getElementById(id);
const SLOTS = ['head', 'cape', 'neck', 'ammo', 'weapon', 'body', 'shield', 'legs', 'hands', 'feet', 'ring'];
const SLOT_NAME = { head: 'Head', cape: 'Cape', neck: 'Neck', ammo: 'Ammo', weapon: 'Weapon', body: 'Body', shield: 'Shield', legs: 'Legs', hands: 'Hands', feet: 'Feet', ring: 'Ring' };
const MELEE = new Set(['Slash Sword', 'Stab Sword', '2h Sword', 'Axe', 'Blunt', 'blunt', 'Bludgeon', 'Claw', 'Polearm', 'Scythe', 'Spear', 'Spiked', 'Whip', 'Pickaxe', 'Partisan', 'Flail', 'Extending Chain Mace', 'Multi-Melee', 'Bladed Staff']);
const RANGED = new Set(['Bow', 'Crossbow', 'Thrown']);
const MAGIC = new Set(['Staff', 'Bladed Staff', 'Powered Staff']);
const XP_TABLE = (() => { const t = [0, 0]; let p = 0; for (let l = 1; l < 99; l++) { p += Math.floor(l + 300 * Math.pow(2, l / 7)); t.push(Math.floor(p / 4)); } return t; })();

// ---------- Training spots (curated, verified against the Wiki's monster data) ----------
const SPOTS = [
  { n: 'Gemstone Crab', m: 'Gemstone Crab', where: 'Tlati Rainforest, Varlamore (moves between three mines about every 10 minutes)', lv: [1, 99], afk: true, q: ['Children of the Sun'], xpm: 0.875, note: 'Max hit 1 and the centre tile is safe. 12.5% less XP per hit, but no downtime. Bring a pickaxe to mine its shell for gems.' },
  { n: 'Chickens', m: 'Chicken', where: 'Lumbridge, east of the river (farm)', lv: [1, 15], afk: false, q: [], note: 'Quick early levels; collect feathers.' },
  { n: 'Cows', m: 'Cow', where: 'Lumbridge cow field', lv: [1, 20], afk: false, q: [], note: 'Cowhides sell for a little profit.' },
  { n: 'Al Kharid warriors', m: 'Al Kharid warrior', where: 'Al Kharid palace', lv: [10, 30], afk: false, q: [], note: 'Multiple targets in one room.' },
  { n: 'Flesh Crawlers', m: 'Flesh Crawler', where: 'Stronghold of Security, level 2', lv: [20, 45], afk: true, q: [], note: 'Aggressive; good AFK at low levels.' },
  { n: 'Hill Giants', m: 'Hill Giant', where: 'Edgeville Dungeon (brass key) or Giants\' Plateau', lv: [30, 55], afk: false, q: [], note: 'Big bones for Prayer; limpwurt roots.' },
  { n: 'Rock Crabs', m: 'Rock Crab', where: 'Rellekka, north-west beaches', lv: [20, 50], afk: true, q: [], note: 'AFK; reset aggression every 10 minutes.' },
  { n: 'Sand Crabs', m: 'Sand Crab', where: 'Hosidius south coast, Great Kourend', lv: [30, 75], afk: true, q: [], note: 'Popular AFK spot; reset aggression every 10 minutes.' },
  { n: 'Experiments', m: 'Experiment', where: 'Experiment Cave, west of Canifis', lv: [40, 70], afk: true, q: ['Creature of Fenkenstrain'], note: 'Aggressive; low defence. Shortcut needs the quest.' },
  { n: 'Ammonite Crabs', m: 'Ammonite Crab', where: 'Fossil Island (north-west coast)', lv: [50, 99], afk: true, q: ['Bone Voyage'], note: 'Best AFK crab XP; 100 HP each.' },
  { n: 'Ogresses (safe spot)', m: 'Ogress Warrior', where: 'Corsair Cove Dungeon', lv: [60, 99], afk: false, q: ['The Corsair Curse'], only: ['ranged', 'magic'], note: 'Ranged/Magic from the safe spot; good drops.' },
  { n: 'Gemstone Crab', m: 'Gemstone Crab', where: 'Varlamore (Tlati Rainforest)', lv: [70, 99], afk: true, q: ['Children of the Sun'], note: 'Huge HP; very AFK; mines gems after it burrows.' },
];
// ---------- Bosses offered in the dropdown ----------
const WILD = new Set(['Callisto', 'Artio', "Vet'ion", "Calvar'ion", 'Venenatis', 'Spindel', 'Chaos Elemental', 'Crazy archaeologist', 'Chaos Fanatic', 'Scorpia', 'Revenant knight', 'Revenant dragon']);
const BOSSES = ['Obor', 'Bryophyta', 'Scurrius', 'Giant Mole', 'Deranged archaeologist', 'Sarachnis', 'King Black Dragon', 'Kalphite Queen', 'Dagannoth Rex', 'Dagannoth Prime', 'Dagannoth Supreme', 'Chaos Elemental', 'Crazy archaeologist', 'Chaos Fanatic', 'Scorpia', 'Kraken', 'Thermonuclear smoke devil', 'Abyssal Sire', 'Cerberus', 'Alchemical Hydra', 'Vorkath', 'Zulrah', 'General Graardor', "K'ril Tsutsaroth", 'Commander Zilyana', "Kree'arra", 'Corporeal Beast', 'Phantom Muspah', 'Duke Sucellus', 'The Leviathan', 'Vardorvis', 'The Whisperer', 'Tormented Demon', 'Araxxor', 'Amoxliatl', 'The Hueycoatl', 'Callisto', 'Artio', "Vet'ion", "Calvar'ion", 'Venenatis', 'Spindel', 'Skotizo', 'Hespori', 'Nex', 'The Nightmare'];
// ---------- PK builds ----------
const BUILDS = { auto: { n: 'My character', def: null }, pure: { n: 'Pure (1 Defence)', def: 1 }, zerk: { n: 'Zerker (45 Defence)', def: 45 }, med: { n: 'Med level (70 Defence)', def: 70 }, main: { n: 'Main (my own Defence)', def: null } };
const PK_TARGET = { n: 'Typical opponent', def: 75, mag: 75, d: [110, 110, 110, 40, 110, 110, 110], a: [] };
// ---------- Ammo tiers ----------
const ARROW_T = { bronze: 1, iron: 2, steel: 3, mithril: 4, adamant: 5, rune: 6, amethyst: 7, dragon: 8 };
const BOLT_T = { bronze: 1, blurite: 2, iron: 2, steel: 3, mithril: 4, adamant: 5, runite: 6, dragon: 7 };
function bowMax(n) {
  n = n.toLowerCase();
  if (/twisted bow|dark bow/.test(n)) return 8;
  if (/magic (short|long)bow/.test(n)) return 7;
  if (/yew/.test(n)) return 6; if (/maple/.test(n)) return 5; if (/willow/.test(n)) return 4; if (/oak/.test(n)) return 3;
  if (/^(shortbow|longbow)/.test(n)) return 2;
  return 0; // crystal bows, webweaver, etc. need no ammo (or aren't supported)
}
function xbowMax(n) {
  n = n.toLowerCase();
  if (/dragon hunter crossbow|armadyl crossbow|zaryte crossbow|dragon crossbow/.test(n)) return 7;
  if (/rune crossbow/.test(n)) return 6; if (/adamant crossbow/.test(n)) return 5; if (/mithril crossbow/.test(n)) return 4;
  if (/steel crossbow/.test(n)) return 3; if (/iron crossbow|blurite crossbow/.test(n)) return 2; if (/bronze crossbow/.test(n)) return 1;
  return 0;
}
const ammoTier = (n, table) => { const k = n.toLowerCase().split(' ')[0]; return table[k] || 0; };
const isArrow = n => / arrow(s)?$/i.test(n) && !/ogre|broad|training|ice arrows|fire arrows/i.test(n);
const isBolt = n => / bolts( \(e\))?$/i.test(n) && !/broad|kebbit|bone|grapple|mith grapple|barbed/i.test(n);
const isDart = n => / dart$/i.test(n);

// ---------- State ----------
const ST = { started: new Set(), unv: false, mode: 'train', budget: '50m', style: 'auto', skill: 'Strength', boss: 'Vorkath', build: 'auto', off: new Set(), ban: new Set(), own: new Set(), rsn: '', lv: null, done: new Set(), src: '' };
let GEAR = null, MONS = null, PRICE = {}, ready = false;
const S = { get(k, d) { try { const v = localStorage.getItem('gp_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem('gp_' + k, JSON.stringify(v)); } catch { } } };
const parseGp = s => { s = String(s).toLowerCase().replace(/[, gp]/g, ''); const m = s.match(/^([\d.]+)([kmb]?)$/); return m ? +m[1] * ({ k: 1e3, m: 1e6, b: 1e9 }[m[2]] || 1) : 0; };

// ---------- Combat math (standard OSRS formulas) ----------
const hitChance = (a, d) => a > d ? 1 - (d + 2) / (2 * (a + 1)) : a / (2 * (d + 1));
function sumBonus(set) { const o = [0, 0, 0, 0, 0], b = [0, 0, 0, 0]; for (const it of set) { if (!it) continue; for (let i = 0; i < 5; i++) o[i] += it.o[i]; for (let i = 0; i < 4; i++) b[i] += it.b[i]; } return { o, b }; }
function tbow(m) { m = Math.min(250, m); const acc = Math.min(140, 140 + Math.floor((3 * m - 10) / 100) - Math.floor(Math.pow(3 * m / 10 - 100, 2) / 100)); const dmg = Math.min(250, 250 + Math.floor((3 * m - 14) / 100) - Math.floor(Math.pow(3 * m / 10 - 140, 2) / 100)); return [acc / 100, dmg / 100]; }
const SPELLS_STD = [[95, 24, 'Fire Surge'], [75, 20, 'Fire Wave'], [59, 16, 'Fire Blast'], [35, 12, 'Fire Bolt'], [13, 8, 'Fire Strike'], [1, 2, 'Wind Strike']];
const SPELLS_ANC = [[94, 30, 'Ice Barrage'], [82, 26, 'Ice Blitz'], [70, 22, 'Ice Burst'], [58, 18, 'Ice Rush']];
function poweredBase(n, mag) {
  n = n.toLowerCase(); const t = Math.floor(mag / 3);
  if (n.startsWith("tumeken's shadow")) return t + 1;
  if (n.startsWith('sanguinesti staff')) return t - 1;
  if (n.startsWith('trident of the swamp')) return t - 2;
  if (n.startsWith('trident of the seas')) return t - 5;
  if (n.startsWith("thammaron's sceptre")) return t - 8;   // Wiki: floor(Magic/3) - 8
  if (n.startsWith('accursed sceptre')) return t - 6;       // Wiki: floor(Magic/3) - 6
  return null;
}
// returns {dps, max, acc, style, detail}
// ---------- Potions and prayers (all numbers from the OSRS Wiki, December 2026) ----------
// Prayers: [name, Prayer level, {a: accuracy mult, s: strength mult, md: magic damage %}, drain effect, {def: Defence needed, unl: unlock key}]
const PRAYERS = {
  melee: [['Piety', 70, { a: 1.20, s: 1.23 }, 24, { def: 70, unl: 'kw' }], ['Chivalry', 60, { a: 1.15, s: 1.18 }, 12, { def: 65, unl: 'kw' }],
    ['Ultimate Strength + Incredible Reflexes', 34, { a: 1.15, s: 1.15 }, 24], ['Superhuman Strength + Improved Reflexes', 16, { a: 1.10, s: 1.10 }, 12], ['Burst of Strength + Clarity of Thought', 7, { a: 1.05, s: 1.05 }, 2]],
  ranged: [['Rigour', 74, { a: 1.20, s: 1.23 }, 24, { def: 70, unl: 'rigour' }], ['Deadeye', 62, { a: 1.18, s: 1.18 }, 12, { unl: 'deadeye' }], ['Eagle Eye', 44, { a: 1.15, s: 1.15 }, 12], ['Hawk Eye', 26, { a: 1.10, s: 1.10 }, 6], ['Sharp Eye', 8, { a: 1.05, s: 1.05 }, 1]],
  magic: [['Augury', 77, { a: 1.25, md: 4 }, 24, { def: 70, unl: 'augury' }], ['Mystic Vigour', 63, { a: 1.18, md: 3 }, 12, { unl: 'vigour' }], ['Mystic Might', 45, { a: 1.15, md: 2 }, 12], ['Mystic Lore', 27, { a: 1.10, md: 1 }, 6], ['Mystic Will', 9, { a: 1.05, md: 0 }, 1]] };
const UNLOCKS = [['rigour', 'Rigour (dexterous scroll)'], ['deadeye', 'Deadeye (Royal Titans scroll)'], ['augury', 'Augury (arcane scroll)'], ['vigour', 'Mystic Vigour (Royal Titans scroll)'], ['kw', 'Piety and Chivalry (Knight Waves)'], ['heart', 'Imbued heart'], ['sheart', 'Saturated heart']];
const unl = () => S.get('gp_unl', {});
function bestPrayer(style, lv) {
  const U = unl();
  return (PRAYERS[style] || []).find(([, pl, , , req]) => lv.Prayer >= pl && (!req || ((!req.def || lv.Defence >= req.def) && (!req.unl || U[req.unl])))) || null;
}
function bestPotion(style, lv) {
  const U = unl();
  if (style === 'melee') return { n: 'Super combat potion(4)', add: { Attack: 5 + Math.floor(lv.Attack * .15), Strength: 5 + Math.floor(lv.Strength * .15) }, main: 'Strength' };
  if (style === 'ranged') return { n: 'Ranging potion(4)', add: { Ranged: 4 + Math.floor(lv.Ranged * .1) }, main: 'Ranged' };
  const opts = [{ n: 'Magic potion(4)', add: { Magic: 4 }, main: 'Magic' }];
  if (U.heart) opts.push({ n: 'Imbued heart', add: { Magic: 1 + Math.floor(lv.Magic * .1) }, main: 'Magic', free: true });
  if (U.sheart) opts.push({ n: 'Saturated heart', add: { Magic: 4 + Math.floor(lv.Magic * .1) }, main: 'Magic', free: true });
  return opts.sort((a, b) => b.add.Magic - a.add.Magic)[0];
}
// The boost object evalSet uses. Off = identity.
function boostFor(style, lv) {
  const usePot = ST.pot !== false, usePray = ST.pray !== false;
  const pot = usePot ? bestPotion(style, lv) : null, pr = usePray ? bestPrayer(style, lv) : null;
  return { pot, pr, add: (pot && pot.add) || {}, a: pr ? pr[2].a : 1, s: pr ? (pr[2].s || 1) : 1, md: pr ? (pr[2].md || 0) : 0 };
}
const NOBOOST = { add: {}, a: 1, s: 1, md: 0 };
function itemPrice(name) { const m = A().map().find(x => x.name === name), l = m && A().LAT()[m.id]; return l ? (l.high || l.low || 0) : 0; }
function boostCostHtml(B, lv, set, style, plainDps, dps) {
  if (!B.pot && !B.pr) return '<p style="font-size:14px;margin:6px 0 0">No potion or prayer. Tick them above to see the boosted numbers.</p>';
  const lines = [];
  if (B.pot) {
    const k = B.pot.main, amt = B.pot.add[k];
    if (B.pot.free) lines.push('<b>' + esc(B.pot.n) + '</b>: ' + k + ' ' + lv[k] + ' → ' + (lv[k] + amt) + ' (no cost; ' + (B.pot.n === 'Imbued heart' ? '7' : '5') + '-minute cooldown)');
    else { const mins = Math.max(2, Math.ceil(amt / 2)), doses = 60 / mins, price = itemPrice(B.pot.n), div = B.pot.n.replace(/^(Super combat|Ranging|Magic) potion/, (m, a) => 'Divine ' + (a === 'Super combat' ? 'super combat' : a.toLowerCase()) + ' potion'), dprice = itemPrice(div);
      lines.push('<b>' + esc(B.pot.n.replace('(4)', '')) + '</b>: ' + k + ' ' + lv[k] + ' → ' + (lv[k] + amt) + (B.pot.add.Attack && k === 'Strength' ? ', Attack ' + lv.Attack + ' → ' + (lv.Attack + B.pot.add.Attack) : '') +
        '. Re-sip about every ' + mins + ' min as it wears off (1 level a minute): ~' + (doses / 4).toFixed(1) + ' potions/hour' + (price ? ' ≈ ' + fmt(price * doses / 4) + '/hour' : '') + '.' +
        (dprice ? ' <span style="color:var(--mut)">Divine version: no wear-off for 5 minutes, 3 potions/hour ≈ ' + fmt(dprice * 3) + '/hour.</span>' : '')); }
  }
  if (B.pr) {
    const bonus = SLOTS.reduce((a, s) => a + ((set[s] && set[s].b && set[s].b[3]) || 0), 0), res = 2 * bonus + 60, perHour = 6000 * B.pr[3] / res, restore = Math.floor(lv.Prayer / 4) + 7, pots = perHour / restore / 4, pp = itemPrice('Prayer potion(4)');
    lines.push('<b>' + esc(B.pr[0]) + '</b>: drains about ' + Math.round(perHour) + ' Prayer points an hour with this gear (+' + bonus + ' prayer bonus) = ~' + pots.toFixed(1) + ' prayer potions/hour' + (pp ? ' ≈ ' + fmt(pp * pots) + '/hour' : '') + '.');
  }
  const gain = plainDps > 0 ? Math.round((dps / plainDps - 1) * 100) : 0;
  return '<ul style="margin:6px 0 0;padding-left:20px;font-size:14px;line-height:1.6">' + lines.map(l => '<li>' + l + '</li>').join('') + '</ul><p style="font-size:14px;margin:6px 0 0">Without them: <b>' + plainDps.toFixed(2) + '</b> damage per second, so boosts add about <b class="up">' + gain + '%</b>.</p>';
}
function boostPanel(B, lv, set, style, plainDps, dps) {
  const U = unl();
  const locked = (PRAYERS[style] || []).filter(([, pl, , , req]) => req && req.unl && !U[req.unl] && lv.Prayer >= pl && (!req.def || lv.Defence >= req.def)).map(p => p[0]);
  return '<div class="card" style="margin-top:12px"><div style="display:flex;gap:16px;flex-wrap:wrap;align-items:center"><b>Potions and prayer</b>' +
    '<label style="flex-direction:row;align-items:center;gap:6px;font-weight:400"><input type="checkbox" data-gpboost="pot" style="width:18px;height:18px;min-height:0"' + (ST.pot !== false ? ' checked' : '') + '> Use a potion</label>' +
    '<label style="flex-direction:row;align-items:center;gap:6px;font-weight:400"><input type="checkbox" data-gpboost="pray" style="width:18px;height:18px;min-height:0"' + (ST.pray !== false ? ' checked' : '') + '> Use a prayer</label></div>' +
    boostCostHtml(B, lv, set, style, plainDps, dps) +
    (locked.length ? '<p style="font-size:13px;color:var(--mut);margin:6px 0 0">Your levels also allow ' + locked.map(esc).join(' and ') + ' once unlocked. Tick it below if you have it.</p>' : '') +
    '<details style="margin-top:6px"><summary style="cursor:pointer;font-size:14px">Prayers and items I\'ve unlocked</summary><div class="chips" style="margin-top:6px">' + UNLOCKS.map(([k, l]) => '<label style="flex-direction:row;align-items:center;gap:6px;font-weight:400;font-size:14px"><input type="checkbox" data-gpunl="' + k + '" style="width:18px;height:18px;min-height:0"' + (U[k] ? ' checked' : '') + '> ' + esc(l) + '</label>').join('') + '</div></details></div>';
}

function evalSet(items, lv, tgt, ctx) {
  const B = ctx.boost || NOBOOST, add = B.add || {};
  const w = items.weapon; if (!w) return { dps: 0, max: 0, acc: 0 };
  const list = SLOTS.map(s => items[s]).filter(Boolean);
  const { o, b } = sumBonus(list);
  const isDrag = tgt.a && tgt.a.includes('dragon'), isDemon = tgt.a && tgt.a.includes('demon');
  if (MELEE.has(w.c) && ctx.style !== 'magic' || ctx.style === 'melee') {
    const st = ctx.stance || 'aggressive';
    const effStr = Math.floor((lv.Strength + (add.Strength || 0)) * B.s) + 8 + (st === 'aggressive' ? 3 : 0), effAtk = Math.floor((lv.Attack + (add.Attack || 0)) * B.a) + 8 + (st === 'accurate' ? 3 : 0);
    let accM = 1, dmgM = 1;
    if (isDrag && /dragon hunter lance/i.test(w.n)) { accM = dmgM = 1.2; }
    if (isDemon && /^arclight/i.test(w.n)) { accM = dmgM = 1.7; }
    if (ctx.wild && /^(viggora's chainmace|ursine chainmace)/i.test(w.n)) { accM *= 1.5; dmgM *= 1.5; }   // revenant weapon, Wilderness only
    const max = Math.floor(Math.floor((effStr * (b[0] + 64) + 320) / 640) * dmgM);
    let best = { dps: 0 };
    for (let t = 0; t < 3; t++) {
      const ar = Math.floor(effAtk * (o[t] + 64) * accM), dr = (tgt.def + 9) * (tgt.d[t] + 64), h = hitChance(ar, dr);
      const dps = h * (max / 2) / ((w.sp || 4) * 0.6);
      if (dps > best.dps) best = { dps, max, acc: h, style: ['Stab', 'Slash', 'Crush'][t] };
    }
    return best;
  }
  if (RANGED.has(w.c)) {
    const rl = lv.Ranged + (add.Ranged || 0), effR = Math.floor(rl * B.s) + 8, effRA = Math.floor(rl * B.a) + 8, n = w.n.toLowerCase();
    let rs = b[1], kind = 4; // light
    if (w.c === 'Bow') { kind = 5; const a = items.ammo; if (bowMax(w.n) && !(a && isArrow(a.n))) return { dps: 0, max: 0, acc: 0, need: 'arrows' }; }
    if (w.c === 'Crossbow') { kind = 6; const a = items.ammo; if (!(a && isBolt(a.n))) return { dps: 0, max: 0, acc: 0, need: 'bolts' }; }
    if (/blowpipe/.test(n)) { const a = items.ammo; if (!(a && isDart(a.n))) return { dps: 0, max: 0, acc: 0, need: 'darts' }; }
    let accM = 1, dmgM = 1;
    if (/^twisted bow/.test(n)) { [accM, dmgM] = tbow(Math.max(tgt.mag || 0, tgt.mo || 0)); }
    if (isDrag && /dragon hunter crossbow/.test(n)) { accM = 1.3; dmgM = 1.25; }
    if (ctx.wild && /^(craw's bow|webweaver bow)/.test(n)) { accM *= 1.5; dmgM *= 1.5; }   // revenant weapon, Wilderness only (Wiki)
    const max = Math.floor(Math.floor((effR * (rs + 64) + 320) / 640) * dmgM);
    const ar = Math.floor(effRA * (o[4] + 64) * accM), dr = (tgt.def + 9) * (tgt.d[kind] + 64), h = hitChance(ar, dr);
    const sp = Math.max(1, (w.sp || 5) - 1); // rapid
    return { dps: h * (max / 2) / (sp * 0.6), max, acc: h, style: 'Ranged (rapid)' };
  }
  if (MAGIC.has(w.c)) {
    const ml = lv.Magic + (add.Magic || 0);
    let base = poweredBase(w.n, ml), spell = 'Powered staff', sp = w.sp || 4, magB = o[3], dmgPct = b[2] / 10 + (B.md || 0);
    if (/^tumeken's shadow/i.test(w.n)) { magB = o[3] * 3; dmgPct = Math.min(100, dmgPct * 3); }
    if (base == null) {
      if (w.c === 'Powered Staff') return { dps: 0, max: 0, acc: 0 };
      const book = ctx.ancients ? SPELLS_ANC.concat(SPELLS_STD) : SPELLS_STD;
      const s = book.filter(x => lv.Magic >= x[0]).sort((a, c) => c[1] - a[1])[0];
      if (!s) return { dps: 0, max: 0, acc: 0 }; base = s[1]; spell = s[2]; sp = 5;
    }
    const max = Math.floor(base * (1 + dmgPct / 100));
    const ar = (Math.floor(ml * B.a) + 9) * (magB + 64), dr = (tgt.mag + 9) * (tgt.d[3] + 64), h = hitChance(ar, dr);
    return { dps: h * (max / 2) / (sp * 0.6), max, acc: h, style: spell };
  }
  return { dps: 0, max: 0, acc: 0 };
}

// ---------- Candidate items ----------
function meets(it, lv, done) {
  if (it.q) { const star = it.q.endsWith('*'), q = it.q.replace('*', ''); if (!done.has(q) && !(star && ST.started.has(q))) return false; }
  if (it.r) for (const [k, v] of Object.entries(it.r)) { const key = k[0].toUpperCase() + k.slice(1); if (lv[key] != null && lv[key] < v) return false; }
  return true;
}
const owns = id => ST.own.has(id) || (ST.auto && ST.auto.has(id));   // ticked by you, or seen worn/in your bank by our RuneLite plugin
function priceOf(it) { if (owns(it.id)) return 0; const b = qBuy(it); if (b) return b.cost(); return PRICE[it.id] || 0; }
function buildCands(lv, done, style, defCap) {
  const by = {}; for (const s of SLOTS) by[s] = [];
  for (const it of GEAR) {
    if (!PRICE[it.id] && !owns(it.id) && !qBuy(it)) continue;   // on the GE, owned, or unlocked by a quest you've done
    if (it.v === 'Broken' || it.v === 'Locked') continue;
    if (ST.ban.has(it.id)) continue;
    if (!meets(qBuy(it) && qBuy(it).r ? { ...it, r: qBuy(it).r } : it, lv, done)) continue;
    if (it.ru && !ST.unv && !owns(it.id)) continue;
    if (it.v === 'Uncharged') continue;                                   // uncharged weapons can't attack            // requirements unknown: only when the user allows it
    if (defCap != null && it.r && it.r.defence > defCap) continue;
    const sum = it.o.reduce((a, c) => a + Math.abs(c), 0) + it.b.reduce((a, c) => a + Math.abs(c), 0) + it.d.reduce((a, c) => a + Math.abs(c), 0);
    if (!sum && it.s !== 'weapon') continue;
    if (it.s === 'weapon') {
      const ok = style === 'melee' ? MELEE.has(it.c) : style === 'ranged' ? RANGED.has(it.c) && !/chinchompa/i.test(it.n) && !/ballista/i.test(it.n) : MAGIC.has(it.c);
      if (!ok) continue;
      if (style === 'ranged' && it.c === 'Thrown' && /blowpipe/i.test(it.n) && !/^toxic blowpipe/i.test(it.n)) continue;
    }
    by[it.s].push(it);
  }
  // keep one entry per item id (cheapest version), then prune: drop items no better than a cheaper item on the stats this style cares about
  const rel = style === 'melee' ? it => [it.b[0], Math.max(it.o[0], it.o[1], it.o[2])] : style === 'ranged' ? it => [it.b[1], it.o[4]] : it => [it.b[2], it.o[3]];
  for (const s of SLOTS) {
    const seen = new Map(); for (const it of by[s]) { const k = it.id; if (!seen.has(k)) seen.set(k, it); }
    let arr = [...seen.values()].sort((a, c) => priceOf(a) - priceOf(c));
    if (s !== 'weapon' && s !== 'ammo') {
      const keep = []; for (const it of arr) { const r = rel(it); if (!keep.some(k => { const q = rel(k); return q[0] >= r[0] && q[1] >= r[1]; })) keep.push(it); }
      arr = keep;
    }
    by[s] = arr;
  }
  return by;
}

// ---------- Optimizer ----------
function optimize(lv, done, tgt, ctx) {
  const budget = ctx.budget, style = ctx.style;
  const cands = buildCands(lv, done, style, ctx.defCap);
  let weapons = cands.weapon.filter(w => priceOf(w) <= budget);
  weapons = weapons.map(w => {
    const it = { weapon: w };
    if (style === 'ranged' && !ST.off.has('ammo')) { const a = bestAmmo(w, cands.ammo, budget - priceOf(w)); if (a) it.ammo = a; }
    return { w, solo: evalSet(it, lv, tgt, ctx).dps };
  }).filter(x => x.solo > 0).sort((a, c) => c.solo - a.solo);
  const pool = [...weapons.slice(0, 14), ...weapons.slice(14).sort((a, c) => priceOf(a.w) - priceOf(c.w)).slice(0, 4)];
  let best = null;
  for (const { w } of pool) {
    const set = { weapon: w }; let left = budget - priceOf(w);
    if (style === 'ranged' && !ST.off.has('ammo')) { const a = bestAmmo(w, cands.ammo, left); if (a) { set.ammo = a; left -= priceOf(a) * 500; } }
    const slots = SLOTS.filter(s => s !== 'weapon' && s !== 'ammo' && !ST.off.has(s) && !(s === 'shield' && w.th));   // ammo is matched to the weapon by bestAmmo
    let cur = evalSet(set, lv, tgt, ctx).dps;
    for (let pass = 0; pass < 2; pass++) {
      for (let guard = 0; guard < 40; guard++) {
        let pick = null;
        for (const s of slots) {
          const old = set[s], oldP = old ? priceOf(old) : 0;
          for (const it of cands[s]) {
            const dp = priceOf(it) - oldP; if (dp > left) break;
            if (it === old) continue;
            set[s] = it; const v = evalSet(set, lv, tgt, ctx).dps; set[s] = old;
            const gain = v - cur; if (gain <= 1e-9) continue;
            const score = pass === 0 ? gain / Math.max(dp, 1000) : gain;
            if (!pick || score > pick.score) pick = { s, it, v, dp, score };
          }
        }
        if (!pick) break;
        set[pick.s] = pick.it; left -= pick.dp; cur = pick.v;
      }
    }
    const cost = SLOTS.reduce((a, s) => a + (set[s] ? priceOf(set[s]) : 0), 0);
    if (!best || cur > best.dps + 1e-9 || (Math.abs(cur - best.dps) < 1e-9 && cost < best.cost)) best = { set: { ...set }, dps: cur, cost };
  }
  if (!best) return null;
  if (style === 'ranged' && !ST.off.has('cape')) best = preferSaver(best, lv, done, tgt, ctx);
  best.res = evalSet(best.set, lv, tgt, ctx);
  return best;
}
function bestAmmo(w, ammo, left) {
  const n = w.n.toLowerCase();
  let ok;
  if (w.c === 'Bow') { const mx = bowMax(w.n); if (!mx) return null; ok = a => isArrow(a.n) && ammoTier(a.n, ARROW_T) && ammoTier(a.n, ARROW_T) <= mx; }
  else if (w.c === 'Crossbow') { const mx = xbowMax(w.n); if (!mx) return null; ok = a => isBolt(a.n) && ammoTier(a.n, BOLT_T) && ammoTier(a.n, BOLT_T) <= mx; }
  else if (/blowpipe/.test(n)) { ok = a => isDart(a.n); const darts = GEAR.filter(x => isDart(x.n) && PRICE[x.id] && !ST.ban.has(x.id) && meets(x, ST.lv, ST.done)); return darts.filter(d => priceOf(d) * 500 <= left).sort((a, c) => c.b[1] - a.b[1])[0] || null; }
  else return null;
  // ammo is priced per arrow/bolt; plan for a stack of 500
  return ammo.filter(a => ok(a) && priceOf(a) * 500 <= left).sort((a, c) => c.b[1] - a.b[1] || priceOf(a) - priceOf(c))[0] || null;
}

// ---------- Ammo use (OSRS Wiki: Ava's device, Toxic blowpipe) ----------
// Share of fired ammo returned to you. 20% always breaks; the attractor also drops 20% and the accumulator 8% on the floor (counted as lost).
const AMMO_SAVE = { 10498: 0.60, 10499: 0.72, 22109: 0.80 };
const METAL_TORSO = /platebody|chainbody|brassard|^ahrim's robetop/i, TORSO_OK = /\((g|t|h[1-5])\)|^ancient|^armadyl|^bandos|^dragonstone|^obsidian|^gilded|^white/i;
const metalBody = b => !!(b && METAL_TORSO.test(b.n) && !TORSO_OK.test(b.n));   // metal torsos stop Ava's devices working
function ammoUse(set) {
  const w = set.weapon; if (!w) return null;
  const bp = /blowpipe/i.test(w.n), unit = bp || w.c === 'Bow' || w.c === 'Crossbow' ? set.ammo : (w.c === 'Thrown' ? w : null);
  if (!unit) return null;                                            // crystal bows, bowfa and powered weapons use no ammo
  const shots = 3600 / (Math.max(1, (w.sp || 5) - 1) * 0.6), dev = set.cape && AMMO_SAVE[set.cape.id] ? set.cape : null, blocked = !!dev && metalBody(set.body);
  const save = dev && !blocked ? AMMO_SAVE[dev.id] : 0, price = PRICE[unit.id] || 0, used = shots * (1 - save);
  const scales = bp ? shots * 2 / 3 : 0, scaleP = PRICE[12934] || 0;
  return { shots, save, used, unit, price, cost: used * price + scales * scaleP, ammoCost: used * price, full: shots * price, scales, scaleCost: scales * scaleP, dev, blocked };
}
// Ava's devices you can use: owned, or bought from Ava after Animal Magnetism
function savers(lv, done) { return GEAR.filter(it => AMMO_SAVE[it.id] && !ST.ban.has(it.id) && (owns(it.id) || qBuy(it) || PRICE[it.id]) && meets(it, lv, done)).sort((a, c) => AMMO_SAVE[c.id] - AMMO_SAVE[a.id]); }
// Swap the cape for an Ava's device when it costs under 3% damage: the ammo it saves is worth far more than a point of ranged attack
function preferSaver(best, lv, done, tgt, ctx) {
  const u = ammoUse(best.set); if (!u || u.save > 0) return best;
  for (const dev of savers(lv, done)) {
    const old = best.set.cape, set = { ...best.set, cape: dev }, extra = priceOf(dev) - (old ? priceOf(old) : 0);
    if (best.cost + extra > ctx.budget) continue;
    const v = evalSet(set, lv, tgt, ctx).dps, u2 = ammoUse(set);
    if (!u2 || !u2.save || v < best.dps * 0.97) continue;
    return { set, dps: v, cost: best.cost + extra, swapped: { from: old, saved: u.cost - u2.cost } };
  }
  return best;
}
// ---------- Upkeep: items that degrade (OSRS Wiki item pages) ----------
// Barrows: 1,000 points over 15 combat hours, NPC repair 60/90/80/100 gp per point (helm/body/legs/weapon).
// Moon armour (Blood, Blue, Eclipse helm/chestplate/tassets): 3,000 charges over 45 combat hours, NPC repair 1.5M from broken.
// Armour-stand repair (POH) costs NPC price × (1 − Smithing/200).
const BARROWS = /^(ahrim|dharok|guthan|karil|torag|verac)'s /i, MOON_ARM = /^(blood|blue|eclipse) moon (helm|chestplate|tassets)/i;
function upkeep(it) {
  if (!it) return null; const smith = (ST.lv && ST.lv.Smithing) || 1, disc = 1 - smith / 200;
  if (MOON_ARM.test(it.n)) return { hrs: 45, npc: 1500000, stand: Math.round(1500000 * disc) };
  if (BARROWS.test(it.n)) { const r = { head: 60, body: 90, legs: 80, weapon: 100 }[it.s]; if (r) return { hrs: 15, npc: r * 1000, stand: Math.round(r * 1000 * disc) }; }
  return null;
}
function upkeepNote(it) {
  if (/blowpipe/i.test(it.n)) return ' · <span class="dn">uses Zulrah\'s scales and darts as it fires (see running cost)</span>';
  const u = upkeep(it); if (!u) return '';
  return ' · <span class="dn">degrades: repair ' + fmt(u.stand) + ' every ' + u.hrs + ' combat hours (~' + fmt(u.stand / u.hrs) + '/hour)</span>';
}
// Cheaper ammo that still hits nearly as hard (running cost matters more than a point of damage on small budgets)
function ammoAlts(set, tgt, ctx) {
  const u = ammoUse(set); if (!u || !u.price) return [];
  const w = set.weapon, thrown = u.unit === w, slot = thrown ? 'weapon' : 'ammo', base = evalSet(set, ST.lv, tgt, ctx).dps;
  const fam = n => n.toLowerCase().replace(/\s*\((p\+*|kp|e)\)$/, '').split(' ').slice(1).join(' ');
  let ok;
  if (thrown) ok = x => x.s === 'weapon' && x.c === w.c && !/blowpipe/i.test(x.n) && fam(x.n) === fam(w.n);
  else if (/blowpipe/i.test(w.n)) ok = x => isDart(x.n);   // blowpipe darts are listed as thrown weapons
  else if (w.c === 'Bow') ok = x => x.s === 'ammo' && isArrow(x.n) && ammoTier(x.n, ARROW_T) && ammoTier(x.n, ARROW_T) <= bowMax(w.n);
  else if (w.c === 'Crossbow') ok = x => x.s === 'ammo' && isBolt(x.n) && ammoTier(x.n, BOLT_T) && ammoTier(x.n, BOLT_T) <= xbowMax(w.n);
  else return [];
  const seen = new Map();
  const baseN = n => n.toLowerCase().replace(/\s*\((p\+*|kp)\)$/, '');
  for (const x of GEAR) { if (!ok(x) || baseN(x.n) === baseN(u.unit.n) || !PRICE[x.id] || PRICE[x.id] >= u.price || ST.ban.has(x.id) || !meets(x, ST.lv, ST.done)) continue;
    const s2 = { ...set, [slot]: x }, d = evalSet(s2, ST.lv, tgt, ctx).dps, u2 = ammoUse(s2); if (!u2 || d < base * 0.8) continue;
    const k = x.n.replace(/\s*\((p\+*|kp)\)$/, ''), cur = seen.get(k); if (!cur || u2.cost < cur.cost) seen.set(k, { it: x, dps: d, pct: d / base - 1, cost: u2.cost }); }
  const all = [...seen.values()];
  return all.filter(a => !all.some(b => b !== a && b.dps >= a.dps && b.cost <= a.cost)).sort((a, c) => c.dps - a.dps).slice(0, 2);   // drop options that are both weaker and pricier
}
function ammoHtml(set, swapped, tgt, ctx) {
  const u = ammoUse(set);
  if (!u || !u.price) { const reps = SLOTS.map(sl => set[sl] && upkeep(set[sl]) ? { it: set[sl], u: upkeep(set[sl]) } : null).filter(Boolean); if (!reps.length) return '';
    return '<div class="card" style="margin-top:12px"><b>Running cost:</b> about <b>' + fmt(reps.reduce((a, x) => a + x.u.stand / x.u.hrs, 0)) + '/hour</b> in repairs before potions and prayer: ' + reps.map(x => esc(x.it.n) + ' ≈ ' + fmt(x.u.stand / x.u.hrs) + '/hour').join(' · ') + '.</div>'; }
  const n = esc(u.unit.n), per = x => Math.round(x).toLocaleString();
  const reps = SLOTS.map(sl => set[sl] && upkeep(set[sl]) ? { it: set[sl], u: upkeep(set[sl]) } : null).filter(Boolean), repHr = reps.reduce((a, x) => a + x.u.stand / x.u.hrs, 0);
  let h = '<div class="card" style="margin-top:12px"><b>Running cost:</b> about <b>' + fmt(u.cost + repHr) + '/hour</b> before potions and prayer.<br><b>Ammo:</b> about <b>' + per(u.used) + ' ' + n + 's ≈ ' + fmt(u.ammoCost) + '</b>';
  if (u.scales) h += ' plus ~' + per(u.scales) + " Zulrah's scales ≈ " + fmt(u.scaleCost);
  h += ' (' + per(u.shots) + ' shots an hour on rapid).';
  if (u.save) h += '<br><small style="color:var(--mut)">' + esc(u.dev.n) + ' returns ' + Math.round(u.save * 100) + '% of your ' + n + 's, saving about <b>' + fmt(u.full - u.ammoCost) + '/hour</b> versus no Ava\'s device.' + (u.dev.id === 10499 && !u.scales ? ' Another 8% drop under the target; pick them up to save more.' : '') + (swapped && swapped.from ? ' Picked over ' + esc(swapped.from.n) + ', which hits about the same but saves no ammo.' : '') + '</small>';
  else if (u.blocked) h += '<br><span class="warn">' + esc(u.dev.n) + ' does not work with a metal body (' + esc(set.body.n) + '). Swap the body to keep the ammo saving.</span>';
  else { const sv = savers(levelsFor(), ST.done)[0]; h += '<br><span class="warn">No Ava\'s device: every ' + n.replace(/s$/, '') + ' fired is used up.' + (sv ? ' ' + esc(sv.n) + ' would save about ' + fmt(u.full * AMMO_SAVE[sv.id]) + '/hour.' : ' Complete Animal Magnetism for Ava\'s accumulator (saves 72%).') + '</span>'; }
  if (reps.length) h += '<br><b>Repairs:</b> ' + reps.map(x => esc(x.it.n) + ' ≈ ' + fmt(x.u.stand / x.u.hrs) + '/hour').join(' · ') + ' <small style="color:var(--mut)">(armour stand in your house at Smithing ' + ((ST.lv && ST.lv.Smithing) || 1) + '; Bob in Lumbridge charges full price)</small>';
  const alts = tgt ? ammoAlts(set, tgt, ctx) : [];
  if (alts.length) h += '<br><small style="color:var(--mut)">Cheaper to run: ' + alts.map(a => esc(a.it.n) + ' ' + a.dps.toFixed(2) + ' dps (' + Math.round(a.pct * 100) + '%), about ' + fmt(a.cost) + '/hour').join(' · ') + '.</small>';
  return h + '</div>';
}

// ---------- Rendering ----------
const fmt = n => A().fmt(n), esc = s => A().esc(s), IMG = ic => A().IMG(ic);
function mon(name) { const all = MONS.filter(m => m.n === name && m.hp > 0); const bad = /challenge|hard|deadman|\bcm\b|corrupted|awakened|quest|slayer ii|echo/i; return all.find(m => /post-quest/i.test(m.v)) || all.find(m => !bad.test(m.v || '')) || all[0]; }
function styleFor() {
  if (ST.mode === 'train') return { Attack: 'melee', Strength: 'melee', Defence: 'melee', Ranged: 'ranged', Magic: 'magic' }[ST.skill];
  return ST.style === 'auto' ? null : ST.style;
}
function stance() { return ST.mode === 'train' ? ({ Attack: 'accurate', Strength: 'aggressive', Defence: 'defensive' }[ST.skill] || 'aggressive') : 'aggressive'; }
function levelsFor() {
  const lv = { ...ST.lv };
  if (ST.mode === 'pk' && BUILDS[ST.build].def != null) lv.Defence = Math.min(lv.Defence, BUILDS[ST.build].def);
  return lv;
}
function run() {
  if (!ready) return;
  const out = $('gp-out'); const budget = parseGp(ST.budget); if (!budget) { out.innerHTML = '<p>Enter a budget like 50m.</p>'; return; }
  const lv = levelsFor(), ancients = ST.done.has('Desert Treasure I');
  const defCap = ST.mode === 'pk' && BUILDS[ST.build].def != null ? BUILDS[ST.build].def : null;
  let tgt, label;
  if (ST.mode === 'boss') { tgt = mon(ST.boss); label = ST.boss; }
  else if (ST.mode === 'pk') { tgt = PK_TARGET; label = 'a typical opponent'; }
  else { tgt = mon(ST.trainOn || 'Sand Crab'); label = ST.trainOn || 'Sand Crab'; }
  if (!tgt) { out.innerHTML = '<p>Monster data not found.</p>'; return; }
  const styles = styleFor() ? [styleFor()] : ['melee', 'ranged', 'magic'];
  const wild = ST.mode === 'pk' || (ST.mode === 'boss' && WILD.has(ST.boss));
  const results = styles.map(st => ({ st, B: boostFor(st, lv), r: optimize(lv, ST.done, tgt, { budget, style: st, stance: stance(), ancients, defCap, wild, boost: boostFor(st, lv) }) })).filter(x => x.r && x.r.dps > 0).sort((a, c) => c.r.dps - a.r.dps);
  if (!results.length) { out.innerHTML = '<p>No gear fits this budget and these settings. Try a bigger budget or turn more slots back on.</p>'; return; }
  const top = results[0], r = top.r; LAST_SET = { ...r.set };
  const gearHtml = SLOTS.map(s => {
    const it = r.set[s];
    if (ST.off.has(s)) return '<div class="gp-slot off"><span class="gp-sn">' + SLOT_NAME[s] + '</span><span class="gp-none">Slot turned off</span></div>';
    if (s === 'shield' && r.set.weapon && r.set.weapon.th) return '<div class="gp-slot off"><span class="gp-sn">Shield</span><span class="gp-none">Two-handed weapon</span></div>';
    if (!it) return '<div class="gp-slot"><span class="gp-sn">' + SLOT_NAME[s] + '</span><span class="gp-none">Nothing here adds damage, skip it</span></div>';
    const m = A().byId(it.id) || {}, p = priceOf(it), ammo = s === 'ammo';
    return '<div class="gp-slot"><span class="gp-sn">' + SLOT_NAME[s] + '</span>' + (A().IMGD ? A().IMGD(it.n, m.icon || '') : '<img src="' + IMG(m.icon || '') + '" alt="">') + '<div class="gp-it"><a href="#" data-lkgo="' + it.id + '">' + esc(it.n) + '</a><small>' +
      (owns(it.id) ? 'You own this' : fmt(p * (ammo ? 500 : 1)) + (ammo ? ' for 500' : '')) + (CHG.has(it.id) ? ' · plus charges' : '') + (!owns(it.id) && SWING.has(it.id) ? ' · <span class="dn">price swinging today ' + fmt(SWING.get(it.id)[0]) + '–' + fmt(SWING.get(it.id)[1]) + ', planned at the high end</span>' : '') + upkeepNote(it) + (qBuy(it) ? ' · unlocked by ' + esc(qBuy(it).q) + ', buy from ' + esc(qBuy(it).where) : '') + (it.ru ? ' · <span class="dn">check level requirement</span>' : '') + (it.q ? ' · needs ' + esc(it.q) : '') + '</small></div>' +
      '<div class="gp-btns"><button class="alt" data-gpown="' + it.id + '" title="I already own this (counts as free)">' + (owns(it.id) ? '✓ Owned' : 'Own it') + '</button><button class="alt" data-gpban="' + it.id + '" title="Suggest something else">Swap</button></div></div>';
  }).join('');
  const revW = r.set.weapon && /^(viggora's|ursine|craw's|webweaver|thammaron's|accursed)/i.test(r.set.weapon.n);
  const cost = SLOTS.reduce((a, s) => a + (r.set[s] ? priceOf(r.set[s]) * (s === 'ammo' ? 500 : 1) : 0), 0);
  const res = r.res, kill = ST.mode === 'boss' && tgt.hp < 20000 ? tgt.hp / Math.max(res.dps, 1e-6) : null;
  const plain = evalSet(r.set, lv, tgt, { style: top.st, stance: stance(), ancients, wild }), boostHtml = boostPanel(top.B, lv, r.set, top.st, plain.dps || 0, res.dps);
  let extra = '';
  if (ST.mode === 'train') extra = trainHtml(r.set, lv, top.st);
  if (ST.mode === 'boss') extra = bossHtml(tgt, results, kill);
  if (ST.mode === 'pk') extra = pkHtml(r.set);
  if (ST.mode === 'boss' && kill && window.CP) setTimeout(() => fillGpHr(tgt, kill), 0);
  out.innerHTML = '<h2 style="margin-top:8px">Your setup</h2>' +
    '<div class="sum" style="margin-top:12px"><div><span>Gear cost</span><b>' + fmt(cost) + '</b><span>of ' + fmt(budget) + '</span></div>' +
    '<div><span>Style</span><b>' + ({ melee: 'Melee', ranged: 'Ranged', magic: 'Magic' })[top.st] + '</b><span>' + esc(res.style || '') + '</span></div>' +
    '<div><span>Max hit · accuracy</span><b>' + res.max + ' · ' + Math.round(res.acc * 100) + '%</b><span>vs ' + esc(label) + '</span></div>' +
    '<div><span>Damage per second</span><b class="p">' + res.dps.toFixed(2) + '</b>' + (kill ? '<span>~' + Math.round(kill) + 's per kill</span>' : '<span>' + (top.B.pot || top.B.pr ? 'with ' + [top.B.pot && top.B.pot.n.replace('(4)', ''), top.B.pr && top.B.pr[0]].filter(Boolean).map(esc).join(' + ') : 'no potion or prayer') + '</span>') + '</div></div>' + boostHtml +
    (revW ? '<p class="warn" style="margin-top:10px">' + esc(r.set.weapon.n) + ' is a Wilderness weapon: ' + (/sceptre/i.test(r.set.weapon.n) ? 'its built-in spell works anywhere but gets no Wilderness bonus' : '+50% accuracy and damage applies only in the Wilderness') + '. It needs revenant ether to attack (bought separately), and you risk it if you die there.</p>' : '') + '<div class="gp-grid">' + gearHtml + '</div>' + ammoHtml(r.set, r.swapped, tgt, { style: top.st, stance: stance(), ancients, wild, boost: top.B }) + extra +
    '<p class="ex" style="font-style:normal;font-size:13px;margin-top:12px">Prices are what you would pay to buy now: the highest of the latest GE trade and the 1-hour and 24-hour average buy prices (ammo priced for a stack of 500). Damage uses standard OSRS formulas with the potion and prayer shown above (untick them for base numbers); a few special effects are included (Twisted bow, dragon hunter weapons, Arclight). Untradeable items (fire cape, Barrows gloves, void) are not suggested; if you have them, they will beat some picks.</p>';
}
function trainHtml(set, lv, st) {
  const skill = ST.skill, cur = ST.lv[skill] || 1, xpNow = XP_TABLE[cur], xpNext = XP_TABLE[Math.min(cur + 1, 99)], xp99 = XP_TABLE[99];
  const per = st === 'magic' ? 2 : 4;
  const rows = SPOTS.map(sp => {
    const m = mon(sp.m); if (!m) return null;
    const r = evalSet(set, levelsFor(), m, { style: st, stance: stance(), ancients: ST.done.has('Desert Treasure I'), boost: boostFor(st, levelsFor()) });
    const locked = sp.q.filter(q => !ST.done.has(q)), fits = cur >= sp.lv[0] - 10 && cur <= sp.lv[1] + 10;
    const xph = r.dps * 3600 * per * 0.7 * (sp.xpm || 1);
    return { sp, m, r, locked, fits, xph };
  }).filter(Boolean).filter(x => x.fits && (!x.sp.only || x.sp.only.includes(st))).sort((a, c) => (a.locked.length - c.locked.length) || c.xph - a.xph);
  const hrs = (a, b) => { const x = rows.find(r => !r.locked.length); return x && x.xph > 0 ? ((b - a) / x.xph) : null; };
  const toNext = cur < 99 ? hrs(xpNow, xpNext) : null, to99 = cur < 99 ? hrs(xpNow, xp99) : null;
  const on = mon(ST.trainOn || 'Sand Crab'), onR = on ? evalSet(set, levelsFor(), on, { style: st, stance: stance(), ancients: ST.done.has('Desert Treasure I'), boost: boostFor(st, levelsFor()) }) : null, onSp = SPOTS.find(s => s.m === (ST.trainOn || 'Sand Crab'));
  const onXp = onR ? onR.dps * 3600 * per * 0.7 * ((onSp && onSp.xpm) || 1) : 0;
  return (onR ? '<div class="card" style="margin-top:12px"><b>On ' + esc(ST.trainOn || 'Sand Crab') + ':</b> about <b>' + fmt(onXp) + ' ' + esc(skill) + ' XP/hour</b> with this setup' + (onXp > 0 && cur < 99 ? ', so roughly <b>' + ((XP_TABLE[Math.min(cur + 1, 99)] - XP_TABLE[cur]) / onXp).toFixed(1) + ' hours</b> to level ' + (cur + 1) : '') + '.' + (onSp ? '<br><small style="color:var(--mut)">' + esc(onSp.where) + '. ' + esc(onSp.note) + '</small>' : '') + '</div>' : '') + '<h2>Where to train ' + esc(skill) + '</h2><p class="ex" style="font-style:normal">You are level ' + cur + '. ' + (toNext ? 'About <b>' + toNext.toFixed(1) + ' hours</b> to level ' + (cur + 1) + (to99 ? ' and <b>' + Math.round(to99) + ' hours</b> to 99' : '') + ' at the best spot below.' : '') + '</p>' +
    '<div class="scroll"><table class="bk"><thead><tr><th>Spot</th><th>Where</th><th>Your max hit</th><th>~XP/hour</th><th>Type</th><th>Notes</th></tr></thead><tbody>' +
    rows.slice(0, 7).map(x => '<tr><td><b>' + esc(x.sp.n) + '</b></td><td>' + esc(x.sp.where) + '</td><td>' + x.r.max + '</td><td>' + (x.locked.length ? '—' : fmt(x.xph)) + '</td><td>' + (x.sp.afk ? 'AFK' : 'Active') + '</td><td>' + (x.locked.length ? '<span class="dn">Needs ' + esc(x.locked.join(', ')) + '</span>' : esc(x.sp.note)) + '</td></tr>').join('') +
    '</tbody></table></div><p class="ex" style="font-style:normal;font-size:13px">XP/hour is an estimate at about 70% of theoretical damage (walking, banking, respawns). Combat XP: ' + per + ' per damage plus Hitpoints XP.</p>';
}
function bossHtml(tgt, results, kill) {
  const w = tgt.w ? 'Weak to ' + tgt.w.element + ' (' + tgt.w.severity + '%)' : '';
  const att = (tgt.a || []).length ? 'Counts as: ' + tgt.a.join(', ') : '';
  const kph = kill ? Math.floor(3600 / (kill + gapFor(ST.boss))) : 0;
  return '<h2>' + esc(tgt.n) + (tgt.v ? ' <small style="font:400 14px Inter">(' + esc(tgt.v) + ')</small>' : '') + '</h2><div class="kv sm" style="max-width:640px"><span>Combat level · Hitpoints</span><span>' + tgt.l + ' · ' + tgt.hp + '</span><span>Attacks with</span><span>' + esc((tgt.st || []).join(', ') || '–') + '</span><span>Max hit</span><span>' + esc(tgt.mh || '–') + '</span><span>Best style for this budget</span><span>' + results.map(x => ({ melee: 'Melee', ranged: 'Ranged', magic: 'Magic' })[x.st] + ' ' + x.r.dps.toFixed(2) + ' dps').join(' · ') + '</span>' + (kph ? '<span>Rough kills/hour</span><span>~' + kph + ' (allowing ' + (gapFor(ST.boss) >= 60 ? 'a minute' : gapFor(ST.boss) + ' seconds') + ' between kills)</span>' : '') + '</div>' +
    (w || att ? '<p class="ex" style="font-style:normal">' + esc([w, att].filter(Boolean).join(' · ')) + '</p>' : '') +
    '<div id="gp-gphr"></div>' +
    '<p class="ex" style="font-style:normal;font-size:13px">Gear is chosen for damage. For bosses that hit hard, add defence, food and the right protection prayer.</p>';
}
const gapFor = n => BOSSES.includes(n) ? 60 : 5;   // bosses: respawn/banking pause; normal monsters: next one is close by
async function fillGpHr(tgt, kill) {
  const el = $('gp-gphr'); if (!el) return;
  const v = await CP.lootPerKill(ST.boss); if (v == null) { el.innerHTML = '<p class="ex" style="font-style:normal">No drop table on record for this monster yet.</p>'; return; }
  const kph = 3600 / (kill + gapFor(ST.boss));
  const sup = CP.supplies ? await CP.supplies(ST.boss) : null, net = v * kph - (sup ? sup.cost : 0);
  el.innerHTML = '<div class="sum" style="margin-top:10px"><div><span>Loot per kill</span><b>' + fmt(v) + '</b><span>drop table at live prices</span></div><div><span>Supplies per hour</span><b class="dn">' + (sup ? '−' + fmt(sup.cost) : '—') + '</b><span>' + (sup ? 'from the Wiki money-making guide' + (sup.n > 1 ? 's' : '') : 'no Wiki guide lists them') + '</span></div><div><span>Your GP per hour after supplies</span><b class="p">' + (net < 0 ? '−' : '') + fmt(Math.abs(net)) + '</b><span>~' + Math.floor(kph) + ' kills/hour with this gear</span></div></div><p class="ex" style="font-style:normal;font-size:13px">Average drop value (instant-sell price after tax) × your kills per hour, allowing ' + (gapFor(ST.boss) >= 60 ? 'a minute' : gapFor(ST.boss) + ' seconds') + ' between kills. Supplies come from the Wiki money-making guide for this boss (its food, potions and ammo setup); the Running cost card above is for the gear shown here.</p>';
}
function detectBuild(lv) { const d = lv.Defence || 1, a = lv.Attack || 1, s = lv.Strength || 1; if (d <= 1) return 'Pure (1 Defence)'; if (d <= 45 && (a >= 60 || s >= 70)) return 'Zerker (' + d + ' Defence)'; if (d <= 75) return 'Med level (' + d + ' Defence)'; return 'Main (' + d + ' Defence)'; }
function pkHtml(set) {
  const items = SLOTS.map(s => set[s]).filter(Boolean).map(it => ({ n: it.n, v: (PRICE[it.id] || 0) * (it.s === 'ammo' ? 100 : 1) })).sort((a, c) => c.v - a.v);
  const tot = items.reduce((a, x) => a + x.v, 0), keep = (k) => items.slice(0, k).reduce((a, x) => a + x.v, 0);
  const who = ST.build === 'auto' ? '<p class="ex" style="font-style:normal">Build detected from ' + esc(ST.rsn || 'your character') + ': <b>' + detectBuild(ST.lv) + '</b>. Change Build above only to plan for a different account type.</p>' : '';
  return who + '<h2>Risk if you die</h2><div class="kv sm" style="max-width:640px"><span>Total gear value</span><span>' + fmt(tot) + '</span><span>Risk unskulled (keep 3)</span><span class="dn">' + fmt(tot - keep(3)) + '</span><span>Risk with Protect Item (keep 4)</span><span class="dn">' + fmt(tot - keep(4)) + '</span><span>Risk skulled (keep 0 / 1)</span><span class="dn">' + fmt(tot) + ' / ' + fmt(tot - keep(1)) + '</span></div>' +
    '<p class="ex" style="font-style:normal;font-size:13px">Kept items are your most valuable ones by GE price. Many PvP-only items behave differently on death; check before risking them.</p>';
}

// ---------- Profile ----------
async function loadProfile() {
  const rsn = (ST.rsn || '').trim().toLowerCase(); ST.src = '';
  let p = null, live = null;
  if (rsn) { try { const r = await fetch('data/players/' + encodeURIComponent(rsn.replace(/ /g, '_')) + '.json', { cache: 'no-cache' }); if (r.ok) p = await r.json(); } catch { } }
  try { live = await A().live(); } catch { }
  if (live && rsn && rsn !== (A().defaultRsn() || '').toLowerCase()) live = null;   // live data is the signed-in person's; ignore it when viewing someone else
  const saved = S.get('lv_' + rsn, null);
  const liveLv = live && live.levels && Object.keys(live.levels).length ? live.levels : null;
  ST.lv = Object.assign({ Attack: 60, Strength: 60, Defence: 60, Ranged: 60, Magic: 60, Hitpoints: 60, Prayer: 43 }, p ? p.levels : {}, liveLv || {}, saved || {});
  ST.started = new Set(p && p.started || []);
  ST.auto = new Set(); try { const G = A().G(); if (G.on && G.me && rsn === (A().defaultRsn() || '').toLowerCase()) { const j = await A().gFetch('/api/state/plugin_' + G.me.toLowerCase().replace(/[^a-z0-9_-]/g, '')); const v = j && j.value; if (v) { for (const x of (v.gear && v.gear.items) || []) ST.auto.add(x.id); for (const id of (v.bank && v.bank.ids) || []) ST.auto.add(id); } } } catch { }
  ST.done = new Set([...(p ? p.done : []), ...(live && live.quests || []), ...S.get('q_' + rsn, [])]);
  const parts = [];
  if (liveLv) parts.push('Levels live from RuneLite (' + (live.login ? 'last login ' + new Date(live.login).toLocaleString() : 'updated ' + new Date(live.updated).toLocaleString()) + ')');
  else if (p) parts.push('Levels from WikiSync ' + new Date(p.timestamp).toLocaleDateString());
  if (p) parts.push(p.done.length + ' quests from WikiSync' + (live && live.quests && live.quests.length ? ' + ' + live.quests.length + ' completed since (live)' : ''));
  if (saved) parts.push('with your edits');
  ST.src = parts.join(' · ') || 'Default levels — enter yours below';
  renderProfile(); run();
}
const QUESTS_SHOWN = ['Monkey Madness I', 'Lost City', "Heroes' Quest", "Legends' Quest", 'Dragon Slayer I', 'Desert Treasure I', 'Bone Voyage', 'The Corsair Curse', 'Creature of Fenkenstrain', 'Children of the Sun'];
function renderProfile() {
  const sk = ['Attack', 'Strength', 'Defence', 'Ranged', 'Magic', 'Hitpoints', 'Prayer'];
  $('gp-prof').innerHTML = '<div class="f" style="margin-top:6px">' + sk.map(k => '<label>' + k + '<input data-gplv="' + k + '" inputmode="numeric" value="' + (ST.lv[k] || 1) + '"></label>').join('') + '</div>' +
    '<div style="display:flex;flex-wrap:wrap;gap:12px;margin-top:10px;font-size:14px">' + QUESTS_SHOWN.map(q => '<label style="flex-direction:row;align-items:center;gap:6px;font-weight:400"><input type="checkbox" data-gpq="' + esc(q) + '" style="min-height:0;width:18px;height:18px"' + (ST.done.has(q) ? ' checked' : '') + '> ' + esc(q) + '</label>').join('') + '</div>';
  $('gp-src').textContent = ST.src;
}

// ---------- Controls ----------
function controls() {
  const m = ST.mode;
  const show = (id, on) => { $(id).style.display = on ? '' : 'none'; }; show('gp-skillw', m === 'train'); show('gp-bossw', m === 'boss' || m === 'train'); $('gp-bossl').textContent = m === 'train' ? 'Train on (type to search)' : 'Boss or monster (type to search)'; $('gp-boss').value = m === 'train' ? (ST.trainOn || 'Sand Crab') : ST.boss; show('gp-buildw', m === 'pk'); show('gp-stylew', m !== 'train');
  $('gp-unv').checked = ST.unv; $('gp-unv').parentElement.style.display = GEAR.some(g => g.ru) ? '' : 'none';
  document.querySelectorAll('[data-gpmode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.gpmode === m));
  $('gp-slots').innerHTML = SLOTS.map(s => '<label style="flex-direction:row;align-items:center;gap:6px;font-weight:400"><input type="checkbox" data-gpslot="' + s + '" style="min-height:0;width:18px;height:18px"' + (ST.off.has(s) ? '' : ' checked') + '> ' + SLOT_NAME[s] + '</label>').join('');
  const bans = [...ST.ban]; $('gp-bans').innerHTML = bans.length ? 'Skipped: ' + bans.map(id => { const it = GEAR.find(g => g.id === id); return '<button class="alt" data-gpunban="' + id + '" style="min-height:30px;padding:2px 10px;font-size:13px">' + esc(it ? it.n : id) + ' ✕</button>'; }).join(' ') : '';
}
function save() { S.set('st', { unv: ST.unv, mode: ST.mode, budget: ST.budget, style: ST.style, skill: ST.skill, boss: ST.boss, build: ST.build, trainOn: ST.trainOn, pot: ST.pot, pray: ST.pray, off: [...ST.off], ban: [...ST.ban], own: [...ST.own], rsn: ST.rsn }); }
function wire() {
  document.addEventListener('click', e => {
    const t = e.target;
    if (t.dataset.gpmode) { ST.mode = t.dataset.gpmode; controls(); save(); run(); }
    if (t.dataset.gpban) { ST.ban.add(+t.dataset.gpban); controls(); save(); run(); }
    if (t.dataset.gpunban) { ST.ban.delete(+t.dataset.gpunban); controls(); save(); run(); }
    if (t.dataset.gpown) { const id = +t.dataset.gpown; ST.own.has(id) ? ST.own.delete(id) : ST.own.add(id); save(); run(); }
  });
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.gpslot) { t.checked ? ST.off.delete(t.dataset.gpslot) : ST.off.add(t.dataset.gpslot); save(); run(); }
    if (t.dataset.gplv) { ST.lv[t.dataset.gplv] = Math.max(1, Math.min(99, parseInt(t.value) || 1)); S.set('lv_' + ST.rsn.toLowerCase(), Object.fromEntries(['Attack', 'Strength', 'Defence', 'Ranged', 'Magic', 'Hitpoints', 'Prayer'].map(k => [k, ST.lv[k]]))); run(); }
    if (t.dataset.gpq) { t.checked ? ST.done.add(t.dataset.gpq) : ST.done.delete(t.dataset.gpq); S.set('q_' + ST.rsn.toLowerCase(), QUESTS_SHOWN.filter(q => ST.done.has(q))); run(); }
  });
  $('gp-budget').addEventListener('change', () => { ST.budget = $('gp-budget').value; save(); run(); });
  $('gp-style').addEventListener('change', () => { ST.style = $('gp-style').value; save(); run(); });
  $('gp-skill').addEventListener('change', () => { ST.skill = $('gp-skill').value; save(); run(); });
  $('gp-boss').addEventListener('change', () => { const v = $('gp-boss').value.trim().toLowerCase(), hit = MONS.find(m => m.n.toLowerCase() === v && m.hp > 0) || MONS.find(m => m.n.toLowerCase().startsWith(v) && m.hp > 0);
    if (!hit) { $('gp-out').insertAdjacentHTML('afterbegin', '<p class="warn">No combat stats on record for "' + esc($('gp-boss').value) + '". Pick a name from the list.</p>'); return; }
    $('gp-boss').value = hit.n; if (ST.mode === 'train') ST.trainOn = hit.n; else ST.boss = hit.n; save(); run(); });
  document.addEventListener('change', e => { const t = e.target;
    if (t.dataset.gpboost) { ST[t.dataset.gpboost] = t.checked; save(); run(); }
    if (t.dataset.gpunl) { const U = unl(); U[t.dataset.gpunl] = t.checked; S.set('gp_unl', U); run(); } });
  $('gp-build').addEventListener('change', () => { ST.build = $('gp-build').value; save(); run(); });
  $('gp-rsn').addEventListener('change', () => { ST.rsn = $('gp-rsn').value.trim(); save(); loadProfile(); });
  $('gp-unv').addEventListener('change', () => { ST.unv = $('gp-unv').checked; save(); run(); });
  $('gp-reset').addEventListener('click', () => { ST.ban.clear(); ST.off.clear(); controls(); save(); run(); });
}
let INITED = false, LAST_SET = null;
async function init() {
  if (INITED) return; INITED = true;
  const sv = S.get('st', null); if (sv) Object.assign(ST, sv, { off: new Set(sv.off || []), ban: new Set(sv.ban || []), own: new Set(sv.own || []) });
  if (!S.get('build_v2', 0)) { ST.build = 'auto'; S.set('build_v2', 1); }
  if (!BUILDS[ST.build]) ST.build = 'auto';
  ST.rsn = A().defaultRsn() || ST.rsn || '';   // always follow the signed-in person's character
  $('gp-budget').value = ST.budget; $('gp-style').value = ST.style; $('gp-skill').value = ST.skill; $('gp-build').value = ST.build; $('gp-rsn').value = ST.rsn;
  $('gp-out').innerHTML = '<p>Loading gear data…</p>';
  [GEAR, MONS] = await Promise.all([fetch('data/gear.json').then(r => r.json()), fetch('data/monsters.json').then(r => r.json())]);
  const bosses = BOSSES.filter(b => MONS.some(m => m.n === b)), all = [...new Set(MONS.filter(m => m.hp > 0).map(m => m.n))].sort((a, b) => a.localeCompare(b));
  $('gp-mons').innerHTML = [...bosses, ...all.filter(n => !bosses.includes(n))].map(n => '<option value="' + esc(n) + '">').join(''); $('gp-boss').value = ST.boss;
  refreshPrices(); ready = true; controls(); wire(); await loadProfile(); if (PENDING) { const p = PENDING; PENDING = null; setTarget(p); } if (PENDING_MODE) { const m = PENDING_MODE; PENDING_MODE = null; setMode(m); }
}
// Gear you can't buy on the GE but can buy once a quest is done (costs from the OSRS Wiki)
const QUEST_BUYS = {
  7462: { q: 'Recipe for Disaster', cost: () => 130000, where: "the Culinaromancer's chest (Lumbridge Castle basement)", r: {} },
  10499: { q: 'Animal Magnetism', cost: () => 999 + 75 * (PRICE[886] || PRICE[887] || 30), where: 'Ava in Draynor Manor (999 coins + 75 steel arrows)' },
};
const qBuy = it => { const b = QUEST_BUYS[it.id]; return b && ST.done.has(b.q) ? b : null; };
const CHG = new Set(), SWING = new Map();   // SWING: items whose price moved more than 15% today [low, high]   // charged items priced from their tradeable uncharged form
function refreshPrices() {
  const L = A().LAT(); PRICE = {}; CHG.clear(); const byName = {};
  const D = (A().D24 && A().D24()) || {}, H = (A().H1 && A().H1()) || {}; SWING.clear();
  for (const id in L) { const v = L[id], d = D[id] || {}, h = H[id] || {};
    // what you'll realistically pay to buy now: the highest of the last instant-buy, the 1h and the 24h average buy price
    const cands = [v.high, h.avgHighPrice, d.avgHighPrice].filter(x => x > 0), p = cands.length ? Math.max(...cands) : v.low; if (!p) continue;
    PRICE[+id] = p; const lo = Math.min(...cands); if (cands.length > 1 && p / lo > 1.15) SWING.set(+id, [lo, p]);
    const m = A().byId(+id); if (m) byName[m.name.toLowerCase()] = +id; }
  const special = { 'trident of the swamp': 'uncharged toxic trident', 'trident of the seas': 'uncharged trident', 'toxic staff of the dead': 'toxic staff (uncharged)' };
  for (const it of GEAR || []) {
    if (PRICE[it.id]) continue;
    const n = it.n.toLowerCase().replace(/ \((full|e|charged|c)\)$/, '');
    const alt = [n + ' (uncharged)', n + ' (u)', n + ' (empty)', 'uncharged ' + n, special[n]].find(a => a && byName[a]);
    if (alt) { PRICE[it.id] = PRICE[byName[alt]]; CHG.add(it.id); }
  }
}
// Rank many targets (bosses) by damage with the best gear for a budget. Runs in small steps so the page stays responsive.
async function rankTargets(names, budget, onStep) {
  if (!ready || !ST.lv) await new Promise(r => { const t = setInterval(() => { if (ready && ST.lv) { clearInterval(t); r(); } }, 200); });
  refreshPrices();
  const lv = { ...ST.lv }, out = [], ancients = ST.done.has('Desert Treasure I');
  for (let i = 0; i < names.length; i++) {
    const tgt = mon(names[i]); if (!tgt) continue;
    let best = null;
    for (const st of ['melee', 'ranged', 'magic']) { const r = optimize(lv, ST.done, tgt, { budget, style: st, stance: 'aggressive', ancients, wild: WILD.has(names[i]), boost: boostFor(st, lv) }); if (r && r.dps > 0 && (!best || r.dps > best.r.dps)) best = { st, r }; }
    if (best) out.push({ n: names[i], hp: tgt.hp, l: tgt.l, st: best.st, dps: best.r.dps, cost: best.r.cost, kill: tgt.hp / best.r.dps, gap: gapFor(names[i]), weapon: best.r.set.weapon && best.r.set.weapon.n });
    if (onStep) onStep(i + 1, names.length);
    await new Promise(r => setTimeout(r, 0));
  }
  return out;
}
function setMode(m) { if (!ready) { PENDING_MODE = m; return; } ST.mode = m; controls(); save(); run(); }
let PENDING_MODE = null;
let PENDING = null;
function setTarget(name) { if (!ready) { PENDING = name; return; } if (!MONS.some(m => m.n === name && m.hp > 0)) { $('gp-out').insertAdjacentHTML('afterbegin', '<p class="warn">No combat stats on record for ' + esc(name) + '.</p>'); return; }
  ST.mode = 'boss'; ST.boss = name; $('gp-boss').value = name; controls(); save(); run(); }
// Character builder: damage for any hand-picked set against a named monster
function calc(set, name, opts = {}) {
  if (!ready || !ST.lv) return null; const t = mon(name); if (!t) return null; refreshPrices();
  const w = set.weapon, st = !w ? 'melee' : RANGED.has(w.c) ? 'ranged' : MAGIC.has(w.c) ? 'magic' : 'melee', lv = { ...ST.lv };
  const ctx = { style: st, stance: 'aggressive', ancients: ST.done.has('Desert Treasure I'), wild: WILD.has(name), boost: opts.boost ? boostFor(st, lv) : null };
  const r = evalSet(set, lv, t, ctx); return { st, ...r, hp: t.hp, kill: r.dps > 0 ? t.hp / r.dps : null, ammo: st === 'ranged' ? ammoUse(set) : null, boostName: ctx.boost ? [ctx.boost.pot && ctx.boost.pot.n.replace('(4)', ''), ctx.boost.pr && ctx.boost.pr[0]].filter(Boolean).join(' + ') : '' };
}
window.GP = { init, setTarget, rankTargets, setMode, calc, lastSet: () => LAST_SET ? { ...LAST_SET } : null, gear: () => GEAR, monsters: () => MONS, meets: it => meets(it, ST.lv || {}, ST.done || new Set()), upkeep, worn: () => [...(ST.auto || [])], bosses: () => BOSSES.slice(), profile: () => ({ lv: ST.lv, done: ST.done }), run: () => { if (ready) { refreshPrices(); run(); } }, _test: { evalSet, hitChance, tbow, poweredBase, bowMax, xbowMax, optimize, XP_TABLE, ST, setData: (g, m, p) => { GEAR = g; MONS = m; PRICE = p; ready = true; } } };
})();
