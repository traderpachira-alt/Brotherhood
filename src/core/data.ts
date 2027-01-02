import type { BuildingType, Kingdom, Mat, Mats, MissionType, Mod, Path, Perk, Stat, Tag } from './types';

export const MIN = 60_000;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;

// ---- Kardeşler
export const RANK_XP = [0, 40, 180, 600, 1800];
export const RANK_BONUS = [0, 1, 1, 2, 2];
export const STAT_MAX = 5;
/** Bir statı şu değere çıkarmanın süresi (dakika) ve altını; anahtar hedef değerdir. */
export const TRAIN: Record<number, { min: number; gold: number }> = {
  [-1]: { min: 3, gold: 10 }, 0: { min: 5, gold: 15 }, 1: { min: 10, gold: 25 }, 2: { min: 30, gold: 60 },
  3: { min: 120, gold: 160 }, 4: { min: 300, gold: 420 }, 5: { min: 600, gold: 1000 },
};

export const TRAITS: Record<string, { mods: Mod[]; good: boolean; bans?: string[] }> = {
  cesur: { good: true, mods: [{ tag: 'dovus', adv: 1 }, { type: 'kusatma', n: 1 }, { save: -1 }], bans: ['korkak'] },
  sansli: { good: true, mods: [{ reroll: true }] },
  sadik: { good: true, mods: [{ type: 'koruma', n: 1 }, { type: 'kurtarma', adv: 1 }, { type: 'savunma', n: 1 }] },
  iz_surucu: { good: true, mods: [{ tag: 'doga', adv: 1 }, { type: 'av', n: 1 }] },
  golge: { good: true, mods: [{ tag: 'gizli', adv: 1 }, { type: 'kesif', n: 1 }, { type: 'casusluk', n: 1 }], bans: ['gurultulu'] },
  tatli_dilli: { good: true, mods: [{ tag: 'halk', adv: 1 }, { type: 'elci', n: 1 }, { tavern: 0.15 }], bans: ['somurtkan'] },
  dayanikli: { good: true, mods: [{ save: 2 }], bans: ['ciliz'] },
  kitap_kurdu: { good: true, mods: [{ tag: 'buyu', adv: 1 }, { type: 'harabe', n: 1 }], bans: ['batil'] },
  usta_eller: { good: true, mods: [{ tag: 'tuzak', adv: 1 }] },
  acgozlu: { good: true, mods: [{ gold: 0.2 }, { type: 'elci', n: -1 }, { tavern: 0.25 }] },
  sogukkanli: { good: true, mods: [{ type: 'suikast', n: 2 }, { save: 1 }], bans: ['vicdanli'] },
  korkak: { good: false, mods: [{ tag: 'dovus', adv: -1 }, { save: 2 }], bans: ['cesur'] },
  gurultulu: { good: false, mods: [{ tag: 'gizli', adv: -1 }, { type: 'av', n: 1 }], bans: ['golge'] },
  somurtkan: { good: false, mods: [{ tag: 'halk', adv: -1 }, { tavern: -0.2 }], bans: ['tatli_dilli'] },
  batil: { good: false, mods: [{ tag: 'buyu', adv: -1 }, { type: 'harabe', n: -1 }], bans: ['kitap_kurdu'] },
  vicdanli: { good: false, mods: [{ type: 'suikast', adv: -1 }, { type: 'suikast', n: -1 }, { type: 'koruma', n: 1 }], bans: ['sogukkanli'] },
  sakar: { good: false, mods: [{ tag: 'tuzak', adv: -1 }], bans: ['usta_eller'] },
  ciliz: { good: false, mods: [{ save: -2 }], bans: ['dayanikli'] },
  sehirli: { good: false, mods: [{ tag: 'doga', adv: -1 }, { type: 'elci', n: 1 }], bans: ['iz_surucu'] },
};

