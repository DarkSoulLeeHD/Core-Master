import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Coins,
  Flame,
  Package,
  Shield,
  Sparkles,
  Swords,
  Trash2,
  X,
} from 'lucide-react';
import { dungeonAudio } from '../game/audio';
import {
  computeLootSellValue,
  formatLootStatLines,
  getBlackMarketDeal,
  getLootRankSpec,
  getLootTemplate,
  isBlackMarketHot,
  sortLootVault,
  type LootItem,
} from '../game/lootCatalog';
import { getElementById, getRankIndex } from '../game/shopCatalog';
import type { PlacedMonster } from '../game/dungeonState';

type VaultFilter = 'all' | 'weapons' | 'items' | 'high';

interface LootVaultModalProps {
  items: LootItem[];
  gold: number;
  wave: number;
  monsters: PlacedMonster[];
  initialEquipTargetMonsterId?: string | null;
  onSellItem: (itemId: string) => void;
  onQuickSell: (mode: 'E' | 'ED') => void;
  onEquipItem: (itemId: string, monsterId: string) => void;
  onClose: () => void;
}

function LootGlyphSvg({
  shape,
  color,
  size = 28,
}: {
  shape: ReturnType<typeof getLootTemplate>['visualShape'];
  color: string;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      {shape === 'sword' && (
        <>
          <path d="M23 5L27 9L14 22L10 18L23 5Z" fill={color} fillOpacity="0.9" />
          <path d="M8 16L16 24L14 26L6 18L8 16Z" fill="#FDE68A" />
          <path d="M9 23L6 26L5 25L8 22L9 23Z" fill="#94A3B8" />
        </>
      )}
      {shape === 'greatsword' && (
        <>
          <path d="M24 3L29 8L15 22L10 17L24 3Z" fill={color} />
          <path d="M22 7L25 10L15 20L12 17L22 7Z" fill="#FEF08A" fillOpacity="0.7" />
          <path d="M7 15L17 25L15 27L5 17L7 15Z" fill="#F59E0B" />
          <rect x="4" y="24" width="5" height="4" rx="1" transform="rotate(-45 4 24)" fill="#CBD5E1" />
        </>
      )}
      {shape === 'axe' && (
        <>
          <path d="M8 26L23 7" stroke="#A16207" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M16 7C21 6 26 9 27 15C22 16 18 14 15 11L16 7Z" fill={color} />
          <path d="M13 10C10 11 8 14 9 18C12 17 14 15 15 13L13 10Z" fill={color} fillOpacity="0.8" />
        </>
      )}
      {shape === 'hammer' && (
        <>
          <path d="M8 26L21 11" stroke="#A16207" strokeWidth="3.2" strokeLinecap="round" />
          <rect
            x="14"
            y="5"
            width="13"
            height="9"
            rx="2"
            transform="rotate(35 14 5)"
            fill={color}
          />
        </>
      )}
      {shape === 'halberd' && (
        <>
          <path d="M7 27L25 5" stroke="#94A3B8" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M25 4L27 10L21 9L25 4Z" fill="#F8FAFC" />
          <path d="M17 9C22 10 25 14 24 19C20 18 17 15 17 9Z" fill={color} />
        </>
      )}
      {shape === 'flail' && (
        <>
          <path d="M7 26L15 17" stroke="#A16207" strokeWidth="3" strokeLinecap="round" />
          <path d="M15 17L21 12" stroke="#CBD5E1" strokeWidth="2" strokeDasharray="2 2" />
          <circle cx="22" cy="11" r="6" fill={color} />
          <circle cx="22" cy="11" r="2.2" fill="#FEF08A" />
        </>
      )}
      {shape === 'shield' && (
        <>
          <path
            d="M16 4L26 8V16C26 22 21.5 26.5 16 28C10.5 26.5 6 22 6 16V8L16 4Z"
            fill={color}
            fillOpacity="0.9"
          />
          <path
            d="M16 8L22 10.5V16C22 19.8 19.3 22.8 16 24C12.7 22.8 10 19.8 10 16V10.5L16 8Z"
            fill="#0F172A"
            fillOpacity="0.45"
          />
          <circle cx="16" cy="16" r="2.6" fill="#FDE68A" />
        </>
      )}
      {shape === 'bow' && (
        <>
          <path d="M11 5C21 9 21 23 11 27" stroke={color} strokeWidth="3.2" strokeLinecap="round" />
          <path d="M11 6V26" stroke="#E2E8F0" strokeWidth="1.4" />
          <path d="M7 16H24M21 13L25 16L21 19" stroke="#FDE68A" strokeWidth="2" strokeLinecap="round" />
        </>
      )}
      {shape === 'crossbow' && (
        <>
          <path d="M6 12C12 6 20 6 26 12" stroke={color} strokeWidth="3.2" strokeLinecap="round" />
          <path d="M16 8V26" stroke="#A16207" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M7 12L16 17L25 12" stroke="#E2E8F0" strokeWidth="1.4" />
        </>
      )}
      {shape === 'daggers' && (
        <>
          <path d="M9 6L15 19L11 21L7 8L9 6Z" fill={color} />
          <path d="M23 6L25 8L21 21L17 19L23 6Z" fill={color} />
          <path d="M10 21L12 26M22 21L20 26" stroke="#F59E0B" strokeWidth="2.6" strokeLinecap="round" />
        </>
      )}
      {shape === 'wand' && (
        <>
          <path d="M7 26L21 12" stroke="#92400E" strokeWidth="3" strokeLinecap="round" />
          <polygon points="23,4 25,9 30,10 25,12 23,17 21,12 16,10 21,9" fill={color} />
        </>
      )}
      {shape === 'staff' && (
        <>
          <path d="M9 27L22 10" stroke="#78350F" strokeWidth="3.2" strokeLinecap="round" />
          <polygon points="23,3 28,9 23,15 18,9" fill={color} />
          <polygon points="23,6 25.5,9 23,12 20.5,9" fill="#FEF08A" />
        </>
      )}
      {shape === 'grimoire' && (
        <>
          <rect x="7" y="5" width="18" height="22" rx="2.5" fill={color} />
          <rect x="10" y="8" width="12" height="16" rx="1" fill="#0F172A" fillOpacity="0.45" />
          <polygon points="16,11 19,16 16,21 13,16" fill="#FDE68A" />
        </>
      )}
      {shape === 'scepter' && (
        <>
          <path d="M10 27L19 14" stroke={color} strokeWidth="3" strokeLinecap="round" />
          <circle cx="21" cy="10" r="6" stroke={color} strokeWidth="2.6" />
          <circle cx="21" cy="10" r="2.5" fill="#FEF08A" />
        </>
      )}
      {shape === 'ring' && (
        <>
          <circle cx="16" cy="18" r="8" stroke={color} strokeWidth="3.2" />
          <polygon points="16,5 21,10 16,14 11,10" fill="#FEF08A" />
        </>
      )}
      {shape === 'clasp' && (
        <>
          <polygon points="16,4 27,16 16,28 5,16" fill={color} />
          <polygon points="16,10 21,16 16,22 11,16" fill="#0F172A" fillOpacity="0.55" />
          <circle cx="16" cy="16" r="2.5" fill="#FDE68A" />
        </>
      )}
      {shape === 'amulet' && (
        <>
          <path d="M10 6C10 12 22 12 22 6" stroke="#CBD5E1" strokeWidth="2" fill="none" />
          <path d="M16 11L21 17L16 27L11 17L16 11Z" fill={color} />
          <circle cx="16" cy="17" r="2.2" fill="#FEF08A" />
        </>
      )}
      {shape === 'gem' && (
        <>
          <polygon points="16,3 26,12 21,28 11,28 6,12" fill={color} />
          <polygon points="16,7 22,13 18,24 14,24 10,13" fill="#FEF08A" fillOpacity="0.6" />
        </>
      )}
    </svg>
  );
}

