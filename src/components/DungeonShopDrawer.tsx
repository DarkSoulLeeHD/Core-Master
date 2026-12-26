import { useRef, type WheelEvent } from 'react';
import {
  CORE_TIERS,
  DUNGEON_THEMES,
  MONSTER_CATALOG,
  ROOM_EXPANSIONS,
  TRAP_CATALOG,
  WALL_CATALOG,
  getCoreTier,
  isRankUnlocked,
  type DungeonRank,
  type DungeonThemeId,
  type MonsterCatalogItem,
  type RoomSizeId,
  type ShopTabId,
  type TrapCatalogItem,
  type WallCatalogItem,
} from '../game/shopCatalog';
import { SmallAmethystDiamond } from './GameIcons';

interface DungeonShopDrawerProps {
  activeTab: ShopTabId;
  onSelectTab: (tab: ShopTabId) => void;
  gold: number;
  rank: DungeonRank;
  monsterCount: number;
  monsterCap: number;
  coreLevel: number;
  prisonCellCount: number;
  activeRoomSize: RoomSizeId;
  activeTheme: DungeonThemeId;
  ownedThemes: DungeonThemeId[];
  onClose: () => void;
  onSelectMonster: (item: MonsterCatalogItem) => void;
  onSelectTrap: (item: TrapCatalogItem) => void;
  onSelectWall: (item: WallCatalogItem) => void;
  onSelectRoomExpansion: (roomId: RoomSizeId) => void;
  onSelectTheme: (themeId: DungeonThemeId) => void;
  onUpgradeCore: () => void;
  onLockedTap: (itemName: string, requiredRank: DungeonRank) => void;
  onTooExpensiveTap: (neededGold: number) => void;
  onCapFullTap: () => void;
}

const TABS: readonly { id: ShopTabId; label: string }[] = [
  { id: 'monsters', label: 'MONSTERS' },
  { id: 'traps', label: 'TRAPS' },
  { id: 'walls', label: 'WALLS' },
  { id: 'rooms', label: 'ROOMS & THEMES' },
  { id: 'core', label: 'CORE' },
];

function PadlockBadge({ requiredRank }: { requiredRank: DungeonRank }) {
  return (
    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#0B0C12]/68 px-2 text-center">
      <div className="w-9 h-9 rounded-full bg-[#151722] border border-[#C89B3C] flex items-center justify-center shadow-[0_0_16px_rgba(251,191,36,0.28)] mb-1.5">
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
          <path
            d="M7 11V8a5 5 0 0 1 10 0v3"
            stroke="#FBBF24"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <rect
            x="5"
            y="11"
            width="14"
            height="10"
            rx="2"
            fill="#222536"
            stroke="#C89B3C"
            strokeWidth="1.8"
          />
          <circle cx="12" cy="16" r="1.6" fill="#FBBF24" />
        </svg>
      </div>
      <span className="px-2.5 py-0.5 rounded bg-[#2A1F10] border border-[#C89B3C] font-rank text-[10px] tracking-[0.1em] text-[#FBBF24] uppercase">
        UNLOCKS AT RANK {requiredRank}
      </span>
    </div>
  );
}

