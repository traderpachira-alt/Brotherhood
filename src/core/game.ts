import { BUILDINGS, CAPTIVE_HOURS, CARAVAN, DAY, DECOS, ENDING, ERA_GOLD, GIFT, HOUR, ITEM_PRICE, ITEM_SELL, KINGDOM, MIN, PERK_MAX, RAID, RELIC_MOD, REP, ROYAL, STAT_MAX, STORY, STORY_NEED, TAVERN_INCOME, TIERS, TRAIN, TRAITS, WAGE } from './data';
import { addXp, ageMod, ageOf, endAge, isFree, perk, retireAge, wornAt, bondKey, bondLevel, bondOf, capacity, findBrother, headcount, level, makeBrother, makeItem, modsOf, rollRarity } from './brothers';
import { height, isLand } from './map';
import { hostiles, knownKingdoms, makeOffer, raidOffer, rescueOffer, royalOffer, storyOffer, startRun, teamOf } from './missions';
import { Rng } from './rng';
import { KINGDOMS, MATS, type Brother, type Building, type BuildingType, type Caravan, type Deco, type Good, type Item, type Ending, type Kingdom, type Mat, type Mats, type Offer, type Path, type Perk, type Run, type Slot, type Stat, type State } from './types';

export type Fail = string | null; // null = oldu, metin = neden olmadı (text.fail anahtarı)

export const dayKey = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

export function newGame(now: number, seed = Math.floor(Math.random() * 2 ** 32)): State {
  const s: State = {
    v: 4, rng: seed >>> 0, nextId: 1, created: now, last: now, skip: 0, gold: 120, mats: { demir: 2, deri: 2, run: 0, parca: 0 },
    rep: { halvard: 0, karmen: 0, solmira: 0, morvane: 0 }, met: { halvard: true }, royalAt: {}, giftAt: {}, caravan: null, nextCaravan: now + 20 * MIN, raidAt: 0, era: { n: 1, start: now, step: 0, retry: 0 }, legacy: { points: 0, perks: {} }, eras: [], brothers: [], bonds: {}, graves: [], buildings: [], decos: [], items: [], offers: [], nextOffer: 0, runs: [],
    candidates: [], candidateDay: '', feastAt: 0, news: [], seen: {},
  };
  const rng = new Rng(s);
  s.buildings.push({ id: s.nextId++, type: 'karargah', level: 1, x: 10, y: 3 }, { id: s.nextId++, type: 'taverna', level: 1, x: 10, y: 11 });
  const wild: [string, number, number][] = [['cam1', 8, 14], ['hus1', 21, 12], ['cam2', 22, 14], ['hus2', 7, 18], ['cam2', 20, 21], ['hus1', 9, 22], ['cali1', 9, 13], ['cali2', 18, 13],
    ['kaya', 19, 19], ['cali1', 17, 22], ['mantar', 11, 20], ['tabela', 13, 13], ['koyun', 18, 15], ['koyun', 11, 17], ['kabak', 9, 12], ['ates', 17, 11]];
  for (const [type, x, y] of wild) s.decos.push({ id: s.nextId++, type, x, y });
  for (let i = 0; i < 3; i++) s.brothers.push(makeBrother(s, rng, 1, now));
  s.items.push(makeItem(s, rng, 0, 'weapon', 'kilic'), makeItem(s, rng, 0, 'weapon', 'yay'), makeItem(s, rng, 0, 'weapon', 'asa'));
  refreshCandidates(s, rng, now);
  for (let i = 0; i < 3; i++) s.offers.push(makeOffer(s, rng, 1, now, i === 0 ? { type: 'av', depth: 1 } : { depth: i }));
  return s;
}

// ---- Zaman
export const offerSlots = (s: State) => 3 + Math.floor(level(s, 'taverna') / 2);
export const keeperOf = (s: State) => s.brothers.find((b) => b.status === 'keeper');

/** Saatlik net gelir; tavernacı yoksa yarım, asla eksiye düşmez. */
export function tavernRate(s: State): { gross: number; wages: number; net: number } {
  const k = keeperOf(s);
  const base = TAVERN_INCOME[Math.max(0, level(s, 'taverna') - 1)];
  const mult = k ? 1 + 0.1 * (k.stats.kar + ageMod(k, 'kar')) + modsOf(k).reduce((a, m) => a + (m.tavern ?? 0), 0) : 0.5;
  const gross = base * Math.max(0.3, mult) * (1 + perk(s, 'sohret') + (s.ending ? ENDING[s.ending].income : 0));
  const wages = headcount(s) * WAGE;
  return { gross, wages, net: Math.max(0, gross - wages) };
}
export const moraleRest = (s: State) => 60 + Math.min(15, s.decos.length / 2) + (s.ending ? ENDING[s.ending].morale : 0);

