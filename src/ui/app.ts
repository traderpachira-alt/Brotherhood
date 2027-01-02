import { avatar, castle, foe, icon } from '../assets';
import * as D from '../core/data';
import * as B from '../core/brothers';
import * as G from '../core/game';
import { chapterOf, eraDc, isNative, isSecret, preview, repEffect, startRun, teamOf } from '../core/missions';
import { parseSave, save, wipe } from '../core/save';
import { KINGDOMS, MATS, PATHS, PERKS, SLOTS, STATS, type Brother, type BuildingType, type Item, type Kingdom, type Mat, type Offer, type Path, type Ending, type Perk, type Rep, type Run, type Slot, type Stat, type State } from '../core/types';
import type { BaseScene } from '../scene/BaseScene';
import { T, duration, fill, itemName, missionText, modText, newsText, num, repLevel, sign } from '../text';
import { animate, die, diceRow } from './dice';

const u = T.ui;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ROLE = { kilic: 1, mizrak: 2, yay: 3, asa: 4, hancer: 5 } as const;
const portrait = (face: number, path?: Path, cls = '') => `<img class="face ${cls}" src="${avatar((face % 5) * 5 + (path ? ROLE[path] : 5))}" alt="">`;
const ic = (n: number, cls = '') => `<img class="ic ${cls}" src="${icon(n)}" alt="">`;
const MAT_COLOR: Record<Mat, string> = { demir: '#8fa3b8', deri: '#b07a4a', run: '#a06ad0', parca: '#6fa84f' };
const matChip = (m: Mat, n: number | string, bad = false) => `<span class="mat ${bad ? 'bad' : ''}" title="${T.mats[m]}"><i style="background:${MAT_COLOR[m]}"></i>${n}</span>`;

const king = (k: Kingdom) => `<span class="king k-${k}">${T.kingdoms[k].name}</span>`;
const repList = (r: Rep) => KINGDOMS.filter((k) => r[k]).map((k) => `<span class="rep">${king(k)} <b class="${r[k]! > 0 ? 'pro' : 'con'}">${sign(r[k]!)}</b></span>`).join('');

type Tab = 'missions' | 'tavern' | 'brothers' | 'build' | 'bag';
type View = { k: 'tab'; tab: Tab } | { k: 'brother'; id: number } | { k: 'building'; id: number } | { k: 'team'; offer: number } | { k: 'gear'; id: number; slot: Slot } | { k: 'keeper' } | { k: 'graves' } | { k: 'settings' } | { k: 'caravan' } | { k: 'close' };

export class App {
  private views: View[] = [];
  private team: number[] = [];
  private sub: Record<string, string> = { missions: 'jobs', caravan: 'buy', build: 'b', bag: 'items', craft: 'weapon', craftPath: 'kilic' };
  private heir: number | null = null;
  private relic: number | null = null;
  private modal = false;
  private toastTimer = 0;
  private lastSig = '';
  scene!: BaseScene;

