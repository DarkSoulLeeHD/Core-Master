import {
  getElementById,
  rollMagicElement,
  type DungeonRank,
  type MagicElementId,
} from './shopCatalog';
import {
  rollMageLoadout,
  rollMagePotential,
  type MagePotentialId,
  type SpellDef,
} from './spellGrimoire';
import type { PlacedMonster } from './dungeonState';

export type AdventurerClassId = 'fighter' | 'tank' | 'archer' | 'mage';

export type AdventurerPersonalityId =
  | 'brave'
  | 'cautious'
  | 'arrogant'
  | 'tactical'
  | 'reckless'
  | 'protective'
  | 'treasure_hunter'
  | 'scholarly';

export interface AdventurerPersonalityDef {
  id: AdventurerPersonalityId;
  name: string;
  summary: string;
  bark: string;
  badgeHex: string;
  hpMult: number;
  trapDmgMult: number;
  moveMult: number;
  atkSpdMult: number;
  armorPenalty: number;
  highLvDmgMult: number;
}

export const ADVENTURER_PERSONALITIES: readonly AdventurerPersonalityDef[] = [
  {
    id: 'brave',
    name: 'Brave',
    summary: '+10% HP, marches fearlessly',
    bark: 'For glory!',
    badgeHex: '#FBBF24',
    hpMult: 1.1,
    trapDmgMult: 1.0,
    moveMult: 1.0,
    atkSpdMult: 1.0,
    armorPenalty: 0,
    highLvDmgMult: 1.0,
  },
  {
    id: 'cautious',
    name: 'Cautious',
    summary: '-25% Trap DMG taken',
    bark: 'Watch for traps!',
    badgeHex: '#38BDF8',
    hpMult: 1.0,
    trapDmgMult: 0.75,
    moveMult: 0.96,
    atkSpdMult: 1.0,
    armorPenalty: 0,
    highLvDmgMult: 1.0,
  },
  {
    id: 'arrogant',
    name: 'Arrogant',
    summary: 'Targets highest-Lv Monster first',
    bark: 'Face me, beast!',
    badgeHex: '#F97316',
    hpMult: 1.0,
    trapDmgMult: 1.0,
    moveMult: 1.02,
    atkSpdMult: 1.0,
    armorPenalty: 0,
    highLvDmgMult: 1.0,
  },
  {
    id: 'tactical',
    name: 'Tactical',
    summary: 'Focus-fires injured foes behind Tank',
    bark: 'Focus fire!',
    badgeHex: '#60A5FA',
    hpMult: 1.0,
    trapDmgMult: 0.92,
    moveMult: 1.0,
    atkSpdMult: 1.0,
    armorPenalty: 0,
    highLvDmgMult: 1.0,
  },
  {
    id: 'reckless',
    name: 'Reckless',
    summary: '+15% Move & Atk Spd, -15% Armor',
    bark: 'Charge!',
    badgeHex: '#EF4444',
    hpMult: 1.0,
    trapDmgMult: 1.15,
    moveMult: 1.15,
    atkSpdMult: 1.15,
    armorPenalty: 0.15,
    highLvDmgMult: 1.0,
  },
  {
    id: 'protective',
    name: 'Protective',
    summary: 'Shields & heals allies <60% HP first',
    bark: 'Hold the line!',
    badgeHex: '#10B981',
    hpMult: 1.05,
    trapDmgMult: 1.0,
    moveMult: 1.0,
    atkSpdMult: 1.0,
    armorPenalty: 0,
    highLvDmgMult: 1.0,
  },
  {
    id: 'treasure_hunter',
    name: 'Treasure-Hunter',
    summary: '+12% DMG vs high-Lv monsters',
    bark: 'Show me the gold!',
    badgeHex: '#FACC15',
    hpMult: 1.0,
    trapDmgMult: 0.95,
    moveMult: 1.04,
    atkSpdMult: 1.0,
    armorPenalty: 0,
    highLvDmgMult: 1.12,
  },
  {
    id: 'scholarly',
    name: 'Scholarly',
    summary: 'Cycles diverse spells at max range',
    bark: 'Fascinating magic...',
    badgeHex: '#C084FC',
    hpMult: 1.0,
    trapDmgMult: 1.0,
    moveMult: 1.0,
    atkSpdMult: 1.05,
    armorPenalty: 0,
    highLvDmgMult: 1.0,
  },
] as const;

