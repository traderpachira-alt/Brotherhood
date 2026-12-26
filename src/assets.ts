import type { Kingdom } from './core/types';

/** Yalnızca burada eşleşen dosyalar derlemeye girer; ham paketlerin tamamı girmez. */
const files: Record<string, string> = {
  ...import.meta.glob('../assets/tiny-swords/free-pack/Buildings/Black Buildings/{Archery,Barracks,Castle,House2,Monastery,Tower}.png', { eager: true, query: '?url', import: 'default' }),
  ...import.meta.glob('../assets/tiny-swords/free-pack/Buildings/{Blue,Red,Yellow,Purple} Buildings/Castle.png', { eager: true, query: '?url', import: 'default' }),
  ...import.meta.glob('../assets/tiny-swords/free-pack/Units/{Blue,Red,Yellow,Purple} Units/{Warrior/Warrior_Idle,Pawn/Pawn_Idle Gold}.png', { eager: true, query: '?url', import: 'default' }),
  ...import.meta.glob('../assets/tiny-swords/free-pack/Buildings/Yellow Buildings/House3.png', { eager: true, query: '?url', import: 'default' }),
  ...import.meta.glob('../assets/tiny-swords/free-pack/Units/Black Units/Warrior/Warrior_{Idle,Run,Attack1}.png', { eager: true, query: '?url', import: 'default' }),
  ...import.meta.glob('../assets/tiny-swords/free-pack/Units/Black Units/Lancer/Lancer_{Idle,Run,Right_Attack}.png', { eager: true, query: '?url', import: 'default' }),
  ...import.meta.glob('../assets/tiny-swords/free-pack/Units/Black Units/Archer/Archer_{Idle,Run,Shoot}.png', { eager: true, query: '?url', import: 'default' }),
  ...import.meta.glob('../assets/tiny-swords/free-pack/Units/Black Units/Monk/{Idle,Run,Heal}.png', { eager: true, query: '?url', import: 'default' }),
  ...import.meta.glob('../assets/tiny-swords/free-pack/Units/Black Units/Pawn/Pawn_{Idle,Run,Idle Knife,Run Knife,Interact Knife,Interact Axe}.png', { eager: true, query: '?url', import: 'default' }),
  ...import.meta.glob('../assets/tiny-swords/free-pack/Terrain/Tileset/{Tilemap_color1,Tilemap_color2,Tilemap_color3,Tilemap_color4,Tilemap_color5,Shadow,Water Background color,Water Foam}.png', { eager: true, query: '?url', import: 'default' }),
  ...import.meta.glob('../assets/tiny-swords/free-pack/Terrain/Decorations/{Bushes/Bushe1,Bushes/Bushe3,Clouds/Clouds_01,Clouds/Clouds_07,Rocks/Rock2,Rubber Duck/Rubber duck}.png', { eager: true, query: '?url', import: 'default' }),
  ...import.meta.glob('../assets/tiny-swords/free-pack/Terrain/Decorations/Rocks in the Water/Water Rocks_0{1,2,3,4}.png', { eager: true, query: '?url', import: 'default' }),
  ...import.meta.glob('../assets/tiny-swords/free-pack/Terrain/Resources/Wood/Trees/Tree{1,2,3,4}.png', { eager: true, query: '?url', import: 'default' }),
  ...import.meta.glob('../assets/tiny-swords/free-pack/Terrain/Resources/Gold/Gold Stones/Gold Stone 3.png', { eager: true, query: '?url', import: 'default' }),
  ...import.meta.glob('../assets/tiny-swords/free-pack/Terrain/Resources/Meat/Sheep/Sheep_{Idle,Grass}.png', { eager: true, query: '?url', import: 'default' }),
  ...import.meta.glob('../assets/tiny-swords/free-pack/Particle FX/Dust_02.png', { eager: true, query: '?url', import: 'default' }),
  ...import.meta.glob('../assets/tiny-swords/update-010/{Terrain/Ground/Tilemap_Flat,Terrain/Bridge/Bridge_All,Resources/Gold Mine/GoldMine_Active,Factions/Goblins/Buildings/Wood_House/Goblin_House}.png', { eager: true, query: '?url', import: 'default' }),
  ...import.meta.glob('../assets/tiny-swords/enemy-pack/Enemy Pack/Enemies/{Caveborn/Cave/Cave_Idle,Pirate Fish/Boat/Boat_Idle}.png', { eager: true, query: '?url', import: 'default' }),
  ...import.meta.glob('../assets/tiny-swords/update-010/Effects/Fire/Fire.png', { eager: true, query: '?url', import: 'default' }),
  ...import.meta.glob('../assets/tiny-swords/update-010/Deco/{01,03,04,05,06,07,10,11,13,14,15,16,17,18}.png', { eager: true, query: '?url', import: 'default' }),
  ...import.meta.glob('../assets/tiny-swords/free-pack/UI Elements/UI Elements/{Icons,Human Avatars}/*.png', { eager: true, query: '?url', import: 'default' }),
  ...import.meta.glob('../assets/tiny-swords/enemy-pack/Enemy Pack/Enemy Avatars/*.png', { eager: true, query: '?url', import: 'default' }),
};
const F = '../assets/tiny-swords/free-pack/', U = '../assets/tiny-swords/update-010/', E = '../assets/tiny-swords/enemy-pack/Enemy Pack/Enemy Avatars/';
function get(p: string): string { const u = files[p]; if (!u) throw new Error(`Görsel yok: ${p}`); return u; }
export const free = (p: string) => get(`${F}${p}.png`);
export const old = (p: string) => get(`${U}${p}.png`);
export const enemy = (p: string) => get(`../assets/tiny-swords/enemy-pack/Enemy Pack/Enemies/${p}.png`);
export const COLOR: Record<Kingdom, string> = { halvard: 'Blue', karmen: 'Red', solmira: 'Yellow', morvane: 'Purple' };
export const castle = (k: Kingdom) => free(`Buildings/${COLOR[k]} Buildings/Castle`);
export const icon = (n: number) => free(`UI Elements/UI Elements/Icons/Icon_${String(n).padStart(2, '0')}`);
export const avatar = (n: number) => free(`UI Elements/UI Elements/Human Avatars/Avatars_${String(n).padStart(2, '0')}`);
/** Kademe x tür; metinlerdeki T.foes ile aynı sırada. */
const FOES = [['Torch Goblin', 'Enemy Avatars_15', 'Enemy Avatars_07'], ['Enemy Avatars_10', 'Enemy Avatars_11', 'Enemy Avatars_06'], ['Enemy Avatars_14', 'Enemy Avatars_08', 'Spear Goblin'],
  ['Enemy Avatars_01', 'Hex Shaman', 'Paddle Shark'], ['Enemy Avatars_09', 'Enemy Avatars_16', 'Harpoon Shark']];
export const foe = (tier: number, i: number) => get(`${E}${FOES[tier - 1][i]}.png`);
