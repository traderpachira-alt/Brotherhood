import { describe, expect, it } from 'vitest';
import { BUILDINGS, DAY, DECOS, EVENTS, HOUR, MISSION, TIERS } from '../src/core/data';
import * as G from '../src/core/game';
import { capacity, makeBrother, saveBonus, score } from '../src/core/brothers';
import { makeOffer, preview, startRun } from '../src/core/missions';
import { Rng } from '../src/core/rng';
import { parseSave } from '../src/core/save';
import { tr } from '../src/text/tr';
import type { Brother, State } from '../src/core/types';

const T0 = new Date(2026, 0, 5, 12).getTime();
const game = (seed = 7) => G.newGame(T0, seed);
const send = (s: State, ids = [s.brothers[0].id], now = T0) => { const r = G.sendTeam(s, s.offers[0].id, ids, now); if (typeof r === 'string') throw new Error(r); return r; };

describe('zar', () => {
  it('d20 1-20 arasında ve dengeli', () => {
    const r = new Rng({ rng: 1 }), n = Array(21).fill(0);
    for (let i = 0; i < 40000; i++) n[r.d20().used]++;
    expect(n[0]).toBe(0);
    for (let i = 1; i <= 20; i++) expect(n[i]).toBeGreaterThan(1750), expect(n[i]).toBeLessThan(2250);
  });
  it('avantaj büyüğü, dezavantaj küçüğü alır; şans 1i yeniden atar', () => {
    const r = new Rng({ rng: 3 });
    for (let i = 0; i < 500; i++) {
      const a = r.d20(1), d = r.d20(-1);
      expect(a.used).toBe(Math.max(...a.dice)); expect(d.used).toBe(Math.min(...d.dice));
    }
    const ones = (re: boolean) => Array.from({ length: 20000 }, () => r.d20(0, re)).filter((x) => x.used === 1).length;
    expect(ones(true)).toBeLessThan(ones(false) / 5);
  });
});

describe('başlangıç', () => {
  it('harita geçerli: yapılar karada ve çakışmıyor', () => {
    const s = game();
    for (const b of s.buildings) expect(G.canPlace(s, 'b', b.type, b.x, b.y, b.id), b.type).toBe(true);
    for (const d of s.decos) expect(G.canPlace(s, 'd', d.type, d.x, d.y, d.id), `${d.type} ${d.x},${d.y}`).toBe(true);
    expect(s.offers.every((o) => o.tier === 1)).toBe(true);
    expect(s.brothers.length).toBeLessThan(capacity(s));
  });
  it('tüm metinler tanımlı', () => {
    for (const k of Object.keys(EVENTS)) expect(tr.events[k], k).toHaveLength(2);
    for (const m of Object.values(MISSION)) for (const e of m.events) expect(EVENTS[e], e).toBeDefined();
    for (const k of Object.keys(DECOS)) expect(tr.decos[k], k).toBeTruthy();
    const s = game(); const r = new Rng(s);
    for (let i = 0; i < 300; i++) for (const t of makeBrother(s, r, 1 + (i % 5), T0).traits) expect(tr.traits[t], t).toBeTruthy();
  });
});

