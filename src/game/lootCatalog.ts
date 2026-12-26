import {
  getElementById,
  getRankIndex,
  getWallCatalogItem,
  rollMagicElement,
  type DungeonRank,
  type MagicElementId,
  type WallItemId,
} from './shopCatalog';
import type { AdventurerClassId, AdventurerProfile } from './adventurerCatalog';
import type { PlacedMonster, PlacedStructure } from './dungeonState';

export type LootCategoryId =
  | 'swords'
  | 'heavy'
  | 'shields'
  | 'ranged'
  | 'magic'
  | 'relics';

export type LootSlotGroup = 'weapon' | 'item';

export type LootTemplateId =
  // Swords (5)
  | 'shortsword'
  | 'broadsword'
  | 'greatsword'
  | 'curved_scimitar'
  | 'runeblade'
  // Heavy & Polearms (4)
  | 'battle_axe'
  | 'warhammer'
  | 'iron_halberd'
  | 'spiked_flail'
  // Tank Shields & Armor (4)
  | 'wooden_buckler'
  | 'steel_kite_shield'
  | 'iron_tower_shield'
  | 'obsidian_aegis'
  // Ranged (4)
  | 'hunting_shortbow'
  | 'elven_longbow'
  | 'heavy_crossbow'
  | 'twin_throwing_daggers'
  // Magic Implements (4)
  | 'gnarled_wand'
  | 'crystal_staff'
  | 'arcane_grimoire'
  | 'runic_scepter'
  // General Relic Items (4)
  | 'iron_signet_ring'
  | 'shadow_cloak_clasp'
  | 'vampiric_fang_amulet'
  | 'overlord_gem_relic';

export interface LootTemplateDef {
  id: LootTemplateId;
  name: string;
  category: LootCategoryId;
  slotGroup: LootSlotGroup;
  sourceClass: AdventurerClassId | 'any';
  primaryStat: 'dmg' | 'hp' | 'atkSpd' | 'all';
  baseDmgPct?: number;
  baseHpPct?: number;
  baseAtkSpdPct?: number;
  bonusRange?: number;
  critChance?: number;
  cleaveCount?: number;
  armorShredPct?: number;
  ignoreShield?: boolean;
  dodgeChance?: number;
  drPct?: number;
  reflectPct?: number;
  lifestealPct?: number;
  regenPerSec?: number;
  cooldownReducePct?: number;
  rollsElement?: boolean;
  perkSummary: string;
  visualShape:
    | 'sword'
    | 'greatsword'
    | 'axe'
    | 'hammer'
    | 'halberd'
    | 'flail'
    | 'shield'
    | 'bow'
    | 'crossbow'
    | 'daggers'
    | 'wand'
    | 'staff'
    | 'grimoire'
    | 'scepter'
    | 'ring'
    | 'clasp'
    | 'amulet'
    | 'gem';
}

export interface LootRankSpec {
  rank: DungeonRank;
  prefix: string;
  hex: string;
  baseSellGold: number;
  primaryBoostPct: number; // e.g. 0.15 = +15%
  beamHeightTiles: number;
  mightBonusBase: number;
  auraDescription: string;
}

export const LOOT_RANK_SPECS: Record<DungeonRank, LootRankSpec> = {
  E: {
    rank: 'E',
    prefix: 'Crude',
    hex: '#9CA3AF',
    baseSellGold: 28,
    primaryBoostPct: 0.15,
    beamHeightTiles: 0,
    mightBonusBase: 22,
    auraDescription: 'Matte starter weapon tint',
  },
  D: {
    rank: 'D',
    prefix: 'Forged',
    hex: '#4ADE80',
    baseSellGold: 65,
    primaryBoostPct: 0.3,
    beamHeightTiles: 0.45,
    mightBonusBase: 48,
    auraDescription: 'Clean polished steel sheen',
  },
  C: {
    rank: 'C',
    prefix: 'Runic',
    hex: '#38BDF8',
    baseSellGold: 150,
    primaryBoostPct: 0.5,
    beamHeightTiles: 1.2,
    mightBonusBase: 85,
    auraDescription: 'Subtle glowing cyan weapon edge',
  },
  B: {
    rank: 'B',
    prefix: 'Masterwork',
    hex: '#A855F7',
    baseSellGold: 340,
    primaryBoostPct: 0.8,
    beamHeightTiles: 1.8,
    mightBonusBase: 145,
    auraDescription: 'Glowing violet weapon + subtle floor ring',
  },
  A: {
    rank: 'A',
    prefix: 'Relic',
    hex: '#F97316',
    baseSellGold: 750,
    primaryBoostPct: 1.2,
    beamHeightTiles: 2.6,
    mightBonusBase: 240,
    auraDescription: 'Blazing orange weapon + pulsing orange aura',
  },
  S: {
    rank: 'S',
    prefix: 'Mythic',
    hex: '#FACC15',
    baseSellGold: 1750,
    primaryBoostPct: 1.85,
    beamHeightTiles: 4.0,
    mightBonusBase: 420,
    auraDescription: 'Radiant golden mythic weapon + crown shimmer aura',
  },
};

