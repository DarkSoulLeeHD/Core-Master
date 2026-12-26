import { CODEX_TOTAL_COUNT } from '../game/codexData';
import type { PlacedMonster } from '../game/dungeonState';
import {
  computeStrongestLivingMinion,
  computeTotalSlainAdventurers,
  ONBOARDING_INITIATION_BONUS_GOLD,
  type OnboardingStepNumber,
  type OverlordLedgerStats,
} from '../game/overlordFinale';
import {
  getPersonalityById,
  type DungeonRank,
} from '../game/shopCatalog';

function OverlordCrownSvg({ className = 'w-14 h-14' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
      <circle cx="32" cy="32" r="28" fill="#2A1F0D" stroke="#FACC15" strokeWidth="2.5" />
      <path
        d="M14 43L18 22L27 31L32 16L37 31L46 22L50 43H14Z"
        fill="#FBBF24"
        stroke="#FEF08A"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <rect x="14" y="43" width="36" height="6" rx="2" fill="#C89B3C" stroke="#FEF08A" strokeWidth="1.5" />
      <polygon points="32,26 36,33 32,40 28,33" fill="#E879F9" stroke="#F5D0FE" strokeWidth="1.4" />
      <circle cx="18" cy="21" r="2.6" fill="#FEF08A" />
      <circle cx="32" cy="14.5" r="3" fill="#FEF08A" />
      <circle cx="46" cy="21" r="2.6" fill="#FEF08A" />
    </svg>
  );
}

// ===========================================================================
// 1. FLOATING 3-STEP FIRST-TIME INTERACTIVE GUIDED ONBOARDING BANNER
// ===========================================================================
interface OnboardingGuideBannerProps {
  step: OnboardingStepNumber;
  raidMode: boolean;
  hasLootInVault: boolean;
  onSkip: () => void;
  onFinishStep3: () => void;
}

export function OnboardingGuideBanner({
  step,
  raidMode,
  hasLootInVault,
  onSkip,
  onFinishStep3,
}: OnboardingGuideBannerProps) {
  let heading = 'SUMMON YOUR FIRST GUARDIAN';
  let body =
    'Tap SHOP (bottom-right) to summon a monster or sculpt walls & traps along the cavern path.';

  if (step === 2) {
    if (raidMode) {
      heading = 'CAST SHADOW BOLT & RECALL';
      body =
        'Tap SHADOW BOLT below to strike raiders—and tap any endangered monster to RECALL them safely!';
    } else {
      heading = 'LAUNCH WAVE 1 RAID';
      body =
        'Your guardian is stationed! Tap START RAID (bottom-right) to repel the first Rank E Scouts.';
    }
  } else if (step === 3) {
    heading = 'LOOT VAULT & RANK SEAL';
    body = hasLootInVault
      ? `Open your LOOT VAULT (top-right) to equip or sell drops, or check RANK E Trials for +${ONBOARDING_INITIATION_BONUS_GOLD} G!`
      : `Tap your RANK E badge (top-left) or LOOT VAULT (top-right) to inspect Rank D Trials and claim +${ONBOARDING_INITIATION_BONUS_GOLD} G!`;
  }

  return (
    <aside
      role="status"
      aria-live="polite"
      data-testid="onboarding-guide-banner"
      className="pointer-events-auto animate-modal-pop fixed left-1/2 -translate-x-1/2 top-[15%] sm:top-[16%] z-25 w-[52%] min-w-[320px] max-w-[540px] rounded-2xl bg-[#151722]/94 border-2 border-[#FBBF24] shadow-[0_12px_34px_rgba(0,0,0,0.82),0_0_24px_rgba(251,191,36,0.28)] px-3.5 sm:px-4 py-2.5"
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <span className="mt-0.5 px-2 py-0.5 rounded-md bg-[#2A1F10] border border-[#FBBF24] font-mono-num font-extrabold text-[10px] tracking-[0.12em] text-[#FEF08A] whitespace-nowrap shrink-0">
            STEP {step} / 3
          </span>
          <div className="min-w-0">
            <div className="font-display font-extrabold text-xs sm:text-[13px] tracking-[0.08em] text-[#FBBF24] truncate">
              {heading}
            </div>
            <p className="text-[11px] sm:text-xs text-[#E5E7EB] leading-snug mt-0.5">
              {body}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {step === 3 && (
            <button
              type="button"
              data-testid="onboarding-finish-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onFinishStep3();
              }}
              className="btn-squish px-2.5 py-1 rounded-lg bg-[#FBBF24] hover:bg-[#FCD34D] border border-[#FEF08A] font-display font-extrabold text-[10px] tracking-wider text-[#0B0C12] cursor-pointer whitespace-nowrap"
            >
              CLAIM +{ONBOARDING_INITIATION_BONUS_GOLD} G
            </button>
          )}
          <button
            type="button"
            data-testid="onboarding-skip-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onSkip();
            }}
            className="btn-squish px-2 py-1 rounded-lg bg-[#222536] hover:bg-[#2E3348] border border-[#3C4257] text-[10px] font-bold tracking-wider text-[#9CA3AF] hover:text-[#F4F1EA] cursor-pointer whitespace-nowrap"
          >
            SKIP
          </button>
        </div>
      </div>
    </aside>
  );
}

