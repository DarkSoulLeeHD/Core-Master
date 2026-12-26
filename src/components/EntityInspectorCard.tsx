import { useState } from 'react';
import {
  computeRefundAmount,
  type PlacedMonster,
  type PlacedStructure,
} from '../game/dungeonState';
import {
  getElementById,
  getPersonalityById,
  getTrapCatalogItem,
  getWallCatalogItem,
  type DungeonRank,
  type TrapItemId,
  type WallItemId,
} from '../game/shopCatalog';
import {
  ELEMENTAL_INFUSION_COST,
  EVOLUTION_TREES,
  canInfuseMonsterElement,
  evaluateMonsterEvolution,
} from '../game/evolutionCatalog';
import {
  computeMonsterEffectiveStats,
  formatLootStatLines,
  getLootRankSpec,
} from '../game/lootCatalog';
import type { CapturedPrisoner } from '../game/progressionEngine';

interface MonsterInspectorCardProps {
  monster: PlacedMonster;
  structures: PlacedStructure[];
  allMonsters: PlacedMonster[];
  vaultItemCount: number;
  dungeonRank: DungeonRank;
  gold: number;
  raidMode?: boolean;
  recallCooldown?: number;
  onRecall?: (monsterId: string) => void;
  onOpenEquipVault: (monsterId: string) => void;
  onUnequipGear: (monsterId: string) => void;
  onOpenEvolution: (monster: PlacedMonster) => void;
  onInfuseElement: (monster: PlacedMonster) => void;
  onRelocate: (monster: PlacedMonster) => void;
  onDismiss: (monster: PlacedMonster) => void;
  onClose: () => void;
}