export function LootVaultModal({
  items,
  gold,
  wave,
  monsters,
  initialEquipTargetMonsterId = null,
  onSellItem,
  onQuickSell,
  onEquipItem,
  onClose,
}: LootVaultModalProps) {
  const [filter, setFilter] = useState<VaultFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    const sorted = sortLootVault(items);
    return sorted[0]?.id ?? null;
  });
  const [confirmHighRankSell, setConfirmHighRankSell] = useState(false);
  const [showEquipPicker, setShowEquipPicker] = useState<boolean>(
    Boolean(initialEquipTargetMonsterId),
  );

  const deal = useMemo(() => getBlackMarketDeal(wave), [wave]);

  const sortedFilteredItems = useMemo(() => {
    const filtered = items.filter((it) => {
      if (filter === 'weapons') return it.slotGroup === 'weapon';
      if (filter === 'items') return it.slotGroup === 'item';
      if (filter === 'high') return getRankIndex(it.rank) >= 3; // B, A, S
      return true;
    });
    return sortLootVault(filtered);
  }, [items, filter]);

  // Keep selection valid after selling/equipping/filtering
  const selectedItem = useMemo(() => {
    if (sortedFilteredItems.length === 0) return null;
    return sortedFilteredItems.find((it) => it.id === selectedId) ?? sortedFilteredItems[0];
  }, [sortedFilteredItems, selectedId]);

  useEffect(() => {
    setConfirmHighRankSell(false);
  }, [selectedItem?.id]);

  // Quick-Sell previews (strictly E and E+D — NEVER C, B, A, or S!)
  const quickSellStats = useMemo(() => {
    let eCount = 0;
    let eGold = 0;
    let edCount = 0;
    let edGold = 0;
    for (const it of items) {
      if (it.rank === 'E') {
        const val = computeLootSellValue(it, deal);
        eCount += 1;
        eGold += val;
        edCount += 1;
        edGold += val;
      } else if (it.rank === 'D') {
        const val = computeLootSellValue(it, deal);
        edCount += 1;
        edGold += val;
      }
    }
    return { eCount, eGold, edCount, edGold };
  }, [items, deal]);

  // Order monsters so initialEquipTargetMonsterId sits right at the top
  const orderedMonsters = useMemo(() => {
    return [...monsters].sort((a, b) => {
      if (initialEquipTargetMonsterId) {
        if (a.id === initialEquipTargetMonsterId) return -1;
        if (b.id === initialEquipTargetMonsterId) return 1;
      }
      return b.might - a.might;
    });
  }, [monsters, initialEquipTargetMonsterId]);

  const selectedSellValue = selectedItem ? computeLootSellValue(selectedItem, deal) : 0;
  const selectedIsHighRank =
    selectedItem !== null && (selectedItem.rank === 'A' || selectedItem.rank === 'S');
  const selectedSpec = selectedItem ? getLootRankSpec(selectedItem.rank) : null;
  const selectedTpl = selectedItem ? getLootTemplate(selectedItem.templateId) : null;
  const selectedStatLines = selectedItem ? formatLootStatLines(selectedItem) : [];

  const handleSellClick = () => {
    if (!selectedItem) return;
    if (selectedIsHighRank && !confirmHighRankSell) {
      dungeonAudio.playStoneClick();
      setConfirmHighRankSell(true);
      return;
    }
    setConfirmHighRankSell(false);
    onSellItem(selectedItem.id);
  };

  return (
    <div
      data-testid="loot-vault-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-3 sm:p-5 select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Loot Vault and Black Market"
    >
      <div className="relative flex flex-col w-full max-w-5xl max-h-[90vh] rounded-2xl border-2 border-[#F59E0B]/45 bg-[#12141E] shadow-[0_24px_70px_rgba(0,0,0,0.88)] overflow-hidden text-[#F4F0FA]">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 bg-[#171A26] border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#F59E0B]/20 border border-[#F59E0B]/50 flex items-center justify-center shrink-0">
              <Package className="w-5 h-5 text-[#FBBF24]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-sm sm:text-base font-extrabold tracking-wider text-white truncate">
                  LOOT VAULT &amp; BLACK MARKET
                </h2>
                <span className="px-2 py-0.5 rounded-md bg-white/8 border border-white/15 text-[10px] font-bold text-[#CBD5E1]">
                  {items.length} STORED
                </span>
              </div>
              <p className="text-[11px] text-[#94A3B8] truncate">
                {initialEquipTargetMonsterId
                  ? 'Select a weapon or relic to equip onto your monster'
                  : 'Equip E–S spoils to empower monsters or trade for Dungeon Gold'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1F1A14] border border-[#F59E0B]/45">
              <Coins className="w-4 h-4 text-[#FBBF24]" />
              <span className="text-xs sm:text-sm font-black tabular-nums text-[#FDE68A]">
                {gold.toLocaleString()} G
              </span>
            </div>
            <button
              type="button"
              data-testid="vault-close-btn"
              onClick={() => {
                dungeonAudio.playStoneClick();
                onClose();
              }}
              className="w-9 h-9 rounded-xl bg-[#222638] hover:bg-[#2C3147] border border-white/15 flex items-center justify-center text-[#CBD5E1] hover:text-white cursor-pointer transition-colors"
              aria-label="Close Loot Vault"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Rotating Black Market Featured Deal Banner */}
        <div
          data-testid="black-market-banner"
          className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-2 bg-[#231910] border-b border-[#F59E0B]/35 shrink-0"
        >
          <div className="flex items-center gap-2 text-xs font-extrabold tracking-wide text-[#FDE68A]">
            <Flame className="w-4 h-4 text-[#F97316] shrink-0" />
            <span>
              BLACK MARKET DEMAND:{' '}
              <span className="text-[#FBBF24] underline decoration-[#F59E0B]/60 underline-offset-2">
                {deal.categoryLabel}
              </span>{' '}
              PAY{' '}
              <span className="px-1.5 py-0.5 rounded bg-[#F59E0B]/25 border border-[#F59E0B]/50 text-[#FEF08A]">
                +{deal.bonusPct}% GOLD!
              </span>
            </span>
          </div>
          <div className="flex items-center gap-2 text-[10px] font-bold text-[#FDBA74]">
            <span>Rotates in {deal.wavesRemaining} Wave{deal.wavesRemaining > 1 ? 's' : ''}</span>
            <span className="opacity-45">•</span>
            <span className="text-[#E9D5FF]">Light/Dark Infused = 2× GOLD</span>
          </div>
        </div>

        {/* Filter Tabs + Safe Quick-Sell Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-2.5 bg-[#151824] border-b border-white/10 shrink-0">
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'ALL' },
                { id: 'weapons', label: 'WEAPONS' },
                { id: 'items', label: 'ITEMS' },
                { id: 'high', label: 'B–S RARE' },
              ] as const
            ).map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`vault-filter-${tab.id}`}
                  onClick={() => {
                    dungeonAudio.playStoneClick();
                    setFilter(tab.id);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-extrabold tracking-wider transition-all cursor-pointer ${
                    active
                      ? 'bg-[#8B5CF6] text-white border border-[#C4B5FD]/60 shadow-[0_0_12px_rgba(139,92,246,0.4)]'
                      : 'bg-[#1D2132] text-[#94A3B8] hover:text-white border border-white/10'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="vault-quicksell-e"
              disabled={quickSellStats.eCount === 0}
              onClick={() => onQuickSell('E')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold tracking-wide border transition-all ${
                quickSellStats.eCount > 0
                  ? 'bg-[#262A3A] hover:bg-[#31364A] border-[#9CA3AF]/50 text-[#E5E7EB] cursor-pointer active:scale-95'
                  : 'bg-[#1A1D29] border-white/10 text-[#64748B] opacity-40 cursor-not-allowed'
              }`}
              title="Safely sell all Rank E gear. Never sells Rank C–S."
            >
              <Trash2 className="w-3.5 h-3.5 text-[#9CA3AF]" />
              <span>
                SELL ALL E ({quickSellStats.eCount > 0 ? `+${quickSellStats.eGold} G` : '0'})
              </span>
            </button>

            <button
              type="button"
              data-testid="vault-quicksell-ed"
              disabled={quickSellStats.edCount === 0}
              onClick={() => onQuickSell('ED')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold tracking-wide border transition-all ${
                quickSellStats.edCount > 0
                  ? 'bg-[#172820] hover:bg-[#1E362A] border-[#4ADE80]/50 text-[#BBF7D0] cursor-pointer active:scale-95'
                  : 'bg-[#1A1D29] border-white/10 text-[#64748B] opacity-40 cursor-not-allowed'
              }`}
              title="Safely sell all Rank E & D gear. Never touches Rank C–S."
            >
              <Coins className="w-3.5 h-3.5 text-[#4ADE80]" />
              <span>
                SELL E &amp; D ({quickSellStats.edCount > 0 ? `+${quickSellStats.edGold} G` : '0'})
              </span>
            </button>
          </div>
        </div>

        {/* Main Split Content: Left 58% Grid | Right 42% Inspector */}
        <div className="grid grid-cols-1 md:grid-cols-[58%_42%] flex-1 min-h-0 overflow-hidden">
          {/* LEFT: Scrollable Gear Grid */}
          <div
            data-testid="vault-item-grid"
            className="overflow-y-auto p-3.5 sm:p-4 border-b md:border-b-0 md:border-r border-white/10"
          >
            {sortedFilteredItems.length === 0 ? (
              <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center px-6 py-10 rounded-xl border border-dashed border-white/15 bg-[#161925]">
                <Package className="w-10 h-10 text-[#64748B] mb-2.5" />
                <p className="text-sm font-bold text-[#CBD5E1]">
                  {items.length === 0 ? 'Your Loot Vault is Empty' : 'No Matching Gear in This Filter'}
                </p>
                <p className="text-xs text-[#94A3B8] mt-1 max-w-xs">
                  {items.length === 0
                    ? 'Defeat Adventurers during Raids to drop physical 3D E–S weapons & relics onto the cavern floor!'
                    : 'Switch back to ALL to view your full stored arsenal.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {sortedFilteredItems.map((it) => {
                  const spec = getLootRankSpec(it.rank);
                  const tpl = getLootTemplate(it.templateId);
                  const hot = isBlackMarketHot(it, deal);
                  const sellVal = computeLootSellValue(it, deal);
                  const isSel = selectedItem?.id === it.id;

                  return (
                    <button
                      key={it.id}
                      type="button"
                      data-testid={`vault-item-card-${it.id}`}
                      onClick={() => {
                        dungeonAudio.playStoneClick();
                        setSelectedId(it.id);
                      }}
                      style={{
                        borderColor: isSel ? spec.hex : `${spec.hex}66`,
                        boxShadow: isSel ? `0 0 18px ${spec.hex}44` : undefined,
                      }}
                      className={`relative flex flex-col justify-between text-left p-2.5 rounded-xl border-2 transition-all cursor-pointer ${
                        isSel ? 'bg-[#1E2235]' : 'bg-[#171A27] hover:bg-[#1C2031]'
                      }`}
                    >
                      {/* Top badges row */}
                      <div className="flex items-start justify-between gap-1 mb-1.5">
                        <span
                          style={{
                            backgroundColor: `${spec.hex}24`,
                            borderColor: `${spec.hex}88`,
                            color: spec.hex,
                          }}
                          className="font-rank inline-flex items-center justify-center min-w-[24px] h-5 px-1.5 rounded-md border text-[11px] leading-none"
                        >
                          {it.rank}
                        </span>
                        <div className="flex flex-col items-end gap-0.5">
                          {hot && (
                            <span className="px-1.5 py-0.5 rounded bg-[#F59E0B]/25 border border-[#F59E0B]/60 text-[9px] font-black text-[#FDE68A] leading-none">
                              +50% HOT!
                            </span>
                          )}
                          {it.infusedRare && (
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-black leading-none border ${
                                it.infusedRare === 'light'
                                  ? 'bg-[#FEF08A]/20 border-[#FEF08A]/60 text-[#FEF08A]'
                                  : 'bg-[#7C3AED]/30 border-[#C084FC]/60 text-[#E9D5FF]'
                              }`}
                            >
                              {it.infusedRare === 'light' ? 'LIGHT 2×' : 'DARK 2×'}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Glyph + Name */}
                      <div className="flex items-center gap-2 my-1">
                        <div
                          style={{ backgroundColor: `${spec.hex}18` }}
                          className="w-10 h-10 rounded-lg border border-white/10 flex items-center justify-center shrink-0"
                        >
                          <LootGlyphSvg shape={tpl.visualShape} color={spec.hex} size={26} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-extrabold text-white leading-tight break-words">
                            {it.name}
                          </div>
                          <div className="text-[10px] text-[#94A3B8] mt-0.5">
                            +{it.mightBonus} Might
                          </div>
                        </div>
                      </div>

                      {/* Bottom Sell Gold */}
                      <div className="mt-2 pt-1.5 border-t border-white/8 flex items-center justify-between text-[10px] font-bold">
                        <span className="uppercase tracking-wider text-[#94A3B8]">
                          {it.slotGroup}
                        </span>
                        <span className="flex items-center gap-1 text-[#FBBF24] tabular-nums">
                          <Coins className="w-3 h-3" />
                          {sellVal} G
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* RIGHT: Selected Item Inspector & Equip Picker */}
          <div
            data-testid="vault-inspector-pane"
            className="overflow-y-auto p-3.5 sm:p-4 bg-[#141723] flex flex-col gap-3"
          >
            {selectedItem && selectedSpec && selectedTpl ? (
              <>
                {/* Item Header Card */}
                <div
                  style={{ borderColor: `${selectedSpec.hex}88` }}
                  className="p-3.5 rounded-xl bg-[#1A1E2E] border-2"
                >
                  <div className="flex items-start gap-3">
                    <div
                      style={{
                        backgroundColor: `${selectedSpec.hex}20`,
                        borderColor: `${selectedSpec.hex}77`,
                      }}
                      className="w-14 h-14 rounded-xl border flex items-center justify-center shrink-0"
                    >
                      <LootGlyphSvg
                        shape={selectedTpl.visualShape}
                        color={selectedSpec.hex}
                        size={38}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <span
                          style={{
                            backgroundColor: `${selectedSpec.hex}26`,
                            borderColor: `${selectedSpec.hex}99`,
                            color: selectedSpec.hex,
                          }}
                          className="font-rank px-2 py-0.5 rounded-md border text-xs leading-none"
                        >
                          RANK {selectedItem.rank}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-white/8 text-[10px] font-bold uppercase tracking-wider text-[#CBD5E1]">
                          {selectedItem.slotGroup}
                        </span>
                        {isBlackMarketHot(selectedItem, deal) && (
                          <span className="px-2 py-0.5 rounded-md bg-[#F59E0B]/25 border border-[#F59E0B]/60 text-[10px] font-black text-[#FDE68A]">
                            +50% HOT!
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm sm:text-base font-black text-white leading-snug">
                        {selectedItem.name}
                      </h3>
                      <p className="text-[11px] text-[#94A3B8] mt-0.5">
                        {selectedSpec.auraDescription}
                      </p>
                    </div>
                  </div>

                  {/* Full Stat Readout */}
                  <div className="mt-3 pt-2.5 border-t border-white/10 space-y-1.5">
                    {selectedStatLines.map((line, i) => (
                      <div
                        key={i}
                        className="flex items-center gap-1.5 text-xs font-bold text-[#34D399]"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
                        <span>{line}</span>
                      </div>
                    ))}
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#FDE68A]">
                      <Shield className="w-3.5 h-3.5 text-[#FBBF24] shrink-0" />
                      <span>+{selectedItem.mightBonus} Monster Might</span>
                    </div>
                    {selectedItem.elementId && (
                      <div className="flex items-center gap-1.5 text-xs font-bold text-[#E9D5FF]">
                        <Flame className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          Elemental Infusion:{' '}
                          {getElementById(selectedItem.elementId)?.name ?? selectedItem.elementId}
                          {selectedItem.infusedRare ? ' (2× Sell Value!)' : ''}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Action Buttons: SELL + EQUIP TO MONSTER */}
                <div className="space-y-2">
                  {confirmHighRankSell ? (
                    <div className="p-2.5 rounded-xl bg-[#3A1619] border border-[#EF4444]/60 space-y-2">
                      <p className="text-xs font-bold text-[#FECACA] text-center">
                        Permanently sell Rank{' '}
                        <span className="font-rank text-[#FDE68A]">{selectedItem.rank}</span>{' '}
                        {selectedItem.name} for +{selectedSellValue} G?
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmHighRankSell(false)}
                          className="py-2 rounded-lg bg-[#23273A] hover:bg-[#2F344C] text-xs font-extrabold text-[#CBD5E1] cursor-pointer"
                        >
                          CANCEL
                        </button>
                        <button
                          type="button"
                          data-testid="vault-confirm-sell-btn"
                          onClick={handleSellClick}
                          className="py-2 rounded-lg bg-[#DC2626] hover:bg-[#EF4444] text-xs font-extrabold text-white cursor-pointer"
                        >
                          CONFIRM SELL
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        data-testid="vault-sell-btn"
                        onClick={handleSellClick}
                        className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#2B2214] hover:bg-[#3A2D19] border border-[#F59E0B]/55 text-xs font-extrabold text-[#FDE68A] cursor-pointer active:scale-95 transition-all"
                      >
                        <Coins className="w-4 h-4 text-[#FBBF24]" />
                        <span>SELL (+{selectedSellValue} G)</span>
                      </button>

                      <button
                        type="button"
                        data-testid="vault-equip-toggle-btn"
                        disabled={monsters.length === 0}
                        onClick={() => {
                          dungeonAudio.playStoneClick();
                          setShowEquipPicker((prev) => !prev);
                        }}
                        className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border text-xs font-extrabold transition-all ${
                          monsters.length > 0
                            ? 'bg-[#6D28D9] hover:bg-[#7C3AED] border-[#C4B5FD]/60 text-white cursor-pointer active:scale-95'
                            : 'bg-[#1D2030] border-white/10 text-[#64748B] opacity-50 cursor-not-allowed'
                        }`}
                      >
                        <Swords className="w-4 h-4" />
                        <span>{showEquipPicker ? 'HIDE MONSTERS' : 'EQUIP TO MONSTER'}</span>
                      </button>
                    </div>
                  )}

                  {/* High-Stakes Permadeath Warning */}
                  <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-[#27161B] border border-[#F43F5E]/30 text-[10px] leading-snug text-[#FDA4AF]">
                    <AlertTriangle className="w-3.5 h-3.5 text-[#FB7185] shrink-0 mt-0.5" />
                    <span>
                      <strong>High Stakes:</strong> Equipped gear empowers your monster in 3D, but
                      is <strong>permanently lost</strong> if that monster dies in a Raid. Use{' '}
                      <strong>Recall</strong> to keep both alive!
                    </span>
                  </div>
                </div>

                {/* Inline Monster Equip Picker */}
                {showEquipPicker && (
                  <div
                    data-testid="vault-monster-picker"
                    className="rounded-xl bg-[#181C2B] border border-[#8B5CF6]/45 p-2.5 space-y-1.5"
                  >
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#C4B5FD] px-1">
                      Choose Wielder ({orderedMonsters.length})
                    </div>
                    {orderedMonsters.length === 0 ? (
                      <p className="text-xs text-[#94A3B8] px-1 py-2">
                        Summon a monster from the Dungeon Shop first!
                      </p>
                    ) : (
                      <div className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
                        {orderedMonsters.map((m) => {
                          const isTargeted = m.id === initialEquipTargetMonsterId;
                          return (
                            <div
                              key={m.id}
                              className={`flex items-center justify-between gap-2 p-2 rounded-lg border ${
                                isTargeted
                                  ? 'bg-[#261D42] border-[#A855F7]/70'
                                  : 'bg-[#131622] border-white/10'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-xs font-extrabold text-white truncate">
                                    {m.name}
                                  </span>
                                  <span className="text-[10px] font-bold text-[#94A3B8]">
                                    Lv {m.level}
                                  </span>
                                </div>
                                <div className="text-[10px] text-[#94A3B8] truncate">
                                  {m.equippedItem ? (
                                    <span className="text-[#FDE68A]">
                                      Swaps {m.equippedItem.name} → Vault
                                    </span>
                                  ) : (
                                    <span>Empty Gear Slot • {m.might} Might</span>
                                  )}
                                </div>
                              </div>
                              <button
                                type="button"
                                data-testid={`vault-equip-monster-${m.id}`}
                                onClick={() => onEquipItem(selectedItem.id, m.id)}
                                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#10B981] hover:bg-[#059669] text-[#052E16] text-[11px] font-black cursor-pointer active:scale-95 shrink-0"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>EQUIP</span>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-[#94A3B8]">
                <Swords className="w-9 h-9 text-[#475569] mb-2" />
                <p className="text-xs font-bold text-[#CBD5E1]">Select an item to inspect</p>
                <p className="text-[11px] mt-1">
                  View full stats, Black Market bonuses, and equip weapons to your dungeon roster.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
