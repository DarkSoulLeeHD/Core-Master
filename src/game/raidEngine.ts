import {
  CAVERN_CORE_COL,
  CAVERN_CORE_ROW,
  CAVERN_GATE_COL,
  CAVERN_GATE_ROW,
  CAVERN_TILE_SIZE,
  cavernGridToWorld,
  findCavernPath,
} from './cavernLayout';
import type { GridCoord } from './cryptPhysics';
import {
  buildSolidBlockedSet,
  type PlacedMonster,
  type PlacedStructure,
} from './dungeonState';
import {
  getCoreTier,
  getElementById,
  isRankUnlocked,
  type DungeonRank,
  type MagicElementId,
} from './shopCatalog';
import {
  applyMonsterXp,
  createAdventurerProfile,
  getAdventurerPersonalityById,
  getWaveBlueprint,
  type AdventurerProfile,
} from './adventurerCatalog';
import { getCurrentEvolutionNode } from './evolutionCatalog';
import {
  computeMonsterEffectiveStats,
  createLootItem,
  rollAdventurerLootDrop,
  type LootItem,
  type MonsterEffectiveStats,
} from './lootCatalog';
import { getEndlessWaveModifiers } from './overlordFinale';
import {
  getUnlockedSpellsForElementAndLevel,
  type SpellDef,
} from './spellGrimoire';

export interface WorldLootDrop {
  id: string;
  item: LootItem;
  worldX: number;
  worldZ: number;
  spawnedAt: number;
  collected: boolean;
}

export type DmSpellId = 'shadow_bolt' | 'dark_rally' | 'overcharge' | 'void_rift';

export const DM_SPELL_META: Record<
  DmSpellId,
  {
    id: DmSpellId;
    name: string;
    shortLabel: string;
    cooldown: number;
    unlockRank: DungeonRank;
    accentHex: string;
  }
> = {
  shadow_bolt: {
    id: 'shadow_bolt',
    name: 'Shadow Bolt',
    shortLabel: 'BOLT',
    cooldown: 4.0,
    unlockRank: 'E',
    accentHex: '#E879F9',
  },
  dark_rally: {
    id: 'dark_rally',
    name: 'Dark Rally',
    shortLabel: 'RALLY',
    cooldown: 16.0,
    unlockRank: 'D',
    accentHex: '#F59E0B',
  },
  overcharge: {
    id: 'overcharge',
    name: 'Trap Overcharge',
    shortLabel: 'OVRCH',
    cooldown: 20.0,
    unlockRank: 'C',
    accentHex: '#38BDF8',
  },
  void_rift: {
    id: 'void_rift',
    name: 'Void Rift',
    shortLabel: 'VOID',
    cooldown: 28.0,
    unlockRank: 'A',
    accentHex: '#C026D3',
  },
};

export const RECALL_COOLDOWN_SEC = 12.0;

export interface ScheduledSpawn {
  profile: AdventurerProfile;
  spawnAt: number;
}

export interface LiveAdventurer {
  profile: AdventurerProfile;
  worldX: number;
  worldZ: number;
  facingYaw: number;
  path: GridCoord[];
  pathIndex: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  atkCooldown: number;
  skillCooldown: number;
  spellCooldowns: number[];
  spellCycleIndex: number;
  // Active status effects
  slowTimer: number;
  slowAmount: number;
  freezeTimer: number;
  burnTimer: number;
  burnDps: number;
  bastionTimer: number; // Tank Iron Bastion 50% DR
  armorBuffTimer: number;
  armorBuffAmount: number;
  dmgReduceTimer: number;
  dmgReduceAmount: number;
  reflectTimer: number;
  reflectPct: number;
  speedBuffTimer: number;
  speedBuffAmount: number;
  shieldHits: number;
  armorShredTimer: number;
  armorShredPct: number;
  // Visual animation timers
  walkCycle: number;
  atkAnim: number;
  castAnim: number;
  hitFlash: number;
  barkText: string | null;
  barkTimer: number;
  barkCooldown: number;
  engagedMonsterId: string | null;
  reachedCore: boolean;
}

export interface LiveCombatMonster {
  id: string;
  data: PlacedMonster;
  effectiveStats: MonsterEffectiveStats;
  worldX: number;
  worldZ: number;
  homeX: number;
  homeZ: number;
  facingYaw: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  recalled: boolean;
  atkCooldown: number;
  alertTimer: number; // Crimson '!' when raid starts
  rallyTimer: number; // Dark Rally buff
  slowTimer: number;
  slowAmount: number;
  stunTimer: number;
  burnTimer: number;
  burnDps: number;
  cursedTimer: number;
  walkCycle: number;
  atkAnim: number;
  hitFlash: number;
  levelUpFlash: number;
  lowHpAlert: boolean;
  lowHpNotified: boolean;
  auraDmgBonus: number;
  auraSpdBonus: number;
  auraRegenPerSec: number;
}

export interface LiveTrapState {
  structure: PlacedStructure;
  worldX: number;
  worldZ: number;
  cooldown: number;
  maxCooldown: number;
  overcharged: boolean;
  triggerAnim: number;
}

export interface LiveProjectile {
  id: string;
  kind:
    | 'shadow_bolt'
    | 'arrow'
    | 'dart'
    | 'spell'
    | 'monster_magic'
    | 'core_zap'
    | 'gold_coin';
  fromX: number;
  fromY: number;
  fromZ: number;
  toX: number;
  toY: number;
  toZ: number;
  x: number;
  y: number;
  z: number;
  progress: number;
  duration: number;
  colorHex: string;
  scale: number;
  elementId?: MagicElementId | 'shadow';
  tier?: number;
  targetId?: string;
}

export interface LiveCombatEffect {
  id: string;
  kind:
    | 'void_rift'
    | 'dark_rally'
    | 'aoe_burst'
    | 'recall_portal'
    | 'level_up'
    | 'ultra_rare_beam'
    | 'capture_snare'
    | 'core_shatter';
  x: number;
  z: number;
  radius: number;
  colorHex: string;
  elapsed: number;
  duration: number;
  tickTimer?: number;
  dps?: number;
  pullForce?: number;
}

export type RaidEvent =
  | {
      type: 'floating_text';
      x: number;
      y: number;
      z: number;
      text: string;
      colorHex: string;
      scale?: number;
      isCrit?: boolean;
    }
  | {
      type: 'adventurer_spawned';
      adventurer: LiveAdventurer;
      ultraRareElement: 'light' | 'darkness' | null;
    }
  | {
      type: 'adventurer_slain';
      adventurerId: string;
      rank: DungeonRank;
      goldDrop: number;
      x: number;
      z: number;
    }
  | {
      type: 'adventurer_captured';
      profile: AdventurerProfile;
      goldDrop: number;
      x: number;
      z: number;
    }
  | {
      type: 'monster_level_up';
      monsterId: string;
      monsterName: string;
      newLevel: number;
      x: number;
      z: number;
    }
  | {
      type: 'monster_permadeath';
      monsterId: string;
      monsterName: string;
      level: number;
      stage?: number;
      lostGearName?: string;
      lostGearRank?: DungeonRank;
      x: number;
      z: number;
    }
  | {
      type: 'monster_recalled';
      monsterId: string;
      monsterName: string;
      x: number;
      z: number;
    }
  | {
      type: 'loot_dropped';
      drop: WorldLootDrop;
    }
  | {
      type: 'loot_collected';
      drop: WorldLootDrop;
    }
  | {
      type: 'trap_triggered';
      itemId: PlacedStructure['itemId'];
      x: number;
      z: number;
      overcharged: boolean;
    }
  | {
      type: 'spell_cast';
      spellId?: string;
      spellName: string;
      elementId: MagicElementId | 'shadow';
      tier?: number;
      x: number;
      z: number;
      targetX?: number;
      targetZ?: number;
      radius?: number;
    }
  | {
      type: 'melee_slash';
      x: number;
      y: number;
      z: number;
      yaw: number;
      colorHex: string;
      radius: number;
      heavy?: boolean;
    }
  | {
      type: 'shield_block';
      x: number;
      y: number;
      z: number;
      yaw: number;
    }
  | {
      type: 'frost_shatter';
      x: number;
      z: number;
    }
  | {
      type: 'trap_overcharge_bolt';
      x: number;
      z: number;
    }
  | {
      type: 'monster_low_hp';
      monsterId: string;
      monsterName: string;
    }
  | {
      type: 'core_damaged';
      damage: number;
      remainingHp: number;
    }
  | {
      type: 'hit_sfx';
      kind: 'melee' | 'melee_heavy' | 'arrow' | 'magic' | 'shield_block';
    }
  | { type: 'raid_victory' }
  | { type: 'raid_defeat' };

export interface ActiveBossThreat {
  adventurerId: string;
  title: string;
  rank: DungeonRank;
  level: number;
  classId: AdventurerProfile['classId'];
  elementId: MagicElementId | null;
  isUltraRare: boolean;
  isBoss: boolean;
  hp: number;
  maxHp: number;
  isTargeted: boolean;
}

export interface RaidSummary {
  wave: number;
  goldEarned: number;
  minerBonusGold: number;
  survivors: number;
  initialMonsters: number;
  trophies: DungeonRank[];
  capturedAdventurers: AdventurerProfile[];
  collectedLoot: LootItem[];
  leveledUp: Array<{ name: string; level: number }>;
  slainMonsters: Array<{
    id: string;
    name: string;
    level: number;
    stage?: number;
    lostGearName?: string;
    lostGearRank?: DungeonRank;
  }>;
}

export interface RaidSessionState {
  wave: number;
  endlessMode: boolean;
  recallsUsed: number;
  phase: 'active' | 'victory' | 'defeat';
  elapsed: number;
  coreHp: number;
  coreMaxHp: number;
  coreLevel: number;
  coreZapCooldown: number;
  totalFoes: number;
  defeatedFoes: number;
  spawnQueue: ScheduledSpawn[];
  adventurers: LiveAdventurer[];
  monsters: LiveCombatMonster[];
  traps: LiveTrapState[];
  structures: readonly PlacedStructure[];
  blockedKeys: ReadonlySet<string>;
  basePath: GridCoord[];
  projectiles: LiveProjectile[];
  effects: LiveCombatEffect[];
  dmCooldowns: Record<DmSpellId, number>;
  recallCooldown: number;
  targetedAdventurerId: string | null;
  selectedMonsterId: string | null;
  captureMode: boolean;
  freePrisonCells: number;
  trapDamageBonusPct: number;
  dmCooldownReductionPct: number;
  minerBonusGold: number;
  capturedProfiles: AdventurerProfile[];
  lootDrops: WorldLootDrop[];
  collectedLoot: LootItem[];
  goldEarned: number;
  trophiesEarned: DungeonRank[];
  slainMonsters: Array<{
    id: string;
    name: string;
    level: number;
    stage?: number;
    lostGearName?: string;
    lostGearRank?: DungeonRank;
  }>;
  leveledUpMap: Map<string, { name: string; level: number }>;
  initialMonsterCount: number;
  nextVfxSeq: number;
}

function getTrapCooldown(itemId: PlacedStructure['itemId']): number {
  switch (itemId) {
    case 'floor_spikes':
      return 3.0;
    case 'sticky_tar_pit':
      return 0.6;
    case 'dart_wall':
      return 2.5;
    case 'flame_jet':
      return 4.5;
    case 'frost_rune':
      return 5.0;
    case 'void_sawblade':
      return 2.2;
    default:
      return 3.0;
  }
}

