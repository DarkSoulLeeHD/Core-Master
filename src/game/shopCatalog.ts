export type DungeonRank = 'E' | 'D' | 'C' | 'B' | 'A' | 'S';

export const RANK_ORDER: readonly DungeonRank[] = ['E', 'D', 'C', 'B', 'A', 'S'] as const;

export function getRankIndex(rank: DungeonRank): number {
  return RANK_ORDER.indexOf(rank);
}

export function isRankUnlocked(
  currentRank: DungeonRank,
  requiredRank: DungeonRank,
): boolean {
  return getRankIndex(currentRank) >= getRankIndex(requiredRank);
}

export type ShopTabId = 'monsters' | 'traps' | 'walls' | 'rooms' | 'core';

export type MagicElementId =
  | 'earth'
  | 'fire'
  | 'air'
  | 'water'
  | 'healing'
  | 'light'
  | 'darkness';

export interface MagicElementDef {
  id: MagicElementId;
  name: string;
  weight: number;
  hex: string;
  glowHex: string;
  rare?: boolean;
}

export const MAGIC_ELEMENTS: readonly MagicElementDef[] = [
  { id: 'earth', name: 'Earth', weight: 19.4, hex: '#A16207', glowHex: '#D97706' },
  { id: 'fire', name: 'Fire', weight: 19.4, hex: '#EF4444', glowHex: '#F97316' },
  { id: 'air', name: 'Air', weight: 19.4, hex: '#38BDF8', glowHex: '#7DD3FC' },
  { id: 'water', name: 'Water', weight: 19.4, hex: '#2563EB', glowHex: '#60A5FA' },
  { id: 'healing', name: 'Healing', weight: 19.4, hex: '#10B981', glowHex: '#34D399' },
  { id: 'light', name: 'Light', weight: 1.5, hex: '#FDE047', glowHex: '#FEF08A', rare: true },
  { id: 'darkness', name: 'Darkness', weight: 1.5, hex: '#9333EA', glowHex: '#E879F9', rare: true },
] as const;

export function rollMagicElement(rng = Math.random): MagicElementDef {
  const total = MAGIC_ELEMENTS.reduce((acc, el) => acc + el.weight, 0);
  let cursor = rng() * total;
  for (const el of MAGIC_ELEMENTS) {
    cursor -= el.weight;
    if (cursor <= 0) return el;
  }
  return MAGIC_ELEMENTS[0];
}

export type MonsterPersonalityId =
  | 'ferocious'
  | 'stalwart'
  | 'cunning'
  | 'greedy'
  | 'reckless'
  | 'devoted'
  | 'arcane_minded'
  | 'survivalist';

export interface MonsterPersonalityDef {
  id: MonsterPersonalityId;
  name: string;
  traitLabel: string;
  badgeHex: string;
  hpMult: number;
  dmgMult: number;
  atkSpdMult: number;
  idleSummary: string;
}

