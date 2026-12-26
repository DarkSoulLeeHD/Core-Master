import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SETTINGS,
  clampVolume,
  sanitizeSettings,
  sanitizeSaveData,
  getEffectiveMusicGain,
  getEffectiveSfxGain,
  getOverlordStatusLabel,
  getEnterDungeonMeta,
} from './settings';
import {
  ONBOARDING_INITIATION_BONUS_GOLD,
  computeStrongestLivingMinion,
  computeTotalSlainAdventurers,
  createDoubleTapGuard,
  createEmptyLedgerStats,
  createInitialOnboardingState,
  formatCompactStat,
  getEndlessWaveModifiers,
  resolveOnboardingHighlight,
  sanitizeLedgerStats,
  sanitizeOnboardingState,
} from './overlordFinale';
import {
  evaluateSplashState,
  clampOrbitOffsets,
  computeIdleOrbitAngle,
  dampScalar,
  MAX_DRAG_YAW_RAD,
  MAX_DRAG_PITCH_RAD,
  SPLASH_TOTAL_MS,
  SPLASH_CROSSFADE_START_MS,
} from './splashTimeline';
import {
  CODEX_ENTRIES,
  CODEX_MILESTONES,
  CODEX_TAB_META,
  CODEX_TOTAL_COUNT,
  HOW_TO_PLAY_PAGES,
  claimCodexMilestone,
  createEmptyCodexProgress,
  getClaimableCodexMilestone,
  getCodexCategoryStats,
  getCodexEntriesByCategory,
  getDmSpellCodexId,
  getElementalSpellCodexId,
  getLootCodexId,
  getMonsterCodexId,
  getTrophyCodexId,
  markCodexEntryRead,
  recordCodexDiscovery,
  sanitizeCodexProgress,
  syncCodexFromExistingState,
} from './codexData';
import {
  ARCHITECT_MAX_ZOOM,
  ARCHITECT_MIN_ZOOM,
  ARCHITECT_PAN_LIMIT_X,
  ARCHITECT_PAN_LIMIT_Z,
  CORE_COL,
  CORE_ROW,
  DM_SPAWN_COL,
  DM_SPAWN_ROW,
  GATE_COL,
  GATE_ROW,
  WALK_BASE_DISTANCE,
  WALK_ZOOM_DEFAULT,
  WALK_ZOOM_MAX,
  WALK_ZOOM_MIN,
  clampArchitectPan,
  clampArchitectZoom,
  clampWalkZoom,
  computeCameraRelativeVelocity,
  dampAngle,
  easeInOutCubic,
  gridToWorld,
  isProtectedTile,
  resolveDungeonMasterPosition,
  resolveDungeonMasterWithObstacles,
  worldToGrid,
} from './cryptPhysics';
import {
  EVOLUTION_TREES,
  applyElementalInfusion,
  applyMonsterEvolution,
  canInfuseMonsterElement,
  evaluateMonsterEvolution,
  getCurrentEvolutionNode,
  getNextEvolutionOptions,
  rollInfusedMagicElement,
} from './evolutionCatalog';
import {
  RANK_TRIALS,
  addTrophiesToCounts,
  canAssignPrisonerJob,
  canConvertToThrall,
  computeWorkforceBonuses,
  convertPrisonerToThrall,
  createEmptyTrophyCounts,
  evaluateNextRankTrial,
  type CapturedPrisoner,
} from './progressionEngine';
import {
  CAVERN_FLOOR_TILES,
  CAVERN_PROPS,
  getCavernCell,
  isBuildableCavernTile,
} from './cavernLayout';
import {
  CORE_TIERS,
  DUNGEON_THEMES,
  MAGIC_ELEMENTS,
  MONSTER_CATALOG,
  MONSTER_PERSONALITIES,
  ROOM_EXPANSIONS,
  TRAP_CATALOG,
  WALL_CATALOG,
  isRankUnlocked,
} from './shopCatalog';
import {
  computeRefundAmount,
  computeShortestPath,
  computeTotalMight,
  createSummonedMonster,
  tileKey,
  validateTilePlacement,
  type PlacedStructure,
} from './dungeonState';
import {
  createMonsterAmbientAgent,
  notifyAgentHomeChanged,
  stepMonsterAmbientAgent,
} from './monsterLifeAI';
import {
  MAGE_POTENTIALS,
  SPELL_GRIMOIRE,
  getMagePotentialById,
  getSpellsForElement,
  rollMageLoadout,
} from './spellGrimoire';
import {
  ADVENTURER_CLASSES,
  ADVENTURER_PERSONALITIES,
  createAdventurerProfile,
  getWaveBlueprint,
} from './adventurerCatalog';
import {
  RECALL_COOLDOWN_SEC,
  buildRaidSummary,
  castDmSpell,
  collectRaidLootDrop,
  computeRecoveryBonusGold,
  createRaidSession,
  getActiveRaidThreat,
  recallMonsterToSafety,
  stepRaidSimulation,
} from './raidEngine';
import {
  LOOT_RANK_SPECS,
  LOOT_TEMPLATES,
  computeLootSellValue,
  computeMonsterEffectiveStats,
  createLootItem,
  getBlackMarketDeal,
  isBlackMarketHot,
  rollAdventurerLootDrop,
  sortLootVault,
} from './lootCatalog';
import { RANK_E_OVERVIEW } from './progressionEngine';
import {
  getParticleBudgetScale,
  getSpectacleCameraShake,
  pickElementSpectacleKind,
  scaleParticleCount,
} from './elementalVfx3D';
import {
  computeMusicLayerTargets,
  createSfxLimiter,
  getHapticPattern,
} from './audio';
import {
  MAX_VISIBLE_HUD_TOASTS,
  createHudToastQueue,
  dismissHudNotice,
  enqueueHudNotice,
  stepRollingNumber,
} from './hudPolish';

test('settings clampVolume and sanitization guard invalid inputs', () => {
  assert.equal(clampVolume(-20), 0);
  assert.equal(clampVolume(150), 100);
  assert.equal(clampVolume(72.6), 73);
  assert.equal(clampVolume(Number.NaN), 0);

  const sanitized = sanitizeSettings({
    musicVolume: 120,
    sfxVolume: -10,
    hapticsEnabled: false,
    visualQuality: 'battery',
    autoStartNextRaid: true,
    muted: true,
  });
  assert.deepEqual(sanitized, {
    musicVolume: 100,
    sfxVolume: 0,
    hapticsEnabled: false,
    visualQuality: 'battery',
    autoStartNextRaid: true,
    muted: true,
    walkZoom: 1,
  });

  assert.deepEqual(sanitizeSettings(null), DEFAULT_SETTINGS);
});

test('effective audio gains honor mute flag immediately', () => {
  const unmuted = { ...DEFAULT_SETTINGS, musicVolume: 70, sfxVolume: 85, muted: false };
  assert.equal(getEffectiveMusicGain(unmuted), 0.7);
  assert.equal(getEffectiveSfxGain(unmuted), 0.85);

  const muted = { ...unmuted, muted: true };
  assert.equal(getEffectiveMusicGain(muted), 0);
  assert.equal(getEffectiveSfxGain(muted), 0);
});

test('save data labels reflect fresh vs returning overlord', () => {
  assert.equal(getOverlordStatusLabel(null), 'RANK E • NEW OVERLORD');
  assert.deepEqual(getEnterDungeonMeta(null), {
    label: 'ENTER DUNGEON',
    subtitle: null,
  });

  const validSave = sanitizeSaveData({
    gold: 540,
    rank: 'C',
    wave: 7,
    codexUnlockedCount: 12,
    updatedAt: 1700000000000,
  });
  assert.ok(validSave);
  assert.equal(getOverlordStatusLabel(validSave), 'RANK C • WAVE 7');
  assert.deepEqual(getEnterDungeonMeta(validSave), {
    label: 'CONTINUE DUNGEON',
    subtitle: 'Wave 7 • Rank C • 540 Gold',
  });

  assert.equal(sanitizeSaveData({ rank: 'INVALID' }), null);
});

