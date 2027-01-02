import * as Phaser from 'phaser';
import { COLOR, enemy, free, old } from '../assets';
import { BUILDINGS, DECOS } from '../core/data';
import { BRIDGES, MAP_H as H, MAP_W as W, PLAZA, RAMPS, SAND, SCENERY, TERRAIN, canStep, height, isBridge, isLand, isRamp, isWalkable, layers } from '../core/map';
import { pathOf } from '../core/brothers';
import { canPlace, footprint, isBack } from '../core/game';
import { KINGDOMS, type Brother, type State } from '../core/types';
import { T } from '../text';

export const TILE = 64;
const FONT = '"Jersey 15", sans-serif';

export interface Hooks {
  state(): State;
  now(): number;
  tapBuilding(id: number): void;
  tapBrother(id: number): void;
  tapRun(id: number): void;
  tapVisitor(kind: 'caravan' | 'raid'): void;
  ghost(valid: boolean): void;
  arrangePick(kind: 'b' | 'd', id: number): void;
}
interface Placing { kind: 'b' | 'd'; type: string; id?: number; x: number; y: number }
interface Anims { idle: string; run: string; act: string }
interface Walker {
  id: number; look: string; run?: number; sprite: Phaser.GameObjects.Sprite; hit: Phaser.GameObjects.Zone; bang?: Phaser.GameObjects.Text;
  path: { x: number; y: number }[]; wait: number; goal: 'wander' | 'chat' | 'train' | 'mourn' | 'post' | 'rest'; face?: number; acting: boolean;
}

/** [dosya, kare genişliği, kare sayısı, hız] */
const UNIT: Record<string, { size: number; idle: [string, number]; run: [string, number]; act: [string, number] }> = {
  none: { size: 192, idle: ['Pawn/Pawn_Idle', 8], run: ['Pawn/Pawn_Run', 6], act: ['Pawn/Pawn_Interact Axe', 6] },
  hancer: { size: 192, idle: ['Pawn/Pawn_Idle Knife', 8], run: ['Pawn/Pawn_Run Knife', 6], act: ['Pawn/Pawn_Interact Knife', 4] },
  kilic: { size: 192, idle: ['Warrior/Warrior_Idle', 8], run: ['Warrior/Warrior_Run', 6], act: ['Warrior/Warrior_Attack1', 4] },
  mizrak: { size: 320, idle: ['Lancer/Lancer_Idle', 12], run: ['Lancer/Lancer_Run', 6], act: ['Lancer/Lancer_Right_Attack', 3] },
  yay: { size: 192, idle: ['Archer/Archer_Idle', 6], run: ['Archer/Archer_Run', 4], act: ['Archer/Archer_Shoot', 8] },
  asa: { size: 192, idle: ['Monk/Idle', 6], run: ['Monk/Run', 4], act: ['Monk/Heal', 11] },
};
const BUILD_IMG: Record<string, string> = {
  karargah: 'Buildings/Black Buildings/Castle', taverna: 'Buildings/Yellow Buildings/House3', kisla: 'Buildings/Black Buildings/Barracks', okcu: 'Buildings/Black Buildings/Archery',
  manastir: 'Buildings/Black Buildings/Monastery', demirci: 'Buildings/Black Buildings/House2',
};
/** Süs görseli: kare boyutu verilmişse canlandırılır. foot = tabanın karo altından yüksekliği. */
const DECO_IMG: Record<string, { url: () => string; fw?: number; fh?: number; n?: number; fps?: number; foot: number; scale?: number }> = {
  cam1: { url: () => free('Terrain/Resources/Wood/Trees/Tree1'), fw: 192, fh: 256, n: 8, fps: 8, foot: -8 },
  cam2: { url: () => free('Terrain/Resources/Wood/Trees/Tree2'), fw: 192, fh: 256, n: 8, fps: 8, foot: -8 },
  hus1: { url: () => free('Terrain/Resources/Wood/Trees/Tree3'), fw: 192, fh: 192, n: 8, fps: 8, foot: -8 },
  hus2: { url: () => free('Terrain/Resources/Wood/Trees/Tree4'), fw: 192, fh: 192, n: 8, fps: 8, foot: -8 },
  cali1: { url: () => free('Terrain/Decorations/Bushes/Bushe1'), fw: 128, fh: 128, n: 8, fps: 7, foot: 26 },
  cali2: { url: () => free('Terrain/Decorations/Bushes/Bushe3'), fw: 128, fh: 128, n: 8, fps: 7, foot: 26 },
  mantar: { url: () => old('Deco/03'), foot: 0 }, kabak: { url: () => old('Deco/13'), foot: 0 }, kaya: { url: () => free('Terrain/Decorations/Rocks/Rock2'), foot: 0 },
  tabela: { url: () => old('Deco/17'), foot: 0 }, korkuluk: { url: () => old('Deco/18'), foot: 30 },
  ates: { url: () => old('Effects/Fire/Fire'), fw: 128, fh: 128, n: 7, fps: 10, foot: 34 },
  koyun: { url: () => free('Terrain/Resources/Meat/Sheep/Sheep_Grass'), fw: 128, fh: 128, n: 12, fps: 7, foot: 30 },
  altin: { url: () => free('Terrain/Resources/Gold/Gold Stones/Gold Stone 3'), foot: 28 },
  ordek: { url: () => free('Terrain/Decorations/Rubber Duck/Rubber duck'), fw: 32, fh: 32, n: 3, fps: 4, foot: -10, scale: 1.4 },
  kule: { url: () => free('Buildings/Black Buildings/Tower'), foot: 12 },
};