export function MonsterInspectorCard({
  monster,
  structures,
  allMonsters,
  vaultItemCount,
  dungeonRank,
  gold,
  raidMode = false,
  recallCooldown = 0,
  onRecall,
  onOpenEquipVault,
  onUnequipGear,
  onOpenEvolution,
  onInfuseElement,
  onRelocate,
  onDismiss,
  onClose,
}: MonsterInspectorCardProps) {
  const [confirmDismiss, setConfirmDismiss] = useState(false);
  const [confirmInfuse, setConfirmInfuse] = useState(false);
  const personality = getPersonalityById(monster.personalityId);
  const element = getElementById(monster.elementId);
  const dismissRefund = computeRefundAmount(monster.cost, 0.75);
  const xpPct = Math.max(
    0,
    Math.min(100, Math.round(((monster.xp ?? 0) / Math.max(1, monster.xpToNext || 35)) * 100)),
  );
  const recallReady = recallCooldown <= 0.05;
  const evo = evaluateMonsterEvolution(monster, dungeonRank, gold);
  const tree = EVOLUTION_TREES[monster.monsterId];
  const canInfuse = canInfuseMonsterElement(monster, dungeonRank);
  const canAffordInfuse = gold >= ELEMENTAL_INFUSION_COST;
  const eff = computeMonsterEffectiveStats(monster, structures, { allMonsters });
  const eq = monster.equippedItem ?? null;
  const eqSpec = eq ? getLootRankSpec(eq.rank) : null;
  const eqStatLines = eq ? formatLootStatLines(eq) : [];

  return (
    <aside
      role="dialog"
      aria-label={`${monster.name} Inspector`}
      data-testid="monster-inspector-card"
      className="fixed right-[2.5%] top-[13%] z-30 w-[316px] sm:w-[356px] max-h-[68vh] overflow-y-auto rounded-2xl bg-[#151722]/96 border-2 border-[#C89B3C] shadow-[0_20px_54px_rgba(0,0,0,0.88),0_0_28px_rgba(139,92,246,0.24)] animate-modal-pop select-none"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 px-4 py-3 border-b border-[#292D3F] bg-[#141620]">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-display font-extrabold text-sm tracking-[0.08em] text-[#F4F1EA]">
              {monster.name}
            </h3>
            <span className="px-1.5 py-0.5 rounded bg-[#222536] border border-[#8B5CF6]/70 font-mono-num font-bold text-[10px] text-[#E879F9]">
              STAGE {monster.stage} • LV {monster.level}
            </span>
          </div>
          <div className="mt-0.5 font-mono-num text-[11px] font-bold text-[#FBBF24]">
            Might:{' '}
            {eff.gearMightBonus > 0 ? (
              <span className="text-[#10B981]">
                {eff.effectiveMight} (+{eff.gearMightBonus})
              </span>
            ) : (
              <span>{eff.effectiveMight}</span>
            )}{' '}
            • Tile (Col {monster.col}, Row {monster.row})
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Monster Inspector"
          className="btn-squish w-7 h-7 rounded-lg bg-[#222536] hover:bg-[#EF4444] border border-[#3C4257] text-[#F4F1EA] text-xs font-bold flex items-center justify-center cursor-pointer shrink-0"
        >
          ✕
        </button>
      </div>

      {/* Trait Strip: Personality + Element */}
      <div className="px-4 pt-3 flex flex-wrap gap-1.5">
        <span
          style={{ borderColor: personality.badgeHex, color: personality.badgeHex }}
          className="px-2 py-0.5 rounded-md bg-[#1D2030] border font-mono-num font-bold text-[10px] uppercase tracking-wider"
        >
          {personality.name} • {personality.traitLabel}
        </span>
        {element && (
          <span
            style={{ borderColor: element.glowHex, color: element.glowHex }}
            className="px-2 py-0.5 rounded-md bg-[#1D2030] border font-mono-num font-bold text-[10px] uppercase tracking-wider"
          >
            {element.name} Element
          </span>
        )}
      </div>

      {/* Step 6: Active Buffs & Auras Strip */}
      {eff.activeBuffs.length > 0 && (
        <div
          data-testid="inspector-active-buffs"
          className="px-4 pt-2.5 space-y-1"
        >
          <div className="font-mono-num text-[9px] font-extrabold tracking-[0.14em] text-[#9CA3AF] uppercase">
            ACTIVE BUFFS &amp; AURAS
          </div>
          <div className="flex flex-wrap gap-1.5">
            {eff.activeBuffs.map((b) => (
              <span
                key={b.id}
                style={{
                  borderColor: `${b.colorHex}88`,
                  backgroundColor: `${b.colorHex}1A`,
                  color: b.colorHex,
                }}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold"
              >
                <span>{b.icon}</span>
                <span className="text-[#F4F1EA]">{b.label}</span>
                <span className="opacity-90">({b.detail})</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Live XP Progress Bar */}
      <div className="px-4 pt-2.5">
        <div className="flex items-center justify-between text-[10px] font-mono-num mb-1">
          <span className="text-[#9CA3AF]">EXPERIENCE</span>
          <span className="text-[#E879F9] font-bold">
            {monster.xp ?? 0} / {monster.xpToNext || 35} XP
          </span>
        </div>
        <div className="w-full h-1.5 rounded-full bg-[#0E1018] border border-[#292D3F] overflow-hidden">
          <div style={{ width: `${xpPct}%` }} className="h-full bg-[#A855F7] rounded-full" />
        </div>
      </div>

      {/* Stat Grid with Emerald Boosted Breakdown */}
      <div className="px-4 py-3 grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-lg bg-[#222536] border border-[#292D3F] px-2.5 py-1.5 flex items-center justify-between gap-1">
          <span className="text-[#9CA3AF]">HP</span>
          {eff.effectiveMaxHp > eff.baseMaxHp ? (
            <span className="font-mono-num font-bold text-[#10B981] text-[11px]">
              {eff.baseMaxHp}→{eff.effectiveMaxHp}
            </span>
          ) : (
            <span className="font-mono-num font-bold text-[#10B981]">
              {Math.ceil(monster.hp)}/{monster.maxHp}
            </span>
          )}
        </div>
        <div className="rounded-lg bg-[#222536] border border-[#292D3F] px-2.5 py-1.5 flex items-center justify-between gap-1">
          <span className="text-[#9CA3AF]">DMG</span>
          {eff.effectiveDmg > eff.baseDmg ? (
            <span className="font-mono-num font-bold text-[#10B981] text-[11px]">
              {eff.baseDmg}→{eff.effectiveDmg}
            </span>
          ) : (
            <span className="font-mono-num font-bold text-[#F4F1EA]">{monster.dmg}</span>
          )}
        </div>
        <div className="rounded-lg bg-[#222536] border border-[#292D3F] px-2.5 py-1.5 flex items-center justify-between gap-1">
          <span className="text-[#9CA3AF]">ATK SPD</span>
          {eff.effectiveAtkSpd > eff.baseAtkSpd ? (
            <span className="font-mono-num font-bold text-[#10B981] text-[11px]">
              {eff.baseAtkSpd}→{eff.effectiveAtkSpd}/s
            </span>
          ) : (
            <span className="font-mono-num font-bold text-[#FBBF24]">
              {monster.atkSpd}/s
            </span>
          )}
        </div>
        <div className="rounded-lg bg-[#222536] border border-[#292D3F] px-2.5 py-1.5 flex items-center justify-between gap-1">
          <span className="text-[#9CA3AF]">RANGE</span>
          {eff.effectiveRange > eff.baseRange ? (
            <span className="font-mono-num font-bold text-[#10B981] text-[11px]">
              {eff.baseRange}→{eff.effectiveRange}
            </span>
          ) : (
            <span className="font-mono-num font-bold text-[#38BDF8]">{monster.range}</span>
          )}
        </div>
      </div>

      {/* Step 6: Interactive Equipped Gear Slot */}
      <div data-testid="inspector-gear-slot" className="px-4 pb-3">
        <div className="font-mono-num text-[9px] font-extrabold tracking-[0.14em] text-[#9CA3AF] uppercase mb-1.5">
          EQUIPPED GEAR (HIGH STAKES)
        </div>
        {eq && eqSpec ? (
          <div
            style={{ borderColor: `${eqSpec.hex}99`, backgroundColor: `${eqSpec.hex}14` }}
            className="rounded-xl border-2 px-3 py-2 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  style={{
                    backgroundColor: `${eqSpec.hex}2A`,
                    borderColor: `${eqSpec.hex}99`,
                    color: eqSpec.hex,
                  }}
                  className="font-rank inline-flex items-center justify-center min-w-[22px] h-5 px-1.5 rounded border text-[11px] leading-none shrink-0"
                >
                  {eq.rank}
                </span>
                <span className="text-xs font-extrabold text-white truncate">{eq.name}</span>
              </div>
              <span className="font-mono-num text-[10px] font-bold text-[#10B981] shrink-0">
                +{eq.mightBonus} Might
              </span>
            </div>
            {eqStatLines.length > 0 && (
              <div className="text-[10px] text-[#A7F3D0] leading-snug">
                {eqStatLines.slice(0, 2).join(' • ')}
              </div>
            )}
            {!raidMode && (
              <div className="flex items-center gap-1.5 pt-1">
                <button
                  type="button"
                  data-testid="inspector-swap-gear-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onOpenEquipVault(monster.id);
                  }}
                  className="btn-squish flex-1 py-1 rounded-lg bg-[#222536] hover:bg-[#2F354F] border border-[#C89B3C]/70 text-[10px] font-display font-bold tracking-wider text-[#FDE68A] cursor-pointer"
                >
                  SWAP GEAR
                </button>
                <button
                  type="button"
                  data-testid="inspector-unequip-gear-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onUnequipGear(monster.id);
                  }}
                  className="btn-squish px-3 py-1 rounded-lg bg-[#1E2232] hover:bg-[#2A2F45] border border-white/20 text-[10px] font-display font-bold tracking-wider text-[#CBD5E1] cursor-pointer"
                >
                  UNEQUIP
                </button>
              </div>
            )}
          </div>
        ) : !raidMode ? (
          <button
            type="button"
            data-testid="inspector-equip-gear-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenEquipVault(monster.id);
            }}
            className="btn-squish w-full flex items-center justify-between px-3 py-2 rounded-xl border border-dashed border-[#F59E0B]/60 bg-[#1B1820] hover:bg-[#251F24] text-xs font-extrabold text-[#FDE68A] cursor-pointer transition-colors"
          >
            <span>+ EQUIP WEAPON OR RELIC</span>
            <span className="px-2 py-0.5 rounded-md bg-[#F59E0B]/20 border border-[#F59E0B]/50 font-mono-num text-[10px] text-[#FBBF24]">
              VAULT ({vaultItemCount})
            </span>
          </button>
        ) : (
          <div className="rounded-lg border border-dashed border-white/15 bg-[#141620] px-3 py-1.5 text-[10px] text-[#6B7280]">
            No gear equipped
          </div>
        )}
      </div>

      {/* Step 5: Evolution Tree Progress, Dark Thrall Profile & Rank A Elemental Infusion */}
      {!raidMode && (
        <div className="px-4 pb-3 space-y-2 text-[11px]">
          {monster.isThrall && monster.thrallProfile ? (
            <div className="rounded-lg bg-[#1A132B] border border-[#E879F9]/60 px-2.5 py-2 space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-display font-extrabold text-[10px] tracking-wider text-[#E879F9]">
                  ✦ SHADOW-TOUCHED DARK THRALL
                </span>
                <span className="font-mono-num font-bold text-[10px] text-[#FACC15]">
                  RANK <span className="font-rank">{monster.thrallProfile.rank}</span>{' '}
                  {monster.thrallProfile.className.toUpperCase()}
                </span>
              </div>
              <div className="text-[10px] text-[#D7D2E8]">
                Weapon: {monster.thrallProfile.wardrobe.weaponName}
                {monster.thrallProfile.spells.length > 0
                  ? ` • Spells: ${monster.thrallProfile.spells.map((s) => s.name).join(', ')}`
                  : ''}
              </div>
            </div>
          ) : evo.maxed ? (
            <div className="rounded-lg bg-[#241B10] border border-[#FACC15]/60 px-2.5 py-2 text-center font-display font-extrabold text-[10px] tracking-wider text-[#FACC15]">
              ★ MAX SOVEREIGN EVOLUTION (STAGE {tree.maxStage} / {tree.maxStage}) ★
            </div>
          ) : (
            <div className="rounded-lg bg-[#141620] border border-[#2C314A] px-2.5 py-2 space-y-1.5">
              <div className="flex items-center justify-between text-[10px] font-mono-num">
                <span className="font-bold text-[#D1D5DB]">
                  EVOLUTION · STAGE {monster.stage}/{tree.maxStage}
                </span>
                <span className="text-[#E879F9] font-bold">
                  Lv {monster.level} / {evo.requiredLevel} → Stage {evo.nextStage}
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-[#0E1018] border border-[#292D3F] overflow-hidden">
                <div
                  style={{
                    width: `${Math.min(100, Math.round((monster.level / Math.max(1, evo.requiredLevel ?? 1)) * 100))}%`,
                  }}
                  className={`h-full rounded-full ${
                    evo.levelMet ? 'bg-[#FACC15]' : 'bg-[#8B5CF6]'
                  }`}
                />
              </div>

              {evo.readyToOpenChamber ? (
                <button
                  type="button"
                  data-testid="inspector-evolve-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onOpenEvolution(monster);
                  }}
                  className="btn-squish w-full py-2 rounded-lg bg-gradient-to-r from-[#B78222] via-[#FACC15] to-[#C89B3C] text-[#14110B] font-display font-extrabold text-[11px] tracking-[0.08em] shadow-[0_0_18px_rgba(250,204,21,0.4)] hover:brightness-110 cursor-pointer"
                >
                  ★ EVOLVE TO STAGE {evo.nextStage} ({evo.goldCost} G) ★
                </button>
              ) : (
                <div className="text-[10px] text-[#9CA3AF]">
                  {!evo.levelMet
                    ? `Train to Level ${evo.requiredLevel} in Raids to unlock ${evo.options.map((o) => o.name).join(' / ')}.`
                    : `Requires Dungeon Rank ${evo.requiredRank} to evolve into ${evo.options[0]?.name}.`}
                </div>
              )}
            </div>
          )}

          {/* Rank A Elemental Infusion Altar */}
          {canInfuse && (
            <div className="rounded-lg bg-[#1A142C] border border-[#8B5CF6]/65 px-2.5 py-2">
              {confirmInfuse ? (
                <div className="space-y-1.5">
                  <div className="text-[10px] text-[#FDE68A] font-semibold">
                    Reroll Element for {ELEMENTAL_INFUSION_COST} G? (5% Light / 5% Darkness odds)
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="confirm-infuse-btn"
                      disabled={!canAffordInfuse}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        setConfirmInfuse(false);
                        onInfuseElement(monster);
                      }}
                      className={`flex-1 py-1.5 rounded-lg font-display font-extrabold text-[10px] tracking-wider ${
                        canAffordInfuse
                          ? 'bg-[#7C3AED] text-white cursor-pointer'
                          : 'bg-[#222536] text-[#7D7894] cursor-not-allowed'
                      }`}
                    >
                      CONFIRM (-{ELEMENTAL_INFUSION_COST} G)
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmInfuse(false)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#222536] text-[10px] text-[#D1D5DB] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  data-testid="inspector-infuse-btn"
                  disabled={!canAffordInfuse}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setConfirmInfuse(true);
                  }}
                  className={`btn-squish w-full py-1.5 rounded-lg border font-display font-extrabold text-[10px] tracking-wider ${
                    canAffordInfuse
                      ? 'bg-[#281A45] border-[#E879F9]/80 text-[#F5D0FE] hover:brightness-110 cursor-pointer'
                      : 'bg-[#1D2030] border-[#343952] text-[#7D7894] cursor-not-allowed'
                  }`}
                >
                  ✦ INFUSE ELEMENT ({ELEMENTAL_INFUSION_COST} G • 5% LIGHT/DARK)
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Action Buttons: RECALL (during Raid) OR RELOCATE & 2-Tap DISMISS (during Build) */}
      <div className="px-4 pb-3.5 pt-1 flex items-center gap-2">
        {raidMode ? (
          <button
            type="button"
            disabled={!recallReady}
            data-testid="inspector-recall-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              if (onRecall) onRecall(monster.id);
            }}
            style={
              recallReady
                ? { background: 'linear-gradient(135deg, #7C3AED 0%, #5B21B6 100%)' }
                : undefined
            }
            className={`btn-squish flex-1 py-2.5 rounded-xl border-2 font-display font-extrabold text-[11px] tracking-[0.1em] ${
              recallReady
                ? 'border-[#E879F9] text-[#F4F1EA] shadow-[0_0_18px_rgba(232,121,249,0.35)] cursor-pointer'
                : 'bg-[#222536] border-[#3C4257] text-[#9CA3AF] opacity-60 cursor-default'
            }`}
          >
            {recallReady
              ? '✦ RECALL TO SAFETY'
              : `RECALL COOLING (${Math.ceil(recallCooldown)}s)`}
          </button>
        ) : (
          <>
            <button
              type="button"
              data-testid="inspector-relocate-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onRelocate(monster);
              }}
              className="btn-squish flex-1 py-2 rounded-xl bg-[#222536] hover:bg-[#2C314A] border border-[#C89B3C] hover:border-[#FBBF24] font-display font-bold text-[11px] tracking-[0.1em] text-[#FBBF24] cursor-pointer"
            >
              RELOCATE
            </button>
            <button
              type="button"
              data-testid="inspector-dismiss-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                if (!confirmDismiss) {
                  setConfirmDismiss(true);
                } else {
                  onDismiss(monster);
                }
              }}
              className={`btn-squish flex-1 py-2 rounded-xl border font-display font-bold text-[11px] tracking-[0.08em] cursor-pointer ${
                confirmDismiss
                  ? 'bg-[#991B1B] border-[#EF4444] text-[#F4F1EA]'
                  : 'bg-[#1D1722] hover:bg-[#2E1920] border-[#EF4444]/70 text-[#EF4444]'
              }`}
            >
              {confirmDismiss ? 'CONFIRM DISMISS?' : `DISMISS (+${dismissRefund} G)`}
            </button>
          </>
        )}
      </div>
    </aside>
  );
}

