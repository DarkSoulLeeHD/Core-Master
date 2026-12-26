import { useEffect, useMemo, useState } from 'react';
import {
  CODEX_ENTRIES,
  CODEX_SUB_FILTERS,
  CODEX_TAB_META,
  CODEX_TOTAL_COUNT,
  getClaimableCodexMilestone,
  getCodexCategoryStats,
  getCodexEntriesByCategory,
  getNextCodexMilestone,
  type CodexCategoryId,
  type CodexEntry,
  type CodexProgress,
} from '../game/codexData';
import { LOOT_RANK_SPECS } from '../game/lootCatalog';
import { RANK_ORDER, type DungeonRank } from '../game/shopCatalog';
import { CodexSilhouetteIcon, RunicTomeIcon } from './GameIcons';

interface CodexModalProps {
  progress: CodexProgress;
  canClaimBountyGold: boolean;
  isMidRaid?: boolean;
  onSelectEntryRead: (entryId: string) => void;
  onClaimMilestone: (threshold: number) => void;
  onClose: () => void;
  onPlayClick: () => void;
}

function PadlockGlyph({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={className} fill="none" aria-hidden="true">
      <path
        d="M6.5 9V6.5C6.5 4.6 8.1 3 10 3C11.9 3 13.5 4.6 13.5 6.5V9"
        stroke="#C89B3C"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <rect
        x="4.5"
        y="9"
        width="11"
        height="8"
        rx="2"
        fill="#1F2230"
        stroke="#C89B3C"
        strokeWidth="1.5"
      />
      <circle cx="10" cy="13" r="1.2" fill="#FBBF24" />
    </svg>
  );
}

function RankDiscoveryPips({
  discoveredRanks,
  compact = false,
}: {
  discoveredRanks: readonly DungeonRank[];
  compact?: boolean;
}) {
  const rankSet = new Set(discoveredRanks);
  return (
    <div
      data-testid={compact ? undefined : 'codex-rank-pips'}
      className={`flex items-center ${compact ? 'gap-1' : 'gap-1.5 flex-wrap'}`}
    >
      {RANK_ORDER.map((r) => {
        const lit = rankSet.has(r);
        const hex = LOOT_RANK_SPECS[r].hex;
        return (
          <span
            key={r}
            data-testid={compact ? undefined : `codex-rank-pip-${r}`}
            data-lit={lit ? 'true' : 'false'}
            style={
              lit
                ? {
                    borderColor: hex,
                    color: hex,
                    backgroundColor: `${hex}22`,
                    boxShadow: `0 0 8px ${hex}45`,
                  }
                : undefined
            }
            className={`font-rank font-extrabold inline-flex items-center justify-center rounded border transition-colors ${
              compact
                ? 'w-4 h-4 text-[9px]'
                : 'w-7 h-7 text-xs'
            } ${
              lit
                ? ''
                : 'border-[#2E3347] bg-[#12141E] text-[#4B526B]'
            }`}
          >
            {r}
          </span>
        );
      })}
    </div>
  );
}

