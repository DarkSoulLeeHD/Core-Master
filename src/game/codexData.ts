import {
  EVOLUTION_TREES,
  type EvolutionBranchId,
  type EvolutionNodeDef,
} from './evolutionCatalog';
import {
  LOOT_RANK_SPECS,
  LOOT_TEMPLATES,
  getLootTemplate,
  type LootCategoryId,
  type LootItem,
  type LootTemplateDef,
} from './lootCatalog';
import type { PlacedMonster } from './dungeonState';
import type { TrophyCounts } from './progressionEngine';
import {
  MAGIC_ELEMENTS,
  MONSTER_CATALOG,
  RANK_ORDER,
  getElementById,
  getMonsterCatalogItem,
  isRankUnlocked,
  type DungeonRank,
  type MagicElementId,
  type MonsterFamilyId,
} from './shopCatalog';
import {
  SPELL_GRIMOIRE,
  type SpellDef,
  type SpellTier,
} from './spellGrimoire';

export type CodexCategoryId = 'monsters' | 'items' | 'weapons' | 'spells';

export type SilhouetteType =
  | 'slime'
  | 'goblin'
  | 'skeleton'
  | 'spider'
  | 'wolf'
  | 'imp'
  | 'orc'
  | 'golem'
  | 'wraith'
  | 'drake'
  | 'knight'
  | 'overlord'
  | 'shield'
  | 'ring'
  | 'amulet'
  | 'cloak'
  | 'trophy'
  | 'relic'
  | 'dagger'
  | 'sword'
  | 'axe'
  | 'hammer'
  | 'spear'
  | 'bow'
  | 'staff'
  | 'grimoire'
  | 'fire'
  | 'water'
  | 'air'
  | 'earth'
  | 'healing'
  | 'light'
  | 'darkness'
  | 'arcane';

export interface CodexMonsterDetails {
  familyId: MonsterFamilyId | 'thrall';
  familyLabel: string;
  stage: number; // 1..7 (0 for special Thrall)
  stageLabel: string;
  branch: EvolutionBranchId | null;
  branchLabel: string | null;
  unlockLevel: number;
  unlockRank: DungeonRank;
  hp: number;
  dmg: number;
  atkSpd: number;
  range: number;
  might: number;
  evolvesFrom: string | null;
  evolvesInto: string[];
  traitSummary: string;
}

export interface CodexGearDetails {
  templateId?: string;
  subCategoryLabel: string;
  classAlignment: string;
  tracksRankPips: boolean;
  baseSellRange: string;
  statProfile: string;
  perkSummary: string;
  trophyRank?: DungeonRank;
}

export interface CodexSpellDetails {
  isDmSpell: boolean;
  elementId: MagicElementId | 'shadow';
  elementLabel: string;
  isUltraRareElement: boolean;
  tier: SpellTier | 0; // 0 = DM Spell
  tierLabel: string;
  unlockRequirement: string;
  cooldownSec: number;
  effectSummary: string;
}

export interface CodexEntry {
  id: string;
  category: CodexCategoryId;
  subFilter: string;
  name: string;
  lockedSlotLabel: string;
  discoveryHint: string;
  lore: string;
  silhouette: SilhouetteType;
  accentHex: string;
  ultraRare?: boolean;
  monster?: CodexMonsterDetails;
  gear?: CodexGearDetails;
  spell?: CodexSpellDetails;
}

export interface CodexMilestone {
  threshold: number;
  rewardGold: number;
  title: string;
}

export const CODEX_MILESTONES: readonly CodexMilestone[] = [
  { threshold: 10, rewardGold: 100, title: 'Apprentice Archivist' },
  { threshold: 25, rewardGold: 250, title: 'Shadow Chronicler' },
  { threshold: 50, rewardGold: 500, title: 'Crypt Lorekeeper' },
  { threshold: 80, rewardGold: 1000, title: 'Grand Tome Warden' },
  { threshold: 120, rewardGold: 2500, title: 'Omniscient Overlord' },
] as const;

export interface CodexProgress {
  discoveredIds: string[];
  unreadIds: string[];
  itemRanks: Record<string, DungeonRank[]>;
  claimedMilestones: number[];
  retroSynced?: boolean;
}

export interface CodexSubFilterOption {
  id: string;
  label: string;
  accentHex?: string;
}

export const CODEX_TAB_META: readonly {
  id: CodexCategoryId;
  label: string;
  shortLabel: string;
}[] = [
  { id: 'monsters', label: 'MONSTERS', shortLabel: 'MONSTERS' },
  { id: 'items', label: 'ITEMS', shortLabel: 'ITEMS' },
  { id: 'weapons', label: 'WEAPONS', shortLabel: 'WEAPONS' },
  { id: 'spells', label: 'SPELLS & MAGIC', shortLabel: 'SPELLS' },
] as const;

export const CODEX_SUB_FILTERS: Record<CodexCategoryId, readonly CodexSubFilterOption[]> = {
  monsters: [
    { id: 'all', label: 'ALL' },
    { id: 'goblin', label: 'GOBLIN' },
    { id: 'skeleton_footman', label: 'SKELETON' },
    { id: 'cave_slime', label: 'SLIME' },
    { id: 'cave_spiderling', label: 'SPIDER' },
    { id: 'dire_wolf_pup', label: 'WOLF' },
    { id: 'ember_imp', label: 'IMP' },
    { id: 'orc_grunt', label: 'ORC' },
    { id: 'stone_golem_core', label: 'GOLEM' },
    { id: 'shadow_wraith', label: 'WRAITH' },
    { id: 'gargoyle_hatchling', label: 'DRAGON' },
    { id: 'thrall', label: 'THRALL' },
  ],
  items: [
    { id: 'all', label: 'ALL' },
    { id: 'shields', label: 'SHIELDS' },
    { id: 'relics', label: 'RELICS' },
    { id: 'trophies', label: 'TROPHIES' },
  ],
  weapons: [
    { id: 'all', label: 'ALL' },
    { id: 'swords', label: 'SWORDS' },
    { id: 'heavy', label: 'HEAVY' },
    { id: 'ranged', label: 'RANGED' },
    { id: 'magic', label: 'MAGIC' },
  ],
  spells: [
    { id: 'all', label: 'ALL' },
    { id: 'dm', label: 'DM SPELLS', accentHex: '#E879F9' },
    { id: 'earth', label: 'EARTH', accentHex: '#D97706' },
    { id: 'fire', label: 'FIRE', accentHex: '#EF4444' },
    { id: 'air', label: 'AIR', accentHex: '#38BDF8' },
    { id: 'water', label: 'WATER', accentHex: '#3B82F6' },
    { id: 'healing', label: 'HEALING', accentHex: '#10B981' },
    { id: 'light', label: '★ LIGHT', accentHex: '#FDE047' },
    { id: 'darkness', label: '★ DARKNESS', accentHex: '#C084FC' },
  ],
};