describe('görev', () => {
  it('sonuç yola çıkarken belli; kaydı yeniden yüklemek değiştirmez', () => {
    const a = game(), b = parseSave(JSON.stringify(a))!;
    expect(send(a)).toEqual(send(b));
  });
  it('süre dolmadan alınamaz, iki kez alınamaz', () => {
    const s = game(), r = send(s);
    expect(G.claimRun(s, r.id, r.end - 1)).toBe('notback');
    expect(typeof G.claimRun(s, r.id, r.end)).toBe('object');
    expect(G.claimRun(s, r.id, r.end)).toBe('notback');
  });
  it('meşgul, tekrarlı ve kalabalık ekip reddedilir', () => {
    const s = game(), [a, b, c] = s.brothers.map((x) => x.id);
    expect(G.sendTeam(s, s.offers[0].id, [a, b, c], T0)).toBe('size');
    expect(G.sendTeam(s, s.offers[0].id, [a, a], T0)).toBe('team');
    send(s, [a]);
    expect(G.sendTeam(s, s.offers[0].id, [a], T0)).toBe('team');
  });
  it('gerçek kurallar tasarım tablosuna yakın', () => {
    // Her kademe için ekip bonusunu hedefe ayarlayıp sonuç dağılımına bakarız.
    [3, 5, 7, 9, 11].forEach((target, i) => {
      const s = game(i + 1), r = new Rng(s), tier = i + 1;
      let good = 0, dead = 0, lost = 0, people = 0; const N = 8000;
      for (let k = 0; k < N; k++) {
        const o = makeOffer(s, r, tier, T0, { depth: 2, type: 'av' });
        const team: Brother[] = Array.from({ length: o.size }, (_, j) => ({ ...makeBrother({ ...s, brothers: [] }, r, 1, T0), id: 1000 + j, traits: [], morale: 65,
          stats: { guc: target - (o.size > 1 ? 0 : 0), cev: target - 1, day: tier, aki: target - 1, kar: target - 1 } }));
        const pv = preview(s, o, team); team[0].stats.guc -= 0;
        const run = startRun(s, { ...o, dc: o.dc + pv.total - target }, team, T0);
        good += run.outcome === 'parlak' || run.outcome === 'basari' ? 1 : 0;
        people += team.length; dead += run.saves.filter((x) => x.fate === 'oldu').length; lost += run.saves.filter((x) => x.fate === 'esir').length;
      }
      expect(good / N, `kademe ${tier} başarı`).toBeGreaterThan(0.5); expect(good / N).toBeLessThan(0.8);
      expect(dead / people, `kademe ${tier} ölüm`).toBeGreaterThan(0.003); expect(dead / people).toBeLessThan(0.03);
      expect(lost).toBeGreaterThan(0);
    });
  }, 20000);
  it('esir: kurtarılırsa döner, süre dolarsa kaybedilir; ölünce ekipman kurtarılır', () => {
    const s = game(), [a, b] = s.brothers;
    G.equip(s, a.id, s.items.find((i) => i.slot === 'weapon')!.id);
    const r = send(s, [a.id, b.id]);
    r.outcome = 'basarisiz'; r.saves = [{ who: a.id, die: 1, bonus: 0, dc: 9, fate: 'oldu' }, { who: b.id, die: 1, bonus: 0, dc: 9, fate: 'esir' }]; r.loot.items = [];
    const n = s.items.length;
    G.claimRun(s, r.id, r.end);
    expect(s.graves[0].name).toBe(a.name);
    expect(s.items.length).toBe(n); // kimse dönmedi: ekipman gitti
    expect(b.status).toBe('captive');
    const off = s.offers.find((o) => o.captive === b.id)!;
    const s2 = parseSave(JSON.stringify(s))!;

    const c = s.brothers.find((x) => x.status === 'idle')!;
    const rr = G.sendTeam(s, off.id, [c.id], r.end); if (typeof rr === 'string') throw new Error(rr);
    rr.outcome = 'basari'; rr.saves = [];
    G.claimRun(s, rr.id, rr.end);
    expect(b.status).toBe('wounded');

    G.tick(s2, r.end + 49 * HOUR);
    expect(s2.brothers.some((x) => x.id === b.id)).toBe(false);
    expect(s2.graves[0].cause).toBe('kayip');
    expect(s2.offers.some((o) => o.captive)).toBe(false);
  });
  it('sağ dönen varsa ölenin ekipmanı gelir', () => {
    const s = game(), [a, b] = s.brothers;
    G.equip(s, a.id, s.items[0].id);
    const r = send(s, [a.id, b.id]); r.outcome = 'kismi'; r.loot.items = [];
    r.saves = [{ who: a.id, die: 1, bonus: 0, dc: 9, fate: 'oldu' }, { who: b.id, die: 15, bonus: 0, dc: 9, fate: 'saglam' }];
    const n = s.items.length; G.claimRun(s, r.id, r.end);
    expect(s.items.length).toBe(n + 1);
  });
});

