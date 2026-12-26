import { useEffect, useRef, type MutableRefObject } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { dungeonAudio } from '../game/audio';
import { CAVERN_PROPS } from '../game/cavernLayout';
import { buildPlayableCrypt } from '../game/cryptBuilder';
import {
  CHAMBER_HALF_EXTENT_X,
  CHAMBER_HALF_EXTENT_Z,
  CORE_COL,
  CORE_ROW,
  DM_SPAWN_COL,
  DM_SPAWN_ROW,
  TILE_SIZE,
  WALK_BASE_DISTANCE,
  clampArchitectPan,
  clampArchitectZoom,
  clampWalkPitch,
  clampWalkZoom,
  computeCameraRelativeVelocity,
  dampAngle,
  easeInOutCubic,
  gridToWorld,
  isProtectedTile,
  resolveDungeonMasterWithObstacles,
  type GridCoord,
} from '../game/cryptPhysics';
import type { AdventurerProfile } from '../game/adventurerCatalog';
import type { CapturedPrisoner } from '../game/progressionEngine';
import {
  buildSolidBlockedSet,
  validateTilePlacement,
  type ActivePlacementItem,
  type PlacedMonster,
  type PlacedStructure,
} from '../game/dungeonState';
import {
  animateMonsterHandle,
  animateStructureHandle,
  buildMonsterMesh3D,
  buildStructureMesh3D,
  createCoreEvolutionAttachments,
  createPlacementGhost,
  createRoutePathPreview,
  updateMonsterBuffVisuals,
  type AnimatedMonsterHandle,
  type AnimatedStructureHandle,
  type CoreEvolutionHandle,
  type RoutePathHandle,
} from '../game/entityBuilder3D';
import {
  animateLootDropHandle,
  buildLootDropMesh3D,
  type AnimatedLootDropHandle,
} from '../game/lootBuilder3D';
import {
  computeMonsterEffectiveStats,
  type LootItem,
} from '../game/lootCatalog';
import {
  createMonsterAmbientAgent,
  ensureAgentNotInsideWall,
  notifyAgentHomeChanged,
  stepMonsterAmbientAgent,
  type MonsterAmbientAgent,
} from '../game/monsterLifeAI';
import {
  animateAdventurerHandle,
  buildAdventurerMesh3D,
  createCombatVfxManager,
  createMonsterCombatOverlay,
  updateMonsterCombatOverlay,
  type AnimatedAdventurerHandle,
  type CombatOverlayHandle,
  type CombatVfxManager,
} from '../game/combatBuilder3D';
import {
  castDmSpell,
  collectRaidLootDrop,
  DM_SPELL_META,
  getActiveRaidThreat,
  recallMonsterToSafety,
  stepRaidSimulation,
  type DmSpellId,
  type RaidEvent,
  type RaidSessionState,
} from '../game/raidEngine';
import {
  createElementalSpectacleManager,
  pickElementSpectacleKind,
  scaleParticleCount,
  type ElementalSpectacleManager,
} from '../game/elementalVfx3D';
import { dampScalar } from '../game/splashTimeline';
import type { VisualQuality } from '../game/settings';
import type { DungeonRank, DungeonThemeId } from '../game/shopCatalog';
import type { InspectedAdventurerSnapshot } from './CombatModals';
import type { RaidHudSnapshot } from './DungeonHud';

export type DungeonCameraMode = 'walk' | 'architect';

export interface DungeonArenaApi {
  triggerStaffPulse: () => void;
  rotateArchitect: (deltaDeg: number) => void;
  stepArchitectZoom: (delta: number) => void;
  stepWalkZoom: (delta: number) => void;
  recenterArchitect: () => void;
  triggerCoreUpgradeBurst: () => void;
  triggerEvolutionRitual: (col: number, row: number, colorHex?: string) => void;
  triggerRankUpCelebration: (isRankS?: boolean) => void;
  spawnTileBurst: (col: number, row: number, isViolet: boolean) => void;
  getMonsterWorldPositions: () => Map<string, { x: number; z: number; yaw: number }>;
  castDmSpell: (spellId: DmSpellId) => void;
  recallMonster: (monsterId: string) => void;
  targetAdventurer: (adventurerId: string) => void;
  clearRaidVisuals: () => void;
}

interface DungeonArena3DProps {
  cameraMode: DungeonCameraMode;
  visualQuality: VisualQuality;
  walkZoom: number;
  paused: boolean;
  raidMode: boolean;
  raidSpeed: 1 | 2;
  activeRaidRef: MutableRefObject<RaidSessionState | null>;
  dungeonRank: DungeonRank;
  selectedTile: GridCoord | null;
  inspectedMonsterId: string | null;
  structures: PlacedStructure[];
  monsters: PlacedMonster[];
  prisoners: CapturedPrisoner[];
  routePath: GridCoord[] | null;
  coreLevel: number;
  themeId: DungeonThemeId;
  activePlacement: ActivePlacementItem | null;
  demolishMode: boolean;
  joystickInputRef: MutableRefObject<{ x: number; y: number }>;
  arenaApiRef: MutableRefObject<DungeonArenaApi | null>;
  onSelectTile: (tile: GridCoord | null) => void;
  onTilePlacementClick: (col: number, row: number) => void;
  onSelectMonster: (monsterId: string) => void;
  onSelectStructure: (structureId: string) => void;
  onSelectAdventurer: (snap: InspectedAdventurerSnapshot | null) => void;
  onRaidHudUpdate: (
    hud: RaidHudSnapshot,
    liveCoreHp: number,
    liveGoldEarned: number,
    inspectedAdv: InspectedAdventurerSnapshot | null,
  ) => void;
  onUltraRareArrival: (element: 'light' | 'darkness') => void;
  onAdventurerSlain?: (rank: DungeonRank) => void;
  onAdventurerCaptured: (profile: AdventurerProfile, goldDrop: number) => void;
  onSpellCast?: (spellId: string, spellName: string) => void;
  onLootDropped?: (item: LootItem) => void;
  onLootCollected?: (item: LootItem) => void;
  onCoreDamaged?: (remainingHp: number, maxHp: number) => void;
  onMonsterLowHp?: (monsterName: string) => void;
  onMonsterPermadeath?: (monsterName: string, level: number, lostGearName?: string) => void;
  onMonsterRecalled?: (monsterName: string) => void;
  onRaidFinished: (outcome: 'victory' | 'defeat') => void;
  onRaidToast: (text: string, tone: 'error' | 'gold' | 'violet') => void;
  onInspectCore: () => void;
  onInspectGate: () => void;
  onFootstep: () => void;
  onZoomChange: (zoom: number) => void;
  onWalkZoomChange: (zoom: number) => void;
  onTriggerPulseRequest: () => void;
}