/** Rütbe atlayınca, taşıdığı silahın yolundan ve genel listeden seçilir. */
export const TALENTS: Record<string, { path?: Path; mods: Mod[] }> = {
  kalkan_duvari: { path: 'kilic', mods: [{ type: 'koruma', n: 1 }, { type: 'savunma', n: 1 }, { save: 1 }] },
  one_atil: { path: 'kilic', mods: [{ tag: 'dovus', n: 2 }] },
  demir_irade: { path: 'kilic', mods: [{ save: 2 }] },
  dev_avcisi: { path: 'mizrak', mods: [{ type: 'av', n: 1 }, { tag: 'dovus', n: 1 }] },
  uzun_menzil: { path: 'mizrak', mods: [{ tag: 'dovus', adv: 1 }] },
  saf_tut: { path: 'mizrak', mods: [{ save: 1 }, { type: 'kurtarma', n: 1 }, { type: 'kusatma', n: 1 }] },
  sahin_goz: { path: 'yay', mods: [{ type: 'kesif', n: 1 }, { tag: 'doga', n: 1 }] },
  orman_yolu: { path: 'yay', mods: [{ tag: 'doga', adv: 1 }] },
  tuzak_bozan: { path: 'yay', mods: [{ tag: 'tuzak', n: 2 }] },
  sifaci: { path: 'asa', mods: [{ save: 2 }, { type: 'kurtarma', n: 1 }] },
  run_okuyan: { path: 'asa', mods: [{ type: 'harabe', n: 1 }, { tag: 'buyu', n: 1 }] },
  kutsama: { path: 'asa', mods: [{ reroll: true }] },
  sessiz_adim: { path: 'hancer', mods: [{ tag: 'gizli', adv: 1 }, { type: 'suikast', n: 1 }] },
  ince_dil: { path: 'hancer', mods: [{ type: 'elci', n: 1 }, { type: 'casusluk', n: 1 }, { tag: 'halk', n: 1 }] },
  parmak_ucu: { path: 'hancer', mods: [{ gold: 0.2 }, { tag: 'tuzak', n: 1 }] },
  kidem: { mods: [{ n: 1 }] },
  hayatta_kalan: { mods: [{ save: 2 }] },
  hazine_burnu: { mods: [{ gold: 0.15 }] },
};

export const PATH_STATS: Record<Path, Stat[]> = {
  kilic: ['guc', 'day'], mizrak: ['guc', 'cev'], yay: ['cev', 'aki'], asa: ['aki', 'kar'], hancer: ['cev', 'kar'],
};

// ---- Görevler
export const MISSION: Record<MissionType, { main: Stat; second: Stat; events: string[]; weight: number }> = {
  av: { main: 'guc', second: 'cev', events: ['pusu', 'iz', 'firtina', 'yavru', 'koylu', 'kopru', 'in'], weight: 5 },
  koruma: { main: 'day', second: 'guc', events: ['pusu', 'gece', 'koylu', 'kopru', 'haydut', 'firtina', 'vergi'], weight: 4 },
  kesif: { main: 'cev', second: 'aki', events: ['iz', 'devriye', 'firtina', 'ucurum', 'harita', 'tuzak', 'gece'], weight: 4 },
  harabe: { main: 'aki', second: 'cev', events: ['tuzak', 'run', 'hayalet', 'kapi', 'karanlik', 'in', 'fisilti'], weight: 4 },
  elci: { main: 'kar', second: 'aki', events: ['vergi', 'koylu', 'ziyafet', 'casus', 'haydut', 'soylu', 'fisilti'], weight: 3 },
  casusluk: { main: 'kar', second: 'cev', events: ['kilik', 'muhafiz', 'belge', 'casus', 'ziyafet', 'soylu', 'devriye'], weight: 0 },
  suikast: { main: 'cev', second: 'aki', events: ['kilik', 'muhafiz', 'zehir', 'cati', 'gece', 'devriye', 'vicdan'], weight: 0 },
  kusatma: { main: 'guc', second: 'day', events: ['sur', 'mancinik', 'hendek', 'pusu', 'gece', 'kapi', 'firtina'], weight: 0 },
  savunma: { main: 'day', second: 'guc', events: ['sur', 'mancinik', 'hendek', 'pusu', 'gece', 'koylu', 'haydut'], weight: 0 },
  kurtarma: { main: 'guc', second: 'cev', events: ['devriye', 'kapi', 'pusu', 'gece', 'tuzak', 'casus'], weight: 0 },
};
/** Olayda kullanılabilecek statlar; ekipten en uygun kişi atar. */
export const EVENTS: Record<string, { stats: Stat[]; tag: Tag }> = {
  pusu: { stats: ['guc', 'cev'], tag: 'dovus' }, iz: { stats: ['cev', 'aki'], tag: 'doga' },
  firtina: { stats: ['day'], tag: 'doga' }, yavru: { stats: ['cev', 'kar'], tag: 'doga' },
  koylu: { stats: ['kar'], tag: 'halk' }, kopru: { stats: ['guc', 'day'], tag: 'doga' },
  in: { stats: ['guc'], tag: 'dovus' }, gece: { stats: ['day', 'aki'], tag: 'gizli' },
  haydut: { stats: ['guc', 'kar'], tag: 'dovus' }, vergi: { stats: ['kar', 'aki'], tag: 'halk' },
  devriye: { stats: ['cev'], tag: 'gizli' }, ucurum: { stats: ['cev', 'guc'], tag: 'doga' },
  harita: { stats: ['aki'], tag: 'buyu' }, tuzak: { stats: ['cev', 'aki'], tag: 'tuzak' },
  run: { stats: ['aki'], tag: 'buyu' }, hayalet: { stats: ['aki', 'kar'], tag: 'buyu' },
  kapi: { stats: ['guc', 'cev'], tag: 'tuzak' }, karanlik: { stats: ['day'], tag: 'gizli' },
  fisilti: { stats: ['aki', 'day'], tag: 'buyu' }, ziyafet: { stats: ['day', 'kar'], tag: 'halk' },
  kilik: { stats: ['kar', 'cev'], tag: 'gizli' }, muhafiz: { stats: ['cev', 'kar'], tag: 'gizli' },
  belge: { stats: ['aki', 'cev'], tag: 'tuzak' }, zehir: { stats: ['aki', 'cev'], tag: 'tuzak' },
  cati: { stats: ['cev', 'guc'], tag: 'gizli' }, vicdan: { stats: ['aki', 'day'], tag: 'halk' },
  sur: { stats: ['guc', 'day'], tag: 'dovus' }, mancinik: { stats: ['aki', 'guc'], tag: 'tuzak' },
  hendek: { stats: ['day', 'guc'], tag: 'dovus' }, avci: { stats: ['guc', 'cev'], tag: 'dovus' },
  casus: { stats: ['aki', 'cev'], tag: 'gizli' }, soylu: { stats: ['kar'], tag: 'halk' },
};

