import { CAPTIVE_HOURS, CHAPTERS, DC_REWARD, DEPTH_REWARD, ERA_DC_MAX, EVENTS, EXPOSED, HOUR, JOB_GOLD, KINGDOM, MIN, MISSION, RAID, REP, REP_GAIN, ROYAL, STORY, STORY_TIER, TIERS } from './data';
import { bondLevel, bondOf, ctxAdv, ctxBonus, findBrother, flatBonus, hasReroll, level, makeItem, modsOf, perk, rollRarity, saveBonus, score } from './brothers';
import { Rng } from './rng';
import { MISSION_TEXT_COUNT } from '../text/names';
import { KINGDOMS, MATS, MISSION_TYPES, type Brother, type EventLog, type Kingdom, type Loot, type MissionType, type Offer, type Outcome, type Rep, type Run, type SaveLog, type State } from './types';

export const isSecret = (t: MissionType) => t in EXPOSED;
const needsTarget = (t: MissionType) => isSecret(t) || t === 'kusatma';
export const knownKingdoms = (s: State) => KINGDOMS.filter((k) => s.met[k]);
export const hostiles = (s: State) => knownKingdoms(s).filter((k) => s.rep[k] <= REP.hostile);

/** Bu söylentinin arkasında bir krallık var mı? Bizi sevenler daha sık iş getirir, düşmanlar getirmez. */
function pickGiver(s: State, rng: Rng, tier: number): Kingdom | undefined {
  const bag = knownKingdoms(s).filter((k) => s.rep[k] > REP.hostile).flatMap((k) => Array<Kingdom>(3 + Math.max(0, Math.floor(s.rep[k] / 15))).fill(k));
  return bag.length && rng.chance(tier === 1 ? 0.3 : 0.6) ? rng.pick(bag) : undefined;
}
export const eraDc = (s: State) => Math.min(ERA_DC_MAX, s.era.n - 1);
export function makeOffer(s: State, rng: Rng, tier: number, now: number, force: Partial<Offer> = {}): Offer {
  const giver = force.giver ?? (force.type ? undefined : pickGiver(s, rng, tier));
  const others = knownKingdoms(s).filter((k) => k !== giver);
  const jobs: Partial<Record<MissionType, number>> = giver ? KINGDOM[giver].jobs : Object.fromEntries(MISSION_TYPES.map((t) => [t, MISSION[t].weight]));
  const bag = MISSION_TYPES.filter((t) => !needsTarget(t) || (tier > 1 && others.length)).flatMap((t) => Array<MissionType>(jobs[t] ?? 0).fill(t));
  const type = force.type ?? rng.pick(bag);
  const target = force.target ?? (needsTarget(type) && giver && others.length ? (others.includes(KINGDOM[giver].rival) && rng.chance(0.5) ? KINGDOM[giver].rival : rng.pick(others)) : undefined);
  const depth = force.depth ?? rng.int(1, 3);
  const T = TIERS[tier - 1];
  return {
    id: s.nextId++, type, tier, depth, text: rng.int(0, MISSION_TEXT_COUNT - 1),
    dc: T.dc + depth - 2 + rng.int(-1, 1) + (force.royal ? ROYAL.dc : 0) + eraDc(s), events: T.events[depth - 1], minutes: Math.max(1, Math.round(T.min[depth - 1] * (0.9 + rng.next() * 0.2))),
    size: T.size, foe: rng.int(0, 2), expires: now + (12 + rng.int(0, 12)) * HOUR, ...(giver ? { giver } : {}), ...(target ? { target } : {}), ...force,
  };
}
/** Düşman krallığın baskını: karargahta savunulur, süresi kısadır. */
export const raidOffer = (s: State, rng: Rng, by: Kingdom, now: number): Offer => {
  const tier = Math.max(1, Math.min(5, (level(s, 'taverna') || 1) - rng.int(0, 1)));
  return makeOffer(s, rng, tier, now, { type: 'savunma', depth: 1, target: by, minutes: [3, 6, 10, 15, 20][tier - 1], size: TIERS[tier - 1].size + 1, expires: now + RAID.warn });
};
/** Hikaye bölümü; beşinci çağdan sonrası son bölümü yineler. */
export const chapterOf = (n: number) => Math.min(n, CHAPTERS.length) - 1;
export const storyOffer = (s: State, rng: Rng, now: number): Offer => {
  const c = CHAPTERS[chapterOf(s.era.n)], step = s.era.step, tier = (s.era.n === 1 ? STORY_TIER.first : STORY_TIER.later)[step];
  const o = makeOffer(s, rng, tier, now, { type: c.types[step], ...(c.by ? { giver: c.by } : {}), story: step, depth: 2, text: step, expires: now + 1e12 });
  // Ödül ilk zorluktan hesaplanır; her başarısız deneme yolu biraz daha öğretir.
  o.dc -= Math.min(STORY.easeMax, STORY.ease * (s.era.fails ?? 0));
  return o;
};
export const royalOffer = (s: State, rng: Rng, by: Kingdom, now: number): Offer => {
  const jobs = { halvard: 'av', karmen: 'kusatma', solmira: 'elci', morvane: 'harabe' } as const;
  return makeOffer(s, rng, Math.max(2, Math.min(5, level(s, 'taverna'))), now, { type: jobs[by], giver: by, royal: true, depth: 3, text: rng.int(0, 1), expires: now + ROYAL.stay });
};