describe('zaman', () => {
  it('uzun ara ile sık giriş aynı altını verir, kasa bir günde dolar', () => {
    const a = game(), b = game();
    G.tick(a, T0 + 6 * HOUR);
    for (let i = 1; i <= 360; i++) G.tick(b, T0 + i * 60_000);
    expect(a.gold).toBeCloseTo(b.gold, 3);
    const c = game(), d = game();
    G.tick(c, T0 + DAY); G.tick(d, T0 + 30 * DAY);
    expect(d.gold).toBeCloseTo(c.gold, 3);
  });
  it('saat geri alınırsa bir şey olmaz', () => { const s = game(), g = s.gold; G.tick(s, T0 - DAY); expect(s.gold).toBe(g); expect(s.last).toBe(T0); });
  it('adaylar her gün yenilenir', () => {
    const s = game(), ids = s.candidates.map((c) => c.id);
    G.tick(s, T0 + HOUR); expect(s.candidates.map((c) => c.id)).toEqual(ids);
    G.tick(s, T0 + DAY); expect(s.candidates.map((c) => c.id)).not.toEqual(ids);
  });
});

describe('karargah', () => {
  it('eğitim statı artırır, sınır ve yer kontrol edilir', () => {
    const s = game(); s.gold = 9999; s.mats = { demir: 99, deri: 99, run: 99, parca: 99 };
    const b = s.brothers[0]; b.stats.guc = 1;
    expect(G.train(s, b.id, 'guc', T0)).toBe('nobuilding');
    expect(typeof G.build(s, 'kisla', 5, 1)).toBe('string'); // çamla çakışır
    expect(typeof G.build(s, 'kisla', 8, 1)).toBe('object');
    expect(G.train(s, b.id, 'guc', T0)).toBeNull();
    expect(G.train(s, s.brothers[1].id, 'guc', T0)).toBe('slots');
    G.tick(s, b.until); expect(b.stats.guc).toBe(2); expect(b.status).toBe('idle');
    expect(G.train(s, b.id, 'guc', s.last)).toBe('cap');
  });
  it('diğer binalar karargahı geçemez, bedel düşer', () => {
    const s = game(); s.gold = 99999; s.mats = { demir: 99, deri: 99, run: 99, parca: 99 };
    const t = s.buildings.find((b) => b.type === 'taverna')!, h = s.buildings.find((b) => b.type === 'karargah')!;
    expect(G.upgradeBuilding(s, t.id)).toBe('hq');
    const g = s.gold; expect(G.upgradeBuilding(s, h.id)).toBeNull();
    expect(s.gold).toBe(g - G.buildCost('karargah', 2).gold);
    expect(G.upgradeBuilding(s, t.id)).toBeNull();
    expect(Object.keys(BUILDINGS)).toHaveLength(7);
  });
  it('kimse kalmazsa aday bedavadır', () => { const s = game(); s.brothers = []; s.gold = 0; expect(G.recruit(s, s.candidates[0].id, T0)).toBeNull(); });
  it('kapasite dolunca alınamaz', () => { const s = game(); s.gold = 9999; expect(G.recruit(s, s.candidates[0].id, T0)).toBeNull(); expect(G.recruit(s, s.candidates[0].id, T0)).toBe('full'); });
  it('kuşanılan silah skoru, zırh tehlike zarını artırır', () => {
    const s = game(), b = s.brothers[0], w = s.items.find((i) => i.path === 'kilic')!, before = score(b, 'guc');
    G.equip(s, b.id, w.id); expect(score(b, 'guc')).toBe(before + 1);
    const sv = saveBonus(b); b.gear.armor = { id: 999, slot: 'armor', rarity: 1, up: 0, look: 0, mods: [] }; expect(saveBonus(b)).toBe(sv + 2);
  });
  it('bozuk kayıt reddedilir', () => { expect(parseSave('{')).toBeNull(); expect(parseSave('{"v":1}')).toBeNull(); });
});

