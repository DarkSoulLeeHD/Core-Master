import { useState } from 'react';
import {
  Check,
  Coins,
  Crown,
  Lock,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  X,
} from 'lucide-react';
import {
  RANK_E_OVERVIEW,
  RANK_TITLES,
  evaluateNextRankTrial,
  getNextDungeonRank,
  getRankTrialDef,
  type TrophyCounts,
  type TrophyRank,
} from '../game/progressionEngine';
import { RANK_ORDER, getRankIndex, type DungeonRank } from '../game/shopCatalog';

interface OverlordRankModalProps {
  currentRank: DungeonRank;
  totalMight: number;
  gold: number;
  trophies: TrophyCounts;
  onClaimRankUp: () => void;
  onClose: () => void;
}

const TROPHY_RANK_LIST: readonly TrophyRank[] = ['D', 'C', 'B', 'A', 'S'];

export function OverlordRankModal({
  currentRank,
  totalMight,
  gold,
  trophies,
  onClaimRankUp,
  onClose,
}: OverlordRankModalProps) {
  const nextRank = getNextDungeonRank(currentRank);
  const [selectedRank, setSelectedRank] = useState<DungeonRank>(nextRank ?? currentRank);

  const currentIdx = getRankIndex(currentRank);
  const nextEval = evaluateNextRankTrial({
    currentRank,
    totalMight,
    gold,
    trophies,
  });

  const isViewingRankE = selectedRank === 'E';
  const viewedTrial = isViewingRankE ? null : getRankTrialDef(selectedRank as TrophyRank);
  const viewedIdx = getRankIndex(selectedRank);
  const isAlreadyUnlocked = viewedIdx <= currentIdx;
  const isCurrentRankSelected = selectedRank === currentRank;
  const isNextTrial = nextRank === selectedRank;
  const isFutureTrial = viewedIdx > currentIdx + 1;

  const viewedMight = totalMight;
  const viewedGold = gold;
  const viewedTrophies = viewedTrial ? (trophies[viewedTrial.trophyRank] ?? 0) : 0;

  const mightMet =
    isAlreadyUnlocked || (viewedTrial ? viewedMight >= viewedTrial.requiredMight : true);
  const goldMet =
    isAlreadyUnlocked || (viewedTrial ? viewedGold >= viewedTrial.goldTribute : true);
  const trophiesMet =
    isAlreadyUnlocked || (viewedTrial ? viewedTrophies >= viewedTrial.trophiesRequired : true);

  const mightPct = viewedTrial
    ? Math.min(100, Math.round((viewedMight / viewedTrial.requiredMight) * 100))
    : 100;
  const goldPct = viewedTrial
    ? Math.min(100, Math.round((viewedGold / viewedTrial.goldTribute) * 100))
    : 100;
  const trophyPct = viewedTrial
    ? Math.min(100, Math.round((viewedTrophies / viewedTrial.trophiesRequired) * 100))
    : 100;

  const viewedTitle = isViewingRankE
    ? RANK_E_OVERVIEW.title
    : viewedTrial!.title;
  const viewedUnlocks = isViewingRankE
    ? RANK_E_OVERVIEW.unlocks
    : viewedTrial!.unlocks;

  return (
    <div
      data-testid="overlord-rank-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#06070D]/84 p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl max-h-[90vh] flex flex-col rounded-xl bg-[#11131D] border-2 border-[#C89B3C]/80 shadow-[0_24px_70px_rgba(0,0,0,0.85)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Obsidian Filigree Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[#171A27] border-b border-[#C89B3C]/40">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#251E3B] border border-[#C89B3C]/70 flex items-center justify-center">
              <Crown className="w-5 h-5 text-[#FACC15]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-base sm:text-lg font-extrabold tracking-wider text-[#F4F0FA]">
                  OVERLORD SEAL &amp; DUNGEON RANK
                </h2>
                <span className="px-2.5 py-0.5 rounded bg-[#2B2046] border border-[#C89B3C]/60 text-[11px] font-rank text-[#FACC15]">
                  RANK {currentRank} · {RANK_TITLES[currentRank]}
                </span>
              </div>
              <p className="text-[11px] text-[#9A96AE]">
                Tap any Rank Crest (E–S) to inspect its active perks, unlocks, and live Organic Trials.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Overlord Rank Seal panel"
            className="w-9 h-9 rounded-lg bg-[#1D2030] border border-[#343952] text-[#D7D2E8] hover:border-[#C89B3C] hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 6-Crest Horizontal Rank Ladder — ALL 6 RANKS (E..S) CLICKABLE */}
        <div className="px-4 py-3 bg-[#0E1019] border-b border-[#262A3E]">
          <div className="grid grid-cols-6 gap-2">
            {RANK_ORDER.map((r, idx) => {
              const achieved = idx <= currentIdx;
              const isCurrent = idx === currentIdx;
              const isNext = nextRank === r;
              const isSelected = selectedRank === r;

              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => setSelectedRank(r)}
                  data-testid={`rank-crest-${r}`}
                  aria-pressed={isSelected}
                  className={`relative flex flex-col items-center justify-center py-2 px-2 rounded-lg border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#251D3D] border-[#FACC15] shadow-[0_0_16px_rgba(250,204,21,0.3)]'
                      : achieved
                        ? 'bg-[#171B2A] border-[#C89B3C]/65 hover:border-[#FACC15]'
                        : isNext
                          ? 'bg-[#191628] border-[#A855F7]/70 hover:border-[#FACC15]'
                          : 'bg-[#12141E] border-[#262A3C] opacity-80 hover:opacity-100 hover:border-[#C89B3C]/60'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`font-rank text-sm sm:text-base leading-none ${
                        r === 'S'
                          ? 'text-[#FACC15]'
                          : achieved
                            ? 'text-[#F4E7BC]'
                            : isNext
                              ? 'text-[#E879F9]'
                              : 'text-[#A19DB8]'
                      }`}
                    >
                      RANK {r}
                    </span>
                    {achieved && (
                      <span className="w-4 h-4 rounded-full bg-[#1F4D36] border border-[#4ADE80] flex items-center justify-center shrink-0">
                        <Check className="w-2.5 h-2.5 text-[#4ADE80]" />
                      </span>
                    )}
                    {!achieved && !isNext && <Lock className="w-3 h-3 text-[#6E6B84] shrink-0" />}
                  </div>
                  <span className="mt-0.5 text-[10px] text-[#A29EB8] text-center leading-tight">
                    {RANK_TITLES[r]}
                  </span>
                  {isCurrent && (
                    <span className="mt-0.5 text-[9px] font-rank uppercase tracking-wider text-[#C084FC]">
                      CURRENT
                    </span>
                  )}
                  {isNext && nextEval?.allMet && (
                    <span className="mt-0.5 text-[9px] font-rank uppercase tracking-wider text-[#FACC15]">
                      ★ READY
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Split Body */}
        <div className="flex-1 overflow-y-auto px-4 py-3.5 grid grid-cols-1 md:grid-cols-12 gap-3.5">
          {/* Left 55% (7 cols): Active Overview OR Live Organic Trial Checkpoints */}
          <div className="md:col-span-7 flex flex-col gap-3">
            <div className="rounded-lg bg-[#161926] border border-[#2A2F46] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <span className="font-rank text-xs uppercase tracking-wider text-[#E8D8A4]">
                  RANK {selectedRank} — {viewedTitle}
                </span>
                {isCurrentRankSelected ? (
                  <span className="px-2 py-0.5 rounded bg-[#261E3F] border border-[#C084FC]/70 text-[10px] font-rank text-[#E9D5FF]">
                    CURRENT ACTIVE RANK
                  </span>
                ) : isAlreadyUnlocked ? (
                  <span className="px-2 py-0.5 rounded bg-[#183B2A] border border-[#4ADE80]/60 text-[10px] font-rank text-[#4ADE80]">
                    SEAL CLAIMED
                  </span>
                ) : isFutureTrial ? (
                  <span className="px-2 py-0.5 rounded bg-[#232535] border border-[#3E435E] text-[10px] font-rank text-[#9A96AE]">
                    COMPLETE PRIOR SEAL FIRST
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded bg-[#261E3F] border border-[#8B5CF6]/60 text-[10px] font-rank text-[#D8B4FE]">
                    ACTIVE TRIAL
                  </span>
                )}
              </div>

              {isViewingRankE ? (
                <div className="space-y-2.5" data-testid="rank-e-overview">
                  <div className="rounded-lg bg-[#10121C] border border-[#25293D] p-3 text-xs text-[#E5E2F2] leading-relaxed">
                    Your starter Overlord stronghold! Sculpt winding basalt corridors, summon your
                    first monsters, collect E–S spoils in your Loot Vault, and claim a Rank D
                    Trophy to ascend.
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-lg bg-[#10121C] border border-[#25293D] p-2.5">
                      <div className="text-[10px] uppercase tracking-wider text-[#9A96AE] font-bold">
                        Your Current Might
                      </div>
                      <div className="mt-1 font-mono-num text-sm font-extrabold text-[#E879F9]">
                        {totalMight.toLocaleString()} Might
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#10121C] border border-[#25293D] p-2.5">
                      <div className="text-[10px] uppercase tracking-wider text-[#9A96AE] font-bold">
                        Treasury Gold
                      </div>
                      <div className="mt-1 font-mono-num text-sm font-extrabold text-[#FACC15]">
                        {gold.toLocaleString()} G
                      </div>
                    </div>
                  </div>
                  {nextRank && (
                    <button
                      type="button"
                      onClick={() => setSelectedRank(nextRank)}
                      className="w-full py-2 px-3 rounded-lg bg-[#231B3A] hover:bg-[#2F244D] border border-[#A855F7]/70 text-xs font-rank text-[#E9D5FF] cursor-pointer transition-colors"
                    >
                      Inspect Next Trial: RANK {nextRank} ({RANK_TITLES[nextRank]}) ›
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {/* Trial 1: Living Monster Might */}
                  <div className="rounded-lg bg-[#10121C] border border-[#25293D] p-2.5">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="flex items-center gap-1.5 font-bold text-[#E5E2F2]">
                        <Swords className="w-3.5 h-3.5 text-[#C084FC]" />
                        Living Monster Might
                      </span>
                      <span
                        className={`flex items-center gap-1 font-mono font-bold ${
                          mightMet ? 'text-[#4ADE80]' : 'text-[#E5E2F2]'
                        }`}
                      >
                        {viewedMight.toLocaleString()} / {viewedTrial!.requiredMight.toLocaleString()}
                        {mightMet && <Check className="w-3.5 h-3.5 text-[#4ADE80]" />}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#1C2032] overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          mightMet ? 'bg-[#22C55E]' : 'bg-[#8B5CF6]'
                        }`}
                        style={{ width: `${isAlreadyUnlocked ? 100 : mightPct}%` }}
                      />
                    </div>
                  </div>

                  {/* Trial 2: Gold Tribute */}
                  <div className="rounded-lg bg-[#10121C] border border-[#25293D] p-2.5">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="flex items-center gap-1.5 font-bold text-[#E5E2F2]">
                        <Coins className="w-3.5 h-3.5 text-[#FACC15]" />
                        Gold Seal Tribute
                      </span>
                      <span
                        className={`flex items-center gap-1 font-mono font-bold ${
                          goldMet ? 'text-[#4ADE80]' : 'text-[#FDE68A]'
                        }`}
                      >
                        {viewedGold.toLocaleString()} / {viewedTrial!.goldTribute.toLocaleString()} G
                        {goldMet && <Check className="w-3.5 h-3.5 text-[#4ADE80]" />}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#1C2032] overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          goldMet ? 'bg-[#22C55E]' : 'bg-[#EAB308]'
                        }`}
                        style={{ width: `${isAlreadyUnlocked ? 100 : goldPct}%` }}
                      />
                    </div>
                  </div>

                  {/* Trial 3: Defeated Rank Trophies */}
                  <div className="rounded-lg bg-[#10121C] border border-[#25293D] p-2.5">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="flex items-center gap-1.5 font-bold text-[#E5E2F2]">
                        <Trophy className="w-3.5 h-3.5 text-[#38BDF8]" />
                        Defeated <span className="font-rank">Rank {viewedTrial!.trophyRank}</span> Adventurers
                      </span>
                      <span
                        className={`flex items-center gap-1 font-mono font-bold ${
                          trophiesMet ? 'text-[#4ADE80]' : 'text-[#BAE6FD]'
                        }`}
                      >
                        {viewedTrophies} / {viewedTrial!.trophiesRequired} Trophies
                        {trophiesMet && <Check className="w-3.5 h-3.5 text-[#4ADE80]" />}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#1C2032] overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          trophiesMet ? 'bg-[#22C55E]' : 'bg-[#38BDF8]'
                        }`}
                        style={{ width: `${isAlreadyUnlocked ? 100 : trophyPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Compact Trophy Vault */}
            <div className="rounded-lg bg-[#141724] border border-[#262B40] px-3 py-2.5">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#9A96AE] mb-1.5">
                DEFEATED &amp; CAPTURED ADVENTURER TROPHY VAULT
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {TROPHY_RANK_LIST.map((tr) => (
                  <div
                    key={tr}
                    className="rounded bg-[#0E1019] border border-[#252A3F] px-2 py-1.5 flex items-center justify-between"
                  >
                    <span className="text-[11px] font-rank text-[#C89B3C]">Rank {tr}</span>
                    <span className="font-mono text-xs font-bold text-[#F3EFFA]">
                      {trophies[tr] ?? 0}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right 45% (5 cols): Unlocks Preview */}
          <div className="md:col-span-5 rounded-lg bg-[#161926] border border-[#2A2F46] p-3.5 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-rank uppercase tracking-wider text-[#FACC15] mb-2.5">
                <Sparkles className="w-4 h-4" />
                RANK {selectedRank} {isAlreadyUnlocked ? 'ACTIVE PERKS' : 'UNLOCKS'}
              </div>
              <ul className="space-y-2">
                {viewedUnlocks.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2 text-xs text-[#E3DFF0] leading-snug"
                  >
                    <Shield className="w-3.5 h-3.5 text-[#A855F7] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {selectedRank === 'S' && (
              <div className="mt-3 rounded-lg bg-[#241B10] border border-[#FACC15]/55 px-3 py-2 text-[11px] text-[#FDE68A]">
                Claiming <strong className="font-rank text-[#FACC15]">Rank S</strong> permanently
                crowns your 3D Dungeon Master with the{' '}
                <strong className="text-[#FACC15]">Golden Overlord Crown</strong>!
              </div>
            )}
          </div>
        </div>

        {/* Bottom Action Footer */}
        <div className="px-4 py-3 bg-[#151824] border-t border-[#C89B3C]/35 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-[#A5A0B8]">
            {currentRank === 'S' ? (
              <span className="font-bold text-[#FACC15]">
                ★ MYTHIC OVERLORD SOVEREIGNTY ACHIEVED ★
              </span>
            ) : nextEval?.allMet ? (
              <span className="font-bold text-[#4ADE80]">
                All 3 trials for <span className="font-rank">Rank {nextEval.targetRank}</span> are
                complete! Ready for the Seal Ritual.
              </span>
            ) : nextEval ? (
              <span>
                Next Seal:{' '}
                <strong className="font-rank text-[#E8D8A4]">Rank {nextEval.targetRank}</strong> (
                {nextEval.trial.title}) — Equip E–S gear &amp; level monsters to build Might.
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            {currentRank === 'S' ? (
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg bg-[#2B2212] border border-[#FACC15] text-xs font-rank tracking-wider text-[#FACC15] cursor-pointer"
              >
                ★ REIGN SUPREME ★
              </button>
            ) : isNextTrial && nextEval?.allMet ? (
              <button
                type="button"
                data-testid="claim-rank-up-btn"
                onClick={onClaimRankUp}
                className="px-5 py-2.5 rounded-lg bg-gradient-to-r from-[#B78222] via-[#FACC15] to-[#C89B3C] text-[#14110B] text-xs sm:text-sm font-rank tracking-wider shadow-[0_0_24px_rgba(250,204,21,0.45)] hover:brightness-110 active:scale-[0.98] cursor-pointer"
              >
                ✦ CLAIM RANK {nextEval.targetRank} SEAL (-{nextEval.trial.goldTribute} G) ✦
              </button>
            ) : (
              <button
                type="button"
                disabled
                className="px-4 py-2 rounded-lg bg-[#1D2030] border border-[#343952] text-xs font-rank tracking-wider text-[#7C7894] cursor-not-allowed"
              >
                {isAlreadyUnlocked
                  ? `RANK ${selectedRank} ACTIVE`
                  : isFutureTrial
                    ? `UNLOCK RANK ${nextRank} FIRST`
                    : 'COMPLETE ALL 3 TRIALS TO ADVANCE'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