export interface Preview {
  total: number; lead: number; leadScore: number; support: number; bond: number; affinity: number; departAdv: -1 | 0 | 1;
}
/**
 * Ekip bonusu: önder + destek + bağ + görev yatkınlığı.
 * Destek: önder dışındaki her kardeş +1, içlerinde bu işin ehli varsa bir +1 daha.
 */
export function preview(s: State, offer: Offer, team: Brother[]): Preview {
  const { main, second } = MISSION[offer.type];
  if (!team.length) return { total: 0, lead: 0, leadScore: 0, support: 0, bond: 0, affinity: 0, departAdv: 0 };
  const lead = team.reduce((a, b) => (score(b, main) + flatBonus(b) > score(a, main) + flatBonus(a) ? b : a));
  const leadScore = score(lead, main) + flatBonus(lead);
  const support = team.length - 1 + (team.some((b) => b !== lead && Math.max(score(b, main), score(b, second)) >= offer.tier + 1) ? 1 : 0);
  let bond = 0;
  for (let i = 0; i < team.length; i++) for (let j = i + 1; j < team.length; j++) bond = Math.max(bond, bondLevel(bondOf(s, team[i].id, team[j].id)));
  const native = team.some((b) => isNative(b, offer)) ? 1 : 0;
  const affinity = Math.max(-2, Math.min(2, team.reduce((a, b) => a + ctxBonus(b, { type: offer.type }), 0))) + native;
  const adv = Math.sign(team.reduce((a, b) => a + ctxAdv(b, { type: offer.type }), 0)) as -1 | 0 | 1;
  return { total: leadScore + support + bond + affinity, lead: lead.id, leadScore, support, bond, affinity, departAdv: adv };
}

/** İşi veren ya da hedef krallıktan gelen kardeş oraları bilir. */
export const isNative = (b: Brother, o: Offer) => !!b.home && (b.home === o.giver || b.home === o.target);