export const LOOT_TEMPLATES: readonly LootTemplateDef[] = [
  // SWORDS (5)
  {
    id: 'shortsword',
    name: 'Shortsword',
    category: 'swords',
    slotGroup: 'weapon',
    sourceClass: 'fighter',
    primaryStat: 'atkSpd',
    baseAtkSpdPct: 0.15,
    baseDmgPct: 0.08,
    perkSummary: '+15% Base Atk Spd + Rank Bonus',
    visualShape: 'sword',
  },
  {
    id: 'broadsword',
    name: 'Broadsword',
    category: 'swords',
    slotGroup: 'weapon',
    sourceClass: 'fighter',
    primaryStat: 'dmg',
    baseDmgPct: 0.15,
    perkSummary: '+15% Base DMG + Rank Bonus',
    visualShape: 'sword',
  },
  {
    id: 'greatsword',
    name: 'Greatsword',
    category: 'swords',
    slotGroup: 'weapon',
    sourceClass: 'fighter',
    primaryStat: 'dmg',
    baseDmgPct: 0.28,
    cleaveCount: 2,
    perkSummary: '+28% DMG & cleaves 2 nearby foes',
    visualShape: 'greatsword',
  },
  {
    id: 'curved_scimitar',
    name: 'Curved Scimitar',
    category: 'swords',
    slotGroup: 'weapon',
    sourceClass: 'fighter',
    primaryStat: 'dmg',
    baseDmgPct: 0.12,
    critChance: 0.2,
    perkSummary: '+20% Crit Chance + Rank Bonus',
    visualShape: 'sword',
  },
  {
    id: 'runeblade',
    name: 'Runeblade',
    category: 'swords',
    slotGroup: 'weapon',
    sourceClass: 'fighter',
    primaryStat: 'dmg',
    baseDmgPct: 0.18,
    rollsElement: true,
    perkSummary: '+18% DMG + Elemental Magic Strike',
    visualShape: 'greatsword',
  },

  // HEAVY & POLEARM WEAPONS (4)
  {
    id: 'battle_axe',
    name: 'Battle Axe',
    category: 'heavy',
    slotGroup: 'weapon',
    sourceClass: 'fighter',
    primaryStat: 'dmg',
    baseDmgPct: 0.26,
    perkSummary: '+26% Raw DMG + Rank Bonus',
    visualShape: 'axe',
  },
  {
    id: 'warhammer',
    name: 'Warhammer',
    category: 'heavy',
    slotGroup: 'weapon',
    sourceClass: 'fighter',
    primaryStat: 'dmg',
    baseDmgPct: 0.18,
    armorShredPct: 0.2,
    perkSummary: '+18% DMG & shreds 20% target Armor',
    visualShape: 'hammer',
  },
  {
    id: 'iron_halberd',
    name: 'Iron Halberd',
    category: 'heavy',
    slotGroup: 'weapon',
    sourceClass: 'fighter',
    primaryStat: 'dmg',
    baseDmgPct: 0.16,
    bonusRange: 0.7,
    perkSummary: '+16% DMG & +0.7 tile melee reach',
    visualShape: 'halberd',
  },
  {
    id: 'spiked_flail',
    name: 'Spiked Flail',
    category: 'heavy',
    slotGroup: 'weapon',
    sourceClass: 'fighter',
    primaryStat: 'dmg',
    baseDmgPct: 0.18,
    ignoreShield: true,
    perkSummary: '+18% DMG & ignores Tank shield reduction',
    visualShape: 'flail',
  },

  // TANK SHIELDS & ARMOR ITEMS (4)
  {
    id: 'wooden_buckler',
    name: 'Wooden Buckler',
    category: 'shields',
    slotGroup: 'weapon',
    sourceClass: 'tank',
    primaryStat: 'hp',
    baseHpPct: 0.15,
    dodgeChance: 0.08,
    perkSummary: '+15% Max HP & +8% Dodge',
    visualShape: 'shield',
  },
  {
    id: 'steel_kite_shield',
    name: 'Steel Kite Shield',
    category: 'shields',
    slotGroup: 'weapon',
    sourceClass: 'tank',
    primaryStat: 'hp',
    baseHpPct: 0.22,
    drPct: 0.12,
    perkSummary: '+22% Max HP & 12% DMG Reduction',
    visualShape: 'shield',
  },
  {
    id: 'iron_tower_shield',
    name: 'Iron Tower Shield',
    category: 'shields',
    slotGroup: 'weapon',
    sourceClass: 'tank',
    primaryStat: 'hp',
    baseHpPct: 0.32,
    drPct: 0.22,
    perkSummary: '+32% Max HP & 22% DMG Reduction',
    visualShape: 'shield',
  },
  {
    id: 'obsidian_aegis',
    name: 'Obsidian Aegis',
    category: 'shields',
    slotGroup: 'weapon',
    sourceClass: 'tank',
    primaryStat: 'hp',
    baseHpPct: 0.28,
    reflectPct: 0.18,
    perkSummary: '+28% Max HP & reflects 18% melee DMG',
    visualShape: 'shield',
  },

  // RANGED WEAPONS (4)
  {
    id: 'hunting_shortbow',
    name: 'Hunting Shortbow',
    category: 'ranged',
    slotGroup: 'weapon',
    sourceClass: 'archer',
    primaryStat: 'atkSpd',
    baseAtkSpdPct: 0.16,
    bonusRange: 0.5,
    perkSummary: '+16% Atk Spd + Rank Bonus',
    visualShape: 'bow',
  },
  {
    id: 'elven_longbow',
    name: 'Elven Longbow',
    category: 'ranged',
    slotGroup: 'weapon',
    sourceClass: 'archer',
    primaryStat: 'dmg',
    baseDmgPct: 0.18,
    bonusRange: 1.0,
    perkSummary: '+1.0 tile Range & +18% DMG',
    visualShape: 'bow',
  },
  {
    id: 'heavy_crossbow',
    name: 'Heavy Crossbow',
    category: 'ranged',
    slotGroup: 'weapon',
    sourceClass: 'archer',
    primaryStat: 'dmg',
    baseDmgPct: 0.26,
    armorShredPct: 0.25,
    bonusRange: 0.6,
    perkSummary: '+26% Armor-Piercing DMG',
    visualShape: 'crossbow',
  },
  {
    id: 'twin_throwing_daggers',
    name: 'Twin Throwing Daggers',
    category: 'ranged',
    slotGroup: 'weapon',
    sourceClass: 'archer',
    primaryStat: 'atkSpd',
    baseAtkSpdPct: 0.28,
    bonusRange: 0.4,
    perkSummary: '+28% Atk Spd rapid flurry',
    visualShape: 'daggers',
  },

  // MAGIC IMPLEMENTS (4)
  {
    id: 'gnarled_wand',
    name: 'Gnarled Wand',
    category: 'magic',
    slotGroup: 'weapon',
    sourceClass: 'mage',
    primaryStat: 'atkSpd',
    baseAtkSpdPct: 0.2,
    bonusRange: 0.5,
    perkSummary: '+20% Cast & Atk Spd',
    visualShape: 'wand',
  },
  {
    id: 'crystal_staff',
    name: 'Crystal Staff',
    category: 'magic',
    slotGroup: 'weapon',
    sourceClass: 'mage',
    primaryStat: 'dmg',
    baseDmgPct: 0.25,
    bonusRange: 0.7,
    perkSummary: '+25% Magic & Attack DMG',
    visualShape: 'staff',
  },
  {
    id: 'arcane_grimoire',
    name: 'Arcane Grimoire',
    category: 'magic',
    slotGroup: 'weapon',
    sourceClass: 'mage',
    primaryStat: 'dmg',
    baseDmgPct: 0.15,
    baseAtkSpdPct: 0.15,
    cooldownReducePct: 0.2,
    perkSummary: '-20% Skill Cooldowns + 15% DMG',
    visualShape: 'grimoire',
  },
  {
    id: 'runic_scepter',
    name: 'Runic Scepter',
    category: 'magic',
    slotGroup: 'weapon',
    sourceClass: 'mage',
    primaryStat: 'dmg',
    baseDmgPct: 0.32,
    regenPerSec: 6,
    perkSummary: '+32% DMG & +6 HP/s Regen',
    visualShape: 'scepter',
  },

  // GENERAL RELIC ITEMS (4)
  {
    id: 'iron_signet_ring',
    name: 'Iron Signet Ring',
    category: 'relics',
    slotGroup: 'item',
    sourceClass: 'any',
    primaryStat: 'all',
    baseHpPct: 0.12,
    baseDmgPct: 0.12,
    perkSummary: '+12% HP & +12% DMG',
    visualShape: 'ring',
  },
  {
    id: 'shadow_cloak_clasp',
    name: 'Shadow Cloak Clasp',
    category: 'relics',
    slotGroup: 'item',
    sourceClass: 'any',
    primaryStat: 'atkSpd',
    baseAtkSpdPct: 0.15,
    dodgeChance: 0.06,
    perkSummary: '+15% Move & Atk Spd',
    visualShape: 'clasp',
  },
  {
    id: 'vampiric_fang_amulet',
    name: 'Vampiric Fang Amulet',
    category: 'relics',
    slotGroup: 'item',
    sourceClass: 'any',
    primaryStat: 'dmg',
    baseDmgPct: 0.1,
    lifestealPct: 0.12,
    perkSummary: '+12% Lifesteal on hit',
    visualShape: 'amulet',
  },
  {
    id: 'overlord_gem_relic',
    name: 'Overlord Gem Relic',
    category: 'relics',
    slotGroup: 'item',
    sourceClass: 'any',
    primaryStat: 'all',
    baseHpPct: 0.15,
    baseDmgPct: 0.15,
    baseAtkSpdPct: 0.12,
    perkSummary: '+15% All Stats & Bonus Might',
    visualShape: 'gem',
  },
] as const;