// =========================================================================
// CANONICAL ID BUILDERS
// =========================================================================

export function getMonsterStageCodexId(
  familyId: MonsterFamilyId,
  stage: number,
  branch?: EvolutionBranchId | null,
): string {
  if (stage <= 1) return `mon:${familyId}:s1`;
  const tree = EVOLUTION_TREES[familyId];
  if (tree?.hasBranchAtStage2) {
    const resolvedBranch: EvolutionBranchId = branch === 'B' ? 'B' : 'A';
    return `mon:${familyId}:${resolvedBranch}:s${stage}`;
  }
  return `mon:${familyId}:s${stage}`;
}

export function getMonsterCodexId(
  monster: Pick<PlacedMonster, 'monsterId' | 'stage' | 'evolutionBranch' | 'isThrall'>,
): string {
  if (monster.isThrall) return 'mon:shadow_thrall';
  return getMonsterStageCodexId(
    monster.monsterId,
    Math.max(1, monster.stage || 1),
    monster.evolutionBranch ?? null,
  );
}

export function getLootCodexId(
  item: Pick<LootItem, 'templateId'>,
): string {
  const tpl = getLootTemplate(item.templateId);
  const isItemTab = tpl.category === 'shields' || tpl.category === 'relics';
  return isItemTab ? `itm:${item.templateId}` : `wpn:${item.templateId}`;
}

export function getTrophyCodexId(rank: DungeonRank): string {
  return `itm:trophy_${rank}`;
}

export function getDmSpellCodexId(spellId: string): string {
  return `spell:dm:${spellId}`;
}

export function getElementalSpellCodexId(spellId: string): string {
  return `spell:${spellId}`;
}

// =========================================================================
// CATALOG BUILDERS (100% DERIVED FROM LIVE GAME CATALOGS)
// =========================================================================

const FAMILY_META: Record<
  MonsterFamilyId,
  { label: string; silhouette: SilhouetteType; baseLore: string }
> = {
  goblin: {
    label: 'Goblin',
    silhouette: 'goblin',
    baseLore:
      'Scrappy tunnel scavengers who swarm intruders in narrow basalt corridors and sharpen blades on fallen iron.',
  },
  skeleton_footman: {
    label: 'Skeleton',
    silhouette: 'skeleton',
    baseLore:
      'Tireless bone sentinels knit together by amethyst Core resonance. They never flinch, retreat, or sleep.',
  },
  cave_slime: {
    label: 'Slime',
    silhouette: 'slime',
    baseLore:
      'Translucent living gel born from mineral seepage. Its elastic bulk swallows heavy strikes and bogs down raiders.',
  },
  cave_spiderling: {
    label: 'Spider',
    silhouette: 'spider',
    baseLore:
      'Silent six-legged stalkers nesting in cavern stalactites, dropping onto trespassers with numbing venom.',
  },
  dire_wolf_pup: {
    label: 'Dire Wolf',
    silhouette: 'wolf',
    baseLore:
      'Ash-furred subterranean hounds whose echoes bounce down stone halls long before their jaws clamp shut.',
  },
  ember_imp: {
    label: 'Imp / Demon',
    silhouette: 'imp',
    baseLore:
      'Cackling ember-born tricksters who drink raw elemental mana straight from the Dungeon Core.',
  },
  orc_grunt: {
    label: 'Orc',
    silhouette: 'orc',
    baseLore:
      'Broad-shouldered cavern bruisers who treat iron shields like kindling and laugh louder the harder they are hit.',
  },
  stone_golem_core: {
    label: 'Golem',
    silhouette: 'golem',
    baseLore:
      'Animated slabs of living obsidian bound around a crackling amethyst heart. Built to shatter vanguard charges.',
  },
  shadow_wraith: {
    label: 'Wraith',
    silhouette: 'wraith',
    baseLore:
      'Whispering spectral hunters woven from eclipsed mana. Steel passes straight through their chilling cloak.',
  },
  gargoyle_hatchling: {
    label: 'Draconic',
    silhouette: 'drake',
    baseLore:
      'Ancient winged stone-kin slumbering in the deepest grottoes—awakening into living disasters at apex rank.',
  },
};

function buildMonsterLore(
  familyLabel: string,
  node: EvolutionNodeDef,
): string {
  if (node.stage >= 7 || (node.stage === 4 && familyLabel === 'Draconic')) {
    return `An apex sovereign of the ${familyLabel} lineage. ${node.traitSummary}—sung in terrified whispers across every Adventurer Guild hall.`;
  }
  if (node.rollsElement) {
    return `Channeled raw Core resonance to awaken elemental sorcery. ${node.traitSummary}.`;
  }
  return `${node.roleTitle} of the ${familyLabel} clan. ${node.traitSummary}, forged through relentless subterranean battles.`;
}