export interface TierDef {
  dc: number; risk: number; min: [number, number, number]; events: [number, number, number];
  gold: number; xp: number; mats: number; item: number; heal: number; size: number;
}
/** Kademe 1-5. Diziler derinlik 1-3 içindir. */
export const TIERS: TierDef[] = [
  { dc: 11, risk: 7, min: [2, 5, 8], events: [1, 1, 2], gold: 24, xp: 10, mats: 1, item: 0.18, heal: 8, size: 2 },
  { dc: 15, risk: 9, min: [20, 35, 50], events: [2, 2, 3], gold: 75, xp: 26, mats: 2, item: 0.3, heal: 30, size: 3 },
  { dc: 17, risk: 11, min: [80, 120, 180], events: [2, 3, 4], gold: 210, xp: 65, mats: 4, item: 0.45, heal: 90, size: 3 },
  { dc: 20, risk: 13, min: [240, 300, 390], events: [3, 4, 5], gold: 540, xp: 150, mats: 7, item: 0.65, heal: 240, size: 4 },
  { dc: 22, risk: 15, min: [480, 600, 720], events: [4, 5, 6], gold: 1300, xp: 330, mats: 12, item: 0.9, heal: 420, size: 4 },
];
/** Zorluğun kademe ortalamasından her puan sapması ödülü bu oranda değiştirir. */
export const DC_REWARD = 0.08;
export const DEPTH_REWARD = [1, 1.35, 1.8];
export const CAPTIVE_HOURS = 48;

// ---- Karargah
export interface BuildingDef { w: number; h: number; gold: number; mats: Partial<Mats>; max: number; train?: Stat[] }
export const BUILDINGS: Record<BuildingType, BuildingDef> = {
  karargah: { w: 5, h: 2, gold: 80, mats: { demir: 3, deri: 2 }, max: 6, train: ['kar'] },
  taverna: { w: 2, h: 2, gold: 70, mats: { deri: 2, parca: 2 }, max: 5 },
  kisla: { w: 3, h: 2, gold: 90, mats: { demir: 2 }, max: 5, train: ['guc', 'day'] },
  okcu: { w: 3, h: 2, gold: 90, mats: { deri: 2 }, max: 5, train: ['cev'] },
  manastir: { w: 3, h: 2, gold: 110, mats: { run: 2 }, max: 5, train: ['aki'] },
  demirci: { w: 2, h: 2, gold: 120, mats: { demir: 3 }, max: 5 },
  mezarlik: { w: 3, h: 2, gold: 50, mats: {}, max: 1 },
};
export const BUILD_ORDER: BuildingType[] = ['kisla', 'okcu', 'manastir', 'demirci', 'mezarlik'];
export const CAPACITY = [4, 6, 9, 12, 16, 20];
export const TAVERN_INCOME = [14, 26, 46, 78, 125];
export const WAGE = 1;