test('splash timeline follows 0ms to 2400ms milestones accurately', () => {
  const s0 = evaluateSplashState(0);
  assert.equal(s0.backdropGlowOpacity, 0);
  assert.equal(s0.canSkip, false);
  assert.equal(s0.progressPercent, 0);
  assert.equal(s0.isComplete, false);

  const s650 = evaluateSplashState(650);
  assert.equal(s650.canSkip, true);
  assert.ok(s650.coreScale > 0.85);

  const s1400 = evaluateSplashState(1400);
  assert.equal(s1400.statusText, 'Awakening the Dungeon Core...');
  assert.ok(s1400.progressPercent > 0);

  const s1750 = evaluateSplashState(1750);
  assert.equal(s1750.statusText, 'Lighting Obsidian Braziers...');

  const s2000 = evaluateSplashState(2000);
  assert.equal(s2000.statusText, 'Ready.');

  const sCross = evaluateSplashState(SPLASH_CROSSFADE_START_MS + 175);
  assert.ok(sCross.overlayOpacity > 0.45 && sCross.overlayOpacity < 0.55);

  const sEnd = evaluateSplashState(SPLASH_TOTAL_MS);
  assert.equal(sEnd.isComplete, true);
  assert.equal(sEnd.overlayOpacity, 0);
});

test('3D diorama orbit clamping and exponential damping behave deterministically', () => {
  const clamped = clampOrbitOffsets(2.5, -1.2);
  assert.equal(clamped.yaw, MAX_DRAG_YAW_RAD);
  assert.equal(clamped.pitch, -MAX_DRAG_PITCH_RAD);

  assert.equal(computeIdleOrbitAngle(0), 0);
  const peak = computeIdleOrbitAngle(3.5);
  assert.ok(Math.abs(peak - (14 * Math.PI) / 180) < 1e-6);

  const damped = dampScalar(0, 10, 5, 0.2);
  assert.ok(damped > 6 && damped < 7);
});

test('codex tabs and how-to-play data match complete Step 7 counts', () => {
  assert.equal(CODEX_TAB_META.length, 4);
  assert.equal(getCodexEntriesByCategory('monsters').length, 92);
  assert.equal(getCodexEntriesByCategory('items').length, 14);
  assert.equal(getCodexEntriesByCategory('weapons').length, 17);
  assert.equal(getCodexEntriesByCategory('spells').length, 74);
  assert.equal(CODEX_TOTAL_COUNT, CODEX_ENTRIES.length);
  assert.equal(CODEX_TOTAL_COUNT, 197);
  assert.equal(HOW_TO_PLAY_PAGES.length, 4);
});

test('11x13 winding cavern coordinates, 6 alcove props, and protected cells are exact', () => {
  // Center tile (Col 6, Row 7) maps to world origin (0, 0)
  const center = gridToWorld(6, 7);
  assert.deepEqual(center, { x: 0, z: 0 });
  assert.deepEqual(worldToGrid(0, 0), { col: 6, row: 7 });

  const gatePos = gridToWorld(GATE_COL, GATE_ROW);
  assert.ok(gatePos.z < 0);
  assert.deepEqual(worldToGrid(gatePos.x, gatePos.z), { col: GATE_COL, row: GATE_ROW });

  const corePos = gridToWorld(CORE_COL, CORE_ROW);
  assert.ok(corePos.z > 0);
  assert.deepEqual(worldToGrid(corePos.x, corePos.z), { col: CORE_COL, row: CORE_ROW });

  assert.equal(isProtectedTile(GATE_COL, GATE_ROW), true);
  assert.equal(isProtectedTile(CORE_COL, CORE_ROW), true);
  assert.equal(isProtectedTile(DM_SPAWN_COL, DM_SPAWN_ROW), false);
  assert.equal(worldToGrid(99, 99), null);

  assert.equal(CAVERN_PROPS.length, 6);
  assert.ok(CAVERN_FLOOR_TILES.length >= 60, `Expected rich buildable cavern floor, got ${CAVERN_FLOOR_TILES.length}`);
  assert.equal(getCavernCell(1, 1), 'rock');
  assert.equal(getCavernCell(1, 6), 'exp');
  assert.equal(getCavernCell(11, 6), 'exp');
  assert.equal(isBuildableCavernTile(10, 6), false); // Campfire alcove is non-buildable
  assert.equal(isBuildableCavernTile(6, 7), true);
});

test('Dungeon Master collision enforces jagged cavern cliffs and Core pedestal separation', () => {
  const spawn = gridToWorld(DM_SPAWN_COL, DM_SPAWN_ROW);
  const core = gridToWorld(CORE_COL, CORE_ROW);

  // Pushing straight South into Core pedestal from spawn tile stops cleanly outside pedestal radius
  const pushed = resolveDungeonMasterPosition(spawn.x, spawn.z, 0, 2.0);
  const distToCore = Math.hypot(pushed.x - core.x, pushed.z - core.z);
  assert.ok(distToCore >= 0.89, `Expected DM outside Core pedestal, got dist=${distToCore}`);

  // Pushing West from Row 11 into the Col 3 rock cliff stops outside cliff tile
  const westEdge = gridToWorld(4, 11);
  const rockPush = resolveDungeonMasterPosition(westEdge.x, westEdge.z, -1.0, 0);
  const rockCol3 = gridToWorld(3, 11);
  assert.ok(
    rockPush.x >= rockCol3.x + 0.88,
    `Expected DM stopped outside basalt cliff Col 3, got x=${rockPush.x}`,
  );
});

test('camera-relative velocity, angle damping, and expanded Architect camera clamping work cleanly', () => {
  const north = computeCameraRelativeVelocity(0, -1, 0, 4);
  assert.ok(Math.abs(north.vx) < 1e-6);
  assert.ok(north.vz < -3.99);

  const diag = computeCameraRelativeVelocity(1, -1, 0, 4);
  assert.ok(Math.abs(Math.hypot(diag.vx, diag.vz) - 4) < 1e-5);

  const wrapped = dampAngle(Math.PI - 0.1, -Math.PI + 0.1, 10, 0.05);
  assert.ok(wrapped > Math.PI - 0.1);

  assert.equal(clampArchitectZoom(0.2), ARCHITECT_MIN_ZOOM);
  assert.equal(clampArchitectZoom(3.0), ARCHITECT_MAX_ZOOM);
  assert.deepEqual(clampArchitectPan(99, -99), {
    x: ARCHITECT_PAN_LIMIT_X,
    z: -ARCHITECT_PAN_LIMIT_Z,
  });
  assert.equal(easeInOutCubic(0), 0);
  assert.equal(easeInOutCubic(0.5), 0.5);
  assert.equal(easeInOutCubic(1), 1);
});

test('Step 3 & 3.5 shop catalog counts and strict Rank unlock gating match spec', () => {
  assert.equal(MONSTER_CATALOG.length, 10);
  assert.equal(TRAP_CATALOG.length, 6);
  assert.equal(WALL_CATALOG.length, 5);
  assert.equal(ROOM_EXPANSIONS.length, 4);
  assert.equal(ROOM_EXPANSIONS[0].id, '11x13');
  assert.equal(DUNGEON_THEMES.length, 4);
  assert.equal(CORE_TIERS.length, 6);
  assert.equal(MONSTER_PERSONALITIES.length, 8);
  assert.equal(MAGIC_ELEMENTS.length, 7);

  assert.equal(isRankUnlocked('E', 'E'), true);
  assert.equal(isRankUnlocked('E', 'D'), false);
  assert.equal(isRankUnlocked('E', 'S'), false);
  assert.equal(isRankUnlocked('C', 'D'), true);
  assert.equal(isRankUnlocked('C', 'B'), false);

  const rankEMonsters = MONSTER_CATALOG.filter((m) => m.unlockRank === 'E');
  assert.equal(rankEMonsters.length, 4);
});