export function getAdventurerPersonalityById(
  id: AdventurerPersonalityId,
): AdventurerPersonalityDef {
  return (
    ADVENTURER_PERSONALITIES.find((p) => p.id === id) ??
    ADVENTURER_PERSONALITIES[0]
  );
}

export interface AdventurerRankScale {
  rank: DungeonRank;
  hex: string;
  minLevel: number;
  maxLevel: number;
  baseMult: number;
  perLevelMult: number;
  goldMin: number;
  goldMax: number;
  modelScale: number; // Relative to Step 3.5 bold Dungeon Master scale
}

export const ADVENTURER_RANK_SCALES: Record<DungeonRank, AdventurerRankScale> = {
  E: {
    rank: 'E',
    hex: '#9CA3AF',
    minLevel: 1,
    maxLevel: 14,
    baseMult: 1.0,
    perLevelMult: 0.03,
    goldMin: 20,
    goldMax: 30,
    modelScale: 0.95,
  },
  D: {
    rank: 'D',
    hex: '#4ADE80',
    minLevel: 15,
    maxLevel: 29,
    baseMult: 1.55,
    perLevelMult: 0.04,
    goldMin: 38,
    goldMax: 55,
    modelScale: 1.0,
  },
  C: {
    rank: 'C',
    hex: '#38BDF8',
    minLevel: 30,
    maxLevel: 49,
    baseMult: 2.3,
    perLevelMult: 0.05,
    goldMin: 65,
    goldMax: 95,
    modelScale: 1.06,
  },
  B: {
    rank: 'B',
    hex: '#A855F7',
    minLevel: 50,
    maxLevel: 69,
    baseMult: 3.4,
    perLevelMult: 0.06,
    goldMin: 110,
    goldMax: 155,
    modelScale: 1.12,
  },
  A: {
    rank: 'A',
    hex: '#F97316',
    minLevel: 70,
    maxLevel: 89,
    baseMult: 4.8,
    perLevelMult: 0.07,
    goldMin: 180,
    goldMax: 250,
    modelScale: 1.16,
  },
  S: {
    rank: 'S',
    hex: '#FACC15',
    minLevel: 90,
    maxLevel: 100,
    baseMult: 6.5,
    perLevelMult: 0.08,
    goldMin: 350,
    goldMax: 480,
    modelScale: 1.24,
  },
};

export interface AdventurerClassDef {
  id: AdventurerClassId;
  name: string;
  baseHp: number;
  baseDmg: number;
  moveSpeed: number; // tiles/sec
  range: number; // tiles
  atkSpd: number; // attacks/sec
  weapons: readonly string[];
  shields?: readonly string[];
  skillName: string;
  skillCooldown: number;
}

export const ADVENTURER_CLASSES: Record<AdventurerClassId, AdventurerClassDef> = {
  fighter: {
    id: 'fighter',
    name: 'Fighter',
    baseHp: 80,
    baseDmg: 14,
    moveSpeed: 1.2,
    range: 1.05,
    atkSpd: 0.95,
    weapons: [
      'Shortsword',
      'Broadsword',
      'Greatsword',
      'Curved Scimitar',
      'Runeblade',
      'Battle Axe',
      'Warhammer',
      'Iron Halberd',
      'Spiked Flail',
    ],
    skillName: 'Heroic Slash',
    skillCooldown: 5.0,
  },
  tank: {
    id: 'tank',
    name: 'Tank',
    baseHp: 145,
    baseDmg: 10,
    moveSpeed: 0.9,
    range: 1.05,
    atkSpd: 0.78,
    weapons: ['Iron Mace', 'Broadsword', 'Warhammer', 'Flanged Mace'],
    shields: [
      'Wooden Buckler',
      'Steel Kite Shield',
      'Iron Tower Shield',
      'Obsidian Aegis',
    ],
    skillName: 'Iron Bastion',
    skillCooldown: 7.0,
  },
  archer: {
    id: 'archer',
    name: 'Archer',
    baseHp: 60,
    baseDmg: 16,
    moveSpeed: 1.3,
    range: 3.6,
    atkSpd: 1.05,
    weapons: [
      'Hunting Shortbow',
      'Elven Longbow',
      'Heavy Crossbow',
      'Twin Throwing Daggers',
    ],
    skillName: 'Volley Shot',
    skillCooldown: 6.0,
  },
  mage: {
    id: 'mage',
    name: 'Mage',
    baseHp: 55,
    baseDmg: 18,
    moveSpeed: 1.08,
    range: 4.2,
    atkSpd: 0.85,
    weapons: [
      'Gnarled Wand',
      'Crystal Staff',
      'Arcane Grimoire',
      'Runic Scepter',
    ],
    skillName: 'Elemental Cast',
    skillCooldown: 4.0,
  },
};