export function createRaidSession(params: {
  wave: number;
  coreLevel: number;
  monsters: readonly PlacedMonster[];
  monsterStartPositions?: ReadonlyMap<string, { x: number; z: number; yaw: number }>;
  structures: readonly PlacedStructure[];
  endlessMode?: boolean;
  captureMode?: boolean;
  freePrisonCells?: number;
  trapDamageBonusPct?: number;
  dmCooldownReductionPct?: number;
  minerBonusGold?: number;
  rng?: () => number;
}): RaidSessionState {
  const rng = params.rng ?? Math.random;
  const endlessMode = Boolean(params.endlessMode);
  const endlessMods = getEndlessWaveModifiers(params.wave, endlessMode);
  const blueprint = getWaveBlueprint(params.wave, endlessMode);
  const coreTier = getCoreTier(params.coreLevel);
  const blockedKeys = buildSolidBlockedSet(params.structures);
  const basePath =
    findCavernPath(
      { col: CAVERN_GATE_COL, row: CAVERN_GATE_ROW },
      { col: CAVERN_CORE_COL, row: CAVERN_CORE_ROW },
      blockedKeys,
    ) ?? [
      { col: CAVERN_GATE_COL, row: CAVERN_GATE_ROW },
      { col: CAVERN_CORE_COL, row: CAVERN_CORE_ROW },
    ];

  // Build ordered spawn queue (Vanguard Tanks always lead Parties!)
  const spawnQueue: ScheduledSpawn[] = [];
  let tCursor = 0.6;
  let advSeq = 1;
  let partySeq = 1;
  const partyId = blueprint.groups.some((g) => g.isParty)
    ? `party-${params.wave}-${partySeq++}`
    : null;

  const endlessScaleMult = endlessMods.isEndlessExpedition
    ? 1 + Math.max(0, params.wave - 26) * 0.055 + (endlessMods.isEndlessBossWave ? 0.14 : 0)
    : 1;

  for (const grp of blueprint.groups) {
    for (let i = 0; i < grp.count; i++) {
      const lv =
        grp.minLevel === grp.maxLevel
          ? grp.minLevel
          : grp.minLevel + Math.floor(rng() * (grp.maxLevel - grp.minLevel + 1));
      const baseProfile = createAdventurerProfile({
        id: `adv-w${params.wave}-${advSeq++}`,
        classId: grp.classId,
        rank: grp.rank,
        level: lv,
        partyId: grp.isParty ? partyId : null,
        ultraRareChance: endlessMods.isEndlessExpedition
          ? endlessMods.ultraRareMageChance
          : undefined,
        rng,
      });
      // Step 6 Early-Game Balance Fix: Waves 1-6 -18% HP & -15% DMG; Waves 1-5 +25% Gold!
      // Step 9 Endless Mode: +25% Gold & escalating expedition threat!
      const isEarlyCombat = params.wave <= 6;
      const isEarlyGold = params.wave <= 5;
      const profile: AdventurerProfile = {
        ...baseProfile,
        maxHp: isEarlyCombat
          ? Math.max(22, Math.round(baseProfile.maxHp * 0.82))
          : Math.round(baseProfile.maxHp * endlessScaleMult),
        dmg: isEarlyCombat
          ? Math.max(5, Math.round(baseProfile.dmg * 0.85))
          : Math.round(baseProfile.dmg * (1 + (endlessScaleMult - 1) * 0.75)),
        goldDrop: isEarlyGold
          ? Math.round(baseProfile.goldDrop * 1.25)
          : Math.round(baseProfile.goldDrop * endlessMods.goldBonusMult),
      };
      spawnQueue.push({ profile, spawnAt: tCursor });
      tCursor += grp.staggerSec;
    }
  }

  const liveMonsters: LiveCombatMonster[] = params.monsters.map((m) => {
    const home = cavernGridToWorld(m.col, m.row);
    const livePos = params.monsterStartPositions?.get(m.id);
    const effectiveStats = computeMonsterEffectiveStats(m, params.structures, {
      allMonsters: params.monsters,
    });

    return {
      id: m.id,
      data: { ...m, hp: m.maxHp },
      effectiveStats,
      worldX: livePos ? livePos.x : home.x,
      worldZ: livePos ? livePos.z : home.z,
      homeX: home.x,
      homeZ: home.z,
      facingYaw: livePos ? livePos.yaw : Math.PI,
      hp: effectiveStats.effectiveMaxHp,
      maxHp: effectiveStats.effectiveMaxHp,
      alive: true,
      recalled: false,
      atkCooldown: 0.25,
      alertTimer: 1.75, // Snaps out of campfire chill with crisp crimson '!' alert!
      rallyTimer: 0,
      slowTimer: 0,
      slowAmount: 0,
      stunTimer: 0,
      burnTimer: 0,
      burnDps: 0,
      cursedTimer: 0,
      walkCycle: 0,
      atkAnim: 0,
      hitFlash: 0,
      levelUpFlash: 0,
      lowHpAlert: false,
      lowHpNotified: false,
      auraDmgBonus: effectiveStats.auraDmgBonus,
      auraSpdBonus: effectiveStats.auraSpdBonus,
      auraRegenPerSec: effectiveStats.auraRegenPerSec,
    };
  });

  const traps: LiveTrapState[] = params.structures
    .filter((s) => s.category === 'trap' || s.itemId === 'barbed_wall')
    .map((s) => {
      const w = cavernGridToWorld(s.col, s.row);
      return {
        structure: s,
        worldX: w.x,
        worldZ: w.z,
        cooldown: 0,
        maxCooldown: getTrapCooldown(s.itemId),
        overcharged: false,
        triggerAnim: 0,
      };
    });

  return {
    wave: params.wave,
    endlessMode,
    recallsUsed: 0,
    phase: 'active',
    elapsed: 0,
    coreHp: coreTier.maxHp,
    coreMaxHp: coreTier.maxHp,
    coreLevel: params.coreLevel,
    coreZapCooldown: 1.5,
    totalFoes: spawnQueue.length,
    defeatedFoes: 0,
    spawnQueue,
    adventurers: [],
    monsters: liveMonsters,
    traps,
    structures: params.structures,
    blockedKeys,
    basePath,
    projectiles: [],
    effects: [],
    dmCooldowns: {
      shadow_bolt: 0,
      dark_rally: 0,
      overcharge: 0,
      void_rift: 0,
    },
    recallCooldown: 0,
    targetedAdventurerId: null,
    selectedMonsterId: null,
    captureMode: Boolean(params.captureMode),
    freePrisonCells: Math.max(0, Math.floor(params.freePrisonCells ?? 0)),
    trapDamageBonusPct: Math.max(0, params.trapDamageBonusPct ?? 0),
    dmCooldownReductionPct: Math.max(0, Math.min(0.45, params.dmCooldownReductionPct ?? 0)),
    minerBonusGold: Math.max(0, Math.round(params.minerBonusGold ?? 0)),
    capturedProfiles: [],
    lootDrops: [],
    collectedLoot: [],
    goldEarned: 0,
    trophiesEarned: [],
    slainMonsters: [],
    leveledUpMap: new Map(),
    initialMonsterCount: liveMonsters.length,
    nextVfxSeq: 1,
  };
}

function getCoreWorldPos(): { x: number; z: number } {
  return cavernGridToWorld(CAVERN_CORE_COL, CAVERN_CORE_ROW);
}

function addProjectile(
  state: RaidSessionState,
  proj: Omit<LiveProjectile, 'id' | 'x' | 'y' | 'z' | 'progress'>,
): void {
  state.projectiles.push({
    ...proj,
    id: `proj-${state.nextVfxSeq++}`,
    x: proj.fromX,
    y: proj.fromY,
    z: proj.fromZ,
    progress: 0,
  });
}

function addEffect(
  state: RaidSessionState,
  eff: Omit<LiveCombatEffect, 'id' | 'elapsed'>,
): void {
  state.effects.push({
    ...eff,
    id: `fx-${state.nextVfxSeq++}`,
    elapsed: 0,
  });
}

function awardXpToMonster(
  state: RaidSessionState,
  mon: LiveCombatMonster,
  xp: number,
  events: RaidEvent[],
): void {
  if (!mon.alive || xp <= 0) return;
  // Step 6 Early/Mid Pacing Balance: +30% Monster XP earned per hit/kill/wave!
  const boostedXp = Math.max(1, Math.round(xp * 1.3));
  const res = applyMonsterXp(mon.data, boostedXp);
  mon.data = res.updated;
  if (res.leveledUp) {
    mon.effectiveStats = computeMonsterEffectiveStats(mon.data, state.structures, {
      allMonsters: state.monsters.filter((m) => m.alive).map((m) => m.data),
      rallyActive: mon.rallyTimer > 0,
    });
    mon.maxHp = mon.effectiveStats.effectiveMaxHp;
    mon.hp = Math.min(mon.maxHp, mon.hp + Math.round(mon.maxHp * 0.18));
    mon.levelUpFlash = 1.6;
    state.leveledUpMap.set(mon.id, {
      name: mon.data.name,
      level: mon.data.level,
    });
    addEffect(state, {
      kind: 'level_up',
      x: mon.worldX,
      z: mon.worldZ,
      radius: 1.0,
      colorHex: '#FBBF24',
      duration: 1.1,
    });
    events.push({
      type: 'monster_level_up',
      monsterId: mon.id,
      monsterName: mon.data.name,
      newLevel: mon.data.level,
      x: mon.worldX,
      z: mon.worldZ,
    });
    events.push({
      type: 'floating_text',
      x: mon.worldX,
      y: 2.1,
      z: mon.worldZ,
      text: `LEVEL UP! Lv ${mon.data.level}`,
      colorHex: '#FBBF24',
      scale: 1.25,
    });
  }
}