test('Step 3.5 winding cavern BFS bends around sculpted walls and strictly forbids sealing off Core', () => {
  // Open winding 11x13 cavern: natural S-curve from Gate (3,1) to Core (6,12) = 15 tiles
  const openPath = computeShortestPath(new Set());
  assert.ok(openPath && openPath.length >= 14, `Expected winding cavern route, got ${openPath?.length}`);
  assert.deepEqual(openPath[0], { col: GATE_COL, row: GATE_ROW });
  assert.deepEqual(openPath[openPath.length - 1], { col: CORE_COL, row: CORE_ROW });

  // Reject building on rock cliff (1,1), campfire prop (10,6), or sealed [EXP] tunnel (1,6)
  for (const [col, row] of [[1, 1], [10, 6], [1, 6]] as const) {
    const check = validateTilePlacement({
      col,
      row,
      kind: 'wall',
      solid: true,
      structures: [],
      monsters: [],
    });
    assert.equal(check.ok, false);
    assert.equal(check.reason, 'protected_tile');
  }

  // Row 10 buildable tiles are Col 4..8. Block Col 4,5,6,7 leaving Col 8 open -> path bends through (8,10)!
  const structures: PlacedStructure[] = [4, 5, 6, 7].map((col) => ({
    id: `w-${col}`,
    itemId: 'basalt_wall',
    category: 'wall',
    col,
    row: 10,
    rotation: 0,
    solid: true,
    cost: 15,
    refundRate: 1.0,
    placedAt: 0,
  }));

  const bentPath = computeShortestPath(
    new Set(structures.map((s) => tileKey(s.col, s.row))),
  );
  assert.ok(bentPath && bentPath.length > openPath.length);
  assert.ok(bentPath.some((p) => p.col === 8 && p.row === 10));

  // Attempting to seal the final gap at (8, 10) MUST fail with path_blocked!
  const blockedAttempt = validateTilePlacement({
    col: 8,
    row: 10,
    kind: 'wall',
    solid: true,
    structures,
    monsters: [],
  });
  assert.equal(blockedAttempt.ok, false);
  assert.equal(blockedAttempt.reason, 'path_blocked');
  assert.equal(blockedAttempt.message, 'A path to the Core must remain open!');

  // Non-solid Floor Spikes at (8, 10) DO NOT block the path and are allowed!
  const spikesAttempt = validateTilePlacement({
    col: 8,
    row: 10,
    kind: 'trap',
    solid: false,
    structures,
    monsters: [],
  });
  assert.equal(spikesAttempt.ok, true);

  assert.equal(computeRefundAmount(15, 1.0), 15);
  assert.equal(computeRefundAmount(80, 0.75), 60);
});

test('Step 3.5 living monster ambient AI roams wall-aware, salutes nearby DM, and briskly trots on Relocate', () => {
  const goblin = createSummonedMonster('goblin', 6, 6, 'm-1', () => 0.0);
  assert.equal(goblin.personalityId, 'ferocious');
  assert.equal(goblin.dmg, Math.round(13 * 1.12));

  const imp = createSummonedMonster('ember_imp', 7, 6, 'm-2', () => 0.99);
  assert.equal(imp.elementId, 'darkness');
  assert.equal(computeTotalMight([goblin, imp]), goblin.might + imp.might);

  // Create living ambient agent at (6, 6)
  const agent = createMonsterAmbientAgent({
    id: goblin.id,
    monsterId: goblin.monsterId,
    personalityId: goblin.personalityId,
    homeCol: 6,
    homeRow: 6,
  });

  // 1. DM proximity salute within 2.5 tiles in Walk View triggers ♥ emote & salute state!
  const dmPos = gridToWorld(6, 7); // 1 tile away from (6,6)
  const saluteEvents = stepMonsterAmbientAgent({
    agent,
    allAgents: [agent],
    blockedKeys: new Set(),
    dmWorldX: dmPos.x,
    dmWorldZ: dmPos.z,
    isWalkView: true,
    dt: 0.05,
    rng: () => 0.2,
  });
  assert.equal(saluteEvents.saluteTriggered, true);
  assert.equal(agent.state, 'saluting');
  assert.equal(agent.emote, '♥');

  // 2. Relocating Guard Post to (8, 6) with a wall blocking (7, 6) computes a valid wall-aware BFS detour!
  const blocked = new Set([tileKey(7, 6)]);
  notifyAgentHomeChanged(agent, 8, 6, blocked);
  assert.equal(agent.state, 'relocating');
  assert.ok(agent.path.length > 2, 'Expected detour path around placed wall (7,6)');
  assert.ok(!agent.path.some((t) => t.col === 7 && t.row === 6), 'Path must never step through wall!');

  // 3. DM walking straight into a placed wall on (Col 6, Row 7) stops outside tile bounds
  const wallCenter = gridToWorld(6, 7);
  const wallHit = resolveDungeonMasterWithObstacles(
    wallCenter.x,
    wallCenter.z + 1.2,
    0,
    -1.1,
    [{ col: 6, row: 7 }],
  );
  assert.ok(wallHit.z >= wallCenter.z + 0.85, `Expected DM stopped outside placed wall, got z=${wallHit.z}`);
});

test('Step 4 70-Spell Grimoire and level-gated Mage Potentials obey exact counts and tier rules', () => {
  assert.equal(SPELL_GRIMOIRE.length, 70);
  assert.equal(MAGE_POTENTIALS.length, 4);
  assert.equal(Object.keys(ADVENTURER_CLASSES).length, 4);
  assert.equal(ADVENTURER_PERSONALITIES.length, 8);

  for (const el of MAGIC_ELEMENTS) {
    assert.equal(getSpellsForElement(el.id).length, 10, `Expected 10 spells for ${el.id}`);
  }

  // Lv 5 Fledgling Mage gets 2 Tier-1 spells only
  const fledglingSpells = rollMageLoadout('fire', 5, getMagePotentialById('fledgling'), () => 0.1);
  assert.equal(fledglingSpells.length, 2);
  assert.ok(fledglingSpells.every((s) => s.tier === 1));

  // Lv 5 Prodigy Mage gets 1 early Tier-2 spell + Tier-1 spells (never Tier 3+!)
  const prodigyLow = rollMageLoadout('water', 5, getMagePotentialById('prodigy'), () => 0.5);
  assert.equal(prodigyLow.length, 3);
  assert.ok(prodigyLow.every((s) => s.tier <= 2));
  assert.ok(prodigyLow.some((s) => s.tier === 2));

  // Lv 80 Transcendent Mage unlocks Tier 5 Cataclysmic spells!
  const archmage = rollMageLoadout('darkness', 80, getMagePotentialById('transcendent'), () => 0.5);
  assert.equal(archmage.length, 3);
  assert.ok(archmage.some((s) => s.tier === 5));
});

test('Step 4 Wave 1 raid executes traps, DM Shadow Bolt, Monster XP level-up, Gold drop, and Victory', () => {
  const bp1 = getWaveBlueprint(1);
  assert.equal(bp1.totalFoes, 2);

  // Place 2 defenders along the natural S-curve + Floor Spikes directly on BFS path tile [2]!
  const path = computeShortestPath(new Set())!;
  const trapTile = path[2];
  const goblin = createSummonedMonster('goblin', 5, 5, 'mon-gob', () => 0.2);
  const slime = createSummonedMonster('cave_slime', 6, 6, 'mon-slime', () => 0.3);
  const spikes: PlacedStructure = {
    id: 'trap-1',
    itemId: 'floor_spikes',
    category: 'trap',
    col: trapTile.col,
    row: trapTile.row,
    rotation: 0,
    solid: false,
    cost: 40,
    refundRate: 0.75,
    placedAt: 0,
  };

  const raid = createRaidSession({
    wave: 1,
    coreLevel: 1,
    monsters: [goblin, slime],
    structures: [spikes],
    rng: () => 0.4,
  });
  assert.equal(raid.totalFoes, 2);

  let trapTriggered = false;
  let boltCast = false;
  let goldDropped = false;

  for (let i = 0; i < 600 && raid.phase === 'active'; i++) {
    const evs = stepRaidSimulation(raid, 0.08, {
      dmWorldX: 0,
      dmWorldZ: 0,
      rng: () => 0.4,
    });
    for (const ev of evs) {
      if (ev.type === 'trap_triggered') trapTriggered = true;
      if (ev.type === 'adventurer_slain') goldDropped = true;
    }
    if (!boltCast && raid.adventurers.some((a) => a.alive)) {
      const cast = castDmSpell({
        state: raid,
        spellId: 'shadow_bolt',
        dungeonRank: 'E',
        originX: 0,
        originY: 1.8,
        originZ: 4,
      });
      assert.equal(cast.ok, true);
      boltCast = true;
    }
  }

  assert.equal(raid.phase, 'victory');
  assert.equal(boltCast, true);
  assert.equal(trapTriggered, true);
  assert.equal(goldDropped, true);
  assert.ok(raid.goldEarned > 0);
  const summary = buildRaidSummary(raid);
  assert.equal(summary.survivors, 2);
  assert.ok(
    raid.monsters.every((m) => m.hp === m.maxHp && m.data.xp + (m.data.level - 1) * 35 > 0),
    'Surviving monsters should restore to 100% HP and gain XP on victory',
  );
});