export interface LootItem {
  id: string;
  templateId: LootTemplateId;
  name: string; // e.g. "Mythic Runeblade"
  baseName: string; // e.g. "Runeblade"
  rank: DungeonRank;
  category: LootCategoryId;
  slotGroup: LootSlotGroup;
  elementId: MagicElementId | null;
  infusedRare: 'light' | 'darkness' | null;
  baseSellGold: number;
  mightBonus: number;
  droppedAt: number;
}

export interface WorldLootDrop {
  id: string;
  item: LootItem;
  worldX: number;
  worldZ: number;
  spawnedAt: number;
  collected: boolean;
}

export interface BlackMarketDeal {
  category: LootCategoryId;
  categoryLabel: string;
  bonusPct: number;
  wavesRemaining: number;
}

const BLACK_MARKET_ROTATION: readonly { category: LootCategoryId; label: string }[] = [
  { category: 'swords', label: 'SWORDS' },
  { category: 'heavy', label: 'HEAVY WEAPONS' },
  { category: 'shields', label: 'SHIELDS & ARMOR' },
  { category: 'ranged', label: 'RANGED WEAPONS' },
  { category: 'magic', label: 'MAGIC IMPLEMENTS' },
  { category: 'relics', label: 'RELIC ITEMS' },
];

export function getLootTemplate(id: LootTemplateId): LootTemplateDef {
  return LOOT_TEMPLATES.find((t) => t.id === id) ?? LOOT_TEMPLATES[0];
}