function damageAdventurer(
  state: RaidSessionState,
  adv: LiveAdventurer,
  rawDamage: number,
  source: 'monster' | 'trap' | 'dm_spell' | 'core',
  events: RaidEvent[],
  killerMonster?: LiveCombatMonster,
  colorOverride?: string,
  options?: { ignoreShield?: boolean; armorShredPct?: number; isCrit?: boolean; rng?: () => number },
): number {
  if (!adv.alive) return 0;

  if (adv.shieldHits > 0 && !options?.ignoreShield) {
    adv.shieldHits -= 1;
    events.push({
      type: 'shield_block',
      x: adv.worldX,
      y: 0.95,
      z: adv.worldZ,
      yaw: adv.facingYaw,
    });
    events.push({ type: 'hit_sfx', kind: 'shield_block' });
    events.push({
      type: 'floating_text',
      x: adv.worldX,
      y: 1.92,
      z: adv.worldZ,
      text: 'BLOCKED!',
      colorHex: '#FEF08A',
      scale: 0.94,
    });
    return 0;
  }

  if (options?.armorShredPct && options.armorShredPct > 0) {
    adv.armorShredTimer = Math.max(adv.armorShredTimer, 4.0);
    adv.armorShredPct = Math.max(adv.armorShredPct, options.armorShredPct);
  }

  const pers = getAdventurerPersonalityById(adv.profile.personalityId);
  let dmg = rawDamage;
  if (source === 'trap') {
    dmg *= pers.trapDmgMult;
  }
  const hadBastionBlock = adv.bastionTimer > 0 && !options?.ignoreShield;
  if (hadBastionBlock) {
    dmg *= 0.5;
    events.push({
      type: 'shield_block',
      x: adv.worldX,
      y: 0.95,
      z: adv.worldZ,
      yaw: adv.facingYaw,
    });
    events.push({ type: 'hit_sfx', kind: 'shield_block' });
  }
  if (adv.armorBuffTimer > 0 && !options?.ignoreShield) {
    dmg *= 1 - Math.min(0.6, adv.armorBuffAmount);
  }
  if (adv.dmgReduceTimer > 0) dmg *= 1 - Math.min(0.85, adv.dmgReduceAmount);
  if (adv.armorShredTimer > 0) dmg *= 1 + adv.armorShredPct;
  if (pers.armorPenalty > 0) dmg *= 1 + pers.armorPenalty;

  const finalDmg = Math.max(1, Math.round(dmg));
  adv.hp = Math.max(0, adv.hp - finalDmg);
  adv.hitFlash = 0.085; // Crisp 80ms bright white impact flash

  const isCrit = Boolean(options?.isCrit);
  events.push({
    type: 'floating_text',
    x: adv.worldX + (Math.random() - 0.5) * 0.32,
    y: 1.85,
    z: adv.worldZ,
    text: isCrit ? `-${finalDmg}!` : hadBastionBlock ? `BLOCKED -${finalDmg}` : `-${finalDmg}`,
    colorHex:
      isCrit
        ? '#FACC15'
        : colorOverride ??
          (source === 'dm_spell'
            ? '#E879F9'
            : source === 'trap'
              ? '#F97316'
              : '#F4F1EA'),
    scale: isCrit ? 1.24 : undefined,
    isCrit,
  });

  // Reflect damage if Light Aegis of Dawn is active
  if (adv.reflectTimer > 0 && killerMonster && killerMonster.alive) {
    damageMonster(
      state,
      killerMonster,
      Math.max(1, Math.round(finalDmg * adv.reflectPct)),
      events,
      '#FEF08A',
    );
  }

  if (killerMonster && killerMonster.alive) {
    awardXpToMonster(state, killerMonster, 4, events);
  }

  // Live Raider Capture Snare (Rank C+ Capture Mode + >=1 Free Prison Cell + <= 15% HP!)
  if (
    state.captureMode &&
    state.freePrisonCells > 0 &&
    adv.hp / Math.max(1, adv.maxHp) <= 0.15
  ) {
    adv.alive = false;
    adv.hp = Math.max(1, adv.hp);
    state.freePrisonCells -= 1;
    state.defeatedFoes += 1;
    if (state.targetedAdventurerId === adv.profile.id) {
      state.targetedAdventurerId = null;
    }

    const halfGold = Math.max(5, Math.round(adv.profile.goldDrop * 0.5));
    state.goldEarned += halfGold;
    if (adv.profile.rank !== 'E') {
      state.trophiesEarned.push(adv.profile.rank);
    }
    state.capturedProfiles.push(adv.profile);

    if (killerMonster && killerMonster.alive) {
      awardXpToMonster(state, killerMonster, adv.profile.xpReward, events);
    }

    addEffect(state, {
      kind: 'capture_snare',
      x: adv.worldX,
      z: adv.worldZ,
      radius: 1.05,
      colorHex: '#C084FC',
      duration: 0.65,
    });

    events.push({
      type: 'floating_text',
      x: adv.worldX,
      y: 2.25,
      z: adv.worldZ,
      text: `CAPTURED! +${halfGold} G`,
      colorHex: '#E879F9',
      scale: 1.2,
    });
    events.push({
      type: 'adventurer_captured',
      profile: adv.profile,
      goldDrop: halfGold,
      x: adv.worldX,
      z: adv.worldZ,
    });
    return finalDmg;
  }

  if (adv.hp <= 0) {
    adv.alive = false;
    state.defeatedFoes += 1;
    if (state.targetedAdventurerId === adv.profile.id) {
      state.targetedAdventurerId = null;
    }

    // Greedy monster bonus (+25% Kill Gold)
    let gold = adv.profile.goldDrop;
    if (killerMonster && killerMonster.data.personalityId === 'greedy') {
      gold = Math.round(gold * 1.25);
    }
    state.goldEarned += gold;

    // Record Rank Trophy (Rank D+ or any rank cleanly)
    if (adv.profile.rank !== 'E') {
      state.trophiesEarned.push(adv.profile.rank);
    }

    // Award Kill XP & kill credit to killer + nearby fighting monsters + crisp amethyst +XP popup!
    if (killerMonster && killerMonster.alive) {
      killerMonster.data.kills = (killerMonster.data.kills ?? 0) + 1;
      awardXpToMonster(state, killerMonster, adv.profile.xpReward, events);
      events.push({
        type: 'floating_text',
        x: killerMonster.worldX + 0.25,
        y: 2.05,
        z: killerMonster.worldZ,
        text: `+${adv.profile.xpReward} XP`,
        colorHex: '#E879F9',
        scale: 0.78,
      });
    } else {
      for (const m of state.monsters) {
        if (m.alive && !m.recalled) {
          awardXpToMonster(
            state,
            m,
            Math.max(6, Math.round(adv.profile.xpReward * 0.45)),
            events,
          );
        }
      }
    }

    // Spawn flying gold coin VFX arcing upward!
    addProjectile(state, {
      kind: 'gold_coin',
      fromX: adv.worldX,
      fromY: 0.7,
      fromZ: adv.worldZ,
      toX: adv.worldX,
      toY: 3.4,
      toZ: adv.worldZ - 0.6,
      duration: 0.55,
      colorHex: '#FBBF24',
      scale: 0.24,
    });

    events.push({
      type: 'floating_text',
      x: adv.worldX,
      y: 2.15,
      z: adv.worldZ,
      text: `+${gold} G`,
      colorHex: '#FBBF24',
      scale: 1.05,
    });
    events.push({
      type: 'adventurer_slain',
      adventurerId: adv.profile.id,
      rank: adv.profile.rank,
      goldDrop: gold,
      x: adv.worldX,
      z: adv.worldZ,
    });

    // Step 6 + Step 9 Endless Loot Odds Boost: Roll physical 3D E-S Weapon / Relic Loot Drop!
    const dropRng = options?.rng ?? Math.random;
    let droppedItem = rollAdventurerLootDrop(adv.profile, dropRng);
    if (droppedItem && state.endlessMode && state.wave >= 27) {
      const endlessMods = getEndlessWaveModifiers(state.wave, true);
      if (droppedItem.rank !== 'S' && dropRng() < endlessMods.highRankLootBoost) {
        const promotedRank: DungeonRank = droppedItem.rank === 'A' ? 'S' : 'A';
        droppedItem = createLootItem({
          id: droppedItem.id,
          templateId: droppedItem.templateId,
          rank: promotedRank,
          elementId: droppedItem.elementId,
          infusedRare: droppedItem.infusedRare,
          rng: dropRng,
        });
      }
    }
    if (droppedItem) {
      const jitterX = (dropRng() - 0.5) * 0.45;
      const jitterZ = (dropRng() - 0.5) * 0.45;
      const drop: WorldLootDrop = {
        id: `drop-${state.nextVfxSeq++}-${droppedItem.id}`,
        item: droppedItem,
        worldX: adv.worldX + jitterX,
        worldZ: adv.worldZ + jitterZ,
        spawnedAt: state.elapsed,
        collected: false,
      };
      state.lootDrops.push(drop);
      events.push({
        type: 'loot_dropped',
        drop,
      });
    }
  }

  return finalDmg;
}

function damageMonster(
  state: RaidSessionState,
  mon: LiveCombatMonster,
  rawDamage: number,
  events: RaidEvent[],
  colorHex = '#EF4444',
  attackerAdv?: LiveAdventurer,
  rng: () => number = Math.random,
): number {
  if (!mon.alive || mon.recalled) return 0;

  // Equipped Gear Dodge chance (e.g. Shadow Cloak Clasp / Twin Daggers)
  if (mon.effectiveStats.dodgeChance > 0 && rng() < mon.effectiveStats.dodgeChance) {
    events.push({
      type: 'floating_text',
      x: mon.worldX,
      y: 1.85,
      z: mon.worldZ,
      text: 'DODGED!',
      colorHex: '#38BDF8',
      scale: 0.9,
    });
    return 0;
  }

  // Reckless monsters take +10% DMG; Evolved Tank & Juggernaut lines + Equipped Shields grant DR!
  let dmg = rawDamage;
  if (mon.data.personalityId === 'reckless') {
    dmg *= 1.1;
  }
  const evoNode = getCurrentEvolutionNode(mon.data);
  const totalDr = Math.min(0.68, (evoNode?.tankDrPct ?? 0) + mon.effectiveStats.drPct);
  const shieldedBlock = totalDr >= 0.14;
  if (totalDr > 0) {
    dmg *= 1 - totalDr;
  }
  if (shieldedBlock) {
    events.push({
      type: 'shield_block',
      x: mon.worldX,
      y: 0.9,
      z: mon.worldZ,
      yaw: mon.facingYaw,
    });
    events.push({ type: 'hit_sfx', kind: 'shield_block' });
  }
  const finalDmg = Math.max(1, Math.round(dmg));
  mon.hp = Math.max(0, mon.hp - finalDmg);
  mon.data.hp = Math.min(mon.data.maxHp, Math.round((mon.hp / Math.max(1, mon.maxHp)) * mon.data.maxHp));
  mon.hitFlash = 0.085; // Crisp 80ms white hit flash
  const nowLowHp = mon.hp > 0 && mon.hp / Math.max(1, mon.maxHp) < 0.3;
  mon.lowHpAlert = nowLowHp;
  if (nowLowHp && !mon.lowHpNotified) {
    mon.lowHpNotified = true;
    events.push({
      type: 'monster_low_hp',
      monsterId: mon.id,
      monsterName: mon.data.name,
    });
  } else if (!nowLowHp) {
    mon.lowHpNotified = false;
  }

  // Stone Golem Evolution Line + Obsidian Aegis Shield reflect damage back to attacking raider!
  const totalReflect = (evoNode?.reflectPct ?? 0) + mon.effectiveStats.reflectPct;
  if (totalReflect > 0 && attackerAdv && attackerAdv.alive) {
    damageAdventurer(
      state,
      attackerAdv,
      Math.max(1, Math.round(finalDmg * totalReflect)),
      'monster',
      events,
      mon,
      '#C084FC',
      { rng },
    );
  }

  events.push({
    type: 'floating_text',
    x: mon.worldX + (Math.random() - 0.5) * 0.3,
    y: 1.78,
    z: mon.worldZ,
    text: shieldedBlock ? `BLOCKED -${finalDmg}` : `-${finalDmg}`,
    colorHex: shieldedBlock && colorHex === '#EF4444' ? '#FEF08A' : colorHex,
  });

  // TRUE MONSTER PERMADEATH ON 0 HP — PERMANENTLY DESTROYS EQUIPPED GEAR!
  if (mon.hp <= 0) {
    mon.alive = false;
    mon.lowHpAlert = false;
    if (state.selectedMonsterId === mon.id) {
      state.selectedMonsterId = null;
    }
    const lostGearName = mon.data.equippedItem?.name;
    const lostGearRank = mon.data.equippedItem?.rank;
    if (mon.data.equippedItem) {
      mon.data.equippedItem = null;
    }
    state.slainMonsters.push({
      id: mon.id,
      name: mon.data.name,
      level: mon.data.level,
      stage: mon.data.stage ?? 1,
      lostGearName,
      lostGearRank,
    });
    events.push({
      type: 'monster_permadeath',
      monsterId: mon.id,
      monsterName: mon.data.name,
      level: mon.data.level,
      stage: mon.data.stage ?? 1,
      lostGearName,
      lostGearRank,
      x: mon.worldX,
      z: mon.worldZ,
    });
  }

  return finalDmg;
}

/**
 * Collects a physical 3D loot drop from the cavern floor into the raid's collectedLoot list.
 */
