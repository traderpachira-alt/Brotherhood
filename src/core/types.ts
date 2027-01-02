export const STATS = ['guc', 'cev', 'day', 'aki', 'kar'] as const;
export type Stat = (typeof STATS)[number];
export type Stats = Record<Stat, number>;

export const PATHS = ['kilic', 'mizrak', 'yay', 'asa', 'hancer'] as const;
export type Path = (typeof PATHS)[number];

export const MISSION_TYPES = ['av', 'koruma', 'kesif', 'harabe', 'elci', 'casusluk', 'suikast', 'kusatma', 'kurtarma', 'savunma'] as const;
export type MissionType = (typeof MISSION_TYPES)[number];

export const KINGDOMS = ['halvard', 'karmen', 'solmira', 'morvane'] as const;
export type Kingdom = (typeof KINGDOMS)[number];
export type Rep = Partial<Record<Kingdom, number>>;

export const TAGS = ['dovus', 'gizli', 'doga', 'buyu', 'halk', 'tuzak'] as const;
export type Tag = (typeof TAGS)[number];

export const MATS = ['demir', 'deri', 'run', 'parca'] as const;
export type Mat = (typeof MATS)[number];
export type Mats = Record<Mat, number>;

/** Huy, yetenek ve eşyaların ortak etki biçimi. */
export interface Mod {
  /** Sayısal bonus; stat/type/tag verilmişse yalnızca eşleşince uygulanır. */
  n?: number;
  stat?: Stat;
  type?: MissionType;
  tag?: Tag;
  /** 1 avantaj, -1 dezavantaj. type ile yola çıkış zarına, tag ile olay zarına uygulanır. */
  adv?: 1 | -1;
  /** Tehlike zarına eklenir. */
  save?: number;
  /** Doğal 1 gelirse bir kez yeniden at. */
  reroll?: boolean;
  /** Görev altını çarpanı (0.1 = %10). */
  gold?: number;
  /** Taverna geliri çarpanı, bu kişi tavernacıyken. */
  tavern?: number;
}

export type Slot = 'weapon' | 'armor' | 'charm';
export const SLOTS: Slot[] = ['weapon', 'armor', 'charm'];

export interface Item {
  id: number;
  slot: Slot;
  path?: Path;
  rarity: number; // 0-4
  up: number; // 0-1, demircide yükseltildi mi
  look: number; // ad seçimi
  /** Kapanan bir çağdan kalan yadigar: kimindi, kaçıncı çağ. */
  relic?: { who: string; era: number };
  /** Kraliyet armağanıysa veren krallık. */
  from?: Kingdom;
  mods: Mod[];
}

export type Status = 'idle' | 'mission' | 'wounded' | 'training' | 'keeper' | 'captive';

export interface Brother {
  id: number;
  name: string;
  face: number;
  born: number;
  origin: number;
  stats: Stats;
  traits: string[];
  talents: string[];
  /** Seçilmeyi bekleyen yetenek hakkı. */
  picks: number;
  rank: number;
  xp: number;
  morale: number;
  status: Status;
  until: number;
  training?: { stat: Stat; building: BuildingType };
  gear: Partial<Record<Slot, Item>>;
  done: number;
  joined: number;
  /** Yaşlılık basamağı (0-3): bedensel statlardan düşer. */
  worn?: number;
  /** Emekli: göreve çıkmaz, yatak tutmaz, tavernacı olabilir. */
  retired?: boolean;
  /** Önceki kuşaktan kimin varisi. */
  heirOf?: string;
  /** Krallığından gelen kardeş, memleketiyle ilgili işlerde +1 katar. */
  home?: Kingdom;
}

export interface Candidate {
  id: number;
  brother: Brother;
  cost: number;
  grade: number;
}

export interface Grave {
  name: string;
  face: number;
  rank: number;
  age: number;
  done: number;
  origin: number;
  cause: 'oldu' | 'kayip' | 'ecel';
  era?: number;
  mission: string;
  at: number;
}