const TUFTS = ['01', '04', '05', '07', '10', '11', '15'];

export class BaseScene extends Phaser.Scene {
  private hooks!: Hooks;
  private things = new Map<number, Phaser.GameObjects.GameObject[]>();
  private walkers = new Map<string, Walker>();
  private blocked: boolean[][] = [];
  /** Meydandan yürüyerek varılabilen karolar. */
  private reach: boolean[][] = [];
  private placing: Placing | null = null;
  private ghost: Phaser.GameObjects.GameObject[] = [];
  private marks!: Phaser.GameObjects.Graphics;
  arranging = false;
  private drag: { x: number; y: number; moved: boolean; onGhost: boolean } | null = null;
  private pinch = 0;
  private bubbles: { t: Phaser.GameObjects.Text; w: { sprite: Phaser.GameObjects.Sprite }; end: number }[] = [];
  /** Tavernadaki kervancı ve kıyıdaki baskıncılar. */
  private visitors: { kind: 'caravan' | 'raid'; sprite: Phaser.GameObjects.Sprite }[] = [];
  private visitorObjs: Phaser.GameObjects.GameObject[] = [];
  private visitorSig = '';
  private nextTalk = 3000;
  private clouds: Phaser.GameObjects.Image[] = [];
  ready = false;

  constructor() { super('base'); }
  init(d: { hooks: Hooks }) { this.hooks = d.hooks; }

  preload() {
    const L = this.load;
    for (const i of [1, 2, 3, 4, 5]) L.image(`grass${i}`, free(`Terrain/Tileset/Tilemap_color${i}`));
    L.image('shadow', free('Terrain/Tileset/Shadow')); L.image('sand', old('Terrain/Ground/Tilemap_Flat')); L.image('bridge', old('Terrain/Bridge/Bridge_All'));
    for (const n of TUFTS) L.image(`tuft${n}`, old(`Deco/${n}`));
    L.image('s-maden', old('Resources/Gold Mine/GoldMine_Active')); L.image('s-kulube', old('Factions/Goblins/Buildings/Wood_House/Goblin_House'));
    L.spritesheet('s-magara', enemy('Caveborn/Cave/Cave_Idle'), { frameWidth: 192, frameHeight: 192 });
    for (const k of KINGDOMS) { L.spritesheet(`v-${k}`, free(`Units/${COLOR[k]} Units/Pawn/Pawn_Idle Gold`), { frameWidth: 192, frameHeight: 192 }); L.spritesheet(`w-${k}`, free(`Units/${COLOR[k]} Units/Warrior/Warrior_Idle`), { frameWidth: 192, frameHeight: 192 }); }
    L.spritesheet('boat', enemy('Pirate Fish/Boat/Boat_Idle'), { frameWidth: 256, frameHeight: 256 });
    L.image('water', free('Terrain/Tileset/Water Background color'));
    L.spritesheet('foam', free('Terrain/Tileset/Water Foam'), { frameWidth: 192, frameHeight: 192 });
    for (const i of [1, 2, 3, 4]) L.spritesheet(`wrock${i}`, free(`Terrain/Decorations/Rocks in the Water/Water Rocks_0${i}`), { frameWidth: 64, frameHeight: 64 });
    for (const i of [1, 7]) L.image(`cloud${i}`, free(`Terrain/Decorations/Clouds/Clouds_0${i}`));
    for (const [k, p] of Object.entries(BUILD_IMG)) L.image(`b-${k}`, free(p));
    for (const [k, d] of Object.entries(DECO_IMG)) d.fw ? L.spritesheet(`d-${k}`, d.url(), { frameWidth: d.fw, frameHeight: d.fh! }) : L.image(`d-${k}`, d.url());
    for (const [k, u] of Object.entries(UNIT)) for (const a of ['idle', 'run', 'act'] as const) L.spritesheet(`u-${k}-${a}`, free(`Units/Black Units/${u[a][0]}`), { frameWidth: u.size, frameHeight: u.size });
    L.image('skull', old('Deco/16')); L.image('bone', old('Deco/14')); L.image('stone', old('Deco/06'));
    L.spritesheet('dust', free('Particle FX/Dust_02'), { frameWidth: 64, frameHeight: 64 });
  }

