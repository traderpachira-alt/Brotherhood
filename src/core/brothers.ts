import { AGE, CAPACITY, DAY, PATH_STATS, PERK, RANK_BONUS, RANK_XP, STAT_MAX, TALENTS, TRAITS, WEAPON_POWER, ARMOR_SAVE, MOD_POOL, STRONG_MODS } from './data';
import { Rng } from './rng';
import { NAMES, ORIGIN_COUNT } from '../text/names';
import { PATHS, STATS, type Brother, type Item, type MissionType, type Mod, type Path, type Perk, type Slot, type Stat, type State, type Stats, type Tag } from './types';

export const bondKey = (a: number, b: number) => (a < b ? `${a}|${b}` : `${b}|${a}`);
export const bondOf = (s: State, a: number, b: number) => s.bonds[bondKey(a, b)] ?? 0;
export const bondLevel = (n: number) => (n >= 10 ? 2 : n >= 3 ? 1 : 0);
export const findBrother = (s: State, id: number) => s.brothers.find((b) => b.id === id);
export const level = (s: State, type: string) => s.buildings.find((b) => b.type === type)?.level ?? 0;
export const capacity = (s: State) => CAPACITY[Math.max(0, level(s, 'karargah') - 1)];
/** Esirler ve emekliler yatak tutmaz. */
export const headcount = (s: State) => s.brothers.filter((b) => b.status !== 'captive' && !b.retired).length;
/** Göreve ya da eğitime gidebilecek olanlar. */
export const isFree = (b: Brother) => b.status === 'idle' && !b.retired;
/** Miras bonusunun toplam etkisi. */
export const perk = (s: State, p: Perk) => (s.legacy.perks[p] ?? 0) * PERK[p].per;
export const retireAge = (s: State) => AGE.retire + perk(s, 'omur');
/** Eceliyle ölüm yaşı; kişiye göre sabit. */
export const endAge = (s: State, b: Brother) => AGE.end + perk(s, 'omur') + ((b.id * 7) % AGE.spread);
export const wornAt = (s: State, age: number) => AGE.wear.filter((a) => age >= a + perk(s, 'omur')).length;
/** Yaşın etkisi: beden yorulur, akıl ve dil olgunlaşır. */
export const ageMod = (b: Brother, stat: Stat) => (!b.worn ? 0 : stat === 'aki' || stat === 'kar' ? 1 : -b.worn);
export const ageOf = (b: Brother, now: number) => Math.floor((now - b.born) / DAY);
export const pathOf = (b: Brother): Path | undefined => b.gear.weapon?.path;

export function modsOf(b: Brother): Mod[] {
  return [
    ...b.traits.flatMap((t) => TRAITS[t]?.mods ?? []),
    ...b.talents.flatMap((t) => TALENTS[t]?.mods ?? []),
    ...Object.values(b.gear).flatMap((i) => i?.mods ?? []),
  ];
}

export const weaponPower = (i: Item) => WEAPON_POWER[i.rarity] + i.up;
export const armorSave = (i: Item) => ARMOR_SAVE[i.rarity] + i.up;
export const moraleMod = (b: Brother) => (b.morale < 30 ? -1 : b.morale >= 85 ? 1 : 0);

/** Stat + silah + rütbe + moral; görev ve olaydan bağımsız temel güç. */
export function score(b: Brother, stat: Stat): number {
  const w = b.gear.weapon;
  const weapon = w?.path && PATH_STATS[w.path].includes(stat) ? weaponPower(w) : 0;
  const mods = modsOf(b).reduce((a, m) => a + (m.stat === stat ? (m.n ?? 0) : 0), 0);
  return b.stats[stat] + ageMod(b, stat) + weapon + RANK_BONUS[b.rank] + mods + moraleMod(b);
}

const matching = (b: Brother, ctx: { type?: MissionType; tag?: Tag }) =>
  modsOf(b).filter((m) => (ctx.type && m.type === ctx.type) || (ctx.tag && m.tag === ctx.tag));
export const ctxBonus = (b: Brother, ctx: { type?: MissionType; tag?: Tag }) => matching(b, ctx).reduce((a, m) => a + (m.n ?? 0), 0);
export const ctxAdv = (b: Brother, ctx: { type?: MissionType; tag?: Tag }) => Math.sign(matching(b, ctx).reduce((a, m) => a + (m.adv ?? 0), 0));
/** 'kidem' gibi koşulsuz bonuslar. */
export const flatBonus = (b: Brother) => modsOf(b).reduce((a, m) => a + (m.n && !m.type && !m.tag && !m.stat ? m.n : 0), 0);
export const hasReroll = (b: Brother) => modsOf(b).some((m) => m.reroll);
export const saveBonus = (b: Brother) =>
  b.stats.day + ageMod(b, 'day') + (b.gear.armor ? armorSave(b.gear.armor) : 0) + modsOf(b).reduce((a, m) => a + (m.save ?? 0), 0) + moraleMod(b);