export function getLootRankSpec(rank: DungeonRank): LootRankSpec {
  return LOOT_RANK_SPECS[rank] ?? LOOT_RANK_SPECS.E;
}

export function getBlackMarketDeal(wave: number): BlackMarketDeal {
  const safeWave = Math.max(1, Math.floor(wave));
  const blockIdx = Math.floor((safeWave - 1) / 2);
  const entry = BLACK_MARKET_ROTATION[blockIdx % BLACK_MARKET_ROTATION.length];
  const wavesRemaining = 2 - ((safeWave - 1) % 2);
  return {
    category: entry.category,
    categoryLabel: entry.label,
    bonusPct: 50,
    wavesRemaining,
  };
}

export function isBlackMarketHot(item: LootItem, deal: BlackMarketDeal): boolean {
  return item.category === deal.category;
}

export function computeLootSellValue(
  item: LootItem,
  deal?: BlackMarketDeal | null,
): number {
  const infusedMult = item.infusedRare ? 2.0 : 1.0;
  const dealMult = deal && isBlackMarketHot(item, deal) ? 1.5 : 1.0;
  return Math.round(item.baseSellGold * infusedMult * dealMult);
}

export function createLootItem(params: {
  id: string;
  templateId: LootTemplateId;
  rank: DungeonRank;
  elementId?: MagicElementId | null;
  infusedRare?: 'light' | 'darkness' | null;
  rng?: () => number;
}): LootItem {
  const rng = params.rng ?? Math.random;
  const tpl = getLootTemplate(params.templateId);
  const spec = getLootRankSpec(params.rank);
  const infusedRare = params.infusedRare ?? null;

  let elementId: MagicElementId | null = params.elementId ?? null;
  if (infusedRare) {
    elementId = infusedRare;
  } else if (tpl.rollsElement && !elementId) {
    elementId = rollMagicElement(rng).id;
  }

  const infuseLabel =
    infusedRare === 'light'
      ? 'Light-Infused '
      : infusedRare === 'darkness'
        ? 'Darkness-Infused '
        : '';

  const gemBonus = tpl.id === 'overlord_gem_relic' ? 1.35 : 1.0;
  const infusedMightMult = infusedRare ? 1.25 : 1.0;
  const mightBonus = Math.round(spec.mightBonusBase * gemBonus * infusedMightMult);

  return {
    id: params.id,
    templateId: tpl.id,
    name: `${infuseLabel}${spec.prefix} ${tpl.name}`,
    baseName: tpl.name,
    rank: params.rank,
    category: tpl.category,
    slotGroup: tpl.slotGroup,
    elementId,
    infusedRare,
    baseSellGold: spec.baseSellGold,
    mightBonus,
    droppedAt: Date.now(),
  };
}

