/**
 * Ada haritası. Kurallar (nereye inşa edilir, nereden yürünür) ve çizim aynı veriyi kullanır.
 * '.' su. Küçük harf düz zemin, büyük harf yükselti:
 * a ana ada, b zeytin adacık, c turkuaz adacık, A kuzey platosu, C platonun üstündeki tepe, B doğu platosu, R denizdeki kaya (ulaşılmaz).
 */
export const TERRAIN = [
  '................................',
  '......aaAAAAAAAAACCCCCAaa.......',
  '......aaAAAAAAAAACCCCCAaa.......',
  '......aaAAAAAAAAAAAAAAAaa.......',
  '.....aaaAAAAAAAAAAAAAAAaaaa.RR..',
  '.....aaaAAAAAAAAAAAAAAAaaaa.....',
  '.....aaaaaaaaaaaaaaaaaaaaaa.....',
  '.....aaaaaaaaaaaaaaaaaaaaaa.....',
  '.....aaaaaaaaaaaaaaaaaaaaaaaaaa.',
  '.....aaaaaaaaaaaaaaaaaaaaBBBBBa.',
  '....aaaaaaaaaaaaaaaaaaaaaBBBBBa.',
  '....aaaaaaaaaaaaaaaaaaaaaBBBBBa.',
  '....aaaaaaaaaaaaaaaaaaaaaBBBBBa.',
  '.RR.aaaaaaaaaaaaaaaaaaaaaBBBBBa.',
  '.RR.aaaaaaaaaaaaaaaaaaaaaBBBBBa.',
  '....aaaaaaaaaaaaaaaaaaaaaBBBBBa.',
  '....aaaaaaaaaaaaaaaaaaaaaaaaaaa.',
  '....aaaaaaaaaaaaaaaaaaaaaaaaaaa.',
  '....aaaaaaaaaaaaaaaaaaaaaaaaaaa.',
  '....aaaaaaaaaaaaaaaaaaaaaaaaaaa.',
  '.....aaaaaaaaaaaaaaaaaaaaaaaaaa.',
  '.....aaaaaaaaaaaaaaaaaaaaaaa....',
  '.......aaaaaaaaaaaaaaaaaa.......',
  '..bbbbb.aaaaaaaaaaaaaaa.........',
  '.bbbbbb.aaaaaaaaaaaaa.....ccc...',
  '.bbbbbb....aaaaaaaa.....ccccc...',
  '.bbbbbb.................cccccc..',
  '..bbbb..................cccccc..',
  '..bbb....................ccccc..',
  '..........................ccc...',
  '................................',
];
export const MAP_W = TERRAIN[0].length, MAP_H = TERRAIN.length;

/** Her katın çimen rengi (Tilemap_color1-5); dizi uzunluğu eksi bir, yüksekliktir. */
export const LAYERS: Record<string, number[]> = { a: [1], b: [4], c: [5], A: [1, 2], C: [1, 2, 3], B: [1, 3], R: [3, 3] };
export const layers = (x: number, y: number): number[] => LAYERS[TERRAIN[y]?.[x]] ?? [];
/** Suda -1. */
export const height = (x: number, y: number) => layers(x, y).length - 1;

/** Rampanın alt karosu; üst karosu bir yukarısı. up: platonun hangi yanda olduğu. */
export const RAMPS: { x: number; y: number; up: 1 | -1; color: number }[] = [
  { x: 7, y: 6, up: 1, color: 2 }, { x: 23, y: 6, up: -1, color: 2 }, { x: 16, y: 3, up: 1, color: 3 }, { x: 24, y: 16, up: 1, color: 3 },
];
/** Uçları karaya oturan köprüler. */
export const BRIDGES = [{ x: 6, y: 24, len: 3, vertical: false }, { x: 27, y: 20, len: 5, vertical: true }];
/** Kum meydan ve yollar. */
export const SAND: [number, number, number, number][] = [[13, 9, 4, 3], [7, 7, 2, 3], [9, 9, 4, 1], [17, 9, 5, 1], [22, 7, 2, 3], [14, 12, 2, 12], [22, 16, 2, 2], [16, 17, 10, 1], [9, 24, 7, 1], [26, 17, 2, 3]];

