import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import type { DungeonCameraMode } from './DungeonArena3D';
import {
  ARCHITECT_MAX_ZOOM,
  ARCHITECT_MIN_ZOOM,
  WALK_ZOOM_MAX,
  WALK_ZOOM_MIN,
  type GridCoord,
} from '../game/cryptPhysics';
import type { ActivePlacementItem } from '../game/dungeonState';
import type { GameSettings } from '../game/settings';
import {
  RunicTomeIcon,
  SmallAmethystDiamond,
  SpeakerIcon,
} from './GameIcons';
import { VirtualThumbstick } from './VirtualThumbstick';

import {
  getElementById,
  isRankUnlocked,
  type DungeonRank,
} from '../game/shopCatalog';
import {
  DM_SPELL_META,
  RECALL_COOLDOWN_SEC,
  type ActiveBossThreat,
  type DmSpellId,
} from '../game/raidEngine';
import {
  stepRollingNumber,
  type HudQueuedNotice,
} from '../game/hudPolish';
import {
  formatCompactStat,
  type OnboardingHighlightTarget,
} from '../game/overlordFinale';

export interface HudToastMessage {
  id: number;
  text: string;
  tone: 'error' | 'gold' | 'violet';
}

export interface HudGoldDelta {
  id: number;
  text: string;
  positive: boolean;
}

export interface RaidHudSnapshot {
  defeatedFoes: number;
  totalFoes: number;
  dmCooldowns: Record<DmSpellId, number>;
  recallCooldown: number;
  endangeredMonsterId: string | null;
  endangeredMonsterName: string | null;
  activeThreat: ActiveBossThreat | null;
}

interface DungeonHudProps {
  gold: number;
  coreHp: number;
  coreMaxHp: number;
  rank: DungeonRank;
  endlessModeUnlocked?: boolean;
  onboardingHighlight?: OnboardingHighlightTarget;
  might: number;
  canRankUp: boolean;
  nextRankTarget: DungeonRank | null;
  rankUpBanner: { rank: DungeonRank; title: string; id: number } | null;
  lootDropBanner: {
    rank: DungeonRank;
    name: string;
    infusedRare?: 'light' | 'darkness' | null;
    id: number;
  } | null;
  unreadLootCount: number;
  unreadCodexCount: number;
  queuedNotices: readonly HudQueuedNotice[];
  wave: number;
  raidMode: boolean;
  raidSpeed: 1 | 2;
  raidHud: RaidHudSnapshot | null;
  ultraRareBanner: { element: 'light' | 'darkness'; id: number } | null;
  prisonCellCount: number;
  prisonerCount: number;
  captureMode: boolean;
  canToggleCapture: boolean;
  freePrisonCells: number;
  cameraMode: DungeonCameraMode;
  settings: GameSettings;
  architectZoom: number;
  walkZoom: number;
  pulseCooldownRatio: number;
  selectedTile: GridCoord | null;
  paused: boolean;
  shopOpen: boolean;
  demolishMode: boolean;
  activePlacement: ActivePlacementItem | null;
  toast: HudToastMessage | null;
  goldDelta: HudGoldDelta | null;
  joystickInputRef: MutableRefObject<{ x: number; y: number }>;
  onToggleCameraMode: () => void;
  onTriggerStaffPulse: () => void;
  onStartRaid: () => void;
  onToggleRaidSpeed: () => void;
  onToggleCaptureMode: () => void;
  onOpenPrison: () => void;
  onCastDmSpell: (spellId: DmSpellId) => void;
  onQuickRecall: (monsterId: string) => void;
  onLockThreatTarget: (adventurerId: string) => void;
  onOpenShop: () => void;
  onToggleDemolishMode: () => void;
  onRotatePlacement: () => void;
  onCancelPlacement: () => void;
  onRotateArchitect: (deltaDeg: number) => void;
  onStepArchitectZoom: (delta: number) => void;
  onStepWalkZoom: (delta: number) => void;
  onRecenterArchitect: () => void;
  onClearSelectedTile: () => void;
  onOpenCoreCard: () => void;
  onOpenRankPreview: () => void;
  onOpenWaveIntel: () => void;
  onOpenVault: () => void;
  onOpenCodex: () => void;
  onToggleMute: () => void;
  onOpenPause: () => void;
}

function GoldCoinIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" fill="#FBBF24" stroke="#B45309" strokeWidth="1.6" />
      <circle cx="12" cy="12" r="6.5" fill="#F59E0B" stroke="#FEF08A" strokeWidth="1" />
      <polygon points="12,7.5 15,12 12,16.5 9,12" fill="#FEF9C3" />
    </svg>
  );
}

function CrossedSwordsIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" fill="none" aria-hidden="true">
      <path d="M5 19L19 5M14 5H19V10" stroke="#FBBF24" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M19 19L5 5M10 5H5V10" stroke="#C89B3C" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4 15L9 20M20 15L15 20" stroke="#9CA3AF" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function StaffPulseIcon() {
  return (
    <svg viewBox="0 0 32 32" className="w-7 h-7 sm:w-8 sm:h-8" fill="none" aria-hidden="true">
      <circle cx="16" cy="16" r="11" stroke="#E879F9" strokeWidth="1.8" strokeDasharray="4 3" opacity="0.85" />
      <line x1="16" y1="27" x2="16" y2="11" stroke="#F4F1EA" strokeWidth="2.8" strokeLinecap="round" />
      <polygon points="16,3.5 21,10 16,16.5 11,10" fill="#8B5CF6" stroke="#F5D0FE" strokeWidth="1.5" />
      <path d="M7 22C9.5 24 12.5 25 16 25C19.5 25 22.5 24 25 22" stroke="#E879F9" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function AnvilShopIcon() {
  return (
    <svg viewBox="0 0 28 28" className="w-6 h-6 shrink-0" fill="none" aria-hidden="true">
      <path
        d="M5 11H21L24 13.5L21 16H17.5L19 21H9L10.5 16H6L4 13.5L5 11Z"
        fill="#FEF3C7"
        stroke="#78350F"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <circle cx="20.5" cy="7.5" r="3.5" fill="#FBBF24" stroke="#78350F" strokeWidth="1.2" />
    </svg>
  );
}

function PickaxeRemoveIcon() {
  return (
    <svg viewBox="0 0 28 28" className="w-5 h-5 shrink-0" fill="none" aria-hidden="true">
      <path d="M7 21L18.5 9.5" stroke="#F4F1EA" strokeWidth="2.2" strokeLinecap="round" />
      <path
        d="M12.5 6.5C16.2 6.8 19.5 9.5 21.5 13.5L18.5 14.5C17 11.8 14.8 10 11.8 9.2L12.5 6.5Z"
        fill="#EF4444"
        stroke="#FCA5A5"
        strokeWidth="1.2"
      />
    </svg>
  );
}

function IsometricGridIcon() {
  return (
    <svg viewBox="0 0 28 28" className="w-6 h-6 sm:w-7 sm:h-7 shrink-0" fill="none" aria-hidden="true">
      <polygon points="14,3 25,9 14,15 3,9" fill="#FBBF24" fillOpacity="0.22" stroke="#FBBF24" strokeWidth="1.8" />
      <path d="M3 14.5L14 20.5L25 14.5" stroke="#C89B3C" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M3 19.5L14 25.5L25 19.5" stroke="#C89B3C" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" opacity="0.7" />
      <line x1="8.5" y1="6" x2="19.5" y2="12" stroke="#FBBF24" strokeWidth="1.1" opacity="0.7" />
      <line x1="19.5" y1="6" x2="8.5" y2="12" stroke="#FBBF24" strokeWidth="1.1" opacity="0.7" />
    </svg>
  );
}

function HoodedOverlordIcon() {
  return (
    <svg viewBox="0 0 28 28" className="w-6 h-6 sm:w-7 sm:h-7 shrink-0" fill="none" aria-hidden="true">
      <path d="M7 11L14 4L21 11V19H7V11Z" fill="#141620" stroke="#E879F9" strokeWidth="1.8" />
      <rect x="9.5" y="11" width="9" height="6" fill="#07080D" />
      <rect x="11" y="13" width="2.2" height="1.5" fill="#E879F9" />
      <rect x="14.8" y="13" width="2.2" height="1.5" fill="#E879F9" />
      <path d="M5 24C6 21 9 19.5 14 19.5C19 19.5 22 21 23 24" stroke="#C89B3C" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function VaultChestIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5 sm:w-6 sm:h-6" fill="none" aria-hidden="true">
      <rect x="3" y="8" width="18" height="12" rx="2" fill="#2A1F10" stroke="#FBBF24" strokeWidth="1.7" />
      <path d="M3 11.5H21" stroke="#C89B3C" strokeWidth="1.6" />
      <path d="M4 8C4 5.5 6.5 4.5 12 4.5C17.5 4.5 20 5.5 20 8" fill="#3D2B14" stroke="#FBBF24" strokeWidth="1.6" />
      <rect x="10" y="10" width="4" height="4.5" rx="0.9" fill="#FACC15" stroke="#78350F" strokeWidth="1" />
    </svg>
  );
}

const DIRECTION_LABELS = ['NORTH', 'EAST', 'SOUTH', 'WEST'] as const;

function useRollingCounter(target: number, durationMs = 320) {
  const [display, setDisplay] = useState(target);
  const [popping, setPopping] = useState(false);
  const [delta, setDelta] = useState<{ id: number; amount: number } | null>(null);
  const currentRef = useRef(target);
  const prevTargetRef = useRef(target);
  const rafRef = useRef(0);
  const popTimerRef = useRef<number | null>(null);
  const deltaTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const prevTarget = prevTargetRef.current;
    if (prevTarget === target) return;
    const diff = target - prevTarget;
    prevTargetRef.current = target;

    const startVal = currentRef.current;
    const startTs = performance.now();
    setPopping(true);
    setDelta({ id: Date.now() + Math.random(), amount: diff });

    if (popTimerRef.current !== null) window.clearTimeout(popTimerRef.current);
    popTimerRef.current = window.setTimeout(() => setPopping(false), 300);

    if (deltaTimerRef.current !== null) window.clearTimeout(deltaTimerRef.current);
    deltaTimerRef.current = window.setTimeout(() => setDelta(null), 1050);

    cancelAnimationFrame(rafRef.current);
    const animate = (now: number) => {
      const progress = Math.min(1, (now - startTs) / durationMs);
      const val = stepRollingNumber(startVal, target, progress);
      currentRef.current = val;
      setDisplay(val);
      if (progress < 1) {
        rafRef.current = requestAnimationFrame(animate);
      }
    };
    rafRef.current = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafRef.current);
    };
  }, [target, durationMs]);

  useEffect(() => {
    return () => {
      cancelAnimationFrame(rafRef.current);
      if (popTimerRef.current !== null) window.clearTimeout(popTimerRef.current);
      if (deltaTimerRef.current !== null) window.clearTimeout(deltaTimerRef.current);
    };
  }, []);

  return { display, popping, delta };
}