it('otomatik oyuncu: 40 gün oynanabilir ve ilerler', () => {
  const lines: string[] = [];
  for (const seed of [1, 2, 3, 4]) {
    const s = game(seed); let now = T0, deaths = 0; const reach: Record<number, number> = {};
    for (let step = 0; step < 40 * 6; step++) { // günde 6 giriş, her girişte 25 dk
      for (let k = 0; k < 5; k++) {
        G.tick(s, now);
        for (const r of [...s.runs]) if (G.isBack(r, now)) { const g = s.graves.length; G.claimRun(s, r.id, now); deaths += s.graves.length - g; }
        const hq = s.buildings.find((b) => b.type === 'karargah')!;
        if (!G.keeperOf(s) && s.brothers.length > 3) { const b = s.brothers.find((x) => x.status === 'idle'); if (b) G.setKeeper(s, b.id); }
        for (const c of [...s.candidates].sort((a, b) => b.grade - a.grade)) if (s.gold > G.candidateCost(s, c)) G.recruit(s, c.id, now);
        for (const type of ['kisla', 'okcu', 'demirci', 'manastir', 'mezarlik'] as const) { const sp = [[8, 1], [8, 9], [8, 12], [12, 8], [4, 12]]; for (const [x, y] of sp) if (typeof G.build(s, type, x, y) === 'object') break; }
        for (const b of [hq, ...s.buildings]) G.upgradeBuilding(s, b.id);
        for (const b of s.brothers) {
          while (b.picks) { G.pickTalent(s, b.id, 'kidem') === null || b.picks--; }
          for (const slot of ['weapon', 'armor', 'charm'] as const) { const best = s.items.filter((i) => i.slot === slot).sort((x, y) => y.rarity - x.rarity)[0]; if (best && (b.gear[slot]?.rarity ?? -1) < best.rarity) G.equip(s, b.id, best.id); }
        }
        for (const o of [...s.offers].sort((a, b) => b.tier - a.tier)) {
          const pool = s.brothers.filter((b) => b.status === 'idle').sort((a, b) => score(b, MISSION[o.type].main) - score(a, MISSION[o.type].main)).slice(0, o.size);
          if (pool.length && preview(s, o, pool).total >= [3, 5, 7, 9, 11][o.tier - 1] - 1) G.sendTeam(s, o.id, pool.map((b) => b.id), now);
        }
        if (s.gold > 100) for (const b of s.brothers.filter((x) => x.status === 'idle')) for (const st of ['guc', 'cev', 'day', 'aki'] as const) if (G.train(s, b.id, st, now) === null) break;
        reach[hq.level] ??= (now - T0) / DAY;
        now += 5 * 60_000;
      }
      now += 4 * HOUR - 25 * 60_000;
    }
    const hq = s.buildings.find((b) => b.type === 'karargah')!;
    lines.push(`tohum ${seed}: karargah sv ${hq.level} (gün ${Object.entries(reach).map(([l, d]) => `${l}:${d.toFixed(1)}`).join(' ')}) kardeş ${s.brothers.length} rütbe ${Math.max(...s.brothers.map((b) => b.rank))} mezar ${s.graves.length} altın ${Math.round(s.gold)} malz ${JSON.stringify(s.mats)}`);
    expect(hq.level).toBeGreaterThanOrEqual(3);
    expect(s.gold).toBeGreaterThanOrEqual(0);
  }
  console.log(lines.join('\n'));
}, 60000);
void TIERS;