export const MONSTER_PERSONALITIES: readonly MonsterPersonalityDef[] = [
  {
    id: 'ferocious',
    name: 'Ferocious',
    traitLabel: '+12% DMG',
    badgeHex: '#EF4444',
    hpMult: 1.0,
    dmgMult: 1.12,
    atkSpdMult: 1.0,
    idleSummary: 'Aggressive weapon-bounce stance',
  },
  {
    id: 'stalwart',
    name: 'Stalwart',
    traitLabel: '+16% Max HP',
    badgeHex: '#38BDF8',
    hpMult: 1.16,
    dmgMult: 1.0,
    atkSpdMult: 1.0,
    idleSummary: 'Steady upright defensive guard',
  },
  {
    id: 'cunning',
    name: 'Cunning',
    traitLabel: '+10% Crit',
    badgeHex: '#F59E0B',
    hpMult: 1.0,
    dmgMult: 1.0,
    atkSpdMult: 1.0,
    idleSummary: 'Low scanning tactical posture',
  },
  {
    id: 'greedy',
    name: 'Greedy',
    traitLabel: '+25% Kill Gold',
    badgeHex: '#FBBF24',
    hpMult: 1.0,
    dmgMult: 1.0,
    atkSpdMult: 1.0,
    idleSummary: 'Glances side-to-side for loot',
  },
  {
    id: 'reckless',
    name: 'Reckless',
    traitLabel: '+20% Atk Spd • +10% DMG Taken',
    badgeHex: '#F97316',
    hpMult: 1.0,
    dmgMult: 1.0,
    atkSpdMult: 1.2,
    idleSummary: 'Restless rapid combat sway',
  },
  {
    id: 'devoted',
    name: 'Devoted',
    traitLabel: '+15% HP & DMG near Core/DM',
    badgeHex: '#A855F7',
    hpMult: 1.0,
    dmgMult: 1.0,
    atkSpdMult: 1.0,
    idleSummary: 'Subtle violet sanctuary shimmer',
  },
  {
    id: 'arcane_minded',
    name: 'Arcane-Minded',
    traitLabel: '-15% Skill CD • +12% Magic',
    badgeHex: '#E879F9',
    hpMult: 1.0,
    dmgMult: 1.0,
    atkSpdMult: 1.0,
    idleSummary: 'Faint orbiting arcane motes',
  },
  {
    id: 'survivalist',
    name: 'Survivalist',
    traitLabel: 'Steps behind allies <35% HP',
    badgeHex: '#10B981',
    hpMult: 1.0,
    dmgMult: 1.0,
    atkSpdMult: 1.0,
    idleSummary: 'Alert darting survival stance',
  },
] as const;

export function getPersonalityById(id: MonsterPersonalityId): MonsterPersonalityDef {
  return MONSTER_PERSONALITIES.find((p) => p.id === id) ?? MONSTER_PERSONALITIES[0];
}

export function getElementById(id: MagicElementId | null): MagicElementDef | null {
  if (!id) return null;
  return MAGIC_ELEMENTS.find((e) => e.id === id) ?? null;
}

export type MonsterFamilyId =
  | 'goblin'
  | 'skeleton_footman'
  | 'cave_slime'
  | 'cave_spiderling'
  | 'dire_wolf_pup'
  | 'ember_imp'
  | 'orc_grunt'
  | 'stone_golem_core'
  | 'shadow_wraith'
  | 'gargoyle_hatchling';

export interface MonsterCatalogItem {
  id: MonsterFamilyId;
  name: string;
  unlockRank: DungeonRank;
  cost: number;
  baseMight: number;
  role: string;
  hp: number;
  dmg: number;
  atkSpd: number;
  range: number;
  magicClass: boolean;
  accentHex: string;
  traitNote: string;
}