/** Kararlar ve zarlar yola çıkarken hesaplanır; oyuncu dönüşte açar. Yenilemek sonucu değiştirmez. */
export function startRun(s: State, offer: Offer, team: Brother[], now: number): Run {
  const rng = new Rng(s);
  const T = TIERS[offer.tier - 1];
  const pv = preview(s, offer, team);
  const teamReroll = team.some(hasReroll);

  const departBonus = Math.floor(pv.total / 2);
  const dr = rng.d20(pv.departAdv, teamReroll);
  const dt = dr.used + departBonus;
  const band = dr.used === 20 || dt >= 17 ? 1 : dr.used === 1 || dt <= 6 ? -1 : 0;

  const events: EventLog[] = [];
  const count = offer.events + (band < 0 ? 1 : 0);
  const keys = rng.shuffle(MISSION[offer.type].events).slice(0, count);
  // Bir krallık bizi düşman bellediyse yollarda ödül avcıları da olur.
  if (offer.type !== 'savunma' && hostiles(s).length && rng.chance(RAID.hunter)) keys.push('avci');
  for (const key of keys) {
    const def = EVENTS[key];
    let best = team[0], bestStat = def.stats[0], bestVal = -99, bonus = 0;
    for (const b of team) for (const st of def.stats) {
      const n = score(b, st) + ctxBonus(b, { tag: def.tag }) + flatBonus(b);
      const v = n + ctxAdv(b, { tag: def.tag }) * 3.3;
      if (v > bestVal) { best = b; bestStat = st; bestVal = v; bonus = n; }
    }
    const roll = rng.d20(band + ctxAdv(best, { tag: def.tag }), hasReroll(best));
    const delta = roll.used === 20 ? 2 : roll.used === 1 ? -2 : roll.used + bonus >= offer.dc ? 1 : -1;
    events.push({ key, who: best.id, stat: bestStat, roll, bonus, dc: offer.dc, delta });
  }
  const evSum = Math.max(-5, Math.min(5, events.reduce((a, e) => a + e.delta, 0)));

  const fr = rng.d20(0, teamReroll);
  const margin = fr.used + pv.total + evSum - offer.dc;
  const outcome: Outcome = fr.used === 1 || margin < -12 ? 'felaket' : fr.used === 20 || margin >= 8 ? 'parlak' : margin >= 0 ? 'basari' : margin >= -5 ? 'kismi' : 'basarisiz';

  const pen = { parlak: -1, basari: -1, kismi: 0, basarisiz: 3, felaket: 6 }[outcome];
  const saves: SaveLog[] = [];
  const hurt = new Set(events.filter((e) => e.roll.used === 1).map((e) => e.who));
  if (pen >= 0) {
    for (const b of team) {
      const die = rng.int(1, 20), bonus = saveBonus(b), dc = T.risk + pen;
      const diff = die + bonus - dc;
      const log: SaveLog = { who: b.id, die, bonus, dc, fate: hurt.has(b.id) ? 'yarali' : 'saglam' };
      if (die !== 20 && (die === 1 || diff < -9)) {
        log.fateDie = rng.int(1, 20);
        // Kurtarmada yeniden esir düşmek döngü yaratmasın: kader ya ölüm ya yaradır.
        log.fate = log.fateDie >= 9 ? (offer.captive || offer.type === 'savunma' ? 'yarali' : 'esir') : 'oldu';
      } else if (die !== 20 && diff < 0) log.fate = 'yarali';
      saves.push(log);
    }
  } else for (const b of team) if (hurt.has(b.id)) saves.push({ who: b.id, die: 1, bonus: 0, dc: 0, fate: 'yarali' });

  const cover = isSecret(offer.type) ? hide(rng, offer, outcome, team, saves.some((x) => x.fate === 'esir')) : undefined;
  const loot = rollLoot(s, rng, offer, outcome, team, cover?.level ?? 0);
  const speed = band > 0 ? 0.85 : band < 0 ? 1.15 : 1;
  return {
    id: s.nextId++, offer, team: team.map((b) => b.id), start: now, end: now + offer.minutes * MIN * speed, bonus: pv.total,
    depart: { roll: dr, bonus: departBonus, band }, events, final: { roll: fr, events: evSum, margin }, outcome, saves, loot, ...(cover ? { cover } : {}),
  };
}

/** Gizlilik zarı: ekibin en sinsi üyesi izleri örter. Parlak başarı iz bırakmaz, felaket ve esir düşen kardeş ele verir. */
function hide(rng: Rng, o: Offer, out: Outcome, team: Brother[], captured: boolean): NonNullable<Run['cover']> {
  const bonus = Math.max(...team.map((b) => Math.max(score(b, 'cev'), score(b, 'kar')) + ctxBonus(b, { tag: 'gizli' }) + flatBonus(b)));
  const dc = 8 + o.tier * 2 + { parlak: 0, basari: 0, kismi: 4, basarisiz: 7, felaket: 7 }[out];
  if (captured || out === 'felaket') return { bonus, dc, level: 2 };
  if (out === 'parlak') return { bonus, dc, level: 0 };
  const die = rng.int(1, 20);
  return { die, bonus, dc, level: die === 20 || (die !== 1 && die + bonus >= dc) ? 0 : 1 };
}
/** Sonucun krallıklardaki yankısı. Açık işler rakibi kızdırır, gizli işler ancak ortaya çıkarsa. */
export function repEffect(s: State, o: Offer, out: Outcome, cover: 0 | 1 | 2 = 0): Rep {
  const rep: Rep = {}, add = (k: Kingdom, n: number) => { if (n && s.met[k]) rep[k] = (rep[k] ?? 0) + n; };
  if (o.type === 'savunma') { if (o.target) add(o.target, { parlak: 8, basari: 6, kismi: 2, basarisiz: 0, felaket: 0 }[out]); return rep; }
  if (!o.giver) return rep;
  const gain = Math.round(REP_GAIN[out] * (o.tier === 1 ? 0.5 : 1) * (isSecret(o.type) ? 1.5 : 1) * (o.royal ? 2 : 1));
  // Zirveye yaklaştıkça dostluk zor büyür; rakibin payı ise dostluk derinleştikçe artar.
  const rep0 = s.rep[o.giver], up = gain > 0 && rep0 >= REP.ally ? Math.ceil(gain / 2) : gain;
  add(o.giver, up);
  const hit = EXPOSED[o.type];
  if (hit) { if (cover && o.target) add(o.target, -hit[cover - 1]); return rep; }
  if (o.type === 'kusatma' && o.target) add(o.target, -{ parlak: 6, basari: 5, kismi: 3, basarisiz: 2, felaket: 2 }[out]);
  else if (gain > 0) {
    const rival = KINGDOM[o.giver].rival, room = Math.max(0, s.rep[rival] - REP.grudge);
    add(rival, -Math.min(room, Math.round(gain * (rep0 >= REP.ally ? 1 : rep0 >= REP.friend ? 0.6 : 0.3))));
  }
  return rep;
}