const DROP_CHANCE_BY_RANK: Record<DungeonRank, number> = {
  E: 0.55,
  D: 0.65,
  C: 0.75,
  B: 0.85,
  A: 0.92,
  S: 1.0,
};

function rollLootRankForAdventurer(
  advRank: DungeonRank,
  rng: () => number,
): DungeonRank {
  const r = rng();
  switch (advRank) {
    case 'E':
      return r < 0.82 ? 'E' : 'D';
    case 'D':
      return r < 0.35 ? 'E' : r < 0.85 ? 'D' : 'C';
    case 'C':
      return r < 0.25 ? 'D' : r < 0.83 ? 'C' : 'B';
    case 'B':
      return r < 0.2 ? 'C' : r < 0.8 ? 'B' : 'A';
    case 'A':
      return r < 0.15 ? 'B' : r < 0.8 ? 'A' : 'S';
    case 'S':
      return r < 0.4 ? 'A' : 'S';
  }
}

function pickTemplateForAdventurer(
  profile: AdventurerProfile,
  rng: () => number,
): LootTemplateDef {
  // 25% chance to drop one of the 4 General Relic Items; 75% class-authentic weapon/shield!
  if (rng() < 0.25) {
    const relics = LOOT_TEMPLATES.filter((t) => t.slotGroup === 'item');
    return relics[Math.floor(rng() * relics.length)] ?? relics[0];
  }

  // Try matching the adventurer's actual weapon or shield name first!
  const matchName = (profile.wardrobe.weaponName || '').toLowerCase();
  const shieldName = (profile.wardrobe.shieldName || '').toLowerCase();
  const exact = LOOT_TEMPLATES.find(
    (t) =>
      t.name.toLowerCase() === matchName ||
      (shieldName && t.name.toLowerCase() === shieldName),
  );
  if (exact && rng() < 0.65) {
    return exact;
  }

  const classPool = LOOT_TEMPLATES.filter((t) => t.sourceClass === profile.classId);
  if (classPool.length > 0) {
    return classPool[Math.floor(rng() * classPool.length)] ?? classPool[0];
  }
  return LOOT_TEMPLATES[Math.floor(rng() * LOOT_TEMPLATES.length)] ?? LOOT_TEMPLATES[0];
}

let lootSeq = 1;

/**
 * Rolls a physical 3D E-S Weapon or Relic drop when an Adventurer falls!
 * Ultra-Rare Light/Darkness Mages ALWAYS guarantee (100%) an infused drop.
 */