function buildMonsterEntries(): CodexEntry[] {
  const entries: CodexEntry[] = [];

  for (const base of MONSTER_CATALOG) {
    const meta = FAMILY_META[base.id];
    const tree = EVOLUTION_TREES[base.id];

    const stage2Targets: string[] = [];
    if (tree.hasBranchAtStage2) {
      if (tree.branchA?.[0]) stage2Targets.push(`${tree.branchA[0].name} (Lv ${tree.branchA[0].requiredLevel})`);
      if (tree.branchB?.[0]) stage2Targets.push(`${tree.branchB[0].name} (Lv ${tree.branchB[0].requiredLevel})`);
    } else if (tree.singlePath?.[0]) {
      stage2Targets.push(`${tree.singlePath[0].name} (Lv ${tree.singlePath[0].requiredLevel})`);
    }

    // Stage 1 Base Entry
    entries.push({
      id: getMonsterStageCodexId(base.id, 1, null),
      category: 'monsters',
      subFilter: base.id,
      name: base.name,
      lockedSlotLabel: `Stage 1 • ${meta.label}`,
      discoveryHint: `Summon a ${meta.label} (Rank ${base.unlockRank}) from the Dungeon Shop to reveal.`,
      lore: meta.baseLore,
      silhouette: meta.silhouette,
      accentHex: base.accentHex,
      monster: {
        familyId: base.id,
        familyLabel: meta.label,
        stage: 1,
        stageLabel: 'Stage 1 • Base Form',
        branch: null,
        branchLabel: base.role,
        unlockLevel: 1,
        unlockRank: base.unlockRank,
        hp: base.hp,
        dmg: base.dmg,
        atkSpd: base.atkSpd,
        range: base.range,
        might: base.baseMight,
        evolvesFrom: null,
        evolvesInto: stage2Targets,
        traitSummary: base.traitNote,
      },
    });

    const addEvolutionLine = (
      nodes: readonly EvolutionNodeDef[] | undefined,
      branch: EvolutionBranchId | null,
    ) => {
      if (!nodes) return;
      let runningHp = base.hp;
      let runningDmg = base.dmg;
      let runningMight = base.baseMight;
      let runningRange = base.range;

      nodes.forEach((node, idx) => {
        runningHp = Math.round(runningHp * node.statMult);
        runningDmg = Math.round(runningDmg * node.statMult);
        runningMight = Math.round(runningMight * node.statMult);
        if (node.newRange) runningRange = node.newRange;

        const prevName = idx === 0 ? base.name : nodes[idx - 1].name;
        const nextNode = nodes[idx + 1];
        const isApex = node.stage === tree.maxStage;

        entries.push({
          id: getMonsterStageCodexId(base.id, node.stage, branch),
          category: 'monsters',
          subFilter: base.id,
          name: node.name,
          lockedSlotLabel: branch
            ? `Stage ${node.stage} • Path ${branch}`
            : `Stage ${node.stage} • ${meta.label}`,
          discoveryHint: `Evolve a Stage ${node.stage - 1} ${meta.label} at Level ${node.requiredLevel} (Rank ${node.requiredRank}) to reveal.`,
          lore: buildMonsterLore(meta.label, node),
          silhouette: isApex ? 'overlord' : meta.silhouette,
          accentHex: isApex ? '#FACC15' : base.accentHex,
          ultraRare: isApex,
          monster: {
            familyId: base.id,
            familyLabel: meta.label,
            stage: node.stage,
            stageLabel: node.branchLabel
              ? `Stage ${node.stage} • ${node.branchLabel}`
              : `Stage ${node.stage} • ${node.roleTitle}`,
            branch,
            branchLabel: node.branchLabel ?? node.roleTitle,
            unlockLevel: node.requiredLevel,
            unlockRank: node.requiredRank,
            hp: runningHp,
            dmg: runningDmg,
            atkSpd: base.atkSpd,
            range: runningRange,
            might: runningMight,
            evolvesFrom: `${prevName} (Stage ${node.stage - 1})`,
            evolvesInto: nextNode
              ? [`${nextNode.name} (Lv ${nextNode.requiredLevel})`]
              : [],
            traitSummary: node.traitSummary,
          },
        });
      });
    };

    if (tree.hasBranchAtStage2) {
      addEvolutionLine(tree.branchA, 'A');
      addEvolutionLine(tree.branchB, 'B');
    } else {
      addEvolutionLine(tree.singlePath, null);
    }
  }

  // Special Entry: Shadow-Touched Thrall
  entries.push({
    id: 'mon:shadow_thrall',
    category: 'monsters',
    subFilter: 'thrall',
    name: 'Shadow-Touched Thrall',
    lockedSlotLabel: 'Special • Rank B',
    discoveryHint: 'Convert a captured Adventurer inside your Dungeon Prison at Rank B to reveal.',
    lore: 'Once a sworn champion of the Guild, now bound in obsidian chains to your Dungeon Core—retaining their mortal rank, class techniques, and elemental mastery.',
    silhouette: 'knight',
    accentHex: '#C084FC',
    ultraRare: true,
    monster: {
      familyId: 'thrall',
      familyLabel: 'Dark Thrall',
      stage: 0,
      stageLabel: 'Special • Converted Prisoner',
      branch: null,
      branchLabel: 'Corrupted Hero',
      unlockLevel: 1,
      unlockRank: 'B',
      hp: 260,
      dmg: 38,
      atkSpd: 1.2,
      range: 2.0,
      might: 360,
      evolvesFrom: 'Captured Adventurer Prisoner',
      evolvesInto: [],
      traitSummary:
        'Retains original Class (Fighter/Tank/Archer/Mage), Level & Magic Element as a loyal Garrison defender.',
    },
  });

  return entries;
}