export const DECOS: Record<string, { w: number; h: number; gold: number; block: boolean }> = {
  cam1: { w: 1, h: 1, gold: 12, block: true }, cam2: { w: 1, h: 1, gold: 12, block: true },
  hus1: { w: 1, h: 1, gold: 16, block: true }, hus2: { w: 1, h: 1, gold: 16, block: true },
  cali1: { w: 1, h: 1, gold: 8, block: true }, cali2: { w: 1, h: 1, gold: 8, block: true },
  mantar: { w: 1, h: 1, gold: 5, block: false }, kabak: { w: 1, h: 1, gold: 10, block: true },
  kaya: { w: 1, h: 1, gold: 6, block: true }, tabela: { w: 1, h: 1, gold: 15, block: true },
  korkuluk: { w: 1, h: 1, gold: 20, block: true }, ates: { w: 1, h: 1, gold: 30, block: true },
  koyun: { w: 1, h: 1, gold: 35, block: false }, altin: { w: 1, h: 1, gold: 60, block: true },
  ordek: { w: 1, h: 1, gold: 99, block: false }, kule: { w: 2, h: 1, gold: 120, block: true },
};

export const MOD_POOL: Mod[] = [
  { type: 'av', n: 1 }, { type: 'koruma', n: 1 }, { type: 'kesif', n: 1 }, { type: 'harabe', n: 1 }, { type: 'elci', n: 1 },
  { type: 'casusluk', n: 1 }, { type: 'suikast', n: 1 }, { type: 'kusatma', n: 1 }, { type: 'kurtarma', n: 1 }, { tag: 'dovus', n: 1 }, { tag: 'gizli', n: 1 }, { tag: 'doga', n: 1 }, { tag: 'buyu', n: 1 },
  { tag: 'halk', n: 1 }, { tag: 'tuzak', n: 1 }, { save: 1 }, { gold: 0.1 },
];
export const STRONG_MODS: Mod[] = [
  { reroll: true }, { save: 3 }, { tag: 'dovus', adv: 1 }, { tag: 'gizli', adv: 1 }, { tag: 'doga', adv: 1 },
  { tag: 'buyu', adv: 1 }, { tag: 'halk', adv: 1 }, { tag: 'tuzak', adv: 1 }, { gold: 0.3 },
];
export const WEAPON_POWER = [1, 1, 2, 2, 3];
export const ARMOR_SAVE = [1, 2, 3, 4, 5];