export const MONSTER_CATALOG: readonly MonsterCatalogItem[] = [
  {
    id: 'goblin',
    name: 'Goblin',
    unlockRank: 'E',
    cost: 70,
    baseMight: 90,
    role: 'Melee Brawler',
    hp: 95,
    dmg: 13,
    atkSpd: 1.3,
    range: 1.0,
    magicClass: false,
    accentHex: '#65A30D',
    traitNote: 'Olive blocky goblin with pointed ears & jagged dagger',
  },
  {
    id: 'skeleton_footman',
    name: 'Skeleton Footman',
    unlockRank: 'E',
    cost: 85,
    baseMight: 105,
    role: 'Undead Fighter',
    hp: 115,
    dmg: 14,
    atkSpd: 1.0,
    range: 1.0,
    magicClass: false,
    accentHex: '#E5E7EB',
    traitNote: 'Ivory blocky skull, ribcage torso & cracked shortsword',
  },
  {
    id: 'cave_slime',
    name: 'Cave Slime',
    unlockRank: 'E',
    cost: 80,
    baseMight: 100,
    role: 'Slowing Tank',
    hp: 140,
    dmg: 10,
    atkSpd: 0.9,
    range: 1.2,
    magicClass: false,
    accentHex: '#10B981',
    traitNote: 'Translucent bouncing emerald cube with glowing inner core',
  },
  {
    id: 'cave_spiderling',
    name: 'Cave Spiderling',
    unlockRank: 'E',
    cost: 75,
    baseMight: 95,
    role: 'Venom Striker',
    hp: 80,
    dmg: 15,
    atkSpd: 1.4,
    range: 1.1,
    magicClass: false,
    accentHex: '#7C3AED',
    traitNote: 'Dark-violet blocky arachnid with 6 legs & 4 crimson eyes',
  },
  {
    id: 'dire_wolf_pup',
    name: 'Dire Wolf Pup',
    unlockRank: 'D',
    cost: 130,
    baseMight: 165,
    role: 'Pack Hunter',
    hp: 145,
    dmg: 22,
    atkSpd: 1.45,
    range: 1.1,
    magicClass: false,
    accentHex: '#94A3B8',
    traitNote: 'Ash-grey blocky quadruped beast with amber eyes & fangs',
  },
  {
    id: 'ember_imp',
    name: 'Ember Imp',
    unlockRank: 'D',
    cost: 145,
    baseMight: 180,
    role: 'Magic Class',
    hp: 115,
    dmg: 24,
    atkSpd: 1.15,
    range: 3.8,
    magicClass: true,
    accentHex: '#F97316',
    traitNote: 'Horned floating imp; rolls 1 of 7 Magic Elements',
  },
  {
    id: 'orc_grunt',
    name: 'Orc Grunt',
    unlockRank: 'C',
    cost: 210,
    baseMight: 260,
    role: 'Heavy Bruiser',
    hp: 300,
    dmg: 36,
    atkSpd: 0.85,
    range: 1.2,
    magicClass: false,
    accentHex: '#4D7C0F',
    traitNote: 'Broad green-grey brute with iron war-axe & tusked jaw',
  },
  {
    id: 'stone_golem_core',
    name: 'Stone Golem Core',
    unlockRank: 'C',
    cost: 240,
    baseMight: 290,
    role: 'Living Tank',
    hp: 420,
    dmg: 26,
    atkSpd: 0.7,
    range: 1.1,
    magicClass: false,
    accentHex: '#8B5CF6',
    traitNote: 'Carved basalt titan with glowing amethyst core cracks',
  },
  {
    id: 'shadow_wraith',
    name: 'Shadow Wraith',
    unlockRank: 'B',
    cost: 340,
    baseMight: 410,
    role: 'Magic Assassin',
    hp: 210,
    dmg: 52,
    atkSpd: 1.35,
    range: 2.5,
    magicClass: true,
    accentHex: '#E879F9',
    traitNote: 'Floating spectral cloak & void hood; rolls 1 of 7 Elements',
  },
  {
    id: 'gargoyle_hatchling',
    name: 'Gargoyle Hatchling',
    unlockRank: 'A',
    cost: 480,
    baseMight: 580,
    role: 'Draconic Striker',
    hp: 440,
    dmg: 62,
    atkSpd: 1.25,
    range: 1.5,
    magicClass: false,
    accentHex: '#F59E0B',
    traitNote: 'Winged obsidian dragonling with glowing amber eyes',
  },
] as const;

export type TrapItemId =
  | 'floor_spikes'
  | 'sticky_tar_pit'
  | 'dart_wall'
  | 'flame_jet'
  | 'frost_rune'
  | 'void_sawblade';

export interface TrapCatalogItem {
  id: TrapItemId;
  name: string;
  unlockRank: DungeonRank;
  cost: number;
  refundRate: 0.75;
  solid: boolean;
  rotatable: boolean;
  statSummary: string;
  description: string;
  accentHex: string;
}