test('Step 4 Tactical Monster Recall saves endangered minions with 12s cooldown and permadeath removes 0 HP monsters', () => {
  const m1 = createSummonedMonster('goblin', 5, 4, 'mon-recall', () => 0.2);
  const m2 = createSummonedMonster('skeleton_footman', 5, 5, 'mon-doom', () => 0.2);

  const raid = createRaidSession({
    wave: 6, // Tougher wave so monsters take real damage
    coreLevel: 1,
    monsters: [m1, m2],
    structures: [],
    rng: () => 0.5,
  });

  // Recall m1 immediately -> safe with 12s cooldown; trying to recall m2 right away fails on cooldown!
  const rec1 = recallMonsterToSafety(raid, m1.id);
  assert.equal(rec1.ok, true);
  assert.equal(raid.recallCooldown, RECALL_COOLDOWN_SEC);
  const rec2 = recallMonsterToSafety(raid, m2.id);
  assert.equal(rec2.ok, false);
  assert.equal(rec2.reason, 'cooldown');

  // Force m2 to 1 HP and simulate until wave kills m2 -> true permadeath!
  raid.monsters[1].hp = 1;
  let permadeathFired = false;
  for (let i = 0; i < 400 && !permadeathFired && raid.phase === 'active'; i++) {
    const evs = stepRaidSimulation(raid, 0.08, {
      dmWorldX: 0,
      dmWorldZ: 0,
      rng: () => 0.5,
    });
    if (evs.some((e) => e.type === 'monster_permadeath' && e.monsterId === m2.id)) {
      permadeathFired = true;
    }
  }
  assert.equal(permadeathFired, true);
  assert.equal(raid.monsters[1].alive, false);
  assert.equal(raid.monsters[0].alive, true);
  assert.equal(raid.monsters[0].recalled, true);
});

test('Step 4 undefended Core shatters into Defeat state with emergency recovery Gold', () => {
  const raid = createRaidSession({
    wave: 5,
    coreLevel: 1,
    monsters: [],
    structures: [],
    rng: () => 0.4,
  });
  raid.coreHp = 40;

  let defeatFired = false;
  for (let i = 0; i < 600 && raid.phase === 'active'; i++) {
    const evs = stepRaidSimulation(raid, 0.08, {
      dmWorldX: 0,
      dmWorldZ: 0,
      rng: () => 0.4,
    });
    if (evs.some((e) => e.type === 'raid_defeat')) {
      defeatFired = true;
    }
  }
  assert.equal(raid.phase, 'defeat');
  assert.equal(defeatFired, true);
  assert.equal(raid.coreHp, 0);
  assert.ok(computeRecoveryBonusGold(5) >= 45);
});

// ===========================================================================
// STEP 5 TESTS: WALK CAMERA ZOOM, ORGANIC RANKS E-S, 10-FAMILY EVOLUTIONS,
// ELEMENTAL INFUSION, LIVE PRISON CAPTURE, WORKFORCE & DARK THRALLS
// ===========================================================================

test('Step 5: Walk Camera Zoom defaults +35% wider, clamps 0.75x..2.20x & persists in settings', () => {
  assert.ok(WALK_BASE_DISTANCE >= 8.2, 'Default walk distance must be ~+35% wider than 6.1');
  assert.equal(WALK_ZOOM_MIN, 0.75);
  assert.equal(WALK_ZOOM_MAX, 2.2);
  assert.equal(WALK_ZOOM_DEFAULT, 1.0);
  assert.equal(clampWalkZoom(0.2), 0.75);
  assert.equal(clampWalkZoom(5.0), 2.2);
  assert.equal(clampWalkZoom(1.55), 1.55);

  const sanitized = sanitizeSettings({ walkZoom: 1.85 });
  assert.equal(sanitized.walkZoom, 1.85);
  assert.equal(sanitizeSettings({ walkZoom: 99 }).walkZoom, 2.2);
  assert.equal(sanitizeSettings({ walkZoom: -4 }).walkZoom, 0.75);
});

test('Step 5: Organic Rank E -> S trials enforce Might, Gold Tribute & Rank Trophies', () => {
  assert.equal(RANK_TRIALS.length, 5);
  const emptyTrophies = createEmptyTrophyCounts();

  // Rank E -> D requires 350 Might, 200 G, and 1 Rank D trophy
  const failEval = evaluateNextRankTrial({
    currentRank: 'E',
    totalMight: 400,
    gold: 250,
    trophies: emptyTrophies,
  });
  assert.ok(failEval);
  assert.equal(failEval.targetRank, 'D');
  assert.equal(failEval.mightMet, true);
  assert.equal(failEval.goldMet, true);
  assert.equal(failEval.trophiesMet, false);
  assert.equal(failEval.allMet, false);

  const withD = addTrophiesToCounts(emptyTrophies, ['E', 'D']);
  assert.equal(withD.D, 1);
  const passEval = evaluateNextRankTrial({
    currentRank: 'E',
    totalMight: 350,
    gold: 200,
    trophies: withD,
  });
  assert.ok(passEval?.allMet);

  // Rank S has no next rank
  assert.equal(
    evaluateNextRankTrial({
      currentRank: 'S',
      totalMight: 50000,
      gold: 99999,
      trophies: { D: 5, C: 5, B: 5, A: 5, S: 5 },
    }),
    null,
  );
});

test('Step 5: All 10 Monster Families have complete Evolution Trees (7-stage & 4-stage Draconic) + Lv 10 branching', () => {
  const familyIds = MONSTER_CATALOG.map((m) => m.id);
  assert.equal(familyIds.length, 10);

  for (const id of familyIds) {
    const tree = EVOLUTION_TREES[id];
    assert.ok(tree, `Missing evolution tree for ${id}`);
    const expectedMax = id === 'gargoyle_hatchling' ? 4 : 7;
    assert.equal(tree.maxStage, expectedMax);
  }

  // Test Goblin Lv 10 Branch A (Hobgoblin) vs Branch B (Goblin Shaman waking Magic Element!)
  const gob = createSummonedMonster('goblin', 5, 6, 'm-gob-evo');
  gob.level = 10;
  const rankECheck = evaluateMonsterEvolution(gob, 'E', 500);
  assert.equal(rankECheck.levelMet, true);
  assert.equal(rankECheck.rankMet, false);
  assert.equal(rankECheck.readyToOpenChamber, false);

  const rankDCheck = evaluateMonsterEvolution(gob, 'D', 500);
  assert.equal(rankDCheck.readyToOpenChamber, true);
  assert.equal(rankDCheck.options.length, 2);
  const branchA = rankDCheck.options.find((o) => o.branch === 'A')!;
  const branchB = rankDCheck.options.find((o) => o.branch === 'B')!;
  assert.ok(branchA.name.includes('Hobgoblin'));
  assert.ok(branchB.name.includes('Shaman'));
  assert.equal(branchB.rollsElement, true);

  const { updated: shaman, rolledElement } = applyMonsterEvolution(gob, branchB, () => 0.1);
  assert.equal(shaman.stage, 2);
  assert.equal(shaman.evolutionBranch, 'B');
  assert.ok(shaman.elementId !== null && rolledElement !== null);
  assert.ok(shaman.maxHp > gob.maxHp && shaman.dmg > gob.dmg && shaman.might > gob.might);
  assert.equal(getCurrentEvolutionNode(shaman)?.name, branchB.name);

  // Subsequent stage stays locked on Branch B
  const stage3Opts = getNextEvolutionOptions(shaman);
  assert.equal(stage3Opts.length, 1);
  assert.equal(stage3Opts[0].branch, 'B');
  assert.equal(stage3Opts[0].stage, 3);
});

test('Step 5: Rank A Elemental Infusion rolls boosted 5% Light / 5% Darkness odds', () => {
  const imp = createSummonedMonster('ember_imp', 5, 7, 'm-imp-infuse');
  assert.equal(canInfuseMonsterElement(imp, 'B'), false);
  assert.equal(canInfuseMonsterElement(imp, 'A'), true);

  let lightCount = 0;
  let darkCount = 0;
  const samples = 1000;
  for (let i = 0; i < samples; i++) {
    const el = rollInfusedMagicElement(() => (i + 0.5) / samples);
    if (el.id === 'light') lightCount++;
    if (el.id === 'darkness') darkCount++;
  }
  assert.equal(lightCount, 50); // Exact 5.0%
  assert.equal(darkCount, 50); // Exact 5.0%

  const { updated, newElement } = applyElementalInfusion(imp, () => 0.98);
  assert.equal(newElement.id, 'darkness');
  assert.equal(updated.elementId, 'darkness');
});