/** Yatkın olduğu yollar, en uygundan başlayarak. */
export function bestPaths(b: Brother): Path[] {
  const fit = (p: Path) => PATH_STATS[p].reduce((a, st, i) => a + b.stats[st] * (i === 0 ? 1.5 : 1), 0);
  return [...PATHS].sort((x, y) => fit(y) - fit(x));
}

export function makeBrother(s: State, rng: Rng, grade: number, now: number): Brother {
  // Kalite toplam stat puanını belirler; dağılım kişiye göre sivrilir.
  let points = -1 + grade * 2 + rng.int(0, 1);
  const stats: Stats = { guc: 0, cev: 0, day: 0, aki: 0, kar: 0 };
  const order = rng.shuffle(STATS);
  if (rng.chance(0.7)) { stats[order[4]] -= rng.int(1, 2); points += 1; }
  while (points > 0) {
    const st = rng.chance(0.5) ? order[0] : rng.pick(order.slice(0, 4));
    if (stats[st] < Math.min(4, 1 + grade)) stats[st]++;
    points--;
  }
  const traits: string[] = [];
  const add = (good: boolean) => {
    const opts = Object.entries(TRAITS).filter(([k, t]) => t.good === good && !traits.includes(k) && !traits.some((h) => t.bans?.includes(h)));
    if (opts.length) traits.push(rng.pick(opts)[0]);
  };
  add(true);
  if (rng.chance(0.75 - grade * 0.1)) add(false);
  if (grade >= 3 && rng.chance(0.25 * (grade - 2))) add(true);
  const used = new Set([...s.brothers.map((b) => b.name), ...s.graves.map((g) => g.name), ...s.candidates.map((c) => c.brother.name)]);
  const free = NAMES.filter((n) => !used.has(n));
  return {
    id: s.nextId++, name: rng.pick(free.length ? free : NAMES), face: rng.int(0, 4),
    born: now - rng.int(16, 24) * DAY - rng.int(0, DAY - 1), origin: rng.int(0, ORIGIN_COUNT - 1),
    stats, traits, talents: [], picks: 0, rank: 0, xp: 0, morale: 65, status: 'idle', until: 0, gear: {}, done: 0, joined: now,
  };
}

/** Rütbe atladıysa true. */
export function addXp(b: Brother, xp: number): boolean {
  b.xp += xp;
  let up = false;
  while (b.rank < RANK_XP.length - 1 && b.xp >= RANK_XP[b.rank + 1]) { b.rank++; b.picks++; up = true; }
  return up;
}
export function talentOptions(b: Brother): string[] {
  if (b.picks < 1) return [];
  const p = pathOf(b);
  const open = Object.keys(TALENTS).filter((t) => !b.talents.includes(t));
  const own = open.filter((t) => p && TALENTS[t].path === p);
  const general = open.filter((t) => !TALENTS[t].path);
  return [...own, ...general].slice(0, 4);
}
export const trainTarget = (b: Brother, st: Stat) => (b.stats[st] >= STAT_MAX ? null : b.stats[st] + 1);

export function makeItem(s: State, rng: Rng, rarity: number, slot?: Slot, path?: Path): Item {
  const sl = slot ?? rng.pick<Slot>(['weapon', 'weapon', 'armor', 'charm']);
  const mods: Mod[] = [];
  const count = sl === 'charm' ? 1 + Math.floor(rarity / 2) : Math.floor(rarity / 2);
  for (const m of rng.shuffle(MOD_POOL).slice(0, count)) mods.push({ ...m });
  if (rarity === 4) mods[0] = { ...rng.pick(STRONG_MODS) };
  return { id: s.nextId++, slot: sl, ...(sl === 'weapon' ? { path: path ?? rng.pick(PATHS) } : {}), rarity, up: 0, look: rng.int(0, 2), mods };
}
/** Kademeye göre nadirlik. */
export function rollRarity(rng: Rng, tier: number, lucky = false): number {
  let r = 0;
  const p = [0.2, 0.35, 0.5, 0.6, 0.7][tier - 1] + (lucky ? 0.15 : 0);
  while (r < Math.min(4, tier) && rng.chance(p)) r++;
  return r;
}