export const TRAP_CATALOG: readonly TrapCatalogItem[] = [
  {
    id: 'floor_spikes',
    name: 'Floor Spikes',
    unlockRank: 'E',
    cost: 55,
    refundRate: 0.75,
    solid: false,
    rotatable: false,
    statSummary: '26 DMG • 2.5s CD',
    description: 'Dark-iron floor plate with steel spike tips. Walkable by DM & monsters.',
    accentHex: '#94A3B8',
  },
  {
    id: 'sticky_tar_pit',
    name: 'Sticky Tar Pit',
    unlockRank: 'D',
    cost: 80,
    refundRate: 0.75,
    solid: false,
    rotatable: false,
    statSummary: '-45% Slow • 5 DMG/s',
    description: 'Glossy recessed black tar pool with bubbling viscous drag.',
    accentHex: '#64748B',
  },
  {
    id: 'dart_wall',
    name: 'Dart Wall',
    unlockRank: 'D',
    cost: 120,
    refundRate: 0.75,
    solid: true,
    rotatable: true,
    statSummary: '32 DMG • 4-Tile Line • 2.2s CD',
    description: 'Solid obsidian wall with brass firing slit. Rotate before placing to aim.',
    accentHex: '#F59E0B',
  },
  {
    id: 'flame_jet',
    name: 'Flame Jet',
    unlockRank: 'C',
    cost: 195,
    refundRate: 0.75,
    solid: false,
    rotatable: false,
    statSummary: '55 DMG + Burn • 2 Tiles • 3.5s CD',
    description: 'Scorched dark grate erupting with ember flame bursts.',
    accentHex: '#F97316',
  },
  {
    id: 'frost_rune',
    name: 'Frost Rune',
    unlockRank: 'C',
    cost: 220,
    refundRate: 0.75,
    solid: false,
    rotatable: false,
    statSummary: '35 DMG • 1.8s Freeze • 5.0s CD',
    description: 'Beveled stone tile etched with a glowing cyan frost sigil.',
    accentHex: '#38BDF8',
  },
  {
    id: 'void_sawblade',
    name: 'Void Sawblade',
    unlockRank: 'B',
    cost: 340,
    refundRate: 0.75,
    solid: false,
    rotatable: false,
    statSummary: '95 Armor-Piercing DMG • 3.0s CD',
    description: 'Slotted obsidian track housing a continuously spinning iron blade.',
    accentHex: '#E879F9',
  },
] as const;

export type WallItemId =
  | 'basalt_wall'
  | 'torch_brazier'
  | 'barbed_wall'
  | 'dungeon_prison_cell'
  | 'soul_banner';

export interface WallCatalogItem {
  id: WallItemId;
  name: string;
  unlockRank: DungeonRank;
  cost: number;
  refundRate: 1.0 | 0.75;
  solid: true;
  auraRadiusTiles: number;
  maxCount?: number;
  statSummary: string;
  description: string;
  accentHex: string;
}

export const WALL_CATALOG: readonly WallCatalogItem[] = [
  {
    id: 'basalt_wall',
    name: 'Basalt Maze Wall',
    unlockRank: 'E',
    cost: 15,
    refundRate: 1.0,
    solid: true,
    auraRadiusTiles: 0,
    statSummary: 'Solid Block • 100% Refund',
    description: 'Beveled corridor wall matching your active Dungeon Theme. Shapes raider routes.',
    accentHex: '#64748B',
  },
  {
    id: 'torch_brazier',
    name: 'Torch Brazier',
    unlockRank: 'E',
    cost: 45,
    refundRate: 0.75,
    solid: true,
    auraRadiusTiles: 2.0,
    statSummary: '+10% DMG Aura (2 Tiles)',
    description: 'Floor flame brazier empowering nearby monsters within 2 tiles.',
    accentHex: '#F59E0B',
  },
  {
    id: 'barbed_wall',
    name: 'Barbed Iron Wall',
    unlockRank: 'C',
    cost: 60,
    refundRate: 1.0,
    solid: true,
    auraRadiusTiles: 0,
    statSummary: '8 DMG/s Adjacent • 100% Refund',
    description: 'Iron-banded maze wall studded with razor thorns that shred passersby.',
    accentHex: '#EF4444',
  },
  {
    id: 'dungeon_prison_cell',
    name: 'Dungeon Prison Cell',
    unlockRank: 'C',
    cost: 180,
    refundRate: 0.75,
    solid: true,
    auraRadiusTiles: 0,
    maxCount: 3,
    statSummary: 'Holds 1 Captured Hero • Max 3',
    description: 'Dark-iron barred cage with amethyst runes. Enables live Raider Capture, Workforce & Dark Thralls.',
    accentHex: '#C084FC',
  },
  {
    id: 'soul_banner',
    name: 'Soul Banner',
    unlockRank: 'B',
    cost: 180,
    refundRate: 0.75,
    solid: true,
    auraRadiusTiles: 2.5,
    statSummary: '+15% Atk Spd • +5 HP/s (2.5 Tiles)',
    description: 'Tall obsidian standard topped with an amethyst skull crest.',
    accentHex: '#A855F7',
  },
] as const;

