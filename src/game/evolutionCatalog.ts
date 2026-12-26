import {
  MAGIC_ELEMENTS,
  getElementById,
  isRankUnlocked,
  rollMagicElement,
  type DungeonRank,
  type MagicElementDef,
  type MagicElementId,
  type MonsterFamilyId,
} from './shopCatalog';
import type { PlacedMonster } from './dungeonState';

export type EvolutionBranchId = 'A' | 'B';

export interface EvolutionNodeDef {
  stage: number; // 2..7 (or 2..4 for Draconic)
  branch: EvolutionBranchId | null; // null = single-path family
  branchLabel?: string; // e.g., 'Melee Brawler', 'Elemental Magic'
  name: string;
  roleTitle: string;
  requiredLevel: number;
  requiredRank: DungeonRank;
  goldCost: number;
  statMult: number; // Applied to HP, DMG, and Might on evolution
  modelScaleMult: number; // Cumulative visual stature scale relative to Stage 1
  visualNote: string;
  traitSummary: string;
  rollsElement?: boolean;
  newRange?: number;
  isWerewolfBipedal?: boolean;
  hasIntimidationAura?: boolean; // Draconic Stage 4: -15% enemy DMG
  tankDrPct?: number; // Skeleton Tank line: up to 42% DR
  webSlowPct?: number; // Spider Web Trapper line: 40% slow
  reflectPct?: number; // Stone Golem line: 25% reflect
}

interface StageGate {
  stage: number;
  requiredLevel: number;
  requiredRank: DungeonRank;
  goldCost: number;
  statMult: number;
  modelScaleMult: number;
  visualNote: string;
}

export const STANDARD_EVOLUTION_GATES: readonly StageGate[] = [
  {
    stage: 2,
    requiredLevel: 10,
    requiredRank: 'D',
    goldCost: 120,
    statMult: 1.38,
    modelScaleMult: 1.1,
    visualNote: 'Bolder armor & larger silhouette',
  },
  {
    stage: 3,
    requiredLevel: 22,
    requiredRank: 'C',
    goldCost: 260,
    statMult: 1.4,
    modelScaleMult: 1.18,
    visualNote: 'Shoulder pauldrons, cloak & upgraded weapon',
  },
  {
    stage: 4,
    requiredLevel: 36,
    requiredRank: 'C',
    goldCost: 460,
    statMult: 1.42,
    modelScaleMult: 1.26,
    visualNote: 'Glowing weapon edges & elite war-helm',
  },
  {
    stage: 5,
    requiredLevel: 52,
    requiredRank: 'B',
    goldCost: 780,
    statMult: 1.45,
    modelScaleMult: 1.34,
    visualNote: 'Ornate dark-iron warplate & subtle floor aura',
  },
  {
    stage: 6,
    requiredLevel: 70,
    requiredRank: 'A',
    goldCost: 1350,
    statMult: 1.48,
    modelScaleMult: 1.42,
    visualNote: 'Spiked floating crest & pulsing sovereign aura',
  },
  {
    stage: 7,
    requiredLevel: 90,
    requiredRank: 'S',
    goldCost: 2400,
    statMult: 1.55,
    modelScaleMult: 1.52,
    visualNote: 'Mythic Sovereign crown, radiant halo & towering stature',
  },
] as const;

export const ELEMENTAL_INFUSION_COST = 350;
export const ELEMENTAL_INFUSION_RANK: DungeonRank = 'A';

function buildStandardLine(
  branch: EvolutionBranchId | null,
  branchLabel: string | undefined,
  names: readonly [string, string, string, string, string, string],
  roles: readonly [string, string, string, string, string, string],
  traits: readonly [string, string, string, string, string, string],
  overrides?: Partial<Record<number, Partial<EvolutionNodeDef>>>,
): EvolutionNodeDef[] {
  return STANDARD_EVOLUTION_GATES.map((g, idx) => ({
    stage: g.stage,
    branch,
    branchLabel,
    name: names[idx],
    roleTitle: roles[idx],
    requiredLevel: g.requiredLevel,
    requiredRank: g.requiredRank,
    goldCost: g.goldCost,
    statMult: g.statMult,
    modelScaleMult: g.modelScaleMult,
    visualNote: g.visualNote,
    traitSummary: traits[idx],
    ...(overrides?.[g.stage] ?? {}),
  }));
}