const LOOT_LORE: Record<string, string> = {
  shortsword: 'A nimble guild-issue sidearm balanced for fast skirmishes in tight dungeon tunnels.',
  broadsword: 'Forged from folded guild steel with a wide fuller that bites cleanly through chitin and hide.',
  greatsword: 'A towering two-handed slab of steel whose sweeping arcs carve through packed monster squads.',
  curved_scimitar: 'Crescent-honed skirmisher blade prized for whistling flurry strikes and wicked critical cuts.',
  runeblade: 'Etched with glowing elemental glyphs that unleash crackling arcane bursts on every swing.',
  battle_axe: 'Weighted crescent cleaver built to split bone shields and shatter heavy armor plates.',
  warhammer: 'Brutal forged maul whose shockwaves rattle skeletal joints and stun hardened vanguards.',
  iron_halberd: 'Long-shafted polearm allowing front-liners to strike across two full tiles of cavern floor.',
  spiked_flail: 'Chained iron morningstar that whips cleanly past raised tower shields to crush defenders.',
  wooden_buckler: 'Iron-banded oak buckler light enough for nimble parries without slowing attack cadence.',
  steel_kite_shield: 'Tall tapered guild shield bearing heraldic rivets that turn aside heavy blows.',
  iron_tower_shield: 'A portable wall of hammered fortress iron carried by elite vanguard protectors.',
  obsidian_aegis: 'Volcanic glass ward forged in deep magma vents—rebounding enemy force right back into attackers.',
  hunting_shortbow: 'Compact laminated bow drawn rapidly in low-ceilinged caves with deadly precision.',
  elven_longbow: 'Graceful yew war-bow capable of threading piercing arrows down entire cavern corridors.',
  heavy_crossbow: 'Winch-cranked steel arbalest firing armor-piercing quarrels that ignore raised shields.',
  twin_throwing_daggers: 'Balanced pair of obsidian-edged stilettos thrown in rapid glinting volleys.',
  gnarled_wand: 'Root-twisted focus stick humming with condensed elemental sparks for rapid spellcasting.',
  crystal_staff: 'Tall channeler rod crowned with a resonating quartz prism that magnifies ranged magic.',
  arcane_grimoire: 'Leather-bound spellbook whose turning pages shave precious seconds off arcane cooldowns.',
  runic_scepter: 'Sovereign casting rod pulsing with elemental fire, frost, wind, light, or shadow.',
  iron_signet_ring: 'Engraved guild seal ring subtly bolstering its bearer’s vigor and martial composure.',
  shadow_cloak_clasp: 'Silvery dusk-forged brooch that blurs its wearer’s outline against lethal blows.',
  vampiric_fang_amulet: 'Crimson-veined talisman carved from nocturnal fangs, siphoning vitality with each strike.',
  overlord_gem_relic: 'An ultra-dense shard of crystallized Dungeon mana that elevates every combat attribute.',
};

function mapLootSilhouette(tpl: LootTemplateDef): SilhouetteType {
  switch (tpl.visualShape) {
    case 'sword':
    case 'greatsword':
      return 'sword';
    case 'axe':
      return 'axe';
    case 'hammer':
    case 'flail':
      return 'hammer';
    case 'halberd':
      return 'spear';
    case 'shield':
      return 'shield';
    case 'bow':
    case 'crossbow':
      return 'bow';
    case 'daggers':
      return 'dagger';
    case 'wand':
    case 'staff':
    case 'scepter':
      return 'staff';
    case 'grimoire':
      return 'grimoire';
    case 'ring':
      return 'ring';
    case 'clasp':
      return 'cloak';
    case 'amulet':
      return 'amulet';
    case 'gem':
      return 'relic';
  }
}

function formatLootCategoryLabel(cat: LootCategoryId): string {
  switch (cat) {
    case 'swords':
      return 'Sword';
    case 'heavy':
      return 'Heavy & Polearm';
    case 'shields':
      return 'Tank Shield';
    case 'ranged':
      return 'Ranged Weapon';
    case 'magic':
      return 'Magic Implement';
    case 'relics':
      return 'Relic Accessory';
  }
}

function formatSourceClassLabel(src: LootTemplateDef['sourceClass']): string {
  switch (src) {
    case 'fighter':
      return 'Fighter Class';
    case 'tank':
      return 'Tank Class';
    case 'archer':
      return 'Archer Class';
    case 'mage':
      return 'Mage Class';
    default:
      return 'All Classes';
  }
}

function formatPrimaryStatLabel(tpl: LootTemplateDef): string {
  const parts: string[] = [];
  if (tpl.primaryStat === 'dmg') parts.push('Scales Monster DMG (+15% E → +185% S)');
  else if (tpl.primaryStat === 'hp') parts.push('Scales Max HP (+15% E → +185% S)');
  else if (tpl.primaryStat === 'atkSpd') parts.push('Scales Atk Speed (+15% E → +185% S)');
  else parts.push('Scales All Stats (DMG, HP & Might)');
  if (tpl.bonusRange) parts.push(`+${tpl.bonusRange.toFixed(1)} Tile Range`);
  if (tpl.critChance) parts.push(`+${Math.round(tpl.critChance * 100)}% Crit`);
  if (tpl.drPct) parts.push(`${Math.round(tpl.drPct * 100)}% Damage Reduction`);
  if (tpl.lifestealPct) parts.push(`${Math.round(tpl.lifestealPct * 100)}% Lifesteal`);
  return parts.join(' • ');
}

const TROPHY_CATALOG: readonly {
  rank: DungeonRank;
  name: string;
  lore: string;
  perk: string;
}[] = [
  {
    rank: 'E',
    name: 'Rank E Scout Crest',
    lore: 'A tin-plated guild badge pried from rookie scouts who underestimated your first dark corridors.',
    perk: 'Marks your first victory against the Adventurer Guild.',
  },
  {
    rank: 'D',
    name: 'Rank D Challenger Seal',
    lore: 'Bronze-stamped charter carried by seasoned delve parties hired to clear emerging crypts.',
    perk: 'Required conquest proof for advancing toward Rank D & C trials.',
  },
  {
    rank: 'C',
    name: 'Rank C Captain Emblem',
    lore: 'Azure-enameled mantle clasp awarded to veteran squad captains across the frontier.',
    perk: 'Required conquest proof for Rank B Overlord ascension.',
  },
  {
    rank: 'B',
    name: 'Rank B Veteran Medallion',
    lore: 'Amethyst-inlaid war medal earned only by champions who survived dozens of lethal expeditions.',
    perk: 'Required conquest proof for Rank A Overlord ascension.',
  },
  {
    rank: 'A',
    name: 'Rank A Heroic Sigil',
    lore: 'Blazing amber-gold crest borne by realm-famous dragon-slayers and arch-mages.',
    perk: 'Required conquest proof for claiming the Rank S Overlord Crown.',
  },
  {
    rank: 'S',
    name: 'Rank S Grand Champion Crown',
    lore: 'A legendary golden laurel claimed from the mightiest heroes ever dispatched against the Shadow Dungeon.',
    perk: 'Ultimate trophy of a supreme Rank S Dungeon Overlord.',
  },
];

