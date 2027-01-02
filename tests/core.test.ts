import { describe, expect, it } from 'vitest';
import { CHAPTERS, STORY_NEED, BUILDINGS, KINGDOM, DAY, DECOS, EVENTS, HOUR, MISSION, TIERS } from '../src/core/data';
import * as G from '../src/core/game';
import { ageOf, capacity, endAge, headcount, isFree, makeBrother, perk, saveBonus, score } from '../src/core/brothers';
import { hostiles, makeOffer, preview, repEffect, startRun } from '../src/core/missions';
import { Rng } from '../src/core/rng';
import { parseSave } from '../src/core/save';
import { tr } from '../src/text/tr';
import { MAP_H, MAP_W, PLAZA, RAMPS, SCENERY, TERRAIN, V1_OFFSET, canStep, height, isLand, isWalkable } from '../src/core/map';
import { KINGDOMS, MISSION_TYPES, PERKS, type Kingdom } from '../src/core/types';
import type { Brother, State } from '../src/core/types';

import { T0, game, visit } from './helpers';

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
    for (const k of MISSION_TYPES) { expect(tr.types[k], k).toBeTruthy(); expect(tr.missions[k], k).toHaveLength(4); }
    for (const k of KINGDOMS) { expect(tr.kingdoms[k].letter).toHaveLength(2); expect(tr.royal[k]).toHaveLength(2); }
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
    [4, 6, 8, 11, 13].forEach((target, i) => {
      const s = game(i + 1), r = new Rng(s), tier = i + 1;
      let good = 0, dead = 0, lost = 0, people = 0; const N = 8000;
      for (let k = 0; k < N; k++) {
        const o = makeOffer(s, r, tier, T0, { depth: 2, type: 'av' });
        const team: Brother[] = Array.from({ length: o.size }, (_, j) => ({ ...makeBrother({ ...s, brothers: [] }, r, 1, T0), id: 1000 + j, traits: [], morale: 65,
          stats: { guc: target, cev: target - 1, day: tier, aki: target - 1, kar: target - 1 } }));
        const pv = preview(s, o, team);
        const run = startRun(s, { ...o, dc: TIERS[i].dc + pv.total - target }, team, T0);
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
    expect(typeof G.build(s, 'kisla', 10, 4)).toBe('string'); // karargahla çakışır
    expect(typeof G.build(s, 'kisla', 18, 10)).toBe('object');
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
    const s = game(seed); let now = T0; const reach: Record<number, number> = {}; const trail: string[] = [];
    for (let step = 0; step < 40 * 6; step++) { // günde 6 giriş, her girişte 25 dk
      for (let k = 0; k < 5; k++) {
        G.tick(s, now);
        visit(s, now);
        if (step % 6 === 0 && k === 0 && [60, 120, 180, 234].includes(step)) trail.push(KINGDOMS.map((q) => s.rep[q]).join('/'));
        const hq = s.buildings.find((b) => b.type === 'karargah')!;
        reach[hq.level] ??= (now - T0) / DAY;
        now += 5 * 60_000;
      }
      now += 4 * HOUR - 25 * 60_000;
    }
    const hq = s.buildings.find((b) => b.type === 'karargah')!;
    lines.push(`tohum ${seed}: karargah sv ${hq.level} (gün ${Object.entries(reach).map(([l, d]) => `${l}:${d.toFixed(1)}`).join(' ')}) kardeş ${s.brothers.length} rütbe ${Math.max(...s.brothers.map((b) => b.rank))} mezar ${s.graves.length} altın ${Math.round(s.gold)} itibar ${JSON.stringify(s.rep)} gün10/20/30/39 ${trail.join(' | ')} baskın ${s.news.filter((n) => n.key.startsWith('raid')).length}`);
    expect(hq.level).toBeGreaterThanOrEqual(3);
    expect(s.gold).toBeGreaterThanOrEqual(0);
  }
  console.log(lines.join('\n'));
}, 60000);