  constructor(private root: HTMLElement, public s: State, private real: () => number, private canSave: boolean) {
    root.innerHTML = '<header class="hud"></header><div class="hint" hidden></div><section class="sheet" hidden><h2 class="ribbon"><span></span></h2><button class="x" data-a="close" aria-label="' + u.close + '"></button><div class="paper"><div class="body"></div></div></section><nav></nav><div class="modal" hidden></div><div class="toast" role="status"></div>';
    root.addEventListener('click', (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-a]');
      if (!el || (el as HTMLButtonElement).disabled) return;
      const [name, ...args] = el.dataset.a!.split(':');
      this.act(name, args);
    });
  }
  private q = <E extends HTMLElement>(sel: string) => this.root.querySelector<E>(sel)!;
  now = () => this.real() + this.s.skip;

  // ---- Döngü
  start() {
    const before = this.s.last, gold = this.s.gold;
    G.tick(this.s, this.now());
    this.render();
    if (!this.s.seen.story) this.story(0);
    else if (this.now() - before > 10 * D.MIN) this.away(before, this.s.gold - gold);
    setInterval(() => this.beat(), 1000);
    addEventListener('visibilitychange', () => { if (document.hidden) save(this.s); else this.beat(); });
    if (!this.canSave) this.toast(u.noStorage);
  }
  private beat() {
    G.tick(this.s, this.now());
    save(this.s);
    // Zamanla değişen şeylerin özeti: değiştiyse yeniden çiz, değilse yalnızca sayaçları güncelle.
    const s = this.s, sig = [s.brothers.map((b) => b.id + b.status + b.rank + (b.worn ?? 0) + (b.retired ? 'e' : '')).join(), s.runs.map((r) => r.id + '' + G.isBack(r, this.now())).join(), s.offers.map((o) => o.id).join(), s.candidateDay, s.caravan?.id, s.news[0]?.at].join('/');
    if (sig !== this.lastSig) { this.lastSig = sig; this.render(); this.scene.syncWalkers(); this.greet(); return; }
    this.greet();
    this.hud();
    this.root.querySelectorAll<HTMLElement>('[data-until]').forEach((e) => (e.textContent = duration(Number(e.dataset.until) - this.now())));
    this.root.querySelectorAll<HTMLElement>('[data-bar]').forEach((e) => { const [a, b] = e.dataset.bar!.split(',').map(Number); e.style.width = `${Math.min(100, ((this.now() - a) / (b - a)) * 100)}%`; });
  }
  /** Yeni tanışılan krallığın mektubu; açık pencere yokken gösterilir. */
  private greet() {
    if (this.modal || !this.s.seen.story || this.scene.spot || this.scene.arranging) return;
    const k = KINGDOMS.find((q) => this.s.met[q] && !this.s.seen[`letter_${q}`]);
    if (!k) return;
    this.s.seen[`letter_${k}`] = true; save(this.s);
    const t = T.kingdoms[k];
    this.show(`<h2 class="ribbon"><span>${t.name}</span></h2><img class="keep" src="${castle(k)}" alt=""><p class="big center">${t.letter[0]}</p><p class="big center quote">${t.letter[1]}</p><p class="sub center">${t.about} ${t.perk}</p><button class="btn wide" data-a="modalclose">${u.lettersOk}</button>`);
  }
  private until = (t: number) => `<b class="time" data-until="${t}">${duration(t - this.now())}</b>`;
  /** Durum değişti: kaydet ve her yeri tazele. */
  private changed(map = false) { save(this.s); this.render(); map ? this.scene.sync() : this.scene.syncWalkers(); }
  private done(f: G.Fail | object, map = false): boolean {
    if (typeof f === 'string') { this.toast(T.fail[f] ?? f); return false; }
    this.changed(map); return true;
  }
  toast(t: string) { const e = this.q('.toast'); e.textContent = t; e.classList.add('on'); clearTimeout(this.toastTimer); this.toastTimer = window.setTimeout(() => e.classList.remove('on'), 2600); }

  // ---- Komutlar
  open(v: View) { this.views.push(v); this.render(true); }
  private act(a: string, p: string[]) {
    const s = this.s, n = Number(p[0]), now = this.now();
    switch (a) {
      case 'tab': { const top = this.views[0]; const same = this.views.length === 1 && top?.k === 'tab' && top.tab === p[0]; this.cancelPlacing(); this.views = same ? [] : [{ k: 'tab', tab: p[0] as Tab }]; this.render(true); break; }
      case 'close': this.views = []; this.render(); break;
      case 'back': this.views.pop(); this.render(true); break;
      case 'sub': this.sub[p[0]] = p[1]; this.render(); break;
      case 'settings': this.views = [{ k: 'settings' }]; this.render(true); break;
      case 'brother': this.open({ k: 'brother', id: n }); break;
      case 'building': this.open({ k: 'building', id: n }); break;
      case 'graves': this.open({ k: 'graves' }); break;
      case 'prepare': this.team = []; this.open({ k: 'team', offer: n }); break;
      case 'pick': { const o = s.offers.find((x) => x.id === Number(p[1])); if (!o) break; if (this.team.includes(n)) this.team = this.team.filter((x) => x !== n); else if (this.team.length < o.size) this.team.push(n); else this.toast(T.fail.size); this.render(); break; }
      case 'skip': G.dismissOffer(s, n, now); this.changed(); break;
      case 'depart': this.depart(n); break;
      case 'run': this.log(n); break;
      case 'modalclose': this.hideModal(); break;
      case 'story': this.story(n); break;
      case 'hire': { const c = s.candidates.find((x) => x.id === n); if (this.done(G.recruit(s, n, now)) && c) this.toast(`${c.brother.name}: ${T.ranks[0]}`); break; }
      case 'keeper': this.open({ k: 'keeper' }); break;
      case 'setkeeper': if (this.done(G.setKeeper(s, p[0] === '-' ? null : n)) && this.views.at(-1)?.k === 'keeper') { this.views.pop(); this.render(true); } break;
      case 'feast': this.done(G.feast(s, now)); break;
      case 'train': this.done(G.train(s, n, p[1] as Stat, now)); break;
      case 'talent': this.done(G.pickTalent(s, n, p[1])); break;
      case 'gear': this.open({ k: 'gear', id: n, slot: p[1] as Slot }); break;
      case 'equip': if (this.done(G.equip(s, n, Number(p[1])))) { this.views.pop(); this.render(true); } break;
      case 'unequip': if (this.done(G.unequip(s, n, p[1] as Slot))) { this.views.pop(); this.render(true); } break;
      case 'dismiss': this.confirm(u.dismissSure, () => { if (this.done(G.dismiss(s, n))) { this.views.pop(); this.render(true); } }); break;
      case 'upgrade': { const b = s.buildings.find((x) => x.id === n)!; if (this.done(G.upgradeBuilding(s, n), true)) { const f = D.BUILDINGS[b.type]; this.scene.puff(b.x, b.y, f.w, f.h); } break; }
      case 'scrap': this.done(G.scrap(s, n)); break;
      case 'sharpen': this.done(G.upgradeItem(s, n)); break;
      case 'craft': { const it = G.craft(s, this.sub.craft as Slot, this.sub.craftPath as Path); if (this.done(it) && typeof it === 'object') this.toast(`${itemName(it)}: ${T.rarity[it.rarity]}`); break; }
      case 'place': { const kind = p[0] as 'b' | 'd'; if (!G.canPay(s, kind === 'b' ? G.buildCost(p[1] as BuildingType, 1) : { gold: D.DECOS[p[1]].gold, mats: {} })) { this.toast(T.fail[s.gold < (kind === 'b' ? G.buildCost(p[1] as BuildingType, 1).gold : D.DECOS[p[1]].gold) ? 'gold' : 'mats']); break; } this.views = []; this.scene.startPlacing(kind, p[1]); this.render(); break; }
      case 'arrange': this.views = []; this.scene.arranging = true; this.render(); break;
      case 'confirm': this.confirmPlacing(); break;
      case 'cancel': if (this.scene.spot) { this.scene.stopPlacing(); } else this.scene.arranging = false; this.render(); break;
      case 'sell': { const id = this.scene.spot?.id; this.scene.stopPlacing(); if (id !== undefined) this.done(G.removeDeco(s, id), true); break; }
      case 'export': { const t = JSON.stringify(s); this.show(`<h4>${u.export}</h4><p>${u.exportNote}</p><textarea id="save" readonly></textarea><button class="btn wide" data-a="copysave">${u.copy}</button><button class="btn red wide" data-a="modalclose">${u.close}</button>`); this.q<HTMLTextAreaElement>('#save').value = t; break; }
      case 'import': { this.show(`<h4>${u.import}</h4><p>${u.importNote}</p><textarea id="save"></textarea><button class="btn wide" data-a="loadsave">${u.import}</button><button class="btn red wide" data-a="modalclose">${u.close}</button>`); break; }
      case 'copysave': { const e = this.q<HTMLTextAreaElement>('#save'); e.select(); (navigator.clipboard?.writeText(e.value) ?? Promise.reject()).then(() => this.toast(u.copied), () => this.toast(u.copyFail)); break; }
      case 'loadsave': { const n2 = parseSave(this.q<HTMLTextAreaElement>('#save').value.trim()); if (n2) { this.hideModal(); this.replace(n2); } else this.toast(u.importBad); break; }
      case 'reset': this.confirm(u.resetSure, () => { wipe(); this.replace(G.newGame(this.real())); this.story(0); }); break;
      case 'skiphour': s.skip += D.HOUR; this.beat(); this.render(); break;
      case 'testgold': s.gold += 500; for (const m of MATS) s.mats[m] += 10; this.changed(); break;
      case 'endera': { const e = [...s.brothers].filter((b) => b.status !== 'captive').sort((a, b) => b.rank - a.rank || b.done - a.done)[0]; this.heir = e?.id ?? null; this.relic = null; this.open({ k: 'close' }); break; }
      case 'heir': this.heir = p[0] === '-' ? null : n; this.render(); break;
      case 'relic': this.relic = p[0] === '-' ? null : n; this.render(); break;
      case 'closego': this.confirm(u.closeSure, () => this.closeEra()); break;
      case 'perk': this.done(G.buyPerk(s, p[0] as Perk)); break;
      case 'ending': { const e = p[0] as Ending; if (this.done(G.chooseEnding(s, e))) this.show(`<h2 class="ribbon"><span>${T.endings[e][0]}</span></h2><p class="big center">${T.endings[e][1]}</p><p class="sub center">${T.endings[e][2]}</p><button class="btn wide" data-a="modalclose">${u.next}</button>`); break; }
      case 'skipday': s.skip += D.DAY; this.beat(); this.render(); break;
      case 'teststory': if (s.era.step > 2) { this.toast(T.fail.maxed); break; } s.offers = s.offers.filter((o) => o.story === undefined); s.runs = s.runs.filter((q) => { if (q.offer.story === undefined) return true; for (const b of teamOf(s, q)) { b.status = 'idle'; b.until = 0; } return false; }); s.era.step++; this.sub.missions = 'era'; this.views = [{ k: 'tab', tab: 'missions' }]; this.changed(); this.truth(s.era.step - 1); break;
      case 'caravan': this.open({ k: 'caravan' }); break;
      case 'buy': this.done(G.buyGood(s, n)); break;
      case 'sellitem': this.done(G.sellItem(s, n)); break;
      case 'gift': this.done(G.gift(s, p[0] as Kingdom, now)); break;
      case 'testworld': for (const k of KINGDOMS) { if (!s.met[k]) G.meet(s, k, now); s.rep[k] = Math.min(100, s.rep[k] + 20); } this.beat(); this.render(); break;
      case 'testcaravan': s.caravan = null; s.nextCaravan = now; s.last = Math.min(s.last, now - 1); this.beat(); this.views = [{ k: 'caravan' }]; this.render(true); break;
      case 'testraid': if (!s.met.karmen) G.meet(s, 'karmen', now); s.rep.karmen = -40; s.raidAt = now; s.last = Math.min(s.last, now - 1); this.beat(); this.sub.missions = 'jobs'; this.views = [{ k: 'tab', tab: 'missions' }]; this.render(true); break;
      case 'yes': { const f = this.onYes; this.hideModal(); f?.(); break; }
    }
  }
  private replace(n: State) { this.s = n; G.tick(n, this.now()); this.views = []; this.changed(true); }
  private truth(step: number) { this.show(`<h4>${u.truth}</h4><p class="big center quote">${T.chapters[chapterOf(this.s.era.n)].steps[step][2]}</p>${this.endingButtons() || `<button class="btn wide" data-a="modalclose">${u.next}</button>`}`); }
  private endingButtons = () => G.needsEnding(this.s) ? `<h4>${u.decide}</h4>${(['acik', 'sir'] as const).map((e) => `<button class="btn wide ${e === 'acik' ? '' : 'red'}" data-a="ending:${e}">${T.endings[e][0]}</button><p class="sub center">${T.endings[e][2]}</p>`).join('')}` : '';
  private closeEra() {
    if (!this.done(G.closeEra(this.s, this.heir, this.relic, this.now()), true)) return;
    const c = T.chapters[chapterOf(this.s.era.n)], e = this.s.eras[0]; this.team = [];
    this.sub.missions = 'era'; this.views = [{ k: 'tab', tab: 'missions' }]; this.render(true);
    this.show(`<h2 class="ribbon"><span>${num(u.eraN, this.s.era.n)}</span></h2><div class="faces mid wrap">${e.roll.slice(0, 8).map((b) => portrait(b.face, undefined, 'gone')).join('')}</div><p class="big center"><b>${u.generation}.</b> ${u.generationText}</p><p class="center"><b>+${e.points}</b> ${u.points}${e.heir ? `<br>${u.heir}: <b>${esc(e.heir)}</b>` : ''}</p><h3 class="center">${c.name}</h3><p class="center">${c.intro}</p><button class="btn red wide" data-a="modalclose">${u.begin}</button>`);
  }
  private cancelPlacing() { this.scene.stopPlacing(); this.scene.arranging = false; }
  private confirmPlacing() {
    const p = this.scene.spot; if (!p) return;
    const f = p.id !== undefined ? G.move(this.s, p.id, p.x, p.y) : p.kind === 'b' ? G.build(this.s, p.type as BuildingType, p.x, p.y) : G.placeDeco(this.s, p.type, p.x, p.y);
    if (typeof f === 'string') { this.toast(T.fail[f]); return; }
    this.scene.stopPlacing(); this.changed(true);
    const fp = G.footprint(p.kind, p.type); this.scene.puff(p.x, p.y, fp.w, fp.h);
    // Süsleri art arda koymak kolay olsun.
    if (p.id === undefined && p.kind === 'd' && this.s.gold >= D.DECOS[p.type].gold) this.scene.startPlacing('d', p.type);
    this.render();
  }
  ghost(ok: boolean) { const b = this.root.querySelector<HTMLButtonElement>('[data-a=confirm]'); if (b) b.disabled = !ok; }
  arrangePick(kind: 'b' | 'd', id: number) {
    const o = [...this.s.buildings, ...this.s.decos].find((x) => x.id === id)!;
    this.scene.startPlacing(kind, o.type, id); this.render();
  }
  tapBuilding(id: number) {
    const b = this.s.buildings.find((x) => x.id === id)!;
    this.views = b.type === 'taverna' ? [{ k: 'tab', tab: 'tavern' }] : b.type === 'mezarlik' ? [{ k: 'graves' }] : [{ k: 'building', id }]; this.render(true);
  }
  tapVisitor(kind: 'caravan' | 'raid') { if (kind === 'raid') this.sub.missions = 'jobs'; this.views = [kind === 'raid' ? { k: 'tab', tab: 'missions' } : { k: 'caravan' }]; this.render(true); }
  tapBrother(id: number) { this.views = [{ k: 'brother', id }]; this.render(true); }

  // ---- Çizim
  private hud() {
    const s = this.s;
    this.q('.hud').innerHTML = `<div class="res"><span class="gold">${ic(3)}<b>${fmt(s.gold)}</b></span>${MATS.map((m) => matChip(m, fmt(s.mats[m]))).join('')}</div><div class="res right"><span title="${u.beds}">${ic(6)}<b>${B.headcount(s)}/${B.capacity(s)}</b></span><button class="cog" data-a="settings" aria-label="${u.settings}">${ic(10)}</button></div>`;
  }
  render(top = false): void {
    this.hud();
    const s = this.s, now = this.now(), back = s.runs.filter((r) => G.isBack(r, now)).length, v = this.views.at(-1);
    const place = this.scene?.spot, arranging = this.scene?.arranging;
    const nav = this.q('nav'), hint = this.q('.hint');
    if (place || arranging) {
      hint.hidden = false; hint.textContent = place ? u.dragHint : u.arrangeHint;
      nav.className = 'placing';
      nav.innerHTML = place ? `<button class="btn red" data-a="cancel">${u.cancel}</button>${place.kind === 'd' && place.id !== undefined ? `<button class="btn" data-a="sell">${u.sell}</button>` : ''}<button class="btn" data-a="confirm" ${G.canPlace(s, place.kind, place.type, place.x, place.y, place.id) ? '' : 'disabled'}>${u.place}</button>` : `<button class="btn red" data-a="cancel">${u.close}</button>`;
    } else {
      hint.hidden = true; nav.className = '';
      const tabs: [Tab, string, string, number][] = [['missions', ic(5), u.missions, back + s.offers.filter((o) => o.type === 'savunma').length], ['tavern', ic(4), u.tavern, s.caravan && !s.seen[`caravan${s.caravan.id}`] ? 1 : 0], ['brothers', portrait(4, 'kilic'), u.brothers, s.brothers.filter((b) => b.picks).length], ['build', ic(1), u.build, 0], ['bag', ic(6), u.bag, 0]];
      const root = this.views[0];
      nav.innerHTML = tabs.map(([k, i, l, n]) => `<button class="tab ${root?.k === 'tab' && root.tab === k ? 'on' : ''}" data-a="tab:${k}">${i}<span>${l}</span>${n ? `<em>${n}</em>` : ''}</button>`).join('');
    }
    const sheet = this.q('.sheet'), body = this.q('.body');
    sheet.hidden = !v; document.body.classList.toggle('open', !!v);
    if (!v) return;
    let [title, html] = this.view(v);
    if (!html) { this.views.pop(); return this.render(top); }
    if (this.views.length > 1) html = `<button class="link" data-a="back">‹ ${u.back}</button>` + html;
    this.q('.ribbon span').textContent = title;
    const y = body.scrollTop;
    body.innerHTML = html;
    body.scrollTop = top ? 0 : y;
    body.querySelectorAll<HTMLCanvasElement>('canvas[data-deco]').forEach((c) => this.scene.thumb(c.dataset.deco!, c));
  }
  private view(v: View): [string, string] {
    switch (v.k) {
      case 'tab': return { missions: this.vMissions, tavern: this.vTavern, brothers: this.vBrothers, build: this.vBuild, bag: this.vBag }[v.tab]();
      case 'brother': return this.vBrother(v.id);
      case 'building': return this.vBuilding(v.id);
      case 'team': return this.vTeam(v.offer);
      case 'gear': return this.vGear(v.id, v.slot);
      case 'keeper': return this.vKeeper();
      case 'graves': return this.vGraves();
      case 'settings': return this.vSettings();
      case 'caravan': return this.vCaravan();
      case 'close': return this.vClose();
    }
  }

  // ---- Görevler
  private title = (o: Offer) => missionText(o, this.s.era.n)[0];
  private offerHead(o: Offer) {
    const c = o.captive ? B.findBrother(this.s, o.captive) : null;
    return `<img class="foe ${o.target ? 'keep-s' : ''}" src="${o.target ? castle(o.target) : foe(o.tier, o.foe)}" alt=""><div class="grow"><h3>${this.title(o)}</h3><p class="sub"><span class="tier t${o.tier}">${T.tierNames[o.tier - 1]}</span> ${T.types[o.type]}, ${T.depthNames[o.depth - 1]}${o.giver ? ` ${king(o.giver)}` : ''}</p>${o.target ? `<p class="sub">${o.type === 'savunma' ? u.attacker : u.victim}: ${king(o.target)}</p>` : ''}${o.royal || o.story !== undefined ? `<p class="sub"><b class="seal">${o.royal ? u.royalTag : u.storyTag}</b></p>` : ''}${c ? `<p class="sub"><b>${esc(c.name)}</b> ${u.rescueBy} ${this.until(c.until)}</p>` : ''}</div>`;
  }
  private vMissions = (): [string, string] => {
    const s = this.s, now = this.now(), runs = [...s.runs].sort((a, b) => a.end - b.end);
    const row = (r: Run) => {
      const back = G.isBack(r, now), faces = teamOf(s, r).map((b) => portrait(b.face, B.pathOf(b), 'sm')).join('');
      return `<div class="card ${back ? 'hot' : ''}"><div class="line">${this.offerHead(r.offer)}</div><div class="line between"><div class="faces">${faces}</div>${back ? `<button class="btn red" data-a="run:${r.id}">${u.openLog}</button>` : `<span>${this.until(r.end)} ${u.left}</span>`}</div>${back ? '' : `<div class="bar"><i data-bar="${r.start},${r.end}" style="width:${Math.min(100, ((now - r.start) / (r.end - r.start)) * 100)}%"></i></div>`}</div>`;
    };
    const offers = s.offers.map((o) => `<div class="card ${o.captive || o.type === 'savunma' ? 'hot' : o.royal || o.story !== undefined ? 'royal' : ''}"><div class="line">${this.offerHead(o)}</div><p>${missionText(o, s.era.n)[1]}</p>${o.type === 'savunma' ? `<p class="con">${u.landIn}: ${this.until(o.expires)}. ${u.raidNote}</p>` : o.story !== undefined ? `<p class="sub">${u.storyNote}</p>` : o.royal ? `<p class="sub">${u.royalNote} ${this.until(o.expires)} ${u.left}</p>` : ''}<div class="line between"><span class="facts">${u.dcLabel} <b>${o.dc}</b><br><b>${duration(o.minutes * D.MIN)}</b> <b>${o.size}</b> ${u.people} <b>${o.events}</b> ${u.events}</span><span class="line">${o.captive || o.type === 'savunma' || o.story !== undefined ? '' : `<button class="link" data-a="skip:${o.id}">${u.dismissOffer}</button>`}<button class="btn" data-a="prepare:${o.id}">${u.prepare}</button></span></div></div>`).join('');
    // Tamamlanan adımlar kayda geçer; hepsi bitince liste kaybolur.
    const did = [s.brothers.some((b) => b.gear.weapon), s.runs.length > 0 || s.brothers.some((b) => b.done), s.brothers.some((b) => b.done) || s.graves.length > 0, !!G.keeperOf(s), s.buildings.some((b) => ['kisla', 'okcu', 'manastir'].includes(b.type))];
    did.forEach((d, i) => { if (d) s.seen[`step${i}`] = true; });
    const steps = did.every((_, i) => s.seen[`step${i}`]) ? '' : `<div class="card"><h3>${u.firstSteps}</h3><ol class="steps">${T.steps.map((t, i) => `<li class="${s.seen[`step${i}`] ? 'ok' : ''}">${t}</li>`).join('')}</ol></div>`;
    const on = this.sub.missions, seg = `<div class="seg"><button class="${on === 'jobs' ? 'on' : ''}" data-a="sub:missions:jobs">${u.jobs}</button><button class="${on === 'world' ? 'on' : ''}" data-a="sub:missions:world">${u.world}</button><button class="${on === 'era' ? 'on' : ''}" data-a="sub:missions:era">${u.era}</button></div>`;
    if (on === 'era') return [num(u.eraN, s.era.n), seg + this.era()];
    if (on === 'world') return [u.world, seg + this.world()];
    return [u.missions, `${seg}${steps}${runs.length ? `<h4>${u.onRoad}</h4>${runs.map(row).join('')}` : ''}<h4>${u.rumors}</h4>${offers || `<p class="empty">${u.noOffers}</p>`}`];
  };
  private era(): string {
    const s = this.s, now = this.now(), c = T.chapters[chapterOf(s.era.n)], need = G.storyNeeds(s, now), g = G.legacyGain(s, now), block = G.eraBlock(s);
    const steps = c.steps.map(([title, , truth], i) => {
      if (i < s.era.step) return `<li class="ok"><b>${title}</b><p class="quote">${truth}</p></li>`;
      if (i > s.era.step || !need) return `<li class="wait"><b>${u.locked}</b></li>`;
      const state = s.runs.some((r) => r.offer.story !== undefined) ? u.storyRun : s.offers.some((o) => o.story !== undefined) ? u.storyOpen : `<span class="${need.hqOk ? 'pro' : 'con'}">${num(u.needHq, need.hq)}</span><br><span class="${need.rankOk ? 'pro' : 'con'}">${fill(u.needRank, T.ranks[need.rank])}</span><br><span class="${need.wait ? 'con' : 'pro'}">${num(u.needDay, need.day)}${need.wait ? ` (<span data-until="${s.era.start + (need.day - 1) * D.DAY}">${duration(need.wait)}</span>)` : ''}</span>`;
      return `<li><b>${title}</b><p class="sub">${state}</p></li>`;
    }).join('');
    const perk = (p: Perk) => { const lv = s.legacy.perks[p] ?? 0, per = D.PERK[p].per, unit = (n: number) => per >= 1 ? `+${per * n}` : `${p === 'merhem' || p === 'talim' ? '−' : '+'}%${Math.round(per * n * 100)}`; return `<div class="card line"><div class="grow"><b>${T.perks[p][0]}</b> <small>${lv}/${D.PERK_MAX}</small><p class="sub">${lv ? `${unit(lv)}${lv < D.PERK_MAX ? ` › ${unit(lv + 1)}` : ''}` : unit(1)} ${T.perks[p][1]}</p></div>${lv < D.PERK_MAX ? `<button class="btn" data-a="perk:${p}" ${s.legacy.points < G.perkCost(s, p) ? 'disabled' : ''}>${G.perkCost(s, p)}</button>` : ''}</div>`; };
    return `<p class="center">${num(u.eraDay, Math.floor((now - s.era.start) / D.DAY) + 1)}${eraDc(s) ? `, ${num(u.eraHard, eraDc(s))}` : ''}</p><div class="card royal"><h3>${c.name}</h3><p>${c.intro}</p><ol class="steps chap">${steps}</ol></div>${G.needsEnding(s) ? `<div class="card hot">${this.endingButtons()}</div>` : ''}${s.ending ? `<p class="center">${u.decided}: <b>${T.endings[s.ending][0]}</b></p>` : ''}
      <div class="card"><h3>${u.closeTitle}</h3><p class="sub">${u.closeNote}</p><p>${u.legacyNow}: <b>${g.total}</b> ${u.points}</p><ul class="fine">${(['hikaye', 'kardes', 'dost', 'hazine', 'sure'] as const).map((k) => `<li>${T.gains[k]}: ${g[k]}</li>`).join('')}</ul>${block ? `<p class="con">${block === 'erastory' ? u.closeWait : T.fail[block]}</p>` : ''}<button class="btn red wide" data-a="endera" ${block ? 'disabled' : ''}>${u.closeGo}</button></div>
      <h4>${u.legacyPerks}: ${s.legacy.points} ${u.points}</h4>${PERKS.map(perk).join('')}
      ${s.eras.length ? `<h4>${u.chronicle}</h4>` : ''}${s.eras.map((e) => `<div class="card"><div class="line between"><b>${num(u.eraN, e.n)}: ${T.chapters[chapterOf(e.n)].name}</b><small>${Math.ceil((e.end - e.start) / D.DAY)} ${T.time.d}, ${e.fallen} ${u.fallen}</small></div><div class="faces wrap">${e.roll.map((b) => `<span class="mini">${portrait(b.face, undefined, 'gone sm')}<small>${esc(b.name)}</small></span>`).join('')}</div>${e.heir ? `<p class="sub">${u.heir}: <b>${esc(e.heir)}</b></p>` : ''}</div>`).join('')}`;
  }
  private vClose(): [string, string] {
    const s = this.s; if (G.eraBlock(s)) return ['', ''];
    const people = [...s.brothers].sort((a, b) => b.rank - a.rank || b.done - a.done), items = G.relicChoices(s).sort((a, b) => b.i.rarity - a.i.rarity || b.i.up - a.i.up).slice(0, 30);
    return [u.closeTitle, `<p>${u.closeNote}</p><h4>${u.heir}</h4><p class="sub">${u.heirNote}</p>${people.map((b) => `<button class="card pick ${this.heir === b.id ? 'sel' : ''}" data-a="heir:${b.id}"><span class="line">${portrait(b.face, B.pathOf(b))}<span class="grow"><b>${esc(b.name)}</b> <small>${T.ranks[b.rank]}${b.retired ? `, ${u.retired}` : ''}</small>${this.traitTags(b)}</span></span>${this.statRow(b, true)}</button>`).join('')}<button class="card pick ${this.heir === null ? 'sel' : ''}" data-a="heir:-"><b>${u.noHeir}</b></button>
      <h4>${u.relic}</h4><p class="sub">${u.relicNote}</p>${items.map(({ i, who }) => `<button class="card pick r${i.rarity} ${this.relic === i.id ? 'sel' : ''}" data-a="relic:${i.id}"><b>${itemName(i)}</b> <small>${T.rarity[i.rarity]}${who ? `, ${esc(who)}` : ''}</small><br><small>${this.itemFx(i)}</small></button>`).join('')}<button class="card pick ${this.relic === null ? 'sel' : ''}" data-a="relic:-"><b>${u.noRelic}</b></button>
      <div class="foot"><button class="btn red wide" data-a="closego">${u.closeGo} (+${G.legacyGain(s, this.now()).total})</button></div>`];
  }
  private world(): string {
    const s = this.s, now = this.now();
    return `<p class="sub center">${u.worldNote}</p>` + KINGDOMS.map((k) => {
      const t = T.kingdoms[k], d = D.KINGDOM[k], rep = s.rep[k], lv = repLevel(rep);
      if (!s.met[k]) return `<div class="card new line"><img class="keep-s foe unknown" src="${castle(k)}" alt=""><div class="grow"><h3>?</h3><p class="sub">${fill(u.unlockAt, String(d.unlock))}</p></div></div>`;
      const royal = s.offers.some((o) => o.royal && o.giver === k), wait = (s.giftAt[k] ?? 0) > now;
      const next = rep <= D.REP.hostile ? u.isHostile : rep >= D.REP.ally ? u.isAlly : rep >= D.REP.friend ? u.toAlly : u.toFriend;
      return `<div class="card b-${k}"><div class="line"><img class="keep-s foe" src="${castle(k)}" alt=""><div class="grow"><h3>${t.name}</h3><p class="sub">${t.about}</p></div><div class="center"><b class="big-n">${sign(rep)}</b><br><small>${T.repLevels[lv]}</small></div></div>
        <div class="bar rep-bar"><i class="k-${k}" style="${rep < 0 ? `right:50%;width:${-rep / 2}%` : `left:50%;width:${rep / 2}%`}"></i></div>
        <ul class="fine"><li>${t.perk}</li><li>${u.sells}: ${t.sells}</li><li>${u.rival}: ${s.met[d.rival] ? T.kingdoms[d.rival].name : '?'}</li><li class="${rep <= D.REP.hostile ? 'con' : ''}">${next}</li>${rep >= D.REP.friend ? `<li>${royal ? u.royalOpen : `${u.nextRoyal}: ${this.until(s.royalAt[k] ?? now)}`}</li>` : ''}</ul>
        ${rep < D.REP.friend - 1 ? `<div class="line between"><span class="sub">${u.gift}: ${sign(G.giftGain(s, k))} ${u.giftGain}</span>${wait ? this.until(s.giftAt[k]!) : `<button class="btn sm-line" data-a="gift:${k}" ${s.gold < G.giftCost(s) ? 'disabled' : ''}>${ic(3)}${G.giftCost(s)}</button>`}</div>` : ''}</div>`;
    }).join('');
  }
  /** Gösterilen oranlar, gerçek kurallarla yapılan 400 denemeden gelir. */
  private odds(o: Offer, team: Brother[]) {
    const box = { ...this.s, rng: (o.id * 7919 + team.reduce((a, b) => a * 31 + b.id, 1)) >>> 0 } as State;
    let ok = 0, dead = 0, hid = 0;
    for (let i = 0; i < 400; i++) { const r = startRun(box, o, team, 0); if (r.outcome === 'parlak' || r.outcome === 'basari') ok++; if (r.saves.some((x) => x.fate === 'oldu')) dead++; if (r.cover?.level === 0) hid++; }
    return { ok: Math.round(ok / 4), dead: dead / 4, hid: Math.round(hid / 4) };
  }
  private vTeam(id: number): [string, string] {
    const s = this.s, o = s.offers.find((x) => x.id === id);
    if (!o) return ['', ''];
    const { main, second } = D.MISSION[o.type];
    this.team = this.team.filter((i) => B.findBrother(s, i)?.status === 'idle');
    const team = this.team.map((i) => B.findBrother(s, i)!), pv = preview(s, o, team), odds = team.length ? this.odds(o, team) : null;
    const idle = s.brothers.filter(B.isFree).sort((a, b) => B.score(b, main) - B.score(a, main));
    const rel = (b: Brother) => {
      const out: string[] = [], n = B.ctxBonus(b, { type: o.type }), adv = B.ctxAdv(b, { type: o.type });
      if (n) out.push(`<span class="${n > 0 ? 'pro' : 'con'}">${T.types[o.type]} ${sign(n)}</span>`);
      if (adv) out.push(`<span class="${adv > 0 ? 'pro' : 'con'}">${T.types[o.type]}: ${adv > 0 ? u.adv : u.dis}</span>`);
      for (const tag of new Set(D.MISSION[o.type].events.map((e) => D.EVENTS[e].tag))) { const a = B.ctxAdv(b, { tag }), m = B.ctxBonus(b, { tag }); if (a) out.push(`<span class="${a > 0 ? 'pro' : 'con'}">${T.tags[tag]}: ${a > 0 ? u.adv : u.dis}</span>`); else if (m) out.push(`<span class="${m > 0 ? 'pro' : 'con'}">${T.tags[tag]} ${sign(m)}</span>`); }
      if (isNative(b, o)) out.push(`<span class="pro">${u.native} +1</span>`);
      if (b.morale < 30) out.push(`<span class="con">${u.morale} −1</span>`);
      return out.join('');
    };
    // Seçilmemiş kardeşin ekibe katacağı bonus.
    const gain = (b: Brother) => { if (!team.length || this.team.includes(b.id) || team.length >= o.size) return ''; const n = preview(s, o, [...team, b]).total - pv.total; return `<span class="${n > 0 ? 'pro' : n < 0 ? 'con' : ''}">${u.joins} ${sign(n)}</span>`; };
    const list = idle.map((b) => `<button class="card pick ${this.team.includes(b.id) ? 'sel' : ''}" data-a="pick:${b.id}:${o.id}"><span class="line">${portrait(b.face, B.pathOf(b))}<span class="grow"><b>${esc(b.name)}</b> <small>${T.ranks[b.rank]}</small><span class="tags">${gain(b)}${rel(b)}</span></span><span class="duo"><span><small>${T.statShort[main]}</small><b>${sign(B.score(b, main))}</b></span><span><small>${T.statShort[second]}</small><b>${sign(B.score(b, second))}</b></span></span></span></button>`).join('');
    const parts = team.length ? [[u.leader, pv.leadScore], [u.support, pv.support], [u.bond, pv.bond], [u.affinity, pv.affinity]].filter(([, n], i) => i === 0 || n).map(([l, n]) => `${l} ${sign(n as number)}`).join(', ') : u.pickTeam;
    const eff = ([[u.onSuccess, repEffect(s, o, 'basari')]] as [string, Rep][]).concat(isSecret(o.type) ? [[u.onExposed, repEffect(s, o, 'basari', 1)], [u.onCaught, repEffect(s, o, 'basari', 2)]] : []).filter(([, r]) => Object.keys(r).length);
    const repBox = eff.length ? `<div class="card repbox">${eff.map(([l, r]) => `<div class="line between"><small>${l}</small><span class="line">${repList(r)}</span></div>`).join('')}${isSecret(o.type) && odds ? `<div class="line between"><small>${u.stayHidden}</small><b>%${odds.hid}</b></div>` : ''}</div>` : '';
    return [u.team, `<div class="line">${this.offerHead(o)}</div><p>${missionText(o, s.era.n)[1]}</p>
      <div class="sum"><div><small>${u.dcLabel}</small><b>${o.dc}</b></div><div><small>${u.total}</small><b>${team.length ? sign(pv.total) : '-'}</b></div><div><small>${u.chance}</small><b>${odds ? `%${odds.ok}` : '-'}</b></div><div><small>${u.team}</small><b>${team.length}/${o.size}</b></div></div>
      <p class="center">${team.length ? `${u.needRoll}: <b>${need(o.dc - pv.total)}</b>, <small>${u.plusRoad}</small>` : `<small>${u.teamTip}</small>`}</p><p class="sub center">${parts}${pv.departAdv ? `<br><b class="${pv.departAdv > 0 ? 'pro' : 'con'}">${pv.departAdv > 0 ? u.departAdv : u.departDis}</b>` : ''}</p>
      ${repBox}${list || `<p class="empty">${u.nobodyIdle}</p>`}<div class="foot"><button class="btn red wide" data-a="depart:${o.id}" ${team.length ? '' : 'disabled'}>${o.type === 'savunma' ? u.defend : u.rollDepart}</button></div>`];
  }
  private depart(id: number) {
    const o = this.s.offers.find((x) => x.id === id); if (!o || !this.team.length) return;
    const pv = preview(this.s, o, this.team.map((i) => B.findBrother(this.s, i)!).filter(Boolean));
    this.show(`<h2 class="ribbon"><span>${this.title(o)}</span></h2><div class="faces mid">${this.team.map((i) => { const b = B.findBrother(this.s, i)!; return portrait(b.face, B.pathOf(b)); }).join('')}</div>
      <button class="dicebox" aria-label="${u.rollDepart}">${die('20', 'big idle')}${pv.departAdv ? die('20', 'big idle') : ''}</button><p class="say">${u.tapRoll}</p><div class="after"></div>`);
    const box = this.q<HTMLButtonElement>('.dicebox');
    box.onclick = () => {
      box.disabled = true;
      const r = G.sendTeam(this.s, id, this.team, this.now());
      if (typeof r === 'string') { this.hideModal(); this.toast(T.fail[r]); return; }
      this.team = []; this.views = [{ k: 'tab', tab: 'missions' }]; this.changed();
      const d = r.depart;
      this.q('.say').textContent = '';
      animate(box, d.roll, () => {
        this.q('.say').innerHTML = `<span class="math">${d.roll.used} ${sign(d.bonus)} = <b>${d.roll.used + d.bonus}</b></span><br>${o.type === 'savunma' ? (d.band > 0 ? u.defendGood : d.band < 0 ? u.defendBad : u.defendMid) : d.band > 0 ? u.departGood : d.band < 0 ? u.departBad : u.departMid}`;
        this.q('.after').innerHTML = `<p class="sub">${this.until(r.end)}</p><button class="btn wide" data-a="modalclose">${o.type === 'savunma' ? u.toWalls : u.goodLuck}</button>`;
      });
    };
  }
  /** Dönüş: günlük, kader zarı, sonuç. Durum yalnızca zar atılınca değişir. */
  log(id: number) {
    const s = this.s, r = s.runs.find((x) => x.id === id);
    if (!r || !G.isBack(r, this.now())) return;
    const names = new Map(teamOf(s, r).map((b) => [b.id, b])), nm = (i: number) => esc(names.get(i)?.name ?? '?'), before = r.team.map((i) => names.get(i)!);
    const ev = r.events.map((e, i) => {
      const good = e.delta > 0, b = names.get(e.who)!;
      return `<li style="animation-delay:${i * 0.35}s" class="${good ? 'good' : 'bad'}">${portrait(b.face, B.pathOf(b), 'sm')}<div class="grow"><p>${fill(T.events[e.key][good ? 0 : 1], `<b>${nm(e.who)}</b>`)}</p><small>${T.stats[e.stat]}: ${e.roll.used} ${sign(e.bonus)} = ${e.roll.used + e.bonus}, ${u.dcLabel.toLowerCase()} ${e.dc}${e.roll.mode ? `, ${e.roll.mode > 0 ? u.adv : u.dis}` : ''}</small></div>${diceRow({ ...e.roll, dice: [e.roll.used] }, 'mini')}<b class="delta">${sign(e.delta)}</b></li>`;
    }).join('');
    this.show(`<h2 class="ribbon"><span>${this.title(r.offer)}</span></h2><h4>${u.roadLog}</h4><ol class="log">${ev}</ol>
      <div class="sum"><div><small>${u.total}</small><b>${sign(r.bonus)}</b></div><div><small>${u.roadLog}</small><b>${sign(r.final.events)}</b></div><div><small>${u.dcLabel}</small><b>${r.offer.dc}</b></div></div><p class="center">${u.needRoll}: <b>${need(r.offer.dc - r.bonus - r.final.events)}</b></p>
      <button class="dicebox" aria-label="${u.rollFinal}">${die('20', 'big idle')}</button><p class="say">${u.rollFinal}</p><div class="after"></div>`);
    const box = this.q<HTMLButtonElement>('.dicebox');
    box.scrollIntoView({ block: 'nearest' });
    box.onclick = () => {
      box.disabled = true;
      const c = G.claimRun(s, id, this.now());
      if (typeof c === 'string') { this.hideModal(); this.toast(T.fail[c]); return; }
      save(s);
      this.q('.say').textContent = '';
      animate(box, r.final.roll, () => { this.reveal(c, before); this.changed(); });
    };
  }
  private reveal(c: G.Claimed, before: Brother[]) {
    const r = c.run, L = r.loot, total = r.final.roll.used + r.bonus + r.final.events;
    this.q('.say').innerHTML = `<span class="math">${r.final.roll.used} ${sign(r.bonus)} ${sign(r.final.events)} = <b>${total}</b> / ${r.offer.dc}</span>`;
    const people = before.map((b) => {
      const x = r.saves.find((q) => q.who === b.id), f = x?.fate ?? 'saglam';
      return `<li class="${f === 'saglam' ? 'good' : 'bad'} f-${f}">${portrait(b.face, B.pathOf(b), 'sm')}<div class="grow"><b>${esc(b.name)}</b><small>${x && x.dc ? `${u.saveRoll}: ${x.die} ${sign(x.bonus)} = ${x.die + x.bonus} / ${x.dc}${x.fateDie ? `, ${u.fate.toLowerCase()}: ${x.fateDie}` : ''}` : ''}</small></div><b>${T.fates[f]}</b></li>`;
    }).join('');
    const loot = [L.gold ? `<span class="gold">${ic(3)}<b>${L.gold}</b></span>` : '', ...MATS.filter((m) => L.mats[m]).map((m) => matChip(m, L.mats[m])), ...L.items.map((i) => `<span class="item r${i.rarity}">${itemName(i)}</span>`), repList(L.rep), `<span>XP ${L.xp}</span>`].join('');
    const captive = r.saves.some((x) => x.fate === 'esir');
    this.q('.after').innerHTML = `<div class="verdict v-${r.outcome}"><h3>${T.outcomes[r.outcome]}</h3><p>${T.outcomeText[r.outcome]}</p></div><ol class="log now">${people}</ol><div class="loot">${loot}</div>${r.cover && r.offer.target ? `<p class="center"><small>${u.stealth}${r.cover.die ? `: ${r.cover.die} ${sign(r.cover.bonus)} = ${r.cover.die + r.cover.bonus} / ${r.cover.dc}` : ''}</small><br><b class="${r.cover.level ? 'con' : 'pro'}">${fill(T.covers[r.cover.level], T.kingdoms[r.offer.target].name)}</b></p>` : ''}${c.lost ? `<p class="center con">${u.plundered}: ${c.lost.gold} ${T.gold.toLowerCase()} ${MATS.filter((m) => c.lost!.mats[m]).map((m) => matChip(m, `−${c.lost!.mats[m]}`)).join(' ')}</p>` : ''}
      ${c.story !== undefined ? `<h4>${u.truth}</h4><p class="big quote">${T.chapters[chapterOf(this.s.era.n)].steps[c.story][2]}</p>${this.endingButtons()}` : ''}${c.ranked.map((n) => `<p class="center"><b>${esc(n)}</b> ${u.rankUp}</p>`).join('')}${c.freed ? `<p class="center"><b>${esc(c.freed)}</b> ${u.freed}</p>` : ''}${captive ? `<p class="center con">${u.rescueNote}</p>` : ''}${c.lostGear ? `<p class="center con">${u.lostGear}</p>` : c.gearBack ? `<p class="center sub">${u.gearBack}</p>` : ''}
      ${G.needsEnding(this.s) ? '' : `<button class="btn wide" data-a="modalclose">${u.welcome}</button>`}`;
    this.q('.verdict').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ---- Taverna
  private statRow = (b: Brother, base = false) => `<span class="stats">${STATS.map((k) => { const n = base ? b.stats[k] : B.score(b, k); return `<span class="${n > 1 ? 'hi' : n < 0 ? 'lo' : ''}"><small>${T.statShort[k]}</small>${sign(n)}</span>`; }).join('')}</span>`;
  private traitTags = (b: Brother) => `<span class="tags">${b.traits.map((t) => `<span class="${D.TRAITS[t].good ? 'pro' : 'con'}" title="${T.traits[t][1]}">${T.traits[t][0]}</span>`).join('')}</span>`;
  private vTavern = (): [string, string] => {
    const s = this.s, r = G.tavernRate(s), k = G.keeperOf(s), now = this.now(), tav = s.buildings.find((b) => b.type === 'taverna')!;
    const cands = s.candidates.map((c) => { const b = c.brother, cost = G.candidateCost(s, c); return `<div class="card"><div class="line">${portrait(b.face)}<div class="grow"><b>${esc(b.name)}</b> <small>${B.ageOf(b, now)} ${u.age}</small>${b.home ? ` ${king(b.home)}` : ''}${this.traitTags(b)}</div></div>${this.statRow(b, true)}<p class="sub">${T.origins[b.origin]}</p><ul class="fine">${b.traits.map((t) => `<li>${T.traits[t][1]}</li>`).join('')}</ul><div class="line between"><span class="sub">${u.fits}: <b>${B.bestPaths(b).slice(0, 2).map((p) => T.paths[p]).join(', ')}</b></span><button class="btn" data-a="hire:${c.id}">${cost ? `${ic(3)}${cost}` : u.volunteer}</button></div></div>`; }).join('');
    return [`${u.tavern} ${tav.level}`, `<div class="sum"><div><small>${u.income}</small><b>${r.gross.toFixed(0)}${u.perHour}</b></div><div><small>${u.wages}</small><b>−${r.wages}${u.perHour}</b></div><div><small>${u.beds}</small><b>${B.headcount(s)}/${B.capacity(s)}</b></div></div>
      <div class="card"><div class="line">${k ? portrait(k.face, B.pathOf(k)) : ''}<div class="grow"><small>${u.keeper}</small><br>${k ? `<b>${esc(k.name)}</b> ${this.traitTags(k)}` : u.noKeeper}</div><button class="btn" data-a="keeper">${k ? u.change : u.chooseKeeper}</button></div></div>
      ${s.caravan ? `<div class="card line b-${s.caravan.from} ${s.seen[`caravan${s.caravan.id}`] ? '' : 'royal'}"><img class="keep-s foe" src="${castle(s.caravan.from)}" alt=""><div class="grow"><b>${king(s.caravan.from)} ${u.caravan}</b><p class="sub">${u.leaves}: ${this.until(s.caravan.leaves)}</p></div><button class="btn" data-a="caravan">${u.goods}</button></div>` : `<p class="sub center">${u.noCaravan}: ${this.until(s.nextCaravan)}</p>`}
      ${this.upgradeCard(tav.id)}
      <div class="card line"><div class="grow"><b>${u.feast}</b><p class="sub">${u.feastDesc}</p></div>${now < s.feastAt ? this.until(s.feastAt) : `<button class="btn" data-a="feast">${ic(3)}${G.feastCost(s)}</button>`}</div>
      <h4>${u.candidates}</h4>${cands || `<p class="empty">${u.noCandidates}</p>`}`];
  };
  private vCaravan(): [string, string] {
    const s = this.s, c = s.caravan; if (!c) return ['', ''];
    s.seen[`caravan${c.id}`] = true;
    const on = this.sub.caravan, seg = `<div class="seg"><button class="${on === 'buy' ? 'on' : ''}" data-a="sub:caravan:buy">${u.goods}</button><button class="${on === 'sell' ? 'on' : ''}" data-a="sub:caravan:sell">${u.sellGoods}</button></div>`;
    const goods = c.goods.map((g) => { const cost = G.priceOf(s, g), btn = `<button class="btn" data-a="buy:${g.id}" ${s.gold < cost ? 'disabled' : ''}>${ic(3)}${cost}</button>`; return 'mat' in g ? `<div class="card line">${matChip(g.mat, `${g.n}`)}<b class="grow">${T.mats[g.mat]}</b>${btn}</div>` : `<div class="card line r${g.item.rarity}"><div class="grow"><b>${itemName(g.item)}</b> <small>${T.rarity[g.item.rarity]}, ${T.slots[g.item.slot]}</small><br><small>${this.itemFx(g.item)}</small></div>${btn}</div>`; }).join('');
    const sell = [...s.items].sort((a, b) => a.rarity - b.rarity).map((i) => `<div class="card line r${i.rarity}"><div class="grow"><b>${itemName(i)}</b> <small>${T.rarity[i.rarity]}, ${T.slots[i.slot]}</small><br><small>${this.itemFx(i)}</small></div><button class="btn red" data-a="sellitem:${i.id}">+${G.sellPrice(i)}</button></div>`).join('');
    return [`${T.kingdoms[c.from].name} ${u.caravan}`, `<p class="sub center">${u.leaves}: ${this.until(c.leaves)}</p>${seg}${on === 'buy' ? goods || `<p class="empty">${u.soldOut}</p>` : sell || `<p class="empty">${u.nothingToSell}</p>`}`];
  }
  private vKeeper = (): [string, string] => {
    const s = this.s, k = G.keeperOf(s);
    const rate = (b: Brother) => Math.round((0.1 * b.stats.kar + B.modsOf(b).reduce((a, m) => a + (m.tavern ?? 0), 0)) * 100);
    return [u.chooseKeeper, `${k ? `<button class="btn red wide" data-a="setkeeper:-">${esc(k.name)}: ${u.removeKeeper}</button>` : ''}${s.brothers.filter((b) => b.status === 'idle').sort((a, b) => rate(b) - rate(a)).map((b) => `<button class="card pick" data-a="setkeeper:${b.id}"><span class="line">${portrait(b.face, B.pathOf(b))}<span class="grow"><b>${esc(b.name)}</b>${this.traitTags(b)}</span><span class="duo"><span><small>${u.income}</small><b>${rate(b) >= 0 ? '+' : '−'}%${Math.abs(rate(b))}</b></span><span><small>${T.statShort.aki}</small><b>${sign(b.stats.aki)}</b></span></span></span></button>`).join('') || `<p class="empty">${u.nobodyIdle}</p>`}`];
  };

  // ---- Kardeşler
  private statusText = (b: Brother) => `${b.retired && b.status === 'idle' ? u.retired : T.status[b.status]}${b.training ? `: ${T.stats[b.training.stat]}` : ''}${b.until && b.status !== 'idle' ? ` ${this.until(b.until)}` : ''}`;
  private vBrothers = (): [string, string] => [`${u.brothers} ${B.headcount(this.s)}/${B.capacity(this.s)}`, [...this.s.brothers].sort((a, b) => Number(!!a.retired) - Number(!!b.retired)).map((b) => `<button class="card pick ${b.retired ? 's-retired' : ''} s-${b.status}" data-a="brother:${b.id}"><span class="line">${portrait(b.face, B.pathOf(b))}<span class="grow"><b>${esc(b.name)}</b> <small>${T.ranks[b.rank]}${b.picks ? ` <em class="dot">${u.new}</em>` : ''}</small><br><small>${this.statusText(b)}</small></span></span>${this.statRow(b)}</button>`).join('') + `<button class="link" data-a="graves">${u.graves} (${this.s.graves.length})</button>`];
  private vBrother(id: number): [string, string] {
    const s = this.s, b = B.findBrother(s, id); if (!b) return ['', ''];
    const p = B.pathOf(b), next = D.RANK_XP[b.rank + 1], prev = D.RANK_XP[b.rank], opts = B.talentOptions(b), can = !['mission', 'captive'].includes(b.status) && !b.retired, age = B.ageOf(b, this.now()), retire = B.retireAge(s);
    const stat = (k: Stat) => {
      const t = G.trainerOf(k), to = b.stats[k] + 1, c = D.TRAIN[to], cap = G.trainCap(s, k), built = B.level(s, t);
      const btn = to > D.STAT_MAX ? '' : !built ? `<small>${T.buildings[t][0]} ${u.needs}</small>` : to > cap ? `<small>${T.buildings[t][0]} ${to - 1} ${u.needs}</small>` : `<button class="btn sm" data-a="train:${b.id}:${k}" ${B.isFree(b) ? '' : 'disabled'}>${ic(3)}${c.gold} <small>${duration(G.trainTime(s, c.min))}</small></button>`;
      return `<div class="line stat"><span class="grow">${T.stats[k]}</span><b class="base">${sign(b.stats[k])}</b><small class="eff">${B.score(b, k) !== b.stats[k] ? `(${sign(B.score(b, k))})` : ''}</small><span class="act">${btn}</span></div>`;
    };
    const bonds = s.brothers.filter((o) => o !== b && B.bondOf(s, o.id, b.id)).sort((x, y) => B.bondOf(s, y.id, b.id) - B.bondOf(s, x.id, b.id)).slice(0, 5).map((o) => { const n = B.bondOf(s, o.id, b.id), l = B.bondLevel(n); return `<span class="${l ? 'pro' : ''}">${esc(o.name)}: ${l === 2 ? u.blood : l === 1 ? u.comrade : `${n}/3`}</span>`; }).join('');
    return [b.name, `<div class="line">${portrait(b.face, p, 'lg')}<div class="grow"><b>${T.ranks[b.rank]}</b>, ${T.roles[p ?? 'none']}<br><small>${age} ${u.age}, ${b.done} ${u.doneCount}</small><br><small>${this.statusText(b)}</small></div></div>
      <p class="sub">${T.origins[b.origin]}${b.home ? ` ${u.homeland}: ${king(b.home)}` : ''}${b.heirOf ? ` <b>${fill(u.heirOf, esc(b.heirOf))}</b>` : ''}</p>${b.retired ? `<p class="sub">${u.retiredNote}</p>` : retire - age <= 15 ? `<p class="sub">${u.retireIn} ${retire - age} ${u.years}</p>` : ''}${b.worn ? `<p class="tags"><span class="con">${u.worn} −${b.worn}</span><span class="pro">${u.wiser} +1</span></p>` : ''}<small>XP ${b.xp}${next ? ` / ${next}` : ''}</small><div class="bar"><i style="width:${next ? ((b.xp - prev) / (next - prev)) * 100 : 100}%"></i></div><small>${u.morale} ${Math.round(b.morale)}</small><div class="bar mor"><i style="width:${b.morale}%"></i></div>
      ${b.picks ? `<h4>${u.pickTalent}</h4>${opts.map((t) => `<button class="card pick" data-a="talent:${b.id}:${t}"><b>${T.talents[t]}</b><br><small>${D.TALENTS[t].mods.map(modText).join(', ')}</small></button>`).join('')}` : ''}
      ${b.retired ? '' : `<h4>${u.gear}</h4><div class="slots">${SLOTS.map((k) => { const i = b.gear[k]; return `<button class="slot ${i ? `r${i.rarity}` : ''}" data-a="gear:${b.id}:${k}" ${can ? '' : 'disabled'}><small>${T.slots[k]}</small><b>${i ? itemName(i) : u.empty}</b><small>${i ? this.itemFx(i) : ''}</small></button>`; }).join('')}</div>
      <h4>${u.training}</h4>${STATS.map(stat).join('')}`}
      <h4>${u.traits}</h4><ul class="fine">${b.traits.map((t) => `<li><b class="${D.TRAITS[t].good ? 'pro' : 'con'}">${T.traits[t][0]}</b> ${T.traits[t][1]}</li>`).join('')}${b.talents.map((t) => `<li><b>${T.talents[t]}</b> ${D.TALENTS[t].mods.map(modText).join(', ')}</li>`).join('')}</ul>
      ${bonds ? `<h4>${u.bonds}</h4><div class="tags">${bonds}</div>` : ''}${['idle', 'keeper'].includes(b.status) ? `<button class="link danger" data-a="dismiss:${b.id}">${u.dismiss}</button>` : ''}`];
  }
  private itemFx = (i: Item) => [...(i.slot === 'weapon' ? [`${D.PATH_STATS[i.path!].map((k) => T.stats[k]).join(', ')} ${sign(B.weaponPower(i))}`] : i.slot === 'armor' ? [`${T.mod.save} ${sign(B.armorSave(i))}`] : []), ...i.mods.map(modText)].join('; ');
  private vGear(id: number, slot: Slot): [string, string] {
    const b = B.findBrother(this.s, id); if (!b) return ['', ''];
    const fit = B.bestPaths(b).slice(0, 2), cur = b.gear[slot];
    const items = this.s.items.filter((i) => i.slot === slot).sort((x, y) => (y.path && fit.includes(y.path) ? 10 : 0) + y.rarity - ((x.path && fit.includes(x.path) ? 10 : 0) + x.rarity));
    return [`${b.name}: ${T.slots[slot]}`, `${cur ? `<div class="card line r${cur.rarity}"><div class="grow"><b>${itemName(cur)}</b><br><small>${this.itemFx(cur)}</small></div><button class="btn red" data-a="unequip:${id}:${slot}">${u.remove}</button></div>` : ''}${items.map((i) => `<button class="card pick r${i.rarity}" data-a="equip:${id}:${i.id}"><b>${itemName(i)}</b> <small>${T.rarity[i.rarity]}${i.path ? `, ${T.roles[i.path]}` : ''}${i.path && fit.includes(i.path) ? ` <span class="tags"><span class="pro">${u.best}</span></span>` : ''}</small><br><small>${this.itemFx(i)}</small></button>`).join('') || `<p class="empty">${u.noItems}</p>`}`];
  }
  private vGraves = (): [string, string] => {
    const s = this.s, bonus = Math.min(30, s.graves.reduce((a, g) => a + 2 * (g.rank + 1), 0));
    return [u.graves, `${B.level(s, 'mezarlik') ? `<p class="center">${u.legacy}: <b>XP +%${bonus}</b></p>` : `<p class="sub center">${T.buildings.mezarlik[1]}</p>`}${s.graves.map((g) => `<div class="card line">${portrait(g.face, undefined, 'gone')}<div class="grow"><b>${esc(g.name)}</b> <small>${T.ranks[g.rank]}, ${g.age} ${u.age}, ${g.done} ${u.doneCount}</small><p class="sub">${T.origins[g.origin]}<br>${g.cause === 'oldu' ? `${T.types[g.mission as Offer['type']] ?? ''} ${u.died}` : g.cause === 'ecel' ? u.natural : u.lostTo}, ${new Date(g.at).toLocaleDateString('tr-TR')}</p></div></div>`).join('') || `<p class="empty">${u.noGraves}</p>`}`];
  };

  // ---- İnşa
  private costRow = (c: G.Cost) => `<span class="cost"><span class="${this.s.gold < c.gold ? 'bad' : ''}">${ic(3)}${c.gold}</span>${MATS.filter((m) => c.mats[m]).map((m) => matChip(m, c.mats[m]!, this.s.mats[m] < c.mats[m]!)).join('')}</span>`;
  private upgradeCard(id: number): string {
    const s = this.s, b = s.buildings.find((x) => x.id === id)!, block = G.upgradeBlock(s, b), c = G.buildCost(b.type, b.level + 1);
    if (block === 'maxed') return D.BUILDINGS[b.type].max > 1 ? `<p class="sub center">${T.fail.maxed}</p>` : '';
    return `<div class="card"><div class="line between"><b>${u.level} ${b.level} › ${b.level + 1}</b><button class="btn" data-a="upgrade:${b.id}" ${block || !G.canPay(s, c) ? 'disabled' : ''}>${u.upgrade}</button></div>${this.costRow(c)}${block ? `<p class="con">${T.fail[block]}</p>` : ''}</div>`;
  }
  private vBuild = (): [string, string] => {
    const s = this.s, on = this.sub.build;
    const seg = `<div class="seg"><button class="${on === 'b' ? 'on' : ''}" data-a="sub:build:b">${u.buildings}</button><button class="${on === 'd' ? 'on' : ''}" data-a="sub:build:d">${u.decos}</button><button data-a="arrange">${u.arrange}</button></div>`;
    if (on === 'd') return [u.build, `${seg}<p class="sub center">${u.decoNote}</p><div class="grid">${Object.entries(D.DECOS).map(([k, d]) => `<button class="slot" data-a="place:d:${k}"><canvas data-deco="${k}" width="96" height="96"></canvas><b>${T.decos[k]}</b><span class="cost"><span class="${s.gold < d.gold ? 'bad' : ''}">${ic(3)}${d.gold}</span></span></button>`).join('')}</div>`];
    return [u.build, seg + [...s.buildings.map((b) => `<button class="card pick" data-a="${b.type === 'taverna' ? 'tab:tavern' : b.type === 'mezarlik' ? 'graves' : `building:${b.id}`}"><b>${T.buildings[b.type][0]}</b> <small>${D.BUILDINGS[b.type].max > 1 ? `${u.level} ${b.level}` : ''}</small><br><small>${T.buildings[b.type][1]}</small></button>`), ...D.BUILD_ORDER.filter((t) => !B.level(s, t)).map((t) => `<div class="card new"><div class="line between"><b>${T.buildings[t][0]}</b><button class="btn" data-a="place:b:${t}">${u.build}</button></div><p class="sub">${T.buildings[t][1]}</p>${this.costRow(G.buildCost(t, 1))}</div>`)].join('')];
  };
  private vBuilding(id: number): [string, string] {
    const s = this.s, b = s.buildings.find((x) => x.id === id); if (!b) return ['', ''];
    const def = D.BUILDINGS[b.type]; let extra = '';
    if (b.type === 'karargah') extra = `<div class="sum"><div><small>${u.beds}</small><b>${B.capacity(s)}${D.CAPACITY[b.level] ? ` › ${D.CAPACITY[b.level]}` : ''}</b></div></div>`;
    if (def.train) {
      const busy = s.brothers.filter((x) => x.training?.building === b.type);
      extra += `<h4>${u.training}: ${def.train.map((t) => T.stats[t]).join(', ')}</h4><p class="sub">${b.level - busy.length} ${u.slotsFree}, ${u.target} ${sign(Math.min(D.STAT_MAX, b.level + 1))}</p>${busy.map((x) => `<div class="card line">${portrait(x.face, B.pathOf(x), 'sm')}<span class="grow">${esc(x.name)}</span>${this.statusText(x)}</div>`).join('')}`;
      extra += s.brothers.filter(B.isFree).map((x) => { const ok = def.train!.filter((k) => x.stats[k] + 1 <= G.trainCap(s, k)); return ok.length ? `<div class="card line">${portrait(x.face, B.pathOf(x), 'sm')}<b class="grow">${esc(x.name)}</b>${ok.map((k) => `<button class="btn sm" data-a="train:${x.id}:${k}">${T.statShort[k]} ${sign(x.stats[k] + 1)}<small>${ic(3)}${D.TRAIN[x.stats[k] + 1].gold}, ${duration(G.trainTime(s, D.TRAIN[x.stats[k] + 1].min))}</small></button>`).join('')}</div>` : ''; }).join('');
    }
    if (b.type === 'demirci') extra += this.smith();
    return [`${T.buildings[b.type][0]} ${b.level}`, `<p>${T.buildings[b.type][1]}</p>${this.upgradeCard(id)}${extra}`];
  }
  private smith(): string {
    const slot = this.sub.craft as Slot, c = G.craftCost(slot);
    const all = [...this.s.brothers.flatMap((b) => Object.values(b.gear).map((i) => ({ i: i!, who: b.name }))), ...this.s.items.map((i) => ({ i, who: '' }))].filter(({ i }) => i.slot !== 'charm' && !i.up).sort((x, y) => y.i.rarity - x.i.rarity);
    return `<h4>${u.craft}</h4><div class="card"><div class="seg">${SLOTS.map((k) => `<button class="${slot === k ? 'on' : ''}" data-a="sub:craft:${k}">${T.slots[k]}</button>`).join('')}</div>${slot === 'weapon' ? `<div class="seg small">${PATHS.map((k) => `<button class="${this.sub.craftPath === k ? 'on' : ''}" data-a="sub:craftPath:${k}">${T.paths[k]}</button>`).join('')}</div>` : ''}<p class="sub">${u.craftDesc}</p><div class="line between">${this.costRow(c)}<button class="btn" data-a="craft">${u.craft}</button></div></div>
      ${all.length ? `<h4>${u.sharpen}</h4>` : ''}${all.map(({ i, who }) => `<div class="card r${i.rarity}"><div class="line between"><span><b>${itemName(i)}</b> <small>${esc(who)}</small></span><button class="btn sm" data-a="sharpen:${i.id}">${u.sharpen}</button></div>${this.costRow(G.upgradeCost(i))}</div>`).join('')}`;
  }
  private vBag = (): [string, string] => [u.bag, `<div class="loot">${MATS.map((m) => `<span>${matChip(m, this.s.mats[m])} <small>${T.mats[m]}</small></span>`).join('')}</div>${[...this.s.items].sort((a, b) => b.rarity - a.rarity).map((i) => `<div class="card line r${i.rarity}"><div class="grow"><b>${itemName(i)}</b> <small>${T.rarity[i.rarity]}, ${T.slots[i.slot]}</small><br><small>${this.itemFx(i)}</small></div><button class="btn sm red" data-a="scrap:${i.id}">${u.scrap}<small>${Object.entries(G.scrapValue(i)).map(([m, n]) => matChip(m as Mat, `+${n}`)).join('')}</small></button></div>`).join('') || `<p class="empty">${u.emptyBag}</p>`}`];
  private vSettings = (): [string, string] => [u.settings, `<h4>${u.news}</h4><ul class="fine">${this.s.news.slice(0, 8).map((n) => `<li>${newsText(n, esc)} <small>${duration(this.now() - n.at)}</small></li>`).join('') || `<li>${u.none}</li>`}</ul>
    <button class="btn wide" data-a="export">${u.export}</button><button class="btn wide" data-a="import">${u.import}</button><button class="btn wide" data-a="skiphour">${u.testSkip}</button><button class="btn wide" data-a="skipday">${u.testDay}</button><button class="btn wide" data-a="testgold">${u.testGold}</button><button class="btn wide" data-a="teststory">${u.testStory}</button><button class="btn wide" data-a="testworld">${u.testWorld}</button><button class="btn wide" data-a="testcaravan">${u.testCaravan}</button><button class="btn wide" data-a="testraid">${u.testRaid}</button><button class="btn red wide" data-a="reset">${u.reset}</button>`];

  // ---- Pencereler
  private onYes: (() => void) | null = null;
  private show(html: string) { const m = this.q('.modal'); m.innerHTML = `<div class="page"><div class="in">${html}</div></div>`; m.hidden = false; this.modal = true; }
  hideModal() { this.q('.modal').hidden = true; this.q('.modal').innerHTML = ''; this.modal = false; this.onYes = null; }
  get busy() { return this.modal; }
  private confirm(t: string, yes: () => void) { this.show(`<p class="center big">${t}</p><div class="line center"><button class="btn" data-a="modalclose">${u.no}</button><button class="btn red" data-a="yes">${u.yes}</button></div>`); this.onYes = yes; }
  private story(i: number) {
    if (i >= T.story.length) { this.s.seen.story = true; this.hideModal(); this.changed(); this.views = [{ k: 'tab', tab: 'missions' }]; this.render(true); return; }
    this.show(`${i ? '' : `<h1>${T.title}</h1>`}<p class="big center">${T.story[i]}</p><button class="btn wide ${i === 2 ? 'red' : ''}" data-a="story:${i + 1}">${i === 2 ? u.start : u.next}</button>`);
  }
  private away(since: number, gold: number) {
    const news = this.s.news.filter((n) => n.at >= since), back = this.s.runs.filter((r) => G.isBack(r, this.now()));
    if (gold < 1 && !news.length && !back.length) return;
    this.show(`<h2 class="ribbon"><span>${u.awayTitle}</span></h2><div class="loot"><span class="gold">${ic(3)}<b>+${Math.floor(gold)}</b></span></div><ul class="fine">${back.map((r) => `<li><b>${this.title(r.offer)}</b>: ${u.returned}</li>`).join('')}${news.map((n) => `<li>${newsText(n, esc)}</li>`).join('')}</ul><button class="btn wide" data-a="modalclose">${u.next}</button>`);
  }
}
/** Doğal 1 her zaman felaket, 20 her zaman parlak başarı. */
const need = (n: number) => `${Math.max(2, Math.min(20, n))}+`;
const fmt = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${(n / 1e3).toFixed(1)}B` : String(Math.floor(n)));