export interface FamilyEvolutionTree {
  familyId: MonsterFamilyId;
  maxStage: number;
  hasBranchAtStage2: boolean;
  singlePath?: EvolutionNodeDef[];
  branchA?: EvolutionNodeDef[];
  branchB?: EvolutionNodeDef[];
}

export const EVOLUTION_TREES: Record<MonsterFamilyId, FamilyEvolutionTree> = {
  goblin: {
    familyId: 'goblin',
    maxStage: 7,
    hasBranchAtStage2: true,
    branchA: buildStandardLine(
      'A',
      'Melee Warlord',
      [
        'Hobgoblin',
        'Hobgoblin Raider',
        'Hobgoblin Captain',
        'Crimson War-Brute',
        'Ironclad Goblin Chief',
        'Goblin Warlord Sovereign',
      ],
      [
        'Melee Bruiser',
        'Raider Vanguard',
        'Iron Captain',
        'Crimson Berserker',
        'War-Chief',
        'Mythic Warlord',
      ],
      [
        'Heavier blade & war-leather',
        'Spiked shoulder plates & cleave strike',
        'Glowing battleaxe & war-helm',
        'Dark-iron plate & battle aura',
        'Floating war-crest & brutal strikes',
        'Mythic warlord crown & apex melee fury',
      ],
    ),
    branchB: buildStandardLine(
      'B',
      'Elemental Shaman',
      [
        'Goblin Shaman',
        'Goblin Hex-Caster',
        'Goblin Totem-Weaver',
        'Rune-Mask Mystic',
        'High Tribal Oracle',
        'Goblin Arch-Shaman Sovereign',
      ],
      [
        'Elemental Caster',
        'Hex Sorcerer',
        'Totem Mage',
        'Arcane Mystic',
        'Grand Oracle',
        'Mythic Arch-Shaman',
      ],
      [
        'Awakens 1 of 7 Magic Elements (ranged bolts)',
        'Amplified elemental hexes & bone staff',
        'Glowing elemental totem & rune mask',
        'Dark-arcane vestments & spell floor aura',
        'Floating arcane crest & high-tier spells',
        'Mythic halo & cataclysmic elemental magic',
      ],
      {
        2: { rollsElement: true, newRange: 3.6 },
        3: { newRange: 3.8 },
        4: { newRange: 4.0 },
        5: { newRange: 4.2 },
        6: { newRange: 4.4 },
        7: { newRange: 4.6 },
      },
    ),
  },

  skeleton_footman: {
    familyId: 'skeleton_footman',
    maxStage: 7,
    hasBranchAtStage2: true,
    branchA: buildStandardLine(
      'A',
      'Undead Tank',
      [
        'Skeleton Vanguard',
        'Bone Sentinel',
        'Bone Knight',
        'Dread Paladin',
        'Obsidian Death-Guard',
        'Death Juggernaut Sovereign',
      ],
      [
        'Shielded Guard',
        'Heavy Sentinel',
        'Armored Knight',
        'Dread Paladin',
        'Obsidian Guard',
        'Mythic Juggernaut',
      ],
      [
        'Iron tower shield & 18% damage reduction',
        'Plated shoulders & 24% damage reduction',
        'Glowing runeblade & 30% damage reduction',
        'Dark-iron warplate & 35% damage reduction',
        'Obsidian death-crest & 39% damage reduction',
        'Mythic crown & 42% Fortress Damage Reduction',
      ],
      {
        2: { tankDrPct: 0.18 },
        3: { tankDrPct: 0.24 },
        4: { tankDrPct: 0.3 },
        5: { tankDrPct: 0.35 },
        6: { tankDrPct: 0.39 },
        7: { tankDrPct: 0.42 },
      },
    ),
    branchB: buildStandardLine(
      'B',
      'Archer → Lich',
      [
        'Skeleton Archer',
        'Bone Deadeye',
        'Necro-Acolyte',
        'Grave Warlock',
        'Elder Crypt Lich',
        'Crypt Lich Sovereign',
      ],
      [
        'Ranged Marksman',
        'Skeletal Sniper',
        'Elemental Acolyte',
        'Grave Warlock',
        'Elder Lich',
        'Mythic Crypt Lich',
      ],
      [
        'Longbow volleys from 3.4 tiles',
        'Piercing deadeye shots from 3.8 tiles',
        'Awakens 1 of 7 Magic Elements & necrotic staff',
        'Dark-arcane cloak & draining floor aura',
        'Floating phylactery crest & lich sorcery',
        'Mythic lich crown & sovereign death magic',
      ],
      {
        2: { newRange: 3.4 },
        3: { newRange: 3.8 },
        4: { rollsElement: true, newRange: 4.1 },
        5: { newRange: 4.3 },
        6: { newRange: 4.5 },
        7: { newRange: 4.7 },
      },
    ),
  },

  cave_slime: {
    familyId: 'cave_slime',
    maxStage: 7,
    hasBranchAtStage2: false,
    singlePath: buildStandardLine(
      null,
      undefined,
      [
        'Elemental Slime',
        'Greater Ooze',
        'Prism Gel-Knight',
        'Crowned Core-Slime',
        'Titanic Elemental Jelly',
        'Abyssal Royal Slime Sovereign',
      ],
      [
        'Elemental Ooze',
        'Greater Ooze',
        'Gelatinous Knight',
        'Royal Slime',
        'Titanic Slime',
        'Mythic Royal Slime',
      ],
      [
        'Awakens 1 of 7 Magic Elements — body shifts to Element hue!',
        'Dense corrosive body & slowing splash strikes',
        'Crystalline armor facets & glowing gel-blade',
        'Golden core-crown & pulsing elemental aura',
        'Colossal prismatic body & floating core shards',
        'Mythic sovereign crown & abyssal elemental tide',
      ],
      {
        2: { rollsElement: true, newRange: 2.2 },
        3: { newRange: 2.4 },
        4: { newRange: 2.6 },
        5: { newRange: 2.8 },
        6: { newRange: 3.0 },
        7: { newRange: 3.2 },
      },
    ),
  },

  cave_spiderling: {
    familyId: 'cave_spiderling',
    maxStage: 7,
    hasBranchAtStage2: true,
    branchA: buildStandardLine(
      'A',
      'Venom Assassin',
      [
        'Venom Fang',
        'Shadow Stalker',
        'Brood Hunter',
        'Widow Executioner',
        'Nightmare Recluse',
        'Abyssal Arachnid Sovereign',
      ],
      [
        'Venom Striker',
        'Shadow Assassin',
        'Ambush Hunter',
        'Executioner',
        'Nightmare Stalker',
        'Mythic Arachnid',
      ],
      [
        'Dripping venom fangs with bonus critical strike',
        'Chitin armor blades & rapid ambush fangs',
        'Glowing toxic mandibles & shadow carapace',
        'Dark-iron chitin & lethal execution strikes',
        'Floating venom sigils & terrifying speed',
        'Mythic crown & abyssal venom carnage',
      ],
    ),
    branchB: buildStandardLine(
      'B',
      'Web Trapper',
      [
        'Web Spinner',
        'Silk Weaver',
        'Crypt Matriarch',
        'Obsidian Loom-Queen',
        'Gloom Weaver Empress',
        'Eternal Web Sovereign',
      ],
      [
        'Web Controller',
        'Silk Trapper',
        'Brood Matriarch',
        'Loom Queen',
        'Gloom Empress',
        'Mythic Weaver',
      ],
      [
        'Fires sticky webs slowing raiders by 35%',
        'Woven silk snares slowing raiders by 40%',
        'Glowing arcane silk & matriarch crest',
        'Obsidian loom aura & heavy snare control',
        'Floating gloom-threads & 40% zone slow',
        'Mythic weaver crown & eternal snare webs',
      ],
      {
        2: { newRange: 2.8, webSlowPct: 0.35 },
        3: { newRange: 3.1, webSlowPct: 0.4 },
        4: { newRange: 3.3, webSlowPct: 0.4 },
        5: { newRange: 3.5, webSlowPct: 0.4 },
        6: { newRange: 3.7, webSlowPct: 0.4 },
        7: { newRange: 3.9, webSlowPct: 0.4 },
      },
    ),
  },

  dire_wolf_pup: {
    familyId: 'dire_wolf_pup',
    maxStage: 7,
    hasBranchAtStage2: false,
    singlePath: buildStandardLine(
      null,
      undefined,
      [
        'Shadow Hound',
        'Alpha Timber-Beast',
        'Moon-Cursed Werewolf',
        'Bloodmoon Lycan',
        'Dread Fenrir Champion',
        'Fenrir Apex Sovereign',
      ],
      [
        'Shadow Beast',
        'Alpha Predator',
        'Bipedal Werewolf',
        'Bloodmoon Lycan',
        'Fenrir Champion',
        'Mythic Fenrir',
      ],
      [
        'Dark-furred predator with swift lunge attacks',
        'Spiked alpha collar & ferocious pack bites',
        'Rises onto two legs in ragged war-armor!',
        'Crimson claws, dark warplate & bloodmoon aura',
        'Floating lunar crest & devastating rends',
        'Mythic Fenrir crown & apex sovereign howl',
      ],
      {
        4: { isWerewolfBipedal: true },
        5: { isWerewolfBipedal: true },
        6: { isWerewolfBipedal: true },
        7: { isWerewolfBipedal: true },
      },
    ),
  },

  ember_imp: {
    familyId: 'ember_imp',
    maxStage: 7,
    hasBranchAtStage2: false,
    singlePath: buildStandardLine(
      null,
      undefined,
      [
        'Cinder Fiend',
        'Horned Demon-Adept',
        'Hellfire Conjurer',
        'Abyssal Archfiend',
        'Nether-Crown Demon',
        'Overlord Demon Sovereign',
      ],
      [
        'Elemental Fiend',
        'Demon Adept',
        'Arcane Conjurer',
        'Archfiend',
        'Nether Demon',
        'Mythic Demon Lord',
      ],
      [
        'Longer curled horns & empowered elemental blasts',
        'Shoulder vents & faster elemental casting',
        'Glowing infernal trident & horned war-helm',
        'Obsidian demon plate & crackling floor aura',
        'Floating nether crown & sweeping spell bursts',
        'Mythic sovereign halo & cataclysmic magic',
      ],
      {
        2: { newRange: 4.0 },
        3: { newRange: 4.1 },
        4: { newRange: 4.3 },
        5: { newRange: 4.5 },
        6: { newRange: 4.7 },
        7: { newRange: 4.9 },
      },
    ),
  },

  orc_grunt: {
    familyId: 'orc_grunt',
    maxStage: 7,
    hasBranchAtStage2: true,
    branchA: buildStandardLine(
      'A',
      'Berserker',
      [
        'Orc Cleaver',
        'Orc Marauder',
        'Orc Blood-Reaver',
        'Crimson Berserker',
        'Obsidian War-Chief',
        'Worldbreaker Orc Sovereign',
      ],
      [
        'Heavy Cleaver',
        'Raid Marauder',
        'Blood Reaver',
        'Crimson Berserker',
        'War-Chief',
        'Mythic Worldbreaker',
      ],
      [
        'Twin-edged war-cleaver & massive raw DMG',
        'Spiked pauldrons & ferocious sweeping strikes',
        'Glowing blood-iron greataxe & tusked helm',
        'Crimson warplate & bloodlust floor aura',
        'Obsidian war-crest & unstoppable cleaves',
        'Mythic crown & worldbreaking devastation',
      ],
    ),
    branchB: buildStandardLine(
      'B',
      'Juggernaut',
      [
        'Orc Shieldbreaker',
        'Iron-Hide Brute',
        'Siege Crag-Orc',
        'Forged Titan-Orc',
        'Bastion War-Hulk',
        'Obsidian Colossus Sovereign',
      ],
      [
        'Armored Brute',
        'Iron-Hide Tank',
        'Siege Juggernaut',
        'Titan Guardian',
        'War-Hulk',
        'Mythic Colossus',
      ],
      [
        'Reinforced iron buckler & +18% damage mitigation',
        'Heavy iron pauldrons & +24% damage mitigation',
        'Glowing siege hammer & +28% damage mitigation',
        'Forged obsidian plate & +32% damage mitigation',
        'Floating bastion crest & +36% damage mitigation',
        'Mythic colossus crown & +40% damage mitigation',
      ],
      {
        2: { tankDrPct: 0.18 },
        3: { tankDrPct: 0.24 },
        4: { tankDrPct: 0.28 },
        5: { tankDrPct: 0.32 },
        6: { tankDrPct: 0.36 },
        7: { tankDrPct: 0.4 },
      },
    ),
  },

  stone_golem_core: {
    familyId: 'stone_golem_core',
    maxStage: 7,
    hasBranchAtStage2: false,
    singlePath: buildStandardLine(
      null,
      undefined,
      [
        'Basalt Sentinel',
        'Ironbound Golem',
        'Runic Crystal Golem',
        'Obsidian Monolith',
        'Mythril Siege Titan',
        'Core-Forged Eternal Sovereign',
      ],
      [
        'Stone Sentinel',
        'Ironbound Tank',
        'Runic Golem',
        'Obsidian Monolith',
        'Siege Titan',
        'Mythic Eternal Titan',
      ],
      [
        'Thick basalt plating reflecting 15% melee DMG',
        'Iron-banded shoulders reflecting 18% melee DMG',
        'Glowing amethyst crystal veins (21% reflect)',
        'Monolith warplate & pulsing floor aura (23% reflect)',
        'Floating mythril shards & 25% DMG reflection',
        'Mythic sovereign crown & 25% Eternal Reflect',
      ],
      {
        2: { reflectPct: 0.15 },
        3: { reflectPct: 0.18 },
        4: { reflectPct: 0.21 },
        5: { reflectPct: 0.23 },
        6: { reflectPct: 0.25 },
        7: { reflectPct: 0.25 },
      },
    ),
  },

  shadow_wraith: {
    familyId: 'shadow_wraith',
    maxStage: 7,
    hasBranchAtStage2: false,
    singlePath: buildStandardLine(
      null,
      undefined,
      [
        'Phantom Shade',
        'Soul Harvester',
        'Banshee Reaper',
        'Dread Specter Lord',
        'Astral Void-Reaper',
        'Eclipse Phantom Sovereign',
      ],
      [
        'Spectral Assassin',
        'Soul Harvester',
        'Banshee Reaper',
        'Specter Lord',
        'Void Reaper',
        'Mythic Eclipse Phantom',
      ],
      [
        'Longer spectral mantle & piercing elemental scythe',
        'Floating soul-shackles & rapid elemental bursts',
        'Glowing reaper scythe & crowned spectral hood',
        'Void-iron mantle & chilling floor aura',
        'Floating eclipse halo & devastating spells',
        'Mythic sovereign crown & eclipse annihilation',
      ],
      {
        2: { newRange: 2.9 },
        3: { newRange: 3.2 },
        4: { newRange: 3.5 },
        5: { newRange: 3.8 },
        6: { newRange: 4.1 },
        7: { newRange: 4.4 },
      },
    ),
  },

  gargoyle_hatchling: {
    familyId: 'gargoyle_hatchling',
    maxStage: 4,
    hasBranchAtStage2: false,
    singlePath: [
      {
        stage: 2,
        branch: null,
        name: 'Obsidian Stone Drake',
        roleTitle: 'Armored Stone Drake',
        requiredLevel: 25,
        requiredRank: 'A',
        goldCost: 480,
        statMult: 1.48,
        modelScaleMult: 1.18,
        visualNote: 'Broad obsidian wings, horned crest & heavy drake claws',
        traitSummary: 'Armored obsidian scales & crushing drake breath',
        newRange: 2.2,
      },
      {
        stage: 3,
        branch: null,
        name: 'Elemental Shadow Wyvern',
        roleTitle: 'Elemental Wyvern',
        requiredLevel: 55,
        requiredRank: 'A',
        goldCost: 980,
        statMult: 1.52,
        modelScaleMult: 1.35,
        visualNote: 'Glowing elemental wing veins & floating runic crest',
        traitSummary: 'Awakens 1 of 7 Magic Elements & sweeping elemental torrents!',
        rollsElement: true,
        newRange: 3.6,
      },
      {
        stage: 4,
        branch: null,
        name: 'Dread Overlord Dragon',
        roleTitle: 'Apex Overlord Dragon',
        requiredLevel: 85,
        requiredRank: 'S',
        goldCost: 1950,
        statMult: 1.6,
        modelScaleMult: 1.55,
        visualNote: 'Towering sovereign dragon crowned in radiant gold & amethyst',
        traitSummary: 'Tier 5 elemental cataclysms + Intimidation Aura (-15% enemy DMG)',
        newRange: 4.2,
        hasIntimidationAura: true,
      },
    ],
  },
};