// ---- Krallıklar
export interface KingdomDef {
  /** Kaçıncı taverna seviyesinde tanışılır. */
  unlock: number;
  rival: Kingdom;
  jobs: Partial<Record<MissionType, number>>;
  /** İşlerinin ek ödülü. */
  perk: { gold?: number; xp?: number; item?: number; mats?: number };
  /** Kervanının öne çıkan malları. */
  mats: Mat[]; gear: { slot: 'weapon' | 'armor' | 'charm'; paths?: Path[] };
  /** Mühürlü görev armağanının ilk özelliği. */
  gift: Mod;
}
export const KINGDOM: Record<Kingdom, KingdomDef> = {
  halvard: { unlock: 1, rival: 'karmen', jobs: { koruma: 4, av: 4, kesif: 2, casusluk: 1 }, perk: { xp: 0.2 }, mats: ['demir', 'deri'], gear: { slot: 'armor' }, gift: { save: 3 } },
  karmen: { unlock: 2, rival: 'halvard', jobs: { kusatma: 5, av: 2, koruma: 1, suikast: 2 }, perk: { item: 0.5 }, mats: ['demir', 'parca'], gear: { slot: 'weapon', paths: ['kilic', 'mizrak'] }, gift: { tag: 'dovus', adv: 1 } },
  solmira: { unlock: 2, rival: 'morvane', jobs: { elci: 3, koruma: 3, casusluk: 4 }, perk: { gold: 0.35 }, mats: ['deri', 'demir', 'run'], gear: { slot: 'weapon', paths: ['yay', 'hancer'] }, gift: { gold: 0.3 } },
  morvane: { unlock: 3, rival: 'solmira', jobs: { harabe: 4, suikast: 4, casusluk: 2 }, perk: { mats: 0.5 }, mats: ['run', 'parca'], gear: { slot: 'charm' }, gift: { reroll: true } },
};
/** grudge: açık işler rakibi bundan aşağı itmez; gerisi gizli iş ve kuşatmayla olur. */
export const REP = { grudge: -60, hostile: -30, known: 15, friend: 40, ally: 70 };
/** İşi veren krallıkta sonuca göre itibar. */
export const REP_GAIN = { parlak: 6, basari: 4, kismi: 1, basarisiz: -2, felaket: -4 };
/** Gizli işte hedefin itibarından düşen: [fark edilince, yakalanınca]. */
export const EXPOSED: Partial<Record<MissionType, [number, number]>> = { casusluk: [8, 16], suikast: [14, 28] };
export const JOB_GOLD: Partial<Record<MissionType, number>> = { casusluk: 1.3, suikast: 1.5, kusatma: 1.15 };
export const ROYAL = { dc: 2, gold: 1.7, xp: 1.3, every: 72 * HOUR, stay: 48 * HOUR };
/** Kırgın krallıkta hediyenin etkisi iki kat. */
export const GIFT = { rep: 4, every: 20 * HOUR };
export const RAID = { warn: 16 * HOUR, first: 4 * HOUR, every: 60 * HOUR, gold: 0.2, mats: 0.15, hunter: 0.35 };
export const CARAVAN = { stay: 10 * HOUR, gapMin: 4, gapMax: 9 };
export const ITEM_PRICE = [70, 190, 560, 1700, 5200];
export const ITEM_SELL = [8, 28, 85, 260, 850];

// ---- Nesiller
/** 1 gün = 1 yaş. wear: bedensel statların birer puan düştüğü yaşlar; Uzun ömür mirası hepsini öteler. */
export const AGE = { wear: [45, 49, 53], retire: 55, end: 66, spread: 13 };
/** Miras: seviye başına etki. L. seviye L puan tutar. */
export const PERK: Record<Perk, { per: number }> = {
  sohret: { per: 0.05 }, yemin: { per: 0.05 }, kese: { per: 0.04 }, merhem: { per: 0.06 }, talim: { per: 0.06 }, ocak: { per: 20 }, omur: { per: 1 },
};
export const PERK_MAX = 5;
/** Ana hikaye: bölüm başına üç görev. Dört çağ krallıkların bildiğini, beşincisi bizimkini açar; sonrası sonsuz. */
export const CHAPTERS: { by?: Kingdom; types: [MissionType, MissionType, MissionType] }[] = [
  { by: 'halvard', types: ['koruma', 'kesif', 'av'] }, { by: 'karmen', types: ['elci', 'koruma', 'kesif'] }, { by: 'solmira', types: ['elci', 'harabe', 'koruma'] },
  { by: 'morvane', types: ['harabe', 'kesif', 'harabe'] }, { types: ['harabe', 'koruma', 'elci'] }, { types: ['av', 'koruma', 'harabe'] },
];
/** Adımın açılma şartı: karargah seviyesi, bir kardeşin rütbesi ve çağın günü. Gün şartı, binaları hazır gelen kuşakların da 2-3 hafta yaşamasını sağlar. */
export const STORY_NEED = [{ hq: 2, rank: 1, day: 2 }, { hq: 4, rank: 2, day: 9 }, { hq: 5, rank: 3, day: 16 }];
export const STORY_TIER = { first: [2, 3, 4], later: [3, 4, 5] };
export const STORY = { gold: 1.5, xp: 1.3, retry: HOUR, ease: 2, easeMax: 10 };
/** Dünya her çağda biraz sertleşir; zorluk artışı ödülü de artırır. */
export const ERA_DC_MAX = 3;
export const ERA_GOLD = 200;
export const RELIC_MOD: Mod = { n: 1 };
export const ENDING = { acik: { rep: -15, morale: 8, income: 0 }, sir: { rep: 15, morale: 0, income: 0.1 } };