export function CodexModal({
  progress,
  canClaimBountyGold,
  isMidRaid = false,
  onSelectEntryRead,
  onClaimMilestone,
  onClose,
  onPlayClick,
}: CodexModalProps) {
  const [activeTabId, setActiveTabId] = useState<CodexCategoryId>('monsters');
  const [activeSubFilter, setActiveSubFilter] = useState<string>('all');
  const [unlockedOnly, setUnlockedOnly] = useState<boolean>(false);
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  const [bountyHint, setBountyHint] = useState<string | null>(null);

  const discoveredSet = useMemo(
    () => new Set(progress.discoveredIds),
    [progress.discoveredIds],
  );
  const unreadSet = useMemo(
    () => new Set(progress.unreadIds),
    [progress.unreadIds],
  );

  const totalDiscovered = progress.discoveredIds.length;
  const overallPct = Math.round((totalDiscovered / Math.max(1, CODEX_TOTAL_COUNT)) * 100);

  const claimableMilestone = useMemo(
    () => getClaimableCodexMilestone(progress),
    [progress],
  );
  const nextMilestone = useMemo(
    () => getNextCodexMilestone(progress),
    [progress],
  );

  const tabStats = useMemo(
    () => ({
      monsters: getCodexCategoryStats(progress, 'monsters'),
      items: getCodexCategoryStats(progress, 'items'),
      weapons: getCodexCategoryStats(progress, 'weapons'),
      spells: getCodexCategoryStats(progress, 'spells'),
    }),
    [progress],
  );

  const filteredEntries = useMemo(() => {
    const base = getCodexEntriesByCategory(activeTabId);
    return base.filter((entry) => {
      if (activeSubFilter !== 'all' && entry.subFilter !== activeSubFilter) {
        return false;
      }
      if (unlockedOnly && !discoveredSet.has(entry.id)) {
        return false;
      }
      return true;
    });
  }, [activeTabId, activeSubFilter, unlockedOnly, discoveredSet]);

  const selectedEntry: CodexEntry | null = useMemo(() => {
    if (selectedEntryId) {
      const found = filteredEntries.find((e) => e.id === selectedEntryId);
      if (found) return found;
    }
    return filteredEntries[0] ?? null;
  }, [filteredEntries, selectedEntryId]);

  useEffect(() => {
    if (!bountyHint) return;
    const t = window.setTimeout(() => setBountyHint(null), 2800);
    return () => window.clearTimeout(t);
  }, [bountyHint]);

  const handleSelectTab = (id: CodexCategoryId) => {
    if (id === activeTabId) return;
    onPlayClick();
    setActiveTabId(id);
    setActiveSubFilter('all');
    setSelectedEntryId(null);
  };

  const handleSelectSubFilter = (subId: string) => {
    onPlayClick();
    setActiveSubFilter(subId);
    setSelectedEntryId(null);
  };

  const handleCardClick = (entry: CodexEntry) => {
    onPlayClick();
    setSelectedEntryId(entry.id);
    if (unreadSet.has(entry.id)) {
      onSelectEntryRead(entry.id);
    }
  };

  const handleBountyClick = () => {
    if (!claimableMilestone) return;
    if (!canClaimBountyGold) {
      onPlayClick();
      setBountyHint('Enter Dungeon to claim Gold bounties!');
      return;
    }
    onClaimMilestone(claimableMilestone.threshold);
  };

  const selectedUnlocked = selectedEntry ? discoveredSet.has(selectedEntry.id) : false;
  const selectedRanks = selectedEntry ? progress.itemRanks[selectedEntry.id] ?? [] : [];
  const subFilters = CODEX_SUB_FILTERS[activeTabId];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="codex-heading"
      data-testid="codex-modal"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0C12]/78 p-3 sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-pop relative w-[92vw] max-w-[1140px] h-[90vh] max-h-[650px] rounded-2xl bg-[#151722]/96 border-2 border-[#C89B3C] shadow-[0_24px_64px_rgba(0,0,0,0.92),0_0_48px_rgba(139,92,246,0.24)] flex flex-col overflow-hidden"
      >
        {/* Subtle Amethyst Corner Glints */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 w-16 h-16 bg-gradient-to-br from-[#8B5CF6]/20 to-transparent"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 right-0 w-16 h-16 bg-gradient-to-bl from-[#FBBF24]/18 to-transparent"
        />

        {/* HEADER STRIP (Y: 5%..15%) */}
        <div className="relative flex items-center justify-between gap-3 px-4 sm:px-6 py-2.5 sm:py-3 border-b border-[#292D3F] bg-[#141620] shrink-0">
          <div className="flex items-center gap-2.5 shrink-0">
            <RunicTomeIcon className="w-6 h-6 shrink-0" />
            <div>
              <h2
                id="codex-heading"
                className="font-display font-extrabold tracking-[0.13em] text-sm sm:text-lg text-[#FBBF24] leading-tight whitespace-nowrap"
              >
                SHADOW CODEX
              </h2>
              {isMidRaid && (
                <span className="block text-[9px] font-bold tracking-[0.14em] uppercase text-[#C084FC]">
                  RAID PAUSED SAFELY
                </span>
              )}
            </div>
          </div>

          {/* Center Overall Discovery Progress Bar */}
          <div className="flex-1 max-w-[360px] min-w-[140px] px-2">
            <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-mono-num font-bold mb-1">
              <span data-testid="codex-overall-progress" className="text-[#F4F1EA]">
                {totalDiscovered} / {CODEX_TOTAL_COUNT} DISCOVERED
              </span>
              <span className="text-[#FBBF24]">{overallPct}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-[#222536] border border-[#32374C] overflow-hidden">
              <div
                style={{ width: `${Math.max(overallPct > 0 ? 3 : 0, overallPct)}%` }}
                className="h-full rounded-full bg-gradient-to-r from-[#8B5CF6] via-[#C084FC] to-[#FBBF24] transition-all duration-300"
              />
            </div>
          </div>

          {/* Right-Center Discovery Bounty Milestone Pill + Close */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {claimableMilestone ? (
              <button
                type="button"
                data-testid="codex-bounty-btn"
                onClick={handleBountyClick}
                className="btn-squish animate-pulse px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#B45309] via-[#D97706] to-[#F59E0B] border border-[#FEF08A] text-[#0B0C12] font-extrabold text-[11px] sm:text-xs tracking-wide shadow-[0_0_18px_rgba(251,191,36,0.55)] cursor-pointer whitespace-nowrap"
              >
                ✦ CLAIM +{claimableMilestone.rewardGold} G ✦
              </button>
            ) : nextMilestone ? (
              <div
                data-testid="codex-bounty-pill"
                className="px-2.5 py-1.5 rounded-xl bg-[#1E2130] border border-[#3C4257] text-[10px] sm:text-[11px] font-mono-num font-semibold text-[#C89B3C] whitespace-nowrap"
              >
                Bounty:{' '}
                <span className="text-[#F4F1EA] font-bold">
                  {totalDiscovered}/{nextMilestone.threshold}
                </span>{' '}
                <span className="text-[#FBBF24]">(+{nextMilestone.rewardGold} G)</span>
              </div>
            ) : (
              <div
                data-testid="codex-bounty-pill"
                className="px-2.5 py-1.5 rounded-xl bg-[#241E12] border border-[#FBBF24]/60 text-[10px] sm:text-[11px] font-bold text-[#FBBF24] whitespace-nowrap"
              >
                ✦ ALL BOUNTIES CLAIMED
              </div>
            )}

            <button
              type="button"
              data-testid="codex-close-btn"
              onClick={onClose}
              aria-label="Close Shadow Codex"
              className="btn-squish w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#222536] hover:bg-[#EF4444] active:bg-[#EF4444] border border-[#3C4257] hover:border-[#F87171] text-[#F4F1EA] flex items-center justify-center font-bold text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] cursor-pointer shrink-0"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Main-Menu Bounty Tooltip Banner (only if trying to claim without active dungeon) */}
        {bountyHint && (
          <div
            role="status"
            className="px-5 py-1.5 bg-[#2A1F10] border-b border-[#FBBF24]/60 text-center text-xs font-semibold text-[#FDE68A]"
          >
            {bountyHint}
          </div>
        )}

        {/* PRIMARY 4-CATEGORY TAB BAR (Equal 25% width each) */}
        <div
          role="tablist"
          aria-label="Codex categories"
          className="grid grid-cols-4 bg-[#141620] border-b border-[#292D3F] shrink-0"
        >
          {CODEX_TAB_META.map((tab) => {
            const active = tab.id === activeTabId;
            const st = tabStats[tab.id];
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                data-testid={`codex-tab-${tab.id}`}
                aria-selected={active}
                onClick={() => handleSelectTab(tab.id)}
                className={`relative py-2.5 px-2 flex items-center justify-center gap-1.5 text-[10px] sm:text-xs font-extrabold tracking-[0.09em] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#FBBF24] ${
                  active
                    ? 'text-[#F4F1EA] bg-[#222536]'
                    : 'text-[#9CA3AF] hover:text-[#F4F1EA] hover:bg-[#1A1D2B]'
                }`}
              >
                <span className="truncate">{tab.label}</span>
                <span
                  className={`font-mono-num text-[10px] sm:text-[11px] font-bold ${
                    active ? 'text-[#FBBF24]' : 'text-[#6B7280]'
                  }`}
                >
                  {st.discovered}/{st.total}
                </span>
                {st.unread > 0 && (
                  <span
                    data-testid={`codex-tab-dot-${tab.id}`}
                    aria-label={`${st.unread} new discoveries`}
                    className="w-2 h-2 rounded-full bg-[#FBBF24] animate-pulse shadow-[0_0_8px_rgba(251,191,36,0.9)] shrink-0"
                  />
                )}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 inset-x-0 h-[3px] bg-[#FBBF24] shadow-[0_0_12px_rgba(251,191,36,0.85)]"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* CONTEXTUAL SUB-FILTER & VIEW STRIP */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-2 border-b border-[#262A3C] bg-[#12141F] shrink-0">
          <div className="flex items-center gap-1.5 overflow-x-auto obsidian-scroll pb-0.5 flex-1 min-w-0">
            {subFilters.map((sf) => {
              const active = activeSubFilter === sf.id;
              return (
                <button
                  key={sf.id}
                  type="button"
                  data-testid={`codex-subfilter-${sf.id}`}
                  onClick={() => handleSelectSubFilter(sf.id)}
                  style={
                    sf.accentHex && active
                      ? {
                          borderColor: sf.accentHex,
                          color: sf.accentHex,
                          backgroundColor: `${sf.accentHex}20`,
                        }
                      : sf.accentHex
                        ? { borderColor: `${sf.accentHex}55`, color: sf.accentHex }
                        : undefined
                  }
                  className={`px-2.5 py-1 rounded-lg border text-[10px] sm:text-[11px] font-bold tracking-[0.07em] whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                    active
                      ? sf.accentHex
                        ? ''
                        : 'bg-[#2B2F44] border-[#FBBF24] text-[#FBBF24]'
                      : sf.accentHex
                        ? 'bg-[#191C2A] hover:bg-[#222536]'
                        : 'bg-[#191C2A] border-[#2C3144] text-[#9CA3AF] hover:text-[#F4F1EA] hover:border-[#4B526B]'
                  }`}
                >
                  {sf.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            data-testid="codex-view-toggle"
            onClick={() => {
              onPlayClick();
              setUnlockedOnly((v) => !v);
              setSelectedEntryId(null);
            }}
            className={`btn-squish px-2.5 py-1 rounded-lg border text-[10px] sm:text-[11px] font-extrabold tracking-[0.07em] whitespace-nowrap cursor-pointer shrink-0 ${
              unlockedOnly
                ? 'bg-[#2A1D42] border-[#C084FC] text-[#F5D0FE]'
                : 'bg-[#1D2030] border-[#3C4257] text-[#D1D5DB] hover:border-[#C89B3C]'
            }`}
          >
            {unlockedOnly ? 'SHOW: UNLOCKED' : 'SHOW: ALL'}
          </button>
        </div>

        {/* SPLIT BODY: Left 58% Scrollable 3-Column Grid | Right 42% Detailed Inspector */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          {/* LEFT 58%: SCROLLABLE 3-COL ENTRY GRID */}
          <div
            data-testid="codex-entry-grid"
            className="w-[58%] h-full overflow-y-auto obsidian-scroll p-3 sm:p-4 border-r border-[#262A3C]"
          >
            {filteredEntries.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-6 py-10">
                <PadlockGlyph className="w-9 h-9 mb-2.5 opacity-80" />
                <p className="font-display font-bold text-sm text-[#D1D5DB] tracking-wide">
                  No Discovered Entries in This Filter Yet
                </p>
                <p className="mt-1 text-xs text-[#9CA3AF] max-w-[290px]">
                  Switch back to <span className="text-[#FBBF24] font-semibold">SHOW: ALL</span> to inspect locked silhouettes and discovery hints!
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                {filteredEntries.map((entry) => {
                  const isUnlocked = discoveredSet.has(entry.id);
                  const isUnread = unreadSet.has(entry.id);
                  const isSelected = selectedEntry?.id === entry.id;
                  const ranks = progress.itemRanks[entry.id] ?? [];

                  return (
                    <button
                      key={entry.id}
                      type="button"
                      data-testid={`codex-card-${entry.id}`}
                      data-unlocked={isUnlocked ? 'true' : 'false'}
                      onClick={() => handleCardClick(entry)}
                      style={
                        isSelected && isUnlocked
                          ? {
                              borderColor: entry.accentHex,
                              boxShadow: `0 0 18px ${entry.accentHex}38`,
                            }
                          : undefined
                      }
                      className={`btn-squish relative rounded-xl p-2.5 border text-left flex flex-col items-center justify-between gap-1.5 min-h-[118px] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] ${
                        isUnlocked
                          ? isSelected
                            ? 'bg-[#22263A]'
                            : 'bg-[#1C1F2E] hover:bg-[#23273A] border-[#343A52] hover:border-[#C89B3C]/80'
                          : isSelected
                            ? 'bg-[#1D2030] border-[#8B5CF6] shadow-[0_0_16px_rgba(139,92,246,0.28)]'
                            : 'bg-[#171925] hover:bg-[#1D2030] border-[#262A3B] hover:border-[#4B526B]'
                      }`}
                    >
                      {/* Top Row: NEW badge or Padlock */}
                      <div className="w-full flex items-center justify-between gap-1 min-h-[16px]">
                        {isUnlocked && isUnread ? (
                          <span
                            data-testid={`codex-card-new-${entry.id}`}
                            className="px-1.5 py-0.5 rounded bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] text-[#0B0C12] font-extrabold text-[9px] tracking-wider uppercase"
                          >
                            NEW!
                          </span>
                        ) : isUnlocked && entry.ultraRare ? (
                          <span className="px-1.5 py-0.5 rounded bg-[#2B1B42] border border-[#E879F9]/70 text-[#FDE047] font-extrabold text-[8px] tracking-wider">
                            ★ RARE
                          </span>
                        ) : (
                          <span />
                        )}

                        {!isUnlocked && <PadlockGlyph className="w-3.5 h-3.5 shrink-0" />}
                      </div>

                      {/* Center Silhouette / Emblem */}
                      <div className="my-0.5 flex items-center justify-center">
                        <CodexSilhouetteIcon
                          type={entry.silhouette}
                          unlocked={isUnlocked}
                          accentHex={entry.accentHex}
                          className="w-10 h-10 sm:w-11 sm:h-11"
                        />
                      </div>

                      {/* Bottom Title & Slot Subtitle */}
                      <div className="w-full text-center">
                        <div
                          className={`font-bold text-[11px] sm:text-xs leading-tight line-clamp-2 ${
                            isUnlocked
                              ? 'text-[#F4F1EA]'
                              : 'font-display tracking-[0.22em] text-[#7D859B]'
                          }`}
                        >
                          {isUnlocked ? entry.name : '???'}
                        </div>
                        <div className="mt-0.5 text-[9px] sm:text-[10px] text-[#9CA3AF] truncate">
                          {entry.lockedSlotLabel}
                        </div>

                        {isUnlocked && entry.gear?.tracksRankPips && (
                          <div className="mt-1.5 flex justify-center">
                            <RankDiscoveryPips discoveredRanks={ranks} compact />
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* RIGHT 42%: DETAILED INSPECTOR PANE */}
          <div
            data-testid="codex-inspector"
            className="w-[42%] h-full overflow-y-auto obsidian-scroll p-4 sm:p-5 bg-[#12141F]/90"
          >
            {!selectedEntry ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-[#9CA3AF]">
                <p className="text-xs">Select an entry on the left to inspect its secrets.</p>
              </div>
            ) : !selectedUnlocked ? (
              /* STRICT LOCKED FOG-OF-WAR INSPECTOR (ZERO SPOILERS) */
              <div
                data-testid="codex-inspector-locked"
                className="h-full flex flex-col justify-between gap-4"
              >
                <div className="flex flex-col items-center text-center pt-2">
                  <div className="w-24 h-24 rounded-2xl bg-[#161824] border-2 border-dashed border-[#343A50] flex items-center justify-center shadow-inner relative">
                    <CodexSilhouetteIcon
                      type={selectedEntry.silhouette}
                      unlocked={false}
                      className="w-16 h-16 opacity-80"
                    />
                    <span className="absolute -bottom-2 -right-2 w-7 h-7 rounded-lg bg-[#1F2230] border border-[#C89B3C] flex items-center justify-center">
                      <PadlockGlyph className="w-4 h-4" />
                    </span>
                  </div>

                  <span className="mt-4 px-2.5 py-0.5 rounded-md bg-[#1D2030] border border-[#343A50] text-[10px] font-bold tracking-[0.16em] text-[#9CA3AF] uppercase">
                    UNDISCOVERED
                  </span>
                  <h3 className="mt-2 font-display font-extrabold text-xl tracking-[0.24em] text-[#7D859B]">
                    ???
                  </h3>
                  <p className="mt-1 text-xs font-semibold text-[#C89B3C]">
                    {selectedEntry.lockedSlotLabel}
                  </p>
                </div>

                {/* Locked Stat Dashes */}
                <div className="grid grid-cols-3 gap-2">
                  {['STAT I', 'STAT II', 'STAT III'].map((lbl) => (
                    <div
                      key={lbl}
                      className="rounded-xl bg-[#181A27] border border-[#262B3D] p-2.5 text-center"
                    >
                      <div className="text-[9px] font-bold tracking-wider text-[#6B7280]">
                        {lbl}
                      </div>
                      <div className="mt-0.5 font-mono-num font-bold text-sm text-[#4B526B]">
                        ???
                      </div>
                    </div>
                  ))}
                </div>

                {/* Non-Spoiler Discovery Hint Box */}
                <div className="rounded-xl bg-[#1B182C] border border-[#8B5CF6]/55 p-3.5 shadow-[0_0_20px_rgba(139,92,246,0.14)]">
                  <div className="text-[10px] font-extrabold tracking-[0.14em] uppercase text-[#E879F9] mb-1">
                    ✦ DISCOVERY HINT
                  </div>
                  <p
                    data-testid="codex-discovery-hint"
                    className="text-xs leading-relaxed text-[#E5E7EB]"
                  >
                    {selectedEntry.discoveryHint}
                  </p>
                </div>
              </div>
            ) : (
              /* UNLOCKED FULL LORE & STAT INSPECTOR */
              <div
                data-testid="codex-inspector-unlocked"
                className="flex flex-col gap-3.5"
              >
                {/* Portrait + Name Header */}
                <div className="flex items-start gap-3.5">
                  <div
                    style={{
                      borderColor: selectedEntry.accentHex,
                      boxShadow: `0 0 22px ${selectedEntry.accentHex}33`,
                    }}
                    className="w-18 h-18 sm:w-20 sm:h-20 rounded-2xl bg-[#1B1F30] border-2 flex items-center justify-center shrink-0"
                  >
                    <CodexSilhouetteIcon
                      type={selectedEntry.silhouette}
                      unlocked
                      accentHex={selectedEntry.accentHex}
                      className="w-13 h-13 sm:w-14 sm:h-14"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {selectedEntry.ultraRare && (
                        <span className="px-2 py-0.5 rounded bg-[#2D1A46] border border-[#FDE047]/70 text-[9px] font-extrabold tracking-wider text-[#FDE047]">
                          ★ ULTRA-RARE
                        </span>
                      )}
                      {selectedEntry.spell && (
                        <span
                          style={{
                            borderColor: selectedEntry.accentHex,
                            color: selectedEntry.accentHex,
                            backgroundColor: `${selectedEntry.accentHex}1A`,
                          }}
                          className="px-2 py-0.5 rounded border text-[9px] font-extrabold tracking-wider"
                        >
                          {selectedEntry.spell.isUltraRareElement
                            ? `★ ${selectedEntry.spell.elementLabel} (1.5%)`
                            : selectedEntry.spell.elementLabel}
                        </span>
                      )}
                    </div>
                    <h3
                      data-testid="codex-inspector-name"
                      className="mt-1 font-display font-extrabold text-base sm:text-lg text-[#F4F1EA] leading-snug"
                    >
                      {selectedEntry.name}
                    </h3>
                    <p className="text-[11px] font-semibold text-[#FBBF24]">
                      {selectedEntry.monster
                        ? selectedEntry.monster.stageLabel
                        : selectedEntry.gear
                          ? `${selectedEntry.gear.subCategoryLabel} • ${selectedEntry.gear.classAlignment}`
                          : selectedEntry.spell?.tierLabel}
                    </p>
                  </div>
                </div>

                {/* MONSTER DETAILS */}
                {selectedEntry.monster && (
                  <>
                    <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-[#1A1D2C] border border-[#2D3248] text-[11px]">
                      <span className="text-[#9CA3AF]">Unlock Requirement</span>
                      <span className="font-mono-num font-bold text-[#F4F1EA]">
                        Lv {selectedEntry.monster.unlockLevel} •{' '}
                        <span className="font-rank text-[#FBBF24]">
                          RANK {selectedEntry.monster.unlockRank}
                        </span>
                      </span>
                    </div>

                    <div className="grid grid-cols-5 gap-1.5">
                      {[
                        { l: 'HP', v: String(selectedEntry.monster.hp), c: '#34D399' },
                        { l: 'DMG', v: String(selectedEntry.monster.dmg), c: '#F87171' },
                        { l: 'SPD', v: `${selectedEntry.monster.atkSpd.toFixed(1)}/s`, c: '#38BDF8' },
                        { l: 'RNG', v: selectedEntry.monster.range.toFixed(1), c: '#FBBF24' },
                        { l: 'MIGHT', v: String(selectedEntry.monster.might), c: '#C084FC' },
                      ].map((s) => (
                        <div
                          key={s.l}
                          className="rounded-lg bg-[#191C2B] border border-[#2C3146] py-2 px-1 text-center"
                        >
                          <div className="text-[9px] font-bold text-[#9CA3AF]">{s.l}</div>
                          <div
                            style={{ color: s.c }}
                            className="font-mono-num font-extrabold text-xs mt-0.5"
                          >
                            {s.v}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Evolution Lineage */}
                    <div className="rounded-xl bg-[#181B29] border border-[#2A2F44] p-3 space-y-1.5 text-xs">
                      <div className="text-[10px] font-extrabold tracking-[0.12em] text-[#C89B3C] uppercase">
                        Evolution Lineage
                      </div>
                      <div className="text-[#D1D5DB]">
                        <span className="text-[#9CA3AF]">Evolves From: </span>
                        <span className="font-semibold text-[#F4F1EA]">
                          {selectedEntry.monster.evolvesFrom ?? 'Base Summon (Dungeon Shop)'}
                        </span>
                      </div>
                      <div className="text-[#D1D5DB]">
                        <span className="text-[#9CA3AF]">Evolves Into: </span>
                        <span className="font-semibold text-[#E879F9]">
                          {selectedEntry.monster.evolvesInto.length > 0
                            ? selectedEntry.monster.evolvesInto
                                .map((label) => {
                                  const match = label.match(/^(.+?)\s*(\(Lv \d+\))$/);
                                  if (!match) return label;
                                  const [, targetName, lvSuffix] = match;
                                  const known = CODEX_ENTRIES.some(
                                    (e) =>
                                      e.category === 'monsters' &&
                                      e.name === targetName &&
                                      discoveredSet.has(e.id),
                                  );
                                  return known ? label : `??? ${lvSuffix}`;
                                })
                                .join(' / ')
                            : 'Apex Form (Maximum Evolution)'}
                        </span>
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#1B1E2E] border border-[#343A52] p-3 text-xs">
                      <div className="text-[10px] font-extrabold tracking-[0.12em] text-[#34D399] uppercase mb-1">
                        Combat Trait
                      </div>
                      <p className="text-[#E5E7EB] leading-relaxed">
                        {selectedEntry.monster.traitSummary}
                      </p>
                    </div>
                  </>
                )}

                {/* ITEM & WEAPON DETAILS */}
                {selectedEntry.gear && (
                  <>
                    {selectedEntry.gear.tracksRankPips && (
                      <div className="rounded-xl bg-[#191C2B] border border-[#2E3348] p-3">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[10px] font-extrabold tracking-[0.12em] text-[#C89B3C] uppercase">
                            Rank Tiers Discovered
                          </span>
                          <span className="font-mono-num text-[11px] font-bold text-[#FBBF24]">
                            {selectedRanks.length} / 6 Ranks
                          </span>
                        </div>
                        <RankDiscoveryPips discoveredRanks={selectedRanks} />
                      </div>
                    )}

                    <div className="rounded-xl bg-[#181B29] border border-[#2A2F44] p-3 space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#9CA3AF]">Sell Value</span>
                        <span className="font-mono-num font-bold text-[#FBBF24]">
                          {selectedEntry.gear.baseSellRange}
                        </span>
                      </div>
                      <div className="pt-1.5 border-t border-[#262B3E]">
                        <div className="text-[10px] font-extrabold tracking-[0.1em] text-[#38BDF8] uppercase mb-0.5">
                          Stat Scaling
                        </div>
                        <p className="text-[#E5E7EB] leading-relaxed">
                          {selectedEntry.gear.statProfile}
                        </p>
                      </div>
                      <div className="pt-1.5 border-t border-[#262B3E]">
                        <div className="text-[10px] font-extrabold tracking-[0.1em] text-[#34D399] uppercase mb-0.5">
                          Special Property
                        </div>
                        <p className="text-[#E5E7EB] leading-relaxed">
                          {selectedEntry.gear.perkSummary}
                        </p>
                      </div>
                    </div>
                  </>
                )}

                {/* SPELL DETAILS */}
                {selectedEntry.spell && (
                  <div className="rounded-xl bg-[#181B29] border border-[#2A2F44] p-3 space-y-2 text-xs">
                    <div className="grid grid-cols-2 gap-2">
                      <div className="rounded-lg bg-[#141723] border border-[#282D42] p-2">
                        <div className="text-[9px] font-bold text-[#9CA3AF] uppercase">
                          Unlock Gate
                        </div>
                        <div className="font-mono-num font-bold text-xs text-[#F4F1EA] mt-0.5">
                          {selectedEntry.spell.unlockRequirement}
                        </div>
                      </div>
                      <div className="rounded-lg bg-[#141723] border border-[#282D42] p-2">
                        <div className="text-[9px] font-bold text-[#9CA3AF] uppercase">
                          Cooldown
                        </div>
                        <div className="font-mono-num font-bold text-xs text-[#38BDF8] mt-0.5">
                          {selectedEntry.spell.cooldownSec.toFixed(1)}s
                        </div>
                      </div>
                    </div>
                    <div className="pt-1.5 border-t border-[#262B3E]">
                      <div className="text-[10px] font-extrabold tracking-[0.1em] text-[#34D399] uppercase mb-0.5">
                        Combat Effect
                      </div>
                      <p className="text-[#E5E7EB] leading-relaxed">
                        {selectedEntry.spell.effectSummary}
                      </p>
                    </div>
                  </div>
                )}

                {/* LORE BLOCK */}
                <div className="rounded-xl bg-[#161522] border border-[#C89B3C]/35 p-3">
                  <p className="italic text-xs leading-relaxed text-[#D1D5DB]">
                    &ldquo;{selectedEntry.lore}&rdquo;
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
