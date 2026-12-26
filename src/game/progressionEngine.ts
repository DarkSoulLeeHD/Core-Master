import {
  RANK_ORDER,
  getRankIndex,
  isRankUnlocked,
  type DungeonRank,
} from './shopCatalog';
import type { AdventurerProfile } from './adventurerCatalog';
import type { PlacedMonster } from './dungeonState';

export type TrophyRank = 'D' | 'C' | 'B' | 'A' | 'S';

export type TrophyCounts = Record<TrophyRank, number>;

export function createEmptyTrophyCounts(): TrophyCounts {
  return { D: 0, C: 0, B: 0, A: 0, S: 0 };
}

export interface RankTrialDef {
  rank: TrophyRank;
  title: string;
  requiredMight: number;
  goldTribute: number;
  trophyRank: TrophyRank;
  trophiesRequired: number;
  accentHex: string;
  unlocks: readonly string[];
}

export const RANK_TRIALS: readonly RankTrialDef[] = [
  {
    rank: 'D',
    title: 'Notorious Lair',
    requiredMight: 350,
    goldTribute: 200,
    trophyRank: 'D',
    trophiesRequired: 1,
    accentHex: '#4ADE80',
    unlocks: [
      'Monster Evolution (Stage 2 at Lv 10)',
      'Deep Crystal Caverns & Cursed Catacombs Theme',
      'Dire Wolf Pup & Ember Imp (Magic)',
      'Sticky Tar Pit & Dart Wall Traps',
      'Dark Rally DM Spell & Core Lv 3',
    ],
  },
  {
    rank: 'C',
    title: 'Feared Stronghold',
    requiredMight: 1100,
    goldTribute: 550,
    trophyRank: 'C',
    trophiesRequired: 2,
    accentHex: '#38BDF8',
    unlocks: [
      'Dungeon Prison Cells & Live Capture Workforce',
      'Monster Evolution Stages 3 & 4 (Lv 22 / Lv 36)',
      'Orc Grunt & Stone Golem Core',
      'Flame Jet, Frost Rune & Barbed Iron Wall',
      'Trap Overcharge DM Spell & Core Lv 4',
    ],
  },
  {
    rank: 'B',
    title: 'Cursed Fortress',
    requiredMight: 2800,
    goldTribute: 1300,
    trophyRank: 'B',
    trophiesRequired: 2,
    accentHex: '#A855F7',
    unlocks: [
      'Dark Thrall Conversion (Recruit Captured Heroes!)',
      'Monster Evolution Stage 5 (Lv 52 Warplate)',
      'Shadow Wraith (Magic Assassin)',
      'Void Sawblade & Soul Banner Aura Prop',
      'Labyrinthine Chasm, Magma Forge Theme & Core Lv 5',
    ],
  },
  {
    rank: 'A',
    title: 'Abyssal Dominion',
    requiredMight: 6500,
    goldTribute: 2800,
    trophyRank: 'A',
    trophiesRequired: 2,
    accentHex: '#F97316',
    unlocks: [
      'Elemental Infusion Altar (5% Light / 5% Darkness)',
      'Monster Evolution Stage 6 (Lv 70) & Draconic Line',
      'Gargoyle Hatchling (Evolves into Overlord Dragon)',
      'Abyssal Citadel Theme & Core Lv 6',
      'Void Rift DM Ultimate Spell',
    ],
  },
  {
    rank: 'S',
    title: 'Mythic Overlord',
    requiredMight: 14000,
    goldTribute: 6000,
    trophyRank: 'S',
    trophiesRequired: 1,
    accentHex: '#FACC15',
    unlocks: [
      'Overlord Sovereignty & Golden Crown on 3D DM',
      'Stage 7 Mythic Sovereign Evolutions (Lv 90)',
      'Dread Overlord Dragon Final Form (Lv 85)',
      'Grand Abyssal Hollow Cavern Expansion',
      'Endless Overlord Mastery Mode',
    ],
  },
] as const;

export const RANK_E_OVERVIEW = {
  rank: 'E' as DungeonRank,
  title: 'Fledgling Crypt',
  accentHex: '#9CA3AF',
  unlocks: [
    'Starter Winding Obsidian Cavern (11×13) & Dungeon Core Lv 1–2',
    'Goblin, Skeleton Footman, Cave Slime & Cave Spiderling Families',
    'Floor Spikes Trap, Stone Wall & Torch Brazier (+10% DMG Aura)',
    'Shadow Bolt DM Spell & Loot Vault E–S Gear Collection',
    'Complete Rank D Trials to awaken Stage 2 Monster Evolutions!',
  ],
} as const;