export function collectRaidLootDrop(
  state: RaidSessionState,
  dropId: string,
): RaidEvent[] {
  const events: RaidEvent[] = [];
  const drop = state.lootDrops.find((d) => d.id === dropId && !d.collected);
  if (!drop) return events;
  drop.collected = true;
  state.collectedLoot.push(drop.item);
  events.push({
    type: 'floating_text',
    x: drop.worldX,
    y: 1.95,
    z: drop.worldZ,
    text: `${drop.item.rank}-RANK ${drop.item.name.toUpperCase()}!`,
    colorHex:
      drop.item.rank === 'S'
        ? '#FACC15'
        : drop.item.rank === 'A'
          ? '#F97316'
          : drop.item.rank === 'B'
            ? '#A855F7'
            : drop.item.rank === 'C'
              ? '#38BDF8'
              : drop.item.rank === 'D'
                ? '#4ADE80'
                : '#E2E8F0',
    scale: drop.item.rank === 'S' || drop.item.rank === 'A' ? 1.2 : 0.95,
  });
  events.push({ type: 'loot_collected', drop });
  return events;
}

/**
 * Tactical Monster Combat Recall (12s global cooldown) — safely removes an endangered
 * monster in a violet portal until the wave finishes, preventing permadeath!
 */
export function recallMonsterToSafety(
  state: RaidSessionState,
  monsterId: string,
): { ok: boolean; reason?: string; events: RaidEvent[] } {
  const events: RaidEvent[] = [];
  if (state.phase !== 'active') return { ok: false, reason: 'inactive', events };
  if (state.recallCooldown > 0.05) {
    return { ok: false, reason: 'cooldown', events };
  }
  const mon = state.monsters.find((m) => m.id === monsterId);
  if (!mon || !mon.alive || mon.recalled) {
    return { ok: false, reason: 'invalid', events };
  }

  mon.recalled = true;
  mon.lowHpAlert = false;
  state.recallsUsed += 1;
  state.recallCooldown = RECALL_COOLDOWN_SEC;
  if (state.selectedMonsterId === monsterId) {
    state.selectedMonsterId = null;
  }

  addEffect(state, {
    kind: 'recall_portal',
    x: mon.worldX,
    z: mon.worldZ,
    radius: 0.95,
    colorHex: '#A855F7',
    duration: 0.65,
  });

  events.push({
    type: 'floating_text',
    x: mon.worldX,
    y: 2.0,
    z: mon.worldZ,
    text: 'RECALLED!',
    colorHex: '#E879F9',
    scale: 1.15,
  });
  events.push({
    type: 'monster_recalled',
    monsterId: mon.id,
    monsterName: mon.data.name,
    x: mon.worldX,
    z: mon.worldZ,
  });

  return { ok: true, events };
}

/**
 * Cast one of the 4 Active Dungeon Master Spells (works in BOTH Walk View & Architect View!).
 */
export function castDmSpell(params: {
  state: RaidSessionState;
  spellId: DmSpellId;
  dungeonRank: DungeonRank;
  originX: number;
  originY: number;
  originZ: number;
}): { ok: boolean; reason?: 'locked' | 'cooldown' | 'no_target'; events: RaidEvent[] } {
  const { state, spellId, dungeonRank, originX, originY, originZ } = params;
  const events: RaidEvent[] = [];
  if (state.phase !== 'active') return { ok: false, reason: 'no_target', events };

  const meta = DM_SPELL_META[spellId];
  if (!isRankUnlocked(dungeonRank, meta.unlockRank)) {
    return { ok: false, reason: 'locked', events };
  }
  if (state.dmCooldowns[spellId] > 0.05) {
    return { ok: false, reason: 'cooldown', events };
  }

  const cdScale = Math.max(0.55, 1 - state.dmCooldownReductionPct);
  const livingAdvs = state.adventurers.filter((a) => a.alive);

  if (spellId === 'shadow_bolt') {
    if (livingAdvs.length === 0) return { ok: false, reason: 'no_target', events };
    const corePos = getCoreWorldPos();
    let target = livingAdvs.find((a) => a.profile.id === state.targetedAdventurerId);
    if (!target) {
      target = livingAdvs.reduce((best, cur) => {
        const dBest = Math.hypot(best.worldX - corePos.x, best.worldZ - corePos.z);
        const dCur = Math.hypot(cur.worldX - corePos.x, cur.worldZ - corePos.z);
        return dCur < dBest ? cur : best;
      });
    }

    const coreTier = getCoreTier(state.coreLevel);
    state.dmCooldowns.shadow_bolt = Math.round(meta.cooldown * cdScale * 10) / 10;

    addProjectile(state, {
      kind: 'shadow_bolt',
      fromX: originX,
      fromY: originY,
      fromZ: originZ,
      toX: target.worldX,
      toY: 0.95,
      toZ: target.worldZ,
      duration: 0.24,
      colorHex: '#E879F9',
      scale: 0.34,
      elementId: 'shadow',
      targetId: target.profile.id,
    });

    damageAdventurer(state, target, coreTier.shadowBoltDmg, 'dm_spell', events, undefined, '#E879F9');
    events.push({
      type: 'spell_cast',
      spellId: 'dm:shadow_bolt',
      spellName: 'Shadow Bolt',
      elementId: 'shadow',
      tier: 3,
      x: originX,
      z: originZ,
      targetX: target.worldX,
      targetZ: target.worldZ,
    });
    return { ok: true, events };
  }

  if (spellId === 'dark_rally') {
    state.dmCooldowns.dark_rally = Math.round(meta.cooldown * cdScale * 10) / 10;
    for (const m of state.monsters) {
      if (m.alive && !m.recalled) {
        m.rallyTimer = 6.0;
      }
    }
    addEffect(state, {
      kind: 'dark_rally',
      x: originX,
      z: originZ,
      radius: 9.0,
      colorHex: '#F59E0B',
      duration: 1.0,
    });
    events.push({
      type: 'spell_cast',
      spellId: 'dm:dark_rally',
      spellName: 'Dark Rally',
      elementId: 'shadow',
      tier: 4,
      x: originX,
      z: originZ,
      targetX: originX,
      targetZ: originZ,
      radius: 9.0,
    });
    return { ok: true, events };
  }

  if (spellId === 'overcharge') {
    state.dmCooldowns.overcharge = Math.round(meta.cooldown * cdScale * 10) / 10;
    for (const tr of state.traps) {
      tr.cooldown = 0;
      tr.overcharged = true;
      events.push({
        type: 'trap_overcharge_bolt',
        x: tr.worldX,
        z: tr.worldZ,
      });
    }
    addEffect(state, {
      kind: 'aoe_burst',
      x: originX,
      z: originZ,
      radius: 7.5,
      colorHex: '#38BDF8',
      duration: 0.85,
    });
    events.push({
      type: 'spell_cast',
      spellId: 'dm:overcharge',
      spellName: 'Trap Overcharge',
      elementId: 'air',
      tier: 3,
      x: originX,
      z: originZ,
      targetX: originX,
      targetZ: originZ,
    });
    return { ok: true, events };
  }

  // VOID RIFT (Rank A)
  if (livingAdvs.length === 0) return { ok: false, reason: 'no_target', events };
  const target =
    livingAdvs.find((a) => a.profile.id === state.targetedAdventurerId) ??
    livingAdvs[0];
  state.dmCooldowns.void_rift = Math.round(meta.cooldown * cdScale * 10) / 10;
  addEffect(state, {
    kind: 'void_rift',
    x: target.worldX,
    z: target.worldZ,
    radius: 2.2 * CAVERN_TILE_SIZE,
    colorHex: '#C026D3',
    duration: 3.0,
    tickTimer: 0,
    dps: 45,
    pullForce: 1.65,
  });
  events.push({
    type: 'spell_cast',
    spellId: 'dm:void_rift',
    spellName: 'Void Rift',
    elementId: 'darkness',
    x: target.worldX,
    z: target.worldZ,
  });
  return { ok: true, events };
}

