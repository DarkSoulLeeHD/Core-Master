import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { dungeonAudio } from './game/audio';
import {
  clearSaveData,
  DungeonSaveData,
  GameSettings,
  loadSaveData,
  loadSettings,
  saveSaveData,
  saveSettings,
} from './game/settings';
import {
  CORE_COL,
  CORE_ROW,
  GRID_COLS,
  GRID_ROWS,
  clampWalkZoom,
  type GridCoord,
} from './game/cryptPhysics';
import {
  buildSolidBlockedSet,
  computeRefundAmount,
  computeShortestPath,
  computeTotalMight,
  createSummonedMonster,
  validateTilePlacement,
  type ActivePlacementItem,
  type PlacedMonster,
  type PlacedStructure,
} from './game/dungeonState';
import {
  getCoreTier,
  getThemeDef,
  getTrapCatalogItem,
  getWallCatalogItem,
  isRankUnlocked,
  ROOM_EXPANSIONS,
  type DungeonRank,
  type DungeonThemeId,
  type MonsterCatalogItem,
  type RoomSizeId,
  type ShopTabId,
  type TrapCatalogItem,
  type TrapItemId,
  type WallCatalogItem,
  type WallItemId,
} from './game/shopCatalog';
import {
  ELEMENTAL_INFUSION_COST,
  applyElementalInfusion,
  applyMonsterEvolution,
  type EvolutionNodeDef,
} from './game/evolutionCatalog';
import {
  MAX_PRISON_CELLS,
  PRISON_UNLOCK_RANK,
  RANK_TITLES,
  RANSOM_GOLD_BY_RANK,
  addTrophiesToCounts,
  canAssignPrisonerJob,
  canConvertToThrall,
  computeWorkforceBonuses,
  convertPrisonerToThrall,
  createEmptyTrophyCounts,
  evaluateNextRankTrial,
  type CapturedPrisoner,
  type TrophyCounts,
  type WorkforceJobId,
} from './game/progressionEngine';
import type { AdventurerProfile } from './game/adventurerCatalog';
import {
  buildRaidSummary,
  computeRecoveryBonusGold,
  createRaidSession,
  type DmSpellId,
  type RaidSessionState,
  type RaidSummary,
} from './game/raidEngine';
import { ObsidianDiorama, type DioramaCameraMode } from './components/ObsidianDiorama';
import { SplashScreen } from './components/SplashScreen';
import { MainMenu } from './components/MainMenu';
import {
  DungeonArena3D,
  type DungeonArenaApi,
  type DungeonCameraMode,
} from './components/DungeonArena3D';
import {
  DungeonHud,
  type HudGoldDelta,
  type HudToastMessage,
  type RaidHudSnapshot,
} from './components/DungeonHud';
import { DungeonShopDrawer } from './components/DungeonShopDrawer';
import {
  MonsterInspectorCard,
  StructureInspectorCard,
} from './components/EntityInspectorCard';
import {
  AdventurerInspectorCard,
  RaidDefeatModal,
  RaidVictoryModal,
  type InspectedAdventurerSnapshot,
} from './components/CombatModals';
import {
  CoreStatusCard,
  PauseOverlay,
  WaveIntelPopover,
} from './components/DungeonPopovers';
import {
  claimCodexMilestone,
  createEmptyCodexProgress,
  getDmSpellCodexId,
  getElementalSpellCodexId,
  getLootCodexId,
  getMonsterCodexId,
  getTrophyCodexId,
  markCodexEntryRead,
  recordCodexDiscovery,
  syncCodexFromExistingState,
  type CodexProgress,
} from './game/codexData';
import {
  computeLootSellValue,
  getBlackMarketDeal,
  type LootItem,
} from './game/lootCatalog';
import {
  createHudToastQueue,
  dismissHudNotice,
  enqueueHudNotice,
  type HudNoticeKind,
  type HudToastQueueState,
} from './game/hudPolish';
import { OverlordRankModal } from './components/OverlordRankModal';
import { EvolutionChamberModal } from './components/EvolutionChamberModal';
import { PrisonManagerModal } from './components/PrisonManagerModal';
import { LootVaultModal } from './components/LootVaultModal';
import { HowToPlayModal } from './components/HowToPlayModal';
import { SettingsModal } from './components/SettingsModal';
import { CodexModal } from './components/CodexModal';
import { LandscapeGuard } from './components/LandscapeGuard';
import {
  MythicOverlordVictoryModal,
  OnboardingGuideBanner,
  OverlordLedgerModal,
} from './components/OverlordFinaleModals';
import {
  ONBOARDING_INITIATION_BONUS_GOLD,
  createDoubleTapGuard,
  createEmptyLedgerStats,
  createInitialOnboardingState,
  resolveOnboardingHighlight,
  sanitizeLedgerStats,
  sanitizeOnboardingState,
  type OnboardingState,
  type OverlordLedgerStats,
} from './game/overlordFinale';

type ScreenPhase = 'splash' | 'menu' | 'zooming' | 'dungeon' | 'returning';
type ActiveModal = 'none' | 'howtoplay' | 'settings' | 'codex' | 'ledger';
type DungeonPopover = 'none' | 'core' | 'wave' | 'rank' | 'pause';

type InspectedEntity =
  | { kind: 'monster'; id: string }
  | { kind: 'structure'; id: string }
  | null;

const STAFF_PULSE_COOLDOWN_MS = 2000;

function getInitialPhase(): ScreenPhase {
  if (typeof window === 'undefined') return 'splash';
  const params = new URLSearchParams(window.location.search);
  const auto = params.get('autostart');
  if (auto === 'dungeon') return 'dungeon';
  if (auto === '1') return 'menu';
  return 'splash';
}