export type AdventurerHeadgearKind =
  | 'hair'
  | 'hood'
  | 'kettle_helm'
  | 'greathelm'
  | 'wizard_hat'
  | 'horned_helm'
  | 'circlet'
  | 'crown';

export type AdventurerShoulderKind =
  | 'none'
  | 'fur'
  | 'cloak'
  | 'iron_pauldrons'
  | 'spiked_pauldrons'
  | 'crystals';

export interface AdventurerWardrobe {
  skinHex: string;
  hairHex: string;
  primaryHex: string;
  secondaryHex: string;
  trimHex: string;
  cloakHex: string | null;
  headgear: AdventurerHeadgearKind;
  shoulders: AdventurerShoulderKind;
  weaponName: string;
  shieldName: string | null;
}

export interface AdventurerProfile {
  id: string;
  classId: AdventurerClassId;
  className: string;
  rank: DungeonRank;
  level: number;
  personalityId: AdventurerPersonalityId;
  elementId: MagicElementId | null;
  potentialId: MagePotentialId | null;
  spells: SpellDef[];
  maxHp: number;
  dmg: number;
  moveSpeed: number;
  range: number;
  atkSpd: number;
  goldDrop: number;
  xpReward: number;
  modelScale: number;
  partyId: string | null;
  wardrobe: AdventurerWardrobe;
}

const SKIN_TONES = ['#F2C9A0', '#E2B086', '#C68B59', '#8D5A38', '#F6D8BE'] as const;
const HAIR_TONES = ['#2B2118', '#5C3A21', '#B45309', '#D97706', '#94A3B8', '#1F2937'] as const;