function buildItemEntries(): CodexEntry[] {
  const entries: CodexEntry[] = [];

  for (const tpl of LOOT_TEMPLATES) {
    if (tpl.category !== 'shields' && tpl.category !== 'relics') continue;
    const catLabel = formatLootCategoryLabel(tpl.category);
    const sourceLabel =
      tpl.sourceClass === 'any'
        ? 'defeated Adventurers'
        : `defeated ${tpl.sourceClass[0].toUpperCase() + tpl.sourceClass.slice(1)}s`;

    entries.push({
      id: `itm:${tpl.id}`,
      category: 'items',
      subFilter: tpl.category,
      name: tpl.name,
      lockedSlotLabel: catLabel,
      discoveryHint: `Loot this ${catLabel} from ${sourceLabel} into your Vault to reveal.`,
      lore: LOOT_LORE[tpl.id] ?? tpl.perkSummary,
      silhouette: mapLootSilhouette(tpl),
      accentHex: tpl.category === 'shields' ? '#38BDF8' : '#A855F7',
      gear: {
        templateId: tpl.id,
        subCategoryLabel: catLabel,
        classAlignment: formatSourceClassLabel(tpl.sourceClass),
        tracksRankPips: true,
        baseSellRange: `${LOOT_RANK_SPECS.E.baseSellGold} G (E) → ${LOOT_RANK_SPECS.S.baseSellGold} G (S)`,
        statProfile: formatPrimaryStatLabel(tpl),
        perkSummary: tpl.perkSummary,
      },
    });
  }

  for (const trophy of TROPHY_CATALOG) {
    const spec = LOOT_RANK_SPECS[trophy.rank];
    entries.push({
      id: getTrophyCodexId(trophy.rank),
      category: 'items',
      subFilter: 'trophies',
      name: trophy.name,
      lockedSlotLabel: `Guild Trophy • Rank ${trophy.rank}`,
      discoveryHint: `Defeat or capture a Rank ${trophy.rank} Adventurer during a Raid to claim this trophy.`,
      lore: trophy.lore,
      silhouette: 'trophy',
      accentHex: spec.hex,
      ultraRare: trophy.rank === 'S',
      gear: {
        subCategoryLabel: 'Guild Conquest Trophy',
        classAlignment: `Rank ${trophy.rank} Adventurers`,
        tracksRankPips: false,
        baseSellRange: 'Priceless Milestone Trophy',
        statProfile: `Proof of defeating Rank ${trophy.rank} Raid Champions`,
        perkSummary: trophy.perk,
        trophyRank: trophy.rank,
      },
    });
  }

  return entries;
}

function buildWeaponEntries(): CodexEntry[] {
  const entries: CodexEntry[] = [];

  for (const tpl of LOOT_TEMPLATES) {
    if (tpl.category === 'shields' || tpl.category === 'relics') continue;
    const catLabel = formatLootCategoryLabel(tpl.category);
    const sourceLabel =
      tpl.sourceClass === 'any'
        ? 'defeated Adventurers'
        : `defeated ${tpl.sourceClass[0].toUpperCase() + tpl.sourceClass.slice(1)}s`;

    const accentByCat: Record<LootCategoryId, string> = {
      swords: '#F59E0B',
      heavy: '#EF4444',
      ranged: '#10B981',
      magic: '#C084FC',
      shields: '#38BDF8',
      relics: '#FACC15',
    };

    entries.push({
      id: `wpn:${tpl.id}`,
      category: 'weapons',
      subFilter: tpl.category,
      name: tpl.name,
      lockedSlotLabel: `Weapon • ${catLabel}`,
      discoveryHint: `Loot this ${catLabel} from ${sourceLabel} into your Vault to reveal.`,
      lore: LOOT_LORE[tpl.id] ?? tpl.perkSummary,
      silhouette: mapLootSilhouette(tpl),
      accentHex: accentByCat[tpl.category],
      gear: {
        templateId: tpl.id,
        subCategoryLabel: catLabel,
        classAlignment: formatSourceClassLabel(tpl.sourceClass),
        tracksRankPips: true,
        baseSellRange: `${LOOT_RANK_SPECS.E.baseSellGold} G (E) → ${LOOT_RANK_SPECS.S.baseSellGold} G (S)`,
        statProfile: formatPrimaryStatLabel(tpl),
        perkSummary: tpl.perkSummary,
      },
    });
  }

  return entries;
}

const DM_CODEX_SPELLS: readonly {
  id: string;
  name: string;
  unlockRank: DungeonRank;
  cooldownSec: number;
  accentHex: string;
  effectSummary: string;
  lore: string;
  ultraRare?: boolean;
}[] = [
  {
    id: 'shadow_bolt',
    name: 'Shadow Bolt',
    unlockRank: 'E',
    cooldownSec: 4.0,
    accentHex: '#E879F9',
    effectSummary: 'Fires a high-velocity amethyst lance from your Dungeon Master staff directly at the closest or targeted Adventurer.',
    lore: 'The signature wrath of a newly awakened Core Master—sharp, relentless, and scaling stronger with every Dungeon Core level.',
  },
  {
    id: 'dark_rally',
    name: 'Dark Rally',
    unlockRank: 'D',
    cooldownSec: 16.0,
    accentHex: '#F59E0B',
    effectSummary: 'Ignites every living Garrison monster with +25% DMG and +25% Attack Speed for 6.0 seconds.',
    lore: 'An echoing subterranean war-cry that sets torchlight blazing across every defender’s weapon.',
  },
  {
    id: 'overcharge',
    name: 'Trap Overcharge',
    unlockRank: 'C',
    cooldownSec: 20.0,
    accentHex: '#38BDF8',
    effectSummary: 'Instantly resets every Dungeon Trap cooldown and supercharges their next trigger for massive bonus lethality.',
    lore: 'Surges raw Core lightning through concealed spring plates, dart conduits, and frost runes simultaneously.',
  },
  {
    id: 'void_rift',
    name: 'Void Rift',
    unlockRank: 'A',
    cooldownSec: 28.0,
    accentHex: '#C026D3',
    effectSummary: 'Tears open a 3.0-second abyssal vortex that drags nearby Adventurers inward while shredding them for 45 DPS.',
    lore: 'Forbidden gravity sorcery reserved for Rank A Overlords—collapsing entire raid formations into crushing darkness.',
    ultraRare: true,
  },
];