export function rollAdventurerLootDrop(
  profile: AdventurerProfile,
  rng = Math.random,
): LootItem | null {
  const isUltraRareMage =
    profile.classId === 'mage' &&
    (profile.elementId === 'light' || profile.elementId === 'darkness');

  const dropChance = isUltraRareMage ? 1.0 : DROP_CHANCE_BY_RANK[profile.rank];
  if (rng() > dropChance) return null;

  const rank = rollLootRankForAdventurer(profile.rank, rng);
  const tpl = pickTemplateForAdventurer(profile, rng);
  const infusedRare: 'light' | 'darkness' | null = isUltraRareMage
    ? (profile.elementId as 'light' | 'darkness')
    : null;

  const elementId: MagicElementId | null = infusedRare
    ? infusedRare
    : tpl.rollsElement
      ? rollMagicElement(rng).id
      : profile.classId === 'mage' && tpl.category === 'magic'
        ? profile.elementId
        : null;

  return createLootItem({
    id: `loot-${Date.now()}-${lootSeq++}-${Math.floor(rng() * 10000)}`,
    templateId: tpl.id,
    rank,
    elementId,
    infusedRare,
    rng,
  });
}

export function sortLootVault(items: readonly LootItem[]): LootItem[] {
  return [...items].sort((a, b) => {
    const rankDiff = getRankIndex(b.rank) - getRankIndex(a.rank);
    if (rankDiff !== 0) return rankDiff;
    const infDiff = (b.infusedRare ? 1 : 0) - (a.infusedRare ? 1 : 0);
    if (infDiff !== 0) return infDiff;
    return b.droppedAt - a.droppedAt;
  });
}

export function formatLootStatLines(item: LootItem): string[] {
  const tpl = getLootTemplate(item.templateId);
  const spec = getLootRankSpec(item.rank);
  const rankPct = Math.round(spec.primaryBoostPct * 100);
  const lines: string[] = [];

  if (tpl.primaryStat === 'dmg') {
    const totalDmg = Math.round(((tpl.baseDmgPct ?? 0) + spec.primaryBoostPct) * 100);
    lines.push(`+${totalDmg}% Monster DMG (${tpl.perkSummary})`);
  } else if (tpl.primaryStat === 'hp') {
    const totalHp = Math.round(((tpl.baseHpPct ?? 0) + spec.primaryBoostPct) * 100);
    lines.push(`+${totalHp}% Monster Max HP (${tpl.perkSummary})`);
  } else if (tpl.primaryStat === 'atkSpd') {
    const totalSpd = Math.round(((tpl.baseAtkSpdPct ?? 0) + spec.primaryBoostPct * 0.45) * 100);
    const bonusDmg = Math.round(((tpl.baseDmgPct ?? 0) + spec.primaryBoostPct * 0.65) * 100);
    lines.push(`+${totalSpd}% Atk Spd & +${bonusDmg}% DMG`);
  } else {
    const allPct = Math.round(((tpl.baseDmgPct ?? 0.12) + spec.primaryBoostPct * 0.6) * 100);
    lines.push(`+${allPct}% HP & DMG (+${rankPct}% Rank Tier Scaling)`);
  }

  if (item.elementId) {
    const el = getElementById(item.elementId);
    if (el) {
      lines.push(
        item.infusedRare
          ? `Infused ${el.name} Strike (+25% Elemental Burst • 2× Sell Gold!)`
          : `${el.name} Elemental Strike on hit`,
      );
    }
  }
  lines.push(`Living Might Contribution: +${item.mightBonus}`);
  return lines;
}

// ===========================================================================
// UNIFIED MONSTER ACTIVE BUFF & GEAR STAT CALCULATOR
// Used identically by 3D Cavern Auras, Monster Inspector Card, Might & Raids!
// ===========================================================================
export interface MonsterBuffTag {
  id: string;
  icon: '🔥' | '🏴' | '⚡' | '⚔️' | '✦';
  label: string;
  detail: string;
  colorHex: string;
}

export interface MonsterEffectiveStats {
  baseMaxHp: number;
  effectiveMaxHp: number;
  baseDmg: number;
  effectiveDmg: number;
  baseAtkSpd: number;
  effectiveAtkSpd: number;
  baseRange: number;
  effectiveRange: number;
  baseMight: number;
  effectiveMight: number;
  gearMightBonus: number;
  auraDmgBonus: number;
  auraSpdBonus: number;
  auraRegenPerSec: number;
  critChance: number;
  cleaveCount: number;
  armorShredPct: number;
  ignoreShield: boolean;
  dodgeChance: number;
  drPct: number;
  reflectPct: number;
  lifestealPct: number;
  elementalStrikeElement: MagicElementId | null;
  elementalBonusMult: number;
  activeBuffs: MonsterBuffTag[];
  primaryAuraHex: string | null;
  hasTorchBuff: boolean;
  hasBannerBuff: boolean;
  hasRallyBuff: boolean;
  hasWarlordBuff: boolean;
  hasGearAura: boolean;
}