export type RoomSizeId = '11x13' | 'deep_caverns' | 'chasm' | 'abyssal_hollow';

export interface RoomExpansionDef {
  id: RoomSizeId;
  gridSize: number;
  name: string;
  unlockRank: DungeonRank;
  cost: number;
  summary: string;
}

export const ROOM_EXPANSIONS: readonly RoomExpansionDef[] = [
  {
    id: '11x13',
    gridSize: 11,
    name: 'Starter Winding Grotto (11×13)',
    unlockRank: 'E',
    cost: 0,
    summary: 'Organic multi-pocket subterranean cave with 6 living alcoves',
  },
  {
    id: 'deep_caverns',
    gridSize: 13,
    name: 'Deep Crystal Caverns',
    unlockRank: 'D',
    cost: 350,
    summary: 'Blasts open the sealed East & West boulder tunnels into crystal wings',
  },
  {
    id: 'chasm',
    gridSize: 15,
    name: 'Labyrinthine Chasm',
    unlockRank: 'B',
    cost: 950,
    summary: 'Carves deep subterranean killbox chasms & twin ambush pockets',
  },
  {
    id: 'abyssal_hollow',
    gridSize: 17,
    name: 'Grand Abyssal Hollow',
    unlockRank: 'S',
    cost: 2200,
    summary: 'Massive sovereign underworld cavern with luminous crystal spires',
  },
] as const;

export type DungeonThemeId =
  | 'obsidian_crypt'
  | 'cursed_catacombs'
  | 'magma_forge'
  | 'abyssal_citadel';

export interface DungeonThemeDef {
  id: DungeonThemeId;
  name: string;
  unlockRank: DungeonRank;
  cost: number;
  perk: string;
  tileDarkHex: string;
  tileLightHex: string;
  wallHex: string;
  flameHex: string;
  accentHex: string;
}

export const DUNGEON_THEMES: readonly DungeonThemeDef[] = [
  {
    id: 'obsidian_crypt',
    name: 'Obsidian Crypt',
    unlockRank: 'E',
    cost: 0,
    perk: 'Balanced Starter Architecture',
    tileDarkHex: '#1F2230',
    tileLightHex: '#292D3F',
    wallHex: '#141620',
    flameHex: '#F59E0B',
    accentHex: '#8B5CF6',
  },
  {
    id: 'cursed_catacombs',
    name: 'Cursed Catacombs',
    unlockRank: 'D',
    cost: 250,
    perk: '+5% Gold from kills',
    tileDarkHex: '#1D2A24',
    tileLightHex: '#273830',
    wallHex: '#15201B',
    flameHex: '#10B981',
    accentHex: '#10B981',
  },
  {
    id: 'magma_forge',
    name: 'Magma Forge',
    unlockRank: 'B',
    cost: 650,
    perk: '+10% Trap Damage',
    tileDarkHex: '#241616',
    tileLightHex: '#331D1A',
    wallHex: '#1B1111',
    flameHex: '#F97316',
    accentHex: '#F97316',
  },
  {
    id: 'abyssal_citadel',
    name: 'Abyssal Citadel',
    unlockRank: 'A',
    cost: 1400,
    perk: '-10% Trap CD & +10% Core Shield',
    tileDarkHex: '#181524',
    tileLightHex: '#26213A',
    wallHex: '#120F1D',
    flameHex: '#E879F9',
    accentHex: '#C89B3C',
  },
] as const;