function ShopItemIcon({
  kind,
  id,
  accent,
}: {
  kind: 'monster' | 'trap' | 'wall';
  id: string;
  accent: string;
}) {
  if (kind === 'monster') {
    if (id === 'goblin') {
      return (
        <svg viewBox="0 0 40 40" className="w-11 h-11" fill="none" aria-hidden="true">
          <polygon points="6,16 13,13 13,20" fill="#65A30D" />
          <polygon points="34,16 27,13 27,20" fill="#65A30D" />
          <rect x="12" y="10" width="16" height="14" rx="2" fill="#65A30D" stroke="#141620" strokeWidth="1.6" />
          <rect x="15" y="15" width="3" height="3" fill="#FBBF24" />
          <rect x="22" y="15" width="3" height="3" fill="#FBBF24" />
          <rect x="11" y="25" width="18" height="10" rx="1.5" fill="#4C1D95" stroke="#C89B3C" strokeWidth="1.2" />
          <polygon points="31,22 36,15 35,28" fill="#CBD5E1" />
        </svg>
      );
    }
    if (id === 'skeleton_footman') {
      return (
        <svg viewBox="0 0 40 40" className="w-11 h-11" fill="none" aria-hidden="true">
          <rect x="12" y="7" width="16" height="14" rx="2" fill="#E7E5DF" stroke="#141620" strokeWidth="1.5" />
          <rect x="15" y="12" width="3.5" height="3.5" fill="#0B0C12" />
          <rect x="21.5" y="12" width="3.5" height="3.5" fill="#0B0C12" />
          <rect x="16" y="13" width="1.5" height="1.5" fill="#38BDF8" />
          <rect x="22.5" y="13" width="1.5" height="1.5" fill="#38BDF8" />
          <rect x="13" y="23" width="14" height="3" fill="#E7E5DF" />
          <rect x="13" y="28" width="14" height="3" fill="#E7E5DF" />
          <rect x="30" y="12" width="3.5" height="19" rx="1" fill="#CBD5E1" />
          <rect x="28" y="28" width="7.5" height="2.5" fill="#C89B3C" />
        </svg>
      );
    }
    if (id === 'cave_slime') {
      return (
        <svg viewBox="0 0 40 40" className="w-11 h-11" fill="none" aria-hidden="true">
          <rect x="8" y="12" width="24" height="21" rx="4" fill="#10B981" fillOpacity="0.72" stroke="#34D399" strokeWidth="1.8" />
          <rect x="14" y="17" width="12" height="10" rx="2" fill="#6EE7B7" fillOpacity="0.9" />
          <rect x="13" y="19" width="3" height="3" fill="#0B0C12" />
          <rect x="24" y="19" width="3" height="3" fill="#0B0C12" />
        </svg>
      );
    }
    if (id === 'cave_spiderling') {
      return (
        <svg viewBox="0 0 40 40" className="w-11 h-11" fill="none" aria-hidden="true">
          <path d="M5 14L13 18M5 21L13 21M6 28L13 24M35 14L27 18M35 21L27 21M34 28L27 24" stroke="#7C3AED" strokeWidth="2.4" strokeLinecap="round" />
          <rect x="12" y="14" width="16" height="14" rx="3" fill="#3B1D66" stroke="#8B5CF6" strokeWidth="1.6" />
          <rect x="14" y="19" width="2.2" height="2.2" fill="#EF4444" />
          <rect x="18" y="18.5" width="2" height="2" fill="#EF4444" />
          <rect x="20.5" y="18.5" width="2" height="2" fill="#EF4444" />
          <rect x="24" y="19" width="2.2" height="2.2" fill="#EF4444" />
        </svg>
      );
    }
    return (
      <svg viewBox="0 0 40 40" className="w-11 h-11" fill="none" aria-hidden="true">
        <rect x="11" y="9" width="18" height="14" rx="2.5" fill={accent} fillOpacity="0.85" stroke="#141620" strokeWidth="1.6" />
        <rect x="9" y="24" width="22" height="11" rx="2" fill="#222536" stroke={accent} strokeWidth="1.5" />
        <rect x="15" y="14" width="3" height="3" fill="#FEF08A" />
        <rect x="22" y="14" width="3" height="3" fill="#FEF08A" />
      </svg>
    );
  }

  if (kind === 'trap') {
    if (id === 'floor_spikes') {
      return (
        <svg viewBox="0 0 40 40" className="w-11 h-11" fill="none" aria-hidden="true">
          <rect x="6" y="25" width="28" height="8" rx="1.5" fill="#292D3F" stroke="#64748B" strokeWidth="1.5" />
          <polygon points="11,25 14,11 17,25" fill="#CBD5E1" />
          <polygon points="17,25 20,9 23,25" fill="#F4F1EA" />
          <polygon points="23,25 26,11 29,25" fill="#CBD5E1" />
        </svg>
      );
    }
    return (
      <svg viewBox="0 0 40 40" className="w-11 h-11" fill="none" aria-hidden="true">
        <rect x="7" y="11" width="26" height="20" rx="3" fill="#1F2230" stroke={accent} strokeWidth="1.8" />
        <polygon points="20,15 26,21 20,27 14,21" fill={accent} />
      </svg>
    );
  }

  // Wall / Buff Prop
  if (id === 'torch_brazier') {
    return (
      <svg viewBox="0 0 40 40" className="w-11 h-11" fill="none" aria-hidden="true">
        <polygon points="20,5 27,16 20,22 13,16" fill="#F59E0B" />
        <polygon points="20,9 24,16 20,20 16,16" fill="#FEF08A" />
        <rect x="11" y="21" width="18" height="5" rx="1" fill="#475569" stroke="#C89B3C" strokeWidth="1.4" />
        <rect x="15" y="26" width="10" height="9" rx="1" fill="#292D3F" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 40 40" className="w-11 h-11" fill="none" aria-hidden="true">
      <rect x="7" y="10" width="26" height="22" rx="2" fill="#292D3F" stroke={accent} strokeWidth="1.8" />
      <line x1="7" y1="18" x2="33" y2="18" stroke="#141620" strokeWidth="2" />
      <line x1="7" y1="25" x2="33" y2="25" stroke="#141620" strokeWidth="2" />
      <line x1="20" y1="10" x2="20" y2="18" stroke="#141620" strokeWidth="2" />
      <line x1="14" y1="18" x2="14" y2="25" stroke="#141620" strokeWidth="2" />
      <line x1="26" y1="18" x2="26" y2="25" stroke="#141620" strokeWidth="2" />
    </svg>
  );
}

export function DungeonShopDrawer({
  activeTab,
  onSelectTab,
  gold,
  rank,
  monsterCount,
  monsterCap,
  coreLevel,
  prisonCellCount,
  activeRoomSize,
  activeTheme,
  ownedThemes,
  onClose,
  onSelectMonster,
  onSelectTrap,
  onSelectWall,
  onSelectRoomExpansion,
  onSelectTheme,
  onUpgradeCore,
  onLockedTap,
  onTooExpensiveTap,
  onCapFullTap,
}: DungeonShopDrawerProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const capFull = monsterCount >= monsterCap;

  const handleHorizontalWheel = (e: WheelEvent<HTMLDivElement>) => {
    if (!scrollRef.current) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      scrollRef.current.scrollLeft += e.deltaY;
    }
  };

  const currentCore = getCoreTier(coreLevel);
  const nextCore = coreLevel < 6 ? getCoreTier(coreLevel + 1) : null;
  const nextCoreUnlocked = nextCore ? isRankUnlocked(rank, nextCore.unlockRank) : false;
  const canAffordCore = nextCore ? gold >= nextCore.upgradeCost : false;

  return (
    <section
      role="dialog"
      aria-label="Dungeon Shop"
      data-testid="dungeon-shop-drawer"
      className="fixed inset-x-[2.5%] bottom-[2.5%] z-30 h-[52vh] min-h-[296px] max-h-[404px] rounded-2xl bg-[#151722]/96 border-2 border-[#C89B3C] shadow-[0_24px_64px_rgba(0,0,0,0.92),0_0_32px_rgba(200,155,60,0.18)] flex flex-col overflow-hidden animate-modal-pop select-none"
    >
      {/* HEADER STRIP: 5 EQUAL TABS + CAP + GOLD + CLOSE */}
      <div className="flex items-center justify-between gap-2 px-3 sm:px-4 h-[52px] shrink-0 border-b border-[#292D3F] bg-[#141620]">
        <div
          role="tablist"
          aria-label="Shop categories"
          className="flex items-stretch h-full gap-1 sm:gap-1.5 overflow-x-auto no-scrollbar"
        >
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={isActive}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSelectTab(tab.id);
                }}
                className={`relative px-3 sm:px-4 h-full font-display font-bold text-[11px] sm:text-xs tracking-[0.11em] whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#FBBF24] ${
                  isActive
                    ? 'bg-[#222536] text-[#F4F1EA]'
                    : 'text-[#9CA3AF] hover:text-[#F4F1EA] hover:bg-[#1C1F2E]'
                }`}
              >
                {tab.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-1.5 bottom-0 h-[3px] rounded-t-full bg-[#FBBF24] shadow-[0_0_10px_rgba(251,191,36,0.85)]"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Right Utility Readout */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {activeTab === 'monsters' && (
            <span
              data-testid="shop-monster-cap"
              className={`px-2.5 py-1 rounded-lg border font-mono-num font-bold text-xs whitespace-nowrap ${
                capFull
                  ? 'bg-[#2A1519] border-[#EF4444] text-[#EF4444]'
                  : 'bg-[#222536] border-[#3C4257] text-[#F4F1EA]'
              }`}
            >
              Cap: {monsterCount} / {monsterCap}
            </span>
          )}
          <span
            data-testid="shop-gold-readout"
            className="px-2.5 py-1 rounded-lg bg-[#2A1F10] border border-[#C89B3C] font-mono-num font-bold text-xs text-[#FBBF24] whitespace-nowrap"
          >
            {gold} G
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onClose();
            }}
            aria-label="Close Dungeon Shop"
            className="btn-squish w-9 h-9 rounded-lg bg-[#222536] hover:bg-[#EF4444] border border-[#3C4257] text-[#F4F1EA] text-sm font-bold flex items-center justify-center cursor-pointer"
          >
            ✕
          </button>
        </div>
      </div>

      {/* BODY CAROUSEL */}
      <div
        ref={scrollRef}
        onWheel={handleHorizontalWheel}
        className="flex-1 overflow-x-auto overflow-y-hidden px-3 sm:px-4 py-3 flex items-stretch gap-3"
      >
        {/* ================= TAB 1: MONSTERS (10 FAMILIES) ================= */}
        {activeTab === 'monsters' &&
          MONSTER_CATALOG.map((m) => {
            const unlocked = isRankUnlocked(rank, m.unlockRank);
            const affordable = gold >= m.cost;
            return (
              <button
                key={m.id}
                type="button"
                data-testid={`shop-card-${m.id}`}
                onClick={(e) => {
                  e.currentTarget.blur();
                  if (!unlocked) {
                    onLockedTap(m.name, m.unlockRank);
                  } else if (capFull) {
                    onCapFullTap();
                  } else if (!affordable) {
                    onTooExpensiveTap(m.cost - gold);
                  } else {
                    onSelectMonster(m);
                  }
                }}
                className={`btn-squish relative shrink-0 w-[216px] sm:w-[232px] rounded-xl bg-[#222536] border p-3 flex flex-col justify-between text-left overflow-hidden cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] ${
                  unlocked
                    ? affordable && !capFull
                      ? 'border-[#C89B3C] hover:border-[#FBBF24] hover:bg-[#282C40]'
                      : 'border-[#3C4257] hover:border-[#EF4444]/80'
                    : 'border-[#292D3F] opacity-85'
                }`}
              >
                {!unlocked && <PadlockBadge requiredRank={m.unlockRank} />}

                <div className="flex items-start justify-between gap-2">
                  <div className="w-11 h-11 rounded-lg bg-[#141620] border border-[#3C4257] flex items-center justify-center shrink-0">
                    <ShopItemIcon kind="monster" id={m.id} accent={m.accentHex} />
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className="px-2 py-0.5 rounded bg-[#141620] border border-[#3C4257] font-rank text-[10px] text-[#E5E2F2]">
                      Lv 1 • RANK {m.unlockRank}
                    </span>
                    <span className="font-mono-num text-[10px] font-bold text-[#E879F9]">
                      Might {m.baseMight}
                    </span>
                  </div>
                </div>

                <div className="my-2 flex-1 flex flex-col justify-start">
                  <div className="font-display font-extrabold text-xs sm:text-[13px] text-[#F4F1EA] leading-snug whitespace-normal">
                    {m.name}
                  </div>
                  <div className="text-[11px] font-semibold text-[#C4B5FD] leading-snug whitespace-normal">
                    {m.role}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 font-mono-num text-[10px] font-bold">
                    <span className="px-1.5 py-0.5 rounded bg-[#141620] border border-[#343952] text-[#E5E2F2]">
                      HP {m.hp}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[#141620] border border-[#343952] text-[#FDE68A]">
                      DMG {m.dmg}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[#141620] border border-[#343952] text-[#93C5FD]">
                      RNG {m.range}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[10px] text-[#B8B5C8] leading-snug whitespace-normal">
                    {m.traitNote}
                  </p>
                </div>

                {unlocked && capFull ? (
                  <div className="w-full py-1.5 rounded-lg bg-[#2A1F10] border border-[#F59E0B] font-mono-num font-bold text-[10px] text-[#F59E0B] text-center">
                    CORE CAP FULL
                  </div>
                ) : (
                  <div
                    className={`w-full py-1.5 rounded-lg border font-mono-num font-bold text-xs text-center ${
                      !unlocked
                        ? 'bg-[#141620] border-[#292D3F] text-[#9CA3AF]'
                        : affordable
                          ? 'bg-[#3D2B14] border-[#FBBF24]/70 text-[#FBBF24]'
                          : 'bg-[#2A1519] border-[#EF4444]/75 text-[#EF4444]'
                    }`}
                  >
                    {m.cost} G
                  </div>
                )}
              </button>
            );
          })}

        {/* ================= TAB 2: TRAPS (6 TRAPS) ================= */}
        {activeTab === 'traps' &&
          TRAP_CATALOG.map((t) => {
            const unlocked = isRankUnlocked(rank, t.unlockRank);
            const affordable = gold >= t.cost;
            return (
              <button
                key={t.id}
                type="button"
                data-testid={`shop-card-${t.id}`}
                onClick={(e) => {
                  e.currentTarget.blur();
                  if (!unlocked) {
                    onLockedTap(t.name, t.unlockRank);
                  } else if (!affordable) {
                    onTooExpensiveTap(t.cost - gold);
                  } else {
                    onSelectTrap(t);
                  }
                }}
                className={`btn-squish relative shrink-0 w-[224px] sm:w-[240px] rounded-xl bg-[#222536] border p-3 flex flex-col justify-between text-left overflow-hidden cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] ${
                  unlocked
                    ? affordable
                      ? 'border-[#C89B3C] hover:border-[#FBBF24] hover:bg-[#282C40]'
                      : 'border-[#3C4257]'
                    : 'border-[#292D3F] opacity-85'
                }`}
              >
                {!unlocked && <PadlockBadge requiredRank={t.unlockRank} />}

                <div className="flex items-start justify-between gap-2">
                  <div className="w-11 h-11 rounded-lg bg-[#141620] border border-[#3C4257] flex items-center justify-center shrink-0">
                    <ShopItemIcon kind="trap" id={t.id} accent={t.accentHex} />
                  </div>
                  <span className="px-2 py-0.5 rounded bg-[#141620] border border-[#3C4257] font-rank text-[10px] text-[#E5E2F2]">
                    RANK {t.unlockRank}
                  </span>
                </div>

                <div className="my-2 flex-1">
                  <div className="font-display font-extrabold text-xs sm:text-[13px] text-[#F4F1EA] leading-snug whitespace-normal">
                    {t.name}
                  </div>
                  <div className="mt-1 font-mono-num text-[10px] font-bold text-[#F59E0B] leading-snug whitespace-normal">
                    {t.statSummary}
                  </div>
                  <p className="mt-1.5 text-[11px] text-[#B8B5C8] leading-snug whitespace-normal">
                    {t.description}
                  </p>
                </div>

                <div
                  className={`w-full py-1.5 rounded-lg border font-mono-num font-bold text-xs text-center ${
                    !unlocked
                      ? 'bg-[#141620] border-[#292D3F] text-[#9CA3AF]'
                      : affordable
                        ? 'bg-[#3D2B14] border-[#FBBF24]/70 text-[#FBBF24]'
                        : 'bg-[#2A1519] border-[#EF4444]/75 text-[#EF4444]'
                  }`}
                >
                  {t.cost} G
                </div>
              </button>
            );
          })}

        {/* ================= TAB 3: WALLS & BUFF PROPS (5 ITEMS incl. PRISON CELL) ================= */}
        {activeTab === 'walls' &&
          WALL_CATALOG.map((w) => {
            const unlocked = isRankUnlocked(rank, w.unlockRank);
            const affordable = gold >= w.cost;
            const maxCap = w.maxCount ?? null;
            const prisonFull = w.id === 'dungeon_prison_cell' && maxCap !== null && prisonCellCount >= maxCap;
            return (
              <button
                key={w.id}
                type="button"
                data-testid={`shop-card-${w.id}`}
                onClick={(e) => {
                  e.currentTarget.blur();
                  if (!unlocked) {
                    onLockedTap(w.name, w.unlockRank);
                  } else if (prisonFull) {
                    return;
                  } else if (!affordable) {
                    onTooExpensiveTap(w.cost - gold);
                  } else {
                    onSelectWall(w);
                  }
                }}
                className={`btn-squish relative shrink-0 w-[232px] sm:w-[248px] rounded-xl bg-[#222536] border p-3 flex flex-col justify-between text-left overflow-hidden cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] ${
                  unlocked
                    ? affordable && !prisonFull
                      ? 'border-[#C89B3C] hover:border-[#FBBF24] hover:bg-[#282C40]'
                      : 'border-[#3C4257]'
                    : 'border-[#292D3F] opacity-85'
                }`}
              >
                {!unlocked && <PadlockBadge requiredRank={w.unlockRank} />}

                <div className="flex items-start justify-between gap-2">
                  <div className="w-11 h-11 rounded-lg bg-[#141620] border border-[#3C4257] flex items-center justify-center shrink-0">
                    <ShopItemIcon kind="wall" id={w.id} accent={w.accentHex} />
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span
                      className={`px-1.5 py-0.5 rounded border font-mono-num text-[10px] font-bold ${
                        w.id === 'dungeon_prison_cell'
                          ? prisonFull
                            ? 'bg-[#2A1519] border-[#EF4444]/70 text-[#FCA5A5]'
                            : 'bg-[#23193A] border-[#A855F7]/70 text-[#E9D5FF]'
                          : w.refundRate === 1.0
                            ? 'bg-[#0F2920] border-[#10B981]/60 text-[#10B981]'
                            : 'bg-[#141620] border-[#3C4257] text-[#9CA3AF]'
                      }`}
                    >
                      {w.id === 'dungeon_prison_cell'
                        ? `${prisonCellCount} / ${maxCap} BUILT`
                        : w.refundRate === 1.0
                          ? '100% REFUND'
                          : '75% REFUND'}
                    </span>
                    {w.auraRadiusTiles > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-[#2A1F10] border border-[#F59E0B]/60 font-mono-num text-[9px] font-bold text-[#FBBF24]">
                        Aura {w.auraRadiusTiles} Tiles
                      </span>
                    )}
                  </div>
                </div>

                <div className="my-2 flex-1">
                  <div className="font-display font-extrabold text-xs sm:text-[13px] text-[#F4F1EA] leading-snug whitespace-normal">
                    {w.name}
                  </div>
                  <div className="mt-1 font-mono-num text-[10px] font-bold text-[#FBBF24] leading-snug whitespace-normal">
                    {w.statSummary}
                  </div>
                  <p className="mt-1.5 text-[11px] text-[#B8B5C8] leading-snug whitespace-normal">
                    {w.description}
                  </p>
                </div>

                <div
                  className={`w-full py-1.5 rounded-lg border font-mono-num font-bold text-xs text-center ${
                    !unlocked
                      ? 'bg-[#141620] border-[#292D3F] text-[#9CA3AF]'
                      : prisonFull
                        ? 'bg-[#2A1F10] border-[#F59E0B] text-[#F59E0B]'
                        : affordable
                          ? 'bg-[#3D2B14] border-[#FBBF24]/70 text-[#FBBF24]'
                          : 'bg-[#2A1519] border-[#EF4444]/75 text-[#EF4444]'
                  }`}
                >
                  {prisonFull ? `MAX ${maxCap} CELLS BUILT` : `${w.cost} G`}
                </div>
              </button>
            );
          })}

        {/* ================= TAB 4: ROOMS & THEMES (4 + 4) ================= */}
        {activeTab === 'rooms' && (
          <>
            {/* Room Expansions */}
            {ROOM_EXPANSIONS.map((rm) => {
              const isActive = activeRoomSize === rm.id;
              const unlocked = isRankUnlocked(rank, rm.unlockRank);
              const affordable = gold >= rm.cost;
              return (
                <button
                  key={rm.id}
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    if (isActive) return;
                    if (!unlocked) onLockedTap(rm.name, rm.unlockRank);
                    else if (!affordable) onTooExpensiveTap(rm.cost - gold);
                    else onSelectRoomExpansion(rm.id);
                  }}
                  className={`btn-squish relative shrink-0 w-[224px] rounded-xl bg-[#222536] border p-3 flex flex-col justify-between text-left overflow-hidden cursor-pointer ${
                    isActive
                      ? 'border-[#10B981] shadow-[0_0_16px_rgba(16,185,129,0.2)]'
                      : unlocked
                        ? 'border-[#C89B3C] hover:border-[#FBBF24]'
                        : 'border-[#292D3F] opacity-85'
                  }`}
                >
                  {!unlocked && !isActive && <PadlockBadge requiredRank={rm.unlockRank} />}
                  <div className="flex items-center justify-between">
                    <span className="font-rank text-xs text-[#FBBF24]">
                      {rm.id === '11x13' ? '11×13' : `RANK ${rm.unlockRank}`}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF]">
                      CAVERN WING
                    </span>
                  </div>
                  <div className="my-1.5 flex-1">
                    <div className="font-display font-extrabold text-xs sm:text-[13px] text-[#F4F1EA] whitespace-normal">
                      {rm.name}
                    </div>
                    <p className="mt-1 text-[11px] text-[#B8B5C8] leading-snug whitespace-normal">
                      {rm.summary}
                    </p>
                  </div>
                  <div
                    className={`w-full py-1.5 rounded-lg border font-mono-num font-bold text-xs text-center ${
                      isActive
                        ? 'bg-[#0F2920] border-[#10B981] text-[#10B981]'
                        : !unlocked
                          ? 'bg-[#141620] border-[#292D3F] text-[#9CA3AF]'
                          : affordable
                            ? 'bg-[#3D2B14] border-[#FBBF24]/70 text-[#FBBF24]'
                            : 'bg-[#2A1519] border-[#EF4444]/75 text-[#EF4444]'
                    }`}
                  >
                    {isActive ? 'ACTIVE' : `${rm.cost.toLocaleString()} G`}
                  </div>
                </button>
              );
            })}

            <div className="w-[2px] my-2 bg-[#292D3F] shrink-0" aria-hidden="true" />

            {/* Dungeon Architecture Themes */}
            {DUNGEON_THEMES.map((th) => {
              const isActive = activeTheme === th.id;
              const isOwned = ownedThemes.includes(th.id);
              const unlocked = isRankUnlocked(rank, th.unlockRank);
              const affordable = gold >= th.cost;
              return (
                <button
                  key={th.id}
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    if (isActive) return;
                    if (!unlocked && !isOwned) onLockedTap(th.name, th.unlockRank);
                    else if (!isOwned && !affordable) onTooExpensiveTap(th.cost - gold);
                    else onSelectTheme(th.id);
                  }}
                  className={`btn-squish relative shrink-0 w-[228px] rounded-xl bg-[#222536] border p-3 flex flex-col justify-between text-left overflow-hidden cursor-pointer ${
                    isActive
                      ? 'border-[#10B981] shadow-[0_0_16px_rgba(16,185,129,0.2)]'
                      : unlocked
                        ? 'border-[#C89B3C] hover:border-[#FBBF24]'
                        : 'border-[#292D3F] opacity-85'
                  }`}
                >
                  {!unlocked && !isOwned && <PadlockBadge requiredRank={th.unlockRank} />}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      <span
                        className="w-4 h-4 rounded border border-white/20"
                        style={{ backgroundColor: th.tileDarkHex }}
                      />
                      <span
                        className="w-4 h-4 rounded border border-white/20"
                        style={{ backgroundColor: th.tileLightHex }}
                      />
                      <span
                        className="w-4 h-4 rounded border border-white/20"
                        style={{ backgroundColor: th.flameHex }}
                      />
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF]">
                      3D THEME
                    </span>
                  </div>
                  <div>
                    <div className="font-display font-extrabold text-xs text-[#F4F1EA]">
                      {th.name}
                    </div>
                    <p className="mt-1 text-[10px] font-semibold text-[#E879F9] leading-snug">
                      {th.perk}
                    </p>
                  </div>
                  <div
                    className={`w-full py-1.5 rounded-lg border font-mono-num font-bold text-xs text-center ${
                      isActive
                        ? 'bg-[#0F2920] border-[#10B981] text-[#10B981]'
                        : isOwned
                          ? 'bg-[#2B2444] border-[#8B5CF6] text-[#E879F9]'
                          : !unlocked
                            ? 'bg-[#141620] border-[#292D3F] text-[#9CA3AF]'
                            : affordable
                              ? 'bg-[#3D2B14] border-[#FBBF24]/70 text-[#FBBF24]'
                              : 'bg-[#2A1519] border-[#EF4444]/75 text-[#EF4444]'
                    }`}
                  >
                    {isActive ? 'ACTIVE' : isOwned ? 'EQUIP' : `${th.cost.toLocaleString()} G`}
                  </div>
                </button>
              );
            })}
          </>
        )}

        {/* ================= TAB 5: CORE UPGRADES (LV 1 -> LV 6) ================= */}
        {activeTab === 'core' && (
          <div className="flex items-stretch gap-3 w-full">
            {/* Primary Side-by-Side Active Upgrade Card */}
            <div className="shrink-0 w-[440px] sm:w-[490px] rounded-xl bg-[#222536] border-2 border-[#C89B3C] p-3.5 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <SmallAmethystDiamond className="w-5 h-5" />
                  <span className="font-display font-extrabold text-xs sm:text-sm tracking-[0.1em] text-[#F4F1EA]">
                    {nextCore
                      ? `CORE LV ${currentCore.level} → LV ${nextCore.level}`
                      : 'DUNGEON CORE • MAX LV 6'}
                  </span>
                </div>
                {nextCore && (
                  <span className="px-2 py-0.5 rounded bg-[#141620] border border-[#3C4257] font-rank text-[10px] text-[#FBBF24]">
                    RANK {nextCore.unlockRank}
                  </span>
                )}
              </div>

              {nextCore ? (
                <div className="grid grid-cols-2 gap-2.5 my-2 text-[11px]">
                  <div className="rounded-lg bg-[#141620] border border-[#292D3F] p-2 space-y-1">
                    <div className="font-mono-num font-bold text-[10px] text-[#9CA3AF]">
                      CURRENT LV {currentCore.level}
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#9CA3AF]">Core HP</span>
                      <span className="font-mono-num font-bold text-[#F4F1EA]">
                        {currentCore.maxHp}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#9CA3AF]">Monster Cap</span>
                      <span className="font-mono-num font-bold text-[#F4F1EA]">
                        {currentCore.monsterCap}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#9CA3AF]">Shadow Bolt</span>
                      <span className="font-mono-num font-bold text-[#E879F9]">
                        {currentCore.shadowBoltDmg} DMG
                      </span>
                    </div>
                  </div>

                  <div className="rounded-lg bg-[#1C1630] border border-[#8B5CF6]/70 p-2 space-y-1">
                    <div className="font-mono-num font-bold text-[10px] text-[#E879F9]">
                      NEXT LV {nextCore.level} • 3D EVOLVE
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#D1D5DB]">Core HP</span>
                      <span className="font-mono-num font-bold text-[#10B981]">
                        {nextCore.maxHp}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#D1D5DB]">Monster Cap</span>
                      <span className="font-mono-num font-bold text-[#10B981]">
                        {nextCore.monsterCap}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#D1D5DB]">Shadow Bolt</span>
                      <span className="font-mono-num font-bold text-[#FBBF24]">
                        {nextCore.shadowBoltDmg} DMG
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[#E879F9] my-3">
                  Radiant Mythic Overlord Heart unlocked at maximum power!
                </p>
              )}

              {nextCore && (
                <button
                  type="button"
                  data-testid="upgrade-core-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    if (!nextCoreUnlocked) {
                      onLockedTap(`Core Lv ${nextCore.level}`, nextCore.unlockRank);
                    } else if (!canAffordCore) {
                      onTooExpensiveTap(nextCore.upgradeCost - gold);
                    } else {
                      onUpgradeCore();
                    }
                  }}
                  style={
                    nextCoreUnlocked && canAffordCore
                      ? {
                          background:
                            'linear-gradient(135deg, #7C3AED 0%, #6D28D9 52%, #4C1D95 100%)',
                        }
                      : undefined
                  }
                  className={`btn-squish w-full py-2 px-3 rounded-xl border-2 font-display font-extrabold text-xs tracking-[0.12em] cursor-pointer ${
                    !nextCoreUnlocked
                      ? 'bg-[#141620] border-[#3C4257] text-[#9CA3AF]'
                      : canAffordCore
                        ? 'border-[#FBBF24] text-[#F4F1EA] shadow-[0_0_20px_rgba(139,92,246,0.4)] hover:brightness-110'
                        : 'bg-[#2A1519] border-[#EF4444]/80 text-[#EF4444]'
                  }`}
                >
                  {!nextCoreUnlocked
                    ? `UNLOCKS AT RANK ${nextCore.unlockRank} (${nextCore.upgradeCost} G)`
                    : `UPGRADE CORE (${nextCore.upgradeCost} G)`}
                </button>
              )}
            </div>

            {/* Upcoming Core Tiers Preview */}
            {CORE_TIERS.filter((t) => t.level > coreLevel + 1).map((tier) => (
              <div
                key={tier.level}
                className="relative shrink-0 w-[190px] rounded-xl bg-[#1A1D2B] border border-[#292D3F] p-3 flex flex-col justify-between opacity-80 overflow-hidden"
              >
                <PadlockBadge requiredRank={tier.unlockRank} />
                <div className="font-display font-extrabold text-xs text-[#F4F1EA]">
                  CORE LV {tier.level}
                </div>
                <div className="text-[10px] text-[#9CA3AF] space-y-1 my-1">
                  <div>HP {tier.maxHp} • Cap {tier.monsterCap}</div>
                  <div>Bolt {tier.shadowBoltDmg} • Zap {tier.passiveZapDmg}</div>
                  <div className="text-[#E879F9]">{tier.visualTitle}</div>
                </div>
                <div className="font-mono-num text-[11px] font-bold text-[#FBBF24]">
                  {tier.upgradeCost.toLocaleString()} G
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
