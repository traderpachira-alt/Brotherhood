import type { Roll } from './types';

/** Durumu dışarıda tutulan mulberry32; böylece kayıttan aynı zarlar gelir. */
export class Rng {
  constructor(private box: { rng: number }) {}
  next(): number {
    this.box.rng = (this.box.rng + 0x6d2b79f5) >>> 0;
    let t = this.box.rng;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  /** a..b, iki uç dahil. */
  int(a: number, b: number): number { return a + Math.floor(this.next() * (b - a + 1)); }
  chance(p: number): boolean { return this.next() < p; }
  pick<T>(xs: readonly T[]): T { return xs[Math.floor(this.next() * xs.length)]; }
  shuffle<T>(xs: readonly T[]): T[] {
    const a = [...xs];
    for (let i = a.length - 1; i > 0; i--) { const j = this.int(0, i); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  d20(mode: number = 0, reroll = false): Roll {
    const m = Math.sign(mode) as -1 | 0 | 1;
    let dice = m === 0 ? [this.int(1, 20)] : [this.int(1, 20), this.int(1, 20)];
    const pick = () => (m < 0 ? Math.min(...dice) : Math.max(...dice));
    let used = pick();
    let rerolled = false;
    if (used === 1 && reroll) {
      rerolled = true;
      dice = m === 0 ? [this.int(1, 20)] : [this.int(1, 20), this.int(1, 20)];
      used = pick();
    }
    return { dice, used, mode: m, ...(rerolled ? { rerolled } : {}) };
  }
}