export function createAdventurerProfile(params: {
  id: string;
  classId: AdventurerClassId;
  rank: DungeonRank;
  level: number;
  partyId?: string | null;
  forceElementId?: MagicElementId;
  ultraRareChance?: number;
  rng?: () => number;
}): AdventurerProfile {
  const rng = params.rng ?? Math.random;
  const rankScale = ADVENTURER_RANK_SCALES[params.rank];
  const cls = ADVENTURER_CLASSES[params.classId];
  const level = Math.max(1, Math.min(100, Math.round(params.level)));

  const personality =
    ADVENTURER_PERSONALITIES[
      Math.floor(rng() * ADVENTURER_PERSONALITIES.length)
    ] ?? ADVENTURER_PERSONALITIES[0];

  const levelOffset = Math.max(0, level - rankScale.minLevel);
  const statMult = rankScale.baseMult + levelOffset * rankScale.perLevelMult;

  let elementId: MagicElementId | null = null;
  let potentialId: MagePotentialId | null = null;
  let spells: SpellDef[] = [];
  let potencyMult = 1.0;
  let castRateMult = 1.0;

  if (params.classId === 'mage') {
    let rolledEl = params.forceElementId
      ? getElementById(params.forceElementId)!
      : rollMagicElement(rng);
    if (
      !params.forceElementId &&
      typeof params.ultraRareChance === 'number' &&
      params.ultraRareChance > 0 &&
      rolledEl.id !== 'light' &&
      rolledEl.id !== 'darkness' &&
      rng() < params.ultraRareChance
    ) {
      rolledEl = getElementById(rng() < 0.5 ? 'light' : 'darkness')!;
    }
    elementId = rolledEl.id;
    const pot = rollMagePotential(rng);
    potentialId = pot.id;
    potencyMult = pot.potencyMult;
    castRateMult = pot.castRateMult;
    spells = rollMageLoadout(elementId, level, pot, rng);
  }

  const maxHp = Math.max(
    28,
    Math.round(cls.baseHp * statMult * personality.hpMult),
  );
  const dmg = Math.max(
    6,
    Math.round(cls.baseDmg * statMult * potencyMult),
  );
  const moveSpeed = Math.round(cls.moveSpeed * personality.moveMult * 100) / 100;
  const atkSpd =
    Math.round(cls.atkSpd * personality.atkSpdMult * castRateMult * 100) / 100;
  const goldDrop = Math.round(
    rankScale.goldMin + rng() * (rankScale.goldMax - rankScale.goldMin),
  );
  const xpReward = Math.round(18 + level * 4.5 + (params.rank === 'D' ? 20 : 0));

  // Build dynamic modular blocky wardrobe scaled cleanly to Rank E-S & Element!
  const skinHex = SKIN_TONES[Math.floor(rng() * SKIN_TONES.length)];
  const hairHex = HAIR_TONES[Math.floor(rng() * HAIR_TONES.length)];
  const weaponName = cls.weapons[Math.floor(rng() * cls.weapons.length)] ?? cls.weapons[0];
  const shieldName = cls.shields
    ? cls.shields[Math.min(cls.shields.length - 1, Math.floor(rng() * cls.shields.length))]
    : null;

  const isHighRank = params.rank === 'B' || params.rank === 'A' || params.rank === 'S';
  let primaryHex = '#3B4256';
  let secondaryHex = '#1F2433';
  let trimHex = rankScale.hex;
  let cloakHex: string | null = isHighRank ? '#7F1D1D' : null;
  let headgear: AdventurerHeadgearKind = 'hair';
  let shoulders: AdventurerShoulderKind = isHighRank ? 'iron_pauldrons' : 'none';

  if (params.classId === 'fighter') {
    const palettes: Array<[string, string, string]> = [
      ['#7F1D1D', '#2A2F42', '#D97706'],
      ['#1E3A5F', '#272C3F', '#94A3B8'],
      ['#5B3A1E', '#33261E', '#C89B3C'],
      ['#374151', '#1E2433', '#F59E0B'],
    ];
    const p = palettes[Math.floor(rng() * palettes.length)];
    primaryHex = p[0];
    secondaryHex = p[1];
    trimHex = params.rank === 'S' ? '#FACC15' : p[2];
    headgear =
      params.rank === 'S'
        ? 'crown'
        : params.rank === 'A'
          ? 'horned_helm'
          : rng() > 0.45
            ? 'kettle_helm'
            : 'hair';
    shoulders =
      params.rank === 'A' || params.rank === 'S'
        ? 'spiked_pauldrons'
        : rng() > 0.4
          ? 'iron_pauldrons'
          : 'fur';
    if (rng() > 0.5 || isHighRank) cloakHex = '#7C2D12';
  } else if (params.classId === 'tank') {
    primaryHex = params.rank === 'S' ? '#E5E7EB' : '#475569';
    secondaryHex = '#1E293B';
    trimHex = params.rank === 'S' ? '#FACC15' : '#C89B3C';
    headgear = params.rank === 'S' ? 'crown' : 'greathelm';
    shoulders =
      params.rank === 'A' || params.rank === 'S'
        ? 'spiked_pauldrons'
        : 'iron_pauldrons';
    cloakHex = '#1E3A8A';
  } else if (params.classId === 'archer') {
    primaryHex = rng() > 0.5 ? '#1F4B3E' : '#3F4E2E';
    secondaryHex = '#2C251D';
    trimHex = '#D97706';
    headgear = rng() > 0.25 ? 'hood' : 'hair';
    shoulders = 'cloak';
    cloakHex = '#14532D';
  } else if (params.classId === 'mage') {
    const el = getElementById(elementId);
    if (elementId === 'light') {
      primaryHex = '#FEF9C3';
      secondaryHex = '#FDE047';
      trimHex = '#FACC15';
      cloakHex = '#FEF08A';
      headgear = 'circlet';
      shoulders = 'crystals';
    } else if (elementId === 'darkness') {
      primaryHex = '#1E1B4B';
      secondaryHex = '#0F0A22';
      trimHex = '#C026D3';
      cloakHex = '#4C1D95';
      headgear = params.rank === 'S' ? 'crown' : 'wizard_hat';
      shoulders = 'crystals';
    } else {
      primaryHex = el?.hex ?? '#4C1D95';
      secondaryHex = '#1A1D2B';
      trimHex = el?.glowHex ?? '#FBBF24';
      cloakHex = el?.hex ?? '#3B1D7A';
      headgear = rng() > 0.25 ? 'wizard_hat' : 'circlet';
      shoulders = isHighRank ? 'crystals' : 'cloak';
    }
  }

  return {
    id: params.id,
    classId: params.classId,
    className: cls.name,
    rank: params.rank,
    level,
    personalityId: personality.id,
    elementId,
    potentialId,
    spells,
    maxHp,
    dmg,
    moveSpeed,
    range: cls.range,
    atkSpd,
    goldDrop,
    xpReward,
    modelScale: rankScale.modelScale,
    partyId: params.partyId ?? null,
    wardrobe: {
      skinHex,
      hairHex,
      primaryHex,
      secondaryHex,
      trimHex,
      cloakHex,
      headgear,
      shoulders,
      weaponName,
      shieldName,
    },
  };
}