test('Step 5: Live Capture Snare, Workforce Bonuses & Rank B Dark Thrall Conversion', () => {
  // 1. Live Capture Snare in Raid when HP <= 15% and captureMode + freePrisonCells > 0
  const tankMon = createSummonedMonster('orc_grunt', 3, 2, 'm-cap-orc');
  tankMon.dmg = 38;
  tankMon.atkSpd = 2.0;
  tankMon.maxHp = 800;
  tankMon.hp = 800;

  const raid = createRaidSession({
    wave: 1,
    coreLevel: 2,
    monsters: [tankMon],
    structures: [],
    captureMode: true,
    freePrisonCells: 1,
    minerBonusGold: 90,
  });

  // Lower first adventurer cleanly into capture range once spawned
  let capturedCount = 0;
  for (let step = 0; step < 300; step++) {
    const evs = stepRaidSimulation(raid, 0.05, { dmWorldX: 0, dmWorldZ: 0 });
    for (const ev of evs) {
      if (ev.type === 'adventurer_captured') capturedCount++;
    }
    // Gently tap active adventurer HP down to 10% so capture triggers deterministically
    const activeAdv = raid.adventurers.find((a) => a.alive);
    if (activeAdv && capturedCount === 0) {
      activeAdv.hp = Math.min(activeAdv.hp, activeAdv.maxHp * 0.1);
    }
    if (raid.phase !== 'active') break;
  }
  assert.equal(capturedCount, 1);
  assert.equal(raid.freePrisonCells, 0);
  const summary = buildRaidSummary(raid);
  assert.equal(summary.capturedAdventurers.length, 1);
  assert.equal(summary.minerBonusGold, 90);

  // 2. Workforce passive bonuses & Mage-only Arcane Siphon
  const capturedHero = summary.capturedAdventurers[0];
  const mageHero = createAdventurerProfile({
    id: 'adv-mage-cap',
    classId: 'mage',
    rank: 'B',
    level: 55,
  });
  const fighterHero = createAdventurerProfile({
    id: 'adv-f-cap',
    classId: 'fighter',
    rank: 'C',
    level: 36,
  });

  const p1: CapturedPrisoner = {
    id: 'p1',
    cellStructureId: 'cell-1',
    profile: mageHero,
    job: 'siphoner',
    capturedAt: Date.now(),
  };
  const p2: CapturedPrisoner = {
    id: 'p2',
    cellStructureId: 'cell-2',
    profile: fighterHero,
    job: 'tinkerer',
    capturedAt: Date.now(),
  };
  const p3: CapturedPrisoner = {
    id: 'p3',
    cellStructureId: 'cell-3',
    profile: capturedHero,
    job: 'miner',
    capturedAt: Date.now(),
  };

  assert.equal(canAssignPrisonerJob(p1, 'siphoner'), true);
  assert.equal(canAssignPrisonerJob(p2, 'siphoner'), false);

  const bonuses = computeWorkforceBonuses([p1, p2, p3]);
  assert.ok(bonuses.minerGoldPerWave >= 25);
  assert.equal(bonuses.trapDamageBonusPct, 0.08);
  assert.equal(bonuses.dmCooldownReductionPct, 0.12);

  // 3. Dark Thrall Conversion (Rank B gated, preserves Rank, Level, Class & Mage Spells)
  assert.equal(
    canConvertToThrall({
      dungeonRank: 'C',
      gold: 1000,
      prisoner: p1,
      currentMonsterCount: 1,
      monsterCap: 6,
    }).ok,
    false,
  );
  assert.equal(
    canConvertToThrall({
      dungeonRank: 'B',
      gold: 1000,
      prisoner: p1,
      currentMonsterCount: 1,
      monsterCap: 6,
    }).ok,
    true,
  );

  const thrall = convertPrisonerToThrall(p1, 5, 8, 'thrall-1');
  assert.equal(thrall.isThrall, true);
  assert.equal(thrall.level, mageHero.level);
  assert.equal(thrall.elementId, mageHero.elementId);
  assert.equal(thrall.thrallProfile?.spells.length, mageHero.spells.length);

  // 4. Full on-device Save Data round-trip preserves trophies, monsters & prisoners
  const saved = sanitizeSaveData({
    gold: 1450,
    rank: 'B',
    wave: 8,
    codexUnlockedCount: 7,
    updatedAt: 123456,
    coreLevel: 4,
    trophies: { D: 3, C: 2, B: 1, A: 0, S: 0 },
    monsters: [thrall],
    prisoners: [p2],
  });
  assert.ok(saved);
  assert.equal(saved.rank, 'B');
  assert.equal(saved.coreLevel, 4);
  assert.equal(saved.trophies?.C, 2);
  assert.equal(saved.monsters?.length, 1);
  assert.equal(saved.prisoners?.length, 1);
});

// ===========================================================================
// STEP 6 TESTS: 25-ITEM E-S LOOT CATALOG, BLACK MARKET, EFFECTIVE BUFF STATS,
// EARLY-GAME BALANCE TUNE, PERMADEATH GEAR LOSS & VAULT PERSISTENCE
// ===========================================================================

test('Step 6: 25-item E-S Loot Catalog, Black Market +50% deals, and Light/Dark 2x infused drops', () => {
  assert.equal(LOOT_TEMPLATES.length, 25);
  assert.equal(LOOT_RANK_SPECS.E.baseSellGold, 28);
  assert.equal(LOOT_RANK_SPECS.S.baseSellGold, 1750);
  assert.equal(RANK_E_OVERVIEW.rank, 'E');
  assert.ok(RANK_E_OVERVIEW.unlocks.length >= 3);

  // Wave 1-2 Black Market Deal is SWORDS (+50%), Wave 3-4 rotates to HEAVY WEAPONS
  const dealW1 = getBlackMarketDeal(1);
  const dealW3 = getBlackMarketDeal(3);
  assert.equal(dealW1.category, 'swords');
  assert.equal(dealW1.bonusPct, 50);
  assert.equal(dealW3.category, 'heavy');

  const sword = createLootItem({ id: 'l-1', templateId: 'broadsword', rank: 'B', rng: () => 0.4 });
  assert.equal(isBlackMarketHot(sword, dealW1), true);
  assert.equal(computeLootSellValue(sword, dealW1), Math.round(340 * 1.5));
  assert.equal(computeLootSellValue(sword, dealW3), 340);

  // Light / Darkness infused drop sells for 2.0x (and 3.0x on Hot Deal!)
  const infused = createLootItem({
    id: 'l-2',
    templateId: 'runeblade',
    rank: 'A',
    infusedRare: 'light',
    rng: () => 0.5,
  });
  assert.equal(computeLootSellValue(infused, dealW3), 1500);
  assert.equal(computeLootSellValue(infused, dealW1), 2250);

  // Ultra-Rare Light/Darkness Adventurer guarantees a 100% infused drop!
  const lightHero = createAdventurerProfile({
    id: 'adv-light-1',
    classId: 'mage',
    rank: 'A',
    level: 40,
    forceElementId: 'light',
    rng: () => 0.5,
  });
  const guaranteed = rollAdventurerLootDrop(lightHero, () => 0.99);
  assert.ok(guaranteed !== null, 'Light/Darkness Adventurer must guarantee a loot drop');
  assert.equal(guaranteed!.infusedRare, 'light');

  // Vault sorting puts S -> A -> B -> C -> D -> E cleanly
  const eItem = createLootItem({ id: 'l-e', templateId: 'shortsword', rank: 'E' });
  const sItem = createLootItem({ id: 'l-s', templateId: 'overlord_gem_relic', rank: 'S' });
  const sorted = sortLootVault([eItem, sword, sItem]);
  assert.deepEqual(
    sorted.map((i) => i.rank),
    ['S', 'B', 'E'],
  );
});

test('Step 6: Monster effective stats stack Torch Brazier, Soul Banner, Dark Rally, and Equipped Gear + Might', () => {
  const gob = createSummonedMonster('goblin', 5, 5, 'mon-buff-1', () => 0.2);
  const baseMight = computeTotalMight([gob]);

  const torch: PlacedStructure = {
    id: 'st-torch',
    itemId: 'torch_brazier',
    category: 'wall',
    col: 6,
    row: 5,
    rotation: 0,
    solid: true,
    cost: 40,
    refundRate: 1.0,
    placedAt: 0,
  };
  const banner: PlacedStructure = {
    id: 'st-banner',
    itemId: 'soul_banner',
    category: 'wall',
    col: 5,
    row: 6,
    rotation: 0,
    solid: true,
    cost: 120,
    refundRate: 1.0,
    placedAt: 0,
  };

  const gear = createLootItem({
    id: 'gear-s-1',
    templateId: 'greatsword',
    rank: 'S',
    rng: () => 0.3,
  });
  const gearedGob = { ...gob, equippedItem: gear };

  const eff = computeMonsterEffectiveStats(gearedGob, [torch, banner], {
    rallyActive: true,
  });

  assert.equal(eff.hasTorchBuff, true);
  assert.equal(eff.hasBannerBuff, true);
  assert.equal(eff.hasRallyBuff, true);
  assert.equal(eff.primaryAuraHex, '#FACC15');
  assert.ok(eff.effectiveDmg > gob.dmg * 2.5, 'S-Rank Greatsword + Torch + Rally must hugely boost DMG');
  assert.ok(eff.effectiveAtkSpd > gob.atkSpd, 'Soul Banner + Rally must boost Atk Spd');
  assert.equal(eff.cleaveCount, 2);
  assert.equal(computeTotalMight([gearedGob]), baseMight + gear.mightBonus);
});