export function getFamilyEvolutionTree(
  familyId: MonsterFamilyId,
): FamilyEvolutionTree {
  return EVOLUTION_TREES[familyId];
}

export function getMaxEvolutionStage(familyId: MonsterFamilyId): number {
  return EVOLUTION_TREES[familyId].maxStage;
}

/**
 * Returns the active EvolutionNodeDef for a monster's current stage (null if Stage 1 or Thrall).
 */
export function getCurrentEvolutionNode(
  monster: PlacedMonster,
): EvolutionNodeDef | null {
  if (monster.isThrall || monster.stage <= 1) return null;
  const tree = EVOLUTION_TREES[monster.monsterId];
  if (!tree) return null;
  const line = tree.hasBranchAtStage2
    ? monster.evolutionBranch === 'B'
      ? tree.branchB
      : tree.branchA
    : tree.singlePath;
  if (!line) return null;
  return line.find((n) => n.stage === monster.stage) ?? null;
}

/**
 * Returns the 1 or 2 next EvolutionNodeDefs available for this monster (empty if maxed or Thrall).
 */
export function getNextEvolutionOptions(
  monster: PlacedMonster,
): EvolutionNodeDef[] {
  if (monster.isThrall) return [];
  const tree = EVOLUTION_TREES[monster.monsterId];
  if (!tree) return [];
  const nextStage = monster.stage + 1;
  if (nextStage > tree.maxStage) return [];

  if (tree.hasBranchAtStage2) {
    if (nextStage === 2) {
      const a = tree.branchA?.find((n) => n.stage === 2);
      const b = tree.branchB?.find((n) => n.stage === 2);
      return [a, b].filter((x): x is EvolutionNodeDef => Boolean(x));
    }
    const line = monster.evolutionBranch === 'B' ? tree.branchB : tree.branchA;
    const node = line?.find((n) => n.stage === nextStage);
    return node ? [node] : [];
  }

  const node = tree.singlePath?.find((n) => n.stage === nextStage);
  return node ? [node] : [];
}