export default function App() {
  const [phase, setPhase] = useState<ScreenPhase>(getInitialPhase);
  const [activeModal, setActiveModal] = useState<ActiveModal>('none');
  const [dungeonPopover, setDungeonPopover] = useState<DungeonPopover>('none');
  const [cameraMode, setCameraMode] = useState<DungeonCameraMode>('walk');
  const [architectZoom, setArchitectZoom] = useState(1.0);
  const [selectedTile, setSelectedTile] = useState<GridCoord | null>(null);
  const [pulseCooldownRatio, setPulseCooldownRatio] = useState(0);

  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [saveData, setSaveData] = useState<DungeonSaveData | null>(() => loadSaveData());
  const [hasDraggedScene, setHasDraggedScene] = useState(false);

  // Step 3, 4, 5 & 6 Live Dungeon Economy, Progression, Evolution, Prison, Loot & Full Save Hydration
  const [gold, setGold] = useState<number>(() => (saveData ? saveData.gold : 280));
  const [rank, setRank] = useState<DungeonRank>(() =>
    ((saveData?.rank as DungeonRank | undefined) ?? 'E'),
  );
  const [wave, setWave] = useState<number>(() => (saveData ? saveData.wave : 1));
  const [trophies, setTrophies] = useState<TrophyCounts>(() =>
    saveData?.trophies ? { ...createEmptyTrophyCounts(), ...saveData.trophies } : createEmptyTrophyCounts(),
  );
  const [coreLevel, setCoreLevel] = useState<number>(() => saveData?.coreLevel ?? 1);
  const [activeRoomSize, setActiveRoomSize] = useState<RoomSizeId>(
    () => saveData?.activeRoomSize ?? '11x13',
  );
  const [activeTheme, setActiveTheme] = useState<DungeonThemeId>(
    () => saveData?.activeTheme ?? 'obsidian_crypt',
  );
  const [ownedThemes, setOwnedThemes] = useState<DungeonThemeId[]>(() =>
    saveData?.ownedThemes && saveData.ownedThemes.length > 0
      ? saveData.ownedThemes
      : ['obsidian_crypt'],
  );

  const [structures, setStructures] = useState<PlacedStructure[]>(
    () => saveData?.structures ?? [],
  );
  const [monsters, setMonsters] = useState<PlacedMonster[]>(() => saveData?.monsters ?? []);
  const [prisoners, setPrisoners] = useState<CapturedPrisoner[]>(
    () => saveData?.prisoners ?? [],
  );

  // Step 6: E-S Loot Vault, Unread Counter & Black Market State
  const [lootVault, setLootVault] = useState<LootItem[]>(() => saveData?.lootVault ?? []);
  const [unreadLootCount, setUnreadLootCount] = useState<number>(
    () => saveData?.unreadLootCount ?? 0,
  );
  const [vaultOpen, setVaultOpen] = useState<boolean>(false);
  const [vaultEquipTargetMonsterId, setVaultEquipTargetMonsterId] = useState<string | null>(null);
  const [lootDropBanner, setLootDropBanner] = useState<{
    rank: DungeonRank;
    name: string;
    infusedRare?: 'light' | 'darkness' | null;
    id: number;
  } | null>(null);

  // Step 7: Complete 4-Tab Discovery Shadow Codex State (with retroactive sync for existing saves)
  const [codexProgress, setCodexProgress] = useState<CodexProgress>(() => {
    const base = saveData?.codex ?? createEmptyCodexProgress();
    if (!saveData) return base;
    return syncCodexFromExistingState(base, {
      monsters: saveData.monsters ?? [],
      lootVault: saveData.lootVault ?? [],
      trophies: saveData.trophies
        ? { ...createEmptyTrophyCounts(), ...saveData.trophies }
        : createEmptyTrophyCounts(),
      rank: (saveData.rank as DungeonRank | undefined) ?? 'E',
      wave: saveData.wave ?? 1,
    });
  });
  const [hudToastQueue, setHudToastQueue] = useState<HudToastQueueState>(() =>
    createHudToastQueue(),
  );

  // Step 5 Progression, Evolution & Prison Modal State
  const [captureMode, setCaptureMode] = useState<boolean>(false);
  const [evolutionMonsterId, setEvolutionMonsterId] = useState<string | null>(null);
  const [showPrisonModal, setShowPrisonModal] = useState<boolean>(false);
  const [rankUpBanner, setRankUpBanner] = useState<{
    rank: DungeonRank;
    title: string;
    id: number;
  } | null>(null);

  const [shopOpen, setShopOpen] = useState(false);
  const [shopTab, setShopTab] = useState<ShopTabId>('monsters');
  const [demolishMode, setDemolishMode] = useState(false);
  const [activePlacement, setActivePlacement] = useState<ActivePlacementItem | null>(null);
  const [inspectedEntity, setInspectedEntity] = useState<InspectedEntity>(null);

  // Step 4 Live Raid State
  const [raidMode, setRaidMode] = useState(false);
  const [raidSpeed, setRaidSpeed] = useState<1 | 2>(1);
  const [raidHud, setRaidHud] = useState<RaidHudSnapshot | null>(null);
  const [raidCoreHp, setRaidCoreHp] = useState<number | null>(null);
  const [raidLiveGold, setRaidLiveGold] = useState<number>(0);
  const [inspectedAdventurer, setInspectedAdventurer] =
    useState<InspectedAdventurerSnapshot | null>(null);
  const [victorySummary, setVictorySummary] = useState<RaidSummary | null>(null);
  const [defeatInfo, setDefeatInfo] = useState<{
    wave: number;
    recoveryGold: number;
    slainCount: number;
  } | null>(null);
  const [ultraRareBanner, setUltraRareBanner] = useState<{
    element: 'light' | 'darkness';
    id: number;
  } | null>(null);

  // Step 9: Overlord Ledger, Endless Mode, Rank S Coronation Victory, Onboarding & Portrait Auto-Pause
  const [ledger, setLedger] = useState<OverlordLedgerStats>(() =>
    saveData?.ledger ? sanitizeLedgerStats(saveData.ledger) : createEmptyLedgerStats(),
  );
  const [endlessModeUnlocked, setEndlessModeUnlocked] = useState<boolean>(() =>
    Boolean(saveData?.endlessModeUnlocked),
  );
  const [rankSVictoryShown, setRankSVictoryShown] = useState<boolean>(() =>
    Boolean(saveData?.rankSVictoryShown),
  );
  const [showRankSVictoryModal, setShowRankSVictoryModal] = useState<boolean>(false);
  const [onboarding, setOnboarding] = useState<OnboardingState>(() =>
    saveData?.onboarding
      ? sanitizeOnboardingState(saveData.onboarding, saveData.wave)
      : createInitialOnboardingState((saveData?.wave ?? 1) >= 2),
  );
  const [isPortraitLocked, setIsPortraitLocked] = useState<boolean>(false);

  const [toast, setToast] = useState<HudToastMessage | null>(null);
  const [goldDelta, setGoldDelta] = useState<HudGoldDelta | null>(null);

  const transitionTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const deltaTimerRef = useRef<number | null>(null);
  const ultraRareTimerRef = useRef<number | null>(null);
  const rankBannerTimerRef = useRef<number | null>(null);
  const lootBannerTimerRef = useRef<number | null>(null);
  const coronationTimerRef = useRef<number | null>(null);
  const doubleTapGuardRef = useRef(createDoubleTapGuard(380));
  const noticeTimersRef = useRef<Map<number, number>>(new Map());
  const codexProgressRef = useRef<CodexProgress>(codexProgress);
  codexProgressRef.current = codexProgress;
  const entitySeqRef = useRef(100);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const joystickInputRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const arenaApiRef = useRef<DungeonArenaApi | null>(null);
  const activeRaidRef = useRef<RaidSessionState | null>(null);
  const pulseEndTimestampRef = useRef<number>(0);
  const pulseRafRef = useRef<number>(0);

  const coreTier = useMemo(() => getCoreTier(coreLevel), [coreLevel]);
  const might = useMemo(() => computeTotalMight(monsters), [monsters]);
  const routePath = useMemo(
    () => computeShortestPath(buildSolidBlockedSet(structures)),
    [structures],
  );
  const nextRankEval = useMemo(
    () =>
      evaluateNextRankTrial({
        currentRank: rank,
        totalMight: might,
        gold,
        trophies,
      }),
    [rank, might, gold, trophies],
  );
  const prisonCells = useMemo(
    () => structures.filter((s) => s.itemId === 'dungeon_prison_cell'),
    [structures],
  );
  const freePrisonCells = Math.max(0, prisonCells.length - prisoners.length);
  const canToggleCapture =
    isRankUnlocked(rank, PRISON_UNLOCK_RANK) && prisonCells.length > 0;
  const workforceBonuses = useMemo(() => computeWorkforceBonuses(prisoners), [prisoners]);

  const evolutionMonster = useMemo(
    () =>
      evolutionMonsterId
        ? monsters.find((m) => m.id === evolutionMonsterId) ?? null
        : null,
    [evolutionMonsterId, monsters],
  );

  const inspectedMonster = useMemo(() => {
    if (inspectedEntity?.kind !== 'monster') return null;
    const base = monsters.find((m) => m.id === inspectedEntity.id) ?? null;
    if (!base) return null;
    if (raidMode && activeRaidRef.current) {
      const live = activeRaidRef.current.monsters.find((cm) => cm.id === base.id);
      if (live) {
        return {
          ...live.data,
          hp: Math.max(0, Math.ceil(live.hp)),
          maxHp: live.maxHp,
        };
      }
    }
    return base;
  }, [inspectedEntity, monsters, raidMode, raidHud]);

  const inspectedStructure = useMemo(
    () =>
      inspectedEntity?.kind === 'structure'
        ? structures.find((s) => s.id === inspectedEntity.id) ?? null
        : null,
    [inspectedEntity, structures],
  );

  const inspectedPrisoner = useMemo(
    () =>
      inspectedStructure && inspectedStructure.itemId === 'dungeon_prison_cell'
        ? prisoners.find((p) => p.cellStructureId === inspectedStructure.id) ?? null
        : null,
    [inspectedStructure, prisoners],
  );

  const isDungeonPaused =
    phase === 'dungeon' &&
    (isPortraitLocked ||
      showRankSVictoryModal ||
      dungeonPopover === 'pause' ||
      dungeonPopover === 'rank' ||
      activeModal !== 'none' ||
      evolutionMonsterId !== null ||
      showPrisonModal ||
      vaultOpen ||
      victorySummary !== null ||
      defeatInfo !== null);

  const onboardingHighlight = useMemo(() => {
    if (phase !== 'dungeon') return null;
    return resolveOnboardingHighlight({
      onboarding,
      raidMode,
      hasVaultLoot: lootVault.length > 0,
    });
  }, [phase, onboarding, raidMode, lootVault.length]);

  const showToast = useCallback((text: string, tone: HudToastMessage['tone']) => {
    setToast({ id: Date.now() + Math.random(), text, tone });
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const showGoldDelta = useCallback((text: string, positive: boolean) => {
    setGoldDelta({ id: Date.now() + Math.random(), text, positive });
    if (deltaTimerRef.current !== null) window.clearTimeout(deltaTimerRef.current);
    deltaTimerRef.current = window.setTimeout(() => setGoldDelta(null), 950);
  }, []);

  // Sync game state machine to document.body.dataset.state
  useEffect(() => {
    if (phase === 'splash') {
      document.body.dataset.state = 'splash';
    } else if (phase === 'menu' || phase === 'returning') {
      document.body.dataset.state = 'title';
    } else if (phase === 'dungeon' && isDungeonPaused) {
      document.body.dataset.state = 'paused';
    } else {
      document.body.dataset.state = 'playing';
    }
  }, [phase, isDungeonPaused]);

  useEffect(() => {
    saveSettings(settings);
    dungeonAudio.applySettings(settings);
  }, [settings]);

  // Step 8: Adaptive 3-Layer Music State Sync (Menu/Build <-> Active Raid <-> Boss/Ultra-Rare Swell)
  useEffect(() => {
    const inActiveRaid = phase === 'dungeon' && raidMode && !victorySummary && !defeatInfo;
    const bossOrRareActive = inActiveRaid && Boolean(raidHud?.activeThreat);
    dungeonAudio.setMusicState(inActiveRaid ? 'raid' : 'build', bossOrRareActive);
  }, [phase, raidMode, victorySummary, defeatInfo, raidHud?.activeThreat]);

  // Step 5, 6, 7 & 9 Full On-Device Auto-Save whenever active Dungeon state updates (outside live raid ticks)
  useEffect(() => {
    if (phase !== 'dungeon' || raidMode) return;
    const snapshot: DungeonSaveData = {
      gold,
      rank,
      wave,
      codexUnlockedCount: codexProgress.discoveredIds.length,
      updatedAt: Date.now(),
      coreLevel,
      activeRoomSize,
      activeTheme,
      ownedThemes,
      trophies,
      structures,
      monsters,
      prisoners,
      lootVault,
      unreadLootCount,
      codex: codexProgress,
      ledger,
      endlessModeUnlocked,
      rankSVictoryShown,
      onboarding,
    };
    saveSaveData(snapshot);
    setSaveData(snapshot);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    phase,
    raidMode,
    gold,
    rank,
    wave,
    coreLevel,
    activeRoomSize,
    activeTheme,
    ownedThemes,
    trophies,
    structures,
    monsters,
    prisoners,
    lootVault,
    unreadLootCount,
    codexProgress,
    ledger,
    endlessModeUnlocked,
    rankSVictoryShown,
    onboarding,
  ]);

  // Step 7 & 9: Keep synced Codex, Ledger & Onboarding progress persisted if updated on Main Menu when a save exists
  useEffect(() => {
    if (phase !== 'menu' || !saveData) return;
    const syncedCount = codexProgress.discoveredIds.length;
    if (
      saveData.codexUnlockedCount === syncedCount &&
      saveData.codex === codexProgress &&
      saveData.gold === gold &&
      saveData.ledger === ledger &&
      saveData.onboarding === onboarding
    ) {
      return;
    }
    const updated: DungeonSaveData = {
      ...saveData,
      gold,
      codexUnlockedCount: syncedCount,
      codex: codexProgress,
      ledger,
      endlessModeUnlocked,
      rankSVictoryShown,
      onboarding,
      updatedAt: Date.now(),
    };
    saveSaveData(updated);
    setSaveData(updated);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, codexProgress, gold, ledger, onboarding, endlessModeUnlocked, rankSVictoryShown]);

  // Step 9: Auto-advance Wave 1 Guided Onboarding (Step 1 -> 2 when first monster summoned; Step 2 -> 3 when Wave 1 cleared)
  useEffect(() => {
    if (phase !== 'dungeon' || onboarding.status !== 'active') return;
    if (onboarding.step === 1 && monsters.length >= 1) {
      setOnboarding((prev) =>
        prev.status === 'active' && prev.step === 1 ? { ...prev, step: 2 } : prev,
      );
    } else if (onboarding.step === 2 && !raidMode && wave >= 2) {
      setOnboarding((prev) =>
        prev.status === 'active' && prev.step === 2 ? { ...prev, step: 3 } : prev,
      );
    }
  }, [phase, onboarding.status, onboarding.step, monsters.length, raidMode, wave]);

  const enqueueNotice = useCallback(
    (params: {
      kind: HudNoticeKind;
      title: string;
      subtitle?: string;
      accentHex: string;
      ultraRare?: boolean;
      durationMs?: number;
    }) => {
      const id = Date.now() + Math.random();
      const durationMs = params.durationMs ?? 3000;
      setHudToastQueue((prev) =>
        enqueueHudNotice(prev, {
          id,
          kind: params.kind,
          title: params.title,
          subtitle: params.subtitle,
          accentHex: params.accentHex,
          ultraRare: params.ultraRare,
          durationMs,
        }),
      );
    },
    [],
  );

  // Schedule independent auto-dismiss timers for currently visible 2-slot notices
  useEffect(() => {
    const visibleIds = new Set(hudToastQueue.visible.map((n) => n.id));
    for (const notice of hudToastQueue.visible) {
      if (!noticeTimersRef.current.has(notice.id)) {
        const timer = window.setTimeout(() => {
          noticeTimersRef.current.delete(notice.id);
          setHudToastQueue((prev) => dismissHudNotice(prev, notice.id));
        }, notice.durationMs);
        noticeTimersRef.current.set(notice.id, timer);
      }
    }
    noticeTimersRef.current.forEach((timer, id) => {
      if (!visibleIds.has(id)) {
        window.clearTimeout(timer);
        noticeTimersRef.current.delete(id);
      }
    });
  }, [hudToastQueue.visible]);

  const clearQueuedNotices = useCallback(() => {
    noticeTimersRef.current.forEach((t) => window.clearTimeout(t));
    noticeTimersRef.current.clear();
    setHudToastQueue(createHudToastQueue());
  }, []);

  const unlockCodexEntry = useCallback(
    (entryId: string, opts?: { rank?: DungeonRank }) => {
      const res = recordCodexDiscovery(codexProgressRef.current, entryId, opts);
      if (!res.entry) return;
      if (!res.isNewEntry && !res.isNewRankPip) return;

      codexProgressRef.current = res.next;
      setCodexProgress(res.next);

      const shouldNotify =
        res.isNewEntry || (opts?.rank === 'S' && res.isNewRankPip);
      if (!shouldNotify) return;

      const isUltra = res.isUltraRare;
      const title = isUltra
        ? `★ ULTRA-RARE CODEX: ${res.entry.name}! ★`
        : `NEW CODEX: ${res.entry.name}`;
      const subtitle =
        opts?.rank && res.entry.gear?.tracksRankPips
          ? `Rank ${opts.rank} ${res.entry.gear.subCategoryLabel} Recorded`
          : res.entry.lockedSlotLabel;

      dungeonAudio.playCodexUnlock(isUltra);
      if (isUltra) {
        dungeonAudio.triggerHaptic('celebrate', settingsRef.current);
      }

      enqueueNotice({
        kind: 'codex',
        title,
        subtitle,
        accentHex: isUltra ? '#FDE047' : '#FBBF24',
        ultraRare: isUltra,
        durationMs: 2900,
      });
    },
    [enqueueNotice],
  );

  const handleMarkCodexEntryRead = useCallback((entryId: string) => {
    const next = markCodexEntryRead(codexProgressRef.current, entryId);
    if (next === codexProgressRef.current) return;
    codexProgressRef.current = next;
    setCodexProgress(next);
  }, []);

  const handleClaimCodexMilestone = useCallback(
    (threshold: number) => {
      if (!doubleTapGuardRef.current.allow(`codex-milestone-${threshold}`)) return;
      const { next, rewardGold } = claimCodexMilestone(
        codexProgressRef.current,
        threshold,
      );
      if (rewardGold <= 0) return;
      codexProgressRef.current = next;
      setCodexProgress(next);
      setGold((g) => g + rewardGold);
      setLedger((prev) => ({
        ...prev,
        totalGoldPlundered: prev.totalGoldPlundered + rewardGold,
      }));
      dungeonAudio.playGoldChime();
      dungeonAudio.triggerHaptic('confirm', settingsRef.current);
      showGoldDelta(`+${rewardGold} G`, true);
      showToast(
        `✦ Codex Bounty Claimed (${threshold} Discoveries): +${rewardGold} G!`,
        'gold',
      );
    },
    [showGoldDelta, showToast],
  );

  const unlockAudio = useCallback(() => {
    dungeonAudio.unlockAndStart(settingsRef.current);
  }, []);

  useEffect(() => {
    const handleFirstGesture = () => {
      dungeonAudio.unlockAndStart(settingsRef.current);
    };
    window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
    window.addEventListener('keydown', handleFirstGesture, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current !== null) window.clearTimeout(transitionTimerRef.current);
      noticeTimersRef.current.forEach((t) => window.clearTimeout(t));
      noticeTimersRef.current.clear();
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (deltaTimerRef.current !== null) window.clearTimeout(deltaTimerRef.current);
      if (ultraRareTimerRef.current !== null) window.clearTimeout(ultraRareTimerRef.current);
      if (rankBannerTimerRef.current !== null) window.clearTimeout(rankBannerTimerRef.current);
      if (lootBannerTimerRef.current !== null) window.clearTimeout(lootBannerTimerRef.current);
      if (coronationTimerRef.current !== null) window.clearTimeout(coronationTimerRef.current);
      cancelAnimationFrame(pulseRafRef.current);
    };
  }, []);

  const handleUpdateSettings = useCallback((patch: Partial<GameSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleToggleMute = useCallback(() => {
    unlockAudio();
    setSettings((prev) => {
      const nextMuted = !prev.muted;
      const next = { ...prev, muted: nextMuted };
      dungeonAudio.applySettings(next);
      if (!nextMuted) dungeonAudio.playStoneClick();
      dungeonAudio.triggerHaptic('light', next);
      return next;
    });
  }, [unlockAudio]);

  const handleEnterDungeon = useCallback(() => {
    if (phase !== 'menu' || activeModal !== 'none') return;
    if (!doubleTapGuardRef.current.allow('enter-dungeon')) return;
    unlockAudio();
    dungeonAudio.playEnterDungeon();
    dungeonAudio.triggerHaptic('medium', settingsRef.current);
    setPhase('zooming');

    if (transitionTimerRef.current !== null) window.clearTimeout(transitionTimerRef.current);
    transitionTimerRef.current = window.setTimeout(() => {
      setCameraMode('walk');
      setSelectedTile(null);
      setDungeonPopover('none');
      setActiveModal('none');
      setShopOpen(false);
      setDemolishMode(false);
      setActivePlacement(null);
      setInspectedEntity(null);
      setArchitectZoom(1.0);
      setPhase('dungeon');
      transitionTimerRef.current = null;
    }, 650);
  }, [phase, activeModal, unlockAudio]);

  const completeOnboardingStep3 = useCallback(() => {
    setOnboarding((prev) => {
      if (prev.status !== 'active' || prev.step !== 3) return prev;
      if (!prev.rewardClaimed) {
        setGold((g) => g + ONBOARDING_INITIATION_BONUS_GOLD);
        setLedger((l) => ({
          ...l,
          totalGoldPlundered: l.totalGoldPlundered + ONBOARDING_INITIATION_BONUS_GOLD,
        }));
        dungeonAudio.playGoldChime();
        dungeonAudio.triggerHaptic('confirm', settingsRef.current);
        showGoldDelta(`+${ONBOARDING_INITIATION_BONUS_GOLD} G`, true);
        showToast(
          `✦ +${ONBOARDING_INITIATION_BONUS_GOLD} G OVERLORD INITIATION BONUS!`,
          'gold',
        );
      }
      return { status: 'completed', step: 3, rewardClaimed: true };
    });
  }, [showGoldDelta, showToast]);

  const handleSkipOnboarding = useCallback(() => {
    unlockAudio();
    dungeonAudio.playStoneClick();
    setOnboarding((prev) => ({ ...prev, status: 'skipped' }));
  }, [unlockAudio]);

  const handleReplayOnboarding = useCallback(() => {
    unlockAudio();
    dungeonAudio.playStoneClick();
    setOnboarding((prev) => ({
      status: 'active',
      step: 1,
      rewardClaimed: prev.rewardClaimed,
    }));
    setActiveModal('none');
    if (phase === 'dungeon') {
      setDungeonPopover('none');
      showToast('Wave 1 Guided Tips reactivated!', 'gold');
    } else if (phase === 'menu') {
      dungeonAudio.playEnterDungeon();
      setPhase('zooming');
      if (transitionTimerRef.current !== null) window.clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = window.setTimeout(() => {
        setCameraMode('walk');
        setSelectedTile(null);
        setDungeonPopover('none');
        setShopOpen(false);
        setDemolishMode(false);
        setActivePlacement(null);
        setInspectedEntity(null);
        setArchitectZoom(1.0);
        setPhase('dungeon');
        transitionTimerRef.current = null;
      }, 650);
    }
  }, [unlockAudio, phase, showToast]);

  const handleReturnToMainMenu = useCallback(() => {
    unlockAudio();
    dungeonAudio.playModalSlide(false);
    dungeonAudio.triggerHaptic('light', settingsRef.current);
    activeRaidRef.current = null;
    arenaApiRef.current?.clearRaidVisuals();
    setRaidMode(false);
    setRaidHud(null);
    setRaidCoreHp(null);
    setRaidLiveGold(0);
    setInspectedAdventurer(null);
    setVictorySummary(null);
    setDefeatInfo(null);
    setShowRankSVictoryModal(false);
    if (coronationTimerRef.current !== null) {
      window.clearTimeout(coronationTimerRef.current);
      coronationTimerRef.current = null;
    }
    setUltraRareBanner(null);
    setLootDropBanner(null);
    clearQueuedNotices();
    setVaultOpen(false);
    setVaultEquipTargetMonsterId(null);
    setDungeonPopover('none');
    setActiveModal('none');
    setSelectedTile(null);
    setShopOpen(false);
    setDemolishMode(false);
    setActivePlacement(null);
    setInspectedEntity(null);
    joystickInputRef.current.x = 0;
    joystickInputRef.current.y = 0;
    setPhase('returning');

    if (transitionTimerRef.current !== null) window.clearTimeout(transitionTimerRef.current);
    transitionTimerRef.current = window.setTimeout(() => {
      setPhase('menu');
      transitionTimerRef.current = null;
    }, 400);
  }, [unlockAudio, clearQueuedNotices]);

  const handleOpenModal = useCallback(
    (modal: ActiveModal) => {
      unlockAudio();
      dungeonAudio.playStoneClick();
      dungeonAudio.playModalSlide(true);
      dungeonAudio.triggerHaptic('light', settingsRef.current);
      setActiveModal(modal);
    },
    [unlockAudio],
  );

  const handleCloseModal = useCallback(() => {
    unlockAudio();
    dungeonAudio.playModalSlide(false);
    dungeonAudio.triggerHaptic('light', settingsRef.current);
    setActiveModal('none');
  }, [unlockAudio]);

  const handlePlayClick = useCallback(() => {
    unlockAudio();
    dungeonAudio.playStoneClick();
    dungeonAudio.triggerHaptic('light', settingsRef.current);
  }, [unlockAudio]);

  const handlePlayDisabledFeedback = useCallback(() => {
    unlockAudio();
    dungeonAudio.playSoftThud();
  }, [unlockAudio]);

  const handleSfxSliderRelease = useCallback(() => {
    unlockAudio();
    dungeonAudio.playGoldChime();
    dungeonAudio.triggerHaptic('light', settingsRef.current);
  }, [unlockAudio]);

  const handleHapticsEnabledNow = useCallback(() => {
    dungeonAudio.triggerHaptic('confirm', {
      ...settingsRef.current,
      hapticsEnabled: true,
    });
  }, []);

  const handleResetProgress = useCallback(() => {
    clearSaveData();
    doubleTapGuardRef.current.reset();
    if (coronationTimerRef.current !== null) {
      window.clearTimeout(coronationTimerRef.current);
      coronationTimerRef.current = null;
    }
    activeRaidRef.current = null;
    arenaApiRef.current?.clearRaidVisuals();
    setRaidMode(false);
    setRaidHud(null);
    setRaidCoreHp(null);
    setRaidLiveGold(0);
    setInspectedAdventurer(null);
    setVictorySummary(null);
    setDefeatInfo(null);
    setShowRankSVictoryModal(false);
    setSaveData(null);
    setGold(280);
    setRank('E');
    setWave(1);
    setTrophies(createEmptyTrophyCounts());
    setCoreLevel(1);
    setActiveRoomSize('11x13');
    setStructures([]);
    setMonsters([]);
    setPrisoners([]);
    setLootVault([]);
    setUnreadLootCount(0);
    setVaultOpen(false);
    setVaultEquipTargetMonsterId(null);
    setLootDropBanner(null);
    setCaptureMode(false);
    setEvolutionMonsterId(null);
    setShowPrisonModal(false);
    setRankUpBanner(null);
    setActiveTheme('obsidian_crypt');
    setOwnedThemes(['obsidian_crypt']);
    setSelectedTile(null);
    setInspectedEntity(null);
    setActivePlacement(null);
    setDemolishMode(false);
    setShopOpen(false);
    setLedger(createEmptyLedgerStats());
    setEndlessModeUnlocked(false);
    setRankSVictoryShown(false);
    setOnboarding(createInitialOnboardingState(false));
    const emptyCodex = createEmptyCodexProgress();
    codexProgressRef.current = emptyCodex;
    setCodexProgress(emptyCodex);
    clearQueuedNotices();
    dungeonAudio.playGoldChime();
    dungeonAudio.triggerHaptic('medium', settingsRef.current);
  }, [clearQueuedNotices]);

  const handleUserDragStart = useCallback(() => {
    unlockAudio();
    setHasDraggedScene(true);
  }, [unlockAudio]);

  // --- Gameplay Camera & Pulse ---
  const handleToggleCameraMode = useCallback(() => {
    unlockAudio();
    setCameraMode((prev) => {
      const next: DungeonCameraMode = prev === 'walk' ? 'architect' : 'walk';
      dungeonAudio.playCameraMorph(next === 'architect');
      dungeonAudio.triggerHaptic('light', settingsRef.current);
      if (next === 'walk') {
        setSelectedTile(null);
        setShopOpen(false);
        setDemolishMode(false);
        setActivePlacement(null);
        setInspectedEntity(null);
      }
      return next;
    });
  }, [unlockAudio]);

  const handleTriggerStaffPulse = useCallback(() => {
    if (raidMode) {
      unlockAudio();
      arenaApiRef.current?.castDmSpell('shadow_bolt');
      return;
    }
    const now = performance.now();
    if (now < pulseEndTimestampRef.current || cameraMode !== 'walk') return;
    unlockAudio();
    dungeonAudio.playStaffPulse();
    dungeonAudio.triggerHaptic('medium', settingsRef.current);
    arenaApiRef.current?.triggerStaffPulse();

    pulseEndTimestampRef.current = now + STAFF_PULSE_COOLDOWN_MS;
    setPulseCooldownRatio(1);

    cancelAnimationFrame(pulseRafRef.current);
    const updateCooldown = () => {
      const remaining = pulseEndTimestampRef.current - performance.now();
      if (remaining <= 0) {
        setPulseCooldownRatio(0);
        return;
      }
      setPulseCooldownRatio(remaining / STAFF_PULSE_COOLDOWN_MS);
      pulseRafRef.current = requestAnimationFrame(updateCooldown);
    };
    pulseRafRef.current = requestAnimationFrame(updateCooldown);
  }, [raidMode, cameraMode, unlockAudio]);

  // --- Step 4 Live Combat Raid Lifecycle Handlers ---
  const handleStartRaid = useCallback(() => {
    if (raidMode) return;
    if (!doubleTapGuardRef.current.allow('start-raid')) return;
    unlockAudio();
    setShopOpen(false);
    setVaultOpen(false);
    setVaultEquipTargetMonsterId(null);
    setDemolishMode(false);
    setActivePlacement(null);
    setSelectedTile(null);
    setInspectedEntity(null);
    setInspectedAdventurer(null);
    setDungeonPopover('none');
    setVictorySummary(null);
    setDefeatInfo(null);

    const startPositions = arenaApiRef.current?.getMonsterWorldPositions();
    const session = createRaidSession({
      wave,
      coreLevel,
      monsters,
      monsterStartPositions: startPositions,
      structures,
      captureMode: canToggleCapture && captureMode && freePrisonCells > 0,
      freePrisonCells,
      trapDamageBonusPct: workforceBonuses.trapDamageBonusPct,
      dmCooldownReductionPct: workforceBonuses.dmCooldownReductionPct,
      minerBonusGold: workforceBonuses.minerGoldPerWave,
      endlessMode: endlessModeUnlocked,
    });
    activeRaidRef.current = session;
    setRaidCoreHp(session.coreHp);
    setRaidLiveGold(0);
    setRaidHud({
      defeatedFoes: 0,
      totalFoes: session.totalFoes,
      dmCooldowns: { ...session.dmCooldowns },
      recallCooldown: 0,
      endangeredMonsterId: null,
      endangeredMonsterName: null,
      activeThreat: null,
    });
    setRaidMode(true);
    dungeonAudio.playRaidHorn();
    dungeonAudio.triggerHaptic('medium', settingsRef.current);
    showToast(
      endlessModeUnlocked && wave >= 27
        ? `★ ENDLESS EXPEDITION WAVE ${wave}! Defend the Overlord Core!`
        : `⚔ WAVE ${wave} RAID BEGUN! Defend the Core!`,
      endlessModeUnlocked && wave >= 27 ? 'gold' : 'violet',
    );
  }, [
    raidMode,
    unlockAudio,
    wave,
    coreLevel,
    monsters,
    structures,
    canToggleCapture,
    captureMode,
    freePrisonCells,
    workforceBonuses,
    endlessModeUnlocked,
    showToast,
  ]);

  const handleToggleRaidSpeed = useCallback(() => {
    unlockAudio();
    dungeonAudio.playStoneClick();
    dungeonAudio.triggerHaptic('light', settingsRef.current);
    setRaidSpeed((prev) => (prev === 1 ? 2 : 1));
  }, [unlockAudio]);

  const handleCastDmSpell = useCallback(
    (spellId: DmSpellId) => {
      if (!raidMode) return;
      unlockAudio();
      dungeonAudio.triggerHaptic('medium', settingsRef.current);
      arenaApiRef.current?.castDmSpell(spellId);
    },
    [raidMode, unlockAudio],
  );

  const handleLockThreatTarget = useCallback(
    (adventurerId: string) => {
      if (!raidMode) return;
      unlockAudio();
      dungeonAudio.playStoneClick();
      dungeonAudio.triggerHaptic('light', settingsRef.current);
      arenaApiRef.current?.targetAdventurer(adventurerId);
    },
    [raidMode, unlockAudio],
  );

  const handleRecallMonster = useCallback(
    (monsterId: string) => {
      if (!raidMode) return;
      unlockAudio();
      dungeonAudio.triggerHaptic('medium', settingsRef.current);
      arenaApiRef.current?.recallMonster(monsterId);
      setInspectedEntity((cur) =>
        cur?.kind === 'monster' && cur.id === monsterId ? null : cur,
      );
    },
    [raidMode, unlockAudio],
  );

  const handleRaidHudUpdate = useCallback(
    (
      hud: RaidHudSnapshot,
      liveCoreHp: number,
      liveGoldEarned: number,
      inspectedAdv: InspectedAdventurerSnapshot | null,
    ) => {
      setRaidHud(hud);
      setRaidCoreHp(liveCoreHp);
      setRaidLiveGold(liveGoldEarned);
      setInspectedAdventurer((prev) => {
        if (!prev) return null;
        return inspectedAdv && inspectedAdv.alive ? inspectedAdv : null;
      });
    },
    [],
  );

  const handleUltraRareArrival = useCallback((element: 'light' | 'darkness') => {
    const id = Date.now() + Math.random();
    setUltraRareBanner({ element, id });
    setLedger((prev) => ({
      ...prev,
      ultraRareMagesSeen: prev.ultraRareMagesSeen + 1,
    }));
    if (ultraRareTimerRef.current !== null) window.clearTimeout(ultraRareTimerRef.current);
    ultraRareTimerRef.current = window.setTimeout(() => setUltraRareBanner(null), 4600);
  }, []);

  const handleMonsterRecalled = useCallback(() => {
    setLedger((prev) => ({
      ...prev,
      tacticalRecallsSaved: prev.tacticalRecallsSaved + 1,
    }));
  }, []);

  // --- Step 6: Loot Drops, Loot Vault, Black Market & Monster Gear Handlers ---
  const handleOpenVault = useCallback(
    (targetMonsterId?: string | null) => {
      unlockAudio();
      dungeonAudio.playVaultOpen();
      dungeonAudio.triggerHaptic('light', settingsRef.current);
      setShopOpen(false);
      setDungeonPopover('none');
      setUnreadLootCount(0);
      setVaultEquipTargetMonsterId(targetMonsterId ?? null);
      setVaultOpen(true);
      completeOnboardingStep3();
    },
    [unlockAudio, completeOnboardingStep3],
  );

  const handleLootDropped = useCallback(
    (item: LootItem) => {
      if (item.rank === 'S' || item.infusedRare) {
        dungeonAudio.triggerHaptic('celebrate', settingsRef.current);
        const id = Date.now() + Math.random();
        setLootDropBanner({
          rank: item.rank,
          name: item.name,
          infusedRare: item.infusedRare,
          id,
        });
        if (lootBannerTimerRef.current !== null) window.clearTimeout(lootBannerTimerRef.current);
        lootBannerTimerRef.current = window.setTimeout(() => setLootDropBanner(null), 4200);
        enqueueNotice({
          kind: 'loot',
          title: `★ S-RANK DROP: ${item.name}`,
          subtitle: 'Tap the glowing 3D beam to claim!',
          accentHex: '#FACC15',
          ultraRare: true,
          durationMs: 3600,
        });
      } else if (item.rank === 'A') {
        dungeonAudio.triggerHaptic('medium', settingsRef.current);
        enqueueNotice({
          kind: 'loot',
          title: `A-RANK RELIC: ${item.name}`,
          subtitle: 'Dropped on the cavern floor!',
          accentHex: '#F97316',
          durationMs: 3200,
        });
      }
    },
    [enqueueNotice],
  );

  const handleCoreDamaged = useCallback(() => {
    dungeonAudio.triggerHaptic('urgent', settingsRef.current);
  }, []);

  const handleMonsterLowHp = useCallback(() => {
    dungeonAudio.triggerHaptic('urgent', settingsRef.current);
  }, []);

  const handleMonsterPermadeath = useCallback(
    (monsterName: string, level: number, lostGearName?: string) => {
      dungeonAudio.triggerHaptic('urgent', settingsRef.current);
      enqueueNotice({
        kind: 'permadeath',
        title: `PERMADEATH: ${monsterName} (Lv ${level})`,
        subtitle: lostGearName
          ? `${lostGearName} was lost forever!`
          : 'Fell defending the Dungeon Core',
        accentHex: '#EF4444',
        durationMs: 3600,
      });
    },
    [enqueueNotice],
  );

  const handleLootCollected = useCallback(
    (item: LootItem) => {
      setLootVault((prev) => {
        if (prev.some((existing) => existing.id === item.id)) return prev;
        return [item, ...prev];
      });
      setUnreadLootCount((c) => c + 1);
      if (item.rank === 'S') {
        setLedger((prev) => ({
          ...prev,
          sRankLootFound: prev.sRankLootFound + 1,
        }));
      }
      unlockCodexEntry(getLootCodexId(item), { rank: item.rank });
    },
    [unlockCodexEntry],
  );

  const handleRaidSpellCast = useCallback(
    (spellId: string) => {
      if (spellId.startsWith('dm:')) {
        unlockCodexEntry(getDmSpellCodexId(spellId.slice(3)));
      } else {
        unlockCodexEntry(getElementalSpellCodexId(spellId));
      }
    },
    [unlockCodexEntry],
  );

  const handleRaidAdventurerSlain = useCallback(
    (advRank: DungeonRank) => {
      unlockCodexEntry(getTrophyCodexId(advRank));
      setLedger((prev) => ({
        ...prev,
        slainByRank: {
          ...prev.slainByRank,
          [advRank]: prev.slainByRank[advRank] + 1,
        },
      }));
    },
    [unlockCodexEntry],
  );

  const handleSellLootItem = useCallback(
    (itemId: string) => {
      if (!doubleTapGuardRef.current.allow(`sell-loot-${itemId}`)) return;
      const target = lootVault.find((it) => it.id === itemId);
      if (!target) return;
      unlockAudio();
      const deal = getBlackMarketDeal(wave);
      const payout = computeLootSellValue(target, deal);
      setLootVault((prev) => prev.filter((it) => it.id !== itemId));
      setGold((g) => g + payout);
      setLedger((prev) => ({
        ...prev,
        totalGoldPlundered: prev.totalGoldPlundered + payout,
      }));
      dungeonAudio.playGoldChime();
      dungeonAudio.triggerHaptic('light', settingsRef.current);
      showGoldDelta(`+${payout} G`, true);
      showToast(`Sold ${target.name} for +${payout} G!`, 'gold');
    },
    [lootVault, wave, unlockAudio, showGoldDelta, showToast],
  );

  const handleQuickSellLoot = useCallback(
    (mode: 'E' | 'ED') => {
      if (!doubleTapGuardRef.current.allow(`quicksell-${mode}`)) return;
      const deal = getBlackMarketDeal(wave);
      const toSell = lootVault.filter((it) =>
        mode === 'E' ? it.rank === 'E' : it.rank === 'E' || it.rank === 'D',
      );
      if (toSell.length === 0) return;
      unlockAudio();
      const sellIds = new Set(toSell.map((it) => it.id));
      const totalGold = toSell.reduce((acc, it) => acc + computeLootSellValue(it, deal), 0);
      setLootVault((prev) => prev.filter((it) => !sellIds.has(it.id)));
      setGold((g) => g + totalGold);
      setLedger((prev) => ({
        ...prev,
        totalGoldPlundered: prev.totalGoldPlundered + totalGold,
      }));
      dungeonAudio.playQuickSellCascade();
      dungeonAudio.triggerHaptic('medium', settingsRef.current);
      showGoldDelta(`+${totalGold} G`, true);
      showToast(
        `Quick-Sold ${toSell.length} Rank ${mode === 'E' ? 'E' : 'E & D'} items for +${totalGold} G!`,
        'gold',
      );
    },
    [lootVault, wave, unlockAudio, showGoldDelta, showToast],
  );

  const handleEquipLootToMonster = useCallback(
    (itemId: string, monsterId: string) => {
      const item = lootVault.find((it) => it.id === itemId);
      const monster = monsters.find((m) => m.id === monsterId);
      if (!item || !monster) return;
      unlockAudio();
      const previousGear = monster.equippedItem ?? null;

      setLootVault((prev) => {
        const withoutNew = prev.filter((it) => it.id !== itemId);
        return previousGear ? [previousGear, ...withoutNew] : withoutNew;
      });
      setMonsters((prev) =>
        prev.map((m) => (m.id === monsterId ? { ...m, equippedItem: item } : m)),
      );
      dungeonAudio.playEquipGear();
      dungeonAudio.triggerHaptic('confirm', settingsRef.current);
      arenaApiRef.current?.spawnTileBurst(monster.col, monster.row, true);
      showToast(
        previousGear
          ? `Equipped ${item.name} on ${monster.name} (${previousGear.name} returned to Vault)`
          : `Equipped ${item.name} on ${monster.name}! (+${item.mightBonus} Might)`,
        'violet',
      );

      if (vaultEquipTargetMonsterId) {
        setVaultOpen(false);
        setVaultEquipTargetMonsterId(null);
      }
    },
    [lootVault, monsters, vaultEquipTargetMonsterId, unlockAudio, showToast],
  );

  const handleUnequipMonsterGear = useCallback(
    (monsterId: string) => {
      const monster = monsters.find((m) => m.id === monsterId);
      if (!monster || !monster.equippedItem) return;
      unlockAudio();
      const returned = monster.equippedItem;
      setMonsters((prev) =>
        prev.map((m) => (m.id === monsterId ? { ...m, equippedItem: null } : m)),
      );
      setLootVault((prev) => [returned, ...prev]);
      dungeonAudio.playStoneClick();
      dungeonAudio.triggerHaptic('light', settingsRef.current);
      showToast(`Unequipped ${returned.name} → stored safely in Loot Vault.`, 'gold');
    },
    [monsters, unlockAudio, showToast],
  );

  const handleRaidFinished = useCallback(
    (outcome: 'victory' | 'defeat') => {
      const raid = activeRaidRef.current;
      if (!raid) return;
      setInspectedAdventurer(null);
      setInspectedEntity(null);

      // Apply True Permadeath + surviving XP/Level updates immediately to Garrison!
      const slainIds = new Set(raid.slainMonsters.map((s) => s.id));
      const survivorMap = new Map(
        raid.monsters.filter((m) => m.alive).map((m) => [m.id, m.data]),
      );
      setMonsters((prev) =>
        prev
          .filter((m) => !slainIds.has(m.id))
          .map((m) => {
            const updated = survivorMap.get(m.id);
            return updated ? { ...updated, hp: updated.maxHp } : m;
          }),
      );

      // Record Hall of the Fallen losses (single authoritative update per raid)
      if (raid.slainMonsters.length > 0) {
        const legLost = raid.slainMonsters.filter(
          (s) => s.lostGearRank === 'A' || s.lostGearRank === 'S',
        ).length;
        const last = raid.slainMonsters[raid.slainMonsters.length - 1];
        setLedger((prev) => ({
          ...prev,
          monstersLostForever: prev.monstersLostForever + raid.slainMonsters.length,
          legendaryGearLost: prev.legendaryGearLost + legLost,
          lastFallen: {
            name: last.name,
            level: last.level,
            stage: last.stage ?? 1,
            lostGearName: last.lostGearName,
          },
        }));
      }

      if (outcome === 'victory') {
        dungeonAudio.playRaidVictory();
        dungeonAudio.triggerHaptic('confirm', settingsRef.current);
        const summary = buildRaidSummary(raid);
        if (summary.trophies.length > 0) {
          setTrophies((prev) => addTrophiesToCounts(prev, summary.trophies));
        }
        const nextGold = gold + summary.goldEarned;
        setGold(nextGold);
        setLedger((prev) => ({
          ...prev,
          highestWaveReached: Math.max(prev.highestWaveReached, raid.wave),
          totalGoldPlundered: prev.totalGoldPlundered + summary.goldEarned,
        }));
        setRaidLiveGold(0);
        if (summary.goldEarned > 0) {
          showGoldDelta(`+${summary.goldEarned} G`, true);
        }
        setVictorySummary(summary);
      } else {
        dungeonAudio.playRaidDefeat();
        dungeonAudio.triggerHaptic('medium', settingsRef.current);
        const recoveryGold = computeRecoveryBonusGold(raid.wave);
        setRaidLiveGold(0);
        setDefeatInfo({
          wave: raid.wave,
          recoveryGold,
          slainCount: raid.slainMonsters.length,
        });
      }
    },
    [gold, showGoldDelta],
  );

  // --- Step 5: Walk Zoom, Organic Rank-Up, 7-Stage Evolution, Elemental Infusion & Prison Handlers ---
  const handleWalkZoomChange = useCallback((zoom: number) => {
    const clamped = clampWalkZoom(zoom);
    setSettings((prev) =>
      Math.abs(prev.walkZoom - clamped) < 0.005 ? prev : { ...prev, walkZoom: clamped },
    );
  }, []);

  const handleStepWalkZoom = useCallback(
    (delta: number) => {
      unlockAudio();
      dungeonAudio.playStoneClick();
      arenaApiRef.current?.stepWalkZoom(delta);
    },
    [unlockAudio],
  );

  const handleClaimRankUp = useCallback(() => {
    if (!nextRankEval || !nextRankEval.allMet) return;
    if (!doubleTapGuardRef.current.allow('claim-rank-up')) return;
    unlockAudio();
    const nextRank = nextRankEval.targetRank;
    const isRankS = nextRank === 'S';
    const tribute = nextRankEval.trial.goldTribute;
    setGold((g) => Math.max(0, g - tribute));
    setRank(nextRank);
    setDungeonPopover('none');
    if (isRankS) {
      dungeonAudio.playOverlordCoronationFanfare();
      dungeonAudio.triggerHaptic('celebrate', settingsRef.current);
    } else {
      dungeonAudio.playRankUpFanfare();
      dungeonAudio.triggerHaptic('celebrate', settingsRef.current);
    }
    arenaApiRef.current?.triggerRankUpCelebration(isRankS);
    showGoldDelta(`-${tribute} G`, false);

    const bannerId = Date.now() + Math.random();
    setRankUpBanner({ rank: nextRank, title: RANK_TITLES[nextRank], id: bannerId });
    if (rankBannerTimerRef.current !== null) window.clearTimeout(rankBannerTimerRef.current);
    rankBannerTimerRef.current = window.setTimeout(() => setRankUpBanner(null), 4600);

    // Record newly unlocked Overlord DM Spell in the Shadow Codex!
    if (nextRank === 'D') unlockCodexEntry(getDmSpellCodexId('dark_rally'));
    else if (nextRank === 'C') unlockCodexEntry(getDmSpellCodexId('overcharge'));
    else if (nextRank === 'A') unlockCodexEntry(getDmSpellCodexId('void_rift'));

    // Step 9: First-time Rank S Ascension triggers 1400ms 3D Coronation -> Grand Victory Modal
    if (isRankS && !rankSVictoryShown) {
      if (coronationTimerRef.current !== null) window.clearTimeout(coronationTimerRef.current);
      coronationTimerRef.current = window.setTimeout(() => {
        setRankSVictoryShown(true);
        setShowRankSVictoryModal(true);
        coronationTimerRef.current = null;
      }, 1400);
    }
  }, [nextRankEval, rankSVictoryShown, unlockAudio, showGoldDelta, unlockCodexEntry]);

  const handleEnterEndlessMode = useCallback(() => {
    if (!doubleTapGuardRef.current.allow('enter-endless-mode')) return;
    unlockAudio();
    setEndlessModeUnlocked(true);
    setShowRankSVictoryModal(false);
    dungeonAudio.playGoldChime();
    dungeonAudio.triggerHaptic('celebrate', settingsRef.current);
    showToast(
      '★ ENDLESS OVERLORD MODE UNLOCKED! Wave 27+ Expeditions await!',
      'gold',
    );
  }, [unlockAudio, showToast]);

  const handleConfirmEvolution = useCallback(
    (monsterId: string, node: EvolutionNodeDef) => {
      if (!doubleTapGuardRef.current.allow(`evolve-${monsterId}`)) return;
      const target = monsters.find((m) => m.id === monsterId);
      if (!target) return;
      if (gold < node.goldCost) {
        showToast(`Need ${node.goldCost - gold} more Gold!`, 'error');
        return;
      }
      unlockAudio();
      const { updated, rolledElement } = applyMonsterEvolution(target, node);
      setGold((g) => g - node.goldCost);
      setMonsters((prev) => prev.map((m) => (m.id === monsterId ? updated : m)));
      setEvolutionMonsterId(null);
      unlockCodexEntry(getMonsterCodexId(updated));
      dungeonAudio.playEvolutionRitual();
      dungeonAudio.triggerHaptic('celebrate', settingsRef.current);
      arenaApiRef.current?.triggerEvolutionRitual(
        target.col,
        target.row,
        rolledElement?.glowHex ?? '#E879F9',
      );
      showGoldDelta(`-${node.goldCost} G`, false);
      showToast(
        rolledElement
          ? `✦ ${target.name} evolved into ${updated.name} (${rolledElement.name} Element)!`
          : `✦ ${target.name} evolved into ${updated.name} (Stage ${updated.stage})!`,
        'violet',
      );
    },
    [monsters, gold, unlockAudio, showGoldDelta, showToast, unlockCodexEntry],
  );

  const handleInfuseElement = useCallback(
    (monster: PlacedMonster) => {
      if (gold < ELEMENTAL_INFUSION_COST) {
        showToast(`Need ${ELEMENTAL_INFUSION_COST - gold} more Gold!`, 'error');
        return;
      }
      unlockAudio();
      const { updated, newElement } = applyElementalInfusion(monster);
      setGold((g) => g - ELEMENTAL_INFUSION_COST);
      setMonsters((prev) => prev.map((m) => (m.id === monster.id ? updated : m)));
      dungeonAudio.playElementInfuse();
      dungeonAudio.triggerHaptic('medium', settingsRef.current);
      arenaApiRef.current?.triggerEvolutionRitual(
        monster.col,
        monster.row,
        newElement.glowHex,
      );
      showGoldDelta(`-${ELEMENTAL_INFUSION_COST} G`, false);
      showToast(
        newElement.rare
          ? `✦ ULTRA-RARE INFUSION! ${monster.name} awakened ${newElement.name} Element!`
          : `✦ ${monster.name} infused with ${newElement.name} Element!`,
        newElement.rare ? 'gold' : 'violet',
      );
    },
    [gold, unlockAudio, showGoldDelta, showToast],
  );

  const handleToggleCaptureMode = useCallback(() => {
    unlockAudio();
    dungeonAudio.playStoneClick();
    dungeonAudio.triggerHaptic('light', settingsRef.current);
    setCaptureMode((prev) => {
      const next = !prev;
      if (activeRaidRef.current) {
        activeRaidRef.current.captureMode = next && activeRaidRef.current.freePrisonCells > 0;
      }
      return next;
    });
  }, [unlockAudio]);

  const handleAdventurerCaptured = useCallback(
    (profile: AdventurerProfile, goldDrop: number) => {
      setPrisoners((prev) => {
        const occupiedCellIds = new Set(prev.map((p) => p.cellStructureId));
        const openCell = prisonCells.find((c) => !occupiedCellIds.has(c.id));
        if (!openCell) return prev;
        const created: CapturedPrisoner = {
          id: `pris-${entitySeqRef.current++}`,
          cellStructureId: openCell.id,
          profile,
          job: 'miner',
          capturedAt: Date.now(),
        };
        return [...prev, created];
      });
      unlockCodexEntry(getTrophyCodexId(profile.rank));
      setLedger((prev) => ({
        ...prev,
        adventurersCaptured: prev.adventurersCaptured + 1,
      }));
      dungeonAudio.triggerHaptic('medium', settingsRef.current);
      enqueueNotice({
        kind: 'capture',
        title: `CAPTURED: Rank ${profile.rank} ${profile.className}`,
        subtitle: `Imprisoned in Cavern Cell (+${goldDrop} G)`,
        accentHex: '#E879F9',
        durationMs: 3200,
      });
    },
    [prisonCells, enqueueNotice, unlockCodexEntry],
  );

  const handleAssignPrisonerJob = useCallback(
    (prisonerId: string, job: WorkforceJobId) => {
      const target = prisoners.find((p) => p.id === prisonerId);
      if (!target || !canAssignPrisonerJob(target, job)) return;
      unlockAudio();
      dungeonAudio.playStoneClick();
      setPrisoners((prev) =>
        prev.map((p) => (p.id === prisonerId ? { ...p, job } : p)),
      );
    },
    [prisoners, unlockAudio],
  );

  const handleRansomPrisoner = useCallback(
    (prisonerId: string) => {
      if (!doubleTapGuardRef.current.allow(`ransom-${prisonerId}`)) return;
      const target = prisoners.find((p) => p.id === prisonerId);
      if (!target) return;
      unlockAudio();
      const payout = RANSOM_GOLD_BY_RANK[target.profile.rank];
      setPrisoners((prev) => prev.filter((p) => p.id !== prisonerId));
      setGold((g) => g + payout);
      setLedger((prev) => ({
        ...prev,
        totalGoldPlundered: prev.totalGoldPlundered + payout,
      }));
      dungeonAudio.playGoldChime();
      dungeonAudio.triggerHaptic('light', settingsRef.current);
      showGoldDelta(`+${payout} G`, true);
      showToast(
        `Ransomed Rank ${target.profile.rank} ${target.profile.className} to the Guild (+${payout} G)!`,
        'gold',
      );
    },
    [prisoners, unlockAudio, showGoldDelta, showToast],
  );

  const handleConvertPrisonerToThrall = useCallback(
    (prisonerId: string) => {
      const target = prisoners.find((p) => p.id === prisonerId);
      if (!target) return;
      const check = canConvertToThrall({
        dungeonRank: rank,
        gold,
        prisoner: target,
        currentMonsterCount: monsters.length,
        monsterCap: coreTier.monsterCap,
      });
      if (!check.ok) {
        dungeonAudio.playLockReject();
        if (check.reason === 'rank') showToast('Advance to Dungeon Rank B for Dark Thralls!', 'gold');
        else if (check.reason === 'cap') showToast('Monster Cap reached — Upgrade your Core!', 'gold');
        else showToast(`Need ${check.cost - gold} more Gold!`, 'error');
        return;
      }

      // Find nearest valid buildable cavern floor tile around the Core Sanctuary
      let bestTile: GridCoord | null = null;
      let bestDist = Infinity;
      for (let col = 1; col <= GRID_COLS; col++) {
        for (let row = 1; row <= GRID_ROWS; row++) {
          const valid = validateTilePlacement({
            col,
            row,
            kind: 'monster',
            solid: false,
            structures,
            monsters,
          });
          if (!valid.ok) continue;
          const dist = Math.hypot(col - CORE_COL, row - (CORE_ROW - 2));
          if (dist < bestDist) {
            bestDist = dist;
            bestTile = { col, row };
          }
        }
      }
      if (!bestTile) {
        showToast('No open cavern floor tiles available for Dark Thrall!', 'error');
        return;
      }

      unlockAudio();
      const thrall = convertPrisonerToThrall(
        target,
        bestTile.col,
        bestTile.row,
        `thrall-${entitySeqRef.current++}`,
      );
      setGold((g) => g - check.cost);
      setPrisoners((prev) => prev.filter((p) => p.id !== prisonerId));
      setMonsters((prev) => [...prev, thrall]);
      setLedger((prev) => ({
        ...prev,
        thrallsConverted: prev.thrallsConverted + 1,
      }));
      unlockCodexEntry('mon:shadow_thrall');
      dungeonAudio.playThrallConvert();
      dungeonAudio.triggerHaptic('confirm', settingsRef.current);
      arenaApiRef.current?.triggerEvolutionRitual(bestTile.col, bestTile.row, '#E879F9');
      showGoldDelta(`-${check.cost} G`, false);
      showToast(
        `✦ ${thrall.name} (Rank ${target.profile.rank} Lv ${target.profile.level}) joined your Garrison!`,
        'violet',
      );
    },
    [
      prisoners,
      rank,
      gold,
      monsters,
      coreTier.monsterCap,
      structures,
      unlockAudio,
      showGoldDelta,
      showToast,
      unlockCodexEntry,
    ],
  );

  const handleVictoryContinue = useCallback(() => {
    unlockAudio();
    dungeonAudio.playStoneClick();
    activeRaidRef.current = null;
    arenaApiRef.current?.clearRaidVisuals();
    setVictorySummary(null);
    setRaidMode(false);
    setRaidHud(null);
    setRaidCoreHp(null);
    setRaidLiveGold(0);
    setUltraRareBanner(null);
    setWave((w) => w + 1);
    showToast(`Prepare your cavern for Wave ${wave + 1}!`, 'gold');
  }, [unlockAudio, wave, showToast]);

  const handleDefeatRetry = useCallback(() => {
    unlockAudio();
    dungeonAudio.playGoldChime();
    const bonus = defeatInfo?.recoveryGold ?? 45;
    activeRaidRef.current = null;
    arenaApiRef.current?.clearRaidVisuals();
    setDefeatInfo(null);
    setRaidMode(false);
    setRaidHud(null);
    setRaidCoreHp(null);
    setRaidLiveGold(0);
    setUltraRareBanner(null);
    setGold((g) => g + bonus);
    showGoldDelta(`+${bonus} G`, true);
    showToast(`Core reformed! +${bonus} G emergency recovery funds granted.`, 'gold');
  }, [unlockAudio, defeatInfo, showGoldDelta, showToast]);

  // --- Step 3 Shop, Demolish, Placement, Relocate & Core Upgrade Handlers ---
  const handleOpenShop = useCallback(
    (initialTab?: ShopTabId) => {
      unlockAudio();
      if (initialTab) setShopTab(initialTab);
      setDungeonPopover('none');
      setInspectedEntity(null);
      setDemolishMode(false);
      setActivePlacement(null);
      setSelectedTile(null);
      if (cameraMode === 'walk') {
        setCameraMode('architect');
        dungeonAudio.playCameraMorph(true);
      }
      dungeonAudio.playShopDrawer(true);
      dungeonAudio.triggerHaptic('light', settingsRef.current);
      setShopOpen(true);
    },
    [cameraMode, unlockAudio],
  );

  const handleCloseShop = useCallback(() => {
    unlockAudio();
    dungeonAudio.playShopDrawer(false);
    dungeonAudio.triggerHaptic('light', settingsRef.current);
    setShopOpen(false);
  }, [unlockAudio]);

  const handleToggleDemolishMode = useCallback(() => {
    unlockAudio();
    dungeonAudio.playStoneClick();
    dungeonAudio.triggerHaptic('light', settingsRef.current);
    setInspectedEntity(null);
    setActivePlacement(null);
    setSelectedTile(null);
    setShopOpen(false);
    setDemolishMode((prev) => !prev);
  }, [unlockAudio]);

  const handleSelectShopMonster = useCallback(
    (item: MonsterCatalogItem) => {
      unlockAudio();
      dungeonAudio.playStoneClick();
      dungeonAudio.triggerHaptic('light', settingsRef.current);
      setShopOpen(false);
      setDemolishMode(false);
      setInspectedEntity(null);
      setActivePlacement({
        kind: 'monster',
        itemId: item.id,
        name: item.name,
        cost: item.cost,
        solid: false,
        rotatable: false,
        rotation: 0,
        auraRadiusTiles: 0,
      });
    },
    [unlockAudio],
  );

  const handleSelectShopTrap = useCallback(
    (item: TrapCatalogItem) => {
      unlockAudio();
      dungeonAudio.playStoneClick();
      dungeonAudio.triggerHaptic('light', settingsRef.current);
      setShopOpen(false);
      setDemolishMode(false);
      setInspectedEntity(null);
      setActivePlacement({
        kind: 'trap',
        itemId: item.id,
        name: item.name,
        cost: item.cost,
        solid: item.solid,
        rotatable: item.rotatable,
        rotation: 0,
        auraRadiusTiles: 0,
      });
    },
    [unlockAudio],
  );

  const handleSelectShopWall = useCallback(
    (item: WallCatalogItem) => {
      unlockAudio();
      dungeonAudio.playStoneClick();
      dungeonAudio.triggerHaptic('light', settingsRef.current);
      setShopOpen(false);
      setDemolishMode(false);
      setInspectedEntity(null);
      setActivePlacement({
        kind: 'wall',
        itemId: item.id,
        name: item.name,
        cost: item.cost,
        solid: true,
        rotatable: false,
        rotation: 0,
        auraRadiusTiles: item.auraRadiusTiles,
      });
    },
    [unlockAudio],
  );

  const handleLockedShopTap = useCallback(
    (itemName: string, requiredRank: DungeonRank) => {
      unlockAudio();
      dungeonAudio.playLockReject();
      dungeonAudio.triggerHaptic('light', settingsRef.current);
      showToast(
        `Advance your Dungeon to Rank ${requiredRank} to unlock ${itemName}!`,
        'gold',
      );
    },
    [unlockAudio, showToast],
  );

  const handleTooExpensiveTap = useCallback(
    (neededGold: number) => {
      unlockAudio();
      dungeonAudio.playLockReject();
      showToast(`Need ${neededGold} more Gold!`, 'error');
    },
    [unlockAudio, showToast],
  );

  const handleCapFullTap = useCallback(() => {
    unlockAudio();
    dungeonAudio.playLockReject();
    showToast(
      `Monster Cap (${monsters.length}/${coreTier.monsterCap}) reached — Upgrade your Dungeon Core!`,
      'gold',
    );
  }, [unlockAudio, monsters.length, coreTier.monsterCap, showToast]);

  const handleUpgradeCore = useCallback(() => {
    if (coreLevel >= 6) return;
    if (!doubleTapGuardRef.current.allow('upgrade-core')) return;
    const next = getCoreTier(coreLevel + 1);
    if (!isRankUnlocked(rank, next.unlockRank)) {
      handleLockedShopTap(`Core Lv ${next.level}`, next.unlockRank);
      return;
    }
    if (gold < next.upgradeCost) {
      handleTooExpensiveTap(next.upgradeCost - gold);
      return;
    }
    unlockAudio();
    setGold((g) => g - next.upgradeCost);
    setCoreLevel(next.level);
    dungeonAudio.playCoreUpgrade();
    dungeonAudio.triggerHaptic('medium', settingsRef.current);
    arenaApiRef.current?.triggerCoreUpgradeBurst();
    showGoldDelta(`-${next.upgradeCost} G`, false);
    showToast(
      `Dungeon Core evolved to Level ${next.level}! Cap ${next.monsterCap} • HP ${next.maxHp}`,
      'violet',
    );
  }, [
    coreLevel,
    rank,
    gold,
    unlockAudio,
    handleLockedShopTap,
    handleTooExpensiveTap,
    showGoldDelta,
    showToast,
  ]);

  const handleSelectRoomExpansion = useCallback(
    (roomId: RoomSizeId) => {
      const def = ROOM_EXPANSIONS.find((r) => r.id === roomId);
      if (!def) return;
      if (!isRankUnlocked(rank, def.unlockRank)) {
        handleLockedShopTap(def.name, def.unlockRank);
        return;
      }
      if (gold < def.cost) {
        handleTooExpensiveTap(def.cost - gold);
        return;
      }
      setGold((g) => g - def.cost);
      setActiveRoomSize(roomId);
      dungeonAudio.playCoreUpgrade();
      showGoldDelta(`-${def.cost} G`, false);
      showToast(`${def.name} (${def.id}) unlocked!`, 'gold');
    },
    [rank, gold, handleLockedShopTap, handleTooExpensiveTap, showGoldDelta, showToast],
  );

  const handleSelectTheme = useCallback(
    (themeId: DungeonThemeId) => {
      const def = getThemeDef(themeId);
      const owned = ownedThemes.includes(themeId);
      if (!owned) {
        if (!isRankUnlocked(rank, def.unlockRank)) {
          handleLockedShopTap(def.name, def.unlockRank);
          return;
        }
        if (gold < def.cost) {
          handleTooExpensiveTap(def.cost - gold);
          return;
        }
        setGold((g) => g - def.cost);
        setOwnedThemes((prev) => [...prev, themeId]);
        showGoldDelta(`-${def.cost} G`, false);
      }
      setActiveTheme(themeId);
      dungeonAudio.playGoldChime();
      showToast(`Active Theme: ${def.name}`, 'violet');
    },
    [ownedThemes, rank, gold, handleLockedShopTap, handleTooExpensiveTap, showGoldDelta, showToast],
  );

  const handleRemoveStructure = useCallback(
    (struct: PlacedStructure) => {
      if (
        struct.itemId === 'dungeon_prison_cell' &&
        prisoners.some((p) => p.cellStructureId === struct.id)
      ) {
        unlockAudio();
        dungeonAudio.playLockReject();
        showToast('Release or convert the prisoner before demolishing this Cell!', 'error');
        return;
      }
      const refund = computeRefundAmount(struct.cost, struct.refundRate);
      const pctLabel = struct.refundRate === 1.0 ? ' (100%)' : ' (75%)';
      setStructures((prev) => prev.filter((s) => s.id !== struct.id));
      setGold((g) => g + refund);
      setInspectedEntity((cur) =>
        cur?.kind === 'structure' && cur.id === struct.id ? null : cur,
      );
      unlockAudio();
      dungeonAudio.playDemolishRefund();
      dungeonAudio.triggerHaptic('light', settingsRef.current);
      arenaApiRef.current?.spawnTileBurst(struct.col, struct.row, false);
      showGoldDelta(`+${refund} G${pctLabel}`, true);
    },
    [prisoners, unlockAudio, showGoldDelta, showToast],
  );

  const handleDismissMonster = useCallback(
    (monster: PlacedMonster) => {
      const refund = computeRefundAmount(monster.cost, 0.75);
      const returnedGear = monster.equippedItem ?? null;
      setMonsters((prev) => prev.filter((m) => m.id !== monster.id));
      if (returnedGear) {
        setLootVault((prev) => [returnedGear, ...prev]);
      }
      setGold((g) => g + refund);
      setInspectedEntity(null);
      unlockAudio();
      dungeonAudio.playDemolishRefund();
      dungeonAudio.triggerHaptic('light', settingsRef.current);
      arenaApiRef.current?.spawnTileBurst(monster.col, monster.row, true);
      showGoldDelta(`+${refund} G (75%)`, true);
      if (returnedGear) {
        showToast(`Returned ${returnedGear.name} safely to Loot Vault!`, 'gold');
      }
    },
    [unlockAudio, showGoldDelta, showToast],
  );

  const handleRelocateMonster = useCallback(
    (monster: PlacedMonster) => {
      unlockAudio();
      dungeonAudio.playStoneClick();
      setInspectedEntity(null);
      setDemolishMode(false);
      setActivePlacement({
        kind: 'monster',
        itemId: monster.monsterId,
        name: monster.name,
        cost: 0,
        solid: false,
        rotatable: false,
        rotation: 0,
        auraRadiusTiles: 0,
        relocatingEntityId: monster.id,
      });
    },
    [unlockAudio],
  );

  const handleRelocateStructure = useCallback(
    (struct: PlacedStructure) => {
      unlockAudio();
      dungeonAudio.playStoneClick();
      setInspectedEntity(null);
      setDemolishMode(false);
      const isWall = struct.category === 'wall';
      const def = isWall
        ? getWallCatalogItem(struct.itemId as WallItemId)
        : getTrapCatalogItem(struct.itemId as TrapItemId);
      setActivePlacement({
        kind: struct.category,
        itemId: struct.itemId,
        name: def.name,
        cost: 0,
        solid: struct.solid,
        rotatable: !isWall && (def as TrapCatalogItem).rotatable,
        rotation: struct.rotation,
        auraRadiusTiles: isWall ? (def as WallCatalogItem).auraRadiusTiles : 0,
        relocatingEntityId: struct.id,
      });
    },
    [unlockAudio],
  );

  // Tap on 3D floor tile during Placement or Relocate Mode
  const handleTilePlacementClick = useCallback(
    (col: number, row: number) => {
      if (!activePlacement) return;
      unlockAudio();

      const check = validateTilePlacement({
        col,
        row,
        kind: activePlacement.kind,
        solid: activePlacement.solid,
        structures,
        monsters,
        ignoreEntityId: activePlacement.relocatingEntityId,
      });

      if (!check.ok) {
        dungeonAudio.playLockReject();
        dungeonAudio.triggerHaptic('light', settingsRef.current);
        showToast(check.message ?? 'Cannot build on this tile!', 'error');
        return;
      }

      // Case 1: Free Relocate of an existing Monster or Structure
      if (activePlacement.relocatingEntityId) {
        const targetId = activePlacement.relocatingEntityId;
        if (activePlacement.kind === 'monster') {
          setMonsters((prev) =>
            prev.map((m) => (m.id === targetId ? { ...m, col, row } : m)),
          );
          dungeonAudio.playSummonMonster();
          arenaApiRef.current?.spawnTileBurst(col, row, true);
        } else {
          setStructures((prev) =>
            prev.map((s) =>
              s.id === targetId
                ? { ...s, col, row, rotation: activePlacement.rotation }
                : s,
            ),
          );
          dungeonAudio.playPlaceWall();
          arenaApiRef.current?.spawnTileBurst(col, row, false);
        }
        dungeonAudio.triggerHaptic('light', settingsRef.current);
        setActivePlacement(null);
        return;
      }

      // Case 2: Purchasing & Placing a new item
      if (activePlacement.kind === 'monster' && monsters.length >= coreTier.monsterCap) {
        handleCapFullTap();
        setActivePlacement(null);
        return;
      }
      if (
        activePlacement.kind === 'wall' &&
        activePlacement.itemId === 'dungeon_prison_cell' &&
        prisonCells.length >= MAX_PRISON_CELLS
      ) {
        dungeonAudio.playLockReject();
        showToast(`Maximum ${MAX_PRISON_CELLS} Dungeon Prison Cells built!`, 'gold');
        setActivePlacement(null);
        return;
      }
      if (gold < activePlacement.cost) {
        handleTooExpensiveTap(activePlacement.cost - gold);
        setActivePlacement(null);
        return;
      }

      const nextGold = gold - activePlacement.cost;
      setGold(nextGold);
      showGoldDelta(`-${activePlacement.cost} G`, false);
      const newId = `ent-${entitySeqRef.current++}`;

      if (activePlacement.kind === 'monster') {
        const summoned = createSummonedMonster(
          activePlacement.itemId as MonsterCatalogItem['id'],
          col,
          row,
          newId,
        );
        const nextCount = monsters.length + 1;
        setMonsters((prev) => [...prev, summoned]);
        unlockCodexEntry(getMonsterCodexId(summoned));
        dungeonAudio.playSummonMonster();
        dungeonAudio.triggerHaptic('light', settingsRef.current);
        arenaApiRef.current?.spawnTileBurst(col, row, true);

        if (nextCount >= coreTier.monsterCap || nextGold < activePlacement.cost) {
          setActivePlacement(null);
        }
      } else {
        const isWall = activePlacement.kind === 'wall';
        const refundRate: 1.0 | 0.75 = isWall
          ? getWallCatalogItem(activePlacement.itemId as WallItemId).refundRate
          : 0.75;
        const created: PlacedStructure = {
          id: newId,
          itemId: activePlacement.itemId as PlacedStructure['itemId'],
          category: isWall ? 'wall' : 'trap',
          col,
          row,
          rotation: activePlacement.rotation,
          solid: activePlacement.solid,
          cost: activePlacement.cost,
          refundRate,
          placedAt: Date.now(),
        };
        setStructures((prev) => [...prev, created]);
        dungeonAudio.playPlaceWall();
        dungeonAudio.triggerHaptic('light', settingsRef.current);
        arenaApiRef.current?.spawnTileBurst(col, row, false);

        // Stay in rapid corridor-sketching mode until Cancel, Prison cap, or out of Gold
        const hitPrisonCap =
          activePlacement.itemId === 'dungeon_prison_cell' &&
          prisonCells.length + 1 >= MAX_PRISON_CELLS;
        if (nextGold < activePlacement.cost || hitPrisonCap) {
          setActivePlacement(null);
        }
      }
    },
    [
      activePlacement,
      structures,
      monsters,
      prisonCells.length,
      coreTier.monsterCap,
      gold,
      unlockAudio,
      showToast,
      showGoldDelta,
      handleCapFullTap,
      handleTooExpensiveTap,
      unlockCodexEntry,
    ],
  );

  const handleSelectMonsterIn3D = useCallback(
    (monsterId: string) => {
      unlockAudio();
      dungeonAudio.playStoneClick();
      dungeonAudio.triggerHaptic('light', settingsRef.current);
      setShopOpen(false);
      setSelectedTile(null);
      setInspectedEntity({ kind: 'monster', id: monsterId });
    },
    [unlockAudio],
  );

  const handleSelectStructureIn3D = useCallback(
    (structureId: string) => {
      const target = structures.find((s) => s.id === structureId);
      if (!target) return;
      if (demolishMode) {
        handleRemoveStructure(target);
        return;
      }
      unlockAudio();
      dungeonAudio.playStoneClick();
      dungeonAudio.triggerHaptic('light', settingsRef.current);
      setShopOpen(false);
      setSelectedTile(null);
      setInspectedEntity({ kind: 'structure', id: structureId });
    },
    [structures, demolishMode, handleRemoveStructure, unlockAudio],
  );

  const handleRotateArchitect = useCallback(
    (deltaDeg: number) => {
      unlockAudio();
      dungeonAudio.playStoneClick();
      dungeonAudio.triggerHaptic('light', settingsRef.current);
      arenaApiRef.current?.rotateArchitect(deltaDeg);
    },
    [unlockAudio],
  );

  const handleStepArchitectZoom = useCallback(
    (delta: number) => {
      unlockAudio();
      dungeonAudio.playStoneClick();
      dungeonAudio.triggerHaptic('light', settingsRef.current);
      arenaApiRef.current?.stepArchitectZoom(delta);
    },
    [unlockAudio],
  );

  const handleRecenterArchitect = useCallback(() => {
    unlockAudio();
    dungeonAudio.playStoneClick();
    dungeonAudio.triggerHaptic('light', settingsRef.current);
    arenaApiRef.current?.recenterArchitect();
  }, [unlockAudio]);

  const handleOpenDungeonPopover = useCallback(
    (pop: DungeonPopover) => {
      unlockAudio();
      dungeonAudio.playStoneClick();
      dungeonAudio.playModalSlide(true);
      dungeonAudio.triggerHaptic('light', settingsRef.current);
      setShopOpen(false);
      setInspectedEntity(null);
      setDungeonPopover(pop);
      if (pop === 'rank') {
        completeOnboardingStep3();
      }
    },
    [unlockAudio, completeOnboardingStep3],
  );

  const handleCloseDungeonPopover = useCallback(() => {
    unlockAudio();
    dungeonAudio.playModalSlide(false);
    dungeonAudio.triggerHaptic('light', settingsRef.current);
    setDungeonPopover('none');
  }, [unlockAudio]);

  const handleSelectTile = useCallback(
    (tile: GridCoord | null) => {
      unlockAudio();
      if (tile) {
        dungeonAudio.playStoneClick();
        dungeonAudio.triggerHaptic('light', settingsRef.current);
      }
      setInspectedEntity(null);
      setSelectedTile(tile);
    },
    [unlockAudio],
  );

  const handleFootstep = useCallback(() => {
    dungeonAudio.playFootstep();
  }, []);

  // Global keyboard shortcuts (Escape / P / Tab / B / 1-4 / R / Enter / Space)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeModal !== 'none') {
          e.preventDefault();
          handleCloseModal();
          return;
        }
        if (phase === 'dungeon' && !victorySummary && !defeatInfo) {
          e.preventDefault();
          if (vaultOpen) {
            setVaultOpen(false);
            setVaultEquipTargetMonsterId(null);
          } else if (evolutionMonsterId) {
            setEvolutionMonsterId(null);
          } else if (showPrisonModal) {
            setShowPrisonModal(false);
          } else if (activePlacement) {
            setActivePlacement(null);
          } else if (inspectedAdventurer) {
            setInspectedAdventurer(null);
          } else if (inspectedEntity) {
            setInspectedEntity(null);
          } else if (shopOpen) {
            handleCloseShop();
          } else if (demolishMode) {
            setDemolishMode(false);
          } else if (dungeonPopover !== 'none') {
            handleCloseDungeonPopover();
          } else {
            handleOpenDungeonPopover('pause');
          }
          return;
        }
      }

      if (phase === 'dungeon' && activeModal === 'none' && !victorySummary && !defeatInfo) {
        if (raidMode && dungeonPopover === 'none') {
          if (e.code === 'Digit1') {
            e.preventDefault();
            handleCastDmSpell('shadow_bolt');
            return;
          }
          if (e.code === 'Digit2') {
            e.preventDefault();
            handleCastDmSpell('dark_rally');
            return;
          }
          if (e.code === 'Digit3') {
            e.preventDefault();
            handleCastDmSpell('overcharge');
            return;
          }
          if (e.code === 'Digit4') {
            e.preventDefault();
            handleCastDmSpell('void_rift');
            return;
          }
          if (e.code === 'KeyR') {
            const targetMonId =
              (inspectedEntity?.kind === 'monster' ? inspectedEntity.id : null) ??
              raidHud?.endangeredMonsterId ??
              null;
            if (targetMonId) {
              e.preventDefault();
              handleRecallMonster(targetMonId);
              return;
            }
          }
          if (e.code === 'Space') {
            const tag = (e.target as HTMLElement | null)?.tagName;
            if (tag !== 'BUTTON' && tag !== 'INPUT') {
              e.preventDefault();
              handleCastDmSpell('shadow_bolt');
              return;
            }
          }
        }
        if (!raidMode && e.code === 'KeyR' && activePlacement?.rotatable) {
          e.preventDefault();
          setActivePlacement((prev) =>
            prev ? { ...prev, rotation: ((prev.rotation + 1) % 4) as 0 | 1 | 2 | 3 } : null,
          );
          return;
        }
        if (e.code === 'KeyP') {
          e.preventDefault();
          if (dungeonPopover === 'pause') handleCloseDungeonPopover();
          else handleOpenDungeonPopover('pause');
          return;
        }
        if ((e.code === 'Tab' || e.code === 'KeyB') && dungeonPopover === 'none') {
          e.preventDefault();
          handleToggleCameraMode();
          return;
        }
      }

      if (
        (e.key === 'Enter' || e.key === ' ') &&
        phase === 'menu' &&
        activeModal === 'none'
      ) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== 'BUTTON' && tag !== 'INPUT') {
          e.preventDefault();
          handleEnterDungeon();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    phase,
    activeModal,
    raidMode,
    raidHud,
    victorySummary,
    defeatInfo,
    activePlacement,
    vaultOpen,
    evolutionMonsterId,
    showPrisonModal,
    inspectedAdventurer,
    inspectedEntity,
    shopOpen,
    demolishMode,
    dungeonPopover,
    handleCloseModal,
    handleCloseShop,
    handleCloseDungeonPopover,
    handleOpenDungeonPopover,
    handleToggleCameraMode,
    handleEnterDungeon,
    handleCastDmSpell,
    handleRecallMonster,
  ]);

  const showMenuDiorama = phase === 'splash' || phase === 'menu' || phase === 'zooming';
  const dioramaMode: DioramaCameraMode =
    phase === 'splash' ? 'splash' : phase === 'zooming' ? 'zooming' : 'menu';

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#0B0C12]">
      {/* STEP 1 & 9: LIVE MAIN MENU 3D OBSIDIAN DIORAMA (Synced with Core Level, Theme & Rank S Crown) */}
      {showMenuDiorama && (
        <ObsidianDiorama
          visualQuality={settings.visualQuality}
          cameraMode={dioramaMode}
          dragEnabled={phase === 'menu' && activeModal === 'none'}
          coreLevel={saveData?.coreLevel ?? coreLevel}
          themeId={saveData?.activeTheme ?? activeTheme}
          hasOverlordCrown={(saveData?.rank ?? rank) === 'S'}
          onUserDragStart={handleUserDragStart}
        />
      )}

      {/* STEPS 2-5: LIVE 3D WINDING 11x13 CAVERN + ZOOMABLE WALK CAMERA + EVOLUTIONS + PRISON + RAIDS */}
      {(phase === 'dungeon' || phase === 'returning') && (
        <DungeonArena3D
          cameraMode={cameraMode}
          visualQuality={settings.visualQuality}
          walkZoom={settings.walkZoom}
          paused={isDungeonPaused || phase === 'returning'}
          raidMode={raidMode}
          raidSpeed={raidSpeed}
          activeRaidRef={activeRaidRef}
          dungeonRank={rank}
          selectedTile={selectedTile}
          inspectedMonsterId={inspectedMonster?.id ?? null}
          structures={structures}
          monsters={monsters}
          prisoners={prisoners}
          routePath={routePath}
          coreLevel={coreLevel}
          themeId={activeTheme}
          activePlacement={activePlacement}
          demolishMode={demolishMode}
          joystickInputRef={joystickInputRef}
          arenaApiRef={arenaApiRef}
          onSelectTile={handleSelectTile}
          onTilePlacementClick={handleTilePlacementClick}
          onSelectMonster={handleSelectMonsterIn3D}
          onSelectStructure={handleSelectStructureIn3D}
          onSelectAdventurer={(snap) => {
            if (snap) {
              unlockAudio();
              dungeonAudio.playStoneClick();
              setInspectedEntity(null);
            }
            setInspectedAdventurer(snap);
          }}
          onRaidHudUpdate={handleRaidHudUpdate}
          onUltraRareArrival={handleUltraRareArrival}
          onAdventurerSlain={handleRaidAdventurerSlain}
          onAdventurerCaptured={handleAdventurerCaptured}
          onSpellCast={handleRaidSpellCast}
          onLootDropped={handleLootDropped}
          onLootCollected={handleLootCollected}
          onCoreDamaged={handleCoreDamaged}
          onMonsterLowHp={handleMonsterLowHp}
          onMonsterPermadeath={handleMonsterPermadeath}
          onMonsterRecalled={handleMonsterRecalled}
          onRaidFinished={handleRaidFinished}
          onRaidToast={showToast}
          onInspectCore={() => handleOpenDungeonPopover('core')}
          onInspectGate={() => handleOpenDungeonPopover('wave')}
          onFootstep={handleFootstep}
          onZoomChange={setArchitectZoom}
          onWalkZoomChange={handleWalkZoomChange}
          onTriggerPulseRequest={handleTriggerStaffPulse}
        />
      )}

      {/* Screen 1: App Startup Splash Sequence (0ms -> 2400ms) */}
      {phase === 'splash' && (
        <SplashScreen
          onComplete={() => setPhase('menu')}
          onUserInteraction={unlockAudio}
        />
      )}

      {/* Screen 2: Interactive Landscape Main Menu */}
      {(phase === 'menu' || phase === 'zooming') && (
        <MainMenu
          settings={settings}
          saveData={saveData}
          isExiting={phase === 'zooming'}
          hasDraggedScene={hasDraggedScene}
          onEnterDungeon={handleEnterDungeon}
          onOpenHowToPlay={() => handleOpenModal('howtoplay')}
          onOpenCodex={() => handleOpenModal('codex')}
          onOpenSettings={() => handleOpenModal('settings')}
          onOpenLedger={() => handleOpenModal('ledger')}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* Steps 2, 3, 4, 5, 6, 7 & 8 Active Gameplay & Raid HUD */}
      {phase === 'dungeon' && (
        <DungeonHud
          gold={gold + (raidMode && !victorySummary && !defeatInfo ? raidLiveGold : 0)}
          coreHp={raidMode && raidCoreHp !== null ? Math.ceil(raidCoreHp) : coreTier.maxHp}
          coreMaxHp={coreTier.maxHp}
          rank={rank}
          might={might}
          endlessModeUnlocked={endlessModeUnlocked}
          onboardingHighlight={onboardingHighlight}
          canRankUp={Boolean(nextRankEval?.allMet)}
          nextRankTarget={nextRankEval?.targetRank ?? null}
          rankUpBanner={rankUpBanner}
          lootDropBanner={lootDropBanner}
          unreadLootCount={unreadLootCount}
          unreadCodexCount={codexProgress.unreadIds.length}
          queuedNotices={hudToastQueue.visible}
          wave={wave}
          raidMode={raidMode}
          raidSpeed={raidSpeed}
          raidHud={raidHud}
          ultraRareBanner={ultraRareBanner}
          prisonCellCount={prisonCells.length}
          prisonerCount={prisoners.length}
          captureMode={captureMode}
          canToggleCapture={canToggleCapture}
          freePrisonCells={freePrisonCells}
          cameraMode={cameraMode}
          settings={settings}
          architectZoom={architectZoom}
          walkZoom={settings.walkZoom}
          pulseCooldownRatio={pulseCooldownRatio}
          selectedTile={selectedTile}
          paused={isDungeonPaused}
          shopOpen={shopOpen}
          demolishMode={demolishMode}
          activePlacement={activePlacement}
          toast={toast}
          goldDelta={goldDelta}
          joystickInputRef={joystickInputRef}
          onToggleCameraMode={handleToggleCameraMode}
          onTriggerStaffPulse={handleTriggerStaffPulse}
          onStartRaid={handleStartRaid}
          onToggleRaidSpeed={handleToggleRaidSpeed}
          onToggleCaptureMode={handleToggleCaptureMode}
          onOpenPrison={() => {
            unlockAudio();
            dungeonAudio.playModalSlide(true);
            setInspectedEntity(null);
            setShowPrisonModal(true);
          }}
          onOpenVault={() => handleOpenVault(null)}
          onCastDmSpell={handleCastDmSpell}
          onQuickRecall={handleRecallMonster}
          onLockThreatTarget={handleLockThreatTarget}
          onOpenShop={() => handleOpenShop()}
          onToggleDemolishMode={handleToggleDemolishMode}
          onRotatePlacement={() =>
            setActivePlacement((prev) =>
              prev ? { ...prev, rotation: ((prev.rotation + 1) % 4) as 0 | 1 | 2 | 3 } : null,
            )
          }
          onCancelPlacement={() => {
            unlockAudio();
            dungeonAudio.playStoneClick();
            setActivePlacement(null);
          }}
          onRotateArchitect={handleRotateArchitect}
          onStepArchitectZoom={handleStepArchitectZoom}
          onStepWalkZoom={handleStepWalkZoom}
          onRecenterArchitect={handleRecenterArchitect}
          onClearSelectedTile={() => setSelectedTile(null)}
          onOpenCoreCard={() => handleOpenDungeonPopover('core')}
          onOpenRankPreview={() => handleOpenDungeonPopover('rank')}
          onOpenWaveIntel={() => handleOpenDungeonPopover('wave')}
          onOpenCodex={() => handleOpenModal('codex')}
          onToggleMute={handleToggleMute}
          onOpenPause={() => handleOpenDungeonPopover('pause')}
        />
      )}

      {/* Step 3 & 5: 5-Tab Unlock-Gated Dungeon Shop Drawer (Build Phase only) */}
      {phase === 'dungeon' && !raidMode && shopOpen && (
        <DungeonShopDrawer
          activeTab={shopTab}
          onSelectTab={(t) => {
            unlockAudio();
            dungeonAudio.playStoneClick();
            setShopTab(t);
          }}
          gold={gold}
          rank={rank}
          monsterCount={monsters.length}
          monsterCap={coreTier.monsterCap}
          coreLevel={coreLevel}
          prisonCellCount={prisonCells.length}
          activeRoomSize={activeRoomSize}
          activeTheme={activeTheme}
          ownedThemes={ownedThemes}
          onClose={handleCloseShop}
          onSelectMonster={handleSelectShopMonster}
          onSelectTrap={handleSelectShopTrap}
          onSelectWall={handleSelectShopWall}
          onSelectRoomExpansion={handleSelectRoomExpansion}
          onSelectTheme={handleSelectTheme}
          onUpgradeCore={handleUpgradeCore}
          onLockedTap={handleLockedShopTap}
          onTooExpensiveTap={handleTooExpensiveTap}
          onCapFullTap={handleCapFullTap}
        />
      )}

      {/* Step 3, 4, 5 & 6: Monster, Structure & Adventurer Quick-Inspector Cards */}
      {phase === 'dungeon' && !shopOpen && inspectedMonster && (
        <MonsterInspectorCard
          monster={inspectedMonster}
          structures={structures}
          allMonsters={monsters}
          vaultItemCount={lootVault.length}
          dungeonRank={rank}
          gold={gold}
          raidMode={raidMode}
          recallCooldown={raidHud?.recallCooldown ?? 0}
          onRecall={handleRecallMonster}
          onOpenEquipVault={(monId) => handleOpenVault(monId)}
          onUnequipGear={handleUnequipMonsterGear}
          onOpenEvolution={(mon) => {
            unlockAudio();
            dungeonAudio.playModalSlide(true);
            setEvolutionMonsterId(mon.id);
          }}
          onInfuseElement={handleInfuseElement}
          onRelocate={handleRelocateMonster}
          onDismiss={handleDismissMonster}
          onClose={() => setInspectedEntity(null)}
        />
      )}

      {phase === 'dungeon' && !raidMode && !shopOpen && inspectedStructure && (
        <StructureInspectorCard
          structure={inspectedStructure}
          prisoner={inspectedPrisoner}
          onOpenPrison={() => {
            unlockAudio();
            dungeonAudio.playModalSlide(true);
            setInspectedEntity(null);
            setShowPrisonModal(true);
          }}
          onRelocate={handleRelocateStructure}
          onRemove={handleRemoveStructure}
          onClose={() => setInspectedEntity(null)}
        />
      )}

      {phase === 'dungeon' && raidMode && inspectedAdventurer && (
        <AdventurerInspectorCard
          adventurer={inspectedAdventurer}
          isTargeted={
            activeRaidRef.current?.targetedAdventurerId ===
            inspectedAdventurer.profile.id
          }
          onClose={() => setInspectedAdventurer(null)}
        />
      )}

      {/* Step 5: Organic Rank E->S Overlord Seal Modal, Evolution Chamber & Prison Workforce */}
      {phase === 'dungeon' && dungeonPopover === 'rank' && (
        <OverlordRankModal
          currentRank={rank}
          totalMight={might}
          gold={gold}
          trophies={trophies}
          onClaimRankUp={handleClaimRankUp}
          onClose={handleCloseDungeonPopover}
        />
      )}

      {phase === 'dungeon' && evolutionMonster && (
        <EvolutionChamberModal
          monster={evolutionMonster}
          dungeonRank={rank}
          gold={gold}
          onConfirmEvolution={handleConfirmEvolution}
          onClose={() => {
            unlockAudio();
            dungeonAudio.playModalSlide(false);
            setEvolutionMonsterId(null);
          }}
        />
      )}

      {phase === 'dungeon' && showPrisonModal && (
        <PrisonManagerModal
          dungeonRank={rank}
          gold={gold}
          prisonCells={prisonCells}
          prisoners={prisoners}
          currentMonsterCount={monsters.length}
          monsterCap={coreTier.monsterCap}
          onAssignJob={handleAssignPrisonerJob}
          onConvertToThrall={handleConvertPrisonerToThrall}
          onRansomPrisoner={handleRansomPrisoner}
          onClose={() => {
            unlockAudio();
            dungeonAudio.playModalSlide(false);
            setShowPrisonModal(false);
          }}
        />
      )}

      {/* Step 6: Loot Vault & Black Market Modal */}
      {phase === 'dungeon' && vaultOpen && (
        <LootVaultModal
          items={lootVault}
          gold={gold}
          wave={wave}
          monsters={monsters}
          initialEquipTargetMonsterId={vaultEquipTargetMonsterId}
          onSellItem={handleSellLootItem}
          onQuickSell={handleQuickSellLoot}
          onEquipItem={handleEquipLootToMonster}
          onClose={() => {
            unlockAudio();
            dungeonAudio.playModalSlide(false);
            setVaultOpen(false);
            setVaultEquipTargetMonsterId(null);
          }}
        />
      )}

      {/* Step 4 & 5: Raid Victory & Defeat Summary Modals */}
      {phase === 'dungeon' && victorySummary && (
        <RaidVictoryModal
          summary={victorySummary}
          onContinue={handleVictoryContinue}
        />
      )}

      {phase === 'dungeon' && defeatInfo && (
        <RaidDefeatModal
          wave={defeatInfo.wave}
          recoveryGold={defeatInfo.recoveryGold}
          slainCount={defeatInfo.slainCount}
          onRetry={handleDefeatRetry}
        />
      )}

      {/* Interactive Popovers & Pause Overlay */}
      {phase === 'dungeon' && dungeonPopover === 'core' && (
        <CoreStatusCard
          coreLevel={coreLevel}
          coreHp={raidMode && raidCoreHp !== null ? Math.ceil(raidCoreHp) : coreTier.maxHp}
          coreMaxHp={coreTier.maxHp}
          monsterCount={monsters.length}
          monsterCap={coreTier.monsterCap}
          shadowBoltDmg={coreTier.shadowBoltDmg}
          passiveZapDmg={coreTier.passiveZapDmg}
          onOpenCoreShop={() => handleOpenShop('core')}
          onClose={handleCloseDungeonPopover}
        />
      )}

      {phase === 'dungeon' && dungeonPopover === 'wave' && (
        <WaveIntelPopover
          wave={wave}
          raidMode={raidMode}
          endlessMode={endlessModeUnlocked}
          onStartRaid={handleStartRaid}
          onClose={handleCloseDungeonPopover}
        />
      )}

      {phase === 'dungeon' && dungeonPopover === 'pause' && (
        <PauseOverlay
          wave={wave}
          rank={rank}
          gold={gold}
          onResume={handleCloseDungeonPopover}
          onOpenLedger={() => handleOpenModal('ledger')}
          onOpenSettings={() => handleOpenModal('settings')}
          onReturnToMainMenu={handleReturnToMainMenu}
        />
      )}

      {/* Step 9: Non-Intrusive 3-Step First-Time Guided Onboarding Banner */}
      {phase === 'dungeon' &&
        onboarding.status === 'active' &&
        !shopOpen &&
        activeModal === 'none' &&
        dungeonPopover === 'none' &&
        !vaultOpen &&
        !showPrisonModal &&
        !evolutionMonster &&
        !victorySummary &&
        !defeatInfo &&
        !showRankSVictoryModal && (
          <OnboardingGuideBanner
            step={onboarding.step}
            raidMode={raidMode}
            hasLootInVault={lootVault.length > 0}
            onSkip={handleSkipOnboarding}
            onFinishStep3={completeOnboardingStep3}
          />
        )}

      {/* Step 9: Grand Rank S Mythic Overlord Victory & Endless Mode Coronation Modal */}
      {phase === 'dungeon' && showRankSVictoryModal && (
        <MythicOverlordVictoryModal
          wave={wave}
          might={might}
          codexCount={codexProgress.discoveredIds.length}
          ledger={ledger}
          onEnterEndlessMode={handleEnterEndlessMode}
          onReturnToMainMenu={handleReturnToMainMenu}
        />
      )}

      {/* Smooth obsidian fade curtain when returning from Dungeon -> Main Menu */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-45 bg-[#0B0C12] transition-opacity duration-350 ${
          phase === 'returning' ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Shared Modals (Work identically from Main Menu & inside Dungeon!) */}
      {activeModal === 'howtoplay' && (
        <HowToPlayModal
          onClose={handleCloseModal}
          onPlayClick={handlePlayClick}
          onPlayDisabledFeedback={handlePlayDisabledFeedback}
          onReplayOnboarding={handleReplayOnboarding}
        />
      )}

      {activeModal === 'settings' && (
        <SettingsModal
          settings={settings}
          saveData={saveData}
          onUpdateSettings={handleUpdateSettings}
          onSfxSliderRelease={handleSfxSliderRelease}
          onHapticsEnabledNow={handleHapticsEnabledNow}
          onPlayClick={handlePlayClick}
          onPlayDisabledFeedback={handlePlayDisabledFeedback}
          onResetProgress={handleResetProgress}
          onClose={handleCloseModal}
        />
      )}

      {activeModal === 'codex' && (
        <CodexModal
          progress={codexProgress}
          canClaimBountyGold={phase === 'dungeon' || saveData !== null}
          isMidRaid={phase === 'dungeon' && raidMode}
          onSelectEntryRead={handleMarkCodexEntryRead}
          onClaimMilestone={handleClaimCodexMilestone}
          onClose={handleCloseModal}
          onPlayClick={handlePlayClick}
        />
      )}

      {activeModal === 'ledger' && (
        <OverlordLedgerModal
          rank={rank}
          wave={wave}
          might={might}
          codexCount={codexProgress.discoveredIds.length}
          endlessModeUnlocked={endlessModeUnlocked}
          monsters={monsters}
          ledger={ledger}
          onClose={handleCloseModal}
        />
      )}

      {/* Portrait Mobile Orientation Guard (Auto-Pauses Active Combat & Movement) */}
      <LandscapeGuard onPortraitChange={setIsPortraitLocked} />
    </main>
  );
}