export function refreshCandidates(s: State, rng: Rng, now: number) {
  const lv = level(s, 'taverna') || 1;
  const wit = Math.max(0, keeperOf(s)?.stats.aki ?? 0);
  s.candidateDay = dayKey(now);
  s.candidates = [];
  const n = 3 + Math.floor(lv / 2);
  for (let i = 0; i < n; i++) {
    // Taverna seviyesi çevresinde; kötü adaylar yüksek seviyede de az da olsa çıkar.
    const r = rng.next() + wit * 0.03;
    const grade = Math.max(1, Math.min(5, r < 0.12 ? rng.int(1, lv) : r < 0.45 ? lv - 1 : r < 0.9 ? lv : lv + 1));
    const b = makeBrother(s, rng, grade, now);
    s.candidates.push({ id: s.nextId++, brother: b, grade, cost: Math.round(25 * grade ** 1.9 * (0.85 + rng.next() * 0.3)) });
  }
  // Dost krallıklardan, sıradan adaylardan bir kademe iyi gönüllüler gelir.
  for (const k of knownKingdoms(s)) if (s.rep[k] >= REP.ally || (s.rep[k] >= REP.friend && rng.chance(0.4))) {
    const grade = Math.min(5, lv + 1), b = makeBrother(s, rng, grade, now);
    s.candidates.unshift({ id: s.nextId++, brother: { ...b, home: k }, grade, cost: Math.round(25 * grade ** 1.9) });
  }
}

/** Kapalı kalınan süreyi de kapsar; tek adımda da çok adımda da aynı mantıkla çalışır. */
export function tick(s: State, now: number) {
  if (now <= s.last) return;
  const rng = new Rng(s);
  const dt = now - s.last;
  // Kasa bir günde dolar: uzun ara tavernadan sınırsız altın üretmesin.
  s.gold += tavernRate(s).net * Math.min(dt, DAY) / HOUR;
  const rest = moraleRest(s);
  for (const b of s.brothers) {
    if ((b.status === 'wounded' || b.status === 'training') && now >= b.until) {
      if (b.status === 'training' && b.training) {
        b.stats[b.training.stat] = Math.min(STAT_MAX, b.stats[b.training.stat] + 1);
        push(s, now, 'trained', b.name);
      } else push(s, now, 'healed', b.name);
      b.status = 'idle'; b.until = 0; delete b.training;
    }
    if (b.status !== 'mission' && b.status !== 'captive') {
      const d = 4 * (dt / HOUR);
      b.morale = b.morale < rest ? Math.min(rest, b.morale + d) : Math.max(rest, b.morale - d / 4);
    }
  }
  age(s, now);
  for (const b of [...s.brothers]) {
    if (b.status === 'captive' && now >= b.until && !s.runs.some((r) => r.offer.captive === b.id)) {
      s.offers = s.offers.filter((o) => o.captive !== b.id);
      bury(s, b, 'kayip', '', b.until);
      push(s, now, 'lost', b.name);
    }
  }
  for (const o of s.offers) if (o.type === 'savunma' && o.expires <= now) {
    push(s, now, 'raided', undefined, plunder(s, 1).gold, o.target);
    s.rep[o.target!] = Math.min(100, s.rep[o.target!] + 8); // hıncını aldı
  }
  s.offers = s.offers.filter((o) => o.captive || o.expires > now);
  world(s, rng, now);
  if (dayKey(now) !== s.candidateDay) {
    // Kırgınlık zamanla diner: günde bir puan.
    for (const k of KINGDOMS) if (s.rep[k] < 0) s.rep[k] = Math.min(0, s.rep[k] + Math.max(1, Math.round(dt / DAY)));
    refreshCandidates(s, rng, now); push(s, now, 'newCandidates'); }
  const lv = level(s, 'taverna') || 1;
  while (regular(s).length < offerSlots(s) && now >= s.nextOffer) {
    const easy = regular(s).some((o) => o.tier === 1);
    const tier = !easy ? 1 : Math.min(5, rng.chance(0.2) ? lv + 1 : rng.int(Math.max(1, lv - 1), lv));
    s.offers.push(makeOffer(s, rng, tier, now));
    s.nextOffer = regular(s).length < 2 ? now : now + 2 * MIN;
  }
  s.last = now;
}
/** Kurtarma, baskın ve mühürlü görevler söylenti yeri tutmaz. */
const special = (o: Offer) => !!o.captive || !!o.royal || o.story !== undefined || o.type === 'savunma';
const regular = (s: State) => s.offers.filter((o) => !special(o));
function push(s: State, at: number, key: string, name?: string, n?: number, k?: Kingdom) {
  s.news.unshift({ at, key, ...(name ? { name } : {}), ...(n !== undefined ? { n } : {}), ...(k ? { k } : {}) });
  s.news.length = Math.min(s.news.length, 30);
}

