import { useState } from 'react';
import { CODEX_TOTAL_COUNT } from '../game/codexData';
import {
  DungeonSaveData,
  GameSettings,
  getEnterDungeonMeta,
  getOverlordStatusLabel,
} from '../game/settings';
import {
  DungeonGateIcon,
  ForgedGearIcon,
  RunicTomeIcon,
  ScrollGuideIcon,
  SmallAmethystDiamond,
  SpeakerIcon,
} from './GameIcons';

interface MainMenuProps {
  settings: GameSettings;
  saveData: DungeonSaveData | null;
  isExiting: boolean;
  hasDraggedScene: boolean;
  onEnterDungeon: () => void;
  onOpenHowToPlay: () => void;
  onOpenCodex: () => void;
  onOpenLedger: () => void;
  onOpenSettings: () => void;
  onToggleMute: () => void;
}

export function MainMenu({
  settings,
  saveData,
  isExiting,
  hasDraggedScene,
  onEnterDungeon,
  onOpenHowToPlay,
  onOpenCodex,
  onOpenLedger,
  onOpenSettings,
  onToggleMute,
}: MainMenuProps) {
  const [gearPressed, setGearPressed] = useState(false);

  const statusLabel = getOverlordStatusLabel(saveData);
  const enterMeta = getEnterDungeonMeta(saveData);
  const codexCount = saveData
    ? (saveData.codex?.discoveredIds.length ?? saveData.codexUnlockedCount)
    : 0;

  return (
    <div
      className={`fixed inset-0 z-20 pointer-events-none transition-opacity duration-300 ${
        isExiting ? 'opacity-0' : 'opacity-100'
      }`}
    >
      {/* Layer 3: Soft Horizontal Dark Readability Scrim across left 48% */}
      <div
        aria-hidden="true"
        style={{
          background:
            'linear-gradient(90deg, rgba(11, 12, 18, 0.84) 0%, rgba(11, 12, 18, 0.7) 32%, rgba(11, 12, 18, 0.25) 44%, rgba(11, 12, 18, 0) 52%)',
        }}
        className="absolute inset-0 pointer-events-none"
      />

      {/* Safe-margin landscape layout container */}
      <div className="relative w-full h-full px-[4%] py-[4.5%] flex flex-col justify-between">
        {/* TOP ROW: Status Crest (Top-Left) + Audio Mute & Settings (Top-Right) */}
        <div className="flex items-start justify-between w-full">
          {/* 1. Top-Left Status Crest (Clickable Overlord Ledger Shortcut) */}
          <button
            type="button"
            data-testid="overlord-status-crest"
            disabled={isExiting}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenLedger();
            }}
            aria-label={`${statusLabel}. Open Overlord Ledger`}
            className={`pointer-events-auto btn-squish inline-flex items-center gap-2.5 px-3.5 py-2 rounded-full bg-[#151722]/92 hover:bg-[#1E2132] border border-[#C89B3C]/90 hover:border-[#FBBF24] shadow-[0_6px_18px_rgba(0,0,0,0.55)] transition-transform duration-250 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] ${
              isExiting ? '-translate-x-10' : 'translate-x-0'
            }`}
          >
            <SmallAmethystDiamond className="w-4 h-4 shrink-0 animate-diamond-shimmer" />
            <span className="font-mono-num text-[11px] sm:text-xs font-bold tracking-[0.1em] text-[#F4F1EA] whitespace-nowrap">
              {statusLabel}
            </span>
            <span className="inline-flex items-center gap-1 pl-2 border-l border-[#3C4257] font-display font-bold text-[10px] tracking-wider text-[#FBBF24] whitespace-nowrap">
              <ScrollGuideIcon className="w-3.5 h-3.5 shrink-0" />
              LEDGER
            </span>
          </button>

          {/* 2 & 3. Top-Right Mute Toggle & Settings Gear */}
          <div className="pointer-events-auto flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={settings.muted ? 'Unmute game audio' : 'Mute game audio'}
              aria-pressed={settings.muted}
              className={`btn-squish flex items-center justify-center w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-[#222536] border shadow-[0_6px_16px_rgba(0,0,0,0.55)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] cursor-pointer ${
                settings.muted
                  ? 'border-[#EF4444] hover:border-[#F87171]'
                  : 'border-[#C89B3C] hover:border-[#FBBF24]'
              }`}
            >
              <SpeakerIcon muted={settings.muted} className="w-5 h-5 sm:w-6 sm:h-6" />
            </button>

            <button
              type="button"
              onPointerDown={() => setGearPressed(true)}
              onPointerUp={() => setGearPressed(false)}
              onPointerLeave={() => setGearPressed(false)}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenSettings();
              }}
              aria-label="Open Settings"
              className="btn-squish flex items-center justify-center w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-[#222536] border border-[#C89B3C] hover:border-[#FBBF24] shadow-[0_6px_16px_rgba(0,0,0,0.55)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] cursor-pointer"
            >
              <ForgedGearIcon
                className={`w-5 h-5 sm:w-6 sm:h-6 transition-transform duration-150 ${
                  gearPressed ? 'rotate-[22deg]' : 'rotate-0'
                }`}
              />
            </button>
          </div>
        </div>

        {/* MIDDLE LEFT HERO COLUMN (X: 4%..42%) */}
        <div
          className={`w-[42%] min-w-[290px] max-w-[490px] flex flex-col justify-center my-auto transition-all duration-250 ${
            isExiting ? '-translate-x-14 opacity-0' : 'translate-x-0 opacity-100'
          }`}
        >
          {/* 4. Left Hero Title Emblem */}
          <div className="mb-4 sm:mb-6">
            <div className="flex items-center gap-2.5 mb-2">
              <span className="w-8 sm:w-11 h-[1.5px] bg-gradient-to-r from-transparent to-[#C89B3C]" />
              <SmallAmethystDiamond className="w-4 h-4 sm:w-5 sm:h-5 animate-crest-breathe" />
              <span className="w-8 sm:w-11 h-[1.5px] bg-gradient-to-l from-transparent to-[#C89B3C]" />
            </div>

            <h1 className="font-display font-black leading-[0.94] tracking-[0.08em] text-[#F4F1EA] chiseled-title text-[clamp(2.1rem,5.4vw,4.2rem)]">
              <span className="block">CORE</span>
              <span className="block">MASTER</span>
            </h1>

            <div className="mt-2 sm:mt-2.5 flex items-center gap-2.5">
              <span className="font-display font-bold tracking-[0.26em] text-[11px] sm:text-sm md:text-base text-[#FBBF24] gold-title-shadow whitespace-nowrap">
                SHADOW DUNGEON
              </span>
            </div>
            <div className="mt-1.5 flex items-center gap-1.5 max-w-[260px]">
              <span className="h-[2px] flex-1 bg-gradient-to-r from-[#FBBF24] via-[#C89B3C] to-transparent" />
              <span className="w-1.5 h-1.5 rotate-45 bg-[#C89B3C]" />
            </div>
          </div>

          {/* 5. Primary Action Button: ENTER DUNGEON / CONTINUE DUNGEON */}
          <div className="pointer-events-auto flex flex-col gap-3">
            <button
              type="button"
              data-start="true"
              disabled={isExiting}
              onClick={(e) => {
                e.currentTarget.blur();
                onEnterDungeon();
              }}
              style={{
                background:
                  'linear-gradient(135deg, #7C3AED 0%, #6D28D9 48%, #4C1D95 100%)',
              }}
              className="btn-squish animate-core-cta-glow group relative w-full min-h-[56px] sm:min-h-[68px] px-4 sm:px-6 py-3 rounded-xl border-2 border-[#FBBF24] ring-1 ring-inset ring-[#0B0C12]/65 overflow-hidden flex items-center justify-between text-left hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4F1EA] disabled:cursor-default cursor-pointer"
            >
              {/* Diagonal glint sweep */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-cta-glint"
              />

              <span className="relative z-10 flex items-center gap-3.5 min-w-0">
                <span className="flex items-center justify-center w-9 h-9 sm:w-11 sm:h-11 rounded-lg bg-[#151722]/45 border border-[#FBBF24]/50 shrink-0">
                  <DungeonGateIcon className="w-6 h-6 sm:w-7 sm:h-7" />
                </span>
                <span className="flex flex-col min-w-0">
                  <span className="font-display font-extrabold tracking-[0.12em] text-sm sm:text-lg md:text-xl text-[#F4F1EA] drop-shadow-[0_2px_4px_rgba(11,12,18,0.85)] whitespace-nowrap">
                    {enterMeta.label}
                  </span>
                  {enterMeta.subtitle && (
                    <span className="font-mono-num text-[11px] sm:text-xs font-semibold text-[#FBBF24] tracking-wider whitespace-nowrap">
                      {enterMeta.subtitle}
                    </span>
                  )}
                </span>
              </span>

              <span
                aria-hidden="true"
                className="relative z-10 font-display text-2xl sm:text-3xl font-bold text-[#FBBF24] group-hover:translate-x-1 transition-transform duration-150"
              >
                ›
              </span>
            </button>

            {/* 6 & 7. Secondary Row: HOW TO PLAY & CODEX */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={isExiting}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenHowToPlay();
                }}
                className="btn-squish min-h-[48px] sm:min-h-[56px] px-3 sm:px-4 py-2.5 rounded-xl bg-[#222536] hover:bg-[#2B2F44] border border-[#C89B3C] hover:border-[#FBBF24] shadow-[0_6px_16px_rgba(0,0,0,0.5)] flex items-center justify-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] cursor-pointer"
              >
                <ScrollGuideIcon className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" />
                <span className="font-bold tracking-[0.06em] text-xs sm:text-sm text-[#F4F1EA] whitespace-nowrap">
                  HOW TO PLAY
                </span>
              </button>

              <button
                type="button"
                data-testid="menu-codex-btn"
                disabled={isExiting}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenCodex();
                }}
                className="btn-squish min-h-[48px] sm:min-h-[56px] px-3 sm:px-4 py-2.5 rounded-xl bg-[#222536] hover:bg-[#2B2F44] border border-[#C89B3C] hover:border-[#8B5CF6] shadow-[0_6px_16px_rgba(0,0,0,0.5)] flex items-center justify-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] cursor-pointer"
              >
                <RunicTomeIcon className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" />
                <span className="flex flex-col items-start leading-tight">
                  <span className="font-bold tracking-[0.06em] text-xs sm:text-sm text-[#F4F1EA] whitespace-nowrap">
                    CODEX
                  </span>
                  <span
                    data-testid="menu-codex-count"
                    className="font-mono-num text-[10px] sm:text-[11px] font-semibold text-[#C89B3C] whitespace-nowrap"
                  >
                    {codexCount} / {CODEX_TOTAL_COUNT} Discovered
                  </span>
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* 8. BOTTOM FOOTER: Tagline (Left) & Interactive 3D Orbit Hint (Right) */}
        <div className="flex items-end justify-between w-full">
          <p
            className={`italic text-xs sm:text-sm text-[#9CA3AF] tracking-wide transition-opacity duration-250 ${
              isExiting ? 'opacity-0' : 'opacity-100'
            }`}
          >
            Guard the Core. Command the Shadows.
          </p>

          <div
            data-testid="orbit-hint"
            className={`transition-opacity duration-500 ${
              hasDraggedScene || isExiting
                ? 'opacity-0 pointer-events-none'
                : 'animate-hint-fade'
            }`}
          >
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#151722]/75 border border-[#3C4257]/75 text-[11px] sm:text-xs text-[#9CA3AF] tracking-wide whitespace-nowrap">
              <span aria-hidden="true" className="text-[#C89B3C] font-bold">
                ↔
              </span>
              Drag to inspect Core
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