interface StructureInspectorCardProps {
  structure: PlacedStructure;
  prisoner?: CapturedPrisoner | null;
  onOpenPrison?: () => void;
  onRelocate: (structure: PlacedStructure) => void;
  onRemove: (structure: PlacedStructure) => void;
  onClose: () => void;
}

export function StructureInspectorCard({
  structure,
  prisoner = null,
  onOpenPrison,
  onRelocate,
  onRemove,
  onClose,
}: StructureInspectorCardProps) {
  const isWall = structure.category === 'wall';
  const isPrisonCell = structure.itemId === 'dungeon_prison_cell';
  const def = isWall
    ? getWallCatalogItem(structure.itemId as WallItemId)
    : getTrapCatalogItem(structure.itemId as TrapItemId);
  const refund = computeRefundAmount(structure.cost, structure.refundRate);
  const pctLabel = structure.refundRate === 1.0 ? '100%' : '75%';
  const occupiedPrison = isPrisonCell && Boolean(prisoner);

  return (
    <aside
      role="dialog"
      aria-label={`${def.name} Inspector`}
      data-testid="structure-inspector-card"
      className="fixed right-[2.5%] top-[16%] z-30 w-[300px] sm:w-[320px] rounded-2xl bg-[#151722]/96 border-2 border-[#C89B3C] shadow-[0_20px_54px_rgba(0,0,0,0.88)] animate-modal-pop select-none overflow-hidden"
    >
      <div className="flex items-start justify-between gap-2 px-4 py-3 border-b border-[#292D3F] bg-[#141620]">
        <div>
          <h3 className="font-display font-extrabold text-sm tracking-[0.08em] text-[#F4F1EA]">
            {def.name}
          </h3>
          <div className="font-mono-num text-[11px] text-[#9CA3AF]">
            {isPrisonCell ? 'Capture Cell' : isWall ? 'Maze Structure' : 'Dungeon Trap'} • Tile (Col{' '}
            {structure.col}, Row {structure.row})
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Structure Inspector"
          className="btn-squish w-7 h-7 rounded-lg bg-[#222536] hover:bg-[#EF4444] border border-[#3C4257] text-[#F4F1EA] text-xs font-bold flex items-center justify-center cursor-pointer"
        >
          ✕
        </button>
      </div>

      <div className="px-4 py-3 space-y-2 text-xs">
        <div className="font-mono-num font-bold text-[#FBBF24]">{def.statSummary}</div>
        <p className="text-[#D1D5DB] leading-relaxed">{def.description}</p>

        {isPrisonCell && (
          <div className="rounded-lg bg-[#1A152C] border border-[#8B5CF6]/65 p-2.5 space-y-2">
            <div className="text-[11px] font-bold text-[#E9D5FF]">
              {prisoner
                ? `Occupant: Rank ${prisoner.profile.rank} ${prisoner.profile.className} (Lv ${prisoner.profile.level}) • ${prisoner.job.toUpperCase()}`
                : 'Cell Status: Empty — Ready for Live Capture'}
            </div>
            {onOpenPrison && (
              <button
                type="button"
                data-testid="inspector-manage-prison-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenPrison();
                }}
                className="btn-squish w-full py-2 rounded-lg bg-gradient-to-r from-[#6D28D9] to-[#A21CAF] text-white font-display font-extrabold text-[11px] tracking-wider hover:brightness-110 cursor-pointer"
              >
                ⛓ MANAGE PRISON &amp; WORKFORCE ›
              </button>
            )}
          </div>
        )}
      </div>

      <div className="px-4 pb-3.5 pt-1 flex items-center gap-2">
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onRelocate(structure);
          }}
          className="btn-squish flex-1 py-2 rounded-xl bg-[#222536] hover:bg-[#2C314A] border border-[#C89B3C] hover:border-[#FBBF24] font-display font-bold text-[11px] tracking-[0.1em] text-[#FBBF24] cursor-pointer"
        >
          RELOCATE
        </button>
        <button
          type="button"
          disabled={occupiedPrison}
          onClick={(e) => {
            e.currentTarget.blur();
            if (!occupiedPrison) onRemove(structure);
          }}
          title={occupiedPrison ? 'Ransom or convert prisoner before demolishing cell' : undefined}
          className={`btn-squish flex-1 py-2 rounded-xl border font-display font-bold text-[11px] tracking-[0.08em] ${
            occupiedPrison
              ? 'bg-[#1A1C28] border-[#3C4257] text-[#6B7280] cursor-not-allowed'
              : 'bg-[#1D1722] hover:bg-[#2E1920] border-[#EF4444]/75 text-[#EF4444] cursor-pointer'
          }`}
        >
          {occupiedPrison
            ? 'OCCUPIED'
            : structure.refundRate === 1.0
              ? `REMOVE (+${refund} G)`
              : `SELL (+${refund} G • ${pctLabel})`}
        </button>
      </div>
    </aside>
  );
}