function mapElementSilhouette(el: MagicElementId): SilhouetteType {
  switch (el) {
    case 'earth':
      return 'earth';
    case 'fire':
      return 'fire';
    case 'air':
      return 'air';
    case 'water':
      return 'water';
    case 'healing':
      return 'healing';
    case 'light':
      return 'light';
    case 'darkness':
      return 'darkness';
  }
}

function buildSpellEffectDetail(sp: SpellDef): string {
  const bits: string[] = [sp.summary];
  if (sp.dmgMult > 0) bits.push(`${Math.round(sp.dmgMult * 100)}% Spell Power`);
  if (sp.aoeRadius) bits.push(`${sp.aoeRadius.toFixed(1)}-Tile AoE`);
  if (sp.projectileCount && sp.projectileCount > 1) bits.push(`${sp.projectileCount} Projectiles`);
  if (sp.healPct) bits.push(`Restores ${Math.round(sp.healPct * 100)}% HP`);
  if (sp.stunSec) bits.push(`${sp.stunSec.toFixed(1)}s Stun`);
  if (sp.slowPct && sp.slowSec) {
    bits.push(`-${Math.round(sp.slowPct * 100)}% Speed (${sp.slowSec.toFixed(1)}s)`);
  }
  if (sp.burnDpsMult && sp.burnSec) bits.push(`Burns ${sp.burnSec.toFixed(1)}s`);
  if (sp.lifestealPct) bits.push(`${Math.round(sp.lifestealPct * 100)}% Drain`);
  if (sp.shieldHits) bits.push(`Blocks ${sp.shieldHits} Hits`);
  return bits.join(' • ');
}

function buildSpellLore(sp: SpellDef, elName: string, isRare: boolean): string {
  if (isRare) {
    return `An ultra-rare 1.5% ${elName} incantation unlocked only by casters of Level ${sp.unlockLevel}+—crackling with mythic radiance rarely seen in mortal lifetimes.`;
  }
  const tierFlavor: Record<SpellTier, string> = {
    1: `Foundational ${elName} craft mastered by fledgling spellcasters entering their first dungeon.`,
    2: `Adept ${elName} weave honed through dozens of skirmishes along subterranean chasms.`,
    3: `Veteran ${elName} invocation feared by unarmored goblin and spider packs alike.`,
    4: `Masterwork ${elName} sorcery capable of reshaping an entire corridor in a heartbeat.`,
    5: `Cataclysmic Tier 5 ${elName} pinnacle art—wielded only by legendary Level 75+ arch-casters.`,
  };
  return tierFlavor[sp.tier];
}

function buildSpellEntries(): CodexEntry[] {
  const entries: CodexEntry[] = [];

  for (const dm of DM_CODEX_SPELLS) {
    entries.push({
      id: getDmSpellCodexId(dm.id),
      category: 'spells',
      subFilter: 'dm',
      name: dm.name,
      lockedSlotLabel: `DM Spell • Rank ${dm.unlockRank}`,
      discoveryHint:
        dm.unlockRank === 'E'
          ? 'Cast Shadow Bolt during a Raid to record it in your Codex.'
          : `Advance to Dungeon Rank ${dm.unlockRank} and unleash this Overlord Spell in battle.`,
      lore: dm.lore,
      silhouette: 'arcane',
      accentHex: dm.accentHex,
      ultraRare: dm.ultraRare,
      spell: {
        isDmSpell: true,
        elementId: 'shadow',
        elementLabel: 'OVERLORD ART',
        isUltraRareElement: false,
        tier: 0,
        tierLabel: `DM Spell • Rank ${dm.unlockRank}`,
        unlockRequirement: `Dungeon Rank ${dm.unlockRank}`,
        cooldownSec: dm.cooldownSec,
        effectSummary: dm.effectSummary,
      },
    });
  }

  for (const sp of SPELL_GRIMOIRE) {
    const elDef = getElementById(sp.elementId) ?? MAGIC_ELEMENTS[0];
    const isRare = Boolean(elDef.rare);
    entries.push({
      id: getElementalSpellCodexId(sp.id),
      category: 'spells',
      subFilter: sp.elementId,
      name: sp.name,
      lockedSlotLabel: `Tier ${sp.tier} • ${isRare ? `★ ${elDef.name}` : elDef.name}`,
      discoveryHint: isRare
        ? `Witness a Level ${sp.unlockLevel}+ ${elDef.name} Mage or Magic Monster cast this 1.5% ultra-rare spell.`
        : `Witness a Level ${sp.unlockLevel}+ ${elDef.name} Mage or Magic Monster cast this Tier ${sp.tier} spell.`,
      lore: buildSpellLore(sp, elDef.name, isRare),
      silhouette: mapElementSilhouette(sp.elementId),
      accentHex: elDef.glowHex,
      ultraRare: isRare,
      spell: {
        isDmSpell: false,
        elementId: sp.elementId,
        elementLabel: elDef.name.toUpperCase(),
        isUltraRareElement: isRare,
        tier: sp.tier,
        tierLabel: `Tier ${sp.tier} • Lv ${sp.unlockLevel}+`,
        unlockRequirement: `Caster Level ${sp.unlockLevel}+`,
        cooldownSec: sp.cooldown,
        effectSummary: buildSpellEffectDetail(sp),
      },
    });
  }

  return entries;
}

export const CODEX_ENTRIES: readonly CodexEntry[] = [
  ...buildMonsterEntries(),
  ...buildItemEntries(),
  ...buildWeaponEntries(),
  ...buildSpellEntries(),
];