test('Step 6: Early-game balance tuning, 3D loot collection, permadeath gear loss vs Recall preservation, and Vault persistence', () => {
  // Waves 1-3 stagger is relaxed to 5.2s
  assert.equal(getWaveBlueprint(1).groups[0].staggerSec, 5.2);
  assert.equal(getWaveBlueprint(2).groups[0].staggerSec, 5.2);
  assert.equal(getWaveBlueprint(3).groups[0].staggerSec, 5.2);

  // Verify equipped gear is preserved on Recall and lost forever on Permadeath!
  const gearSafe = createLootItem({ id: 'g-safe', templateId: 'iron_tower_shield', rank: 'B' });
  const gearLost = createLootItem({ id: 'g-lost', templateId: 'battle_axe', rank: 'A' });
  const mSafe = {
    ...createSummonedMonster('goblin', 5, 4, 'mon-safe', () => 0.2),
    equippedItem: gearSafe,
  };
  const mLost = {
    ...createSummonedMonster('skeleton_footman', 5, 5, 'mon-lost', () => 0.2),
    equippedItem: gearLost,
  };

  const raid = createRaidSession({
    wave: 6,
    coreLevel: 1,
    monsters: [mSafe, mLost],
    structures: [],
    rng: () => 0.4,
  });

  // Recall mSafe -> survives with its B-Rank shield intact!
  const rec = recallMonsterToSafety(raid, mSafe.id);
  assert.equal(rec.ok, true);
  assert.equal(raid.monsters[0].data.equippedItem?.id, 'g-safe');

  // Force mLost to 1 HP so adventurers slay it -> permadeath reports lostGearName!
  raid.monsters[1].hp = 1;
  let lostGearEventName: string | undefined;
  for (let i = 0; i < 400 && !lostGearEventName && raid.phase === 'active'; i++) {
    const evs = stepRaidSimulation(raid, 0.08, {
      dmWorldX: 0,
      dmWorldZ: 0,
      rng: () => 0.4,
    });
    const deathEv = evs.find((e) => e.type === 'monster_permadeath' && e.monsterId === mLost.id);
    if (deathEv && deathEv.type === 'monster_permadeath') {
      lostGearEventName = deathEv.lostGearName;
    }
  }
  assert.equal(lostGearEventName, gearLost.name);
  assert.equal(raid.slainMonsters.find((s) => s.id === mLost.id)?.lostGearName, gearLost.name);

  // Tap-pickup helper marks world loot drop collected and records it in raid.collectedLoot
  raid.lootDrops.push({
    id: 'world-drop-1',
    item: gearSafe,
    worldX: 0,
    worldZ: 0,
    spawnedAt: 1,
    collected: false,
  });
  const pickupEvs = collectRaidLootDrop(raid, 'world-drop-1');
  assert.ok(pickupEvs.some((e) => e.type === 'loot_collected'));
  assert.equal(raid.collectedLoot.length, 1);

  // Save persistence round-trips lootVault & unreadLootCount & 280 G default fallback
  const saved = sanitizeSaveData({
    gold: 420,
    rank: 'D',
    wave: 3,
    codexUnlockedCount: 2,
    updatedAt: 999999,
    lootVault: [gearSafe, gearLost],
    unreadLootCount: 2,
  });
  assert.ok(saved);
  assert.equal(saved.lootVault?.length, 2);
  assert.equal(saved.unreadLootCount, 2);
});

// ===========================================================================
// STEP 7 TESTS: 4-TAB DISCOVERY-BASED SHADOW CODEX, RANK PIPS, BOUNTIES & SYNC
// ===========================================================================

test('Step 7: Shadow Codex enforces Fog-of-War discovery, Rank E-S pips, Ultra-Rare flags & read state', () => {
  let prog = createEmptyCodexProgress();
  assert.equal(prog.discoveredIds.length, 0);
  assert.equal(prog.unreadIds.length, 0);

  // Discover Stage 1 Goblin -> new standard discovery + unread badge
  const gob = createSummonedMonster('goblin', 5, 6, 'm-codex-1', () => 0.2);
  const d1 = recordCodexDiscovery(prog, getMonsterCodexId(gob));
  assert.equal(d1.isNewEntry, true);
  assert.equal(d1.isUltraRare, false);
  assert.equal(d1.next.discoveredIds.length, 1);
  assert.equal(d1.next.unreadIds.length, 1);
  prog = d1.next;

  // Duplicate summon does not duplicate entry or re-trigger banner
  const d1Dup = recordCodexDiscovery(prog, getMonsterCodexId(gob));
  assert.equal(d1Dup.isNewEntry, false);
  assert.equal(d1Dup.next.discoveredIds.length, 1);

  // Discover Shortsword at Rank E, then Rank C, then Rank S -> Rank pips track all 3 & S triggers Ultra-Rare!
  const swordE = createLootItem({ id: 'l-e', templateId: 'shortsword', rank: 'E' });
  const sw1 = recordCodexDiscovery(prog, getLootCodexId(swordE), { rank: 'E' });
  assert.equal(sw1.isNewEntry, true);
  assert.equal(sw1.isNewRankPip, true);
  assert.equal(sw1.isUltraRare, false);
  assert.deepEqual(sw1.next.itemRanks['wpn:shortsword'], ['E']);
  prog = sw1.next;

  const sw2 = recordCodexDiscovery(prog, 'wpn:shortsword', { rank: 'C' });
  assert.equal(sw2.isNewEntry, false);
  assert.equal(sw2.isNewRankPip, true);
  assert.deepEqual(sw2.next.itemRanks['wpn:shortsword'], ['E', 'C']);
  prog = sw2.next;

  const swS = recordCodexDiscovery(prog, 'wpn:shortsword', { rank: 'S' });
  assert.equal(swS.isNewRankPip, true);
  assert.equal(swS.isUltraRare, true);
  assert.deepEqual(swS.next.itemRanks['wpn:shortsword'], ['E', 'C', 'S']);
  prog = swS.next;

  // Ultra-rare 1.5% Light spell flags ultraRare = true
  const lightSpell = SPELL_GRIMOIRE.find((s) => s.elementId === 'light')!;
  const spRes = recordCodexDiscovery(prog, getElementalSpellCodexId(lightSpell.id));
  assert.equal(spRes.isNewEntry, true);
  assert.equal(spRes.isUltraRare, true);
  prog = spRes.next;

  // Tapping entry marks it read and decrements unread count
  const beforeUnread = prog.unreadIds.length;
  prog = markCodexEntryRead(prog, getMonsterCodexId(gob));
  assert.equal(prog.unreadIds.length, beforeUnread - 1);

  // Category counters match accurately
  assert.equal(getCodexCategoryStats(prog, 'monsters').discovered, 1);
  assert.equal(getCodexCategoryStats(prog, 'weapons').discovered, 1);
  assert.equal(getCodexCategoryStats(prog, 'spells').discovered, 1);
});