// ---- Görev
export function sendTeam(s: State, offerId: number, ids: number[], now: number): Run | string {
  const offer = s.offers.find((o) => o.id === offerId);
  if (!offer) return 'gone';
  const team = [...new Set(ids)].map((id) => findBrother(s, id)).filter((b): b is Brother => !!b && isFree(b));
  if (!team.length || team.length !== ids.length) return 'team';
  if (team.length > offer.size) return 'size';
  const run = startRun(s, offer, team, now);
  for (const b of team) { b.status = 'mission'; b.until = run.end; }
  s.offers = s.offers.filter((o) => o !== offer);
  s.nextOffer = Math.max(s.nextOffer, now + MIN);
  s.runs.push(run);
  return run;
}
export const isBack = (r: Run, now: number) => now >= r.end;

export interface Claimed { run: Run; ranked: string[]; freed?: string; lostGear: boolean; gearBack: boolean; lost?: { gold: number; mats: Mats }; story?: number }
export function claimRun(s: State, id: number, now: number): Claimed | string {
  const run = s.runs.find((r) => r.id === id);
  if (!run || !isBack(run, now)) return 'notback';
  const rng = new Rng(s);
  const team = teamOf(s, run);
  const T = TIERS[run.offer.tier - 1];
  const fate = new Map(run.saves.map((x) => [x.who, x.fate]));
  const home = team.filter((b) => !['oldu', 'esir'].includes(fate.get(b.id) ?? ''));
  s.runs = s.runs.filter((r) => r !== run);
  s.gold += run.loot.gold;
  for (const m of MATS) s.mats[m] += run.loot.mats[m];
  s.items.push(...run.loot.items);
  for (const k of KINGDOMS) s.rep[k] = Math.max(-100, Math.min(100, s.rep[k] + (run.loot.rep[k] ?? 0)));
  const broke = run.offer.type === 'savunma' ? { parlak: 0, basari: 0, kismi: 0.5, basarisiz: 1, felaket: 1 }[run.outcome] : 0;
  const lost = broke ? plunder(s, broke) : undefined;

  const mood = { parlak: 10, basari: 6, kismi: 0, basarisiz: -8, felaket: -15 }[run.outcome];
  const ranked: string[] = [];
  const healMult = (1 - 0.12 * level(s, 'manastir')) * (1 - perk(s, 'merhem'));
  for (const b of home) {
    b.done++;
    if (addXp(b, run.loot.xp)) ranked.push(b.name);
    shift(b, mood);
    if (fate.get(b.id) === 'yarali') { b.status = 'wounded'; b.until = now + T.heal * MIN * healMult; }
    else { b.status = 'idle'; b.until = 0; }
  }
  for (let i = 0; i < home.length; i++) for (let j = i + 1; j < home.length; j++) {
    const k = bondKey(home[i].id, home[j].id);
    s.bonds[k] = (s.bonds[k] ?? 0) + 1;
  }
  let lostGear = false, gearBack = false;
  for (const b of team) {
    const f = fate.get(b.id);
    if (f === 'oldu') {
      const gear = Object.values(b.gear).filter((x): x is Item => !!x);
      b.done++;
      if (gear.length) { if (home.length) { s.items.push(...gear); gearBack = true; } else lostGear = true; }
      bury(s, b, 'oldu', run.offer.type, now);
    } else if (f === 'esir') {
      b.status = 'captive'; b.until = now + CAPTIVE_HOURS * HOUR;
      s.offers.unshift(rescueOffer(s, rng, run.offer, b, now));
    }
  }
  let freed: string | undefined;
  if (run.offer.captive) {
    const c = findBrother(s, run.offer.captive);
    if (c) {
      if (run.outcome === 'parlak' || run.outcome === 'basari') {
        freed = c.name; c.status = 'wounded'; c.until = now + T.heal * MIN * healMult;
        for (const b of home) s.bonds[bondKey(b.id, c.id)] = bondOf(s, b.id, c.id) + 2;
      } else if (now < c.until) s.offers.unshift(rescueOffer(s, rng, run.offer, c, now));
      else { bury(s, c, 'kayip', '', now); push(s, now, 'lost', c.name); }
      const again = s.offers.find((o) => o.captive === c.id);
      if (again) again.expires = c.until;
    }
  }
  let story: number | undefined;
  if (run.offer.story !== undefined) {
    if (run.outcome === 'parlak' || run.outcome === 'basari') { story = run.offer.story; s.era.step = story + 1; s.era.fails = 0; } else { s.era.retry = now + STORY.retry; s.era.fails = (s.era.fails ?? 0) + 1; }
  }
  return { run, ranked, ...(story !== undefined ? { story } : {}), ...(freed ? { freed } : {}), lostGear, gearBack, ...(lost ? { lost } : {}) };
}
const shift = (b: Brother, n: number) => { b.morale = Math.max(0, Math.min(100, b.morale + n)); };