export const RANK_TITLES: Record<DungeonRank, string> = {
  E: 'Fledgling Crypt',
  D: 'Notorious Lair',
  C: 'Feared Stronghold',
  B: 'Cursed Fortress',
  A: 'Abyssal Dominion',
  S: 'Mythic Overlord',
};

export function getNextDungeonRank(rank: DungeonRank): TrophyRank | null {
  const idx = getRankIndex(rank);
  if (idx < 0 || idx >= RANK_ORDER.length - 1) return null;
  return RANK_ORDER[idx + 1] as TrophyRank;
}

export function getRankTrialDef(rank: TrophyRank): RankTrialDef {
  return RANK_TRIALS.find((t) => t.rank === rank) ?? RANK_TRIALS[0];
}

export interface RankTrialEvaluation {
  targetRank: TrophyRank;
  trial: RankTrialDef;
  currentMight: number;
  currentGold: number;
  currentTrophies: number;
  mightMet: boolean;
  goldMet: boolean;
  trophiesMet: boolean;
  allMet: boolean;
}

export function evaluateNextRankTrial(params: {
  currentRank: DungeonRank;
  totalMight: number;
  gold: number;
  trophies: TrophyCounts;
}): RankTrialEvaluation | null {
  const nextRank = getNextDungeonRank(params.currentRank);
  if (!nextRank) return null;
  const trial = getRankTrialDef(nextRank);
  const currentTrophies = params.trophies[trial.trophyRank] ?? 0;
  const mightMet = params.totalMight >= trial.requiredMight;
  const goldMet = params.gold >= trial.goldTribute;
  const trophiesMet = currentTrophies >= trial.trophiesRequired;
  return {
    targetRank: nextRank,
    trial,
    currentMight: params.totalMight,
    currentGold: params.gold,
    currentTrophies,
    mightMet,
    goldMet,
    trophiesMet,
    allMet: mightMet && goldMet && trophiesMet,
  };
}

export function addTrophiesToCounts(
  counts: TrophyCounts,
  earned: readonly DungeonRank[],
): TrophyCounts {
  const next: TrophyCounts = { ...counts };
  for (const r of earned) {
    if (r === 'D' || r === 'C' || r === 'B' || r === 'A' || r === 'S') {
      next[r] = (next[r] ?? 0) + 1;
    }
  }
  return next;
}

// ===========================================================================
// PART D: ADVENTURER CAPTURE PRISON, WORKFORCE & DARK THRALL CONVERSION
// ===========================================================================
export const MAX_PRISON_CELLS = 3;
export const PRISON_CELL_COST = 180;
export const PRISON_UNLOCK_RANK: DungeonRank = 'C';
export const THRALL_UNLOCK_RANK: DungeonRank = 'B';

export type WorkforceJobId = 'miner' | 'tinkerer' | 'siphoner';

export interface CapturedPrisoner {
  id: string;
  cellStructureId: string;
  profile: AdventurerProfile;
  job: WorkforceJobId;
  capturedAt: number;
}

export const MINER_GOLD_BY_RANK: Record<DungeonRank, number> = {
  E: 25,
  D: 50,
  C: 90,
  B: 145,
  A: 210,
  S: 320,
};

export const RANSOM_GOLD_BY_RANK: Record<DungeonRank, number> = {
  E: 40,
  D: 85,
  C: 150,
  B: 240,
  A: 340,
  S: 450,
};

export const THRALL_COST_BY_RANK: Record<DungeonRank, number> = {
  E: 120,
  D: 200,
  C: 340,
  B: 520,
  A: 720,
  S: 900,
};

export function getPrisonerTrapBonusPct(rank: DungeonRank): number {
  return rank === 'B' || rank === 'A' || rank === 'S' ? 0.12 : 0.08;
}

export function getPrisonerSiphonCdPct(rank: DungeonRank): number {
  return rank === 'B' || rank === 'A' || rank === 'S' ? 0.12 : 0.08;
}

export interface WorkforceBonuses {
  minerGoldPerWave: number;
  trapDamageBonusPct: number; // e.g., 0.08 = +8%
  dmCooldownReductionPct: number; // e.g., 0.12 = -12%
  minerCount: number;
  tinkererCount: number;
  siphonerCount: number;
}