describe('harita', () => {
  const land: [number, number][] = [];
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) if (isWalkable(x, y)) land.push([x, y]);
  it('satırlar eşit, her kara karosuna meydandan yürünür', () => {
    expect(TERRAIN.every((r) => r.length === MAP_W)).toBe(true);
    const seen = new Set([`${PLAZA.x},${PLAZA.y}`]), q = [[PLAZA.x, PLAZA.y]];
    while (q.length) { const [x, y] = q.pop()!; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${x + a},${y + b}`; if (!seen.has(k) && canStep(x, y, x + a, y + b)) { seen.add(k); q.push([x + a, y + b]); } } }
    expect(land.filter(([x, y]) => !seen.has(`${x},${y}`))).toEqual([]);
  });
  it('kat değişimi yalnızca rampadan olur ve adım iki yönlüdür', () => {
    for (const [x, y] of land) for (const [a, b] of [[1, 0], [0, 1]]) { expect(canStep(x, y, x + a, y + b)).toBe(canStep(x + a, y + b, x, y)); if (isLand(x, y) && isLand(x + a, y + b) && height(x, y) !== height(x + a, y + b)) expect(canStep(x, y, x + a, y + b)).toBe(false); }
    expect(RAMPS).toHaveLength(4);
  });
  it('manzara karada durur, birbirine girmez', () => {
    const used = new Set<string>();
    for (const o of SCENERY) for (let i = 0; i < o.w; i++) for (let j = 0; j < o.h; j++) { const k = `${o.x + i},${o.y + j}`; expect(height(o.x + i, o.y + j), `${o.type} ${k}`).toBeGreaterThanOrEqual(0); expect(used.has(k), `${o.type} ${k}`).toBe(false); used.add(k); }
  });
  it('ilk sürümün bütün karası yeni haritada düz ve boş; eski kayıt taşınır', () => {
    const OLD = ['....##########....', '..##############..', '.################.', '.################.', ...Array(10).fill('##################'), '.#################', '.################.', '..###############.', '...############...', '.....########.....'];
    OLD.forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') { const a = x + V1_OFFSET.x, b = y + V1_OFFSET.y; expect(isLand(a, b) && height(a, b) === 0, `${x},${y} -> ${a},${b}`).toBe(true); } }));
    const v1 = { ...game(), v: 1, buildings: [{ id: 1, type: 'karargah', level: 2, x: 7, y: 5 }, { id: 2, type: 'taverna', level: 1, x: 3, y: 10 }], decos: [{ id: 3, type: 'cam1', x: 4, y: 1 }] };
    const s = parseSave(JSON.stringify(v1))!;
    expect(s.v).toBe(4); expect(s.buildings[0]).toMatchObject({ x: 13, y: 12, level: 2 });
    for (const b of s.buildings) expect(G.canPlace(s, 'b', b.type, b.x, b.y, b.id)).toBe(true);
    expect(parseSave(JSON.stringify(s))).toEqual(s);
  });
});
it('kalabalık ekip: her ek kardeş bonusu ve başarı şansını artırır', () => {
  const s = game(5), r = new Rng(s), o = makeOffer(s, r, 2, T0, { type: 'av', depth: 2 });
  for (const b of s.brothers) { b.traits = []; b.stats = { guc: 1, cev: 0, day: 0, aki: 0, kar: 0 }; }
  const win = (n: number) => { let k = 0; for (let i = 0; i < 6000; i++) if (['parlak', 'basari'].includes(startRun(s, o, s.brothers.slice(0, n), T0).outcome)) k++; return k / 6000; };
  expect([1, 2, 3].map((n) => preview(s, o, s.brothers.slice(0, n)).total)).toEqual([1, 2, 3]);
  const w = [win(1), win(2), win(3)]; expect(w[1]).toBeGreaterThan(w[0] + 0.03); expect(w[2]).toBeGreaterThan(w[1] + 0.03);
});
it('zorluk görevden göreve değişir', () => {
  const s = game(9), r = new Rng(s), dcs = new Set(Array.from({ length: 200 }, () => makeOffer(s, r, 1, T0).dc));
  expect([...dcs].sort((a, b) => a - b)).toEqual([9, 10, 11, 12, 13]);
});

describe('dünya', () => {
  const world = (seed = 3, lv = 3) => { const s = game(seed); s.buildings.find((b) => b.type === 'taverna')!.level = lv; G.tick(s, T0 + 1000); return s; };
  it('krallıklarla taverna seviyesiyle tanışılır', () => {
    const met = (lv: number) => KINGDOMS.filter((k) => world(3, lv).met[k]);
    expect(met(1)).toEqual(['halvard']); expect(met(2)).toEqual(['halvard', 'karmen', 'solmira']); expect(met(3)).toHaveLength(4);
  });
  it('işler krallığa uyar: hedef tanınan ve başka bir krallıktır, gizli iş kolay kademede çıkmaz', () => {
    for (const lv of [1, 2, 3]) {
      const s = world(5, lv), r = new Rng(s), seen = new Set<string>();
      for (let i = 0; i < 4000; i++) {
        const o = makeOffer(s, r, 1 + (i % 5), T0); seen.add(o.type);
        if (o.giver) { expect(s.met[o.giver]).toBe(true); expect(KINGDOM[o.giver].jobs[o.type]).toBeGreaterThan(0); }
        if (['casusluk', 'suikast', 'kusatma'].includes(o.type)) { expect(o.tier).toBeGreaterThan(1); expect(o.giver).toBeDefined(); expect(o.target).toBeDefined(); expect(o.target).not.toBe(o.giver); expect(s.met[o.target!]).toBe(true); } else expect(o.target).toBeUndefined();
        expect(['savunma', 'kurtarma']).not.toContain(o.type);
      }
      expect(seen.has('suikast')).toBe(lv >= 2);
    }
  });
  it('düşman krallık iş vermez', () => { const s = world(); for (const k of KINGDOMS) s.rep[k] = -50; const r = new Rng(s); for (let i = 0; i < 500; i++) expect(makeOffer(s, r, 3, T0).giver).toBeUndefined(); });
  it('itibar dengesi: açık iş rakibi, ortaya çıkan gizli iş hedefi kızdırır', () => {
    const s = world(), o = (type: 'koruma' | 'suikast' | 'casusluk' | 'kusatma', x = {}) => makeOffer(s, new Rng(s), 3, T0, { type, giver: 'halvard', ...(type === 'koruma' ? {} : { target: 'solmira' as Kingdom }), ...x });
    expect(repEffect(s, o('koruma'), 'basari')).toEqual({ halvard: 4, karmen: -1 });
    expect(repEffect(s, o('casusluk'), 'basari', 0)).toEqual({ halvard: 6 });
    expect(repEffect(s, o('casusluk'), 'basari', 1)).toEqual({ halvard: 6, solmira: -8 });
    expect(repEffect(s, o('suikast'), 'basari', 2)).toEqual({ halvard: 6, solmira: -28 });
    expect(repEffect(s, o('kusatma'), 'basari')).toEqual({ halvard: 4, solmira: -5 });
    expect(repEffect(s, o('koruma', { royal: true }), 'basari')).toEqual({ halvard: 8, karmen: -2 });
    s.rep.halvard = 45; expect(repEffect(s, o('koruma'), 'basari')).toEqual({ halvard: 4, karmen: -2 });
    s.rep.halvard = 80; expect(repEffect(s, o('koruma'), 'basari')).toEqual({ halvard: 2, karmen: -4 });
  });
  it('gizlilik zarı: sinsi ekip saklanır, esir ya da felaket ele verir', () => {
    const s = world(8), o = makeOffer(s, new Rng(s), 3, T0, { type: 'casusluk', giver: 'solmira', target: 'morvane', depth: 2 });
    const rate = (cev: number) => { for (const b of s.brothers) { b.traits = []; b.stats = { guc: 2, cev, day: 2, aki: 2, kar: cev }; } let hid = 0; for (let i = 0; i < 4000; i++) { const r = startRun(s, o, s.brothers, T0); if (r.outcome === 'felaket' || r.saves.some((x) => x.fate === 'esir')) expect(r.cover!.level).toBe(2); if (r.outcome === 'parlak' && !r.saves.some((x) => x.fate === 'esir')) expect(r.cover!.level).toBe(0); if (!r.cover!.level) hid++; } return hid / 4000; };
    const low = rate(1), high = rate(5); expect(high).toBeGreaterThan(low + 0.15); expect(high).toBeLessThan(0.97);
    expect(startRun(s, makeOffer(s, new Rng(s), 2, T0, { type: 'av' }), s.brothers, T0).cover).toBeUndefined();
  });
  it('dostluk: mühürlü görev garantili armağan, gönüllü ve bekleme süresi', () => {
    const s = world(11); s.rep.karmen = 75; G.tick(s, T0 + 2000);
    const o = s.offers.find((x) => x.royal)!; expect(o).toMatchObject({ giver: 'karmen', type: 'kusatma', depth: 3 }); expect(o.target).toBeDefined();
    for (let i = 0; i < 400; i++) { const r = startRun(s, o, s.brothers, T0); if (['parlak', 'basari'].includes(r.outcome)) { expect(r.loot.items).toHaveLength(1); expect(r.loot.items[0]).toMatchObject({ from: 'karmen' }); expect(r.loot.items[0].rarity).toBeGreaterThanOrEqual(2); expect(r.loot.items[0].mods[0]).toEqual(KINGDOM.karmen.gift); } else if (r.outcome !== 'kismi') expect(r.loot.items).toHaveLength(0); }
    G.dismissOffer(s, o.id, T0 + 3000); G.tick(s, T0 + 4000); expect(s.offers.some((x) => x.royal)).toBe(false);
    G.tick(s, T0 + 73 * HOUR); expect(s.offers.some((x) => x.royal)).toBe(true); expect(s.candidates.some((c) => c.brother.home === 'karmen')).toBe(true);
  });
  it('memleketi olan kardeş bonus katar', () => { const s = world(), o = makeOffer(s, new Rng(s), 2, T0, { type: 'koruma', giver: 'morvane' }), a = preview(s, o, [s.brothers[0]]).total; s.brothers[0].home = 'morvane'; expect(preview(s, o, [s.brothers[0]]).total).toBe(a + 1); });
  it('baskın: uyarıyla gelir, savunulmazsa bir kez ve sınırlı yağmalar', () => {
    const s = world(13); s.rep.karmen = -45; s.gold = 1000; s.mats.demir = 40;
    G.tick(s, T0 + 2000); expect(hostiles(s)).toEqual(['karmen']); expect(s.offers.some((o) => o.type === 'savunma')).toBe(false);
    G.tick(s, T0 + 5 * HOUR); const o = s.offers.find((x) => x.type === 'savunma')!; expect(o).toMatchObject({ target: 'karmen' }); expect(o.giver).toBeUndefined();
    G.dismissOffer(s, o.id, T0 + 5 * HOUR); expect(s.offers).toContain(o);
    s.brothers = []; const g = s.gold, rate = G.tavernRate(s).net;
    G.tick(s, T0 + 20 * DAY); // uzun ara: bir baskın yağmalar, yenisi ancak dönünce uyarır
    expect(s.news.filter((n) => n.key === 'raided')).toHaveLength(1);
    expect(s.gold).toBeGreaterThan((g + rate * 24) * 0.79); expect(s.mats.demir).toBe(34); expect(s.rep.karmen).toBeGreaterThan(-45);
  });
  it('baskını savunmak yağmayı önler ve saygı kazandırır; savunmada esir düşülmez', () => {
    const s = world(17); s.rep.karmen = -45; G.tick(s, T0 + 2000); G.tick(s, T0 + 5 * HOUR);
    const o = s.offers.find((x) => x.type === 'savunma')!, box = JSON.stringify(s); let won = 0, broke = 0;
    for (let i = 0; i < 300; i++) {
      const c = JSON.parse(box) as State; c.rng = i * 7919; const run = G.sendTeam(c, o.id, c.brothers.map((b) => b.id), T0 + 5 * HOUR); if (typeof run === 'string') throw new Error(run);
      expect(run.saves.every((x) => x.fate !== 'esir')).toBe(true);
      const gold = c.gold, rep = c.rep.karmen, r = G.claimRun(c, run.id, run.end); if (typeof r === 'string') throw new Error(r);
      if (['parlak', 'basari'].includes(run.outcome)) { won++; expect(r.lost).toBeUndefined(); expect(c.rep.karmen).toBeGreaterThan(rep); } else { broke++; expect(r.lost!.gold).toBeGreaterThan(0); expect(c.gold).toBeLessThan(gold + run.loot.gold); }
    }
    expect(won).toBeGreaterThan(20); expect(broke).toBeGreaterThan(20);
  });
  it('kervan gelir, satar, alır, gider; dostluk ve Karizma ucuzlatır', () => {
    const s = world(19); G.tick(s, T0 + HOUR); const c = s.caravan!; expect(c.goods.length).toBeGreaterThanOrEqual(3);
    const g = c.goods.find((x) => 'mat' in x)!, p = G.priceOf(s, g); s.rep[c.from] = 80; expect(G.priceOf(s, g)).toBeLessThan(p); s.rep[c.from] = 0;
    s.gold = 0; expect(G.buyGood(s, g.id)).toBe('gold'); s.gold = 1e5;
    if ('mat' in g) { const n = s.mats[g.mat]; expect(G.buyGood(s, g.id)).toBeNull(); expect(s.mats[g.mat]).toBe(n + g.n); expect(s.gold).toBe(1e5 - p); }
    expect(G.buyGood(s, g.id)).toBe('gone');
    const it = c.goods.find((x) => 'item' in x)!; expect(G.buyGood(s, it.id)).toBeNull(); const paid = G.priceOf(s, it), item = s.items.at(-1)!; expect(G.sellPrice(item)).toBeLessThan(paid * 0.6);
    expect(G.sellItem(s, item.id)).toBeNull(); expect(G.sellItem(s, item.id)).toBe('gone');
    G.tick(s, c.leaves + 1); expect(s.caravan).toBeNull(); expect(G.sellItem(s, s.items[0].id)).toBe('gone');
    G.tick(s, c.leaves + 10 * HOUR); expect(s.caravan).not.toBeNull();
  });
  it('hediye bekleme süreli ve dostluk eşiğinde durur; kırgınlık diner', () => {
    const s = world(23); s.gold = 1e5; expect(G.gift(s, 'halvard', T0)).toBeNull(); expect(s.rep.halvard).toBe(4); expect(G.gift(s, 'halvard', T0 + HOUR)).toBe('giftwait');
    s.rep.halvard = 37; expect(G.gift(s, 'halvard', T0 + DAY)).toBeNull(); expect(s.rep.halvard).toBe(39); expect(G.gift(s, 'halvard', T0 + 3 * DAY)).toBe('giftmax');
    s.rep.karmen = -60; expect(G.gift(s, 'karmen', T0)).toBeNull(); expect(s.rep.karmen).toBe(-52); s.rep.karmen = -60; s.rep.halvard = 80;
    expect(repEffect(s, makeOffer(s, new Rng(s), 3, T0, { type: 'av', giver: 'halvard' }), 'basari')).toEqual({ halvard: 2 }); // kin dibe itmez
    s.rep.solmira = -10; G.tick(s, T0 + 3 * DAY); expect(s.rep.solmira).toBe(-7);
  });
  it('2. sürüm kaydı taşınır: Halvard işi ve yoldaki ekip korunur', () => {
    const s = game(4), run = send(s); G.tick(s, T0 + 1000);
    const old = JSON.parse(JSON.stringify(s)); old.v = 2; old.rep = { halvard: 23 }; for (const k of ['met', 'royalAt', 'giftAt', 'caravan', 'nextCaravan', 'raidAt']) delete old[k];
    for (const o of [...old.offers, old.runs[0].offer]) { delete o.giver; delete o.target; o.halvard = false; } old.runs[0].offer.halvard = true; old.runs[0].loot.rep = 4;
    const n = parseSave(JSON.stringify(old))!; expect(n.rep).toEqual({ halvard: 23, karmen: 0, solmira: 0, morvane: 0 }); expect(n.runs[0].offer.giver).toBe('halvard'); expect('halvard' in n.runs[0].offer).toBe(false);
    G.tick(n, run.end); expect(typeof G.claimRun(n, run.id, run.end)).toBe('object'); expect(n.rep.halvard).toBe(27);
    expect(parseSave(JSON.stringify(n))).toEqual(JSON.parse(JSON.stringify(n)));
  });
});

describe('nesiller', () => {
  const old = (s: State, i: number, years: number, now = T0) => { s.brothers[i].born = now - years * DAY; return s.brothers[i]; };
  const ready = (seed = 2) => { const s = game(seed); s.era.step = 3; return s; };
  it('metinler tam: her bölümde üç adım', () => {
    expect(tr.chapters).toHaveLength(CHAPTERS.length);
    for (const c of tr.chapters) { expect(c.steps).toHaveLength(3); for (const x of c.steps) { expect(x).toHaveLength(3); for (const q of x) expect(q.length).toBeGreaterThan(2); } }
    for (const k of PERKS) expect(tr.perks[k]).toHaveLength(2);
  });
  it('yaş bedeni yorar, aklı olgunlaştırır; 55te emekli olunur', () => {
    const s = game(), b = old(s, 0, 44.5); G.equip(s, b.id, s.items[0].id); const guc = score(b, 'guc'), aki = score(b, 'aki'), save = saveBonus(b);
    G.tick(s, T0 + DAY); expect(b.worn).toBe(1); expect([score(b, 'guc'), score(b, 'aki'), saveBonus(b)]).toEqual([guc - 1, aki + 1, save - 1]); expect(b.retired).toBeUndefined();
    G.tick(s, T0 + 9 * DAY); expect(b.worn).toBe(3); const beds = headcount(s), items = s.items.length;
    G.tick(s, T0 + 11 * DAY); expect(b.retired).toBe(true); expect(headcount(s)).toBe(beds - 1); expect(s.items).toHaveLength(items + 1); expect(b.gear).toEqual({});
    expect(G.sendTeam(s, s.offers[0].id, [b.id], s.last)).toBe('team'); expect(G.train(s, b.id, 'kar', s.last)).toBe('busy'); expect(G.equip(s, b.id, s.items[0].id)).toBe('busy'); expect(G.setKeeper(s, b.id)).toBeNull();
    G.tick(s, T0 + 45 * DAY); expect(s.brothers).not.toContain(b); expect(s.graves.find((g) => g.name === b.name)).toMatchObject({ cause: 'ecel', age: endAge(s, b) });
  });
  it('uzun arada zaman hep akar ama oyun kilitlenmez', () => {
    const s = game(6); s.gold = 0; G.tick(s, T0 + 60 * DAY); expect(s.brothers.every((b) => b.retired)).toBe(true);
    expect(G.recruit(s, s.candidates[0].id, s.last)).toBeNull(); expect(s.brothers.some(isFree)).toBe(true); expect(s.offers.length).toBeGreaterThan(0);
  });
  it('görevdeki kardeş yolda emekli olmaz, dönünce olur', () => { const s = game(), b = old(s, 0, 54.9), r = send(s, [b.id]); G.tick(s, T0 + DAY); expect(b.retired).toBeUndefined(); r.outcome = 'basari'; r.saves = []; G.claimRun(s, r.id, s.last); G.tick(s, s.last + 1000); expect(b.retired).toBe(true); });
  it('hikaye görevi şart tamamlanınca gelir, başarısızlıkta yeniden açılır, başarıda ilerler', () => {
    const s = game(3); G.tick(s, T0 + 1000); const find = () => s.offers.find((o) => o.story !== undefined); expect(find()).toBeUndefined();
    s.buildings[0].level = STORY_NEED[0].hq; s.brothers[0].rank = 1; G.tick(s, T0 + 1500); expect(find()).toBeUndefined(); s.era.start = T0 - 20 * DAY; G.tick(s, T0 + 2000); const o = find()!; expect(o).toMatchObject({ story: 0, giver: 'halvard', type: 'koruma', tier: 2 });
    G.dismissOffer(s, o.id, T0 + 2000); expect(find()).toBe(o); G.tick(s, T0 + 30 * DAY); expect(find()).toBe(o); // süresi dolmaz
    s.brothers = [makeBrother(s, new Rng(s), 3, s.last), makeBrother(s, new Rng(s), 3, s.last)]; s.brothers[1].rank = 1;
    const go = (out: 'basari' | 'kismi') => { const r = G.sendTeam(s, find()!.id, [s.brothers[0].id], s.last); if (typeof r === 'string') throw new Error(r); r.outcome = out; r.saves = []; const end = r.end; const c = G.claimRun(s, r.id, end); if (typeof c === 'string') throw new Error(c); return c; };
    expect(go('kismi').story).toBeUndefined(); expect(s.era).toMatchObject({ step: 0, fails: 1 }); G.tick(s, s.last + 2 * DAY); expect(find()).toBeDefined();
    expect(go('basari').story).toBe(0); expect(s.era.step).toBe(1); G.tick(s, s.last + 2 * DAY); expect(find()).toBeUndefined(); // sonraki adımın şartı eksik
  });
  it('çağ kapanınca: kardeşler ve altın gider, geri kalan her şey kalır', () => {
    const s = ready(); s.gold = 20000; s.rep.halvard = 60; s.mats.run = 33; s.brothers[0].rank = 3; s.brothers[0].stats.guc = 5; s.brothers[0].talents = ['one_atil']; G.equip(s, s.brothers[0].id, s.items[0].id);
    const p = s.brothers[0], relic = p.gear.weapon!, keep = JSON.stringify([s.buildings, s.decos, s.rep, s.mats]), n = s.items.length + 1, names = s.brothers.map((b) => b.name), gain = G.legacyGain(s, T0).total;
    expect(G.closeEra(s, p.id, relic.id, T0 + 1000)).toBeNull();
    expect(JSON.stringify([s.buildings, s.decos, s.rep, s.mats])).toBe(keep); expect(s.items).toHaveLength(n); expect(s.gold).toBeLessThanOrEqual(200);
    expect(s.brothers).toHaveLength(3); for (const b of s.brothers) expect(names).not.toContain(b.name); expect(new Set(s.brothers.map((b) => b.id)).size).toBe(3);
    const h = s.brothers[0]; expect(h.heirOf).toBe(p.name); expect(h.stats.guc).toBeGreaterThanOrEqual(3); expect(h.talents).toEqual(['one_atil']); expect(h.traits.length).toBeGreaterThan(0); expect(ageOf(h, T0 + 1000)).toBe(16);
    const it = s.items.find((i) => i.id === relic.id)!; expect(it.relic).toEqual({ who: p.name, era: 1 }); const g = score(h, 'aki'); G.equip(s, h.id, it.id); void g; expect(preview(s, { ...s.offers[0], type: 'harabe' }, [h]).total).toBe(score(h, 'aki') + 1 + preview(s, { ...s.offers[0], type: 'harabe' }, [h]).affinity);
    expect(s.legacy.points).toBe(gain); expect(s.era).toMatchObject({ n: 2, step: 0 }); expect(s.eras[0]).toMatchObject({ n: 1, heir: h.name, relic: p.name, points: gain });
    expect(G.relicChoices(s).some((x) => x.i.id === it.id)).toBe(false); expect(parseSave(JSON.stringify(s))).toEqual(JSON.parse(JSON.stringify(s)));
  });
  it('hikaye bitmeden, ekip yoldayken, esir varken ya da karar verilmeden çağ kapanmaz', () => {
    const s = game(); expect(G.closeEra(s, null, null, T0)).toBe('erastory'); s.era.step = 3; const r = send(s); expect(G.closeEra(s, null, null, T0)).toBe('eraruns'); s.runs = []; void r;
    s.brothers[0].status = 'captive'; expect(G.closeEra(s, null, null, T0)).toBe('eracaptive'); s.brothers[0].status = 'idle'; s.era.n = 5; expect(G.closeEra(s, null, null, T0)).toBe('eraending');
    const inc = G.tavernRate(s).gross; expect(G.chooseEnding(s, 'sir')).toBeNull(); expect(G.chooseEnding(s, 'acik')).toBe('gone'); expect(s.rep.morvane).toBe(15); expect(G.tavernRate(s).gross).toBeCloseTo(inc * 1.1); expect(G.closeEra(s, null, null, T0)).toBeNull(); expect(s.era.n).toBe(6);
  });
  it('miras küçük ve kalıcıdır, beklemek kazancı artırır', () => {
    const s = ready(); s.legacy.points = 200; const inc = G.tavernRate(s).gross; for (const p of PERKS) { for (let i = 0; i < 5; i++) expect(G.buyPerk(s, p)).toBeNull(); expect(G.buyPerk(s, p)).toBe('maxed'); }
    expect(s.legacy.points).toBe(200 - 7 * 15); expect(G.tavernRate(s).gross).toBeCloseTo(inc * 1.25); expect(G.trainTime(s, 100)).toBeCloseTo(70 * 60_000);
    const c = s.candidates[0]; s.gold = 999; expect(G.recruit(s, c.id, T0)).toBeNull(); expect(c.brother).toMatchObject({ xp: 100, rank: 1, picks: 1 });
    s.legacy.points = 0; expect(G.buyPerk({ ...s, legacy: { points: 0, perks: {} } }, 'kese')).toBe('points');
    const a = G.legacyGain(s, T0).total; expect(G.legacyGain(s, T0 + 30 * DAY).total).toBeGreaterThan(a); expect(G.legacyGain({ ...s, gold: 1e6, rep: { halvard: 90, karmen: 90, solmira: 90, morvane: 90 } }, T0 + 400 * DAY).total).toBeLessThanOrEqual(32);
    const b = s.brothers[0]; b.born = T0 - 57 * DAY; G.tick(s, T0 + 1000); expect(b.retired).toBeUndefined(); expect(perk(s, 'omur')).toBe(5);
  });
  it('dünya her çağ bir puan sertleşir, üçte durur', () => { const avg = (n: number) => { const s = game(3); s.era.n = n; const r = new Rng(s); let t = 0; for (let i = 0; i < 2000; i++) t += makeOffer(s, r, 2, T0, { type: 'av', depth: 2 }).dc; return t / 2000; }; expect(avg(2) - avg(1)).toBeCloseTo(1, 1); expect(avg(9) - avg(1)).toBeCloseTo(3, 1); });
});
