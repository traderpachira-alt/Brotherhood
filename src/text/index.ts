import { tr } from './tr';
import { REP } from '../core/data';
import { chapterOf } from '../core/missions';
import type { Item, Mod, News, Offer } from '../core/types';
/** Yeni dil eklemek için aynı biçimde bir dosya yazıp burada seçmek yeterli. */
export const T = tr;
export const fill = (t: string, name: string) => t.replaceAll('{ad}', name);
/** Görevin [başlığı, açıklaması]. */
export const missionText = (o: Offer, era = 1) => (o.story !== undefined ? T.chapters[chapterOf(era)].steps : o.royal && o.giver ? T.royal[o.giver] : T.missions[o.type])[o.text] as [string, string];
export const newsText = (n: News, esc = (s: string) => s) => fill(T.news[n.key], n.k ? T.kingdoms[n.k].name : esc(n.name ?? '')).replace('{n}', String(n.n ?? 0));
export const repLevel = (r: number) => (r <= REP.hostile ? 0 : r < 0 && r <= -REP.known ? 1 : r < REP.known ? 2 : r < REP.friend ? 3 : r < REP.ally ? 4 : 5);
export const sign = (n: number) => (n >= 0 ? `+${n}` : `−${-n}`);
export const itemName = (i: Item) => T.items[i.slot === 'weapon' ? i.path! : i.slot][i.look] + (i.up ? ' +1' : '') + (i.from ? ` (${T.kingdoms[i.from].name})` : '') + (i.relic ? ` (${fill(T.ui.relicOf, i.relic.who)})` : '');
export const num = (t: string, n: number) => t.replace('{n}', String(n));
export function modText(m: Mod): string {
  const pct = (n: number) => `%${Math.round(n * 100)}`.replace('%-', '−%');
  const what = m.type ? T.types[m.type] : m.tag ? T.tags[m.tag] : m.stat ? T.stats[m.stat] : '';
  if (m.adv) return `${what}: ${m.adv > 0 ? T.mod.adv : T.mod.dis}`;
  if (m.reroll) return T.mod.reroll;
  if (m.save) return `${T.mod.save} ${sign(m.save)}`;
  if (m.gold) return `${T.mod.gold} +${pct(m.gold)}`;
  if (m.tavern) return `${T.mod.tavern} ${m.tavern > 0 ? '+' : ''}${pct(m.tavern)}`;
  return `${what || T.mod.all} ${sign(m.n ?? 0)}`;
}
export function duration(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  if (h >= 48) return `${Math.floor(h / 24)} ${T.time.d} ${h % 24} ${T.time.h}`;
  if (h) return m ? `${h} ${T.time.h} ${m} ${T.time.m}` : `${h} ${T.time.h}`;
  if (m) return m < 10 && s % 60 ? `${m} ${T.time.m} ${s % 60} ${T.time.s}` : `${m} ${T.time.m}`;
  return `${s} ${T.time.s}`;
}