export function DungeonHud({
  gold,
  coreHp,
  coreMaxHp,
  rank,
  endlessModeUnlocked = false,
  onboardingHighlight = null,
  might,
  canRankUp,
  nextRankTarget,
  rankUpBanner,
  lootDropBanner,
  unreadLootCount,
  unreadCodexCount,
  queuedNotices,
  wave,
  raidMode,
  raidSpeed,
  raidHud,
  ultraRareBanner,
  prisonCellCount,
  prisonerCount,
  captureMode,
  canToggleCapture,
  freePrisonCells,
  cameraMode,
  settings,
  architectZoom,
  walkZoom,
  pulseCooldownRatio,
  selectedTile,
  paused,
  shopOpen,
  demolishMode,
  activePlacement,
  toast,
  goldDelta,
  joystickInputRef,
  onToggleCameraMode,
  onTriggerStaffPulse,
  onStartRaid,
  onToggleRaidSpeed,
  onToggleCaptureMode,
  onOpenPrison,
  onCastDmSpell,
  onQuickRecall,
  onLockThreatTarget,
  onOpenShop,
  onToggleDemolishMode,
  onRotatePlacement,
  onCancelPlacement,
  onRotateArchitect,
  onStepArchitectZoom,
  onStepWalkZoom,
  onRecenterArchitect,
  onClearSelectedTile,
  onOpenCoreCard,
  onOpenRankPreview,
  onOpenWaveIntel,
  onOpenVault,
  onOpenCodex,
  onToggleMute,
  onOpenPause,
}: DungeonHudProps) {
  const hpRatio = coreHp / Math.max(1, coreMaxHp);
  const hpPct = Math.max(0, Math.min(100, Math.round(hpRatio * 100)));
  const hpBarColor = hpPct > 50 ? '#10B981' : hpPct > 25 ? '#F59E0B' : '#EF4444';
  const coreCritical = raidMode && coreHp > 0 && hpRatio < 0.25;

  const rollingGold = useRollingCounter(gold, 320);
  const rollingMight = useRollingCounter(might, 320);

  const isAtMinZoom = architectZoom <= ARCHITECT_MIN_ZOOM + 0.02;
  const isAtMaxZoom = architectZoom >= ARCHITECT_MAX_ZOOM - 0.02;
  const isAtWalkClosest = walkZoom <= WALK_ZOOM_MIN + 0.02;
  const isAtWalkWidest = walkZoom >= WALK_ZOOM_MAX - 0.02;
  const pulseCooling = pulseCooldownRatio > 0.005;

  // Support smooth press-and-hold on the Walk Zoom Pill (-) and (+) buttons
  const walkZoomHoldRef = useRef<number | null>(null);
  const stopWalkZoomHold = () => {
    if (walkZoomHoldRef.current !== null) {
      window.clearInterval(walkZoomHoldRef.current);
      walkZoomHoldRef.current = null;
    }
  };
  useEffect(() => stopWalkZoomHold, []);
  const startWalkZoomHold = (delta: number) => {
    stopWalkZoomHold();
    onStepWalkZoom(delta);
    walkZoomHoldRef.current = window.setInterval(() => {
      onStepWalkZoom(delta * 0.72);
    }, 115);
  };

  const activeThreat = raidMode ? raidHud?.activeThreat ?? null : null;
  const threatElement = activeThreat?.elementId
    ? getElementById(activeThreat.elementId)
    : null;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none flex flex-col justify-between px-[2.5%] pt-[3.2%] pb-[3.8%]">
      {/* STEP 8: CORE CRITICAL (<25% HP) TRANSLUCENT PULSING CRIMSON EDGE VIGNETTE (ZERO CENTER OBSTRUCTION) */}
      {coreCritical && (
        <div
          aria-hidden="true"
          data-testid="core-low-hp-vignette"
          className="pointer-events-none fixed inset-0 z-10 animate-pulse border-2 border-[#EF4444]/50 shadow-[inset_0_0_96px_22px_rgba(220,38,38,0.44)]"
        />
      )}

      {/* ===================================================================== */}
      {/* TOP BAR (IDENTICAL IN BOTH WALK & ARCHITECT VIEWS)                    */}
      {/* ===================================================================== */}
      <div className="relative flex items-start justify-between w-full gap-2">
        {/* 1. TOP-LEFT RESOURCE & CORE CLUSTER */}
        <div className="pointer-events-auto relative flex flex-col gap-2 min-w-0">
          <div className="flex items-center gap-2">
            {/* Gold Pill with 320ms smooth digit roll-up & brief 1.10x glow pop */}
            <div
              data-testid="hud-gold-pill"
              className={`relative inline-flex items-center gap-2 h-10 sm:h-11 px-3 sm:px-3.5 rounded-xl bg-[#151722]/92 border transition-transform duration-200 shadow-[0_6px_16px_rgba(0,0,0,0.55)] ${
                rollingGold.popping
                  ? 'scale-110 border-[#FEF08A] shadow-[0_0_20px_rgba(251,191,36,0.45)]'
                  : 'scale-100 border-[#C89B3C]'
              }`}
            >
              <GoldCoinIcon />
              <span className="font-mono-num font-bold text-xs sm:text-sm text-[#FBBF24] whitespace-nowrap">
                {formatCompactStat(rollingGold.display)} G
              </span>

              {/* Floating Gold Spend / Refund Pop */}
              {goldDelta && (
                <span
                  key={goldDelta.id}
                  data-testid="hud-gold-delta"
                  className={`pointer-events-none animate-modal-pop absolute left-0 -top-6 px-2 py-0.5 rounded-md border font-mono-num font-extrabold text-[11px] whitespace-nowrap shadow-[0_6px_16px_rgba(0,0,0,0.8)] ${
                    goldDelta.positive
                      ? 'bg-[#0F2920] border-[#10B981] text-[#34D399]'
                      : 'bg-[#2A1F10] border-[#FBBF24] text-[#FBBF24]'
                  }`}
                >
                  {goldDelta.text}
                </span>
              )}
            </div>

            {/* Core HP Pill */}
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenCoreCard();
              }}
              aria-label={`Dungeon Core Health ${coreHp} of ${coreMaxHp}. Tap for Core Status`}
              className={`btn-squish inline-flex items-center gap-2 h-10 sm:h-11 px-2.5 sm:px-3 rounded-xl bg-[#151722]/92 border shadow-[0_6px_16px_rgba(0,0,0,0.55)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] ${
                coreCritical
                  ? 'border-[#EF4444] shadow-[0_0_20px_rgba(239,68,68,0.55)] animate-pulse'
                  : 'border-[#C89B3C] hover:border-[#E879F9]'
              }`}
            >
              <SmallAmethystDiamond className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
              <div className="relative w-24 sm:w-32 h-5 rounded-md bg-[#0E1018] border border-[#3C4257] overflow-hidden flex items-center justify-center">
                <div
                  style={{ width: `${hpPct}%`, backgroundColor: hpBarColor }}
                  className="absolute inset-y-0 left-0 transition-all duration-300"
                />
                <span className="relative z-10 font-mono-num font-bold text-[11px] sm:text-xs text-[#F4F1EA] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] whitespace-nowrap">
                  {coreHp} / {coreMaxHp}
                </span>
              </div>
            </button>
          </div>

          {/* Row 2: Dungeon Rank & Might Pill (320ms Might roll-up + brief glow pop + delta tag) */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="hud-rank-might-pill"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenRankPreview();
              }}
              aria-label={`Dungeon Rank ${rank}, Might ${might}. Tap for Overlord Rank Seal panel`}
              className={`btn-squish relative self-start inline-flex items-center gap-2 h-8 sm:h-9 px-2.5 rounded-lg bg-[#151722]/92 border transition-transform duration-200 shadow-[0_4px_14px_rgba(0,0,0,0.5)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] ${
                rollingMight.popping ? 'scale-105 border-[#E879F9]' : 'scale-100'
              } ${
                onboardingHighlight === 'rank'
                  ? 'ring-2 ring-[#FBBF24] ring-offset-2 ring-offset-[#0B0C12] animate-pulse border-[#FEF08A]'
                  : canRankUp
                    ? 'border-[#FACC15] shadow-[0_0_20px_rgba(250,204,21,0.45)] animate-pulse'
                    : rank === 'S'
                      ? 'border-[#FACC15]/85 hover:border-[#FDE047]'
                      : 'border-[#3C4257] hover:border-[#C89B3C]'
              }`}
            >
              <span
                className={`px-2 py-0.5 rounded border font-rank text-[11px] sm:text-xs whitespace-nowrap ${
                  rank === 'S'
                    ? 'bg-[#2B2212] border-[#FACC15] text-[#FACC15]'
                    : 'bg-[#222536] border-[#3C4257] text-[#F4F1EA]'
                }`}
              >
                RANK {rank}
              </span>
              {endlessModeUnlocked && (
                <span
                  data-testid="hud-overlord-crest"
                  className="px-1.5 py-0.5 rounded bg-gradient-to-r from-[#F59E0B] to-[#FACC15] text-[#0B0C12] font-rank text-[9px] tracking-wider whitespace-nowrap shadow-[0_0_12px_rgba(250,204,21,0.55)]"
                >
                  ★ OVERLORD
                </span>
              )}
              <span
                className={`font-mono-num font-bold text-[11px] sm:text-xs whitespace-nowrap transition-colors ${
                  rollingMight.popping ? 'text-[#FDE047]' : 'text-[#F4F1EA]'
                }`}
              >
                MIGHT: {formatCompactStat(rollingMight.display)}
              </span>
              {canRankUp && nextRankTarget ? (
                <span className="px-1.5 py-0.5 rounded bg-[#FACC15] text-[#12100A] font-rank text-[9px] tracking-wider whitespace-nowrap">
                  ★ RANK {nextRankTarget}!
                </span>
              ) : (
                <span aria-hidden="true" className="text-[#FBBF24] text-xs font-bold">
                  ›
                </span>
              )}

              {rollingMight.delta && rollingMight.delta.amount !== 0 && (
                <span
                  key={rollingMight.delta.id}
                  data-testid="hud-might-delta"
                  className={`pointer-events-none animate-modal-pop absolute -right-2 -bottom-6 px-2 py-0.5 rounded-md border font-mono-num font-extrabold text-[10px] whitespace-nowrap shadow-[0_6px_14px_rgba(0,0,0,0.85)] ${
                    rollingMight.delta.amount > 0
                      ? 'bg-[#231438] border-[#E879F9] text-[#F5D0FE]'
                      : 'bg-[#2A1116] border-[#EF4444] text-[#FCA5A5]'
                  }`}
                >
                  {rollingMight.delta.amount > 0
                    ? `+${rollingMight.delta.amount} Might`
                    : `${rollingMight.delta.amount} Might`}
                </span>
              )}
            </button>

            {/* Build Phase Prison Shortcut (visible once >= 1 Prison Cell is built) */}
            {!raidMode && prisonCellCount > 0 && (
              <button
                type="button"
                data-testid="hud-prison-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenPrison();
                }}
                aria-label={`Open Dungeon Prison (${prisonerCount} of ${prisonCellCount} cells occupied)`}
                className="btn-squish inline-flex items-center gap-1.5 h-8 sm:h-9 px-2.5 rounded-lg bg-[#1D1630]/92 border border-[#A855F7]/80 hover:border-[#E879F9] text-[11px] font-display font-extrabold tracking-wider text-[#E9D5FF] shadow-[0_4px_14px_rgba(0,0,0,0.5)] cursor-pointer"
              >
                <span>⛓ PRISON</span>
                <span className="font-mono-num text-[#FACC15]">
                  ({prisonerCount}/{prisonCellCount})
                </span>
              </button>
            )}
          </div>

          {/* Row 3 (Live Raid): Capture Snare Mode Toggle (Rank C + >= 1 Prison Cell) */}
          {raidMode && canToggleCapture && (
            <button
              type="button"
              data-testid="hud-capture-toggle"
              disabled={freePrisonCells <= 0 && !captureMode}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleCaptureMode();
              }}
              aria-pressed={captureMode}
              className={`btn-squish self-start inline-flex items-center gap-2 h-8 sm:h-9 px-3 rounded-lg border-2 font-display font-extrabold text-[10px] sm:text-[11px] tracking-[0.08em] shadow-[0_6px_18px_rgba(0,0,0,0.65)] ${
                freePrisonCells <= 0
                  ? 'bg-[#1A1C28]/90 border-[#4B5563] text-[#9CA3AF] cursor-not-allowed'
                  : captureMode
                    ? 'bg-[#3B1764]/95 border-[#E879F9] text-[#FDF4FF] shadow-[0_0_20px_rgba(232,121,249,0.45)] cursor-pointer'
                    : 'bg-[#151722]/92 border-[#C89B3C]/80 text-[#E5E2F2] hover:border-[#E879F9] cursor-pointer'
              }`}
            >
              <span>⛓ CAPTURE: {freePrisonCells <= 0 ? 'FULL' : captureMode ? 'ON' : 'OFF'}</span>
              <span className="font-mono-num text-[10px] text-[#FACC15]">
                ({freePrisonCells}/{prisonCellCount} FREE)
              </span>
            </button>
          )}
        </div>

        {/* 2. TOP-CENTER WAVE & PHASE BANNER (+ RAID PROGRESS / SPEED / ULTRA-RARE / TOAST) */}
        <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-0 flex flex-col items-center gap-2">
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              data-testid="hud-wave-banner"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenWaveIntel();
              }}
              aria-label={
                raidMode
                  ? `Raid in progress, Wave ${wave}`
                  : `Build Phase, Wave ${wave}. Tap for Wave Intel`
              }
              className={`btn-squish flex items-center gap-2.5 px-4 sm:px-5 py-1.5 sm:py-2 rounded-xl bg-[#151722]/94 border-2 ring-1 ring-inset ring-[#0B0C12]/70 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] ${
                raidMode
                  ? 'border-[#EF4444] shadow-[0_8px_24px_rgba(0,0,0,0.72),0_0_20px_rgba(239,68,68,0.28)]'
                  : 'border-[#C89B3C] hover:border-[#FBBF24] shadow-[0_8px_24px_rgba(0,0,0,0.68),0_0_16px_rgba(16,185,129,0.16)]'
              }`}
            >
              <CrossedSwordsIcon />
              <div className="flex flex-col items-start leading-tight">
                <span
                  className={`font-mono-num font-bold text-[9px] sm:text-[10px] tracking-[0.2em] uppercase whitespace-nowrap ${
                    raidMode ? 'text-[#FCA5A5]' : 'text-[#10B981]'
                  }`}
                >
                  {raidMode ? 'RAID IN PROGRESS' : 'BUILD PHASE'}
                </span>
                <span className="font-display font-extrabold text-xs sm:text-sm tracking-[0.08em] text-[#F4F1EA] whitespace-nowrap">
                  {raidMode && raidHud
                    ? `WAVE ${wave} • FOES ${raidHud.defeatedFoes} / ${raidHud.totalFoes}`
                    : `WAVE ${wave} • TAP FOR INTEL`}
                </span>
              </div>
            </button>

            {raidMode && (
              <button
                type="button"
                data-testid="raid-speed-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleRaidSpeed();
                }}
                aria-label={`Raid speed ${raidSpeed}x. Tap to toggle`}
                className={`btn-squish h-10 sm:h-11 px-3 rounded-xl border-2 font-mono-num font-extrabold text-xs tracking-wider shadow-[0_6px_16px_rgba(0,0,0,0.65)] cursor-pointer ${
                  raidSpeed === 2
                    ? 'bg-[#3B1D7A] border-[#E879F9] text-[#F5D0FE]'
                    : 'bg-[#151722]/94 border-[#C89B3C] text-[#FBBF24] hover:border-[#FBBF24]'
                }`}
              >
                {raidSpeed}×
              </button>
            )}
          </div>

          {/* STEP 8: INTERACTIVE BOSS / ULTRA-RARE THREAT STRIP (X: 36%-66%, beneath Raid Progress Bar) */}
          {activeThreat && (
            <button
              type="button"
              data-testid="hud-threat-strip"
              onClick={(e) => {
                e.currentTarget.blur();
                onLockThreatTarget(activeThreat.adventurerId);
              }}
              aria-label={`Lock Shadow Bolt onto ${activeThreat.title}, Level ${activeThreat.level}`}
              className={`pointer-events-auto btn-squish animate-modal-pop w-[285px] sm:w-[350px] px-3 py-1.5 rounded-xl border-2 bg-[#14111D]/96 text-left shadow-[0_10px_28px_rgba(0,0,0,0.85)] cursor-pointer flex items-center gap-2.5 ${
                activeThreat.isTargeted
                  ? 'border-[#EF4444] shadow-[0_0_22px_rgba(239,68,68,0.5)]'
                  : activeThreat.isUltraRare
                    ? activeThreat.elementId === 'light'
                      ? 'border-[#FACC15] shadow-[0_0_22px_rgba(250,204,21,0.4)]'
                      : 'border-[#C026D3] shadow-[0_0_22px_rgba(192,38,211,0.45)]'
                    : 'border-[#F59E0B] hover:border-[#FEF08A]'
              }`}
            >
              {/* Rank / Element Crest */}
              <div
                style={{
                  borderColor: threatElement ? threatElement.glowHex : '#FBBF24',
                  color: threatElement ? threatElement.glowHex : '#FEF08A',
                }}
                className="w-8 h-8 rounded-lg bg-[#1F1A2C] border flex flex-col items-center justify-center shrink-0 leading-none"
              >
                <span className="font-rank text-xs font-extrabold">{activeThreat.rank}</span>
                <span className="text-[8px] font-bold tracking-wider opacity-90">
                  {activeThreat.isUltraRare ? 'RARE' : activeThreat.isBoss ? 'BOSS' : 'VIP'}
                </span>
              </div>

              {/* Title + Live Draining HP Bar */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display font-extrabold text-[11px] sm:text-xs text-[#F4F1EA] truncate">
                    {activeThreat.title}
                  </span>
                  <span className="font-mono-num font-bold text-[10px] text-[#FDE68A] shrink-0">
                    LV {activeThreat.level}
                  </span>
                </div>
                <div className="relative mt-1 h-3 rounded bg-[#0B0C12] border border-[#3C4257] overflow-hidden">
                  <div
                    style={{
                      width: `${Math.max(0, Math.min(100, Math.round((activeThreat.hp / Math.max(1, activeThreat.maxHp)) * 100)))}%`,
                      backgroundColor: activeThreat.isUltraRare
                        ? activeThreat.elementId === 'light'
                          ? '#FACC15'
                          : '#C026D3'
                        : '#EF4444',
                    }}
                    className="absolute inset-y-0 left-0 transition-all duration-150"
                  />
                  <span className="relative z-10 flex items-center justify-center h-full font-mono-num font-bold text-[9px] text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                    {Math.max(0, Math.ceil(activeThreat.hp))} / {activeThreat.maxHp}
                  </span>
                </div>
              </div>

              {/* Shadow Bolt Lock-On Pill */}
              <span
                data-testid="hud-threat-lock-badge"
                className={`px-2 py-1 rounded-lg font-display font-extrabold text-[9px] tracking-wider whitespace-nowrap shrink-0 border ${
                  activeThreat.isTargeted
                    ? 'bg-[#7F1D1D] border-[#FCA5A5] text-[#FEF2F2]'
                    : 'bg-[#222536] border-[#C89B3C]/70 text-[#FDE68A]'
                }`}
              >
                {activeThreat.isTargeted ? '◎ LOCKED' : '◎ LOCK'}
              </span>
            </button>
          )}

          {/* Celebratory Dungeon Rank-Up Achieved Banner */}
          {rankUpBanner && (
            <div
              key={rankUpBanner.id}
              role="status"
              data-testid="rank-up-banner"
              className="animate-modal-pop px-5 py-2 rounded-xl border-2 border-[#FACC15] bg-[#241A0E]/96 text-[#FEF08A] font-rank text-xs sm:text-sm tracking-[0.12em] shadow-[0_12px_36px_rgba(0,0,0,0.9),0_0_28px_rgba(250,204,21,0.45)] whitespace-nowrap"
            >
              ✦ DUNGEON RANK {rankUpBanner.rank} ACHIEVED — {rankUpBanner.title.toUpperCase()}! ✦
            </div>
          )}

          {/* Celebratory A-Rank / S-Rank Legendary Loot Drop Banner */}
          {lootDropBanner && (
            <div
              key={lootDropBanner.id}
              role="status"
              data-testid="loot-drop-banner"
              className={`animate-modal-pop px-5 py-2 rounded-xl border-2 font-rank text-xs sm:text-sm tracking-[0.1em] shadow-[0_12px_36px_rgba(0,0,0,0.9)] whitespace-nowrap ${
                lootDropBanner.rank === 'S'
                  ? 'bg-[#2B1F0A]/96 border-[#FACC15] text-[#FEF08A] shadow-[0_0_32px_rgba(250,204,21,0.55)]'
                  : 'bg-[#2B150A]/96 border-[#F97316] text-[#FED7AA] shadow-[0_0_24px_rgba(249,115,22,0.45)]'
              }`}
            >
              ✦ {lootDropBanner.rank === 'S' ? 'S-RANK LEGENDARY DROP' : 'A-RANK RELIC DROP'}:{' '}
              {lootDropBanner.name.toUpperCase()}! ✦
            </div>
          )}

          {/* Ultra-Rare 1.5% Elemental Mage Arrival Banner */}
          {ultraRareBanner && (
            <div
              key={ultraRareBanner.id}
              role="alert"
              className={`animate-modal-pop px-4 py-1.5 rounded-xl border-2 font-display font-extrabold text-xs tracking-[0.12em] shadow-[0_12px_32px_rgba(0,0,0,0.88)] whitespace-nowrap ${
                ultraRareBanner.element === 'light'
                  ? 'bg-[#2C2410]/96 border-[#FACC15] text-[#FEF08A]'
                  : 'bg-[#230E36]/96 border-[#C026D3] text-[#F5D0FE]'
              }`}
            >
              ✦ ULTRA-RARE {ultraRareBanner.element === 'light' ? 'LIGHT' : 'DARKNESS'} MAGE ENTERED THE CAVERN! ✦
            </div>
          )}

          {/* Active Demolish Mode Helper Banner */}
          {!raidMode && demolishMode && cameraMode === 'architect' && (
            <div
              role="status"
              data-testid="demolish-mode-banner"
              className="animate-modal-pop px-3.5 py-1.5 rounded-xl bg-[#2A1116]/95 border border-[#EF4444] text-[11px] sm:text-xs font-semibold text-[#FCA5A5] shadow-[0_8px_22px_rgba(0,0,0,0.75)] whitespace-nowrap"
            >
              Tap any placed Wall, Trap, or Prop to refund Gold • Tap REMOVE again to exit
            </div>
          )}

          {/* Non-blocking Toast Banner (Path Blocked / Rank Locked / Core Upgrade) */}
          {toast && (
            <div
              key={toast.id}
              role="alert"
              data-testid="hud-toast"
              className={`animate-modal-pop px-4 py-1.5 rounded-xl border font-bold text-xs shadow-[0_10px_28px_rgba(0,0,0,0.85)] whitespace-nowrap ${
                toast.tone === 'error'
                  ? 'bg-[#2A1116]/96 border-[#EF4444] text-[#FCA5A5]'
                  : toast.tone === 'violet'
                    ? 'bg-[#231438]/96 border-[#E879F9] text-[#F5D0FE]'
                    : 'bg-[#2A1F10]/96 border-[#FBBF24] text-[#FDE68A]'
              }`}
            >
              {toast.text}
            </div>
          )}
        </div>

        {/* 3. TOP-RIGHT UTILITY QUAD: VAULT, CODEX, MUTE, PAUSE */}
        <div className="pointer-events-auto flex items-center gap-2 sm:gap-2.5 shrink-0">
          <button
            type="button"
            data-testid="hud-vault-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenVault();
            }}
            aria-label={
              unreadLootCount > 0
                ? `Open Loot Vault and Black Market (${unreadLootCount} new items)`
                : 'Open Loot Vault and Black Market'
            }
            className={`btn-squish relative flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[#261E14] hover:bg-[#362818] border border-[#FBBF24] hover:border-[#FEF08A] shadow-[0_6px_16px_rgba(0,0,0,0.55),0_0_14px_rgba(251,191,36,0.2)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] ${
              onboardingHighlight === 'vault'
                ? 'ring-2 ring-[#FBBF24] ring-offset-2 ring-offset-[#0B0C12] animate-pulse'
                : ''
            }`}
          >
            <VaultChestIcon />
            {unreadLootCount > 0 && (
              <span
                data-testid="hud-vault-unread-badge"
                className="animate-pulse absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-gradient-to-br from-[#EF4444] to-[#F59E0B] border border-[#FEF08A] font-mono-num font-extrabold text-[10px] text-white flex items-center justify-center shadow-[0_2px_8px_rgba(239,68,68,0.75)]"
              >
                {unreadLootCount > 99 ? '99+' : unreadLootCount}
              </span>
            )}
          </button>

          <button
            type="button"
            data-testid="hud-codex-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenCodex();
            }}
            aria-label={
              unreadCodexCount > 0
                ? `Open Shadow Codex (${unreadCodexCount} new discoveries)`
                : 'Open Shadow Codex'
            }
            className="btn-squish relative flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[#222536] hover:bg-[#2C3046] border border-[#C89B3C] hover:border-[#8B5CF6] shadow-[0_6px_16px_rgba(0,0,0,0.55)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24]"
          >
            <RunicTomeIcon className="w-5 h-5 sm:w-6 sm:h-6" />
            {unreadCodexCount > 0 && (
              <span
                data-testid="hud-codex-unread-badge"
                className="animate-pulse absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-gradient-to-br from-[#F59E0B] to-[#FBBF24] border border-[#FEF08A] font-mono-num font-extrabold text-[10px] text-[#0B0C12] flex items-center justify-center shadow-[0_2px_10px_rgba(251,191,36,0.75)]"
              >
                +{unreadCodexCount > 99 ? '99' : unreadCodexCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={settings.muted ? 'Unmute game audio' : 'Mute game audio'}
            aria-pressed={settings.muted}
            className={`btn-squish flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[#222536] border shadow-[0_6px_16px_rgba(0,0,0,0.55)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] ${
              settings.muted
                ? 'border-[#EF4444] hover:border-[#F87171]'
                : 'border-[#C89B3C] hover:border-[#FBBF24]'
            }`}
          >
            <SpeakerIcon muted={settings.muted} className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenPause();
            }}
            aria-label="Pause Dungeon"
            className="btn-squish flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[#222536] hover:bg-[#2C3046] border border-[#C89B3C] hover:border-[#FBBF24] shadow-[0_6px_16px_rgba(0,0,0,0.55)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24]"
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
              <rect x="6" y="5" width="4" height="14" rx="1" fill="#F4F1EA" />
              <rect x="14" y="5" width="4" height="14" rx="1" fill="#F4F1EA" />
            </svg>
          </button>
        </div>
      </div>

      {/* STEP 8: UNIFIED 2-SLOT NON-OVERLAPPING TOP-RIGHT NOTIFICATION TOAST QUEUE */}
      {queuedNotices.length > 0 && (
        <div
          data-testid="hud-toast-queue"
          aria-live="polite"
          className="pointer-events-none fixed top-[88px] sm:top-[96px] right-[2.5%] z-35 flex flex-col items-end gap-2 max-w-[300px] sm:max-w-[332px]"
        >
          {queuedNotices.slice(0, 2).map((notice) => {
            const isCodex = notice.kind === 'codex';
            const isPermadeath = notice.kind === 'permadeath';
            const isCapture = notice.kind === 'capture';
            const isLoot = notice.kind === 'loot';
            return (
              <div
                key={notice.id}
                role={isPermadeath ? 'alert' : 'status'}
                data-testid={isCodex ? 'hud-codex-toast' : `hud-queue-${notice.kind}`}
                style={{ borderColor: notice.accentHex }}
                className={`animate-modal-pop w-full px-3.5 py-2 rounded-xl border-2 shadow-[0_10px_28px_rgba(0,0,0,0.88)] flex items-center gap-2.5 ${
                  notice.ultraRare
                    ? 'bg-gradient-to-r from-[#281442]/96 via-[#1B172A]/96 to-[#2B1F0E]/96 shadow-[0_0_24px_rgba(250,204,21,0.45)]'
                    : isPermadeath
                      ? 'bg-[#281016]/96 shadow-[0_0_20px_rgba(239,68,68,0.35)]'
                      : isCapture
                        ? 'bg-[#211334]/96 shadow-[0_0_18px_rgba(168,85,247,0.35)]'
                        : 'bg-[#151722]/96 shadow-[0_0_18px_rgba(251,191,36,0.28)]'
                }`}
              >
                {isCodex ? (
                  <RunicTomeIcon className="w-5 h-5 shrink-0" />
                ) : isLoot ? (
                  <VaultChestIcon />
                ) : (
                  <span
                    aria-hidden="true"
                    style={{ color: notice.accentHex }}
                    className="text-base font-extrabold shrink-0 w-5 text-center"
                  >
                    {isPermadeath ? '☠' : isCapture ? '⛓' : '✦'}
                  </span>
                )}
                <div className="min-w-0">
                  <div
                    style={{ color: notice.ultraRare ? '#FDE047' : notice.accentHex }}
                    className="font-display font-extrabold text-[11px] sm:text-xs tracking-wide truncate"
                  >
                    {notice.title}
                  </div>
                  {notice.subtitle && (
                    <div className="text-[10px] font-semibold text-[#D1D5DB] truncate">
                      {notice.subtitle}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* STEP 5: COMPACT 3RD-PERSON WALK CAMERA ZOOM PILL (LEFT EDGE ABOVE THUMBSTICK) */}
      {!shopOpen && cameraMode === 'walk' && (
        <div
          role="group"
          aria-label="Walk camera zoom controls"
          data-testid="walk-zoom-pill"
          className="pointer-events-auto fixed left-[2.5%] top-[44%] z-20 inline-flex items-center gap-1 px-1.5 py-1 rounded-xl bg-[#151722]/84 border border-[#C89B3C]/85 shadow-[0_8px_22px_rgba(0,0,0,0.62)]"
        >
          <button
            type="button"
            data-testid="walk-zoom-out-btn"
            disabled={isAtWalkWidest}
            onPointerDown={(e) => {
              e.currentTarget.blur();
              if (!isAtWalkWidest) startWalkZoomHold(0.18);
            }}
            onPointerUp={stopWalkZoomHold}
            onPointerLeave={stopWalkZoomHold}
            onPointerCancel={stopWalkZoomHold}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (!isAtWalkWidest) onStepWalkZoom(0.18);
              }
            }}
            aria-label="Zoom Walk Camera Out Wider"
            className={`btn-squish w-8 h-8 rounded-lg bg-[#222536] border border-[#3C4257] text-[#F4F1EA] text-base font-extrabold flex items-center justify-center ${
              isAtWalkWidest
                ? 'opacity-40 cursor-default'
                : 'hover:border-[#FBBF24] hover:bg-[#2C3148] cursor-pointer'
            }`}
          >
            −
          </button>
          <div className="flex flex-col items-center px-1 leading-none">
            <svg viewBox="0 0 20 20" className="w-3.5 h-3.5 text-[#FBBF24]" fill="none" aria-hidden="true">
              <circle cx="8.5" cy="8.5" r="5.5" stroke="currentColor" strokeWidth="1.8" />
              <line x1="12.8" y1="12.8" x2="17" y2="17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <span className="font-mono-num text-[9px] font-bold text-[#E5E2F2] mt-0.5">
              {walkZoom.toFixed(1)}×
            </span>
          </div>
          <button
            type="button"
            data-testid="walk-zoom-in-btn"
            disabled={isAtWalkClosest}
            onPointerDown={(e) => {
              e.currentTarget.blur();
              if (!isAtWalkClosest) startWalkZoomHold(-0.18);
            }}
            onPointerUp={stopWalkZoomHold}
            onPointerLeave={stopWalkZoomHold}
            onPointerCancel={stopWalkZoomHold}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (!isAtWalkClosest) onStepWalkZoom(-0.18);
              }
            }}
            aria-label="Zoom Walk Camera Closer"
            className={`btn-squish w-8 h-8 rounded-lg bg-[#222536] border border-[#3C4257] text-[#F4F1EA] text-base font-extrabold flex items-center justify-center ${
              isAtWalkClosest
                ? 'opacity-40 cursor-default'
                : 'hover:border-[#FBBF24] hover:bg-[#2C3148] cursor-pointer'
            }`}
          >
            +
          </button>
        </div>
      )}

      {/* ===================================================================== */}
      {/* BOTTOM ACTION DOCK (HIDDEN CLEANLY WHILE SHOP DRAWER IS OPEN)         */}
      {/* ===================================================================== */}
      {!shopOpen && (
        <div className="relative flex items-end justify-between w-full">
          {/* BOTTOM-LEFT: Virtual Thumbstick (Walk) OR Camera Control Pill Bar (Architect) */}
          <div className="flex items-end">
            {cameraMode === 'walk' ? (
              <div className="animate-modal-pop">
                <VirtualThumbstick inputRef={joystickInputRef} disabled={paused} />
              </div>
            ) : (
              <div
                role="group"
                aria-label="Architect camera controls"
                className="pointer-events-auto animate-modal-pop inline-flex items-center gap-1.5 p-1.5 rounded-2xl bg-[#151722]/92 border border-[#C89B3C] shadow-[0_8px_24px_rgba(0,0,0,0.68)]"
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onRotateArchitect(-45);
                  }}
                  aria-label="Rotate camera left 45 degrees"
                  className="btn-squish w-11 h-11 rounded-xl bg-[#222536] hover:bg-[#2E3349] border border-[#3C4257] hover:border-[#FBBF24] text-[#F4F1EA] text-lg font-bold flex items-center justify-center cursor-pointer"
                >
                  ⟲
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onRotateArchitect(45);
                  }}
                  aria-label="Rotate camera right 45 degrees"
                  className="btn-squish w-11 h-11 rounded-xl bg-[#222536] hover:bg-[#2E3349] border border-[#3C4257] hover:border-[#FBBF24] text-[#F4F1EA] text-lg font-bold flex items-center justify-center cursor-pointer"
                >
                  ⟳
                </button>
                <button
                  type="button"
                  disabled={isAtMinZoom}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onStepArchitectZoom(-0.18);
                  }}
                  aria-label="Zoom out"
                  className={`btn-squish w-11 h-11 rounded-xl bg-[#222536] border border-[#3C4257] text-[#F4F1EA] text-xl font-bold flex items-center justify-center ${
                    isAtMinZoom
                      ? 'opacity-40 cursor-default'
                      : 'hover:bg-[#2E3349] hover:border-[#FBBF24] cursor-pointer'
                  }`}
                >
                  −
                </button>
                <button
                  type="button"
                  disabled={isAtMaxZoom}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onStepArchitectZoom(0.18);
                  }}
                  aria-label="Zoom in"
                  className={`btn-squish w-11 h-11 rounded-xl bg-[#222536] border border-[#3C4257] text-[#F4F1EA] text-xl font-bold flex items-center justify-center ${
                    isAtMaxZoom
                      ? 'opacity-40 cursor-default'
                      : 'hover:bg-[#2E3349] hover:border-[#FBBF24] cursor-pointer'
                  }`}
                >
                  +
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onRecenterArchitect();
                  }}
                  aria-label="Recenter camera on Dungeon Core"
                  className="btn-squish w-11 h-11 rounded-xl bg-[#222536] hover:bg-[#2E3349] border border-[#C89B3C]/80 hover:border-[#FBBF24] text-[#FBBF24] text-lg font-bold flex items-center justify-center cursor-pointer"
                >
                  ⌖
                </button>
              </div>
            )}
          </div>

          {/* BOTTOM-CENTER: RAID ACTIVE DM SPELL HOTBAR + QUICK RECALL OR BUILD PLACEMENT PILL */}
          {raidMode && raidHud ? (
            <div
              role="group"
              aria-label="Dungeon Master Combat Spells"
              data-testid="dm-combat-spellbar"
              className="pointer-events-auto animate-modal-pop absolute left-1/2 -translate-x-1/2 bottom-0 flex items-end gap-2 px-2.5 py-2 rounded-2xl bg-[#151722]/94 border-2 border-[#C89B3C] shadow-[0_12px_32px_rgba(0,0,0,0.82)]"
            >
              {(['shadow_bolt', 'dark_rally', 'overcharge', 'void_rift'] as const).map(
                (spellId, idx) => {
                  const meta = DM_SPELL_META[spellId];
                  const unlocked = isRankUnlocked(rank, meta.unlockRank);
                  const cd = raidHud.dmCooldowns[spellId] ?? 0;
                  const cooling = cd > 0.05;
                  const cdPct = Math.min(1, cd / meta.cooldown);
                  return (
                    <button
                      key={spellId}
                      type="button"
                      data-testid={`dm-spell-${spellId}`}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onCastDmSpell(spellId);
                      }}
                      aria-label={
                        unlocked
                          ? `Cast ${meta.name}${cooling ? ` (${Math.ceil(cd)}s cooldown)` : ''}`
                          : `${meta.name} unlocks at Rank ${meta.unlockRank}`
                      }
                      style={{
                        borderColor: unlocked ? meta.accentHex : '#3C4257',
                      }}
                      className={`btn-squish relative w-[62px] sm:w-[70px] h-[58px] sm:h-[62px] rounded-xl border-2 bg-[#1D2030] flex flex-col items-center justify-center overflow-hidden ${
                        unlocked && !cooling
                          ? 'hover:brightness-115 cursor-pointer shadow-[0_0_14px_rgba(232,121,249,0.22)]'
                          : 'opacity-65 cursor-pointer'
                      } ${
                        onboardingHighlight === 'shadow_bolt' && spellId === 'shadow_bolt'
                          ? 'ring-2 ring-[#FBBF24] ring-offset-2 ring-offset-[#151722] animate-pulse'
                          : ''
                      }`}
                    >
                      {unlocked && cooling && (
                        <div
                          aria-hidden="true"
                          style={{
                            height: `${Math.round(cdPct * 100)}%`,
                          }}
                          className="absolute inset-x-0 bottom-0 bg-[#0B0C12]/68 pointer-events-none"
                        />
                      )}
                      <span className="absolute z-10 top-0.5 left-1 font-mono-num text-[9px] font-bold text-[#9CA3AF]">
                        {idx + 1}
                      </span>
                      <span
                        style={{ color: unlocked ? meta.accentHex : '#9CA3AF' }}
                        className="relative z-10 font-display font-extrabold text-[10px] sm:text-[11px] tracking-[0.06em]"
                      >
                        {meta.shortLabel}
                      </span>
                      <span
                        className={`relative z-10 font-mono-num text-[10px] font-extrabold mt-0.5 ${
                          cooling ? 'text-[#F4F1EA]' : unlocked ? 'text-[#10B981]' : 'text-[#9CA3AF]'
                        }`}
                      >
                        {!unlocked
                          ? `RANK ${meta.unlockRank}`
                          : cooling
                            ? `${Math.ceil(cd)}s`
                            : 'READY'}
                      </span>
                    </button>
                  );
                },
              )}

              {/* Urgent Quick Tactical Recall Button when any monster < 30% HP */}
              {raidHud.endangeredMonsterId && (
                <button
                  type="button"
                  data-testid="hud-quick-recall-btn"
                  disabled={raidHud.recallCooldown > 0.05}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    if (raidHud.endangeredMonsterId) {
                      onQuickRecall(raidHud.endangeredMonsterId);
                    }
                  }}
                  style={{
                    background:
                      raidHud.recallCooldown <= 0.05
                        ? 'linear-gradient(135deg, #9333EA 0%, #6D28D9 100%)'
                        : undefined,
                  }}
                  className={`btn-squish relative px-3 h-[58px] sm:h-[62px] rounded-xl border-2 flex flex-col items-center justify-center ${
                    raidHud.recallCooldown <= 0.05
                      ? 'border-[#FCA5A5] text-[#F4F1EA] shadow-[0_0_20px_rgba(232,121,249,0.5)] cursor-pointer'
                      : 'bg-[#222536] border-[#3C4257] text-[#9CA3AF] opacity-70 cursor-default'
                  }`}
                >
                  <span className="font-display font-extrabold text-[10px] tracking-[0.08em] whitespace-nowrap">
                    ✦ RECALL
                  </span>
                  <span className="font-mono-num text-[9px] font-bold whitespace-nowrap max-w-[82px] truncate">
                    {raidHud.recallCooldown > 0.05
                      ? `${Math.ceil(raidHud.recallCooldown)}s / ${RECALL_COOLDOWN_SEC}s`
                      : raidHud.endangeredMonsterName ?? 'SAVE'}
                  </span>
                </button>
              )}
            </div>
          ) : cameraMode === 'architect' && activePlacement ? (
            <div
              role="status"
              data-testid="active-placement-pill"
              className="pointer-events-auto animate-modal-pop absolute left-1/2 -translate-x-1/2 bottom-1 flex items-center gap-2.5 px-4 py-2 rounded-2xl bg-[#151722]/96 border-2 border-[#10B981] shadow-[0_10px_28px_rgba(0,0,0,0.85),0_0_20px_rgba(16,185,129,0.28)]"
            >
              <span className="w-2.5 h-2.5 rotate-45 bg-[#10B981] shrink-0" aria-hidden="true" />
              <span className="text-xs sm:text-sm font-bold text-[#F4F1EA] whitespace-nowrap">
                {activePlacement.relocatingEntityId ? (
                  <>
                    Relocating:{' '}
                    <span className="text-[#10B981]">{activePlacement.name}</span>{' '}
                    <span className="text-[#9CA3AF] font-normal">(Free)</span>
                  </>
                ) : (
                  <>
                    Placing:{' '}
                    <span className="text-[#FBBF24]">{activePlacement.name}</span>{' '}
                    <span className="font-mono-num text-[#FBBF24]">
                      ({activePlacement.cost} G)
                    </span>
                  </>
                )}
              </span>

              {activePlacement.rotatable && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onRotatePlacement();
                  }}
                  aria-label="Rotate placement direction"
                  className="btn-squish px-2.5 py-1 rounded-lg bg-[#222536] hover:bg-[#2E3349] border border-[#FBBF24]/70 font-mono-num font-bold text-[11px] text-[#FBBF24] cursor-pointer whitespace-nowrap"
                >
                  ⟳ {DIRECTION_LABELS[activePlacement.rotation]}
                </button>
              )}

              <button
                type="button"
                data-testid="cancel-placement-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onCancelPlacement();
                }}
                className="btn-squish px-3 py-1 rounded-lg bg-[#2A1519] hover:bg-[#991B1B] border border-[#EF4444]/80 font-display font-bold text-[11px] tracking-wider text-[#F4F1EA] cursor-pointer whitespace-nowrap"
              >
                ✕ CANCEL
              </button>
            </div>
          ) : cameraMode === 'architect' && selectedTile ? (
            <div
              role="status"
              aria-live="polite"
              className="pointer-events-auto animate-modal-pop absolute left-1/2 -translate-x-1/2 bottom-1 flex items-center gap-3 px-4 py-2.5 rounded-xl bg-[#151722]/94 border border-[#10B981] shadow-[0_8px_24px_rgba(0,0,0,0.75)]"
            >
              <span className="w-2.5 h-2.5 rotate-45 bg-[#10B981] shrink-0" aria-hidden="true" />
              <span className="text-xs sm:text-sm font-semibold text-[#F4F1EA] whitespace-nowrap">
                <span className="font-mono-num text-[#10B981] font-bold">
                  Tile (Col {selectedTile.col}, Row {selectedTile.row})
                </span>{' '}
                • Open Floor — Open SHOP to build here
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onClearSelectedTile();
                }}
                aria-label="Dismiss tile selection"
                className="w-6 h-6 rounded-md bg-[#222536] hover:bg-[#EF4444] text-[#F4F1EA] text-xs font-bold flex items-center justify-center cursor-pointer shrink-0"
              >
                ✕
              </button>
            </div>
          ) : null}

          {/* BOTTOM-RIGHT ACTION CLUSTER */}
          <div className="pointer-events-auto flex items-end gap-2 sm:gap-2.5">
            {/* Walk View (Build Phase): Circular Staff Pulse Button */}
            {!raidMode && cameraMode === 'walk' && (
              <div className="animate-modal-pop flex flex-col items-center gap-1">
                <button
                  type="button"
                  disabled={pulseCooling}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onTriggerStaffPulse();
                  }}
                  aria-label={
                    pulseCooling ? 'Staff Pulse recharging' : 'Activate Staff Pulse'
                  }
                  style={{
                    background:
                      'linear-gradient(145deg, #3B1D7A 0%, #22124A 100%)',
                  }}
                  className={`btn-squish relative w-15 h-15 sm:w-[66px] sm:h-[66px] rounded-full border-2 border-[#E879F9] shadow-[0_8px_24px_rgba(0,0,0,0.7),0_0_20px_rgba(232,121,249,0.38)] flex items-center justify-center overflow-hidden ${
                    pulseCooling ? 'cursor-default brightness-75' : 'hover:brightness-115 cursor-pointer'
                  }`}
                >
                  <StaffPulseIcon />
                  {pulseCooling && (
                    <div
                      aria-hidden="true"
                      style={{
                        background: `conic-gradient(rgba(11, 12, 18, 0.78) ${
                          Math.round(pulseCooldownRatio * 360)
                        }deg, transparent 0deg)`,
                      }}
                      className="absolute inset-0 pointer-events-none"
                    />
                  )}
                </button>
                <span className="font-mono-num font-bold text-[10px] tracking-[0.18em] text-[#FBBF24] drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                  PULSE
                </span>
              </div>
            )}

            {/* Build Phase: START RAID Button */}
            {!raidMode && !activePlacement && !demolishMode && (
              <button
                type="button"
                data-testid="hud-start-raid-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onStartRaid();
                }}
                style={{
                  background:
                    'linear-gradient(145deg, #DC2626 0%, #991B1B 100%)',
                }}
                className={`btn-squish min-w-[96px] sm:min-w-[112px] min-h-[60px] sm:min-h-[68px] px-3 py-2 rounded-2xl border-2 border-[#FBBF24] shadow-[0_10px_26px_rgba(0,0,0,0.75),0_0_22px_rgba(220,38,38,0.38)] flex flex-col items-center justify-center gap-0.5 hover:brightness-115 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4F1EA] ${
                  onboardingHighlight === 'start_raid'
                    ? 'ring-2 ring-[#FEF08A] ring-offset-2 ring-offset-[#0B0C12] animate-pulse'
                    : ''
                }`}
              >
                <CrossedSwordsIcon />
                <span className="font-display font-extrabold text-[11px] sm:text-xs tracking-[0.1em] text-[#F4F1EA] whitespace-nowrap">
                  START RAID
                </span>
                <span className="font-mono-num text-[9px] font-bold text-[#FDE68A] whitespace-nowrap">
                  WAVE {wave}
                </span>
              </button>
            )}

            {/* Architect View (Build Phase, not placing): REMOVE (Demolish Mode Toggle) */}
            {!raidMode && cameraMode === 'architect' && !activePlacement && (
              <button
                type="button"
                data-testid="hud-remove-btn"
                aria-pressed={demolishMode}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleDemolishMode();
                }}
                style={
                  demolishMode
                    ? {
                        background:
                          'linear-gradient(145deg, #991B1B 0%, #7F1D1D 100%)',
                      }
                    : undefined
                }
                className={`btn-squish min-w-[78px] sm:min-w-[88px] min-h-[60px] sm:min-h-[68px] px-2.5 py-2 rounded-2xl border-2 flex flex-col items-center justify-center gap-1 shadow-[0_8px_24px_rgba(0,0,0,0.68)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF4444] ${
                  demolishMode
                    ? 'border-[#EF4444] shadow-[0_0_22px_rgba(239,68,68,0.45)]'
                    : 'bg-[#222536] hover:bg-[#2C2430] border-[#EF4444]/60 hover:border-[#EF4444]'
                }`}
              >
                <PickaxeRemoveIcon />
                <span
                  className={`font-display font-extrabold text-[10px] sm:text-[11px] tracking-[0.08em] whitespace-nowrap ${
                    demolishMode ? 'text-[#F4F1EA]' : 'text-[#FCA5A5]'
                  }`}
                >
                  {demolishMode ? 'REMOVING' : 'REMOVE'}
                </span>
              </button>
            )}

            {/* Build Phase: SHOP Button */}
            {!raidMode && !activePlacement && (
              <button
                type="button"
                data-testid="hud-shop-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenShop();
                }}
                style={{
                  background:
                    'linear-gradient(145deg, #B45309 0%, #78350F 100%)',
                }}
                className={`btn-squish min-w-[78px] sm:min-w-[88px] min-h-[60px] sm:min-h-[68px] px-2.5 py-2 rounded-2xl border-2 border-[#FBBF24] shadow-[0_10px_26px_rgba(0,0,0,0.72),0_0_18px_rgba(251,191,36,0.28)] flex flex-col items-center justify-center gap-1 hover:brightness-115 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4F1EA] ${
                  onboardingHighlight === 'shop'
                    ? 'ring-2 ring-[#FEF08A] ring-offset-2 ring-offset-[#0B0C12] animate-pulse'
                    : ''
                }`}
              >
                <AnvilShopIcon />
                <span className="font-display font-extrabold text-[11px] sm:text-xs tracking-[0.12em] text-[#F4F1EA] whitespace-nowrap">
                  SHOP
                </span>
              </button>
            )}

            {/* Camera Mode Toggle: ARCHITECT VIEW <-> WALK AS DM (Works in BOTH Build & Raid!) */}
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleCameraMode();
              }}
              aria-label={
                cameraMode === 'walk'
                  ? 'Switch to Isometric Architect View'
                  : 'Switch to 3rd-Person Walk As Dungeon Master View'
              }
              style={{
                background:
                  cameraMode === 'walk'
                    ? 'linear-gradient(135deg, #3D2B14 0%, #1E1710 100%)'
                    : 'linear-gradient(135deg, #5B21B6 0%, #311268 100%)',
              }}
              className={`btn-squish min-w-[152px] sm:min-w-[184px] min-h-[60px] sm:min-h-[68px] px-3 py-2.5 rounded-2xl border-2 shadow-[0_10px_28px_rgba(0,0,0,0.72)] flex items-center gap-2 text-left hover:brightness-110 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4F1EA] ${
                cameraMode === 'walk'
                  ? 'border-[#FBBF24] shadow-[0_10px_28px_rgba(0,0,0,0.72),0_0_20px_rgba(251,191,36,0.22)]'
                  : 'border-[#E879F9] shadow-[0_10px_28px_rgba(0,0,0,0.72),0_0_22px_rgba(232,121,249,0.3)]'
              }`}
            >
              {cameraMode === 'walk' ? (
                <IsometricGridIcon />
              ) : (
                <HoodedOverlordIcon />
              )}
              <div className="flex flex-col leading-tight">
                <span className="font-display font-extrabold text-xs sm:text-sm tracking-[0.08em] text-[#F4F1EA] whitespace-nowrap">
                  {cameraMode === 'walk' ? 'ARCHITECT VIEW' : 'WALK AS DM'}
                </span>
                <span
                  className={`text-[10px] sm:text-[11px] font-medium whitespace-nowrap ${
                    cameraMode === 'walk' ? 'text-[#FBBF24]' : 'text-[#E879F9]'
                  }`}
                >
                  {cameraMode === 'walk'
                    ? raidMode
                      ? 'Command View'
                      : 'Build & Inspect'
                    : '3rd-Person Mode'}
                </span>
              </div>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