export interface Scenery { type: string; x: number; y: number; w: number; h: number }
/** Yerinden oynamayan manzara; yalnızca ilk sürümün adası dışında durur. */
export const SCENERY: Scenery[] = [
  ...([['cam1', 9, 1], ['cam2', 11, 1], ['cam1', 20, 5], ['cam2', 14, 1], ['hus1', 5, 4], ['cam1', 25, 5], ['hus2', 26, 7], ['cam2', 24, 7], ['hus1', 5, 9], ['hus2', 4, 13], ['cam1', 4, 17], ['hus1', 5, 20],
    ['cam1', 25, 9], ['cam2', 26, 9], ['cam1', 29, 9], ['cam2', 29, 10], ['cam1', 29, 11], ['cam2', 28, 14], ['cam1', 29, 14], ['cam2', 30, 16], ['hus1', 30, 18], ['hus2', 24, 21],
    ['cam2', 2, 13], ['cam1', 29, 4], ['hus2', 5, 27], ['hus1', 2, 24], ['cam1', 25, 26], ['cam1', 29, 26]] as [string, number, number][]).map(([type, x, y]) => ({ type, x, y, w: 1, h: 1 })),
  { type: 'maden', x: 26, y: 11, w: 3, h: 2 }, { type: 'kulube', x: 3, y: 25, w: 2, h: 1 }, { type: 'magara', x: 26, y: 26, w: 3, h: 1 },
  { type: 'isaret', x: 6, y: 23, w: 1, h: 1 }, { type: 'gozcu', x: 19, y: 1, w: 2, h: 1 },
];

const key = (x: number, y: number) => y * MAP_W + x;
const ramps = new Map<number, { r: (typeof RAMPS)[number]; top: boolean }>(RAMPS.flatMap((r) => [[key(r.x, r.y), { r, top: false }], [key(r.x, r.y - 1), { r, top: true }]]));
const bridges = new Set(BRIDGES.flatMap((b) => Array.from({ length: b.len }, (_, i) => key(b.x + (b.vertical ? 0 : i), b.y + (b.vertical ? i : 0)))));
const scenic = new Set(SCENERY.flatMap((s) => Array.from({ length: s.w * s.h }, (_, i) => key(s.x + (i % s.w), s.y + Math.floor(i / s.w)))));

export const isRamp = (x: number, y: number) => ramps.has(key(x, y));
export const isBridge = (x: number, y: number) => bridges.has(key(x, y));
/** Üstteki yükseltinin taş yüzü bu karoya iner. */
export const isCliff = (x: number, y: number) => height(x, y - 1) > Math.max(0, height(x, y)) && !isRamp(x, y);
/** İnşaata ve durmaya uygun zemin. */
export const isLand = (x: number, y: number) => height(x, y) >= 0 && TERRAIN[y][x] !== 'R' && !isCliff(x, y) && !isRamp(x, y) && !isBridge(x, y) && !scenic.has(key(x, y));
export const isWalkable = (x: number, y: number) => isLand(x, y) || isRamp(x, y) || isBridge(x, y);

/** Komşu iki karo arasında yürünebilir mi? Katlar arası geçiş yalnızca rampadan. */
export function canStep(x: number, y: number, nx: number, ny: number): boolean {
  if (!isWalkable(x, y) || !isWalkable(nx, ny)) return false;
  const a = ramps.get(key(x, y)), b = ramps.get(key(nx, ny));
  if (a && b) return a.r === b.r;
  if (!a && b) return canStep(nx, ny, x, y);
  if (a) return a.top ? ny === y && nx === x + a.r.up : (ny === y && nx === x - a.r.up) || (ny === y + 1 && height(nx, ny) === height(x, y));
  if (isBridge(x, y) || isBridge(nx, ny)) {
    const br = BRIDGES.find((q) => { const i = isBridge(x, y) ? [x, y] : [nx, ny]; return q.vertical ? i[0] === q.x && i[1] >= q.y && i[1] < q.y + q.len : i[1] === q.y && i[0] >= q.x && i[0] < q.x + q.len; })!;
    return br.vertical ? nx === x : ny === y;
  }
  return height(x, y) === height(nx, ny);
}
/** İlk sürümdeki adanın yeni haritadaki yeri; eski kayıtlar bu kadar kaydırılır. */
export const V1_OFFSET = { x: 6, y: 7 };
export const PLAZA = { x: 14, y: 11 };