export function computeMonsterEffectiveStats(
  monster: PlacedMonster,
  structures: readonly PlacedStructure[],
  options?: {
    allMonsters?: readonly PlacedMonster[];
    rallyActive?: boolean;
  },
): MonsterEffectiveStats {
  let auraDmgBonus = 0;
  let auraSpdBonus = 0;
  let auraRegenPerSec = 0;
  let hasTorchBuff = false;
  let hasBannerBuff = false;
  let hasWarlordBuff = false;
  const hasRallyBuff = Boolean(options?.rallyActive);

  const activeBuffs: MonsterBuffTag[] = [];

  // 1. Check nearby Torch Brazier (+10% DMG within 2 tiles) & Soul Banner (+15% Spd & +5 HP/s within 2.5 tiles)
  for (const s of structures) {
    if (s.itemId !== 'torch_brazier' && s.itemId !== 'soul_banner') continue;
    const def = getWallCatalogItem(s.itemId as WallItemId);
    const dist = Math.hypot(monster.col - s.col, monster.row - s.row);
    if (dist <= def.auraRadiusTiles + 0.15) {
      if (s.itemId === 'torch_brazier' && !hasTorchBuff) {
        hasTorchBuff = true;
        auraDmgBonus += 0.1;
        activeBuffs.push({
          id: 'torch_brazier',
          icon: '🔥',
          label: 'Torch Brazier',
          detail: '+10% DMG',
          colorHex: '#F59E0B',
        });
      } else if (s.itemId === 'soul_banner' && !hasBannerBuff) {
        hasBannerBuff = true;
        auraSpdBonus += 0.15;
        auraRegenPerSec += 5;
        activeBuffs.push({
          id: 'soul_banner',
          icon: '🏴',
          label: 'Soul Banner',
          detail: '+15% Spd • +5 HP/s',
          colorHex: '#A855F7',
        });
      }
    }
  }

  // 2. Check nearby Goblin Warlord (Goblin Stage >= 3 Branch A within 2.5 tiles)
  if (options?.allMonsters) {
    const hasWarlord = options.allMonsters.some(
      (other) =>
        other.id !== monster.id &&
        other.monsterId === 'goblin' &&
        other.stage >= 3 &&
        other.evolutionBranch !== 'B' &&
        Math.hypot(other.col - monster.col, other.row - monster.row) <= 2.65,
    );
    if (hasWarlord) {
      hasWarlordBuff = true;
      auraDmgBonus += 0.12;
      activeBuffs.push({
        id: 'warlord_aura',
        icon: '⚔️',
        label: 'Warlord Aura',
        detail: '+12% DMG',
        colorHex: '#F97316',
      });
    }
  }

  // 3. Active Dark Rally DM Spell
  if (hasRallyBuff) {
    auraDmgBonus += 0.25;
    auraSpdBonus += 0.35;
    activeBuffs.push({
      id: 'dark_rally',
      icon: '⚡',
      label: 'Dark Rally',
      detail: '+25% DMG • +35% Spd',
      colorHex: '#FACC15',
    });
  }

  // 4. Equipped E-S Weapon / Relic Item!
  let gearHpMult = 1.0;
  let gearDmgMult = 1.0;
  let gearSpdMult = 1.0;
  let bonusRange = 0;
  let gearMightBonus = 0;
  let critChance = 0;
  let cleaveCount = 1;
  let armorShredPct = 0;
  let ignoreShield = false;
  let dodgeChance = 0;
  let drPct = 0;
  let reflectPct = 0;
  let lifestealPct = 0;
  let elementalStrikeElement: MagicElementId | null = null;
  let elementalBonusMult = 0;
  let hasGearAura = false;
  let gearColorHex: string | null = null;

  const eq = monster.equippedItem;
  if (eq) {
    const tpl = getLootTemplate(eq.templateId);
    const spec = getLootRankSpec(eq.rank);
    gearColorHex = spec.hex;
    hasGearAura = getRankIndex(eq.rank) >= 2; // Rank C+ glows visibly, B-S gets floor ring!

    if (tpl.primaryStat === 'dmg') {
      gearDmgMult += (tpl.baseDmgPct ?? 0) + spec.primaryBoostPct;
      if (tpl.baseHpPct) gearHpMult += tpl.baseHpPct;
      if (tpl.baseAtkSpdPct) gearSpdMult += tpl.baseAtkSpdPct;
    } else if (tpl.primaryStat === 'hp') {
      gearHpMult += (tpl.baseHpPct ?? 0) + spec.primaryBoostPct;
      if (tpl.baseDmgPct) gearDmgMult += tpl.baseDmgPct;
    } else if (tpl.primaryStat === 'atkSpd') {
      gearSpdMult += (tpl.baseAtkSpdPct ?? 0) + spec.primaryBoostPct * 0.45;
      gearDmgMult += (tpl.baseDmgPct ?? 0) + spec.primaryBoostPct * 0.65;
    } else {
      // 'all' relics boost HP, DMG & Atk Spd
      gearHpMult += (tpl.baseHpPct ?? 0.12) + spec.primaryBoostPct * 0.6;
      gearDmgMult += (tpl.baseDmgPct ?? 0.12) + spec.primaryBoostPct * 0.6;
      if (tpl.baseAtkSpdPct) gearSpdMult += tpl.baseAtkSpdPct + spec.primaryBoostPct * 0.2;
    }

    bonusRange = tpl.bonusRange ?? 0;
    critChance = tpl.critChance ?? 0;
    cleaveCount = tpl.cleaveCount ?? 1;
    armorShredPct = tpl.armorShredPct ?? 0;
    ignoreShield = Boolean(tpl.ignoreShield);
    dodgeChance = tpl.dodgeChance ?? 0;
    drPct = tpl.drPct ?? 0;
    reflectPct = tpl.reflectPct ?? 0;
    lifestealPct = tpl.lifestealPct ?? 0;
    if (tpl.regenPerSec) auraRegenPerSec += tpl.regenPerSec;

    if (eq.elementId) {
      elementalStrikeElement = eq.elementId;
      elementalBonusMult = eq.infusedRare ? 0.25 : 0.12;
    }

    gearMightBonus = eq.mightBonus;
    activeBuffs.push({
      id: `gear_${eq.id}`,
      icon: '⚔️',
      label: eq.name,
      detail: `Rank ${eq.rank} • +${eq.mightBonus} Might`,
      colorHex: spec.hex,
    });
  }

  const effectiveMaxHp = Math.round(monster.maxHp * gearHpMult);
  const effectiveDmg = Math.round(monster.dmg * gearDmgMult * (1 + auraDmgBonus));
  const effectiveAtkSpd =
    Math.round(monster.atkSpd * gearSpdMult * (1 + auraSpdBonus) * 100) / 100;
  const effectiveRange = Math.round((monster.range + bonusRange) * 10) / 10;
  const effectiveMight = monster.might + gearMightBonus;

  // Priority for 3D ground buff aura ring color:
  // Dark Rally / S-Rank Gear (#FACC15) > A-Rank Gear (#F97316) > Soul Banner (#A855F7) > Torch Brazier (#F59E0B) > B-Rank Gear (#A855F7)
  let primaryAuraHex: string | null = null;
  if (hasRallyBuff || (eq && eq.rank === 'S')) {
    primaryAuraHex = '#FACC15';
  } else if (eq && eq.rank === 'A') {
    primaryAuraHex = '#F97316';
  } else if (hasBannerBuff) {
    primaryAuraHex = '#A855F7';
  } else if (hasTorchBuff) {
    primaryAuraHex = '#F59E0B';
  } else if (hasWarlordBuff) {
    primaryAuraHex = '#F97316';
  } else if (eq && (eq.rank === 'B' || eq.rank === 'C')) {
    primaryAuraHex = gearColorHex;
  }

  return {
    baseMaxHp: monster.maxHp,
    effectiveMaxHp,
    baseDmg: monster.dmg,
    effectiveDmg,
    baseAtkSpd: monster.atkSpd,
    effectiveAtkSpd,
    baseRange: monster.range,
    effectiveRange,
    baseMight: monster.might,
    effectiveMight,
    gearMightBonus,
    auraDmgBonus,
    auraSpdBonus,
    auraRegenPerSec,
    critChance,
    cleaveCount,
    armorShredPct,
    ignoreShield,
    dodgeChance,
    drPct,
    reflectPct,
    lifestealPct,
    elementalStrikeElement,
    elementalBonusMult,
    activeBuffs,
    primaryAuraHex,
    hasTorchBuff,
    hasBannerBuff,
    hasRallyBuff,
    hasWarlordBuff,
    hasGearAura,
  };
}