// ===========================================================================
// FAIR WAVE PROGRESSION & DYNAMIC WAVE INTEL BLUEPRINTS
// ===========================================================================
export interface WaveSpawnGroup {
  classId: AdventurerClassId;
  rank: DungeonRank;
  count: number;
  minLevel: number;
  maxLevel: number;
  isParty: boolean;
  staggerSec: number;
}

export interface WaveBlueprint {
  wave: number;
  title: string;
  subtitle: string;
  groups: WaveSpawnGroup[];
  totalFoes: number;
  estimatedGold: number;
  trophyRank: DungeonRank | null;
}

export function getWaveBlueprint(wave: number, endlessMode = false): WaveBlueprint {
  const w = Math.max(1, Math.floor(wave));

  if (w === 1) {
    return {
      wave: 1,
      title: 'Rank E Scouts',
      subtitle: 'Solo Scouts • Staggered 5.2s apart (+25% Early Gold)',
      groups: [
        { classId: 'fighter', rank: 'E', count: 2, minLevel: 1, maxLevel: 2, isParty: false, staggerSec: 5.2 },
      ],
      totalFoes: 2,
      estimatedGold: 64,
      trophyRank: null,
    };
  }

  if (w === 2) {
    return {
      wave: 2,
      title: 'Scout Vanguard',
      subtitle: 'Solo Fighters & Ranged Archer • Staggered 5.2s apart',
      groups: [
        { classId: 'fighter', rank: 'E', count: 2, minLevel: 2, maxLevel: 4, isParty: false, staggerSec: 5.2 },
        { classId: 'archer', rank: 'E', count: 1, minLevel: 3, maxLevel: 4, isParty: false, staggerSec: 5.2 },
      ],
      totalFoes: 3,
      estimatedGold: 98,
      trophyRank: null,
    };
  }

  if (w === 3) {
    return {
      wave: 3,
      title: 'First Adventurer Party',
      subtitle: '3-Hero Party • Staggered 5.2s • Tank, Fighter & Mage!',
      groups: [
        { classId: 'tank', rank: 'E', count: 1, minLevel: 4, maxLevel: 5, isParty: true, staggerSec: 5.2 },
        { classId: 'fighter', rank: 'E', count: 1, minLevel: 4, maxLevel: 5, isParty: true, staggerSec: 5.2 },
        { classId: 'mage', rank: 'E', count: 1, minLevel: 5, maxLevel: 6, isParty: true, staggerSec: 5.2 },
      ],
      totalFoes: 3,
      estimatedGold: 108,
      trophyRank: null,
    };
  }

  if (w === 4) {
    return {
      wave: 4,
      title: 'First Rank D Challenger',
      subtitle: 'Awards Rank D Trophy! Escorted by 2 Rank E Scouts',
      groups: [
        { classId: 'fighter', rank: 'D', count: 1, minLevel: 15, maxLevel: 15, isParty: false, staggerSec: 3.4 },
        { classId: 'archer', rank: 'E', count: 1, minLevel: 6, maxLevel: 8, isParty: false, staggerSec: 3.2 },
        { classId: 'fighter', rank: 'E', count: 1, minLevel: 6, maxLevel: 8, isParty: false, staggerSec: 3.2 },
      ],
      totalFoes: 3,
      estimatedGold: 132,
      trophyRank: 'D',
    };
  }

  if (w <= 7) {
    const lvD = 15 + (w - 4) * 3;
    return {
      wave: w,
      title: `Rank D Expedition`,
      subtitle: 'Mixed Rank E/D Solo & 3-Hero Party',
      groups: [
        { classId: 'tank', rank: 'D', count: 1, minLevel: lvD, maxLevel: lvD + 2, isParty: true, staggerSec: 1.5 },
        { classId: 'fighter', rank: 'D', count: 1, minLevel: lvD, maxLevel: lvD + 2, isParty: true, staggerSec: 1.3 },
        { classId: 'mage', rank: 'D', count: 1, minLevel: lvD + 1, maxLevel: lvD + 3, isParty: true, staggerSec: 1.3 },
        { classId: 'archer', rank: 'E', count: w >= 6 ? 2 : 1, minLevel: 10, maxLevel: 13, isParty: false, staggerSec: 2.8 },
      ],
      totalFoes: w >= 6 ? 5 : 4,
      estimatedGold: w === 5 ? 206 : 165 + (w - 5) * 35,
      trophyRank: 'D',
    };
  }

  // Step 9: Wave 27+ Escalating Endless Overlord Guild Expeditions!
  if (endlessMode && w >= 27) {
    const endlessIdx = w - 26;
    const isBossWave = endlessIdx % 3 === 0;
    const rankSMinLv = Math.min(99, 92 + Math.floor(endlessIdx * 1.2));
    const rankAMinLv = Math.min(89, 78 + endlessIdx);
    const groups: WaveSpawnGroup[] = [
      { classId: 'tank', rank: 'S', count: 1, minLevel: rankSMinLv, maxLevel: 100, isParty: true, staggerSec: 1.2 },
      { classId: 'fighter', rank: 'S', count: isBossWave ? 2 : 1, minLevel: rankSMinLv, maxLevel: 100, isParty: true, staggerSec: 1.1 },
      { classId: 'mage', rank: 'S', count: isBossWave ? 2 : 1, minLevel: rankSMinLv, maxLevel: 100, isParty: true, staggerSec: 1.1 },
      { classId: 'archer', rank: 'A', count: 1, minLevel: rankAMinLv, maxLevel: Math.min(89, rankAMinLv + 3), isParty: true, staggerSec: 1.1 },
    ];
    if (endlessIdx >= 4) {
      groups.push({
        classId: 'fighter',
        rank: 'A',
        count: 1,
        minLevel: rankAMinLv,
        maxLevel: Math.min(89, rankAMinLv + 3),
        isParty: false,
        staggerSec: 1.4,
      });
    }
    const totalFoes = groups.reduce((acc, g) => acc + g.count, 0);
    const avgS = (ADVENTURER_RANK_SCALES.S.goldMin + ADVENTURER_RANK_SCALES.S.goldMax) / 2;
    const avgA = (ADVENTURER_RANK_SCALES.A.goldMin + ADVENTURER_RANK_SCALES.A.goldMax) / 2;
    const baseGold = groups.reduce(
      (acc, g) => acc + g.count * (g.rank === 'S' ? avgS : avgA),
      0,
    );
    return {
      wave: w,
      title: isBossWave
        ? `★ Endless Boss Expedition #${Math.floor(endlessIdx / 3)}`
        : `★ Endless Guild Expedition #${endlessIdx}`,
      subtitle: isBossWave
        ? `Boss Wave • Rank S Grand Champions + 12% Ultra-Rare Mages (+25% Gold)`
        : `Coordinated Rank A & S Champions • Boosted Ultra-Rare & S-Loot (+25% Gold)`,
      groups,
      totalFoes,
      estimatedGold: Math.round(baseGold * 1.25),
      trophyRank: 'S',
    };
  }

  // Wave 8+: Smooth progression across Rank C (8+), Rank B (13+), Rank A (19+), Rank S (26+)
  let mainRank: DungeonRank = 'C';
  let minLv = 30 + (w - 8) * 3;
  if (w >= 26) {
    mainRank = 'S';
    minLv = Math.min(98, 90 + (w - 26) * 2);
  } else if (w >= 19) {
    mainRank = 'A';
    minLv = Math.min(87, 70 + (w - 19) * 3);
  } else if (w >= 13) {
    mainRank = 'B';
    minLv = Math.min(67, 50 + (w - 13) * 3);
  } else {
    minLv = Math.min(47, 30 + (w - 8) * 4);
  }
  const maxLv = Math.min(100, minLv + 2);
  const rankScale = ADVENTURER_RANK_SCALES[mainRank];
  const groups: WaveSpawnGroup[] = [
    { classId: 'tank', rank: mainRank, count: 1, minLevel: minLv, maxLevel: maxLv, isParty: true, staggerSec: 1.3 },
    { classId: 'fighter', rank: mainRank, count: 1, minLevel: minLv, maxLevel: maxLv, isParty: true, staggerSec: 1.2 },
    { classId: 'archer', rank: mainRank, count: 1, minLevel: minLv, maxLevel: maxLv, isParty: true, staggerSec: 1.2 },
    { classId: 'mage', rank: mainRank, count: 1, minLevel: minLv, maxLevel: maxLv, isParty: true, staggerSec: 1.2 },
  ];
  return {
    wave: w,
    title: `Rank ${mainRank} Warband`,
    subtitle: `Full 4-Hero Party • Tank Vanguard + Elemental Mage`,
    groups,
    totalFoes: 4,
    estimatedGold: Math.round(4 * ((rankScale.goldMin + rankScale.goldMax) / 2)),
    trophyRank: mainRank,
  };
}