function rollLoot(s: State, rng: Rng, o: Offer, out: Outcome, team: Brother[], cover: 0 | 1 | 2): Loot {
  const T = TIERS[o.tier - 1];
  const k = { parlak: 1.4, basari: 1, kismi: 0.5, basarisiz: 0, felaket: 0 }[out];
  const hard = 1 + DC_REWARD * (o.dc - T.dc);
  const greed = 1 + team.flatMap(modsOf).reduce((a, m) => a + (m.gold ?? 0), 0);
  const mats = { demir: 0, deri: 0, run: 0, parca: 0 };
  const bonus = o.giver ? KINGDOM[o.giver].perk : {};
  const n = Math.round(T.mats * DEPTH_REWARD[o.depth - 1] * k * (1 + (bonus.mats ?? 0)));
  const bias = { av: 'parca', koruma: 'demir', kesif: 'deri', harabe: 'run', elci: 'deri', casusluk: 'run', suikast: 'deri', kusatma: 'demir', savunma: 'demir', kurtarma: 'demir' } as const;
  for (let i = 0; i < n; i++) mats[rng.chance(0.55) ? bias[o.type] : rng.pick(MATS)]++;
  const items = [];
  if (k >= 1 && o.royal && o.giver) {
    const it = makeItem(s, rng, Math.max(2, rollRarity(rng, o.tier, true)));
    items.push({ ...it, from: o.giver, mods: [{ ...KINGDOM[o.giver].gift }, ...it.mods.slice(1)] });
  } else if (k > 0 && rng.chance(T.item * k * (1 + (bonus.item ?? 0)))) items.push(makeItem(s, rng, rollRarity(rng, o.tier, out === 'parlak')));
  const legacy = level(s, 'mezarlik') ? Math.min(0.3, s.graves.reduce((a, g) => a + 0.02 * (g.rank + 1), 0)) : 0;
  return {
    gold: Math.round(T.gold * DEPTH_REWARD[o.depth - 1] * k * greed * hard * (o.giver ? 1 + (bonus.gold ?? 0) : 1) * (JOB_GOLD[o.type] ?? 1) * (o.royal ? ROYAL.gold : 1) * (o.story !== undefined ? STORY.gold : 1) * (1 + perk(s, 'kese')) * (0.9 + rng.next() * 0.2)),
    mats, items,
    xp: Math.round(T.xp * DEPTH_REWARD[o.depth - 1] * Math.max(0.35, k) * hard * (1 + legacy) * (1 + (bonus.xp ?? 0)) * (o.royal ? ROYAL.xp : 1) * (o.story !== undefined ? STORY.xp : 1) * (1 + perk(s, 'yemin'))),
    rep: repEffect(s, o, out, cover),
  };
}

/** Kurtarma teklifi; esir düşüren görevin kademesinde. */
export function rescueOffer(s: State, rng: Rng, from: Offer, who: Brother, now: number): Offer {
  return makeOffer(s, rng, from.tier, now, { type: 'kurtarma', depth: 1, foe: from.foe, captive: who.id, expires: now + CAPTIVE_HOURS * HOUR });
}
export const teamOf = (s: State, r: Run) => r.team.map((id) => findBrother(s, id)).filter((b): b is Brother => !!b);