export type BuildingType = 'karargah' | 'taverna' | 'kisla' | 'okcu' | 'manastir' | 'demirci' | 'mezarlik';
export interface Building { id: number; type: BuildingType; level: number; x: number; y: number }
export interface Deco { id: number; type: string; x: number; y: number }

export interface Offer {
  id: number;
  type: MissionType;
  text: number;
  tier: number; // 1-5
  depth: number; // 1-3
  dc: number;
  events: number;
  minutes: number;
  size: number;
  /** İşi veren krallık. */
  giver?: Kingdom;
  /** Casusluk, suikast ve kuşatmada hedef; savunmada saldıran. */
  target?: Kingdom;
  /** Dost krallığın mühürlü görevi. */
  royal?: boolean;
  /** Ana hikaye görevi: bölüm adımı (0-2). */
  story?: number;
  foe: number;
  expires: number;
  captive?: number;
}

export interface Roll { dice: number[]; used: number; mode: -1 | 0 | 1; rerolled?: boolean }
export interface EventLog {
  key: string;
  who: number;
  stat: Stat;
  roll: Roll;
  bonus: number;
  dc: number;
  delta: number;
}
export type Outcome = 'parlak' | 'basari' | 'kismi' | 'basarisiz' | 'felaket';
export type Fate = 'saglam' | 'yarali' | 'esir' | 'oldu';
export interface SaveLog { who: number; die: number; bonus: number; dc: number; fate: Fate; fateDie?: number }

export interface Run {
  id: number;
  offer: Offer;
  team: number[];
  start: number;
  end: number;
  bonus: number;
  depart: { roll: Roll; bonus: number; band: -1 | 0 | 1 };
  events: EventLog[];
  final: { roll: Roll; events: number; margin: number };
  outcome: Outcome;
  saves: SaveLog[];
  loot: Loot;
  /** Gizli işlerde iz bırakıldı mı: 0 gizli, 1 fark edildi, 2 yakalandı. Zar atılmadıysa die yok. */
  cover?: { die?: number; bonus: number; dc: number; level: 0 | 1 | 2 };
}
export interface Loot { gold: number; mats: Mats; items: Item[]; xp: number; rep: Rep }

export type Good = { id: number; price: number } & ({ mat: Mat; n: number } | { item: Item });
export interface Caravan { id: number; from: Kingdom; goods: Good[]; leaves: number }

export const PERKS = ['sohret', 'yemin', 'kese', 'merhem', 'talim', 'ocak', 'omur'] as const;
export type Perk = (typeof PERKS)[number];
export type Ending = 'acik' | 'sir';
/** Kapanan çağın kaydı. */
export interface EraRecord { n: number; start: number; end: number; points: number; fallen: number; heir?: string; relic?: string; roll: { name: string; face: number; rank: number; done: number }[] }

export interface State {
  v: 4;
  rng: number;
  nextId: number;
  created: number;
  last: number;
  /** Test için ileri alınan süre (ms). */
  skip: number;
  gold: number;
  mats: Mats;
  rep: Record<Kingdom, number>;
  met: Partial<Record<Kingdom, boolean>>;
  /** Krallık başına: sonraki mühürlü görev ve sonraki hediye zamanı. */
  royalAt: Rep;
  giftAt: Rep;
  caravan: Caravan | null;
  nextCaravan: number;
  /** Sonraki baskının zamanı; düşman yoksa 0. */
  raidAt: number;
  era: { n: number; start: number; step: number; retry: number; /** Bu adımdaki başarısız denemeler. */ fails?: number };
  legacy: { points: number; perks: Partial<Record<Perk, number>> };
  eras: EraRecord[];
  /** Beşinci çağın sonundaki karar. */
  ending?: Ending;
  brothers: Brother[];
  bonds: Record<string, number>;
  graves: Grave[];
  buildings: Building[];
  decos: Deco[];
  items: Item[];
  offers: Offer[];
  nextOffer: number;
  runs: Run[];
  candidates: Candidate[];
  candidateDay: string;
  feastAt: number;
  news: News[];
  seen: Record<string, boolean>;
}
export interface News { at: number; key: string; name?: string; n?: number; k?: Kingdom }