function executeMageSpell(
  state: RaidSessionState,
  adv: LiveAdventurer,
  spell: SpellDef,
  targetMon: LiveCombatMonster | null,
  events: RaidEvent[],
): void {
  const elDef = getElementById(spell.elementId);
  const colorHex = elDef?.glowHex ?? '#E879F9';
  adv.castAnim = 0.45;
  const corePos = getCoreWorldPos();
  const tx = targetMon ? targetMon.worldX : corePos.x;
  const tz = targetMon ? targetMon.worldZ : corePos.z;
  const spellRadius = (spell.aoeRadius ?? 1.55) * CAVERN_TILE_SIZE;

  events.push({
    type: 'spell_cast',
    spellId: spell.id,
    spellName: spell.name,
    elementId: spell.elementId,
    tier: spell.tier,
    x: adv.worldX,
    z: adv.worldZ,
    targetX: spell.kind === 'heal' || spell.kind === 'buff' ? adv.worldX : tx,
    targetZ: spell.kind === 'heal' || spell.kind === 'buff' ? adv.worldZ : tz,
    radius: spellRadius,
  });

  // Healing / Ally Buff spells
  if (spell.kind === 'heal' || spell.kind === 'buff') {
    const allies = state.adventurers.filter(
      (a) =>
        a.alive &&
        Math.hypot(a.worldX - adv.worldX, a.worldZ - adv.worldZ) <=
          4.2 * CAVERN_TILE_SIZE,
    );
    const injured = [...allies].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
    const recipients = spell.partyTarget ? allies : [injured[0] ?? adv];

    for (const ally of recipients) {
      if (spell.healPct) {
        const healAmt = Math.max(4, Math.round(ally.maxHp * spell.healPct));
        ally.hp = Math.min(ally.maxHp, ally.hp + healAmt);
        ally.burnTimer = 0;
        ally.slowTimer = 0;
        events.push({
          type: 'floating_text',
          x: ally.worldX,
          y: 1.95,
          z: ally.worldZ,
          text: `+${healAmt}`,
          colorHex: '#10B981',
        });
      }
      if (spell.armorBonus && spell.buffSec) {
        ally.armorBuffTimer = Math.max(ally.armorBuffTimer, spell.buffSec);
        ally.armorBuffAmount = Math.max(ally.armorBuffAmount, spell.armorBonus);
      }
      if (spell.dmgReduction && spell.buffSec) {
        ally.dmgReduceTimer = Math.max(ally.dmgReduceTimer, spell.buffSec);
        ally.dmgReduceAmount = Math.max(ally.dmgReduceAmount, spell.dmgReduction);
      }
      if (spell.reflectPct && spell.buffSec) {
        ally.reflectTimer = Math.max(ally.reflectTimer, spell.buffSec);
        ally.reflectPct = Math.max(ally.reflectPct, spell.reflectPct);
      }
      if (spell.speedBonus && spell.buffSec) {
        ally.speedBuffTimer = Math.max(ally.speedBuffTimer, spell.buffSec);
        ally.speedBuffAmount = Math.max(ally.speedBuffAmount, spell.speedBonus);
      }
      if (spell.shieldHits) {
        ally.shieldHits = Math.max(ally.shieldHits, spell.shieldHits);
      }
    }
    addEffect(state, {
      kind: 'aoe_burst',
      x: adv.worldX,
      z: adv.worldZ,
      radius: 1.4,
      colorHex,
      duration: 0.55,
    });
    return;
  }

  // Offensive Spells (Projectile, Multi-Projectile, Beam, AoE, Debuff, Vortex)
  const spellDmg = Math.max(4, Math.round(adv.profile.dmg * Math.max(0.4, spell.dmgMult)));

  addProjectile(state, {
    kind: 'spell',
    fromX: adv.worldX,
    fromY: 1.15,
    fromZ: adv.worldZ,
    toX: tx,
    toY: 0.85,
    toZ: tz,
    duration: spell.kind === 'beam' ? 0.16 : 0.28,
    colorHex,
    scale: spell.tier >= 4 ? 0.34 : 0.24,
    elementId: spell.elementId,
    tier: spell.tier,
  });

  if (spell.aoeRadius || spell.kind === 'aoe' || spell.kind === 'vortex') {
    const rWorld = (spell.aoeRadius ?? 1.6) * CAVERN_TILE_SIZE;
    addEffect(state, {
      kind: 'aoe_burst',
      x: tx,
      z: tz,
      radius: rWorld,
      colorHex,
      duration: 0.65,
    });
    const hitMons = state.monsters.filter(
      (m) =>
        m.alive &&
        !m.recalled &&
        Math.hypot(m.worldX - tx, m.worldZ - tz) <= rWorld,
    );
    let dealtTotal = 0;
    for (const hm of hitMons) {
      dealtTotal += damageMonster(state, hm, spellDmg, events, colorHex);
      if (spell.stunSec) hm.stunTimer = Math.max(hm.stunTimer, spell.stunSec);
      if (spell.slowPct && spell.slowSec) {
        hm.slowTimer = Math.max(hm.slowTimer, spell.slowSec);
        hm.slowAmount = Math.max(hm.slowAmount, spell.slowPct);
      }
      if (spell.burnDpsMult && spell.burnSec) {
        hm.burnTimer = Math.max(hm.burnTimer, spell.burnSec);
        hm.burnDps = Math.max(hm.burnDps, adv.profile.dmg * spell.burnDpsMult);
      }
      if (spell.elementId === 'darkness') {
        hm.cursedTimer = Math.max(hm.cursedTimer, 4.0);
      }
    }
    if (spell.lifestealPct && dealtTotal > 0) {
      const heal = Math.round(dealtTotal * spell.lifestealPct);
      adv.hp = Math.min(adv.maxHp, adv.hp + heal);
    }
    if (spell.healPct) {
      adv.hp = Math.min(adv.maxHp, adv.hp + Math.round(adv.maxHp * spell.healPct));
    }
    if (hitMons.length === 0 && !targetMon) {
      applyCoreDamage(state, Math.round(spellDmg * 0.7), events);
    }
  } else if (spell.kind === 'multi_projectile' && spell.projectileCount) {
    const mons = state.monsters
      .filter((m) => m.alive && !m.recalled)
      .sort(
        (a, b) =>
          Math.hypot(a.worldX - adv.worldX, a.worldZ - adv.worldZ) -
          Math.hypot(b.worldX - adv.worldX, b.worldZ - adv.worldZ),
      )
      .slice(0, spell.projectileCount);
    let dealtTotal = 0;
    for (const hm of mons) {
      dealtTotal += damageMonster(state, hm, spellDmg, events, colorHex);
      if (spell.elementId === 'darkness') {
        hm.cursedTimer = Math.max(hm.cursedTimer, 3.5);
      }
    }
    if (spell.lifestealPct && dealtTotal > 0) {
      adv.hp = Math.min(adv.maxHp, adv.hp + Math.round(dealtTotal * spell.lifestealPct));
    }
    if (mons.length === 0 && !targetMon) {
      applyCoreDamage(state, Math.round(spellDmg * 0.8), events);
    }
  } else if (targetMon) {
    const dealt = damageMonster(state, targetMon, spellDmg, events, colorHex);
    if (spell.stunSec) targetMon.stunTimer = Math.max(targetMon.stunTimer, spell.stunSec);
    if (spell.slowPct && spell.slowSec) {
      targetMon.slowTimer = Math.max(targetMon.slowTimer, spell.slowSec);
      targetMon.slowAmount = Math.max(targetMon.slowAmount, spell.slowPct);
    }
    if (spell.burnDpsMult && spell.burnSec) {
      targetMon.burnTimer = Math.max(targetMon.burnTimer, spell.burnSec);
      targetMon.burnDps = Math.max(targetMon.burnDps, adv.profile.dmg * spell.burnDpsMult);
    }
    if (spell.elementId === 'darkness') {
      targetMon.cursedTimer = Math.max(targetMon.cursedTimer, 4.0);
    }
    if (spell.lifestealPct && dealt > 0) {
      adv.hp = Math.min(adv.maxHp, adv.hp + Math.round(dealt * spell.lifestealPct));
    }
    if (spell.shieldHits) {
      adv.shieldHits = Math.max(adv.shieldHits, spell.shieldHits);
    }
  } else {
    applyCoreDamage(state, Math.round(spellDmg * 0.75), events);
  }
}

function applyCoreDamage(
  state: RaidSessionState,
  dmg: number,
  events: RaidEvent[],
): void {
  if (state.phase !== 'active') return;
  const final = Math.max(1, Math.round(dmg));
  state.coreHp = Math.max(0, state.coreHp - final);
  const corePos = getCoreWorldPos();
  events.push({
    type: 'core_damaged',
    damage: final,
    remainingHp: state.coreHp,
  });
  events.push({
    type: 'floating_text',
    x: corePos.x,
    y: 2.35,
    z: corePos.z,
    text: `CORE -${final}`,
    colorHex: '#EF4444',
    scale: 1.15,
  });

  if (state.coreHp <= 0) {
    state.phase = 'defeat';
    addEffect(state, {
      kind: 'core_shatter',
      x: corePos.x,
      z: corePos.z,
      radius: 3.5,
      colorHex: '#E879F9',
      duration: 1.2,
    });
    events.push({ type: 'raid_defeat' });
  }
}

/**
 * Pure deterministic simulation tick for live 3D Cavern Raids.
 */