function bury(s: State, b: Brother, cause: 'oldu' | 'kayip' | 'ecel', mission: string, at: number) {
  s.graves.unshift({ name: b.name, face: b.face, rank: b.rank, age: ageOf(b, at), done: b.done, origin: b.origin, cause, mission, at, era: s.era.n });
  s.brothers = s.brothers.filter((x) => x !== b);
  const calm = (level(s, 'mezarlik') ? 0.6 : 1) * (cause === 'ecel' ? 0.4 : 1);
  for (const o of s.brothers) shift(o, -calm * [6, 14, 26][bondLevel(bondOf(s, o.id, b.id))]);
  for (const k of Object.keys(s.bonds)) if (k.split('|').includes(String(b.id))) delete s.bonds[k];
}
export const dismissOffer = (s: State, id: number, now: number) => {
  s.offers = s.offers.filter((o) => o.id !== id || o.captive || o.type === 'savunma' || o.story !== undefined);
  s.nextOffer = Math.max(s.nextOffer, now + MIN);
};

// ---- Dünya
/** Tanışma, mühürlü görev, baskın ve kervan; hepsi zaman damgasıyla, uzun arada da en çok birer kez. */
function world(s: State, rng: Rng, now: number) {
  for (const k of KINGDOMS) if (!s.met[k] && (level(s, 'taverna') || 1) >= KINGDOM[k].unlock) meet(s, k, now);
  for (const k of knownKingdoms(s)) if (s.rep[k] >= REP.friend && now >= (s.royalAt[k] ?? 0) && !s.offers.some((o) => o.royal && o.giver === k)) {
    s.offers.unshift(royalOffer(s, rng, k, now)); s.royalAt[k] = now + ROYAL.every; push(s, now, 'royal', undefined, undefined, k);
  }
  if (storyReady(s, now) && now >= s.era.retry && !s.offers.some((o) => o.story !== undefined) && !s.runs.some((r) => r.offer.story !== undefined)) { s.offers.unshift(storyOffer(s, rng, now)); push(s, now, 'story'); }
  const foes = hostiles(s);
  if (!foes.length) { if (s.raidAt < now) s.raidAt = 0; }
  else if (!s.raidAt) s.raidAt = now + RAID.first;
  else if (now >= s.raidAt && !s.offers.some((o) => o.type === 'savunma') && !s.runs.some((r) => r.offer.type === 'savunma')) {
    const k = rng.pick(foes);
    s.offers.unshift(raidOffer(s, rng, k, now)); s.raidAt = now + RAID.every; push(s, now, 'raid', undefined, undefined, k);
  }
  if (s.caravan && now >= s.caravan.leaves) { s.nextCaravan = s.caravan.leaves + rng.int(CARAVAN.gapMin, CARAVAN.gapMax) * HOUR; s.caravan = null; }
  if (!s.caravan && now >= s.nextCaravan) {
    const from = knownKingdoms(s).filter((k) => s.rep[k] > REP.hostile);
    if (from.length) { s.caravan = makeCaravan(s, rng, rng.pick(from), now); push(s, now, 'caravan', undefined, undefined, s.caravan.from); }
  }
}
export function meet(s: State, k: Kingdom, now: number) { s.met[k] = true; push(s, now, 'met', undefined, undefined, k); }
/** Baskıncıların götürdüğü; kasa ve sandığın bir kısmı, asla tamamı değil. */
function plunder(s: State, k: number): { gold: number; mats: Mats } {
  const gold = Math.floor(s.gold * RAID.gold * k), mats = { demir: 0, deri: 0, run: 0, parca: 0 };
  s.gold -= gold;
  for (const m of MATS) { mats[m] = Math.floor(s.mats[m] * RAID.mats * k); s.mats[m] -= mats[m]; }
  return { gold, mats };
}
export function makeCaravan(s: State, rng: Rng, from: Kingdom, now: number): Caravan {
  const lv = level(s, 'taverna') || 1, d = KINGDOM[from], goods: Good[] = [];
  const price = (n: number) => Math.max(1, Math.round(n * (0.9 + rng.next() * 0.2)));
  const wares = new Set<Mat>([...d.mats, rng.pick(MATS)]);
  for (const mat of wares) { const n = 1 + lv * 2 + rng.int(0, lv); goods.push({ id: s.nextId++, mat, n, price: price(n * (12 + 9 * lv) * (d.mats.includes(mat) ? 0.85 : 1.15)) }); }
  for (let i = 0; i < 1 + Math.ceil(lv / 2); i++) {
    const item = makeItem(s, rng, Math.min(4, rollRarity(rng, lv, true)), i ? undefined : d.gear.slot, i ? undefined : d.gear.paths && rng.pick(d.gear.paths));
    goods.push({ id: s.nextId++, item, price: price(ITEM_PRICE[item.rarity]) });
  }
  return { id: s.nextId++, from, goods, leaves: now + CARAVAN.stay };
}
/** İtibar ve tavernacının Karizması pazarlığa yansır. */
export function priceOf(s: State, g: Good): number {
  const k = keeperOf(s), from = s.caravan?.from;
  return Math.max(1, Math.round(g.price * Math.max(0.6, 1 - (from ? s.rep[from] / 400 : 0) - (k ? Math.max(0, k.stats.kar + ageMod(k, 'kar')) * 0.02 : 0))));
}
export function buyGood(s: State, id: number): Fail {
  const g = s.caravan?.goods.find((x) => x.id === id);
  if (!g) return 'gone';
  const cost = priceOf(s, g);
  if (s.gold < cost) return 'gold';
  s.gold -= cost;
  if ('mat' in g) s.mats[g.mat] += g.n; else s.items.push(g.item);
  s.caravan!.goods = s.caravan!.goods.filter((x) => x !== g);
  return null;
}
export const sellPrice = (i: Item) => Math.round(ITEM_SELL[i.rarity] * (i.up ? 1.4 : 1));
export function sellItem(s: State, id: number): Fail {
  const it = s.items.find((x) => x.id === id);
  if (!it || !s.caravan) return 'gone';
  s.gold += sellPrice(it);
  s.items = s.items.filter((x) => x !== it);
  return null;
}
export const giftGain = (s: State, k: Kingdom) => GIFT.rep * (s.rep[k] < 0 ? 2 : 1);
export const giftCost = (s: State) => 40 * level(s, 'karargah') ** 2;
/** Hediye dostluğun eşiğine kadar götürür, ötesi iş ister. */
export function gift(s: State, k: Kingdom, now: number): Fail {
  if (!s.met[k]) return 'gone';
  if (s.rep[k] >= REP.friend - 1) return 'giftmax';
  if (now < (s.giftAt[k] ?? 0)) return 'giftwait';
  if (s.gold < giftCost(s)) return 'gold';
  s.gold -= giftCost(s);
  s.giftAt[k] = now + GIFT.every;
  s.rep[k] = Math.min(REP.friend - 1, s.rep[k] + giftGain(s, k));
  return null;
}