export function computeWorkforceBonuses(
  prisoners: readonly CapturedPrisoner[],
): WorkforceBonuses {
  let minerGoldPerWave = 0;
  let trapDamageBonusPct = 0;
  let dmCooldownReductionPct = 0;
  let minerCount = 0;
  let tinkererCount = 0;
  let siphonerCount = 0;

  for (const p of prisoners) {
    if (p.job === 'miner') {
      minerCount += 1;
      minerGoldPerWave += MINER_GOLD_BY_RANK[p.profile.rank];
    } else if (p.job === 'tinkerer') {
      tinkererCount += 1;
      trapDamageBonusPct += getPrisonerTrapBonusPct(p.profile.rank);
    } else if (p.job === 'siphoner' && p.profile.classId === 'mage') {
      siphonerCount += 1;
      dmCooldownReductionPct += getPrisonerSiphonCdPct(p.profile.rank);
    }
  }

  return {
    minerGoldPerWave,
    trapDamageBonusPct: Math.round(trapDamageBonusPct * 1000) / 1000,
    dmCooldownReductionPct: Math.min(
      0.45,
      Math.round(dmCooldownReductionPct * 1000) / 1000,
    ),
    minerCount,
    tinkererCount,
    siphonerCount,
  };
}

export function canAssignPrisonerJob(
  prisoner: CapturedPrisoner,
  job: WorkforceJobId,
): boolean {
  if (job === 'siphoner') {
    return prisoner.profile.classId === 'mage';
  }
  return true;
}

export function canConvertToThrall(params: {
  dungeonRank: DungeonRank;
  gold: number;
  prisoner: CapturedPrisoner;
  currentMonsterCount: number;
  monsterCap: number;
}): { ok: boolean; cost: number; reason?: 'rank' | 'gold' | 'cap' } {
  const cost = THRALL_COST_BY_RANK[params.prisoner.profile.rank];
  if (!isRankUnlocked(params.dungeonRank, THRALL_UNLOCK_RANK)) {
    return { ok: false, cost, reason: 'rank' };
  }
  if (params.currentMonsterCount >= params.monsterCap) {
    return { ok: false, cost, reason: 'cap' };
  }
  if (params.gold < cost) {
    return { ok: false, cost, reason: 'gold' };
  }
  return { ok: true, cost };
}

/**
 * Converts a captured Adventurer into a loyal Shadow-Touched Thrall Defender
 * retaining their exact Rank, Level, Class, Weapon, Personality & 7-Element Spells!
 */
export function convertPrisonerToThrall(
  prisoner: CapturedPrisoner,
  col: number,
  row: number,
  entityId: string,
): PlacedMonster {
  const prof = prisoner.profile;
  // Compute organic Might reflecting the Thrall's Rank, Level, HP & DMG
  const rankMightBase: Record<DungeonRank, number> = {
    E: 110,
    D: 210,
    C: 390,
    B: 680,
    A: 1150,
    S: 1950,
  };
  const might = Math.round(
    rankMightBase[prof.rank] + prof.maxHp * 0.45 + prof.dmg * 3.2,
  );

  // Map adventurer personality cleanly to an equivalent monster personality trait
  const personalityMap: Record<AdventurerProfile['personalityId'], PlacedMonster['personalityId']> = {
    brave: 'stalwart',
    cautious: 'survivalist',
    arrogant: 'ferocious',
    tactical: 'cunning',
    reckless: 'reckless',
    protective: 'devoted',
    treasure_hunter: 'greedy',
    scholarly: 'arcane_minded',
  };

  return {
    id: entityId,
    monsterId: prof.classId === 'mage' ? 'shadow_wraith' : 'skeleton_footman',
    name: `Shadow ${prof.className}`,
    col,
    row,
    level: prof.level,
    xp: 0,
    xpToNext: Math.round(35 + (prof.level - 1) * 22 + Math.pow(Math.max(0, prof.level - 1), 1.35) * 6),
    stage: 1,
    personalityId: personalityMap[prof.personalityId] ?? 'devoted',
    elementId: prof.elementId,
    wardrobe: {
      clothHex: '#181426',
      trimHex: '#E879F9',
      hasHelmCap: true,
      hasShoulderBand: true,
      weaponVariant: 2,
    },
    maxHp: prof.maxHp,
    hp: prof.maxHp,
    dmg: prof.dmg,
    atkSpd: prof.atkSpd,
    range: prof.range,
    might,
    cost: THRALL_COST_BY_RANK[prof.rank],
    placedAt: Date.now(),
    isThrall: true,
    thrallProfile: prof,
  };
}