// ===========================================================================
// 2. GRAND RANK S MYTHIC OVERLORD VICTORY MODAL
// ===========================================================================
interface MythicOverlordVictoryModalProps {
  wave: number;
  might: number;
  codexCount: number;
  ledger: OverlordLedgerStats;
  onEnterEndlessMode: () => void;
  onReturnToMainMenu: () => void;
}

export function MythicOverlordVictoryModal({
  wave,
  might,
  codexCount,
  ledger,
  onEnterEndlessMode,
  onReturnToMainMenu,
}: MythicOverlordVictoryModalProps) {
  const totalSlain = computeTotalSlainAdventurers(ledger);

  const statTiles = [
    {
      label: 'WAVES CONQUERED',
      value: `${Math.max(wave, ledger.highestWaveReached)}`,
      accent: '#FBBF24',
    },
    {
      label: 'RAIDERS SLAIN',
      value: totalSlain.toLocaleString(),
      accent: '#EF4444',
    },
    {
      label: 'LIVING MIGHT',
      value: might.toLocaleString(),
      accent: '#E879F9',
    },
    {
      label: 'SHADOW CODEX',
      value: `${codexCount} / ${CODEX_TOTAL_COUNT}`,
      accent: '#38BDF8',
    },
    {
      label: 'S-RANK LOOT',
      value: `${ledger.sRankLootFound}`,
      accent: '#FACC15',
    },
    {
      label: 'FALLEN MINIONS',
      value: `${ledger.monstersLostForever}`,
      accent: ledger.monstersLostForever === 0 ? '#10B981' : '#FCA5A5',
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="mythic-overlord-victory-heading"
      data-testid="mythic-overlord-victory-modal"
      className="fixed inset-0 z-45 flex items-center justify-center bg-[#0B0C12]/82 p-4"
    >
      <div className="animate-modal-pop w-full max-w-[660px] max-h-[90vh] overflow-y-auto obsidian-scroll rounded-2xl bg-[#151722] border-2 border-[#FACC15] ring-1 ring-inset ring-[#FEF08A]/35 shadow-[0_24px_72px_rgba(0,0,0,0.94),0_0_52px_rgba(250,204,21,0.34)] px-6 sm:px-7 py-5 sm:py-6 flex flex-col items-center text-center">
        <OverlordCrownSvg className="w-14 h-14 sm:w-16 sm:h-16 mb-2 drop-shadow-[0_0_24px_rgba(250,204,21,0.6)]" />

        <span className="font-mono-num text-[10px] sm:text-xs font-extrabold tracking-[0.26em] text-[#E879F9] uppercase">
          DUNGEON RANK S SEAL ASCENDED
        </span>
        <h2
          id="mythic-overlord-victory-heading"
          className="font-display font-black text-xl sm:text-3xl tracking-[0.14em] text-[#FACC15] gold-title-shadow mt-1"
        >
          ★ MYTHIC OVERLORD ★
        </h2>
        <p className="text-xs sm:text-sm text-[#D1D5DB] max-w-md mt-1.5 leading-relaxed">
          The Golden Overlord Crown now rests upon your brow. Your Obsidian Core stands undefeated—command Endless Wave 27+ Guild Expeditions with boosted Ultra-Rare Mages and +25% Gold!
        </p>

        {/* 2x3 Campaign Reign Highlights */}
        <div className="w-full grid grid-cols-3 gap-2.5 mt-4 mb-5">
          {statTiles.map((tile) => (
            <div
              key={tile.label}
              className="rounded-xl bg-[#1C1F2E] border border-[#3C4257] px-3 py-2.5 flex flex-col items-center justify-center"
            >
              <span className="font-mono-num text-[9px] sm:text-[10px] font-bold tracking-[0.12em] text-[#9CA3AF] uppercase">
                {tile.label}
              </span>
              <span
                style={{ color: tile.accent }}
                className="font-mono-num font-extrabold text-sm sm:text-lg mt-0.5"
              >
                {tile.value}
              </span>
            </div>
          ))}
        </div>

        {/* Actions */}
        <div className="w-full flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
          <button
            type="button"
            data-testid="enter-endless-mode-btn"
            onClick={onEnterEndlessMode}
            style={{
              background:
                'linear-gradient(135deg, #F59E0B 0%, #D97706 45%, #7C3AED 100%)',
            }}
            className="btn-squish sm:flex-1 min-w-0 min-h-[48px] px-4 py-2.5 rounded-xl border-2 border-[#FEF08A] font-display font-extrabold text-xs tracking-[0.08em] text-[#F4F1EA] shadow-[0_10px_28px_rgba(250,204,21,0.35)] hover:brightness-110 cursor-pointer whitespace-nowrap"
          >
            ✦ ENTER ENDLESS OVERLORD MODE ✦
          </button>

          <button
            type="button"
            data-testid="victory-return-menu-btn"
            onClick={onReturnToMainMenu}
            className="btn-squish shrink-0 min-h-[48px] px-4 py-2.5 rounded-xl bg-[#222536] hover:bg-[#2C3147] border border-[#C89B3C] font-display font-bold text-xs tracking-[0.08em] text-[#F4F1EA] cursor-pointer whitespace-nowrap"
          >
            RETURN TO MAIN MENU
          </button>
        </div>
      </div>
    </div>
  );
}

// ===========================================================================
// 3. THE OVERLORD LEDGER (LIFETIME STATS & HALL OF THE FALLEN)
// ===========================================================================
const RANK_BADGE_COLORS: Record<DungeonRank, string> = {
  E: '#9CA3AF',
  D: '#4ADE80',
  C: '#38BDF8',
  B: '#A855F7',
  A: '#F97316',
  S: '#FACC15',
};

interface OverlordLedgerModalProps {
  rank: DungeonRank;
  wave: number;
  might: number;
  codexCount: number;
  endlessModeUnlocked: boolean;
  monsters: readonly PlacedMonster[];
  ledger: OverlordLedgerStats;
  onClose: () => void;
}

export function OverlordLedgerModal({
  rank,
  wave,
  might,
  codexCount,
  endlessModeUnlocked,
  monsters,
  ledger,
  onClose,
}: OverlordLedgerModalProps) {
  const totalSlain = computeTotalSlainAdventurers(ledger);
  const codexPct = Math.round((codexCount / Math.max(1, CODEX_TOTAL_COUNT)) * 100);
  const strongestRes = computeStrongestLivingMinion(monsters);
  const strongest = strongestRes?.monster ?? null;
  const strongestMight = strongestRes?.effectiveMight ?? 0;
  const strongestPers = strongest ? getPersonalityById(strongest.personalityId) : null;
  const highestWave = Math.max(wave, ledger.highestWaveReached);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="overlord-ledger-heading"
      data-testid="overlord-ledger-modal"
      onClick={onClose}
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0B0C12]/76 p-4 sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-pop w-full max-w-[800px] max-h-[88vh] rounded-2xl bg-[#151722] border-2 border-[#C89B3C] shadow-[0_24px_68px_rgba(0,0,0,0.9),0_0_40px_rgba(139,92,246,0.22)] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-3.5 border-b border-[#292D3F] bg-[#141620]">
          <div className="flex items-center gap-3 min-w-0">
            <span className="px-2.5 py-1 rounded-lg bg-[#222536] border border-[#FBBF24]/80 font-rank text-xs text-[#FBBF24] whitespace-nowrap">
              RANK {rank}
              {endlessModeUnlocked ? ' ★ OVERLORD' : ''}
            </span>
            <h2
              id="overlord-ledger-heading"
              className="font-display font-extrabold text-sm sm:text-lg tracking-[0.14em] text-[#F4F1EA] truncate"
            >
              OVERLORD LEDGER
            </h2>
          </div>

          <button
            type="button"
            data-testid="close-ledger-btn"
            onClick={onClose}
            aria-label="Close Overlord Ledger"
            className="btn-squish w-9 h-9 rounded-lg bg-[#222536] hover:bg-[#EF4444] border border-[#3C4257] text-[#F4F1EA] font-bold flex items-center justify-center cursor-pointer shrink-0"
          >
            ✕
          </button>
        </div>

        {/* 2-Column Landscape Ledger Content */}
        <div className="flex-1 overflow-y-auto obsidian-scroll p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-4">
          {/* LEFT 52% (md:col-span-6): REIGN & COMBAT RECORD */}
          <div className="md:col-span-6 flex flex-col gap-3">
            <h3 className="font-display font-bold text-xs tracking-[0.16em] text-[#C89B3C] uppercase">
              REIGN &amp; COMBAT RECORD
            </h3>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-[#1C1F2E] border border-[#3C4257] px-3 py-2.5">
                <div className="text-[10px] text-[#9CA3AF] font-semibold">Highest Wave</div>
                <div className="font-mono-num font-extrabold text-base text-[#FBBF24]">
                  Wave {highestWave}
                </div>
              </div>
              <div className="rounded-xl bg-[#1C1F2E] border border-[#3C4257] px-3 py-2.5">
                <div className="text-[10px] text-[#9CA3AF] font-semibold">Gold Plundered</div>
                <div className="font-mono-num font-extrabold text-base text-[#FBBF24]">
                  {ledger.totalGoldPlundered.toLocaleString()} G
                </div>
              </div>
              <div className="rounded-xl bg-[#1C1F2E] border border-[#3C4257] px-3 py-2.5">
                <div className="text-[10px] text-[#9CA3AF] font-semibold">Living Might</div>
                <div className="font-mono-num font-extrabold text-base text-[#E879F9]">
                  {might.toLocaleString()}
                </div>
              </div>
              <div className="rounded-xl bg-[#1C1F2E] border border-[#3C4257] px-3 py-2.5">
                <div className="text-[10px] text-[#9CA3AF] font-semibold">Shadow Codex</div>
                <div className="font-mono-num font-extrabold text-base text-[#38BDF8]">
                  {codexCount} / {CODEX_TOTAL_COUNT}{' '}
                  <span className="text-xs text-[#9CA3AF]">({codexPct}%)</span>
                </div>
              </div>
            </div>

            {/* Adventurers Defeated + [E][D][C][B][A][S] Breakdown */}
            <div className="rounded-xl bg-[#1C1F2E] border border-[#3C4257] px-3.5 py-2.5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-[#D1D5DB]">
                  Adventurers Defeated
                </span>
                <span className="font-mono-num font-extrabold text-sm text-[#F4F1EA]">
                  {totalSlain.toLocaleString()}
                </span>
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {(['E', 'D', 'C', 'B', 'A', 'S'] as const).map((r) => (
                  <div
                    key={r}
                    style={{ borderColor: `${RANK_BADGE_COLORS[r]}66` }}
                    className="rounded-lg bg-[#141620] border px-1.5 py-1 flex flex-col items-center"
                  >
                    <span
                      style={{ color: RANK_BADGE_COLORS[r] }}
                      className="font-rank text-[10px]"
                    >
                      {r}
                    </span>
                    <span className="font-mono-num font-bold text-[11px] text-[#F4F1EA]">
                      {ledger.slainByRank[r]}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Tactical Highlights */}
            <div className="rounded-xl bg-[#1C1F2E] border border-[#3C4257] px-3.5 py-2.5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#9CA3AF]">Ultra-Rare Light / Dark Mages Seen</span>
                <span className="font-mono-num font-bold text-[#FACC15]">
                  {ledger.ultraRareMagesSeen}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-[#292D3F] pt-1.5">
                <span className="text-[#9CA3AF]">Captured / Converted Thralls</span>
                <span className="font-mono-num font-bold text-[#E879F9]">
                  {ledger.adventurersCaptured} / {ledger.thrallsConverted}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-[#292D3F] pt-1.5">
                <span className="text-[#9CA3AF]">Tactical Recalls Saved</span>
                <span className="font-mono-num font-bold text-[#10B981]">
                  {ledger.tacticalRecallsSaved}
                </span>
              </div>
            </div>
          </div>

          {/* RIGHT 48% (md:col-span-6): STRONGEST MINION & HALL OF THE FALLEN */}
          <div className="md:col-span-6 flex flex-col gap-3">
            <h3 className="font-display font-bold text-xs tracking-[0.16em] text-[#C89B3C] uppercase">
              CHAMPION &amp; HALL OF THE FALLEN
            </h3>

            {/* Strongest Living Minion */}
            <div className="rounded-xl bg-[#1C1F2E] border border-[#FBBF24]/65 px-3.5 py-3">
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-display font-extrabold text-[11px] tracking-[0.12em] text-[#FBBF24]">
                  ★ STRONGEST LIVING MINION
                </span>
                {strongest && (
                  <span className="font-mono-num font-bold text-xs text-[#E879F9]">
                    {strongestMight.toLocaleString()} Might
                  </span>
                )}
              </div>

              {strongest ? (
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm text-[#F4F1EA] truncate">
                      {strongest.name}
                    </span>
                    <span className="font-mono-num text-[11px] text-[#9CA3AF] whitespace-nowrap">
                      Stage {strongest.stage ?? 1} • Lv {strongest.level}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    {strongestPers && (
                      <span
                        style={{
                          borderColor: strongestPers.badgeHex,
                          color: strongestPers.badgeHex,
                        }}
                        className="px-1.5 py-0.5 rounded bg-[#141620] border font-bold"
                      >
                        {strongestPers.name}
                      </span>
                    )}
                    <span className="px-1.5 py-0.5 rounded bg-[#141620] border border-[#3C4257] font-mono-num text-[#D1D5DB]">
                      Kills: {strongest.kills ?? 0}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[#141620] border border-[#3C4257] text-[#FDE68A] truncate max-w-[180px]">
                      {strongest.equippedItem
                        ? `[${strongest.equippedItem.rank}] ${strongest.equippedItem.name}`
                        : 'Unarmed'}
                    </span>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[#9CA3AF] italic">
                  No guardians stationed yet. Open the Dungeon Shop to summon your first champion!
                </p>
              )}
            </div>

            {/* Hall of the Fallen */}
            <div
              data-testid="hall-of-the-fallen-card"
              className={`flex-1 rounded-xl border px-3.5 py-3 flex flex-col justify-between ${
                ledger.monstersLostForever === 0
                  ? 'bg-[#10241D]/80 border-[#10B981]/65'
                  : 'bg-[#23151A]/90 border-[#EF4444]/65'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span
                  className={`font-display font-extrabold text-[11px] tracking-[0.12em] ${
                    ledger.monstersLostForever === 0 ? 'text-[#34D399]' : 'text-[#FCA5A5]'
                  }`}
                >
                  ☠ HALL OF THE FALLEN
                </span>
                <span className="font-mono-num text-xs font-bold text-[#F4F1EA]">
                  {ledger.monstersLostForever} Fallen
                </span>
              </div>

              {ledger.monstersLostForever === 0 ? (
                <div className="my-auto py-3 text-center">
                  <div className="font-display font-extrabold text-xs sm:text-sm text-[#34D399]">
                    0 Fallen — Flawless Command!
                  </div>
                  <p className="text-[11px] text-[#A7F3D0]/85 mt-1 leading-relaxed">
                    Not a single minion lost under your command! Use Tactical Recall during raids to keep your streak spotless.
                  </p>
                </div>
              ) : (
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[#D1D5DB]">Monsters Lost Forever</span>
                    <span className="font-mono-num font-bold text-[#FCA5A5]">
                      {ledger.monstersLostForever}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-t border-[#3F232A] pt-1.5">
                    <span className="text-[#D1D5DB]">Legendary A/S Gear Lost</span>
                    <span className="font-mono-num font-bold text-[#FBBF24]">
                      {ledger.legendaryGearLost}
                    </span>
                  </div>
                  {ledger.lastFallen && (
                    <div className="rounded-lg bg-[#140E11] border border-[#7F1D1D] px-2.5 py-2 mt-1">
                      <div className="text-[10px] text-[#9CA3AF] uppercase tracking-wider">
                        Last Fallen Guardian
                      </div>
                      <div className="font-bold text-[#FCA5A5] mt-0.5">
                        {ledger.lastFallen.name} • Lv {ledger.lastFallen.level} (Stage{' '}
                        {ledger.lastFallen.stage})
                      </div>
                      {ledger.lastFallen.lostGearName && (
                        <div className="text-[11px] text-[#FDE68A]">
                          Lost Gear: {ledger.lastFallen.lostGearName}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
