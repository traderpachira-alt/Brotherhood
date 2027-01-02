import { describe, expect, it } from 'vitest';
import { DAY, HOUR } from '../src/core/data';
import * as G from '../src/core/game';
import { PERKS } from '../src/core/types';
import { T0, game, visit } from './helpers';

describe('otomatik oyuncu: çağlar', () => {
  for (const seed of [1, 2, 3]) it(`tohum ${seed}`, () => {
    const s = game(seed); let now = T0; const log: string[] = [], stories: string[] = []; let was = 0;
    for (let step = 0; step < 130 * 6 && s.era.n < 7; step++) {
      for (let k = 0; k < 5; k++) { G.tick(s, now); visit(s, now, s.era.step >= 3); now += 5 * 60_000; }
      if (s.era.step !== was) { was = s.era.step; stories.push(((now - s.era.start) / DAY).toFixed(0)); }
      if (G.needsEnding(s)) G.chooseEnding(s, 'acik');
      if (!G.eraBlock(s)) {
        const top = [...s.brothers].sort((a, b) => b.rank - a.rank)[0], dead = s.graves.filter((g) => g.era === s.era.n && g.cause !== 'ecel').length;
        log.push(`${s.era.n}: gün ${stories.join('/')} ölen ${dead} emekli ${s.brothers.filter((b) => b.retired).length} +${G.legacyGain(s, now).total}`);
        expect(G.closeEra(s, top?.id ?? null, G.relicChoices(s).sort((a, b) => b.i.rarity - a.i.rarity)[0]?.i.id ?? null, now)).toBeNull(); stories.length = 0; was = 0;
        for (let i = 0; i < 30; i++) G.buyPerk(s, PERKS[i % PERKS.length]);
      }
      now += 4 * HOUR - 25 * 60_000;
    }
    console.log(`çağ tohum ${seed}: ${log.join(' | ')} | son ${s.era.n} gün ${((now - T0) / DAY).toFixed(0)}`);
    expect(s.era.n).toBeGreaterThanOrEqual(6);
    for (const e of s.eras) { const d = (e.end - e.start) / DAY; expect(d).toBeGreaterThan(14); expect(d).toBeLessThan(24); }
  }, 60000);
});