export function stepRaidSimulation(
  state: RaidSessionState,
  dt: number,
  inputs: { dmWorldX: number; dmWorldZ: number; rng?: () => number },
): RaidEvent[] {
  const events: RaidEvent[] = [];
  if (state.phase !== 'active') return events;
  const rng = inputs.rng ?? Math.random;
  const stepDt = Math.min(0.1, Math.max(0, dt));
  state.elapsed += stepDt;

  // 1. Tick DM spell & Recall cooldowns
  for (const k of Object.keys(state.dmCooldowns) as DmSpellId[]) {
    if (state.dmCooldowns[k] > 0) {
      state.dmCooldowns[k] = Math.max(0, state.dmCooldowns[k] - stepDt);
    }
  }
  if (state.recallCooldown > 0) {
    state.recallCooldown = Math.max(0, state.recallCooldown - stepDt);
  }

  // 2. Spawn scheduled adventurers through North Cave Tunnel Gate (3,1)
  while (state.spawnQueue.length > 0 && state.spawnQueue[0].spawnAt <= state.elapsed) {
    const next = state.spawnQueue.shift()!;
    const gatePos = cavernGridToWorld(CAVERN_GATE_COL, CAVERN_GATE_ROW);
    const pers = getAdventurerPersonalityById(next.profile.personalityId);
    const adv: LiveAdventurer = {
      profile: next.profile,
      worldX: gatePos.x,
      worldZ: gatePos.z,
      facingYaw: 0,
      path: state.basePath,
      pathIndex: Math.min(1, state.basePath.length - 1),
      hp: next.profile.maxHp,
      maxHp: next.profile.maxHp,
      alive: true,
      atkCooldown: 0.4,
      skillCooldown: 2.2,
      spellCooldowns: next.profile.spells.map((_, idx) => 1.0 + idx * 0.9),
      spellCycleIndex: 0,
      slowTimer: 0,
      slowAmount: 0,
      freezeTimer: 0,
      burnTimer: 0,
      burnDps: 0,
      bastionTimer: 0,
      armorBuffTimer: 0,
      armorBuffAmount: 0,
      dmgReduceTimer: 0,
      dmgReduceAmount: 0,
      reflectTimer: 0,
      reflectPct: 0,
      speedBuffTimer: 0,
      speedBuffAmount: 0,
      shieldHits: 0,
      armorShredTimer: 0,
      armorShredPct: 0,
      walkCycle: 0,
      atkAnim: 0,
      castAnim: 0,
      hitFlash: 0,
      barkText: rng() > 0.35 ? pers.bark : null,
      barkTimer: 2.4,
      barkCooldown: 6.5,
      engagedMonsterId: null,
      reachedCore: false,
    };
    state.adventurers.push(adv);

    const ultraRare =
      next.profile.elementId === 'light' || next.profile.elementId === 'darkness'
        ? next.profile.elementId
        : null;
    if (ultraRare) {
      addEffect(state, {
        kind: 'ultra_rare_beam',
        x: gatePos.x,
        z: gatePos.z,
        radius: 1.3,
        colorHex: ultraRare === 'light' ? '#FACC15' : '#C026D3',
        duration: 2.2,
      });
    }
    events.push({
      type: 'adventurer_spawned',
      adventurer: adv,
      ultraRareElement: ultraRare,
    });
  }

  // 3. Step Projectiles & Active Area Effects (Void Rift pulling vortex, etc.)
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const p = state.projectiles[i];
    p.progress += stepDt / Math.max(0.05, p.duration);
    const t = Math.min(1, p.progress);
    p.x = p.fromX + (p.toX - p.fromX) * t;
    p.z = p.fromZ + (p.toZ - p.fromZ) * t;
    const arc = p.kind === 'arrow' || p.kind === 'gold_coin' ? Math.sin(t * Math.PI) * 0.55 : 0;
    p.y = p.fromY + (p.toY - p.fromY) * t + arc;
    if (p.progress >= 1) {
      state.projectiles.splice(i, 1);
    }
  }

  for (let i = state.effects.length - 1; i >= 0; i--) {
    const fx = state.effects[i];
    fx.elapsed += stepDt;
    if (fx.kind === 'void_rift' && fx.dps) {
      fx.tickTimer = (fx.tickTimer ?? 0) + stepDt;
      for (const adv of state.adventurers) {
        if (!adv.alive) continue;
        const dx = fx.x - adv.worldX;
        const dz = fx.z - adv.worldZ;
        const d = Math.hypot(dx, dz);
        if (d <= fx.radius && d > 0.12) {
          const pull = Math.min(d - 0.1, (fx.pullForce ?? 1.5) * stepDt);
          adv.worldX += (dx / d) * pull;
          adv.worldZ += (dz / d) * pull;
        }
      }
      if (fx.tickTimer >= 0.5) {
        fx.tickTimer -= 0.5;
        for (const adv of state.adventurers) {
          if (!adv.alive) continue;
          if (Math.hypot(adv.worldX - fx.x, adv.worldZ - fx.z) <= fx.radius) {
            damageAdventurer(state, adv, fx.dps * 0.5, 'dm_spell', events, undefined, '#C026D3');
          }
        }
      }
    }
    if (fx.elapsed >= fx.duration) {
      state.effects.splice(i, 1);
    }
  }

  // 4. Step Live Traps (All 6 Traps + Barbed Wall thorns)
  for (const trap of state.traps) {
    if (trap.cooldown > 0) trap.cooldown = Math.max(0, trap.cooldown - stepDt);
    if (trap.triggerAnim > 0) trap.triggerAnim = Math.max(0, trap.triggerAnim - stepDt * 2.4);
    if (trap.cooldown > 0) continue;

    const itemId = trap.structure.itemId;
    const mult = (trap.overcharged ? 2.0 : 1.0) * (1 + state.trapDamageBonusPct);

    if (itemId === 'dart_wall') {
      // Fires down 4 tiles along rotation: 0=N(-z), 1=E(+x), 2=S(+z), 3=W(-x)
      const dirs: Array<[number, number]> = [[0, -1], [1, 0], [0, 1], [-1, 0]];
      const [dx, dz] = dirs[trap.structure.rotation] ?? [0, 1];
      let hitAdv: LiveAdventurer | null = null;
      let bestDist = 4.2 * CAVERN_TILE_SIZE;
      for (const adv of state.adventurers) {
        if (!adv.alive) continue;
        const rx = adv.worldX - trap.worldX;
        const rz = adv.worldZ - trap.worldZ;
        const along = rx * dx + rz * dz;
        const perp = Math.abs(rx * -dz + rz * dx);
        if (along > 0.2 && along < bestDist && perp < 0.72) {
          bestDist = along;
          hitAdv = adv;
        }
      }
      if (hitAdv) {
        trap.cooldown = trap.maxCooldown;
        trap.triggerAnim = 1.0;
        const wasOvr = trap.overcharged;
        trap.overcharged = false;
        addProjectile(state, {
          kind: 'dart',
          fromX: trap.worldX,
          fromY: 0.72,
          fromZ: trap.worldZ,
          toX: hitAdv.worldX,
          toY: 0.72,
          toZ: hitAdv.worldZ,
          duration: 0.2,
          colorHex: wasOvr ? '#FBBF24' : '#CBD5E1',
          scale: 0.16,
        });
        damageAdventurer(state, hitAdv, 22 * mult, 'trap', events);
        events.push({ type: 'trap_triggered', itemId, x: trap.worldX, z: trap.worldZ, overcharged: wasOvr });
      }
      continue;
    }

    const triggerRadius =
      itemId === 'barbed_wall' ? 1.15 : itemId === 'flame_jet' ? 1.35 : 0.82;
    const victims = state.adventurers.filter(
      (a) =>
        a.alive &&
        Math.hypot(a.worldX - trap.worldX, a.worldZ - trap.worldZ) <= triggerRadius,
    );
    if (victims.length === 0) continue;

    trap.cooldown = trap.maxCooldown;
    trap.triggerAnim = 1.0;
    const wasOvr = trap.overcharged;
    if (itemId !== 'sticky_tar_pit') trap.overcharged = false;

    if (itemId === 'floor_spikes') {
      for (const v of victims) damageAdventurer(state, v, 18 * mult, 'trap', events);
    } else if (itemId === 'sticky_tar_pit') {
      for (const v of victims) {
        v.slowTimer = Math.max(v.slowTimer, 1.4);
        v.slowAmount = Math.max(v.slowAmount, 0.45);
        if (wasOvr) {
          damageAdventurer(state, v, 10, 'trap', events);
        }
      }
      if (wasOvr) trap.overcharged = false;
    } else if (itemId === 'flame_jet') {
      addEffect(state, {
        kind: 'aoe_burst',
        x: trap.worldX,
        z: trap.worldZ,
        radius: 1.35,
        colorHex: '#F97316',
        duration: 0.55,
      });
      for (const v of victims) {
        damageAdventurer(state, v, 35 * mult, 'trap', events, undefined, '#F97316');
        v.burnTimer = Math.max(v.burnTimer, 3.0);
        v.burnDps = Math.max(v.burnDps, 8 * mult);
      }
    } else if (itemId === 'frost_rune') {
      addEffect(state, {
        kind: 'aoe_burst',
        x: trap.worldX,
        z: trap.worldZ,
        radius: 1.1,
        colorHex: '#38BDF8',
        duration: 0.6,
      });
      for (const v of victims) {
        damageAdventurer(state, v, 14 * mult, 'trap', events, undefined, '#38BDF8');
        v.freezeTimer = Math.max(v.freezeTimer, 1.8);
        events.push({
          type: 'floating_text',
          x: v.worldX,
          y: 2.0,
          z: v.worldZ,
          text: 'FROZEN!',
          colorHex: '#67E8F9',
        });
      }
    } else if (itemId === 'void_sawblade') {
      for (const v of victims) {
        damageAdventurer(state, v, 55 * mult, 'trap', events, undefined, '#C026D3');
      }
    } else if (itemId === 'barbed_wall') {
      for (const v of victims) {
        damageAdventurer(state, v, 8 * mult, 'trap', events);
      }
    }
    events.push({
      type: 'trap_triggered',
      itemId,
      x: trap.worldX,
      z: trap.worldZ,
      overcharged: wasOvr,
    });
  }

  // 5. Step Dungeon Core Lv 3+ Passive Amethyst Defense Zap
  const coreTier = getCoreTier(state.coreLevel);
  if (coreTier.passiveZapDmg > 0) {
    state.coreZapCooldown = Math.max(0, state.coreZapCooldown - stepDt);
    if (state.coreZapCooldown <= 0) {
      const corePos = getCoreWorldPos();
      const target = state.adventurers.find(
        (a) =>
          a.alive &&
          Math.hypot(a.worldX - corePos.x, a.worldZ - corePos.z) <=
            4.5 * CAVERN_TILE_SIZE,
      );
      if (target) {
        state.coreZapCooldown = 3.0;
        addProjectile(state, {
          kind: 'core_zap',
          fromX: corePos.x,
          fromY: 1.85,
          fromZ: corePos.z,
          toX: target.worldX,
          toY: 0.95,
          toZ: target.worldZ,
          duration: 0.2,
          colorHex: '#A855F7',
          scale: 0.26,
        });
        damageAdventurer(state, target, coreTier.passiveZapDmg, 'core', events, undefined, '#C084FC');
      }
    }
  }

  // 6. Step Living Combat Monsters (Guard Post leash, Rally, Auras, Attacks!)
  const corePos = getCoreWorldPos();
  for (const mon of state.monsters) {
    if (!mon.alive || mon.recalled) continue;

    if (mon.alertTimer > 0) mon.alertTimer = Math.max(0, mon.alertTimer - stepDt);
    if (mon.rallyTimer > 0) mon.rallyTimer = Math.max(0, mon.rallyTimer - stepDt);
    if (mon.slowTimer > 0) mon.slowTimer = Math.max(0, mon.slowTimer - stepDt);
    if (mon.stunTimer > 0) mon.stunTimer = Math.max(0, mon.stunTimer - stepDt);
    if (mon.cursedTimer > 0) mon.cursedTimer = Math.max(0, mon.cursedTimer - stepDt);
    if (mon.atkAnim > 0) mon.atkAnim = Math.max(0, mon.atkAnim - stepDt * 3.4);
    if (mon.hitFlash > 0) mon.hitFlash = Math.max(0, mon.hitFlash - stepDt);
    if (mon.levelUpFlash > 0) mon.levelUpFlash = Math.max(0, mon.levelUpFlash - stepDt);
    if (mon.atkCooldown > 0) mon.atkCooldown = Math.max(0, mon.atkCooldown - stepDt);

    // Soul Banner passive HP regen
    if (mon.auraRegenPerSec > 0 && mon.hp < mon.maxHp) {
      mon.hp = Math.min(mon.maxHp, mon.hp + mon.auraRegenPerSec * stepDt);
      mon.data.hp = Math.round(mon.hp);
      mon.lowHpAlert = mon.hp / Math.max(1, mon.maxHp) < 0.3;
    }

    // Burn DoT
    if (mon.burnTimer > 0) {
      mon.burnTimer = Math.max(0, mon.burnTimer - stepDt);
      if (mon.burnDps > 0 && Math.floor((state.elapsed) * 2) !== Math.floor((state.elapsed - stepDt) * 2)) {
        damageMonster(state, mon, Math.max(1, mon.burnDps * 0.5), events, '#F97316');
        if (!mon.alive) continue;
      }
    }

    if (mon.stunTimer > 0) continue;

    // Find closest living Adventurer within 2.5-tile Guard Leash (or ranged/gear reach)
    const eff = mon.effectiveStats;
    const leashWorld = Math.max(2.5, eff.effectiveRange + 0.8) * CAVERN_TILE_SIZE;
    let bestAdv: LiveAdventurer | null = null;
    let bestDist = Infinity;
    for (const adv of state.adventurers) {
      if (!adv.alive) continue;
      const dHome = Math.hypot(adv.worldX - mon.homeX, adv.worldZ - mon.homeZ);
      const dSelf = Math.hypot(adv.worldX - mon.worldX, adv.worldZ - mon.worldZ);
      if (dHome <= leashWorld + 0.4 && dSelf < bestDist) {
        bestDist = dSelf;
        bestAdv = adv;
      }
    }

    const attackRangeWorld = Math.max(1.05, eff.effectiveRange) * CAVERN_TILE_SIZE;
    const moveSpd = (2.15 * (mon.rallyTimer > 0 ? 1.2 : 1.0)) * (mon.slowTimer > 0 ? 1 - mon.slowAmount : 1);

    if (bestAdv) {
      mon.facingYaw = Math.atan2(bestAdv.worldX - mon.worldX, bestAdv.worldZ - mon.worldZ);
      const dist = Math.hypot(bestAdv.worldX - mon.worldX, bestAdv.worldZ - mon.worldZ);
      if (dist > attackRangeWorld * 0.92) {
        const step = Math.min(dist - attackRangeWorld * 0.85, moveSpd * stepDt);
        mon.worldX += ((bestAdv.worldX - mon.worldX) / Math.max(0.01, dist)) * step;
        mon.worldZ += ((bestAdv.worldZ - mon.worldZ) / Math.max(0.01, dist)) * step;
        mon.walkCycle += stepDt * 11;
      } else if (mon.atkCooldown <= 0) {
        // Strike with unified Effective Stats (Auras + Gear + Rally)!
        const speedMult =
          (mon.rallyTimer > 0 ? 1.35 : 1.0) *
          (mon.slowTimer > 0 ? 1 - mon.slowAmount * 0.5 : 1.0);
        mon.atkCooldown = 1 / Math.max(0.35, eff.effectiveAtkSpd * speedMult);
        mon.atkAnim = 1.0;

        let dmg = eff.effectiveDmg * (mon.rallyTimer > 0 ? 1.25 : 1.0);
        // Devoted bonus near Core or DM
        if (mon.data.personalityId === 'devoted') {
          const nearCore = Math.hypot(mon.worldX - corePos.x, mon.worldZ - corePos.z) <= 3.5 * CAVERN_TILE_SIZE;
          const nearDm = Math.hypot(mon.worldX - inputs.dmWorldX, mon.worldZ - inputs.dmWorldZ) <= 3.0 * CAVERN_TILE_SIZE;
          if (nearCore || nearDm) dmg *= 1.15;
        }
        // Cunning + Gear Crit chance!
        const totalCritChance = (mon.data.personalityId === 'cunning' ? 0.18 : 0) + eff.critChance;
        let isCrit = false;
        if (totalCritChance > 0 && rng() < totalCritChance) {
          dmg *= 1.6;
          isCrit = true;
        }
        // Arcane-minded magic boost
        if (mon.data.personalityId === 'arcane_minded' && (mon.data.elementId || eff.elementalStrikeElement)) {
          dmg *= 1.12;
        }
        // Equipped Elemental Weapon / Infused Relic bonus!
        if (eff.elementalBonusMult > 0) {
          dmg *= 1 + eff.elementalBonusMult;
        }

        const strikeElId = eff.elementalStrikeElement ?? mon.data.elementId;
        const strikeEl = getElementById(strikeElId);
        const strikeColor = isCrit
          ? '#FACC15'
          : strikeEl?.glowHex;

        if (mon.data.isThrall && mon.data.thrallProfile?.classId === 'archer') {
          addProjectile(state, {
            kind: 'arrow',
            fromX: mon.worldX,
            fromY: 1.05,
            fromZ: mon.worldZ,
            toX: bestAdv.worldX,
            toY: 0.9,
            toZ: bestAdv.worldZ,
            duration: 0.22,
            colorHex: '#E879F9',
            scale: 0.19,
          });
          events.push({ type: 'hit_sfx', kind: 'arrow' });
        } else if (eff.effectiveRange > 1.5 || strikeElId) {
          addProjectile(state, {
            kind: 'monster_magic',
            fromX: mon.worldX,
            fromY: 0.95,
            fromZ: mon.worldZ,
            toX: bestAdv.worldX,
            toY: 0.9,
            toZ: bestAdv.worldZ,
            duration: 0.24,
            colorHex: strikeEl?.glowHex ?? '#A855F7',
            scale: mon.data.stage >= 5 ? 0.28 : 0.2,
            elementId: strikeElId ?? undefined,
            tier: mon.data.stage >= 5 ? 4 : 2,
          });
          events.push({ type: 'hit_sfx', kind: 'magic' });
          if (strikeElId) {
            const monSpells = getUnlockedSpellsForElementAndLevel(
              strikeElId,
              mon.data.level,
            );
            if (monSpells.length > 0) {
              const pick = monSpells[Math.floor(rng() * monSpells.length)];
              events.push({
                type: 'spell_cast',
                spellId: pick.id,
                spellName: pick.name,
                elementId: strikeElId,
                tier: pick.tier,
                x: mon.worldX,
                z: mon.worldZ,
                targetX: bestAdv.worldX,
                targetZ: bestAdv.worldZ,
              });
            }
          }
        } else {
          const isHeavy =
            mon.data.monsterId === 'orc_grunt' ||
            mon.data.monsterId === 'stone_golem_core' ||
            mon.data.monsterId === 'gargoyle_hatchling' ||
            mon.data.equippedItem?.category === 'heavy';
          events.push({ type: 'hit_sfx', kind: isHeavy ? 'melee_heavy' : 'melee' });
          events.push({
            type: 'melee_slash',
            x: (mon.worldX + bestAdv.worldX) * 0.5,
            y: 0.92,
            z: (mon.worldZ + bestAdv.worldZ) * 0.5,
            yaw: mon.facingYaw,
            colorHex: isCrit ? '#FACC15' : strikeEl?.glowHex ?? (isHeavy ? '#F97316' : '#E2E8F0'),
            radius: isHeavy ? 1.15 : 0.85,
            heavy: isHeavy,
          });
        }

        // Evolved Spider Web Trapper applies 35-40% slow on hit!
        const evoNode = getCurrentEvolutionNode(mon.data);
        if (evoNode?.webSlowPct) {
          bestAdv.slowTimer = Math.max(bestAdv.slowTimer, 2.0);
          bestAdv.slowAmount = Math.max(bestAdv.slowAmount, evoNode.webSlowPct);
        }

        const dealtPrimary = damageAdventurer(
          state,
          bestAdv,
          dmg,
          'monster',
          events,
          mon,
          strikeColor,
          {
            ignoreShield: eff.ignoreShield,
            armorShredPct: eff.armorShredPct,
            isCrit,
            rng,
          },
        );
        let totalDealt = dealtPrimary;

        // Greatsword / Cleave weapon splashes up to cleaveCount adjacent foes!
        if (eff.cleaveCount > 1) {
          const extras = state.adventurers
            .filter(
              (a) =>
                a.alive &&
                a.profile.id !== bestAdv!.profile.id &&
                Math.hypot(a.worldX - bestAdv!.worldX, a.worldZ - bestAdv!.worldZ) <=
                  1.5 * CAVERN_TILE_SIZE,
            )
            .slice(0, eff.cleaveCount - 1);
          for (const extra of extras) {
            totalDealt += damageAdventurer(
              state,
              extra,
              dmg * 0.78,
              'monster',
              events,
              mon,
              strikeColor,
              {
                ignoreShield: eff.ignoreShield,
                armorShredPct: eff.armorShredPct,
                rng,
              },
            );
          }
        }

        // Vampiric Fang Amulet lifesteal healing!
        if (eff.lifestealPct > 0 && totalDealt > 0 && mon.alive) {
          const heal = Math.max(1, Math.round(totalDealt * eff.lifestealPct));
          mon.hp = Math.min(mon.maxHp, mon.hp + heal);
          mon.lowHpAlert = mon.hp / Math.max(1, mon.maxHp) < 0.3;
        }
      }
    } else {
      // Hustle briskly back to Guard Post!
      const dx = mon.homeX - mon.worldX;
      const dz = mon.homeZ - mon.worldZ;
      const distHome = Math.hypot(dx, dz);
      if (distHome > 0.14) {
        const hustleSpd = mon.alertTimer > 0 ? 3.2 : 2.25;
        const step = Math.min(distHome, hustleSpd * stepDt);
        mon.worldX += (dx / distHome) * step;
        mon.worldZ += (dz / distHome) * step;
        mon.facingYaw = Math.atan2(dx, dz);
        mon.walkCycle += stepDt * 12;
      }
    }
  }

  // 7. Step Marching & Fighting Adventurers!
  for (const adv of state.adventurers) {
    if (!adv.alive) continue;

    if (adv.atkCooldown > 0) adv.atkCooldown = Math.max(0, adv.atkCooldown - stepDt);
    if (adv.skillCooldown > 0) adv.skillCooldown = Math.max(0, adv.skillCooldown - stepDt);
    if (adv.slowTimer > 0) adv.slowTimer = Math.max(0, adv.slowTimer - stepDt);
    if (adv.freezeTimer > 0) {
      const wasFrozen = adv.freezeTimer > 0;
      adv.freezeTimer = Math.max(0, adv.freezeTimer - stepDt);
      if (wasFrozen && adv.freezeTimer <= 0) {
        events.push({ type: 'frost_shatter', x: adv.worldX, z: adv.worldZ });
      }
    }
    if (adv.bastionTimer > 0) adv.bastionTimer = Math.max(0, adv.bastionTimer - stepDt);
    if (adv.armorBuffTimer > 0) adv.armorBuffTimer = Math.max(0, adv.armorBuffTimer - stepDt);
    if (adv.dmgReduceTimer > 0) adv.dmgReduceTimer = Math.max(0, adv.dmgReduceTimer - stepDt);
    if (adv.reflectTimer > 0) adv.reflectTimer = Math.max(0, adv.reflectTimer - stepDt);
    if (adv.speedBuffTimer > 0) adv.speedBuffTimer = Math.max(0, adv.speedBuffTimer - stepDt);
    if (adv.armorShredTimer > 0) adv.armorShredTimer = Math.max(0, adv.armorShredTimer - stepDt);
    if (adv.atkAnim > 0) adv.atkAnim = Math.max(0, adv.atkAnim - stepDt * 3.2);
    if (adv.castAnim > 0) adv.castAnim = Math.max(0, adv.castAnim - stepDt * 2.5);
    if (adv.hitFlash > 0) adv.hitFlash = Math.max(0, adv.hitFlash - stepDt);
    if (adv.barkTimer > 0) {
      adv.barkTimer = Math.max(0, adv.barkTimer - stepDt);
      if (adv.barkTimer <= 0) adv.barkText = null;
    }
    if (adv.barkCooldown > 0) adv.barkCooldown = Math.max(0, adv.barkCooldown - stepDt);
    for (let si = 0; si < adv.spellCooldowns.length; si++) {
      if (adv.spellCooldowns[si] > 0) {
        adv.spellCooldowns[si] = Math.max(0, adv.spellCooldowns[si] - stepDt);
      }
    }

    // Burn DoT on adventurer
    if (adv.burnTimer > 0) {
      adv.burnTimer = Math.max(0, adv.burnTimer - stepDt);
      if (adv.burnDps > 0 && Math.floor(state.elapsed * 2) !== Math.floor((state.elapsed - stepDt) * 2)) {
        damageAdventurer(state, adv, Math.max(1, adv.burnDps * 0.5), 'trap', events, undefined, '#F97316');
        if (!adv.alive) continue;
      }
    }

    // Frozen solid by Frost Rune!
    if (adv.freezeTimer > 0) continue;

    // Personality-driven target selection
    const pers = getAdventurerPersonalityById(adv.profile.personalityId);
    const atkRangeWorld = adv.profile.range * CAVERN_TILE_SIZE;
    const sightRangeWorld = Math.max(atkRangeWorld + 0.5, 2.2 * CAVERN_TILE_SIZE);

    const visibleMons = state.monsters.filter(
      (m) =>
        m.alive &&
        !m.recalled &&
        Math.hypot(m.worldX - adv.worldX, m.worldZ - adv.worldZ) <= sightRangeWorld,
    );

    let targetMon: LiveCombatMonster | null = null;
    if (visibleMons.length > 0) {
      if (adv.profile.personalityId === 'arrogant') {
        targetMon = [...visibleMons].sort((a, b) => b.data.level - a.data.level)[0];
      } else if (adv.profile.personalityId === 'tactical') {
        targetMon = [...visibleMons].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      } else {
        targetMon = [...visibleMons].sort(
          (a, b) =>
            Math.hypot(a.worldX - adv.worldX, a.worldZ - adv.worldZ) -
            Math.hypot(b.worldX - adv.worldX, b.worldZ - adv.worldZ),
        )[0];
      }
    }

    const distToCore = Math.hypot(corePos.x - adv.worldX, corePos.z - adv.worldZ);
    const inCoreRange = distToCore <= Math.max(1.25, adv.profile.range) * CAVERN_TILE_SIZE;
    const inMonRange =
      targetMon !== null &&
      Math.hypot(targetMon.worldX - adv.worldX, targetMon.worldZ - adv.worldZ) <=
        atkRangeWorld;

    // Protective Tank/Healing Mage checks injured allies first!
    if (
      adv.profile.classId === 'mage' &&
      adv.profile.spells.length > 0 &&
      adv.atkCooldown <= 0
    ) {
      // Check if an injured ally needs Healing/Shield spell
      const injuredAlly = state.adventurers.find(
        (a) =>
          a.alive &&
          a.hp / a.maxHp < (adv.profile.personalityId === 'protective' ? 0.72 : 0.55) &&
          Math.hypot(a.worldX - adv.worldX, a.worldZ - adv.worldZ) <= 4.2 * CAVERN_TILE_SIZE,
      );
      let readySpellIdx = -1;
      if (injuredAlly) {
        readySpellIdx = adv.profile.spells.findIndex(
          (sp, idx) =>
            (sp.kind === 'heal' || sp.kind === 'buff') && adv.spellCooldowns[idx] <= 0,
        );
      }
      if (readySpellIdx < 0 && (inMonRange || inCoreRange)) {
        // Cycle spells cleanly (Scholarly prefers cycling diverse spells!)
        for (let offset = 0; offset < adv.profile.spells.length; offset++) {
          const idx = (adv.spellCycleIndex + offset) % adv.profile.spells.length;
          if (adv.spellCooldowns[idx] <= 0) {
            readySpellIdx = idx;
            adv.spellCycleIndex = (idx + 1) % adv.profile.spells.length;
            break;
          }
        }
      }

      if (readySpellIdx >= 0) {
        const spell = adv.profile.spells[readySpellIdx];
        adv.spellCooldowns[readySpellIdx] = spell.cooldown;
        adv.atkCooldown = 1 / Math.max(0.4, adv.profile.atkSpd);
        if (targetMon) {
          adv.facingYaw = Math.atan2(targetMon.worldX - adv.worldX, targetMon.worldZ - adv.worldZ);
        } else {
          adv.facingYaw = Math.atan2(corePos.x - adv.worldX, corePos.z - adv.worldZ);
        }
        executeMageSpell(state, adv, spell, targetMon, events);
        continue;
      }
    }

    if (inMonRange && targetMon) {
      adv.facingYaw = Math.atan2(targetMon.worldX - adv.worldX, targetMon.worldZ - adv.worldZ);
      if (adv.atkCooldown <= 0) {
        const spdMult = 1 + (adv.speedBuffTimer > 0 ? adv.speedBuffAmount : 0);
        adv.atkCooldown = 1 / Math.max(0.35, adv.profile.atkSpd * spdMult);
        adv.atkAnim = 1.0;

        let dmg = adv.profile.dmg;
        // Dread Overlord Dragon Intimidation Aura (-15% enemy DMG)
        const hasDragonAura = state.monsters.some(
          (m) => m.alive && !m.recalled && getCurrentEvolutionNode(m.data)?.hasIntimidationAura,
        );
        if (hasDragonAura) {
          dmg *= 0.85;
        }
        if (adv.profile.personalityId === 'treasure_hunter' && targetMon.data.level >= 3) {
          dmg *= pers.highLvDmgMult;
        }

        // Class Skills!
        if (adv.skillCooldown <= 0) {
          if (adv.profile.classId === 'fighter') {
            adv.skillCooldown = 5.0;
            dmg *= 1.4;
            events.push({
              type: 'floating_text',
              x: adv.worldX,
              y: 2.05,
              z: adv.worldZ,
              text: 'HEROIC SLASH!',
              colorHex: '#FBBF24',
              scale: 0.9,
            });
          } else if (adv.profile.classId === 'tank') {
            adv.skillCooldown = 7.0;
            adv.bastionTimer = 2.5;
            events.push({
              type: 'floating_text',
              x: adv.worldX,
              y: 2.05,
              z: adv.worldZ,
              text: 'IRON BASTION!',
              colorHex: '#93C5FD',
              scale: 0.9,
            });
          } else if (adv.profile.classId === 'archer') {
            adv.skillCooldown = 6.0;
            // Volley Shot: fires 2 quick arrows!
            addProjectile(state, {
              kind: 'arrow',
              fromX: adv.worldX,
              fromY: 1.05,
              fromZ: adv.worldZ,
              toX: targetMon.worldX,
              toY: 0.85,
              toZ: targetMon.worldZ,
              duration: 0.22,
              colorHex: '#FDE68A',
              scale: 0.18,
            });
            damageMonster(state, targetMon, dmg * 0.72, events, '#EF4444', adv);
          }
        }

        if (adv.profile.classId === 'archer') {
          addProjectile(state, {
            kind: 'arrow',
            fromX: adv.worldX,
            fromY: 1.05,
            fromZ: adv.worldZ,
            toX: targetMon.worldX,
            toY: 0.85,
            toZ: targetMon.worldZ,
            duration: 0.24,
            colorHex: '#FBBF24',
            scale: 0.18,
          });
          events.push({ type: 'hit_sfx', kind: 'arrow' });
        } else if (adv.profile.classId === 'mage') {
          const el = getElementById(adv.profile.elementId);
          addProjectile(state, {
            kind: 'spell',
            fromX: adv.worldX,
            fromY: 1.1,
            fromZ: adv.worldZ,
            toX: targetMon.worldX,
            toY: 0.85,
            toZ: targetMon.worldZ,
            duration: 0.26,
            colorHex: el?.glowHex ?? '#E879F9',
            scale: 0.2,
            elementId: adv.profile.elementId ?? undefined,
            tier: 1,
          });
          events.push({ type: 'hit_sfx', kind: 'magic' });
        } else {
          const isHeavy = adv.profile.classId === 'tank' || adv.profile.rank === 'A' || adv.profile.rank === 'S';
          events.push({ type: 'hit_sfx', kind: isHeavy ? 'melee_heavy' : 'melee' });
          events.push({
            type: 'melee_slash',
            x: (adv.worldX + targetMon.worldX) * 0.5,
            y: 0.92,
            z: (adv.worldZ + targetMon.worldZ) * 0.5,
            yaw: adv.facingYaw,
            colorHex: adv.profile.rank === 'S' ? '#FACC15' : isHeavy ? '#F97316' : '#E2E8F0',
            radius: isHeavy ? 1.1 : 0.85,
            heavy: isHeavy,
          });
        }

        damageMonster(state, targetMon, dmg, events, '#EF4444', adv);

        // Occasional battle bark
        if (adv.barkCooldown <= 0 && rng() < 0.22) {
          adv.barkText = pers.bark;
          adv.barkTimer = 2.0;
          adv.barkCooldown = 8.0;
        }
      }
      continue;
    }

    if (inCoreRange) {
      adv.reachedCore = true;
      adv.facingYaw = Math.atan2(corePos.x - adv.worldX, corePos.z - adv.worldZ);
      if (adv.atkCooldown <= 0) {
        adv.atkCooldown = 1 / Math.max(0.35, adv.profile.atkSpd);
        adv.atkAnim = 1.0;
        if (adv.profile.classId === 'archer' || adv.profile.classId === 'mage') {
          addProjectile(state, {
            kind: adv.profile.classId === 'archer' ? 'arrow' : 'spell',
            fromX: adv.worldX,
            fromY: 1.05,
            fromZ: adv.worldZ,
            toX: corePos.x,
            toY: 1.45,
            toZ: corePos.z,
            duration: 0.26,
            colorHex: adv.profile.classId === 'archer' ? '#FBBF24' : '#E879F9',
            scale: 0.2,
          });
        }
        applyCoreDamage(state, adv.profile.dmg, events);
        if (state.phase !== 'active') return events;
      }
      continue;
    }

    // March along live winding cavern path from Gate -> Core
    const wp = adv.path[Math.min(adv.pathIndex, adv.path.length - 1)];
    if (wp) {
      const targetPos = cavernGridToWorld(wp.col, wp.row);
      const dx = targetPos.x - adv.worldX;
      const dz = targetPos.z - adv.worldZ;
      const dist = Math.hypot(dx, dz);
      const moveSpeedWorld =
        adv.profile.moveSpeed *
        CAVERN_TILE_SIZE *
        (adv.slowTimer > 0 ? 1 - adv.slowAmount : 1) *
        (1 + (adv.speedBuffTimer > 0 ? adv.speedBuffAmount : 0));

      if (dist <= 0.14) {
        if (adv.pathIndex < adv.path.length - 1) {
          adv.pathIndex += 1;
        }
      } else {
        const step = Math.min(dist, moveSpeedWorld * stepDt);
        adv.worldX += (dx / dist) * step;
        adv.worldZ += (dz / dist) * step;
        adv.facingYaw = Math.atan2(dx, dz);
        adv.walkCycle += stepDt * 9.5;
      }
    }
  }

  // 7b. Step DM Walk-Over Loot Pickup (within 1.8 tiles of physical 3D loot drop!)
  const pickupRadiusWorld = 1.8 * CAVERN_TILE_SIZE;
  for (const drop of state.lootDrops) {
    if (drop.collected) continue;
    if (Math.hypot(drop.worldX - inputs.dmWorldX, drop.worldZ - inputs.dmWorldZ) <= pickupRadiusWorld) {
      events.push(...collectRaidLootDrop(state, drop.id));
    }
  }

  // 8. Check Raid Victory! (All scheduled foes spawned AND defeated)
  if (
    state.phase === 'active' &&
    state.spawnQueue.length === 0 &&
    state.adventurers.every((a) => !a.alive)
  ) {
    state.phase = 'victory';
    // Auto-vacuum any remaining floor loot drops directly into Loot Vault!
    for (const drop of state.lootDrops) {
      if (!drop.collected) {
        events.push(...collectRaidLootDrop(state, drop.id));
      }
    }
    // Prison Gold Miners yield bonus Gold on every Wave Clear!
    if (state.minerBonusGold > 0) {
      state.goldEarned += state.minerBonusGold;
    }
    // Wave survival XP + restore all surviving & recalled monsters cleanly to 100% HP!
    for (const m of state.monsters) {
      if (m.alive) {
        if (!m.recalled) {
          awardXpToMonster(state, m, 18 + state.wave * 6, events);
        }
        m.recalled = false;
        m.hp = m.maxHp;
        m.data.hp = m.data.maxHp;
        m.lowHpAlert = false;
      }
    }
    events.push({ type: 'raid_victory' });
  }

  return events;
}

