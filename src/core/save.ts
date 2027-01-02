import { V1_OFFSET } from './map';
import type { Offer, State } from './types';
export const KEY = 'brotherhood.save';

export function parseSave(text: string): State | null {
  try {
    const s = JSON.parse(text) as Omit<State, 'v'> & { v: number };
    if (![1, 2, 3, 4].includes(s?.v) || !Array.isArray(s.brothers) || !Array.isArray(s.buildings) || !Array.isArray(s.runs) || typeof s.gold !== 'number' || typeof s.last !== 'number') return null;
    // 1 -> 2: harita büyüdü, eski ada içinde kaydı.
    if (s.v === 1) for (const o of [...s.buildings, ...s.decos]) { o.x += V1_OFFSET.x; o.y += V1_OFFSET.y; }
    if (s.v === 4) return { ...s, v: 4 };
    // 3 -> 4: nesiller. İlk çağ oyunun başladığı gün başlamış sayılır.
    const era = { era: { n: 1, start: s.created ?? s.last, step: 0, retry: 0 }, legacy: { points: 0, perks: {} }, eras: [] };
    if (s.v === 3) return { ...s, ...era, v: 4 };
    // 2 -> 3: tek krallık dörde çıktı; Halvard işareti "işi veren" alanına, itibar sayısı krallık tablosuna döndü.
    const offer = (o: Offer & { halvard?: boolean }): Offer => { const { halvard, ...r } = o; return halvard ? { ...r, giver: 'halvard' } : r; };
    return {
      ...s, ...era, v: 4, rep: { ...{ halvard: 0, karmen: 0, solmira: 0, morvane: 0 }, ...s.rep }, met: { halvard: true }, royalAt: {}, giftAt: {}, caravan: null, nextCaravan: s.last, raidAt: 0,
      offers: s.offers.map(offer), runs: s.runs.map((r) => ({ ...r, offer: offer(r.offer), loot: { ...r.loot, rep: typeof r.loot.rep === 'number' ? { halvard: r.loot.rep } : r.loot.rep } })),
    };
  } catch { return null; }
}
export function load(): State | null {
  try { const t = localStorage.getItem(KEY); return t ? parseSave(t) : null; } catch { return null; }
}
/** Depolama kapalıysa false; oyun yine de çalışır. */
export function save(s: State): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; }
}
export function wipe() { try { localStorage.removeItem(KEY); } catch { /* depolama yok */ } }