export interface EvolutionEligibility {
  maxed: boolean;
  nextStage: number | null;
  requiredLevel: number | null;
  requiredRank: DungeonRank | null;
  goldCost: number;
  levelMet: boolean;
  rankMet: boolean;
  goldMet: boolean;
  readyToOpenChamber: boolean; // Level + Rank met (shows glowing gold EVOLVE button!)
  canConfirmNow: boolean; // Level + Rank + Gold all met
  options: EvolutionNodeDef[];
}

export function evaluateMonsterEvolution(
  monster: PlacedMonster,
  dungeonRank: DungeonRank,
  gold: number,
): EvolutionEligibility {
  const options = getNextEvolutionOptions(monster);
  if (options.length === 0) {
    return {
      maxed: true,
      nextStage: null,
      requiredLevel: null,
      requiredRank: null,
      goldCost: 0,
      levelMet: false,
      rankMet: false,
      goldMet: false,
      readyToOpenChamber: false,
      canConfirmNow: false,
      options: [],
    };
  }
  const primary = options[0];
  const levelMet = monster.level >= primary.requiredLevel;
  const rankMet = isRankUnlocked(dungeonRank, primary.requiredRank);
  const goldMet = gold >= primary.goldCost;
  return {
    maxed: false,
    nextStage: primary.stage,
    requiredLevel: primary.requiredLevel,
    requiredRank: primary.requiredRank,
    goldCost: primary.goldCost,
    levelMet,
    rankMet,
    goldMet,
    readyToOpenChamber: levelMet && rankMet,
    canConfirmNow: levelMet && rankMet && goldMet,
    options,
  };
}