export const CODEX_ENTRY_MAP: ReadonlyMap<string, CodexEntry> = new Map(
  CODEX_ENTRIES.map((e) => [e.id, e]),
);

export const CODEX_TOTAL_COUNT = CODEX_ENTRIES.length;

export function getCodexEntryById(id: string): CodexEntry | null {
  return CODEX_ENTRY_MAP.get(id) ?? null;
}

export function getCodexEntriesByCategory(category: CodexCategoryId): CodexEntry[] {
  return CODEX_ENTRIES.filter((e) => e.category === category);
}

// =========================================================================
// PURE DISCOVERY STATE & BOUNTY ENGINE
// =========================================================================

export function createEmptyCodexProgress(): CodexProgress {
  return {
    discoveredIds: [],
    unreadIds: [],
    itemRanks: {},
    claimedMilestones: [],
    retroSynced: false,
  };
}

export function sanitizeCodexProgress(raw: unknown): CodexProgress {
  if (!raw || typeof raw !== 'object') {
    return createEmptyCodexProgress();
  }
  const obj = raw as Record<string, unknown>;
  const validRanks = new Set<string>(RANK_ORDER);

  const discoveredSet = new Set<string>();
  if (Array.isArray(obj.discoveredIds)) {
    for (const id of obj.discoveredIds) {
      if (typeof id === 'string' && CODEX_ENTRY_MAP.has(id)) {
        discoveredSet.add(id);
      }
    }
  }

  const unreadSet = new Set<string>();
  if (Array.isArray(obj.unreadIds)) {
    for (const id of obj.unreadIds) {
      if (typeof id === 'string' && discoveredSet.has(id)) {
        unreadSet.add(id);
      }
    }
  }

  const itemRanks: Record<string, DungeonRank[]> = {};
  if (obj.itemRanks && typeof obj.itemRanks === 'object') {
    for (const [entryId, ranks] of Object.entries(obj.itemRanks as Record<string, unknown>)) {
      if (!CODEX_ENTRY_MAP.has(entryId) || !Array.isArray(ranks)) continue;
      const cleaned = Array.from(
        new Set(ranks.filter((r): r is DungeonRank => typeof r === 'string' && validRanks.has(r))),
      ).sort((a, b) => RANK_ORDER.indexOf(a) - RANK_ORDER.indexOf(b));
      if (cleaned.length > 0) {
        itemRanks[entryId] = cleaned;
        discoveredSet.add(entryId);
      }
    }
  }

  const validThresholds = new Set(CODEX_MILESTONES.map((m) => m.threshold));
  const claimedSet = new Set<number>();
  if (Array.isArray(obj.claimedMilestones)) {
    for (const n of obj.claimedMilestones) {
      if (typeof n === 'number' && validThresholds.has(n)) {
        claimedSet.add(n);
      }
    }
  }

  return {
    discoveredIds: Array.from(discoveredSet),
    unreadIds: Array.from(unreadSet),
    itemRanks,
    claimedMilestones: Array.from(claimedSet).sort((a, b) => a - b),
    retroSynced: Boolean(obj.retroSynced),
  };
}

export interface CodexDiscoveryResult {
  next: CodexProgress;
  isNewEntry: boolean;
  isNewRankPip: boolean;
  isUltraRare: boolean;
  entry: CodexEntry | null;
}

export function recordCodexDiscovery(
  progress: CodexProgress,
  entryId: string,
  opts?: { rank?: DungeonRank; markUnread?: boolean },
): CodexDiscoveryResult {
  const entry = CODEX_ENTRY_MAP.get(entryId) ?? null;
  if (!entry) {
    return {
      next: progress,
      isNewEntry: false,
      isNewRankPip: false,
      isUltraRare: false,
      entry: null,
    };
  }

  const markUnread = opts?.markUnread ?? true;
  const alreadyDiscovered = progress.discoveredIds.includes(entryId);
  const existingRanks = progress.itemRanks[entryId] ?? [];
  const wantsRankPip = Boolean(opts?.rank && entry.gear?.tracksRankPips);
  const isNewRankPip = Boolean(
    wantsRankPip && opts?.rank && !existingRanks.includes(opts.rank),
  );

  if (alreadyDiscovered && !isNewRankPip) {
    return {
      next: progress,
      isNewEntry: false,
      isNewRankPip: false,
      isUltraRare: false,
      entry,
    };
  }

  const nextDiscovered = alreadyDiscovered
    ? progress.discoveredIds
    : [...progress.discoveredIds, entryId];

  const nextUnread =
    markUnread && (!alreadyDiscovered || (opts?.rank === 'S' && isNewRankPip))
      ? progress.unreadIds.includes(entryId)
        ? progress.unreadIds
        : [...progress.unreadIds, entryId]
      : progress.unreadIds;

  let nextItemRanks = progress.itemRanks;
  if (isNewRankPip && opts?.rank) {
    const merged = [...existingRanks, opts.rank].sort(
      (a, b) => RANK_ORDER.indexOf(a) - RANK_ORDER.indexOf(b),
    );
    nextItemRanks = { ...progress.itemRanks, [entryId]: merged };
  }

  const isUltraRare = Boolean(
    entry.ultraRare || (opts?.rank === 'S' && isNewRankPip),
  );

  return {
    next: {
      ...progress,
      discoveredIds: nextDiscovered,
      unreadIds: nextUnread,
      itemRanks: nextItemRanks,
    },
    isNewEntry: !alreadyDiscovered,
    isNewRankPip,
    isUltraRare,
    entry,
  };
}

export function markCodexEntryRead(
  progress: CodexProgress,
  entryId: string,
): CodexProgress {
  if (!progress.unreadIds.includes(entryId)) return progress;
  return {
    ...progress,
    unreadIds: progress.unreadIds.filter((id) => id !== entryId),
  };
}

export function getCodexCategoryStats(
  progress: CodexProgress,
  category: CodexCategoryId,
): { discovered: number; total: number; unread: number } {
  const discoveredSet = new Set(progress.discoveredIds);
  const unreadSet = new Set(progress.unreadIds);
  let discovered = 0;
  let total = 0;
  let unread = 0;
  for (const e of CODEX_ENTRIES) {
    if (e.category !== category) continue;
    total++;
    if (discoveredSet.has(e.id)) discovered++;
    if (unreadSet.has(e.id)) unread++;
  }
  return { discovered, total, unread };
}

