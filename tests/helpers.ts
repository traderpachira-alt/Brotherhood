import { MISSION } from '../src/core/data';
import * as G from '../src/core/game';
import { isFree, score } from '../src/core/brothers';
import { preview } from '../src/core/missions';
import { KINGDOMS, type State } from '../src/core/types';

export const T0 = new Date(2026, 0, 5, 12).getTime();
export const game = (seed = 7) => G.newGame(T0, seed);
/** Sıradan bir oyuncunun tek girişi. */
export function visit(s: State, now: number, stay = false) {
  for (const r of [...s.runs]) if (G.isBack(r, now)) G.claimRun(s, r.id, now);
  const hq = s.buildings.find((b) => b.type === 'karargah')!;
  if (!G.keeperOf(s) && s.brothers.length > 3) { const b = s.brothers.find((x) => x.status === 'idle'); if (b) G.setKeeper(s, b.id); }
  for (const c of [...s.candidates].sort((a, b) => b.grade - a.grade)) if (s.gold > G.candidateCost(s, c)) G.recruit(s, c.id, now);
  for (const type of ['kisla', 'okcu', 'demirci', 'manastir', 'mezarlik'] as const) { const sp = [[18, 10], [10, 15], [16, 14], [19, 17], [11, 19], [6, 11]]; for (const [x, y] of sp) if (typeof G.build(s, type, x, y) === 'object') break; }
  for (const b of [hq, ...s.buildings]) G.upgradeBuilding(s, b.id);
  for (const b of s.brothers) {
    while (b.picks) { G.pickTalent(s, b.id, 'kidem') === null || b.picks--; }
    for (const slot of ['weapon', 'armor', 'charm'] as const) { const best = s.items.filter((i) => i.slot === slot).sort((x, y) => y.rarity - x.rarity)[0]; if (best && (b.gear[slot]?.rarity ?? -1) < best.rarity) G.equip(s, b.id, best.id); }
  }
  if (!stay) for (const o of [...s.offers].sort((a, b) => b.tier - a.tier)) {
    const pool = s.brothers.filter(isFree).sort((a, b) => score(b, MISSION[o.type].main) - score(a, MISSION[o.type].main)).slice(0, o.size);
    if (pool.length && (o.story !== undefined || preview(s, o, pool).total >= o.dc - 8)) G.sendTeam(s, o.id, pool.map((b) => b.id), now);
  }
  if (s.caravan) for (const g of [...s.caravan.goods]) if (s.gold > 3 * G.priceOf(s, g)) G.buyGood(s, g.id);
  for (const k of KINGDOMS) if (s.gold > 10 * G.giftCost(s)) G.gift(s, k, now);
  if (s.gold > 100) for (const b of s.brothers.filter(isFree)) for (const st of ['guc', 'cev', 'day', 'aki'] as const) if (G.train(s, b.id, st, now) === null) break;
}