test('Step 7: Discovery Bounty Milestones (10/25/50/80/120), Retroactive Save Sync & Persistence', () => {
  assert.equal(CODEX_MILESTONES.length, 5);
  let prog = createEmptyCodexProgress();
  assert.equal(getClaimableCodexMilestone(prog), null);

  // Unlock 10 distinct entries -> 10-discovery milestone (+100 G) becomes claimable!
  for (let i = 0; i < 10; i++) {
    prog = recordCodexDiscovery(prog, CODEX_ENTRIES[i].id).next;
  }
  const claimable = getClaimableCodexMilestone(prog);
  assert.ok(claimable);
  assert.equal(claimable.threshold, 10);
  assert.equal(claimable.rewardGold, 100);

  const claimed = claimCodexMilestone(prog, 10);
  assert.equal(claimed.rewardGold, 100);
  assert.deepEqual(claimed.next.claimedMilestones, [10]);
  // Cannot double-claim same milestone
  assert.equal(claimCodexMilestone(claimed.next, 10).rewardGold, 0);

  // Retroactive existing-save sync unlocks monsters (with stage lineage), gear + rank pips, trophies, and DM spells
  const evolvedGob = createSummonedMonster('goblin', 5, 6, 'm-evo', () => 0.2);
  evolvedGob.stage = 2;
  evolvedGob.evolutionBranch = 'B';
  evolvedGob.equippedItem = createLootItem({ id: 'eq-a', templateId: 'battle_axe', rank: 'A' });
  const vaultRelic = createLootItem({ id: 'v-b', templateId: 'vampiric_fang_amulet', rank: 'B' });

  const synced = syncCodexFromExistingState(createEmptyCodexProgress(), {
    monsters: [evolvedGob],
    lootVault: [vaultRelic],
    trophies: { D: 2, C: 0, B: 0, A: 0, S: 0 },
    rank: 'D',
    wave: 4,
  });
  assert.ok(synced.discoveredIds.includes('mon:goblin:s1'));
  assert.ok(synced.discoveredIds.includes('mon:goblin:B:s2'));
  assert.ok(synced.discoveredIds.includes('wpn:battle_axe'));
  assert.deepEqual(synced.itemRanks['wpn:battle_axe'], ['A']);
  assert.ok(synced.discoveredIds.includes('itm:vampiric_fang_amulet'));
  assert.deepEqual(synced.itemRanks['itm:vampiric_fang_amulet'], ['B']);
  assert.ok(synced.discoveredIds.includes(getTrophyCodexId('E')));
  assert.ok(synced.discoveredIds.includes(getTrophyCodexId('D')));
  assert.ok(synced.discoveredIds.includes(getDmSpellCodexId('shadow_bolt')));
  assert.ok(synced.discoveredIds.includes(getDmSpellCodexId('dark_rally')));
  assert.equal(synced.unreadIds.length, 0, 'Retroactive sync must not spam unread badges');

  // Round-trip persistence via sanitizeSaveData & sanitizeCodexProgress
  const roundTrip = sanitizeSaveData({
    gold: 500,
    rank: 'D',
    wave: 4,
    codexUnlockedCount: synced.discoveredIds.length,
    updatedAt: Date.now(),
    codex: synced,
  });
  assert.ok(roundTrip?.codex);
  assert.equal(roundTrip.codex.discoveredIds.length, synced.discoveredIds.length);
  assert.deepEqual(roundTrip.codex.itemRanks['wpn:battle_axe'], ['A']);
  assert.equal(sanitizeCodexProgress({ discoveredIds: ['invalid_id_xyz'] }).discoveredIds.length, 0);
});

// ===========================================================================
// STEP 8 TESTS: 7-ELEMENT 3D SPECTACLES, BATTERY SAVER BUDGET, ADAPTIVE 3-LAYER
// SOUNDSCAPE, SFX LIMITER, HAPTICS, BOSS THREAT STRIP & 2-SLOT HUD TOAST QUEUE
// ===========================================================================

test('Step 8: All 7 Magic Elements map to distinct 3D spectacles, camera shake & Battery Saver 0.45x scaling', () => {
  assert.equal(pickElementSpectacleKind('earth', 1, 'Rock Toss'), 'earth_impact');
  assert.equal(pickElementSpectacleKind('earth', 5, 'Tectonic Quake'), 'earth_quake');
  assert.equal(pickElementSpectacleKind('earth', 4, 'Basalt Spire'), 'earth_spire');
  assert.equal(pickElementSpectacleKind('fire', 2, 'Fireball'), 'fire_impact');
  assert.equal(pickElementSpectacleKind('fire', 5, 'Inferno Meteor'), 'fire_meteor');
  assert.equal(pickElementSpectacleKind('air', 1, 'Wind Slash'), 'air_slice');
  assert.equal(pickElementSpectacleKind('air', 4, 'Gale Cyclone'), 'air_cyclone');
  assert.equal(pickElementSpectacleKind('air', 4, 'Chain Lightning'), 'air_chain');
  assert.equal(pickElementSpectacleKind('water', 1, 'Hydro Jet'), 'water_splash');
  assert.equal(pickElementSpectacleKind('water', 4, 'Tidal Prison'), 'water_prison');
  assert.equal(pickElementSpectacleKind('water', 5, 'Abyssal Maelstrom'), 'water_maelstrom');
  assert.equal(pickElementSpectacleKind('healing', 1, 'Mend'), 'healing_pulse');
  assert.equal(pickElementSpectacleKind('healing', 5, 'Sanctuary Dome'), 'healing_dome');
  assert.equal(pickElementSpectacleKind('light', 2, 'Sunbeam'), 'light_beam');
  assert.equal(pickElementSpectacleKind('light', 5, 'Solar Judgment'), 'light_pillar');
  assert.equal(pickElementSpectacleKind('darkness', 2, 'Shadow Wisp'), 'darkness_wisp');
  assert.equal(pickElementSpectacleKind('darkness', 5, 'Abyssal Singularity'), 'darkness_singularity');

  assert.ok(getSpectacleCameraShake('light_pillar', 5) >= 0.4);
  assert.ok(getSpectacleCameraShake('darkness_singularity', 5) >= 0.4);
  assert.ok(getSpectacleCameraShake('fire_meteor', 5) >= 0.3);
  assert.ok(getSpectacleCameraShake('earth_spire', 4) >= 0.25);
  assert.equal(getSpectacleCameraShake('healing_pulse', 1), 0);

  assert.equal(getParticleBudgetScale('high'), 1.0);
  assert.equal(getParticleBudgetScale('battery'), 0.45);
  assert.equal(scaleParticleCount(20, 'high'), 20);
  assert.equal(scaleParticleCount(20, 'battery'), 9);
  assert.equal(scaleParticleCount(2, 'battery', 2), 2);
});

test('Step 8: Adaptive 3-Layer Music Targets, Anti-Clutter SFX Polyphony Limiter & 4-Tier Haptics', () => {
  const buildTargets = computeMusicLayerTargets('build', false);
  assert.equal(buildTargets.buildGain, 1.0);
  assert.ok(buildTargets.raidGain < 0.01);
  assert.ok(buildTargets.bossGain < 0.01);

  const raidTargets = computeMusicLayerTargets('raid', false);
  assert.equal(raidTargets.raidGain, 1.0);
  assert.ok(raidTargets.bossGain < 0.01);

  const bossTargets = computeMusicLayerTargets('raid', true);
  assert.equal(bossTargets.raidGain, 1.0);
  assert.equal(bossTargets.bossGain, 1.0);

  const limiter = createSfxLimiter(3, 100);
  assert.equal(limiter.canTrigger('hit', 100, 40), true);
  assert.equal(limiter.canTrigger('hit', 120, 40), false);
  assert.equal(limiter.canTrigger('arrow', 120, 40), true);
  assert.equal(limiter.canTrigger('magic', 125, 40), true);
  assert.equal(limiter.canTrigger('trap', 130, 40), false);
  assert.equal(limiter.canTrigger('hit', 250, 40), true);

  assert.equal(getHapticPattern('light'), 10);
  assert.equal(getHapticPattern('medium'), 24);
  assert.deepEqual(getHapticPattern('urgent'), [34, 48, 42]);
  assert.deepEqual(getHapticPattern('celebrate'), [18, 35, 28, 35, 48]);
});