// Pre-allocated scratch helpers (zero GC inside animation loop)
const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();
const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _walkCamPos = new THREE.Vector3();
const _walkLook = new THREE.Vector3();
const _archCamPos = new THREE.Vector3();
const _archLook = new THREE.Vector3();
const _finalCamPos = new THREE.Vector3();
const _finalLook = new THREE.Vector3();
const _colorDust = new THREE.Color('#64748B');
const _colorViolet = new THREE.Color('#E879F9');
const _colorAmethyst = new THREE.Color('#8B5CF6');
const _colorGold = new THREE.Color('#FBBF24');

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function DungeonArena3D({
  cameraMode,
  visualQuality,
  walkZoom,
  paused,
  raidMode,
  raidSpeed,
  activeRaidRef,
  dungeonRank,
  selectedTile,
  inspectedMonsterId,
  structures,
  monsters,
  prisoners,
  routePath,
  coreLevel,
  themeId,
  activePlacement,
  demolishMode,
  joystickInputRef,
  arenaApiRef,
  onSelectTile,
  onTilePlacementClick,
  onSelectMonster,
  onSelectStructure,
  onSelectAdventurer,
  onRaidHudUpdate,
  onUltraRareArrival,
  onAdventurerSlain,
  onAdventurerCaptured,
  onSpellCast,
  onLootDropped,
  onLootCollected,
  onCoreDamaged,
  onMonsterLowHp,
  onMonsterPermadeath,
  onMonsterRecalled,
  onRaidFinished,
  onRaidToast,
  onInspectCore,
  onInspectGate,
  onFootstep,
  onZoomChange,
  onWalkZoomChange,
  onTriggerPulseRequest,
}: DungeonArena3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);

  // Store reactive props in refs so WebGLRenderer mounts ONCE cleanly
  const modeRef = useRef<DungeonCameraMode>(cameraMode);
  const qualityRef = useRef<VisualQuality>(visualQuality);
  const walkZoomPropRef = useRef<number>(walkZoom);
  const pausedRef = useRef<boolean>(paused);
  const raidModeRef = useRef<boolean>(raidMode);
  const raidSpeedRef = useRef<1 | 2>(raidSpeed);
  const dungeonRankRef = useRef<DungeonRank>(dungeonRank);
  const selectedTileRef = useRef<GridCoord | null>(selectedTile);
  const inspectedMonsterIdRef = useRef<string | null>(inspectedMonsterId);
  const structuresRef = useRef<PlacedStructure[]>(structures);
  const monstersRef = useRef<PlacedMonster[]>(monsters);
  const prisonersRef = useRef<CapturedPrisoner[]>(prisoners);
  const routePathRef = useRef<GridCoord[] | null>(routePath);
  const coreLevelRef = useRef<number>(coreLevel);
  const themeIdRef = useRef<DungeonThemeId>(themeId);
  const activePlacementRef = useRef<ActivePlacementItem | null>(activePlacement);
  const demolishModeRef = useRef<boolean>(demolishMode);
  const solidObstacleTilesRef = useRef<GridCoord[]>([]);
  const blockedKeysRef = useRef<Set<string>>(new Set());

  const callbacksRef = useRef({
    onSelectTile,
    onTilePlacementClick,
    onSelectMonster,
    onSelectStructure,
    onSelectAdventurer,
    onRaidHudUpdate,
    onUltraRareArrival,
    onAdventurerSlain,
    onAdventurerCaptured,
    onSpellCast,
    onLootDropped,
    onLootCollected,
    onCoreDamaged,
    onMonsterLowHp,
    onMonsterPermadeath,
    onMonsterRecalled,
    onRaidFinished,
    onRaidToast,
    onInspectCore,
    onInspectGate,
    onFootstep,
    onZoomChange,
    onWalkZoomChange,
    onTriggerPulseRequest,
  });

  const sceneSyncRef = useRef<{
    syncEntities: () => void;
    syncPath: () => void;
    syncCoreLevel: () => void;
    syncTheme: () => void;
    syncRankVisuals: () => void;
    setWalkZoomTarget: (z: number) => void;
    clearWalkKeys: () => void;
  } | null>(null);

  useEffect(() => {
    modeRef.current = cameraMode;
    sceneSyncRef.current?.clearWalkKeys();
  }, [cameraMode]);
  useEffect(() => {
    qualityRef.current = visualQuality;
  }, [visualQuality]);
  useEffect(() => {
    walkZoomPropRef.current = walkZoom;
    sceneSyncRef.current?.setWalkZoomTarget(walkZoom);
  }, [walkZoom]);
  useEffect(() => {
    pausedRef.current = paused;
    if (paused) {
      sceneSyncRef.current?.clearWalkKeys();
    }
  }, [paused]);
  useEffect(() => {
    raidModeRef.current = raidMode;
  }, [raidMode]);
  useEffect(() => {
    raidSpeedRef.current = raidSpeed;
  }, [raidSpeed]);
  useEffect(() => {
    dungeonRankRef.current = dungeonRank;
    sceneSyncRef.current?.syncRankVisuals();
  }, [dungeonRank]);
  useEffect(() => {
    selectedTileRef.current = selectedTile;
  }, [selectedTile]);
  useEffect(() => {
    inspectedMonsterIdRef.current = inspectedMonsterId;
  }, [inspectedMonsterId]);
  useEffect(() => {
    activePlacementRef.current = activePlacement;
  }, [activePlacement]);
  useEffect(() => {
    demolishModeRef.current = demolishMode;
  }, [demolishMode]);

  useEffect(() => {
    structuresRef.current = structures;
    solidObstacleTilesRef.current = structures
      .filter((s) => s.solid)
      .map((s) => ({ col: s.col, row: s.row }));
    blockedKeysRef.current = buildSolidBlockedSet(structures);
    sceneSyncRef.current?.syncEntities();
  }, [structures, themeId]);

  useEffect(() => {
    prisonersRef.current = prisoners;
    sceneSyncRef.current?.syncEntities();
  }, [prisoners]);

  useEffect(() => {
    monstersRef.current = monsters;
    sceneSyncRef.current?.syncEntities();
  }, [monsters]);

  useEffect(() => {
    routePathRef.current = routePath;
    sceneSyncRef.current?.syncPath();
  }, [routePath]);

  useEffect(() => {
    coreLevelRef.current = coreLevel;
    sceneSyncRef.current?.syncCoreLevel();
  }, [coreLevel]);

  useEffect(() => {
    themeIdRef.current = themeId;
    sceneSyncRef.current?.syncTheme();
  }, [themeId]);

  useEffect(() => {
    callbacksRef.current = {
      onSelectTile,
      onTilePlacementClick,
      onSelectMonster,
      onSelectStructure,
      onSelectAdventurer,
      onRaidHudUpdate,
      onUltraRareArrival,
      onAdventurerSlain,
      onAdventurerCaptured,
      onSpellCast,
      onLootDropped,
      onLootCollected,
      onCoreDamaged,
      onMonsterLowHp,
      onMonsterPermadeath,
      onMonsterRecalled,
      onRaidFinished,
      onRaidToast,
      onInspectCore,
      onInspectGate,
      onFootstep,
      onZoomChange,
      onWalkZoomChange,
      onTriggerPulseRequest,
    };
  }, [
    onSelectTile,
    onTilePlacementClick,
    onSelectMonster,
    onSelectStructure,
    onSelectAdventurer,
    onRaidHudUpdate,
    onUltraRareArrival,
    onAdventurerSlain,
    onAdventurerCaptured,
    onSpellCast,
    onLootDropped,
    onLootCollected,
    onCoreDamaged,
    onMonsterLowHp,
    onMonsterPermadeath,
    onMonsterRecalled,
    onRaidFinished,
    onRaidToast,
    onInspectCore,
    onInspectGate,
    onFootstep,
    onZoomChange,
    onWalkZoomChange,
    onTriggerPulseRequest,
  ]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0B0C12');
    scene.fog = new THREE.FogExp2(0x0b0c12, 0.022);

    const camera = new THREE.PerspectiveCamera(42, width / Math.max(1, height), 0.1, 120);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.16;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.dataset.testid = 'dungeon-arena-canvas';
    container.appendChild(canvas);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const enableShadows = !isSoftwareGl;
    const crypt = buildPlayableCrypt(scene, maxAniso, enableShadows);

    const dynamicEntitiesGroup = new THREE.Group();
    crypt.root.add(dynamicEntitiesGroup);

    const adventurersGroup = new THREE.Group();
    crypt.root.add(adventurersGroup);

    const lootDropsGroup = new THREE.Group();
    crypt.root.add(lootDropsGroup);

    const structureHandles = new Map<string, AnimatedStructureHandle>();
    const monsterHandles = new Map<string, AnimatedMonsterHandle>();
    const monsterCombatOverlays = new Map<string, CombatOverlayHandle>();
    const monsterAgents = new Map<string, MonsterAmbientAgent>();
    const monsterBuildBuffCache = new Map<string, { auraHex: string | null; icons: string[] }>();
    const adventurerHandles = new Map<string, AnimatedAdventurerHandle>();
    const lootDropHandles = new Map<string, AnimatedLootDropHandle>();
    const structureKeyMap = new Map<string, string>();
    const monsterMeshSigMap = new Map<string, string>();

    const combatVfx: CombatVfxManager = createCombatVfxManager();
    crypt.root.add(combatVfx.group);

    const elementalVfx: ElementalSpectacleManager = createElementalSpectacleManager();
    crypt.root.add(elementalVfx.group);

    const routePreview: RoutePathHandle = createRoutePathPreview();
    crypt.root.add(routePreview.group);

    const placementGhost = createPlacementGhost();
    crypt.root.add(placementGhost.group);

    const coreEvolution: CoreEvolutionHandle = createCoreEvolutionAttachments(
      crypt.coreGroup,
      crypt.coreOuterMesh,
      crypt.coreInnerMesh,
    );

    // Step 8: Core Low-HP (<50%) 3D Distress Arcs crackling around the Dungeon Core
    const coreDistressGroup = new THREE.Group();
    coreDistressGroup.visible = false;
    const coreDistressArcGeo = new THREE.BoxGeometry(0.06, 0.72, 0.06);
    const coreDistressArcMat = new THREE.MeshBasicMaterial({
      color: 0xff2e63,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const coreDistressArcs: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const arc = new THREE.Mesh(coreDistressArcGeo, coreDistressArcMat);
      const a = (i / 4) * Math.PI * 2;
      arc.position.set(Math.cos(a) * 0.56, (i % 2 === 0 ? 0.14 : -0.12), Math.sin(a) * 0.56);
      arc.rotation.z = (i % 2 === 0 ? 0.42 : -0.42);
      coreDistressGroup.add(arc);
      coreDistressArcs.push(arc);
    }
    crypt.coreGroup.add(coreDistressGroup);

    // 3D Evolution & Rank-Up Celebration Lightning Pillar (zero-GC reusable)
    const ritualGroup = new THREE.Group();
    ritualGroup.visible = false;
    const ritualOuterGeo = new THREE.CylinderGeometry(0.68, 0.92, 6.2, 12, 1, true);
    const ritualOuterMat = new THREE.MeshBasicMaterial({
      color: 0xe879f9,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const ritualOuterMesh = new THREE.Mesh(ritualOuterGeo, ritualOuterMat);
    ritualOuterMesh.position.y = 3.1;
    ritualGroup.add(ritualOuterMesh);

    const ritualInnerGeo = new THREE.CylinderGeometry(0.24, 0.36, 6.2, 8, 1, true);
    const ritualInnerMat = new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const ritualInnerMesh = new THREE.Mesh(ritualInnerGeo, ritualInnerMat);
    ritualInnerMesh.position.y = 3.1;
    ritualGroup.add(ritualInnerMesh);

    const ritualRingGeo = new THREE.RingGeometry(0.75, 1.35, 24);
    ritualRingGeo.rotateX(-Math.PI / 2);
    const ritualRingMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const ritualRingMesh = new THREE.Mesh(ritualRingGeo, ritualRingMat);
    ritualRingMesh.position.y = 0.08;
    ritualGroup.add(ritualRingMesh);
    crypt.root.add(ritualGroup);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // -----------------------------------------------------------------------
    // Simulation State (all zero-GC mutable scalars)
    // -----------------------------------------------------------------------
    const spawn = gridToWorld(DM_SPAWN_COL, DM_SPAWN_ROW);
    let dmX = spawn.x;
    let dmZ = spawn.z - 0.45;
    let dmFacingYaw = Math.PI;
    let walkPhase = 0;
    let stepDistanceAccum = 0;
    let currentSpeedRatio = 0;

    let pulseTimer = -1;
    let pulseOriginX = dmX;
    let pulseOriginZ = dmZ;
    let ritualTimer = -1;
    let cameraTrauma = 0;

    // Walk View 3rd-person orbit camera state (Step 5: +35% wider default & smooth zoom 0.75x - 2.20x!)
    let walkCamYaw = 0.44;
    let walkCamPitch = (38 * Math.PI) / 180;
    let walkCamYawTarget = 0.44;
    let walkCamPitchTarget = (38 * Math.PI) / 180;
    let walkZoomTarget = clampWalkZoom(walkZoomPropRef.current);
    let walkZoomCurrent = walkZoomTarget;

    // Architect View isometric camera state framed cleanly for the 11x13 winding cavern!
    let archYaw = 0.42;
    let archYawTarget = 0.42;
    let archZoom = 1.0;
    let archZoomTarget = 1.0;
    let archPanX = 0;
    let archPanZ = 0.2;
    let archPanTargetX = 0;
    let archPanTargetZ = 0.2;

    let morphLinear = modeRef.current === 'architect' ? 1 : 0;
    let gridFade = morphLinear;
    let elapsedTime = 0;
    let lastPropSfxTime = -10;
    let lastHitSfxTime = -10;
    let lastTrapSfxTime = -10;
    let lastRaidHudPushTime = -10;
    let lastCoreHeartbeatTime = -10;
    let lastAmbientMoteTime = 0;
    let notifiedOutcomeForSession: RaidSessionState | null = null;
    let wasInRaidMode = false;

    let hoveredTile: GridCoord | null = null;
    const keysPressed = new Set<string>();

    // Particle burst spawner (zero-GC ring allocation)
    let burstCursor = 0;
    const spawnBurstParticle = (
      x: number,
      y: number,
      z: number,
      vx: number,
      vy: number,
      vz: number,
      maxLife: number,
      scale: number,
      colorMode: 'dust' | 'violet' | 'gold',
    ) => {
      const idx = burstCursor;
      const p = crypt.burstParticles[idx];
      burstCursor = (burstCursor + 1) % crypt.burstParticles.length;
      p.active = true;
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = vx;
      p.vy = vy;
      p.vz = vz;
      p.life = 0;
      p.maxLife = maxLife;
      p.scale = scale;
      p.isViolet = colorMode !== 'dust';

      const col =
        colorMode === 'gold'
          ? _colorGold
          : colorMode === 'violet'
            ? idx % 2 === 0
              ? _colorViolet
              : _colorAmethyst
            : _colorDust;
      crypt.burstMesh.setColorAt(idx, col);
      if (crypt.burstMesh.instanceColor) {
        crypt.burstMesh.instanceColor.needsUpdate = true;
      }
    };

    const spawnFootstepDust = () => {
      for (let i = 0; i < 3; i++) {
        const a = Math.random() * Math.PI * 2;
        spawnBurstParticle(
          dmX + Math.cos(a) * 0.14,
          0.08,
          dmZ + Math.sin(a) * 0.14,
          Math.cos(a) * 0.35,
          0.35 + Math.random() * 0.25,
          Math.sin(a) * 0.35,
          0.38,
          0.75 + Math.random() * 0.35,
          'dust',
        );
      }
    };

    const spawnTileBurstLocal = (col: number, row: number, isViolet: boolean) => {
      const w = gridToWorld(col, row);
      const count = isViolet ? 14 : 10;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + Math.random() * 0.3;
        const spd = 0.7 + Math.random() * 1.1;
        spawnBurstParticle(
          w.x + Math.cos(a) * 0.25,
          0.16,
          w.z + Math.sin(a) * 0.25,
          Math.cos(a) * spd,
          0.95 + Math.random() * 0.9,
          Math.sin(a) * spd,
          0.45 + Math.random() * 0.2,
          0.85 + Math.random() * 0.4,
          isViolet ? 'violet' : 'dust',
        );
      }
    };

    const spawnPropReactionPuff = (
      col: number,
      row: number,
      colorMode: 'dust' | 'violet' | 'gold',
    ) => {
      const w = gridToWorld(col, row);
      for (let i = 0; i < 5; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 0.45 + Math.random() * 0.65;
        spawnBurstParticle(
          w.x + Math.cos(a) * 0.18,
          0.45,
          w.z + Math.sin(a) * 0.18,
          Math.cos(a) * spd,
          0.8 + Math.random() * 0.7,
          Math.sin(a) * spd,
          0.42,
          0.72,
          colorMode,
        );
      }
    };

    const triggerCoreUpgradeBurstLocal = () => {
      const coreW = gridToWorld(CORE_COL, CORE_ROW);
      cameraTrauma = 0.42;
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2 + Math.random() * 0.2;
        const spd = 1.0 + Math.random() * 1.6;
        spawnBurstParticle(
          coreW.x + Math.cos(a) * 0.35,
          1.35,
          coreW.z + Math.sin(a) * 0.35,
          Math.cos(a) * spd,
          1.8 + Math.random() * 1.6,
          Math.sin(a) * spd,
          0.65 + Math.random() * 0.3,
          1.05 + Math.random() * 0.5,
          i % 2 === 0 ? 'gold' : 'violet',
        );
      }
    };

    const triggerPulseLocal = () => {
      pulseTimer = 0;
      pulseOriginX = dmX;
      pulseOriginZ = dmZ;
      cameraTrauma = 0.45;
      crypt.pulseRingMesh.position.set(pulseOriginX, 0.075, pulseOriginZ);
      crypt.pulseRingMesh.visible = true;

      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2 + Math.random() * 0.2;
        const spd = 1.4 + Math.random() * 1.4;
        spawnBurstParticle(
          pulseOriginX + Math.cos(a) * 0.28,
          0.16,
          pulseOriginZ + Math.sin(a) * 0.28,
          Math.cos(a) * spd,
          1.1 + Math.random() * 1.2,
          Math.sin(a) * spd,
          0.55 + Math.random() * 0.25,
          0.95 + Math.random() * 0.45,
          'violet',
        );
      }
    };

    const triggerRitualAtWorld = (x: number, z: number, colorHex: string) => {
      ritualTimer = 0;
      ritualGroup.visible = true;
      ritualGroup.position.set(x, 0.04, z);
      ritualOuterMat.color.set(colorHex);
      cameraTrauma = 0.48;
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2 + Math.random() * 0.2;
        const spd = 1.1 + Math.random() * 1.7;
        spawnBurstParticle(
          x + Math.cos(a) * 0.4,
          0.65 + Math.random() * 0.9,
          z + Math.sin(a) * 0.4,
          Math.cos(a) * spd,
          1.9 + Math.random() * 1.6,
          Math.sin(a) * spd,
          0.65 + Math.random() * 0.3,
          1.05 + Math.random() * 0.5,
          i % 2 === 0 ? 'gold' : 'violet',
        );
      }
    };

    const triggerEvolutionRitualLocal = (col: number, row: number, colorHex = '#E879F9') => {
      const w = gridToWorld(col, row);
      triggerRitualAtWorld(w.x, w.z, colorHex);
    };

    const triggerRankUpCelebrationLocal = (isRankS = false) => {
      const coreW = gridToWorld(CORE_COL, CORE_ROW);
      triggerRitualAtWorld(coreW.x, coreW.z, isRankS ? '#FACC15' : '#FBBF24');
      if (isRankS) {
        crypt.dmRig.overlordCrownGroup.visible = true;
        cameraTrauma = 0.62;
        elementalVfx.spawn(
          {
            kind: 'light_pillar',
            x: coreW.x,
            z: coreW.z,
            radius: 2.8,
            tier: 5,
          },
          qualityRef.current,
        );
        // Swirling golden & amethyst coronation sparks around the Dungeon Master!
        const sparkCount = scaleParticleCount(32, qualityRef.current, 14);
        for (let i = 0; i < sparkCount; i++) {
          const a = (i / sparkCount) * Math.PI * 2;
          const spd = 1.0 + Math.random() * 1.8;
          spawnBurstParticle(
            dmX + Math.cos(a) * 0.48,
            0.75 + Math.random() * 1.15,
            dmZ + Math.sin(a) * 0.48,
            Math.cos(a) * spd,
            2.1 + Math.random() * 1.7,
            Math.sin(a) * spd,
            0.75 + Math.random() * 0.35,
            1.35 + Math.random() * 0.45,
            i % 3 === 0 ? 'violet' : 'gold',
          );
        }
      }
    };

    // -----------------------------------------------------------------------
    // Sync Placed Structures, Living Monster Agents, Route Path & Theme
    // -----------------------------------------------------------------------
    const syncEntities = () => {
      const nextStructs = structuresRef.current;
      const activeStructIds = new Set<string>();
      const curTheme = themeIdRef.current;
      const curPrisoners = prisonersRef.current;

      for (const s of nextStructs) {
        activeStructIds.add(s.id);
        const occupant =
          s.itemId === 'dungeon_prison_cell'
            ? (curPrisoners.find((p) => p.cellStructureId === s.id) ?? null)
            : null;
        const sig = `${s.itemId}:${s.col}:${s.row}:${s.rotation}:${curTheme}:${occupant ? `${occupant.id}:${occupant.job}` : 'empty'}`;
        if (structureKeyMap.get(s.id) !== sig) {
          const existing = structureHandles.get(s.id);
          if (existing) {
            dynamicEntitiesGroup.remove(existing.root);
            for (const d of existing.disposables) d.dispose();
            structureHandles.delete(s.id);
          }
          const built = buildStructureMesh3D(s, curTheme, enableShadows, occupant);
          dynamicEntitiesGroup.add(built.root);
          structureHandles.set(s.id, built);
          structureKeyMap.set(s.id, sig);
        }
      }
      for (const [id, handle] of structureHandles.entries()) {
        if (!activeStructIds.has(id)) {
          dynamicEntitiesGroup.remove(handle.root);
          for (const d of handle.disposables) d.dispose();
          structureHandles.delete(id);
          structureKeyMap.delete(id);
        }
      }

      // Gently nudge any roaming monster if a newly built wall landed on its current strolling tile!
      monsterAgents.forEach((agent) => {
        ensureAgentNotInsideWall(agent, blockedKeysRef.current);
      });

      const nextMonsters = monstersRef.current;
      const activeMonsterIds = new Set<string>();
      monsterBuildBuffCache.clear();
      for (const m of nextMonsters) {
        activeMonsterIds.add(m.id);
        const eqSig = m.equippedItem
          ? `${m.equippedItem.id}:${m.equippedItem.rank}:${m.equippedItem.templateId}`
          : 'none';
        const meshSig = `${m.monsterId}:${m.personalityId}:${m.elementId ?? ''}:${m.stage}:${m.evolutionBranch ?? ''}:${m.isThrall ? 'T' : 'M'}:${eqSig}`;
        let handle = monsterHandles.get(m.id);
        if (!handle || monsterMeshSigMap.get(m.id) !== meshSig) {
          if (handle) {
            const oldOverlay = monsterCombatOverlays.get(m.id);
            if (oldOverlay) {
              oldOverlay.dispose();
              monsterCombatOverlays.delete(m.id);
            }
            dynamicEntitiesGroup.remove(handle.root);
            for (const d of handle.disposables) d.dispose();
            monsterHandles.delete(m.id);
          }
          handle = buildMonsterMesh3D(m, enableShadows);
          dynamicEntitiesGroup.add(handle.root);
          monsterHandles.set(m.id, handle);
          monsterMeshSigMap.set(m.id, meshSig);
          monsterCombatOverlays.set(
            m.id,
            createMonsterCombatOverlay(handle.root, handle.emoteHeightY),
          );
        }

        // Precompute visible 3D Build-Phase buff aura & overhead icons (zero per-frame GC!)
        const eff = computeMonsterEffectiveStats(m, nextStructs, { allMonsters: nextMonsters });
        const icons: string[] = [];
        if (eff.hasTorchBuff) icons.push('🔥');
        if (eff.hasBannerBuff) icons.push('🏴');
        if (eff.hasWarlordBuff || Boolean(m.equippedItem)) icons.push('⚔️');
        monsterBuildBuffCache.set(m.id, {
          auraHex: eff.primaryAuraHex,
          icons,
        });

        // Sync Living Ambient AI Agent (briskly trots to new Guard Post on Relocate!)
        const existingAgent = monsterAgents.get(m.id);
        if (!existingAgent) {
          const createdAgent = createMonsterAmbientAgent({
            id: m.id,
            monsterId: m.monsterId,
            personalityId: m.personalityId,
            homeCol: m.col,
            homeRow: m.row,
          });
          monsterAgents.set(m.id, createdAgent);
        } else if (existingAgent.homeCol !== m.col || existingAgent.homeRow !== m.row) {
          notifyAgentHomeChanged(existingAgent, m.col, m.row, blockedKeysRef.current);
          handle.col = m.col;
          handle.row = m.row;
          handle.raycastTarget.userData.col = m.col;
          handle.raycastTarget.userData.row = m.row;
        }
      }

      for (const [id, handle] of monsterHandles.entries()) {
        if (!activeMonsterIds.has(id)) {
          const oldOverlay = monsterCombatOverlays.get(id);
          if (oldOverlay) {
            oldOverlay.dispose();
            monsterCombatOverlays.delete(id);
          }
          dynamicEntitiesGroup.remove(handle.root);
          for (const d of handle.disposables) d.dispose();
          monsterHandles.delete(id);
          monsterMeshSigMap.delete(id);
          monsterAgents.delete(id);
        }
      }
    };

    const disposeAllAdventurers = () => {
      adventurerHandles.forEach((ah) => {
        adventurersGroup.remove(ah.root);
        for (const d of ah.disposables) d.dispose();
      });
      adventurerHandles.clear();
    };

    const disposeAllLootDrops = () => {
      lootDropHandles.forEach((lh) => {
        lootDropsGroup.remove(lh.root);
        for (const d of lh.disposables) d.dispose();
      });
      lootDropHandles.clear();
    };

    const clearRaidVisualsLocal = () => {
      disposeAllAdventurers();
      disposeAllLootDrops();
      combatVfx.clearAll();
      elementalVfx.clearAll();
      coreDistressGroup.visible = false;
      monsterCombatOverlays.forEach((ov) => {
        ov.hpSprite.visible = false;
        ov.alertSprite.visible = false;
        ov.rallyRing.visible = false;
        ov.burnGroup.visible = false;
        ov.slowRing.visible = false;
        ov.curseHalo.visible = false;
      });
      monsterHandles.forEach((h) => {
        h.root.visible = true;
      });
    };

    const processRaidEvents = (events: RaidEvent[], raid: RaidSessionState) => {
      const quality = qualityRef.current;
      for (const ev of events) {
        switch (ev.type) {
          case 'floating_text':
            combatVfx.spawnFloatingText({
              x: ev.x,
              y: ev.y,
              z: ev.z,
              text: ev.text,
              colorHex: ev.colorHex,
              scale: ev.scale,
              isCrit: ev.isCrit,
            });
            if (ev.isCrit) {
              elementalVfx.spawn(
                { kind: 'crit_burst', x: ev.x, y: Math.max(0.5, ev.y - 0.55), z: ev.z },
                quality,
              );
            }
            break;
          case 'melee_slash':
            elementalVfx.spawn(
              {
                kind: 'slash_arc',
                x: ev.x,
                y: ev.y,
                z: ev.z,
                yaw: ev.yaw,
                colorHex: ev.colorHex,
                radius: ev.radius,
                tier: ev.heavy ? 4 : 1,
              },
              quality,
            );
            break;
          case 'shield_block':
            elementalVfx.spawn(
              { kind: 'shield_block', x: ev.x, y: ev.y, z: ev.z, yaw: ev.yaw },
              quality,
            );
            break;
          case 'frost_shatter':
            elementalVfx.spawn({ kind: 'frost_shatter', x: ev.x, z: ev.z }, quality);
            break;
          case 'trap_overcharge_bolt':
            elementalVfx.spawn({ kind: 'trap_overcharge_bolt', x: ev.x, z: ev.z }, quality);
            break;
          case 'monster_low_hp':
            callbacksRef.current.onMonsterLowHp?.(ev.monsterName);
            break;
          case 'adventurer_spawned':
            if (ev.ultraRareElement) {
              dungeonAudio.playCoreUpgrade();
              callbacksRef.current.onUltraRareArrival(ev.ultraRareElement);
            }
            break;
          case 'adventurer_slain': {
            dungeonAudio.playGoldCascade(ev.goldDrop);
            callbacksRef.current.onAdventurerSlain?.(ev.rank);
            const goldCount = scaleParticleCount(6, quality, 3);
            for (let i = 0; i < goldCount; i++) {
              const a = (i / goldCount) * Math.PI * 2;
              spawnBurstParticle(
                ev.x,
                0.55,
                ev.z,
                Math.cos(a) * 1.1,
                1.3 + Math.random() * 0.7,
                Math.sin(a) * 1.1,
                0.45,
                0.75,
                'gold',
              );
            }
            break;
          }
          case 'adventurer_captured': {
            dungeonAudio.playCaptureChains();
            const capCount = scaleParticleCount(14, quality, 6);
            for (let i = 0; i < capCount; i++) {
              const a = (i / capCount) * Math.PI * 2;
              spawnBurstParticle(
                ev.x,
                0.65,
                ev.z,
                Math.cos(a) * 1.25,
                1.6 + Math.random() * 0.9,
                Math.sin(a) * 1.25,
                0.55,
                0.9,
                i % 2 === 0 ? 'violet' : 'gold',
              );
            }
            callbacksRef.current.onAdventurerCaptured(ev.profile, ev.goldDrop);
            break;
          }
          case 'monster_level_up': {
            dungeonAudio.playLevelUp();
            const lvlCount = scaleParticleCount(10, quality, 5);
            for (let i = 0; i < lvlCount; i++) {
              const a = (i / lvlCount) * Math.PI * 2;
              spawnBurstParticle(
                ev.x,
                0.7,
                ev.z,
                Math.cos(a) * 1.2,
                1.8 + Math.random() * 0.8,
                Math.sin(a) * 1.2,
                0.55,
                0.9,
                'gold',
              );
            }
            break;
          }
          case 'monster_permadeath': {
            dungeonAudio.playMonsterDeath();
            const deathCount = scaleParticleCount(10, quality, 5);
            for (let i = 0; i < deathCount; i++) {
              const a = (i / deathCount) * Math.PI * 2;
              spawnBurstParticle(
                ev.x,
                0.45,
                ev.z,
                Math.cos(a) * 1.0,
                1.1 + Math.random() * 0.8,
                Math.sin(a) * 1.0,
                0.55,
                0.95,
                'violet',
              );
            }
            if (callbacksRef.current.onMonsterPermadeath) {
              callbacksRef.current.onMonsterPermadeath(
                ev.monsterName,
                ev.level,
                ev.lostGearName,
              );
            } else if (ev.lostGearName) {
              callbacksRef.current.onRaidToast(
                `${ev.monsterName} (Lv ${ev.level}) perished—${ev.lostGearName} was lost forever!`,
                'error',
              );
            }
            break;
          }
          case 'loot_dropped': {
            dungeonAudio.playLootDrop(ev.drop.item.rank);
            if (ev.drop.item.rank === 'S') {
              cameraTrauma = Math.max(cameraTrauma, 0.38);
            }
            const rawBurst =
              ev.drop.item.rank === 'S' ? 16 : ev.drop.item.rank === 'A' ? 10 : 6;
            const burstCount = scaleParticleCount(rawBurst, quality, 4);
            for (let i = 0; i < burstCount; i++) {
              const a = (i / burstCount) * Math.PI * 2;
              spawnBurstParticle(
                ev.drop.worldX,
                0.55,
                ev.drop.worldZ,
                Math.cos(a) * 1.25,
                1.5 + Math.random() * 1.0,
                Math.sin(a) * 1.25,
                0.55,
                0.85,
                ev.drop.item.rank === 'B' ? 'violet' : 'gold',
              );
            }
            if (!lootDropHandles.has(ev.drop.id)) {
              const lh = buildLootDropMesh3D(ev.drop, enableShadows);
              lootDropsGroup.add(lh.root);
              lootDropHandles.set(ev.drop.id, lh);
            }
            callbacksRef.current.onLootDropped?.(ev.drop.item);
            break;
          }
          case 'loot_collected': {
            dungeonAudio.playLootPickup(ev.drop.item.rank);
            const lh = lootDropHandles.get(ev.drop.id);
            if (lh && !lh.collecting) {
              lh.collecting = true;
              lh.collectProgress = 0;
              lh.collectStartX = lh.root.position.x;
              lh.collectStartY = lh.root.position.y;
              lh.collectStartZ = lh.root.position.z;
            }
            callbacksRef.current.onLootCollected?.(ev.drop.item);
            break;
          }
          case 'monster_recalled':
            dungeonAudio.playMonsterRecall();
            callbacksRef.current.onMonsterRecalled?.(ev.monsterName);
            break;
          case 'trap_triggered':
            if (elapsedTime - lastTrapSfxTime > 0.14) {
              lastTrapSfxTime = elapsedTime;
              dungeonAudio.playTrapEffect(ev.itemId);
            }
            break;
          case 'core_damaged':
            dungeonAudio.playCoreHit();
            cameraTrauma = Math.max(cameraTrauma, 0.42);
            callbacksRef.current.onCoreDamaged?.(ev.remainingHp, raid.coreMaxHp);
            break;
          case 'spell_cast': {
            if (ev.spellId) {
              callbacksRef.current.onSpellCast?.(ev.spellId, ev.spellName);
            }
            const tier = ev.tier ?? 1;
            dungeonAudio.playElementalSpell(ev.elementId, tier);
            let shake = 0;
            if (ev.elementId === 'shadow') {
              const low = ev.spellName.toLowerCase();
              if (ev.spellId === 'dm:dark_rally' || low.includes('rally')) {
                shake = elementalVfx.spawn(
                  {
                    kind: 'dark_rally_wave',
                    x: ev.x,
                    z: ev.z,
                    radius: ev.radius ?? 6.5,
                  },
                  quality,
                );
              } else if (ev.spellId === 'dm:shadow_bolt' || low.includes('bolt')) {
                shake = elementalVfx.spawn(
                  {
                    kind: 'shadow_bolt_impact',
                    x: ev.targetX ?? ev.x,
                    y: 1.0,
                    z: ev.targetZ ?? ev.z,
                  },
                  quality,
                );
              }
            } else {
              const kind = pickElementSpectacleKind(ev.elementId, tier, ev.spellName);
              shake = elementalVfx.spawn(
                {
                  kind,
                  x: ev.x,
                  z: ev.z,
                  targetX: ev.targetX,
                  targetZ: ev.targetZ,
                  radius: ev.radius,
                  tier,
                },
                quality,
              );
            }
            if (shake > 0) {
              cameraTrauma = Math.max(cameraTrauma, shake);
            }
            break;
          }
          case 'hit_sfx':
            if (elapsedTime - lastHitSfxTime > 0.1) {
              lastHitSfxTime = elapsedTime;
              dungeonAudio.playCombatHit(ev.kind);
            }
            break;
          case 'raid_victory':
            if (notifiedOutcomeForSession !== raid) {
              notifiedOutcomeForSession = raid;
              callbacksRef.current.onRaidFinished('victory');
            }
            break;
          case 'raid_defeat':
            if (notifiedOutcomeForSession !== raid) {
              notifiedOutcomeForSession = raid;
              cameraTrauma = 0.72;
              callbacksRef.current.onRaidFinished('defeat');
            }
            break;
          default:
            break;
        }
      }
    };

    const pushRaidHudSnapshot = (raid: RaidSessionState) => {
      const endangered = raid.monsters
        .filter((m) => m.alive && !m.recalled && m.lowHpAlert)
        .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];

      const targetedAdv = raid.targetedAdventurerId
        ? raid.adventurers.find((a) => a.profile.id === raid.targetedAdventurerId && a.alive) ??
          null
        : null;

      const activeThreat = getActiveRaidThreat(raid);
      if (raid.phase === 'active') {
        dungeonAudio.setMusicState('raid', Boolean(activeThreat));
      }

      callbacksRef.current.onRaidHudUpdate(
        {
          defeatedFoes: raid.defeatedFoes,
          totalFoes: raid.totalFoes,
          dmCooldowns: { ...raid.dmCooldowns },
          recallCooldown: raid.recallCooldown,
          endangeredMonsterId: endangered ? endangered.id : null,
          endangeredMonsterName: endangered ? endangered.data.name : null,
          activeThreat,
        },
        raid.coreHp,
        raid.goldEarned,
        targetedAdv
          ? {
              profile: targetedAdv.profile,
              hp: targetedAdv.hp,
              maxHp: targetedAdv.maxHp,
              alive: targetedAdv.alive,
            }
          : null,
      );
    };

    const syncPath = () => {
      routePreview.updatePath(routePathRef.current);
    };

    const syncCoreLevel = () => {
      coreEvolution.syncLevel(coreLevelRef.current);
    };

    const syncTheme = () => {
      crypt.applyTheme(themeIdRef.current);
    };

    const syncRankVisuals = () => {
      crypt.dmRig.overlordCrownGroup.visible = dungeonRankRef.current === 'S';
    };

    const setWalkZoomTarget = (z: number) => {
      walkZoomTarget = clampWalkZoom(z);
    };

    const clearWalkKeys = () => {
      keysPressed.clear();
      joystickInputRef.current.x = 0;
      joystickInputRef.current.y = 0;
    };

    sceneSyncRef.current = {
      syncEntities,
      syncPath,
      syncCoreLevel,
      syncTheme,
      syncRankVisuals,
      setWalkZoomTarget,
      clearWalkKeys,
    };
    syncTheme();
    syncEntities();
    syncPath();
    syncCoreLevel();
    syncRankVisuals();

    arenaApiRef.current = {
      triggerStaffPulse: triggerPulseLocal,
      rotateArchitect: (deltaDeg: number) => {
        archYawTarget += (deltaDeg * Math.PI) / 180;
      },
      stepArchitectZoom: (delta: number) => {
        archZoomTarget = clampArchitectZoom(archZoomTarget + delta);
        callbacksRef.current.onZoomChange(archZoomTarget);
      },
      stepWalkZoom: (delta: number) => {
        walkZoomTarget = clampWalkZoom(walkZoomTarget + delta);
        callbacksRef.current.onWalkZoomChange(walkZoomTarget);
      },
      recenterArchitect: () => {
        archPanTargetX = 0;
        archPanTargetZ = 0.2;
        archZoomTarget = 1.0;
        callbacksRef.current.onZoomChange(1.0);
      },
      triggerCoreUpgradeBurst: triggerCoreUpgradeBurstLocal,
      triggerEvolutionRitual: triggerEvolutionRitualLocal,
      triggerRankUpCelebration: triggerRankUpCelebrationLocal,
      spawnTileBurst: spawnTileBurstLocal,
      getMonsterWorldPositions: () => {
        const map = new Map<string, { x: number; z: number; yaw: number }>();
        monsterAgents.forEach((ag, id) => {
          map.set(id, { x: ag.worldX, z: ag.worldZ, yaw: ag.facingYaw });
        });
        return map;
      },
      castDmSpell: (spellId: DmSpellId) => {
        const raid = activeRaidRef.current;
        if (!raid || raid.phase !== 'active') return;
        const corePos = gridToWorld(CORE_COL, CORE_ROW);
        const fromDm = modeRef.current === 'walk';
        const res = castDmSpell({
          state: raid,
          spellId,
          dungeonRank: dungeonRankRef.current,
          originX: fromDm ? dmX : corePos.x,
          originY: fromDm ? 1.45 : 2.05,
          originZ: fromDm ? dmZ : corePos.z,
        });
        if (!res.ok) {
          dungeonAudio.playLockReject();
          const meta = DM_SPELL_META[spellId];
          if (res.reason === 'locked') {
            callbacksRef.current.onRaidToast(
              `Unlock ${meta.name} at Dungeon Rank ${meta.unlockRank}!`,
              'gold',
            );
          } else if (res.reason === 'no_target') {
            callbacksRef.current.onRaidToast('Waiting for adventurers to enter!', 'violet');
          }
          return;
        }
        dungeonAudio.playShadowBolt();
        if (fromDm && spellId === 'shadow_bolt') {
          pulseTimer = 0.05;
        }
        processRaidEvents(res.events, raid);
        pushRaidHudSnapshot(raid);
      },
      recallMonster: (monsterId: string) => {
        const raid = activeRaidRef.current;
        if (!raid || raid.phase !== 'active') return;
        const res = recallMonsterToSafety(raid, monsterId);
        if (!res.ok) {
          dungeonAudio.playLockReject();
          if (res.reason === 'cooldown') {
            callbacksRef.current.onRaidToast(
              `Recall recharging (${Math.ceil(raid.recallCooldown)}s)!`,
              'gold',
            );
          }
          return;
        }
        processRaidEvents(res.events, raid);
        pushRaidHudSnapshot(raid);
      },
      targetAdventurer: (adventurerId: string) => {
        const raid = activeRaidRef.current;
        if (!raid || raid.phase !== 'active') return;
        const found = raid.adventurers.find(
          (a) => a.profile.id === adventurerId && a.alive,
        );
        if (!found) return;
        raid.targetedAdventurerId = found.profile.id;
        raid.selectedMonsterId = null;
        pushRaidHudSnapshot(raid);
      },
      clearRaidVisuals: clearRaidVisualsLocal,
    };

    // -----------------------------------------------------------------------
    // Multi-Touch & Pointer Handling
    // -----------------------------------------------------------------------
    const activePointers = new Map<
      number,
      { x: number; y: number; startX: number; startY: number; moved: number }
    >();
    let lastPinchDist = 0;

    const raycastFloorTile = (clientX: number, clientY: number): GridCoord | null => {
      const rect = canvas.getBoundingClientRect();
      _ndc.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      _ndc.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
      _raycaster.setFromCamera(_ndc, camera);
      const hits = _raycaster.intersectObjects(crypt.interactables, false);
      for (const hit of hits) {
        const d = hit.object.userData as { kind?: string; col?: number; row?: number };
        if (d.kind === 'tile' && typeof d.col === 'number' && typeof d.row === 'number') {
          return { col: d.col, row: d.row };
        }
      }
      return null;
    };

    const performTapRaycast = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      _ndc.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      _ndc.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
      _raycaster.setFromCamera(_ndc, camera);

      // 0. During Live Raids: Tap 3D Loot Drops FIRST (in both Walk & Architect View!), then Adventurers or Monsters!
      if (raidModeRef.current && activeRaidRef.current) {
        const raid = activeRaidRef.current;

        const lootTargets: THREE.Object3D[] = [];
        lootDropHandles.forEach((lh) => {
          if (!lh.collecting && lh.root.visible) lootTargets.push(lh.raycastTarget);
        });
        if (lootTargets.length > 0) {
          const lootHits = _raycaster.intersectObjects(lootTargets, false);
          if (lootHits.length > 0) {
            const d = lootHits[0].object.userData as { lootDropId?: string };
            if (d.lootDropId) {
              const evs = collectRaidLootDrop(raid, d.lootDropId);
              if (evs.length > 0) {
                processRaidEvents(evs, raid);
                return;
              }
            }
          }
        }

        const advTargets: THREE.Object3D[] = [];
        adventurerHandles.forEach((ah) => {
          if (ah.root.visible) advTargets.push(ah.raycastTarget);
        });
        if (advTargets.length > 0) {
          const advHits = _raycaster.intersectObjects(advTargets, false);
          if (advHits.length > 0) {
            const d = advHits[0].object.userData as { entityId?: string; adventurerId?: string };
            const advId = d.entityId ?? d.adventurerId;
            if (advId) {
              const found = raid.adventurers.find((a) => a.profile.id === advId && a.alive);
              if (found) {
                raid.targetedAdventurerId = found.profile.id;
                raid.selectedMonsterId = null;
                callbacksRef.current.onSelectAdventurer({
                  profile: found.profile,
                  hp: found.hp,
                  maxHp: found.maxHp,
                  alive: found.alive,
                });
                return;
              }
            }
          }
        }

        const monTargets: THREE.Object3D[] = [];
        monsterHandles.forEach((m) => {
          if (m.root.visible) monTargets.push(m.raycastTarget);
        });
        if (monTargets.length > 0) {
          const monHits = _raycaster.intersectObjects(monTargets, false);
          if (monHits.length > 0) {
            const d = monHits[0].object.userData as { entityId?: string };
            if (d.entityId) {
              raid.selectedMonsterId = d.entityId;
              callbacksRef.current.onSelectAdventurer(null);
              callbacksRef.current.onSelectMonster(d.entityId);
              return;
            }
          }
        }
        return;
      }

      // 1. Active Placement or Relocate Mode -> raycast directly onto buildable floor tiles
      if (modeRef.current === 'architect' && activePlacementRef.current) {
        const tile = raycastFloorTile(clientX, clientY);
        if (tile) {
          hoveredTile = tile;
          callbacksRef.current.onTilePlacementClick(tile.col, tile.row);
        }
        return;
      }

      // 2. Check placed Monsters & Structures first in Architect View
      if (modeRef.current === 'architect') {
        const entityTargets: THREE.Object3D[] = [];
        monsterHandles.forEach((m) => entityTargets.push(m.raycastTarget));
        structureHandles.forEach((s) => entityTargets.push(s.raycastTarget));

        if (entityTargets.length > 0) {
          const entityHits = _raycaster.intersectObjects(entityTargets, false);
          if (entityHits.length > 0) {
            const d = entityHits[0].object.userData as {
              kind?: 'monster' | 'structure';
              entityId?: string;
            };
            if (d.kind === 'monster' && d.entityId) {
              callbacksRef.current.onSelectMonster(d.entityId);
              return;
            }
            if (d.kind === 'structure' && d.entityId) {
              callbacksRef.current.onSelectStructure(d.entityId);
              return;
            }
          }
        }
      }

      // 3. Fallback to Core, Gate, or Open Floor Tile
      const hits = _raycaster.intersectObjects(crypt.interactables, false);
      if (hits.length === 0) {
        if (modeRef.current === 'architect' && selectedTileRef.current) {
          callbacksRef.current.onSelectTile(null);
        }
        return;
      }

      const data = hits[0].object.userData as {
        kind?: 'core' | 'gate' | 'tile';
        col?: number;
        row?: number;
      };

      if (data.kind === 'core') {
        callbacksRef.current.onInspectCore();
        return;
      }
      if (data.kind === 'gate') {
        callbacksRef.current.onInspectGate();
        return;
      }
      if (
        data.kind === 'tile' &&
        modeRef.current === 'architect' &&
        typeof data.col === 'number' &&
        typeof data.row === 'number'
      ) {
        if (isProtectedTile(data.col, data.row)) return;
        const cur = selectedTileRef.current;
        if (cur && cur.col === data.col && cur.row === data.row) {
          callbacksRef.current.onSelectTile(null);
        } else {
          callbacksRef.current.onSelectTile({ col: data.col, row: data.row });
        }
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (pausedRef.current) return;
      canvas.setPointerCapture?.(e.pointerId);
      activePointers.set(e.pointerId, {
        x: e.clientX,
        y: e.clientY,
        startX: e.clientX,
        startY: e.clientY,
        moved: 0,
      });
      if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (
        !pausedRef.current &&
        modeRef.current === 'architect' &&
        activePlacementRef.current &&
        activePointers.size === 0
      ) {
        hoveredTile = raycastFloorTile(e.clientX, e.clientY);
      }

      const tracked = activePointers.get(e.pointerId);
      if (!tracked) return;
      const dx = e.clientX - tracked.x;
      const dy = e.clientY - tracked.y;
      tracked.x = e.clientX;
      tracked.y = e.clientY;
      tracked.moved += Math.hypot(dx, dy);

      if (pausedRef.current) return;

      if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        if (lastPinchDist > 0) {
          if (modeRef.current === 'architect') {
            const delta = (dist - lastPinchDist) * 0.003;
            archZoomTarget = clampArchitectZoom(archZoomTarget + delta);
            callbacksRef.current.onZoomChange(archZoomTarget);
          } else {
            // Walk View 2-finger pinch: spreading fingers zooms IN closer (smaller walkZoom), pinching IN zooms OUT wider
            const delta = -(dist - lastPinchDist) * 0.0045;
            walkZoomTarget = clampWalkZoom(walkZoomTarget + delta);
            callbacksRef.current.onWalkZoomChange(walkZoomTarget);
          }
        }
        lastPinchDist = dist;
        return;
      }

      if (activePointers.size === 1) {
        if (modeRef.current === 'walk') {
          walkCamYawTarget -= dx * 0.0062;
          walkCamPitchTarget = clampWalkPitch(walkCamPitchTarget + dy * 0.0046);
        } else {
          const panScale = 0.017 / Math.max(0.56, archZoom);
          const rightX = Math.cos(archYaw);
          const rightZ = -Math.sin(archYaw);
          const fwdX = -Math.sin(archYaw);
          const fwdZ = -Math.cos(archYaw);

          const next = clampArchitectPan(
            archPanTargetX + (-dx * rightX + dy * fwdX) * panScale,
            archPanTargetZ + (-dx * rightZ + dy * fwdZ) * panScale,
          );
          archPanTargetX = next.x;
          archPanTargetZ = next.z;
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const tracked = activePointers.get(e.pointerId);
      if (tracked && tracked.moved < 9 && activePointers.size === 1 && !pausedRef.current) {
        performTapRaycast(e.clientX, e.clientY);
      }
      activePointers.delete(e.pointerId);
      if (activePointers.size < 2) {
        lastPinchDist = 0;
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (pausedRef.current) return;
      e.preventDefault();
      if (modeRef.current === 'architect') {
        const delta = -Math.sign(e.deltaY) * 0.1;
        archZoomTarget = clampArchitectZoom(archZoomTarget + delta);
        callbacksRef.current.onZoomChange(archZoomTarget);
      } else {
        // Walk View scroll: wheel down (+deltaY) zooms OUT wider (+walkZoom), wheel up zooms IN closer (-walkZoom)
        const delta = Math.sign(e.deltaY) * 0.12;
        walkZoomTarget = clampWalkZoom(walkZoomTarget + delta);
        callbacksRef.current.onWalkZoomChange(walkZoomTarget);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (pausedRef.current) return;
      if (
        ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(
          e.code,
        )
      ) {
        keysPressed.add(e.code);
      }
      if (e.code === 'Space' && modeRef.current === 'walk') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== 'BUTTON' && tag !== 'INPUT') {
          e.preventDefault();
          callbacksRef.current.onTriggerPulseRequest();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysPressed.delete(e.code);
    };

    const clearInputs = () => {
      keysPressed.clear();
      activePointers.clear();
      joystickInputRef.current.x = 0;
      joystickInputRef.current.y = 0;
    };

    // Step 6 Playtest Fix #1: Never allow desktop WASD/Arrow keys to stick when clicking UI buttons or the viewport!
    const onWindowMouseDown = () => {
      keysPressed.clear();
    };

    const onVisibilityChange = () => {
      if (document.hidden) clearInputs();
    };

    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };

    canvas.addEventListener('webglcontextlost', handleContextLost);
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('mousedown', onWindowMouseDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearInputs);
    document.addEventListener('visibilitychange', onVisibilityChange);

    const handleResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);
    window.addEventListener('resize', handleResize);

    // -----------------------------------------------------------------------
    // Main Simulation & Software-WebGL Paced Render Loop
    // -----------------------------------------------------------------------
    let disposed = false;
    let frameId = 0;
    let lastTs = performance.now();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 32);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const updateSimulation = (dt: number, snapWalls = false) => {
      const isPaused = pausedRef.current;
      const isBattery = qualityRef.current === 'battery';
      const targetMorph = modeRef.current === 'architect' ? 1 : 0;

      if (!isPaused) {
        elapsedTime += dt;
        const morphRate = 1 / 0.42;
        if (morphLinear < targetMorph) {
          morphLinear = Math.min(targetMorph, morphLinear + dt * morphRate);
        } else if (morphLinear > targetMorph) {
          morphLinear = Math.max(targetMorph, morphLinear - dt * morphRate);
        }

        const gridRate = 1 / 0.22;
        if (gridFade < targetMorph) {
          gridFade = Math.min(targetMorph, gridFade + dt * gridRate);
        } else if (gridFade > targetMorph) {
          gridFade = Math.max(targetMorph, gridFade - dt * gridRate);
        }

        // 1. Playable Dungeon Master Movement with Cavern Cliffs + Alcove Props + Placed Walls Collision!
        let inX = 0;
        let inY = 0;
        if (modeRef.current === 'walk') {
          inX = joystickInputRef.current.x;
          inY = joystickInputRef.current.y;

          if (keysPressed.has('KeyA') || keysPressed.has('ArrowLeft')) inX -= 1;
          if (keysPressed.has('KeyD') || keysPressed.has('ArrowRight')) inX += 1;
          if (keysPressed.has('KeyW') || keysPressed.has('ArrowUp')) inY -= 1;
          if (keysPressed.has('KeyS') || keysPressed.has('ArrowDown')) inY += 1;
        }

        const vel = computeCameraRelativeVelocity(inX, inY, walkCamYaw);
        if (vel.magnitude > 0.02) {
          const prevX = dmX;
          const prevZ = dmZ;
          const resolved = resolveDungeonMasterWithObstacles(
            dmX,
            dmZ,
            vel.vx * dt,
            vel.vz * dt,
            solidObstacleTilesRef.current,
          );
          dmX = resolved.x;
          dmZ = resolved.z;

          const movedDist = Math.hypot(dmX - prevX, dmZ - prevZ);
          const targetYaw = Math.atan2(vel.vx, vel.vz);
          dmFacingYaw = dampAngle(dmFacingYaw, targetYaw, 15.5, dt);

          walkPhase += movedDist * 4.8;
          stepDistanceAccum += movedDist;
          if (stepDistanceAccum >= 0.72) {
            stepDistanceAccum -= 0.72;
            spawnFootstepDust();
            callbacksRef.current.onFootstep();
          }
          currentSpeedRatio = dampScalar(currentSpeedRatio, vel.magnitude, 12, dt);
        } else {
          if (solidObstacleTilesRef.current.length > 0) {
            const safe = resolveDungeonMasterWithObstacles(
              dmX,
              dmZ,
              0,
              0,
              solidObstacleTilesRef.current,
            );
            dmX = safe.x;
            dmZ = safe.z;
          }
          currentSpeedRatio = dampScalar(currentSpeedRatio, 0, 10, dt);
        }

        // Apply DM transform & articulated animations
        crypt.dmRig.root.position.set(dmX, 0.035, dmZ);
        crypt.dmRig.root.rotation.y = dmFacingYaw;

        const breath = Math.sin((elapsedTime * Math.PI * 2) / 2.2);
        const swing = Math.sin(walkPhase) * 0.72 * currentSpeedRatio;
        const bounce = Math.abs(Math.sin(walkPhase)) * 0.055 * currentSpeedRatio;

        crypt.dmRig.leftLegGroup.rotation.x = swing;
        crypt.dmRig.rightLegGroup.rotation.x = -swing;
        crypt.dmRig.leftArmGroup.rotation.x = -swing * 0.85;
        crypt.dmRig.bodyGroup.position.y = 0.44 + breath * 0.016 + bounce;
        crypt.dmRig.bodyGroup.rotation.x = currentSpeedRatio * 0.09;
        crypt.dmRig.capeMesh.rotation.x =
          0.14 +
          Math.abs(breath) * 0.04 +
          currentSpeedRatio * 0.28 +
          Math.sin(walkPhase * 2) * 0.06 * currentSpeedRatio;
        crypt.dmRig.staffCrystal.rotation.y += dt * 1.5;

        // Staff Pulse animation
        if (pulseTimer >= 0) {
          pulseTimer += dt;
          if (pulseTimer < 0.14) {
            const t = pulseTimer / 0.14;
            crypt.dmRig.rightArmGroup.rotation.x = -0.35 - t * 1.15;
          } else if (pulseTimer < 0.36) {
            const t = (pulseTimer - 0.14) / 0.22;
            crypt.dmRig.rightArmGroup.rotation.x = -1.5 + t * 1.25;
          } else {
            crypt.dmRig.rightArmGroup.rotation.x = dampScalar(
              crypt.dmRig.rightArmGroup.rotation.x,
              -0.34 + swing * 0.55,
              14,
              dt,
            );
          }

          if (pulseTimer >= 0.12 && pulseTimer <= 0.72) {
            const pNorm = (pulseTimer - 0.12) / 0.6;
            const eased = 1 - Math.pow(1 - pNorm, 2.2);
            const radius = 0.25 + eased * (2.5 * TILE_SIZE);
            crypt.pulseRingMesh.visible = true;
            crypt.pulseRingMesh.scale.setScalar(radius);
            crypt.pulseRingMat.opacity = (1 - pNorm) * 0.88;
            crypt.pulseRingMat.color.lerpColors(_colorAmethyst, _colorViolet, eased);
          } else if (pulseTimer > 0.72) {
            crypt.pulseRingMesh.visible = false;
            pulseTimer = -1;
          }
        } else {
          crypt.dmRig.rightArmGroup.rotation.x = -0.34 + breath * 0.045 + swing * 0.52;
        }

        // 2. South Dungeon Core hover + Level 1-6 3D evolutions
        const coreBob = Math.sin((elapsedTime * Math.PI * 2) / 2.8);
        crypt.coreGroup.position.y = 1.5 + coreBob * 0.11;
        crypt.coreOuterMesh.rotation.y += dt * (0.65 + (coreLevelRef.current - 1) * 0.12);
        crypt.coreInnerMesh.rotation.y -= dt * 1.05;
        crypt.coreRingGroup.rotation.y += dt * 0.45;
        crypt.coreRingGroup.rotation.x = 0.26 + Math.sin(elapsedTime * 0.85) * 0.12;
        crypt.coreLight.intensity = 7.4 + (coreLevelRef.current - 1) * 0.85 + coreBob * 1.0;
        crypt.coreFloorRuneMat.opacity = 0.68 + Math.sin(elapsedTime * 2.4) * 0.18;
        coreEvolution.animate(dt, elapsedTime);

        // 3. Living Subterranean Cavern Props + Ambient AI (Build Phase) OR Live Combat Raid (Raid Phase)!
        crypt.animateCavernProps(dt, elapsedTime, isBattery);

        const activeRaid = activeRaidRef.current;
        const inRaid = raidModeRef.current && activeRaid !== null;

        // Smoothly raise/lower North Entrance Iron Portcullis Gate
        const targetGateY = inRaid ? 1.95 : 0;
        crypt.gateBarsGroup.position.y = dampScalar(
          crypt.gateBarsGroup.position.y,
          targetGateY,
          7.5,
          dt,
        );

        if (inRaid && activeRaid) {
          wasInRaidMode = true;
          const speedMult = raidSpeedRef.current;
          const raidDt = dt * speedMult;

          if (activeRaid.phase === 'active') {
            const subSteps = speedMult === 2 ? 2 : 1;
            const subDt = raidDt / subSteps;
            for (let s = 0; s < subSteps; s++) {
              const evs = stepRaidSimulation(activeRaid, subDt, {
                dmWorldX: dmX,
                dmWorldZ: dmZ,
              });
              if (evs.length > 0) {
                processRaidEvents(evs, activeRaid);
              }
            }
          }

          // Sync 3D Adventurer Meshes & Animations
          for (const adv of activeRaid.adventurers) {
            let ah = adventurerHandles.get(adv.profile.id);
            if (!ah) {
              ah = buildAdventurerMesh3D(adv.profile, enableShadows);
              adventurersGroup.add(ah.root);
              adventurerHandles.set(adv.profile.id, ah);
            }
            animateAdventurerHandle(
              ah,
              adv,
              activeRaid.targetedAdventurerId === adv.profile.id,
              raidDt,
              elapsedTime,
            );
          }

          // Sync Placed Structures + Live Trap trigger pops & overcharge shimmer
          structureHandles.forEach((h) => {
            animateStructureHandle(h, dt, elapsedTime, isBattery);
            const liveTrap = activeRaid.traps.find((t) => t.structure.id === h.id);
            if (liveTrap) {
              if (liveTrap.triggerAnim > 0) {
                h.bodyGroup.position.y = Math.sin(liveTrap.triggerAnim * Math.PI) * 0.24;
              } else {
                h.bodyGroup.position.y = 0;
              }
              if (h.pulseMat) {
                h.pulseMat.emissiveIntensity = liveTrap.overcharged ? 2.4 : 0.9;
              }
            }
          });

          // Sync Monsters directly from live combat simulation + HP / Alert / Rally overlays!
          monsterHandles.forEach((h) => {
            const cm = activeRaid.monsters.find((m) => m.id === h.id);
            const overlay = monsterCombatOverlays.get(h.id);
            h.emoteSprite.visible = false;

            if (!cm || !cm.alive || cm.recalled) {
              h.root.visible = false;
              if (overlay) {
                updateMonsterCombatOverlay(overlay, {
                  visible: false,
                  level: 1,
                  hp: 0,
                  maxHp: 1,
                  alertTimer: 0,
                  rallyTimer: 0,
                  lowHpAlert: false,
                  selected: false,
                  elapsed: elapsedTime,
                });
              }
              return;
            }

            h.root.visible = true;
            h.root.position.set(cm.worldX, 0.035, cm.worldZ);
            h.root.rotation.y = cm.facingYaw;

            const stride = Math.sin(cm.walkCycle);
            const atkSwing = cm.atkAnim > 0 ? Math.sin(cm.atkAnim * Math.PI) : 0;
            if (h.monsterId === 'cave_slime') {
              const hop = Math.abs(stride) * 0.22 + atkSwing * 0.28;
              h.bodyGroup.position.y = h.baseY + hop;
              h.bodyGroup.scale.set(
                h.baseScale * (1 - hop * 0.22),
                h.baseScale * (1 + hop * 0.35),
                h.baseScale * (1 - hop * 0.22),
              );
            } else {
              h.bodyGroup.position.y = h.baseY + Math.abs(stride) * 0.06;
              h.bodyGroup.rotation.x = atkSwing * 0.22;
              if (h.leftLeg && h.rightLeg) {
                h.leftLeg.rotation.x = stride * 0.65;
                h.rightLeg.rotation.x = -stride * 0.65;
              }
              if (h.leftArm && h.rightArm) {
                h.leftArm.rotation.x = -stride * 0.45;
                h.rightArm.rotation.x = atkSwing > 0 ? -1.45 * atkSwing : stride * 0.45;
              }
              if (h.spiderLegs.length > 0) {
                for (let li = 0; li < h.spiderLegs.length; li++) {
                  h.spiderLegs[li].rotation.z =
                    Math.sin(cm.walkCycle * 1.5 + li * 1.1) * 0.34;
                }
              }
            }
            if (h.orbGroup) {
              h.orbGroup.rotation.y += raidDt * 3.0;
            }

            if (overlay) {
              updateMonsterCombatOverlay(overlay, {
                visible: true,
                level: cm.data.level,
                hp: cm.hp,
                maxHp: cm.maxHp,
                alertTimer: cm.alertTimer,
                rallyTimer: cm.rallyTimer,
                burnTimer: cm.burnTimer,
                slowTimer: cm.slowTimer,
                cursedTimer: cm.cursedTimer,
                lowHpAlert: cm.lowHpAlert,
                selected:
                  activeRaid.selectedMonsterId === cm.id ||
                  inspectedMonsterIdRef.current === cm.id,
                elapsed: elapsedTime,
              });
            }
            if (cm.hitFlash > 0 && h.monsterId !== 'cave_slime') {
              const flashPop = 1 + (cm.hitFlash / 0.085) * 0.08;
              h.bodyGroup.scale.setScalar(h.baseScale * flashPop);
            } else if (h.monsterId !== 'cave_slime') {
              h.bodyGroup.scale.setScalar(h.baseScale);
            }

            // Visible 3D Monster Buff & Gear Aura Indicators during Live Raid!
            const raidIcons: string[] = [];
            if (cm.effectiveStats.hasTorchBuff) raidIcons.push('🔥');
            if (cm.effectiveStats.hasBannerBuff) raidIcons.push('🏴');
            if (cm.effectiveStats.hasWarlordBuff || Boolean(cm.data.equippedItem)) {
              raidIcons.push('⚔️');
            }
            if (cm.rallyTimer > 0) raidIcons.push('⚡');
            const raidAuraHex =
              cm.rallyTimer > 0 ? '#FACC15' : cm.effectiveStats.primaryAuraHex;
            updateMonsterBuffVisuals(h, raidAuraHex, raidIcons, elapsedTime, true);
          });

          // Animate 3D Loot Drops & Magnetic Collection Arcs!
          const doneLootIds: string[] = [];
          lootDropHandles.forEach((lh, dropId) => {
            const done = animateLootDropHandle(lh, dt, elapsedTime, dmX, dmZ);
            if (done) doneLootIds.push(dropId);
          });
          for (const id of doneLootIds) {
            const lh = lootDropHandles.get(id);
            if (lh) {
              lootDropsGroup.remove(lh.root);
              for (const d of lh.disposables) d.dispose();
              lootDropHandles.delete(id);
            }
          }

          // Sync live projectiles, AoE rings, rising floating combat numbers & 7-Element 3D spectacles
          combatVfx.syncProjectilesAndEffects(
            activeRaid.projectiles,
            activeRaid.effects,
            raidDt,
            elapsedTime,
          );
          elementalVfx.tick(raidDt, elapsedTime);

          // Step 8: Core Low-HP (<50%) 3D Distress Arcs & (<25%) Heartbeat Chime
          const coreRatio = activeRaid.coreHp / Math.max(1, activeRaid.coreMaxHp);
          if (activeRaid.phase === 'active' && coreRatio > 0 && coreRatio < 0.5) {
            coreDistressGroup.visible = true;
            coreDistressGroup.rotation.y += raidDt * 4.5;
            for (let i = 0; i < coreDistressArcs.length; i++) {
              const arc = coreDistressArcs[i];
              const flick = Math.sin(elapsedTime * 34 + i * 2.1);
              arc.visible = flick > -0.25;
              arc.scale.y = 0.65 + Math.abs(flick) * 0.75;
            }
            if (coreRatio < 0.25 && elapsedTime - lastCoreHeartbeatTime >= 1.65) {
              lastCoreHeartbeatTime = elapsedTime;
              dungeonAudio.playCoreHeartbeatWarning();
            }
          } else {
            coreDistressGroup.visible = false;
          }

          // Push throttled Raid HUD snapshot (~8Hz) to React UI
          if (elapsedTime - lastRaidHudPushTime >= 0.12) {
            lastRaidHudPushTime = elapsedTime;
            pushRaidHudSnapshot(activeRaid);
          }

          crypt.guardPostIndicator.group.visible = false;
        } else {
          coreDistressGroup.visible = false;
          elementalVfx.tick(dt, elapsedTime);
          if (wasInRaidMode) {
            wasInRaidMode = false;
            clearRaidVisualsLocal();
            // Return surviving ambient agents cleanly onto their cavern floor positions
            monsterAgents.forEach((ag) => {
              ensureAgentNotInsideWall(ag, blockedKeysRef.current);
            });
          }

          const allAgents = Array.from(monsterAgents.values());
          const isWalk = modeRef.current === 'walk';
          for (const agent of allAgents) {
            const events = stepMonsterAmbientAgent({
              agent,
              allAgents,
              blockedKeys: blockedKeysRef.current,
              dmWorldX: dmX,
              dmWorldZ: dmZ,
              isWalkView: isWalk,
              dt,
            });
            for (const reaction of events.propReactions) {
              crypt.triggerPropReaction(reaction.propId);
              const propDef = CAVERN_PROPS.find((p) => p.id === reaction.propId);
              if (propDef) {
                const mode =
                  reaction.propId === 'dummy'
                    ? 'dust'
                    : reaction.propId === 'campfire' || reaction.propId === 'bones'
                      ? 'gold'
                      : 'violet';
                spawnPropReactionPuff(propDef.col, propDef.row, mode);
              }
              if (elapsedTime - lastPropSfxTime > 0.7) {
                lastPropSfxTime = elapsedTime;
                if (reaction.propId === 'dummy') dungeonAudio.playDummyKnock();
                else if (reaction.propId === 'puddle') dungeonAudio.playWaterSplash();
                else if (reaction.propId === 'crystal' || reaction.propId === 'mushrooms') {
                  dungeonAudio.playCrystalChime();
                }
              }
            }
            if (events.saluteTriggered) {
              dungeonAudio.playMonsterSalute();
            }
          }

          // Animate Placed Structures & Larger Articulated Monsters + 3D Buff Aura Indicators
          structureHandles.forEach((h) => animateStructureHandle(h, dt, elapsedTime, isBattery));
          monsterHandles.forEach((h) => {
            h.root.visible = true;
            const agent = monsterAgents.get(h.id);
            animateMonsterHandle(h, dt, elapsedTime, agent);
            const cachedBuff = monsterBuildBuffCache.get(h.id);
            updateMonsterBuffVisuals(
              h,
              cachedBuff?.auraHex ?? null,
              cachedBuff?.icons ?? [],
              elapsedTime,
              false,
            );
          });

          // Update Guard Post Home Tile Ring + Dotted Tether when inspecting or relocating a monster!
          const ap = activePlacementRef.current;
          const highlightMonsterId =
            inspectedMonsterIdRef.current ??
            (ap?.kind === 'monster' && ap.relocatingEntityId ? ap.relocatingEntityId : null);
          if (highlightMonsterId && modeRef.current === 'architect') {
            const agent = monsterAgents.get(highlightMonsterId);
            if (agent) {
              crypt.guardPostIndicator.update({
                visible: true,
                homeCol: agent.homeCol,
                homeRow: agent.homeRow,
                monsterX: agent.worldX,
                monsterZ: agent.worldZ,
                elapsed: elapsedTime,
              });
            } else {
              crypt.guardPostIndicator.group.visible = false;
            }
          } else {
            crypt.guardPostIndicator.group.visible = false;
          }
        }

        // 4. Animate Live Dotted Maze Route Preview (Gate -> Core in Architect View)
        routePreview.animate(elapsedTime, inRaid ? gridFade * 0.45 : gridFade);

        // 5. Update Placement Ghost Preview (Build Phase only)
        const apGhost = activePlacementRef.current;
        if (!inRaid && apGhost && modeRef.current === 'architect' && hoveredTile) {
          const check = validateTilePlacement({
            col: hoveredTile.col,
            row: hoveredTile.row,
            kind: apGhost.kind,
            solid: apGhost.solid,
            structures: structuresRef.current,
            monsters: monstersRef.current,
            ignoreEntityId: apGhost.relocatingEntityId,
          });
          placementGhost.update({
            visible: true,
            col: hoveredTile.col,
            row: hoveredTile.row,
            valid: check.ok,
            solid: apGhost.solid,
            rotatable: apGhost.rotatable,
            rotation: apGhost.rotation,
            auraRadiusTiles: apGhost.auraRadiusTiles,
            elapsedTime,
          });
        } else {
          placementGhost.group.visible = false;
        }

        // 6. North Entrance Tunnel keystone pulse (intense crimson alarm during raids!)
        const gatePulse = Math.sin((elapsedTime * Math.PI * 2) / (inRaid ? 1.1 : 2.6));
        crypt.gateKeystoneMat.emissiveIntensity = (inRaid ? 2.2 : 1.25) + gatePulse * 0.65;
        crypt.gateLight.intensity = (inRaid ? 6.5 : 4.2) + gatePulse * 1.1;

        // 7. Flickering Cavern Sconces & Campfire
        const flickerSpeed = isBattery ? 0.35 : 1.0;
        for (let i = 0; i < crypt.torches.length; i++) {
          const tObj = crypt.torches[i];
          const t = elapsedTime * flickerSpeed;
          const f1 = Math.sin(t * 9.2 + tObj.phase);
          const f2 = Math.cos(t * 14.1 + tObj.phase * 1.5);
          const fl = isBattery ? 0.5 + f1 * 0.16 : 0.5 + f1 * 0.3 + f2 * 0.18;

          tObj.outerFlame.scale.set(0.92 + f1 * 0.08, 0.88 + fl * 0.32, 0.92 - f2 * 0.07);
          tObj.innerFlame.scale.set(0.9 + f2 * 0.09, 0.85 + fl * 0.4, 0.9 + f1 * 0.09);
          tObj.tipFlame.scale.setScalar(0.82 + fl * 0.38);
        }
        for (let i = 0; i < crypt.torchLights.length; i++) {
          const tl = crypt.torchLights[i];
          const wave = Math.sin(elapsedTime * (isBattery ? 3.2 : 10.5) + tl.phase);
          tl.light.intensity = tl.baseIntensity + wave * (isBattery ? 0.35 : 0.9);
        }

        // 8. Ambient Rising Embers, Mushroom Spores & Core Motes
        const emberLimit = isBattery ? 20 : crypt.embers.length;
        for (let i = 0; i < crypt.embers.length; i++) {
          const e = crypt.embers[i];
          if (i >= emberLimit) {
            _pos.set(0, -10, 0);
            _quat.identity();
            _scale.setScalar(0);
            _mat4.compose(_pos, _quat, _scale);
            crypt.emberMesh.setMatrixAt(i, _mat4);
            continue;
          }
          e.life += dt;
          if (e.life >= e.maxLife) e.life -= e.maxLife;
          const norm = e.life / e.maxLife;
          const fade = Math.sin(norm * Math.PI);
          _pos.set(
            e.originX + Math.sin(elapsedTime * 1.8 + e.driftPhase) * e.driftRadius,
            e.originY + norm * e.vy * e.maxLife,
            e.originZ + Math.cos(elapsedTime * 1.5 + e.driftPhase) * e.driftRadius,
          );
          _euler.set(elapsedTime + e.driftPhase, elapsedTime * 1.3, 0);
          _quat.setFromEuler(_euler);
          _scale.setScalar(e.baseScale * fade);
          _mat4.compose(_pos, _quat, _scale);
          crypt.emberMesh.setMatrixAt(i, _mat4);
        }
        crypt.emberMesh.instanceMatrix.needsUpdate = true;

        // 8b. Step 8 Cavern Environmental Ambient Life (Campfire smoke, mushroom spores, chest glints, crystal shimmers)
        const moteInterval = isBattery ? 0.56 : 0.24;
        if (elapsedTime - lastAmbientMoteTime >= moteInterval) {
          lastAmbientMoteTime = elapsedTime;
          const propPick = CAVERN_PROPS[Math.floor(Math.random() * CAVERN_PROPS.length)];
          if (propPick) {
            const pw = gridToWorld(propPick.col, propPick.row);
            const angle = Math.random() * Math.PI * 2;
            const radius = 0.18 + Math.random() * 0.24;
            if (propPick.id === 'campfire') {
              spawnBurstParticle(
                pw.x + Math.cos(angle) * radius,
                0.78,
                pw.z + Math.sin(angle) * radius,
                (Math.random() - 0.5) * 0.18,
                0.85 + Math.random() * 0.45,
                (Math.random() - 0.5) * 0.18,
                0.95,
                0.62,
                Math.random() < 0.65 ? 'dust' : 'gold',
              );
            } else if (propPick.id === 'mushrooms' || propPick.id === 'crystal') {
              spawnBurstParticle(
                pw.x + Math.cos(angle) * radius,
                0.48,
                pw.z + Math.sin(angle) * radius,
                Math.cos(angle) * 0.18,
                0.72 + Math.random() * 0.42,
                Math.sin(angle) * 0.18,
                0.9,
                0.55,
                'violet',
              );
            } else if (propPick.id === 'bones') {
              spawnBurstParticle(
                pw.x + Math.cos(angle) * 0.22,
                0.42,
                pw.z + Math.sin(angle) * 0.22,
                (Math.random() - 0.5) * 0.12,
                0.68 + Math.random() * 0.35,
                (Math.random() - 0.5) * 0.12,
                0.65,
                0.52,
                'gold',
              );
            }
          }
        }

        // 9. Burst Particles
        for (let i = 0; i < crypt.burstParticles.length; i++) {
          const bp = crypt.burstParticles[i];
          if (!bp.active) {
            _pos.set(0, -10, 0);
            _quat.identity();
            _scale.setScalar(0);
            _mat4.compose(_pos, _quat, _scale);
            crypt.burstMesh.setMatrixAt(i, _mat4);
            continue;
          }
          bp.life += dt;
          if (bp.life >= bp.maxLife) {
            bp.active = false;
            _pos.set(0, -10, 0);
            _scale.setScalar(0);
            _mat4.compose(_pos, _quat, _scale);
            crypt.burstMesh.setMatrixAt(i, _mat4);
            continue;
          }
          bp.x += bp.vx * dt;
          bp.y += bp.vy * dt;
          bp.z += bp.vz * dt;
          bp.vy -= 2.4 * dt;
          const norm = bp.life / bp.maxLife;
          _pos.set(bp.x, Math.max(0.05, bp.y), bp.z);
          _euler.set(bp.life * 4, bp.life * 3, 0);
          _quat.setFromEuler(_euler);
          _scale.setScalar(bp.scale * (1 - norm));
          _mat4.compose(_pos, _quat, _scale);
          crypt.burstMesh.setMatrixAt(i, _mat4);
        }
        crypt.burstMesh.instanceMatrix.needsUpdate = true;

        // 10. Architect Gridlines & Selection Highlight
        crypt.architectGridMaterials[0].opacity = gridFade * 0.28;
        crypt.architectGridMaterials[1].opacity = gridFade * 0.74;
        crypt.architectGridMaterials[2].opacity = gridFade * 0.74;
        crypt.architectGridGroup.visible = gridFade > 0.01;

        const sel = selectedTileRef.current;
        if (sel && gridFade > 0.25 && !activePlacementRef.current) {
          const tilePos = gridToWorld(sel.col, sel.row);
          crypt.tileHighlightGroup.visible = true;
          crypt.tileHighlightGroup.position.set(tilePos.x, 0.055, tilePos.z);
          const pulse = 0.5 + 0.5 * Math.sin(elapsedTime * 4.5);
          crypt.tileHighlightMat.opacity = 0.16 + pulse * 0.16;
          crypt.tileHighlightLineMat.opacity = 0.78 + pulse * 0.22;
        } else {
          crypt.tileHighlightGroup.visible = false;
        }

        if (ritualTimer >= 0) {
          ritualTimer += dt;
          if (ritualTimer >= 0.9) {
            ritualTimer = -1;
            ritualGroup.visible = false;
          } else {
            const p = ritualTimer / 0.9;
            const env = p < 0.2 ? p / 0.2 : 1 - (p - 0.2) / 0.8;
            const pulseW = 0.72 + Math.sin(p * Math.PI) * 0.52;
            ritualOuterMesh.scale.set(pulseW, 1, pulseW);
            ritualOuterMesh.rotation.y += dt * 4.2;
            ritualInnerMesh.scale.set(pulseW * 0.85, 1, pulseW * 0.85);
            ritualOuterMat.opacity = env * 0.62;
            ritualInnerMat.opacity = env * 0.85;
            ritualRingMesh.scale.setScalar(0.85 + p * 1.45);
            ritualRingMat.opacity = (1 - p) * 0.88;
          }
        }

        cameraTrauma = Math.max(0, cameraTrauma - dt * 1.8);
      }

      // 11. Dual-Camera Damping & 420ms Smooth Morph (with Step 5 Zoomable 3rd-Person Walk Camera!)
      walkCamYaw = dampScalar(walkCamYaw, walkCamYawTarget, 12, dt);
      walkCamPitch = dampScalar(walkCamPitch, walkCamPitchTarget, 12, dt);
      walkZoomCurrent = dampScalar(walkZoomCurrent, walkZoomTarget, 14, dt);
      archYaw = dampScalar(archYaw, archYawTarget, 11, dt);
      archZoom = dampScalar(archZoom, archZoomTarget, 10, dt);
      archPanX = dampScalar(archPanX, archPanTargetX, 10, dt);
      archPanZ = dampScalar(archPanZ, archPanTargetZ, 10, dt);

      const walkDist = WALK_BASE_DISTANCE * walkZoomCurrent;
      const walkHoriz = Math.cos(walkCamPitch) * walkDist;
      _walkLook.set(dmX, 1.02, dmZ - 0.15);
      _walkCamPos.set(
        dmX + Math.sin(walkCamYaw) * walkHoriz,
        1.02 + Math.sin(walkCamPitch) * walkDist,
        dmZ - 0.15 + Math.cos(walkCamYaw) * walkHoriz,
      );

      // Expanded isometric framing so the entire 11x13 winding cavern shines heroically!
      const archPitch = (54 * Math.PI) / 180;
      const baseArchDist = 20.6 / archZoom;
      const archHoriz = Math.cos(archPitch) * baseArchDist;
      _archLook.set(archPanX, 0.2, archPanZ);
      _archCamPos.set(
        archPanX + Math.sin(archYaw) * archHoriz,
        0.2 + Math.sin(archPitch) * baseArchDist,
        archPanZ + Math.cos(archYaw) * archHoriz,
      );

      const m = easeInOutCubic(morphLinear);
      _finalCamPos.lerpVectors(_walkCamPos, _archCamPos, m);
      _finalLook.lerpVectors(_walkLook, _archLook, m);

      if (cameraTrauma > 0.001) {
        const s = cameraTrauma * cameraTrauma * 0.24;
        _finalCamPos.x += Math.sin(elapsedTime * 55) * s;
        _finalCamPos.y += Math.cos(elapsedTime * 63) * s;
      }

      camera.position.copy(_finalCamPos);
      camera.lookAt(_finalLook);

      // 12. Smart Foreground Cliff Cutaway in BOTH Walk View (all zoom levels!) & Architect View
      const camDirX = _finalCamPos.x - _finalLook.x;
      const camDirZ = _finalCamPos.z - _finalLook.z;
      const camDirLen = Math.max(0.001, Math.hypot(camDirX, camDirZ));
      const nx = camDirX / camDirLen;
      const nz = camDirZ / camDirLen;

      for (let i = 0; i < crypt.wallSides.length; i++) {
        const w = crypt.wallSides[i];
        const dot = w.normalX * nx + w.normalZ * nz;
        const extent = w.normalZ !== 0 ? CHAMBER_HALF_EXTENT_Z : CHAMBER_HALF_EXTENT_X;
        const camProjAlongNormal = _finalCamPos.x * w.normalX + _finalCamPos.z * w.normalZ;
        const blocksWalkCamera = dot > 0.25 && camProjAlongNormal > extent - 3.2;
        const blocksArchitectCamera = dot > 0.45 && m > 0.1;
        const tuckStrength = blocksWalkCamera ? 1 : blocksArchitectCamera ? m * 0.65 : 0;
        const targetY = -tuckStrength * 1.45;
        w.group.position.y = snapWalls
          ? targetY
          : dampScalar(w.group.position.y, targetY, 14, dt);
      }
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const rawDt = (now - lastTs) / 1000;
      lastTs = now;
      const totalDt = Math.min(Math.max(rawDt, 0.001), isSoftwareGl ? 0.28 : 0.05);

      let remaining = totalDt;
      while (remaining > 0.0001) {
        const step = Math.min(remaining, 0.05);
        updateSimulation(step, false);
        remaining -= step;
      }
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    updateSimulation(0.016, true);
    renderer.render(scene, camera);
    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      sceneSyncRef.current = null;
      arenaApiRef.current = null;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleResize);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('mousedown', onWindowMouseDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearInputs);
      document.removeEventListener('visibilitychange', onVisibilityChange);

      structureHandles.forEach((h) => {
        for (const d of h.disposables) d.dispose();
      });
      monsterCombatOverlays.forEach((ov) => ov.dispose());
      monsterHandles.forEach((h) => {
        for (const d of h.disposables) d.dispose();
      });
      disposeAllAdventurers();
      disposeAllLootDrops();
      combatVfx.dispose();
      elementalVfx.dispose();
      routePreview.dispose();
      placementGhost.dispose();
      coreEvolution.dispose();
      coreDistressArcGeo.dispose();
      coreDistressArcMat.dispose();
      ritualOuterGeo.dispose();
      ritualOuterMat.dispose();
      ritualInnerGeo.dispose();
      ritualInnerMat.dispose();
      ritualRingGeo.dispose();
      ritualRingMat.dispose();
      for (const item of crypt.disposables) {
        item.dispose();
      }
      envTarget.dispose();
      renderer.dispose();
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
    };
  }, [activeRaidRef, arenaApiRef, joystickInputRef]);

  return (
    <div
      ref={mountRef}
      aria-label="Playable 3D Winding Subterranean Cavern"
      className="fixed inset-0 z-0 w-full h-full overflow-hidden"
    />
  );
}