export function getClaimableCodexMilestone(
  progress: CodexProgress,
): CodexMilestone | null {
  const count = progress.discoveredIds.length;
  for (const m of CODEX_MILESTONES) {
    if (count >= m.threshold && !progress.claimedMilestones.includes(m.threshold)) {
      return m;
    }
  }
  return null;
}

export function getNextCodexMilestone(
  progress: CodexProgress,
): CodexMilestone | null {
  for (const m of CODEX_MILESTONES) {
    if (!progress.claimedMilestones.includes(m.threshold)) {
      return m;
    }
  }
  return null;
}

export function claimCodexMilestone(
  progress: CodexProgress,
  threshold: number,
): { next: CodexProgress; rewardGold: number } {
  const milestone = CODEX_MILESTONES.find((m) => m.threshold === threshold);
  if (!milestone) return { next: progress, rewardGold: 0 };
  if (progress.discoveredIds.length < milestone.threshold) {
    return { next: progress, rewardGold: 0 };
  }
  if (progress.claimedMilestones.includes(threshold)) {
    return { next: progress, rewardGold: 0 };
  }
  return {
    next: {
      ...progress,
      claimedMilestones: [...progress.claimedMilestones, threshold].sort((a, b) => a - b),
    },
    rewardGold: milestone.rewardGold,
  };
}

/**
 * Retroactively synchronizes an existing saved dungeon into the Discovery Codex
 * without flooding unread badges or spoiling undiscovered content.
 */
export function syncCodexFromExistingState(
  progress: CodexProgress,
  state: {
    monsters: readonly PlacedMonster[];
    lootVault: readonly LootItem[];
    trophies: TrophyCounts;
    rank: DungeonRank;
    wave: number;
  },
): CodexProgress {
  let current = progress;

  // 1. Stationed monsters (and their prior evolution stages back to Stage 1)
  for (const mon of state.monsters) {
    if (mon.isThrall) {
      current = recordCodexDiscovery(current, 'mon:shadow_thrall', { markUnread: false }).next;
    } else {
      const cat = getMonsterCatalogItem(mon.monsterId);
      if (cat) {
        const maxStg = Math.max(1, mon.stage || 1);
        for (let stg = 1; stg <= maxStg; stg++) {
          const cid = getMonsterStageCodexId(mon.monsterId, stg, mon.evolutionBranch ?? null);
          current = recordCodexDiscovery(current, cid, { markUnread: false }).next;
        }
      }
    }
    if (mon.equippedItem) {
      current = recordCodexDiscovery(current, getLootCodexId(mon.equippedItem), {
        rank: mon.equippedItem.rank,
        markUnread: false,
      }).next;
    }
  }

  // 2. Stored Loot Vault weapons & items (with exact Rank pips)
  for (const item of state.lootVault) {
    current = recordCodexDiscovery(current, getLootCodexId(item), {
      rank: item.rank,
      markUnread: false,
    }).next;
  }

  // 3. Earned Adventurer Rank Trophies
  for (const r of ['D', 'C', 'B', 'A', 'S'] as const) {
    if ((state.trophies[r] ?? 0) > 0) {
      current = recordCodexDiscovery(current, getTrophyCodexId(r), { markUnread: false }).next;
    }
  }
  if (state.wave > 1) {
    current = recordCodexDiscovery(current, getTrophyCodexId('E'), { markUnread: false }).next;
  }

  // 4. Unlocked Dungeon Master Spells (only once the player has started progressing or has a save)
  const hasAnyProgress =
    state.monsters.length > 0 ||
    state.lootVault.length > 0 ||
    state.wave > 1 ||
    state.rank !== 'E';
  if (hasAnyProgress) {
    for (const dm of DM_CODEX_SPELLS) {
      if (isRankUnlocked(state.rank, dm.unlockRank)) {
        current = recordCodexDiscovery(current, getDmSpellCodexId(dm.id), {
          markUnread: false,
        }).next;
      }
    }
  }

  if (current === progress && progress.retroSynced) {
    return progress;
  }
  return { ...current, retroSynced: true };
}

// =========================================================================
// STEP 1 PRESERVED: HOW TO PLAY 4-PAGE GUIDE
// =========================================================================

export interface HowToPlayPage {
  id: number;
  title: string;
  body: string;
  iconKey: 'labyrinth' | 'command' | 'evolution' | 'loot';
}

export const HOW_TO_PLAY_PAGES: HowToPlayPage[] = [
  {
    id: 1,
    title: 'BUILD YOUR SHADOW LABYRINTH',
    body: 'Sculpt twisting corridors using walls, deadly traps, and monster squads. One path from the Entrance Gate to your Dungeon Core must always stay open—removing walls always refunds 100% Gold!',
    iconKey: 'labyrinth',
  },
  {
    id: 2,
    title: 'WALK YOUR HALLS OR COMMAND ABOVE',
    body: 'Walk directly through your 3D dungeon as the Dungeon Master with your thumbstick, or tap once to lift into Isometric Architect View for effortless building. Unleash active DM spells during Raids!',
    iconKey: 'command',
  },
  {
    id: 3,
    title: 'EVOLVE, CAPTURE & RESPECT PERMADEATH',
    body: 'Surviving monsters level up and evolve across multi-stage family trees! At higher Dungeon Ranks, capture defeated adventurers to mine gold or serve you. Beware: if a monster falls at 0 HP, it—and its equipped gear—are gone forever!',
    iconKey: 'evolution',
  },
  {
    id: 4,
    title: 'HUNT E–S GEAR & 7 MAGIC ELEMENTS',
    body: 'Defeated adventurers drop Rank E to S weapons & items—sell them for Gold or risk equipping them on your champions! Watch for ultra-rare Light & Darkness mages and unlock every secret inside your 4-Tab Codex.',
    iconKey: 'loot',
  },
];