// ===========================================================================
// MONSTER XP & LEVELING ENGINE (Lv 1 -> Lv 100)
// ===========================================================================
export function xpNeededForLevel(level: number): number {
  return Math.round(35 + (level - 1) * 22 + Math.pow(Math.max(0, level - 1), 1.35) * 6);
}

export function applyMonsterXp(
  monster: PlacedMonster,
  gainedXp: number,
): { updated: PlacedMonster; leveledUp: boolean; levelsGained: number } {
  if (gainedXp <= 0 || monster.level >= 100) {
    return { updated: monster, leveledUp: false, levelsGained: 0 };
  }

  let level = monster.level;
  let xp = (monster.xp ?? 0) + Math.round(gainedXp);
  let maxHp = monster.maxHp;
  let hp = monster.hp;
  let dmg = monster.dmg;
  let might = monster.might;
  let levelsGained = 0;

  while (level < 100 && xp >= xpNeededForLevel(level)) {
    xp -= xpNeededForLevel(level);
    level += 1;
    levelsGained += 1;
    const prevMax = maxHp;
    maxHp = Math.max(prevMax + 4, Math.round(maxHp * 1.08));
    hp = Math.min(maxHp, hp + (maxHp - prevMax) + Math.round(maxHp * 0.12));
    dmg = Math.max(dmg + 1, Math.round(dmg * 1.07));
    might = Math.round(might + 14 + level * 1.4);
  }

  return {
    updated: {
      ...monster,
      level,
      xp,
      xpToNext: xpNeededForLevel(level),
      maxHp,
      hp,
      dmg,
      might,
    },
    leveledUp: levelsGained > 0,
    levelsGained,
  };
}