// ---- Nesiller
/** Yaş ilerler: beden yorulur, emeklilik gelir, emekliler günü gelince huzurla gider. Yoldaki ve esir kardeş dönünce yaşlanır. */
function age(s: State, now: number) {
  for (const b of [...s.brothers]) {
    if (b.status === 'mission' || b.status === 'captive') continue;
    const a = ageOf(b, now), w = wornAt(s, a);
    if (w !== (b.worn ?? 0)) { if (w > (b.worn ?? 0) && !b.retired) push(s, now, 'worn', b.name); b.worn = w; }
    if (!b.retired && a >= retireAge(s)) {
      b.retired = true; b.picks = 0; delete b.training;
      if (b.status !== 'keeper') { b.status = 'idle'; b.until = 0; }
      s.items.push(...Object.values(b.gear).filter((x): x is Item => !!x)); b.gear = {};
      push(s, now, 'retired', b.name);
    }
    if (b.retired && a >= endAge(s, b)) { push(s, now, 'passed', b.name); bury(s, b, 'ecel', '', b.born + endAge(s, b) * DAY); }
  }
}
/** Sıradaki hikaye adımının eksikleri. */
export function storyNeeds(s: State, now: number): { hq: number; rank: number; day: number; hqOk: boolean; rankOk: boolean; wait: number } | null {
  const n = STORY_NEED[s.era.step];
  return n ? { ...n, hqOk: level(s, 'karargah') >= n.hq, rankOk: s.brothers.some((b) => !b.retired && b.rank >= n.rank), wait: Math.max(0, s.era.start + (n.day - 1) * DAY - now) } : null;
}
const storyReady = (s: State, now: number) => { const n = storyNeeds(s, now); return !!n && n.hqOk && n.rankOk && !n.wait; };
export const needsEnding = (s: State) => s.era.n === 5 && s.era.step >= 3 && !s.ending;
export function chooseEnding(s: State, e: Ending): Fail {
  if (!needsEnding(s)) return 'gone';
  s.ending = e;
  for (const k of KINGDOMS) s.rep[k] = Math.max(-100, Math.min(100, s.rep[k] + ENDING[e].rep));
  return null;
}
/** Çağ şimdi kapansa kazanılacak miras; beklemek dostluk, hazine, rütbe ve süreyle artırır. */
export function legacyGain(s: State, now: number): { hikaye: number; kardes: number; dost: number; hazine: number; sure: number; total: number } {
  const ranks = [...s.brothers.map((b) => b.rank), ...s.graves.filter((g) => (g.era ?? 1) === s.era.n).map((g) => g.rank)];
  const g = {
    hikaye: 4, kardes: Math.min(10, Math.floor(ranks.reduce((a, r) => a + Math.max(0, r - 1), 0) / 2)), dost: KINGDOMS.filter((k) => s.rep[k] >= REP.friend).length,
    hazine: Math.min(8, Math.floor(Math.log2(1 + Math.max(0, s.gold) / 1000))), sure: Math.max(0, Math.min(6, Math.floor((now - s.era.start) / DAY / 3) - 4)),
  };
  return { ...g, total: g.hikaye + g.kardes + g.dost + g.hazine + g.sure };
}
export function eraBlock(s: State): Fail {
  if (s.era.step < 3) return 'erastory';
  if (needsEnding(s)) return 'eraending';
  if (s.runs.length) return 'eraruns';
  if (s.brothers.some((b) => b.status === 'captive')) return 'eracaptive';
  return null;
}
export const relicChoices = (s: State) => [...s.items.map((i) => ({ i, who: '' })), ...s.brothers.flatMap((b) => Object.values(b.gear).filter((x): x is Item => !!x).map((i) => ({ i, who: b.name })))].filter((x) => !x.i.relic);
/** Kuşak değişir: kardeşler ve altın gider; binalar, süsler, itibar, malzeme ve sandık kalır. */
export function closeEra(s: State, parentId: number | null, relicId: number | null, now: number): Fail {
  const block = eraBlock(s);
  if (block) return block;
  const rng = new Rng(s), gain = legacyGain(s, now).total, n = s.era.n;
  const parent = parentId === null ? undefined : findBrother(s, parentId);
  const relic = relicId === null ? undefined : relicChoices(s).find((x) => x.i.id === relicId);
  if ((parentId !== null && !parent) || (relicId !== null && !relic)) return 'gone';
  const who = relic?.who || parent?.name || [...s.brothers].sort((a, b) => b.rank - a.rank)[0]?.name || '';
  if (relic) { relic.i.mods.push({ ...RELIC_MOD }); relic.i.relic = { who, era: n }; }
  for (const b of s.brothers) s.items.push(...Object.values(b.gear).filter((x): x is Item => !!x));
  const roll = [...s.brothers].sort((a, b) => b.rank - a.rank || b.done - a.done).slice(0, 12).map(({ name, face, rank, done }) => ({ name, face, rank, done }));
  const old = s.brothers, lv = level(s, 'taverna') || 1;
  s.brothers = []; s.bonds = {}; s.offers = []; s.candidates = [];
  if (parent) {
    const h = makeBrother({ ...s, brothers: old, nextId: s.nextId++ } as State, rng, Math.min(5, lv), now);
    for (const st of Object.keys(h.stats) as Stat[]) h.stats[st] = Math.max(h.stats[st], Math.ceil(parent.stats[st] / 2));
    const t = parent.traits.find((x) => TRAITS[x]?.good) ?? parent.traits[0];
    if (t) h.traits = [t, ...h.traits.filter((x) => x !== t && !TRAITS[x]?.bans?.includes(t) && !TRAITS[t]?.bans?.includes(x))].slice(0, 3);
    if (parent.talents[0]) h.talents = [parent.talents[0]];
    s.brothers.push({ ...h, born: now - 16 * DAY, heirOf: parent.name, ...(parent.home ? { home: parent.home } : {}) });
  }
  while (s.brothers.length < 3) s.brothers.push(makeBrother(s, rng, Math.max(1, lv - 1), now));
  for (const b of s.brothers) if (perk(s, 'ocak')) addXp(b, perk(s, 'ocak'));
  s.eras.unshift({ n, start: s.era.start, end: now, points: gain, fallen: s.graves.filter((g) => (g.era ?? 1) === n).length, roll, ...(parent ? { heir: s.brothers[0].name } : {}), ...(relic ? { relic: who } : {}) });
  s.legacy.points += gain;
  s.gold = ERA_GOLD; s.feastAt = 0; s.nextOffer = now;
  s.era = { n: n + 1, start: now, step: 0, retry: 0 };
  refreshCandidates(s, rng, now);
  for (let i = 0; i < 3; i++) s.offers.push(makeOffer(s, rng, 1, now));
  push(s, now, 'newera', undefined, n + 1);
  return null;
}
export const perkCost = (s: State, p: Perk) => (s.legacy.perks[p] ?? 0) + 1;
export function buyPerk(s: State, p: Perk): Fail {
  if ((s.legacy.perks[p] ?? 0) >= PERK_MAX) return 'maxed';
  if (s.legacy.points < perkCost(s, p)) return 'points';
  s.legacy.points -= perkCost(s, p);
  s.legacy.perks[p] = (s.legacy.perks[p] ?? 0) + 1;
  return null;
}

