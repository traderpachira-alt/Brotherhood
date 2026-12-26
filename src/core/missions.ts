import { CAPTIVE_HOURS, DC_REWARD, DEPTH_REWARD, EVENTS, HOUR, MIN, MISSION, TIERS } from './data';
import { bondLevel, bondOf, ctxAdv, ctxBonus, findBrother, flatBonus, hasReroll, level, makeItem, modsOf, rollRarity, saveBonus, score } from './brothers';
import { Rng } from './rng';
import { MISSION_TEXT_COUNT } from '../text/names';
import { MATS, MISSION_TYPES, type Brother, type EventLog, type Loot, type MissionType, type Offer, type Outcome, type Run, type SaveLog, type State } from './types';

export function makeOffer(s: State, rng: Rng, tier: number, now: number, force: Partial<Offer> = {}): Offer {
  const bag = MISSION_TYPES.flatMap((t) => Array<MissionType>(MISSION[t].weight).fill(t));
  const type = force.type ?? rng.pick(bag);
  const depth = force.depth ?? rng.int(1, 3);
  const T = TIERS[tier - 1];
  return {
    id: s.nextId++, type, tier, depth, text: rng.int(0, MISSION_TEXT_COUNT - 1),
    dc: T.dc + depth - 2 + rng.int(-1, 1), events: T.events[depth - 1], minutes: Math.max(1, Math.round(T.min[depth - 1] * (0.9 + rng.next() * 0.2))),
    size: T.size, halvard: tier >= 2 && s.rep.halvard >= 0 && rng.chance(0.35), foe: rng.int(0, 2), expires: now + (12 + rng.int(0, 12)) * HOUR, ...force,
  };
}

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
  const affinity = Math.max(-2, Math.min(2, team.reduce((a, b) => a + ctxBonus(b, { type: offer.type }), 0)));
  const adv = Math.sign(team.reduce((a, b) => a + ctxAdv(b, { type: offer.type }), 0)) as -1 | 0 | 1;
  return { total: leadScore + support + bond + affinity, lead: lead.id, leadScore, support, bond, affinity, departAdv: adv };
}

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
        log.fate = log.fateDie >= 9 ? (offer.captive ? 'yarali' : 'esir') : 'oldu';
      } else if (die !== 20 && diff < 0) log.fate = 'yarali';
      saves.push(log);
    }
  } else for (const b of team) if (hurt.has(b.id)) saves.push({ who: b.id, die: 1, bonus: 0, dc: 0, fate: 'yarali' });

  const loot = rollLoot(s, rng, offer, outcome, team);
  const speed = band > 0 ? 0.85 : band < 0 ? 1.15 : 1;
  return {
    id: s.nextId++, offer, team: team.map((b) => b.id), start: now, end: now + offer.minutes * MIN * speed, bonus: pv.total,
    depart: { roll: dr, bonus: departBonus, band }, events, final: { roll: fr, events: evSum, margin }, outcome, saves, loot,
  };
}

function rollLoot(s: State, rng: Rng, o: Offer, out: Outcome, team: Brother[]): Loot {
  const T = TIERS[o.tier - 1];
  const k = { parlak: 1.4, basari: 1, kismi: 0.5, basarisiz: 0, felaket: 0 }[out];
  const hard = 1 + DC_REWARD * (o.dc - T.dc);
  const greed = 1 + team.flatMap(modsOf).reduce((a, m) => a + (m.gold ?? 0), 0);
  const mats = { demir: 0, deri: 0, run: 0, parca: 0 };
  const n = Math.round(T.mats * DEPTH_REWARD[o.depth - 1] * k);
  const bias = { av: 'parca', koruma: 'demir', kesif: 'deri', harabe: 'run', elci: 'deri', kurtarma: 'demir' } as const;
  for (let i = 0; i < n; i++) mats[rng.chance(0.55) ? bias[o.type] : rng.pick(MATS)]++;
  const items = [];
  if (k > 0 && rng.chance(T.item * k)) items.push(makeItem(s, rng, rollRarity(rng, o.tier, out === 'parlak')));
  const legacy = level(s, 'mezarlik') ? Math.min(0.3, s.graves.reduce((a, g) => a + 0.02 * (g.rank + 1), 0)) : 0;
  return {
    gold: Math.round(T.gold * DEPTH_REWARD[o.depth - 1] * k * greed * hard * (o.halvard ? 1.2 : 1) * (0.9 + rng.next() * 0.2)),
    mats, items,
    xp: Math.round(T.xp * DEPTH_REWARD[o.depth - 1] * Math.max(0.35, k) * hard * (1 + legacy)),
    rep: o.halvard ? { parlak: 6, basari: 4, kismi: 1, basarisiz: -2, felaket: -4 }[out] : 0,
  };
}

/** Kurtarma teklifi; esir düşüren görevin kademesinde. */
export function rescueOffer(s: State, rng: Rng, from: Offer, who: Brother, now: number): Offer {
  return makeOffer(s, rng, from.tier, now, { type: 'kurtarma', depth: 1, halvard: false, foe: from.foe, captive: who.id, expires: now + CAPTIVE_HOURS * HOUR });
}
export const teamOf = (s: State, r: Run) => r.team.map((id) => findBrother(s, id)).filter((b): b is Brother => !!b);