export function previewEvolvedStats(
  monster: PlacedMonster,
  node: EvolutionNodeDef,
): { maxHp: number; dmg: number; might: number; range: number } {
  const maxHp = Math.round(monster.maxHp * node.statMult);
  const dmg = Math.round(monster.dmg * node.statMult);
  const might = Math.round(monster.might * node.statMult);
  const range = node.newRange ? Math.max(monster.range, node.newRange) : monster.range;
  return { maxHp, dmg, might, range };
}

/**
 * Pure transformation: applies an Evolution Node to a PlacedMonster, preserving Level,
 * XP, Personality, and Wardrobe while boosting HP/DMG/Might and unlocking any Element!
 */
export function applyMonsterEvolution(
  monster: PlacedMonster,
  node: EvolutionNodeDef,
  rng = Math.random,
): { updated: PlacedMonster; rolledElement: MagicElementDef | null } {
  const stats = previewEvolvedStats(monster, node);
  let elementId: MagicElementId | null = monster.elementId;
  let rolledElement: MagicElementDef | null = null;

  if (node.rollsElement && !elementId) {
    rolledElement = rollMagicElement(rng);
    elementId = rolledElement.id;
  }

  const updated: PlacedMonster = {
    ...monster,
    name: node.name,
    stage: node.stage,
    evolutionBranch: node.branch ?? monster.evolutionBranch,
    elementId,
    maxHp: stats.maxHp,
    hp: stats.maxHp, // Full heal on evolution ritual!
    dmg: stats.dmg,
    might: stats.might,
    range: stats.range,
  };

  return { updated, rolledElement };
}

