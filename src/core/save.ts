import type { State } from './types';
export const KEY = 'brotherhood.save';

export function parseSave(text: string): State | null {
  try {
    const s = JSON.parse(text) as State;
    if (s?.v !== 1 || !Array.isArray(s.brothers) || !Array.isArray(s.buildings) || !Array.isArray(s.runs) || typeof s.gold !== 'number' || typeof s.last !== 'number') return null;
    return s;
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