// ---- Kardeşler
export function candidateCost(s: State, c: { cost: number }): number {
  // Kimse kalmadıysa ilk gelen gönüllüdür; oyun kilitlenmesin.
  return headcount(s) ? c.cost : 0;
}
export function recruit(s: State, id: number, now: number): Fail {
  const c = s.candidates.find((x) => x.id === id);
  if (!c) return 'gone';
  if (headcount(s) >= capacity(s)) return 'full';
  const cost = candidateCost(s, c);
  if (s.gold < cost) return 'gold';
  s.gold -= cost;
  c.brother.joined = now;
  if (perk(s, 'ocak')) addXp(c.brother, perk(s, 'ocak'));
  s.brothers.push(c.brother);
  s.candidates = s.candidates.filter((x) => x !== c);
  return null;
}
export function dismiss(s: State, id: number): Fail {
  const b = findBrother(s, id);
  if (!b || !['idle', 'keeper'].includes(b.status)) return 'busy';
  s.items.push(...Object.values(b.gear).filter((x): x is Item => !!x));
  s.brothers = s.brothers.filter((x) => x !== b);
  for (const k of Object.keys(s.bonds)) if (k.split('|').includes(String(id))) delete s.bonds[k];
  return null;
}
export function setKeeper(s: State, id: number | null): Fail {
  const b = id === null ? null : findBrother(s, id);
  if (id !== null && (!b || b.status !== 'idle')) return 'busy';
  const old = keeperOf(s);
  if (old) old.status = 'idle';
  if (b) b.status = 'keeper';
  return null;
}
export const trainerOf = (st: Stat) => (Object.keys(BUILDINGS) as BuildingType[]).find((t) => BUILDINGS[t].train?.includes(st))!;
/** Bina seviyesi eğitilebilecek en yüksek değeri belirler. */
export const trainCap = (s: State, st: Stat) => { const l = level(s, trainerOf(st)); return l ? Math.min(STAT_MAX, l + 1) : -9; };
export const trainTime = (s: State, min: number) => min * MIN * (1 - perk(s, 'talim'));
export function train(s: State, id: number, st: Stat, now: number): Fail {
  const b = findBrother(s, id);
  if (!b || !isFree(b)) return 'busy';
  const type = trainerOf(st);
  if (!level(s, type)) return 'nobuilding';
  if (b.stats[st] + 1 > trainCap(s, st)) return 'cap';
  if (s.brothers.filter((x) => x.training?.building === type).length >= level(s, type)) return 'slots';
  const c = TRAIN[b.stats[st] + 1];
  if (s.gold < c.gold) return 'gold';
  s.gold -= c.gold;
  b.status = 'training'; b.until = now + trainTime(s, c.min); b.training = { stat: st, building: type };
  return null;
}
export function pickTalent(s: State, id: number, t: string): Fail {
  const b = findBrother(s, id);
  if (!b || b.picks < 1 || b.talents.includes(t)) return 'gone';
  b.talents.push(t); b.picks--;
  return null;
}
export const feastCost = (s: State) => 12 * headcount(s) * (level(s, 'taverna') || 1);
export function feast(s: State, now: number): Fail {
  if (now < s.feastAt) return 'feast';
  if (s.gold < feastCost(s)) return 'gold';
  s.gold -= feastCost(s);
  s.feastAt = now + 8 * HOUR;
  for (const b of s.brothers) if (!['mission', 'captive'].includes(b.status)) shift(b, 20);
  return null;
}