test('Step 8: Boss/Ultra-Rare Threat Strip prioritization, Combat Events & 2-Slot Non-Overlapping HUD Queue', () => {
  const gob = createSummonedMonster('goblin', 5, 5, 'm-s8-1', () => 0.3);
  const trap: PlacedStructure = {
    id: 'st-s8-spike',
    itemId: 'floor_spikes',
    category: 'trap',
    col: 3,
    row: 3,
    rotation: 0,
    solid: false,
    cost: 40,
    refundRate: 0.75,
    placedAt: 0,
  };
  const raid = createRaidSession({
    wave: 5,
    coreLevel: 2,
    monsters: [gob],
    structures: [trap],
    rng: () => 0.45,
  });

  for (let i = 0; i < 120 && raid.adventurers.length === 0; i++) {
    stepRaidSimulation(raid, 0.1, { dmWorldX: 0, dmWorldZ: 0, rng: () => 0.45 });
  }
  assert.ok(raid.adventurers.length > 0);
  const threatBefore = getActiveRaidThreat(raid);
  assert.ok(threatBefore !== null, 'Wave 5 milestone wave must surface an ActiveBossThreat');
  assert.equal(threatBefore!.isTargeted, false);

  raid.targetedAdventurerId = threatBefore!.adventurerId;
  const threatLocked = getActiveRaidThreat(raid);
  assert.equal(threatLocked?.isTargeted, true);

  const ocRes = castDmSpell({
    state: raid,
    spellId: 'overcharge',
    dungeonRank: 'C',
    originX: 0,
    originY: 1.5,
    originZ: 0,
  });
  assert.equal(ocRes.ok, true);
  assert.ok(
    ocRes.events.some((e) => e.type === 'trap_overcharge_bolt'),
    'Trap Overcharge must emit trap_overcharge_bolt VFX event',
  );

  assert.equal(MAX_VISIBLE_HUD_TOASTS, 2);
  let q = createHudToastQueue();
  q = enqueueHudNotice(q, {
    id: 1,
    kind: 'codex',
    title: 'NEW CODEX: Goblin',
    accentHex: '#FBBF24',
    durationMs: 2800,
  });
  q = enqueueHudNotice(q, {
    id: 2,
    kind: 'capture',
    title: 'CAPTURED: Rank C Rogue',
    accentHex: '#E879F9',
    durationMs: 3200,
  });
  q = enqueueHudNotice(q, {
    id: 3,
    kind: 'permadeath',
    title: 'PERMADEATH: Goblin (Lv 4)',
    accentHex: '#EF4444',
    durationMs: 3600,
  });
  assert.equal(q.visible.length, 2, 'HUD toast queue must strictly cap visible pills at 2');
  assert.equal(q.pending.length, 1);

  q = dismissHudNotice(q, 1);
  assert.equal(q.visible.length, 2);
  assert.deepEqual(
    q.visible.map((n) => n.id),
    [2, 3],
  );
  assert.equal(q.pending.length, 0);

  assert.equal(stepRollingNumber(100, 300, 0), 100);
  assert.ok(stepRollingNumber(100, 300, 0.5) > 250, 'Ease-out roll-up should advance past midpoint at t=0.5');
  assert.equal(stepRollingNumber(100, 300, 1), 300);
});

test('Step 9 formatCompactStat, Double-Tap Guard, Onboarding & Highlight targeting work cleanly', () => {
  assert.equal(formatCompactStat(0), '0');
  assert.equal(formatCompactStat(-42), '0');
  assert.equal(formatCompactStat(950), '950');
  assert.equal(formatCompactStat(1250), '1,250');
  assert.equal(formatCompactStat(14200), '14.2K');
  assert.equal(formatCompactStat(125400), '125K');
  assert.equal(formatCompactStat(1250000), '1.3M');

  const guard = createDoubleTapGuard(350);
  assert.equal(guard.allow('rank-up', 1000), true);
  assert.equal(guard.allow('rank-up', 1150), false, 'Rapid double tap must be blocked');
  assert.equal(guard.allow('other-action', 1150), true, 'Independent actions must not block each other');
  assert.equal(guard.allow('rank-up', 1400), true, 'Tap after cooldown must succeed');
  guard.reset();
  assert.equal(guard.allow('rank-up', 1410), true, 'Reset clears cooldown state');

  assert.equal(ONBOARDING_INITIATION_BONUS_GOLD, 50);
  const freshOb = createInitialOnboardingState(false);
  assert.equal(freshOb.status, 'active');
  assert.equal(freshOb.step, 1);
  assert.equal(freshOb.rewardClaimed, false);

  const veteranOb = sanitizeOnboardingState(undefined, 3);
  assert.equal(veteranOb.status, 'completed', 'Wave 2+ veteran saves must skip Wave 1 onboarding');
  assert.equal(veteranOb.rewardClaimed, true);

  assert.equal(
    resolveOnboardingHighlight({ onboarding: freshOb, raidMode: false, hasVaultLoot: false }),
    'shop',
  );
  assert.equal(
    resolveOnboardingHighlight({
      onboarding: { status: 'active', step: 2, rewardClaimed: false },
      raidMode: false,
      hasVaultLoot: false,
    }),
    'start_raid',
  );
  assert.equal(
    resolveOnboardingHighlight({
      onboarding: { status: 'active', step: 2, rewardClaimed: false },
      raidMode: true,
      hasVaultLoot: false,
    }),
    'shadow_bolt',
  );
  assert.equal(
    resolveOnboardingHighlight({
      onboarding: { status: 'active', step: 3, rewardClaimed: false },
      raidMode: false,
      hasVaultLoot: true,
    }),
    'vault',
  );
  assert.equal(
    resolveOnboardingHighlight({
      onboarding: { status: 'active', step: 3, rewardClaimed: false },
      raidMode: false,
      hasVaultLoot: false,
    }),
    'rank',
  );
  assert.equal(
    resolveOnboardingHighlight({ onboarding: veteranOb, raidMode: false, hasVaultLoot: true }),
    null,
  );
});

test('Step 9 Overlord Ledger stats, Strongest Living Minion, Endless Mode Wave 27+ & Save Round-Trip', () => {
  const emptyLedger = createEmptyLedgerStats();
  assert.equal(computeTotalSlainAdventurers(emptyLedger), 0);
  assert.equal(emptyLedger.monstersLostForever, 0);

  const sanitizedLedger = sanitizeLedgerStats({
    highestWaveReached: 29,
    totalGoldPlundered: 18450,
    slainByRank: { E: 14, D: 10, C: 8, B: 6, A: 4, S: 2 },
    ultraRareMagesSeen: 3,
    adventurersCaptured: 5,
    thrallsConverted: 2,
    tacticalRecallsSaved: 7,
    monstersLostForever: 1,
    legendaryGearLost: 1,
    sRankLootFound: 4,
    lastFallen: { name: 'Shadow Goblin', level: 12, stage: 3, lostGearName: 'Aegis of Dawn' },
  });
  assert.equal(computeTotalSlainAdventurers(sanitizedLedger), 44);
  assert.equal(sanitizedLedger.lastFallen?.name, 'Shadow Goblin');
  assert.equal(sanitizedLedger.lastFallen?.lostGearName, 'Aegis of Dawn');

  const gob = createSummonedMonster('goblin', 5, 5, 'mon-1', () => 0.2);
  const drake = createSummonedMonster('gargoyle_hatchling', 6, 6, 'mon-2', () => 0.2);
  const strongest = computeStrongestLivingMinion([gob, drake]);
  assert.ok(strongest !== null);
  assert.equal(strongest!.monster.id, drake.id);
  assert.equal(computeStrongestLivingMinion([]), null);

  // Endless Mode Wave 27+ modifiers & blueprints
  const standardMod = getEndlessWaveModifiers(27, false);
  assert.equal(standardMod.isEndlessExpedition, false);
  assert.equal(standardMod.goldBonusMult, 1.0);

  const endless27 = getEndlessWaveModifiers(27, true);
  assert.equal(endless27.isEndlessExpedition, true);
  assert.equal(endless27.isEndlessBossWave, false);
  assert.equal(endless27.goldBonusMult, 1.25);
  assert.equal(endless27.ultraRareMageChance, 0.12);

  const endless29 = getEndlessWaveModifiers(29, true);
  assert.equal(endless29.isEndlessBossWave, true, 'Every 3rd Endless wave (29, 32...) is a Boss Expedition');

  const bp27 = getWaveBlueprint(27, true);
  assert.equal(bp27.trophyRank, 'S');
  assert.ok(bp27.title.toUpperCase().includes('ENDLESS'), `Expected Endless title, got ${bp27.title}`);
  const bp29 = getWaveBlueprint(29, true);
  assert.ok(bp29.title.toUpperCase().includes('BOSS'), `Expected Endless Boss title, got ${bp29.title}`);
  assert.ok(bp29.totalFoes > bp27.totalFoes, 'Endless Boss wave should spawn more champions');

  // Full Save Data round-trip with Step 9 fields & Main Menu status labels
  const saved = sanitizeSaveData({
    gold: 14250,
    rank: 'S',
    wave: 27,
    coreLevel: 6,
    activeTheme: 'abyssal_citadel',
    codexUnlockedCount: 112,
    updatedAt: 1700000000000,
    ledger: sanitizedLedger,
    endlessModeUnlocked: true,
    rankSVictoryShown: true,
    onboarding: { status: 'completed', step: 3, rewardClaimed: true },
  });
  assert.ok(saved !== null);
  assert.equal(saved!.endlessModeUnlocked, true);
  assert.equal(saved!.rankSVictoryShown, true);
  assert.equal(saved!.ledger?.sRankLootFound, 4);
  assert.equal(saved!.onboarding?.status, 'completed');
  assert.ok(getOverlordStatusLabel(saved).includes('★ OVERLORD'));
  const ctaMeta = getEnterDungeonMeta(saved);
  assert.equal(ctaMeta.label, 'CONTINUE DUNGEON');
  assert.ok(
    ctaMeta.subtitle !== null &&
      ctaMeta.subtitle.includes('Wave 27') &&
      ctaMeta.subtitle.includes('Rank S'),
  );
});