export interface CoreTierDef {
  level: number;
  unlockRank: DungeonRank;
  upgradeCost: number; // cost to reach THIS level from level - 1 (0 for Lv 1)
  maxHp: number;
  monsterCap: number;
  shadowBoltDmg: number;
  passiveZapDmg: number; // 0 = locked
  visualTitle: string;
  visualDescription: string;
}

export const CORE_TIERS: readonly CoreTierDef[] = [
  {
    level: 1,
    unlockRank: 'E',
    upgradeCost: 0,
    maxHp: 200,
    monsterCap: 4,
    shadowBoltDmg: 25,
    passiveZapDmg: 0,
    visualTitle: 'Awakened Amethyst Crystal',
    visualDescription: 'Floating abyssal crystal above carved obsidian altar.',
  },
  {
    level: 2,
    unlockRank: 'E',
    upgradeCost: 180,
    maxHp: 320,
    monsterCap: 6,
    shadowBoltDmg: 35,
    passiveZapDmg: 0,
    visualTitle: 'Gilded Core Sanctuary',
    visualDescription: 'Sharper radiant crystal + gold-trimmed obsidian pedestal.',
  },
  {
    level: 3,
    unlockRank: 'D',
    upgradeCost: 420,
    maxHp: 480,
    monsterCap: 9,
    shadowBoltDmg: 50,
    passiveZapDmg: 20,
    visualTitle: 'Runic Ring Core',
    visualDescription: 'Adds orbiting obsidian rune ring + Passive Defense Zap.',
  },
  {
    level: 4,
    unlockRank: 'C',
    upgradeCost: 850,
    maxHp: 700,
    monsterCap: 12,
    shadowBoltDmg: 70,
    passiveZapDmg: 35,
    visualTitle: 'Twin-Ring Sovereign Core',
    visualDescription: 'Dual counter-rotating gold & obsidian arcane rings.',
  },
  {
    level: 5,
    unlockRank: 'B',
    upgradeCost: 1600,
    maxHp: 1000,
    monsterCap: 15,
    shadowBoltDmg: 95,
    passiveZapDmg: 55,
    visualTitle: 'Crackling Runic Obelisk',
    visualDescription: 'Levitating runic obelisk shards crackling with violet energy.',
  },
  {
    level: 6,
    unlockRank: 'A',
    upgradeCost: 3000,
    maxHp: 1500,
    monsterCap: 20,
    shadowBoltDmg: 130,
    passiveZapDmg: 85,
    visualTitle: 'Radiant Mythic Overlord Heart',
    visualDescription: 'Mythic crystal heart crowned with a glowing golden halo.',
  },
] as const;

export function getCoreTier(level: number): CoreTierDef {
  return CORE_TIERS.find((t) => t.level === level) ?? CORE_TIERS[0];
}

export function getMonsterCatalogItem(id: MonsterFamilyId): MonsterCatalogItem {
  return MONSTER_CATALOG.find((m) => m.id === id) ?? MONSTER_CATALOG[0];
}

export function getTrapCatalogItem(id: TrapItemId): TrapCatalogItem {
  return TRAP_CATALOG.find((t) => t.id === id) ?? TRAP_CATALOG[0];
}

export function getWallCatalogItem(id: WallItemId): WallCatalogItem {
  return WALL_CATALOG.find((w) => w.id === id) ?? WALL_CATALOG[0];
}

export function getThemeDef(id: DungeonThemeId): DungeonThemeDef {
  return DUNGEON_THEMES.find((t) => t.id === id) ?? DUNGEON_THEMES[0];
}