// ---- Eşya
export function equip(s: State, id: number, itemId: number): Fail {
  const b = findBrother(s, id), it = s.items.find((x) => x.id === itemId);
  if (!b || !it) return 'gone';
  if (b.status === 'mission' || b.status === 'captive' || b.retired) return 'busy';
  s.items = s.items.filter((x) => x !== it);
  const old = b.gear[it.slot];
  if (old) s.items.push(old);
  b.gear[it.slot] = it;
  return null;
}
export function unequip(s: State, id: number, slot: Slot): Fail {
  const b = findBrother(s, id), it = b?.gear[slot];
  if (!b || !it) return 'gone';
  if (b.status === 'mission' || b.status === 'captive') return 'busy';
  delete b.gear[slot]; s.items.push(it);
  return null;
}
const matOf = (i: Item) => (i.slot === 'weapon' ? 'demir' : i.slot === 'armor' ? 'deri' : 'run') as keyof Mats;
export const scrapValue = (i: Item): Partial<Mats> => ({ [matOf(i)]: 1 + i.rarity * 2 });
export function scrap(s: State, itemId: number): Fail {
  const it = s.items.find((x) => x.id === itemId);
  if (!it) return 'gone';
  addMats(s, scrapValue(it), 1);
  s.items = s.items.filter((x) => x !== it);
  return null;
}
export const upgradeCost = (i: Item): Cost => ({ gold: [40, 90, 220, 600, 1500][i.rarity], mats: { [matOf(i)]: 2 + i.rarity * 3, parca: 1 + i.rarity } });
export function upgradeItem(s: State, itemId: number): Fail {
  const it = s.items.find((x) => x.id === itemId) ?? s.brothers.flatMap((b) => Object.values(b.gear)).find((x) => x?.id === itemId);
  if (!it) return 'gone';
  if (it.up) return 'maxed';
  if (it.slot === 'charm') return 'charm';
  if (level(s, 'demirci') < Math.max(1, it.rarity)) return 'smith';
  return pay(s, upgradeCost(it)) ?? (it.up = 1, null);
}
export const craftCost = (slot: Slot): Cost => ({ gold: 45, mats: slot === 'weapon' ? { demir: 3 } : slot === 'armor' ? { deri: 3 } : { run: 2, parca: 1 } });
export function craft(s: State, slot: Slot, path?: Path): Item | string {
  const l = level(s, 'demirci');
  if (!l) return 'nobuilding';
  const f = pay(s, craftCost(slot));
  if (f) return f;
  const rng = new Rng(s);
  let r = 0;
  while (r < Math.min(3, l) && rng.chance(0.12 + 0.09 * l)) r++;
  const it = makeItem(s, rng, r, slot, path);
  s.items.push(it);
  return it;
}