  create() {
    const anim = (key: string, n: number, fps: number, repeat = -1) => this.anims.create({ key, frames: this.anims.generateFrameNumbers(key, { start: 0, end: n - 1 }), frameRate: fps, repeat });
    anim('foam', 16, 10); anim('dust', 10, 16, 0);
    for (const i of [1, 2, 3, 4]) anim(`wrock${i}`, 16, 9);
    for (const [k, d] of Object.entries(DECO_IMG)) if (d.n) anim(`d-${k}`, d.n, d.fps!);
    for (const [k, u] of Object.entries(UNIT)) { anim(`u-${k}-idle`, u.idle[1], 8); anim(`u-${k}-run`, u.run[1], 10); anim(`u-${k}-act`, u.act[1], 9, 0); }

    this.add.tileSprite(W * TILE / 2, H * TILE / 2, W * TILE * 5, H * TILE * 5, 'water').setDepth(-1000);
    anim('s-magara', 8, 7); for (const k of KINGDOMS) { anim(`v-${k}`, 8, 8); anim(`w-${k}`, 8, 8); } anim('boat', 8, 7);
    this.ground();
    for (const o of SCENERY) this.scenery(o.type, o.x, o.y, o.w, o.h);
    [[-1.5, 6, 1], [31, 6.5, 2], [2.5, 18, 3], [31.5, 22, 4], [13, -1.5, 2], [9, 28.5, 1], [19, 27.5, 3], [3, 8.5, 4]].forEach(([x, y, k]) =>
      this.add.sprite(x * TILE, y * TILE, `wrock${k}`).setDepth(-850).play({ key: `wrock${k}`, startFrame: (k * 3) % 16 }));
    for (const [x, y, flip] of [[15, 28.6, 0], [32.4, 13, 1]]) this.add.sprite(x * TILE, y * TILE, 'boat').setDepth(-840).setFlipX(!!flip).play({ key: 'boat', startFrame: flip * 4 });
    [[1, -3, 0], [7, 12, 21], [1, 22, 9]].forEach(([k, x, y]) => this.clouds.push(this.add.image(x * TILE, y * TILE, `cloud${k}`).setDepth(5000).setAlpha(0.75)));
    this.marks = this.add.graphics().setDepth(4000);

    const cam = this.cameras.main;
    cam.setBounds(-TILE * 3, -TILE * 3, (W + 6) * TILE, (H + 7) * TILE);
    this.fit(); cam.centerOn(12.6 * TILE, 9.5 * TILE);
    this.scale.on('resize', () => this.fit());
    this.input.addPointer(2);
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.down(p));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.moveP(p));
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => this.up(p));
    this.input.on('wheel', (p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => this.zoomAt(cam.zoom * (dy > 0 ? 0.9 : 1.1), p.x, p.y));
    this.ready = true;
    this.sync();
  }

  /** Değişmeyen zemin tek bir dokuya çizilir: her katın gölgesi, çimeni, yamacı ve rampası sırayla. */
  private ground() {
    const tex = this.textures.createCanvas('ground', W * TILE, H * TILE)!, g = tex.getContext();
    const img = (k: string) => this.textures.get(k).getSourceImage() as HTMLImageElement;
    const put = (k: string, c: number, r: number, x: number, y: number) => g.drawImage(img(k), c * TILE, r * TILE, TILE, TILE, x * TILE, y * TILE, TILE, TILE);
    const auto = (has: (x: number, y: number) => boolean, x: number, y: number) => {
      const n = has(x, y - 1), s = has(x, y + 1), w = has(x - 1, y), e = has(x + 1, y);
      return { col: w && e ? 1 : e ? 0 : w ? 2 : 3, row: n && s ? 1 : s ? 0 : n ? 2 : 3 };
    };
    const each = (f: (x: number, y: number) => void) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) f(x, y); };
    const inSand = (x: number, y: number) => SAND.some(([a, b, w, h]) => x >= a && x < a + w && y >= b && y < b + h);
    each((x, y) => {
      const wet = height(x, y) < 0, coast = !wet && [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([a, b]) => height(x + a, y + b) < 0), foot = wet && height(x, y - 1) > 0;
      if (coast || foot) this.add.sprite(x * TILE + 32, y * TILE + 32, 'foam').setDepth(-900).play({ key: 'foam', startFrame: (x * 5 + y * 3) % 16 });
    });
    for (let L = 0; L < 3; L++) {
      const has = (x: number, y: number) => height(x, y) >= L, reef = (x: number, y: number) => TERRAIN[y]?.[x] === 'R';
      if (L) each((x, y) => { if (has(x, y)) g.drawImage(img('shadow'), (x - 1) * TILE, y * TILE); });
      each((x, y) => {
        if (has(x, y) && (L || !reef(x, y))) { const a = auto(has, x, y); put(`grass${layers(x, y)[L]}`, a.col + (L ? 5 : 0), a.row, x, y); }
        if (L && !has(x, y) && has(x, y - 1)) { const a = auto((i) => has(i, y - 1), x, y); put(`grass${layers(x, y - 1)[L]}`, a.col + 5, height(x, y) < 0 ? 5 : 4, x, y); }
      });
      if (!L) {
        each((x, y) => { if (inSand(x, y)) { const a = auto(inSand, x, y); put('sand', a.col + 5, a.row, x, y); } });
        // Boş çimene serpilen küçük otlar ve taşlar; konumları sabit olsun diye karodan türetilir.
        each((x, y) => { const r = ((x * 73856093) ^ (y * 19349663)) >>> 0; if (r % 7 === 0 && height(x, y) === 0 && isLand(x, y) && !inSand(x, y)) g.drawImage(img(`tuft${TUFTS[(r >>> 4) % TUFTS.length]}`), x * TILE + ((r >>> 8) % 24) - 12, y * TILE + ((r >>> 12) % 20) - 10); });
      }
      for (const r of RAMPS) if (height(r.x + r.up, r.y - 1) === L) for (const t of [0, 1]) put(`grass${r.color}`, r.up > 0 ? 0 : 3, 5 - t, r.x, r.y - t);
    }
    for (const b of BRIDGES) for (let i = 0; i < b.len; i++) {
      const p = i === 0 ? 0 : i === b.len - 1 ? 2 : 1;
      b.vertical ? put('bridge', 0, 1 + p, b.x, b.y + i) : put('bridge', p, 0, b.x + i, b.y);
    }
    tex.refresh();
    this.add.image(0, 0, 'ground').setOrigin(0).setDepth(-800);
  }
  private scenery(type: string, x: number, y: number, w: number, h: number) {
    const cx = (x + w / 2) * TILE, by = (y + h) * TILE;
    if (type === 'maden') this.add.image(cx, by + 6, 's-maden').setOrigin(0.5, 1).setDepth(by - 4);
    else if (type === 'kulube') this.add.image(cx, by + 20, 's-kulube').setOrigin(0.5, 1).setDepth(by - 4);
    else if (type === 'magara') this.add.sprite(cx, by + 40, 's-magara').setOrigin(0.5, 1).setDepth(by - 4).play('s-magara');
    else if (type === 'isaret') this.add.image(cx, by, 'skull').setOrigin(0.5, 1).setDepth(by - 4);
    else if (type === 'gozcu') this.draw('d', 'kule', x, y);
    else this.draw('d', type, x, y);
  }

  // ---- Kamera ve dokunma
  private get dpr() { return Number(this.registry.get('dpr') ?? 1); }
  private minZoom() { return Math.max(this.scale.width / ((W + 6) * TILE), this.scale.height / ((H + 7) * TILE), 0.3 * this.dpr); }
  private fit() {
    const cam = this.cameras.main, css = this.scale.width / this.dpr;
    cam.setZoom(Math.max(this.minZoom(), (css < 700 ? 0.54 : 0.8) * this.dpr));
  }
  private zoomAt(z: number, px: number, py: number) {
    const cam = this.cameras.main, before = cam.getWorldPoint(px, py);
    cam.setZoom(Phaser.Math.Clamp(z, this.minZoom(), 1.6 * this.dpr)); cam.preRender();
    const after = cam.getWorldPoint(px, py);
    cam.scrollX += before.x - after.x; cam.scrollY += before.y - after.y;
  }
  private down(p: Phaser.Input.Pointer) {
    const w = this.cameras.main.getWorldPoint(p.x, p.y);
    let onGhost = false;
    if (this.placing) { const f = footprint(this.placing.kind, this.placing.type); onGhost = w.x > (this.placing.x - 0.5) * TILE && w.x < (this.placing.x + f.w + 0.5) * TILE && w.y > (this.placing.y - 2) * TILE && w.y < (this.placing.y + f.h + 0.5) * TILE; }
    this.drag = { x: p.x, y: p.y, moved: false, onGhost };
  }
  private moveP(p: Phaser.Input.Pointer) {
    const cam = this.cameras.main, a = this.input.pointer1, b = this.input.pointer2;
    if (a?.isDown && b?.isDown) {
      const d = Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y);
      if (this.pinch) this.zoomAt(cam.zoom * d / this.pinch, (a.x + b.x) / 2, (a.y + b.y) / 2);
      this.pinch = d; if (this.drag) this.drag.moved = true;
      return;
    }
    this.pinch = 0;
    if (!this.drag || !p.isDown) return;
    if (!this.drag.moved && Phaser.Math.Distance.Between(p.x, p.y, this.drag.x, this.drag.y) < 9 * this.dpr) return;
    if (!this.drag.moved) { this.drag.moved = true; return; }
    if (this.drag.onGhost && this.placing) { this.ghostTo(p); return; }
    cam.scrollX -= (p.x - p.prevPosition.x) / cam.zoom; cam.scrollY -= (p.y - p.prevPosition.y) / cam.zoom;
  }
  private up(p: Phaser.Input.Pointer) {
    const d = this.drag; this.drag = null; this.pinch = 0;
    if (!d || d.moved) return;
    if (this.placing) { this.ghostTo(p); return; }
    this.tap(this.cameras.main.getWorldPoint(p.x, p.y));
  }
  private tap(w: { x: number; y: number }) {
    const s = this.hooks.state();
    if (!this.arranging) {
      const near = [...this.walkers.values()].map((k) => ({ k, d: Phaser.Math.Distance.Between(w.x, w.y, k.sprite.x, k.sprite.y - 24) })).filter((q) => q.d < 44).sort((a, b) => a.d - b.d)[0];
      const guest = this.visitors.find((v) => Phaser.Math.Distance.Between(w.x, w.y, v.sprite.x, v.sprite.y - 24) < 44);
      if (guest) { this.hooks.tapVisitor(guest.kind); return; }
      if (near) { near.k.run !== undefined ? this.hooks.tapRun(near.k.run) : this.hooks.tapBrother(near.k.id); return; }
    }
    const tx = w.x / TILE, ty = w.y / TILE;
    // Görselin yukarı taşan kısmı da dokunulabilir; öndeki yapı önceliklidir.
    const hitB = s.buildings.filter((b) => tx >= b.x && tx <= b.x + BUILDINGS[b.type].w && ty >= b.y - 1.2 && ty <= b.y + BUILDINGS[b.type].h + 0.2).sort((a, b) => b.y - a.y)[0];
    if (this.arranging) {
      const hitD = s.decos.filter((o) => tx >= o.x && tx <= o.x + DECOS[o.type].w && ty >= o.y - 0.7 && ty <= o.y + 1).sort((a, b) => b.y - a.y)[0];
      if (hitD && (!hitB || hitD.y >= hitB.y)) this.hooks.arrangePick('d', hitD.id); else if (hitB) this.hooks.arrangePick('b', hitB.id);
      return;
    }
    if (hitB) this.hooks.tapBuilding(hitB.id);
  }

  // ---- Yerleştirme
  startPlacing(kind: 'b' | 'd', type: string, id?: number) {
    this.stopPlacing();
    const s = this.hooks.state(), f = footprint(kind, type);
    const o = id === undefined ? undefined : [...s.buildings, ...s.decos].find((q) => q.id === id);
    const c = this.cameras.main.midPoint;
    let x = o?.x ?? Math.round(c.x / TILE - f.w / 2), y = o?.y ?? Math.round(c.y / TILE - f.h / 2);
    if (!o) {
      let best = Infinity, bx = x, by = y;
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (canPlace(s, kind, type, i, j)) { const d = (i - x) ** 2 + (j - y) ** 2; if (d < best) { best = d; bx = i; by = j; } }
      x = bx; y = by;
    }
    this.placing = { kind, type, ...(id !== undefined ? { id } : {}), x, y };
    if (id !== undefined) this.things.get(id)?.forEach((g) => (g as Phaser.GameObjects.Image).setVisible(false));
    this.drawGhost();
  }
  private ghostTo(p: Phaser.Input.Pointer) {
    if (!this.placing) return;
    const w = this.cameras.main.getWorldPoint(p.x, p.y), f = footprint(this.placing.kind, this.placing.type);
    const x = Phaser.Math.Clamp(Math.round(w.x / TILE - f.w / 2), 0, W - f.w), y = Phaser.Math.Clamp(Math.round(w.y / TILE - f.h / 2), 0, H - f.h);
    if (x === this.placing.x && y === this.placing.y) return;
    this.placing.x = x; this.placing.y = y; this.drawGhost();
  }
  private drawGhost() {
    const p = this.placing!, s = this.hooks.state(), f = footprint(p.kind, p.type), ok = canPlace(s, p.kind, p.type, p.x, p.y, p.id);
    this.ghost.forEach((g) => g.destroy());
    this.ghost = this.draw(p.kind, p.type, p.x, p.y);
    for (const g of this.ghost) (g as Phaser.GameObjects.Image).setAlpha(0.8).setDepth(4001);
    this.marks.clear();
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (isLand(i, j)) this.marks.lineStyle(1, 0xffffff, 0.16).strokeRect(i * TILE, j * TILE, TILE, TILE);
    this.marks.fillStyle(ok ? 0x7ff0a0 : 0xff5a5a, 0.45).fillRect(p.x * TILE, p.y * TILE, f.w * TILE, f.h * TILE);
    this.hooks.ghost(ok);
  }
  stopPlacing(): Placing | null {
    const p = this.placing;
    this.placing = null; this.ghost.forEach((g) => g.destroy()); this.ghost = []; this.marks?.clear();
    if (p?.id !== undefined) this.things.get(p.id)?.forEach((g) => (g as Phaser.GameObjects.Image).setVisible(true));
    return p;
  }
  get spot() { return this.placing; }
  puff(x: number, y: number, w: number, h: number) {
    for (let i = 0; i < w; i++) this.add.sprite((x + i + 0.5) * TILE, (y + h) * TILE - 12, 'dust').setDepth(4500).setScale(1.5).play('dust').once('animationcomplete', function (this: Phaser.GameObjects.Sprite) { this.destroy(); });
  }

  private draw(kind: 'b' | 'd', type: string, x: number, y: number): Phaser.GameObjects.GameObject[] {
    const f = footprint(kind, type), cx = (x + f.w / 2) * TILE, by = (y + f.h) * TILE;
    if (kind === 'd') {
      const d = DECO_IMG[type];
      const g = this.add.sprite(cx, by + d.foot, `d-${type}`).setOrigin(0.5, 1).setDepth(by - 6).setScale(d.scale ?? 1);
      if (d.n) g.play({ key: `d-${type}`, startFrame: (x * 3 + y * 5) % d.n });
      return [g];
    }
    if (type === 'mezarlik') return [
      ...[[-60, -70], [0, -76], [62, -68], [-34, -22], [40, -20]].map(([dx, dy]) => this.add.image(cx + dx, by + dy, 'stone').setDepth(by + dy)),
      this.add.image(cx - 80, by - 14, 'bone').setDepth(by - 14), this.add.image(cx + 4, by - 2, 'skull').setOrigin(0.5, 1).setDepth(by - 2),
    ];
    const out: Phaser.GameObjects.GameObject[] = [this.add.image(cx, by + (type === 'karargah' ? 26 : 14), `b-${type}`).setOrigin(0.5, 1).setDepth(by - 4)];
    if (type === 'demirci') out.push(this.add.sprite(cx + 58, by + 28, 'd-ates').setOrigin(0.5, 1).setScale(0.8).setDepth(by + 1).play('d-ates'));
    return out;
  }

  /** Oyun durumu değişince haritayı ona uydurur. */
  sync() {
    if (!this.ready) return;
    const s = this.hooks.state();
    this.things.forEach((g) => g.forEach((q) => q.destroy())); this.things.clear();
    this.blocked = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => !isWalkable(x, y)));
    const block = (x: number, y: number, w: number, h: number) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (this.blocked[y + j]) this.blocked[y + j][x + i] = true; };
    for (const b of s.buildings) {
      const g = this.draw('b', b.type, b.x, b.y), d = BUILDINGS[b.type];
      const label = this.add.text((b.x + d.w / 2) * TILE, (b.y + d.h) * TILE + 20, d.max > 1 ? `${T.buildings[b.type][0]} ${b.level}` : T.buildings[b.type][0], { fontFamily: FONT, fontSize: '26px', color: '#f6ead0', stroke: '#23263a', strokeThickness: 5 })
        .setOrigin(0.5, 0.5).setDepth(3900).setResolution(2);
      this.things.set(b.id, [...g, label]);
      if (b.type !== 'mezarlik') block(b.x, b.y, d.w, d.h);
    }
    for (const o of s.decos) { this.things.set(o.id, this.draw('d', o.type, o.x, o.y)); if (DECOS[o.type].block) block(o.x, o.y, DECOS[o.type].w, DECOS[o.type].h); }
    // Binalar bir yeri kapatmış olabilir: yalnızca meydandan varılan karolar hedef olur.
    this.reach = this.blocked.map((r) => r.map(() => false));
    const from = this.free(PLAZA.x, PLAZA.y, true), q = [from]; this.reach[from.y][from.x] = true;
    while (q.length) { const c = q.shift()!; for (const [a, b] of DIRS) { const x = c.x + a, y = c.y + b; if (this.blocked[y]?.[x] === false && !this.reach[y][x] && canStep(c.x, c.y, x, y)) { this.reach[y][x] = true; q.push({ x, y }); } } }
    this.syncWalkers();
  }

  /** İnşa menüsündeki süs önizlemesi: ilk karenin dolu kısmı ortalanır. */
  thumb(type: string, c: HTMLCanvasElement) {
    if (!this.ready) return;
    const f = this.textures.getFrame(`d-${type}`, DECO_IMG[type].fw ? 0 : undefined), g = c.getContext('2d')!;
    const t = document.createElement('canvas'); t.width = f.cutWidth; t.height = f.cutHeight;
    const tg = t.getContext('2d')!; tg.drawImage(f.source.image as CanvasImageSource, f.cutX, f.cutY, f.cutWidth, f.cutHeight, 0, 0, f.cutWidth, f.cutHeight);
    const px = tg.getImageData(0, 0, t.width, t.height).data; let x0 = t.width, y0 = t.height, x1 = 0, y1 = 0;
    for (let y = 0; y < t.height; y++) for (let x = 0; x < t.width; x++) if (px[(y * t.width + x) * 4 + 3] > 20) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const w = x1 - x0 + 1, h = y1 - y0 + 1, k = Math.min(c.width / w, c.height / h, 2);
    g.imageSmoothingEnabled = false; g.clearRect(0, 0, c.width, c.height);
    g.drawImage(t, x0, y0, w, h, (c.width - w * k) / 2, c.height - h * k, w * k, h * k);
  }

  // ---- Kardeşler
  private look = (b: Brother) => pathOf(b) ?? 'none';
  private anim = (w: Walker): Anims => ({ idle: `u-${w.look}-idle`, run: `u-${w.look}-run`, act: `u-${w.look}-act` });
  syncWalkers() {
    if (!this.ready) return;
    this.syncVisitors();
    const s = this.hooks.state(), want = new Map<string, { b: Brother; run?: number }>();
    for (const b of s.brothers) if (!['mission', 'captive'].includes(b.status)) want.set(`b${b.id}`, { b });
    for (const r of s.runs) if (isBack(r, this.hooks.now())) for (const id of r.team) { const b = s.brothers.find((q) => q.id === id); if (b) want.set(`r${id}`, { b, run: r.id }); }
    for (const [k, w] of this.walkers) if (!want.has(k) || this.look(want.get(k)!.b) !== w.look) { this.drop(w); this.walkers.delete(k); }
    let i = 0;
    for (const [k, { b, run }] of want) {
      let w = this.walkers.get(k);
      if (!w) {
        const at = run !== undefined ? this.free(13 + (i++ % 5), 24) : this.free(PLAZA.x - 3 + Math.floor(Math.random() * 6), PLAZA.y + 1 + Math.floor(Math.random() * 4));
        const look = this.look(b), sprite = this.add.sprite(at.x * TILE + 32, at.y * TILE + 40, `u-${look}-idle`).setOrigin(0.5, look === 'mizrak' ? 0.615 : 0.68);
        w = { id: b.id, look, ...(run !== undefined ? { run } : {}), sprite, hit: this.add.zone(0, 0, 1, 1), path: [], wait: Math.random() * 3000, goal: 'wander', acting: false };
        sprite.play({ key: this.anim(w).idle, startFrame: 0 });
        if (run !== undefined) w.bang = this.add.text(sprite.x, sprite.y - 84, '!', { fontFamily: FONT, fontSize: '40px', color: '#ffd447', stroke: '#23263a', strokeThickness: 8 }).setOrigin(0.5).setDepth(4100).setResolution(2);
        this.walkers.set(k, w);
      } else if (this.blockedAt(w.sprite.x, w.sprite.y)) { const f = this.free(Math.floor(w.sprite.x / TILE), Math.floor(w.sprite.y / TILE)); w.sprite.setPosition(f.x * TILE + 32, f.y * TILE + 40); w.path = []; }
      if (w.bang) w.bang.setPosition(w.sprite.x, w.sprite.y - 84);
      w.sprite.setTint(b.status === 'wounded' ? 0xe0a0a0 : b.retired ? 0xc8c8d4 : 0xffffff);
      const goal = b.status === 'training' ? 'train' : b.status === 'keeper' ? 'post' : b.status === 'wounded' ? 'rest' : null;
      if (goal && w.goal !== goal) { w.goal = goal; w.wait = 0; w.path = []; } else if (!goal && ['train', 'post', 'rest'].includes(w.goal)) w.goal = 'wander';
    }
  }
  /** Kervan ve baskın haritada görünsün; dokununca ilgili ekran açılır. */
  private syncVisitors() {
    const s = this.hooks.state(), raid = s.offers.find((o) => o.type === 'savunma') ?? s.runs.find((r) => r.offer.type === 'savunma')?.offer, tav = s.buildings.find((b) => b.type === 'taverna')!;
    const sig = [s.caravan?.id, raid?.id, tav.x, tav.y].join();
    const stuck = this.visitors.some((v) => this.blockedAt(v.sprite.x, v.sprite.y));
    if (sig === this.visitorSig && !stuck) return;
    this.visitorSig = sig;
    this.bubbles = this.bubbles.filter((b) => !this.visitors.some((v) => v.sprite === b.w.sprite) || (b.t.destroy(), false));
    this.visitorObjs.forEach((o) => o.destroy()); this.visitorObjs = []; this.visitors = [];
    const stand = (kind: 'caravan' | 'raid', key: string, x: number, y: number, flip = false) => {
      const at = this.free(x, y), px = at.x * TILE + 32, py = at.y * TILE + 40;
      const sprite = this.add.sprite(px, py, key).setOrigin(0.5, 0.68).setDepth(py).setFlipX(flip).play({ key, startFrame: (x * 3) % 8 });
      this.visitors.push({ kind, sprite }); this.visitorObjs.push(sprite);
      return sprite;
    };
    const mark = (at: Phaser.GameObjects.Sprite, color: string) => this.visitorObjs.push(this.add.text(at.x, at.y - 84, '!', { fontFamily: FONT, fontSize: '40px', color, stroke: '#23263a', strokeThickness: 8 }).setOrigin(0.5).setDepth(4100).setResolution(2));
    const boat = (x: number, y: number) => this.visitorObjs.push(this.add.sprite(x * TILE, y * TILE, 'boat').setDepth(-839).play({ key: 'boat', startFrame: 2 }));
    if (s.caravan) { mark(stand('caravan', `v-${s.caravan.from}`, tav.x + 2, tav.y + 2, true), '#7ff0a0'); boat(9.2, 26.4); }
    if (raid?.target) { const w = [13, 15, 17].map((x, i) => stand('raid', `w-${raid.target}`, x, 24 + (i % 2), i === 2)); mark(w[1], '#ff6b6b'); boat(20.6, 26.2); }
  }
  private drop(w: Walker) { w.sprite.destroy(); w.hit.destroy(); w.bang?.destroy(); this.bubbles = this.bubbles.filter((b) => b.w !== w || (b.t.destroy(), false)); }
  private blockedAt = (x: number, y: number) => this.blocked[Math.floor(y / TILE)]?.[Math.floor(x / TILE)] ?? true;
  /** Verilen karoya en yakın boş karo. */
  private free(x: number, y: number, any = false) {
    let best = { x: PLAZA.x, y: PLAZA.y }, d = Infinity;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (!this.blocked[j][i] && !isRamp(i, j) && !isBridge(i, j) && (any || this.reach[j][i])) { const q = (i - x) ** 2 + (j - y) ** 2 + Math.random() * 0.5; if (q < d) { d = q; best = { x: i, y: j }; } }
    return best;
  }
  private route(w: Walker, to: { x: number; y: number }) {
    const sx = Math.floor(w.sprite.x / TILE), sy = Math.floor(w.sprite.y / TILE), prev = new Map<number, number>(), key = (x: number, y: number) => y * W + x, q = [[sx, sy]];
    prev.set(key(sx, sy), -1);
    while (q.length) {
      const [x, y] = q.shift()!;
      if (x === to.x && y === to.y) break;
      for (const [dx, dy] of DIRS) { const nx = x + dx, ny = y + dy; if (this.blocked[ny]?.[nx] === false && !prev.has(key(nx, ny)) && canStep(x, y, nx, ny)) { prev.set(key(nx, ny), key(x, y)); q.push([nx, ny]); } }
    }
    let k = key(to.x, to.y);
    if (!prev.has(k)) return;
    const path = [];
    while (k !== key(sx, sy) && k >= 0) { path.unshift(this.step(k % W, Math.floor(k / W))); k = prev.get(k)!; }
    w.path = path;
  }
  /** Karodaki yürüme noktası; rampada yokuşun çizgisini, köprüde ortayı izler. */
  private step(x: number, y: number) {
    const r = RAMPS.find((q) => q.x === x && (q.y === y || q.y - 1 === y));
    if (r) return y === r.y ? { x: x * TILE + 32 - r.up * 12, y: y * TILE + 34 } : { x: x * TILE + 32 + r.up * 18, y: y * TILE + 50 };
    const j = isBridge(x, y) ? 0 : 1;
    return { x: x * TILE + 32 + (Math.random() - 0.5) * 18 * j, y: y * TILE + 40 + (Math.random() - 0.5) * 14 * j };
  }
  private frontOf(type: string, off = 0) {
    const b = this.hooks.state().buildings.find((q) => q.type === type);
    if (!b) return null;
    const d = BUILDINGS[b.type]; return this.free(b.x + Math.floor(d.w / 2) + off, b.y + d.h);
  }
  /** Gezinti çoğunlukla meydanda, arada karargahın önünde. */
  private home() { const b = this.hooks.state().buildings.find((q) => q.type === 'karargah')!; return Math.random() < 0.3 ? { x: b.x + 2, y: b.y + 1 } : PLAZA; }
  private decide(w: Walker) {
    const s = this.hooks.state(), b = s.brothers.find((q) => q.id === w.id);
    if (!b || w.run !== undefined) { w.wait = 1e9; return; }
    const here = { x: Math.floor(w.sprite.x / TILE), y: Math.floor(w.sprite.y / TILE) };
    const go = (t: { x: number; y: number } | null) => { if (t && (t.x !== here.x || t.y !== here.y)) { this.route(w, t); return w.path.length > 0; } return false; };
    if (w.goal === 'train' || w.goal === 'post' || w.goal === 'rest') {
      const spot = w.goal === 'train' ? b.training?.building ?? 'kisla' : w.goal === 'post' ? 'taverna' : s.buildings.some((q) => q.type === 'manastir') ? 'manastir' : 'karargah';
      const t = this.frontOf(spot, w.goal === 'rest' ? (b.id % 3) - 1 : 0);
      // Zaten bina önündeyse (en yakın boş karo değişse de) yerinde kal.
      if (t && Math.abs(t.x - here.x) + Math.abs(t.y - here.y) > 1 && go(t)) return;
      if (w.goal === 'train') { w.acting = true; w.sprite.play(this.anim(w).act).once('animationcomplete', () => { w.acting = false; w.sprite.play(this.anim(w).idle); }); }
      w.wait = 1400 + Math.random() * 1600; return;
    }
    const r = Math.random();
    if (s.graves[0] && this.hooks.now() - s.graves[0].at < 864e5 && r < 0.25 && go(this.frontOf('mezarlik', (b.id % 3) - 1))) { w.goal = 'mourn'; return; }
    w.goal = 'wander';
    if (r < 0.5) { const o = [...this.walkers.values()].filter((q) => q !== w && q.goal === 'wander' && q.run === undefined && !q.path.length); if (o.length) { const p = o[Math.floor(Math.random() * o.length)]; w.goal = 'chat'; w.face = p.id; p.wait = Math.max(p.wait, 6000); if (go(this.free(Math.floor(p.sprite.x / TILE) + (Math.random() < 0.5 ? 1 : -1), Math.floor(p.sprite.y / TILE)))) return; } }
    const h = this.home();
    if (r < 0.75 && go(this.free(h.x + Math.floor(Math.random() * 9) - 4, h.y + 1 + Math.floor(Math.random() * 6)))) return;
    if (go(this.free(here.x + Math.floor(Math.random() * 11) - 5, here.y + Math.floor(Math.random() * 9) - 4))) return;
    w.wait = 1500 + Math.random() * 2500;
  }
  private say(w: { sprite: Phaser.GameObjects.Sprite }, text: string) {
    if (this.bubbles.some((b) => b.w === w)) return;
    const t = this.add.text(w.sprite.x, w.sprite.y - 78, text, { fontFamily: '"Alegreya Sans", sans-serif', fontStyle: '500', fontSize: '22px', color: '#23263a', backgroundColor: '#f6ead0', padding: { x: 9, y: 4 }, wordWrap: { width: 230 }, align: 'center' }).setOrigin(0.5, 1).setDepth(4200).setResolution(2);
    this.bubbles.push({ t, w, end: this.time.now + 3200 });
  }

  update(time: number, dt: number) {
    for (const c of this.clouds) { c.x += dt * 0.012; if (c.x > (W + 8) * TILE) c.x = -8 * TILE; }
    for (const w of this.walkers.values()) {
      const sp = w.sprite; sp.setDepth(sp.y);
      if (w.bang) w.bang.y = sp.y - 84 + Math.sin(time / 180) * 5;
      if (w.path.length) {
        const t = w.path[0], dx = t.x - sp.x, dy = t.y - sp.y, d = Math.hypot(dx, dy), step = dt * 0.085;
        if (Math.abs(dx) > 2) sp.setFlipX(dx < 0);
        if (sp.anims.currentAnim?.key !== this.anim(w).run) sp.play(this.anim(w).run);
        if (d <= step) { sp.setPosition(t.x, t.y); w.path.shift(); if (!w.path.length) { sp.play(this.anim(w).idle); this.arrive(w); } } else { sp.x += dx / d * step; sp.y += dy / d * step; }
      } else if (!w.acting && (w.wait -= dt) <= 0) this.decide(w);
    }
    for (const b of [...this.bubbles]) { b.t.setPosition(b.w.sprite.x, b.w.sprite.y - 78); if (time > b.end) { b.t.destroy(); this.bubbles.splice(this.bubbles.indexOf(b), 1); } }
    if (time > this.nextTalk && !this.placing) {
      this.nextTalk = time + 5000 + Math.random() * 6000;
      const back = [...this.walkers.values()].filter((w) => w.run !== undefined), pool = back.length ? back : [...this.walkers.values()];
      const guest = this.visitors.length && Math.random() < 0.35 ? pickOne(this.visitors) : null;
      if (guest) this.say(guest, pickOne(guest.kind === 'raid' ? T.raider : T.merchant));
      else if (pool.length) { const w = pool[Math.floor(Math.random() * pool.length)]; this.say(w, pickOne(back.length ? T.greet : w.goal === 'mourn' ? T.mourn : this.hooks.state().brothers.find((b) => b.id === w.id)?.retired && Math.random() < 0.7 ? T.elder : T.chatter)); }
    }
  }
  private arrive(w: Walker) {
    w.wait = 1800 + Math.random() * 3500;
    if (w.goal === 'mourn') { w.wait = 6000; this.say(w, pickOne(T.mourn)); }
    if (w.goal === 'chat') {
      const o = [...this.walkers.values()].find((q) => q.id === w.face && q.run === undefined);
      if (o && Math.hypot(o.sprite.x - w.sprite.x, o.sprite.y - w.sprite.y) < 130) { w.sprite.setFlipX(o.sprite.x < w.sprite.x); o.sprite.setFlipX(w.sprite.x < o.sprite.x); w.wait = 5000; this.say(w, pickOne(T.chatter)); }
      w.goal = 'wander';
    }
    if (w.goal === 'train' || w.goal === 'post' || w.goal === 'rest') w.wait = 300;
  }
}
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const pickOne = <X,>(a: readonly X[]) => a[Math.floor(Math.random() * a.length)];