/**
 * Rank A Elemental Infusion Altar: rerolls a magic/elemental monster's Element with
 * boosted 5% Light / 5% Darkness odds (18% each for the 5 core elements).
 */
export function rollInfusedMagicElement(rng = Math.random): MagicElementDef {
  const weights: Array<{ id: MagicElementId; weight: number }> = [
    { id: 'earth', weight: 18 },
    { id: 'fire', weight: 18 },
    { id: 'air', weight: 18 },
    { id: 'water', weight: 18 },
    { id: 'healing', weight: 18 },
    { id: 'light', weight: 5 },
    { id: 'darkness', weight: 5 },
  ];
  const total = 100;
  let cursor = rng() * total;
  for (const entry of weights) {
    cursor -= entry.weight;
    if (cursor <= 0) {
      return getElementById(entry.id) ?? MAGIC_ELEMENTS[0];
    }
  }
  return MAGIC_ELEMENTS[0];
}

export function canInfuseMonsterElement(
  monster: PlacedMonster,
  dungeonRank: DungeonRank,
): boolean {
  if (!isRankUnlocked(dungeonRank, ELEMENTAL_INFUSION_RANK)) return false;
  return Boolean(monster.elementId);
}

export function applyElementalInfusion(
  monster: PlacedMonster,
  rng = Math.random,
): { updated: PlacedMonster; newElement: MagicElementDef } {
  const newElement = rollInfusedMagicElement(rng);
  return {
    updated: {
      ...monster,
      elementId: newElement.id,
    },
    newElement,
  };
}