export function buildRaidSummary(state: RaidSessionState): RaidSummary {
  const survivors = state.monsters.filter((m) => m.alive).length;
  return {
    wave: state.wave,
    goldEarned: state.goldEarned,
    minerBonusGold: state.minerBonusGold,
    survivors,
    initialMonsters: state.initialMonsterCount,
    trophies: [...state.trophiesEarned],
    capturedAdventurers: [...state.capturedProfiles],
    collectedLoot: [...state.collectedLoot],
    leveledUp: Array.from(state.leveledUpMap.values()),
    slainMonsters: [...state.slainMonsters],
  };
}

export function computeRecoveryBonusGold(wave: number): number {
  const bp = getWaveBlueprint(wave);
  return Math.max(45, Math.round(bp.estimatedGold * 0.2));
}

/**
 * Step 8: Selects the highest-priority living VIP Threat in the cavern for the
 * dynamic Boss / Ultra-Rare Threat Strip (Rank A/S Champion, Ultra-Rare Light/Darkness Mage,
 * or Wave Milestone Boss on waves divisible by 5). Returns null when none are alive.
 */
export function getActiveRaidThreat(state: RaidSessionState): ActiveBossThreat | null {
  const living = state.adventurers.filter((a) => a.alive);
  if (living.length === 0) return null;

  const isEndlessBoss =
    state.endlessMode && state.wave >= 27 && (state.wave - 26) % 3 === 0;
  const isMilestoneWave = (state.wave > 0 && state.wave % 5 === 0) || isEndlessBoss;
  const milestoneLeaderId = isMilestoneWave
    ? [...living].sort((a, b) => b.maxHp - a.maxHp || b.profile.level - a.profile.level)[0]?.profile.id
    : null;

  let best: LiveAdventurer | null = null;
  let bestScore = -1;

  for (const adv of living) {
    const isUltraRare =
      adv.profile.elementId === 'light' || adv.profile.elementId === 'darkness';
    const isRankAS = adv.profile.rank === 'A' || adv.profile.rank === 'S';
    const isMilestoneBoss = milestoneLeaderId !== null && adv.profile.id === milestoneLeaderId;
    if (!isUltraRare && !isRankAS && !isMilestoneBoss) continue;

    let score = 0;
    if (adv.profile.rank === 'S') score += 500;
    else if (adv.profile.rank === 'A') score += 350;
    if (isUltraRare) score += 300;
    if (isMilestoneBoss) score += 200;
    score += adv.profile.level;

    if (score > bestScore) {
      bestScore = score;
      best = adv;
    }
  }

  if (!best) return null;

  const isUltraRare =
    best.profile.elementId === 'light' || best.profile.elementId === 'darkness';
  const isBoss =
    best.profile.rank === 'A' ||
    best.profile.rank === 'S' ||
    (milestoneLeaderId !== null && best.profile.id === milestoneLeaderId);

  const title = isUltraRare
    ? `ULTRA-RARE ${best.profile.elementId === 'light' ? 'LIGHT' : 'DARKNESS'} MAGE`
    : best.profile.rank === 'S'
      ? `RANK S GRAND CHAMPION`
      : best.profile.rank === 'A'
        ? `RANK A CHAMPION ${best.profile.className.toUpperCase()}`
        : `WAVE ${state.wave} BOSS • ${best.profile.className.toUpperCase()}`;

  return {
    adventurerId: best.profile.id,
    title,
    rank: best.profile.rank,
    level: best.profile.level,
    classId: best.profile.classId,
    elementId: best.profile.elementId,
    isUltraRare,
    isBoss,
    hp: Math.max(0, Math.round(best.hp)),
    maxHp: Math.max(1, Math.round(best.maxHp)),
    isTargeted: state.targetedAdventurerId === best.profile.id,
  };
}