// ---- İnşa
export interface Cost { gold: number; mats: Partial<Mats> }
export const canPay = (s: State, c: Cost) => s.gold >= c.gold && MATS.every((m) => s.mats[m] >= (c.mats[m] ?? 0));
const addMats = (s: State, m: Partial<Mats>, k: number) => { for (const x of MATS) s.mats[x] += k * (m[x] ?? 0); };
function pay(s: State, c: Cost): Fail {
  if (s.gold < c.gold) return 'gold';
  if (!canPay(s, c)) return 'mats';
  s.gold -= c.gold; addMats(s, c.mats, -1);
  return null;
}
/** Seviye 0 -> 1 kurma, üstü yükseltme bedeli. */
export function buildCost(type: BuildingType, toLevel: number): Cost {
  const d = BUILDINGS[type], k = toLevel - 1;
  const mats = Object.fromEntries(Object.entries(d.mats).map(([m, n]) => [m, Math.round(n * 2 ** k)])) as Partial<Mats>;
  return { gold: Math.round((d.gold * 3.4 ** k) / 5) * 5, mats };
}
export function footprint(kind: 'b' | 'd', type: string) { return kind === 'b' ? BUILDINGS[type as BuildingType] : DECOS[type]; }
export function canPlace(s: State, kind: 'b' | 'd', type: string, x: number, y: number, ignore?: number): boolean {
  const f = footprint(kind, type);
  for (let i = 0; i < f.w; i++) for (let j = 0; j < f.h; j++) if (!isLand(x + i, y + j) || height(x + i, y + j) !== height(x, y)) return false;
  // Kapının önü (alt sıra) açık kalsın ki kardeşler girip çıkabilsin.
  const hit = (ox: number, oy: number, w: number, h: number) => x < ox + w && x + f.w > ox && y < oy + h && y + f.h > oy;
  if (kind === 'b' && !Array.from({ length: f.w }, (_, i) => i).some((i) => isLand(x + i, y + f.h) && height(x + i, y + f.h) === height(x, y))) return false;
  return !s.buildings.some((b) => b.id !== ignore && hit(b.x, b.y, BUILDINGS[b.type].w, BUILDINGS[b.type].h))
    && !s.decos.some((d) => d.id !== ignore && hit(d.x, d.y, DECOS[d.type].w, DECOS[d.type].h));
}
export function build(s: State, type: BuildingType, x: number, y: number): Building | string {
  if (level(s, type)) return 'gone';
  if (!canPlace(s, 'b', type, x, y)) return 'place';
  const f = pay(s, buildCost(type, 1));
  if (f) return f;
  const b: Building = { id: s.nextId++, type, level: 1, x, y };
  s.buildings.push(b);
  return b;
}
export function placeDeco(s: State, type: string, x: number, y: number): Deco | string {
  if (!canPlace(s, 'd', type, x, y)) return 'place';
  const f = pay(s, { gold: DECOS[type].gold, mats: {} });
  if (f) return f;
  const d: Deco = { id: s.nextId++, type, x, y };
  s.decos.push(d);
  return d;
}
export function move(s: State, id: number, x: number, y: number): Fail {
  const b = s.buildings.find((q) => q.id === id), d = s.decos.find((q) => q.id === id);
  const o = b ?? d;
  if (!o) return 'gone';
  if (!canPlace(s, b ? 'b' : 'd', o.type, x, y, id)) return 'place';
  o.x = x; o.y = y;
  return null;
}
export function removeDeco(s: State, id: number): Fail {
  const d = s.decos.find((q) => q.id === id);
  if (!d) return 'gone';
  s.decos = s.decos.filter((q) => q !== d);
  s.gold += Math.floor(DECOS[d.type].gold / 2);
  return null;
}
export function upgradeBlock(s: State, b: Building): Fail {
  if (b.level >= BUILDINGS[b.type].max) return 'maxed';
  if (b.type !== 'karargah' && b.level >= level(s, 'karargah')) return 'hq';
  return null;
}
export function upgradeBuilding(s: State, id: number): Fail {
  const b = s.buildings.find((q) => q.id === id);
  if (!b) return 'gone';
  return upgradeBlock(s, b) ?? pay(s, buildCost(b.type, b.level + 1)) ?? (b.level++, null);
}

export type { Offer };
