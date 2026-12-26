import { useState } from 'react';
import {
  Cog,
  Coins,
  Lock,
  Pickaxe,
  ShieldAlert,
  Skull,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import type { PlacedStructure } from '../game/dungeonState';
import {
  MAX_PRISON_CELLS,
  MINER_GOLD_BY_RANK,
  RANSOM_GOLD_BY_RANK,
  THRALL_UNLOCK_RANK,
  canAssignPrisonerJob,
  canConvertToThrall,
  computeWorkforceBonuses,
  getPrisonerSiphonCdPct,
  getPrisonerTrapBonusPct,
  type CapturedPrisoner,
  type WorkforceJobId,
} from '../game/progressionEngine';
import {
  getAdventurerPersonalityById,
} from '../game/adventurerCatalog';
import { getElementById, isRankUnlocked, type DungeonRank } from '../game/shopCatalog';

interface PrisonManagerModalProps {
  dungeonRank: DungeonRank;
  gold: number;
  prisonCells: PlacedStructure[];
  prisoners: CapturedPrisoner[];
  currentMonsterCount: number;
  monsterCap: number;
  onAssignJob: (prisonerId: string, job: WorkforceJobId) => void;
  onConvertToThrall: (prisonerId: string) => void;
  onRansomPrisoner: (prisonerId: string) => void;
  onClose: () => void;
}

export function PrisonManagerModal({
  dungeonRank,
  gold,
  prisonCells,
  prisoners,
  currentMonsterCount,
  monsterCap,
  onAssignJob,
  onConvertToThrall,
  onRansomPrisoner,
  onClose,
}: PrisonManagerModalProps) {
  const [confirmRansomId, setConfirmRansomId] = useState<string | null>(null);
  const bonuses = computeWorkforceBonuses(prisoners);
  const thrallUnlocked = isRankUnlocked(dungeonRank, THRALL_UNLOCK_RANK);

  return (
    <div
      data-testid="prison-manager-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#06070D]/84 p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl max-h-[88vh] flex flex-col rounded-xl bg-[#11131D] border-2 border-[#C89B3C]/80 shadow-[0_24px_70px_rgba(0,0,0,0.88)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[#171A27] border-b border-[#C89B3C]/40">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#23193A] border border-[#A855F7]/70 flex items-center justify-center">
              <ShieldAlert className="w-5 h-5 text-[#E879F9]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base sm:text-lg font-extrabold tracking-wider text-[#F4F0FA]">
                  DUNGEON PRISON &amp; WORKFORCE
                </h2>
                <span className="px-2 py-0.5 rounded bg-[#231D38] border border-[#8B5CF6]/60 text-[11px] font-extrabold text-[#D8B4FE]">
                  {prisoners.length} / {prisonCells.length} OCCUPIED
                </span>
              </div>
              <p className="text-[11px] text-[#9A96AE]">
                Toggle <strong className="text-[#E879F9]">CAPTURE: ON</strong> during Raids to
                snare weakened adventurers (≤15% HP) into empty cells.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Dungeon Prison Manager"
            className="w-9 h-9 rounded-lg bg-[#1D2030] border border-[#343952] text-[#D7D2E8] hover:border-[#C89B3C] hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Active Workforce Passive Summary Strip */}
        <div className="px-4 py-2.5 bg-[#0D0F18] border-b border-[#252A3F] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-1.5 font-bold text-[#FACC15]">
              <Pickaxe className="w-3.5 h-3.5" />
              +{bonuses.minerGoldPerWave} G / Wave
            </span>
            <span className="flex items-center gap-1.5 font-bold text-[#FB923C]">
              <Cog className="w-3.5 h-3.5" />
              +{Math.round(bonuses.trapDamageBonusPct * 100)}% Trap DMG
            </span>
            <span className="flex items-center gap-1.5 font-bold text-[#C084FC]">
              <Sparkles className="w-3.5 h-3.5" />
              -{Math.round(bonuses.dmCooldownReductionPct * 100)}% DM Spell CD
            </span>
          </div>
          <span className="text-[11px] text-[#9A96AE]">
            Cells Built: <strong className="text-[#E5E2F2]">{prisonCells.length}</strong> /{' '}
            {MAX_PRISON_CELLS} Max
          </span>
        </div>

        {/* Cells Grid */}
        <div className="flex-1 overflow-y-auto p-4">
          {prisonCells.length === 0 ? (
            <div className="rounded-xl bg-[#151826] border border-[#2C314A] p-6 text-center">
              <p className="font-display text-sm font-bold text-[#E5E2F2] mb-1">
                No Dungeon Prison Cells Built Yet
              </p>
              <p className="text-xs text-[#9E99B5]">
                Build up to 3 Dungeon Prison Cells from{' '}
                <strong className="text-[#FACC15]">SHOP → WALLS</strong> (Rank C) to capture
                raiders!
              </p>
            </div>
          ) : (
            <div
              className={`grid grid-cols-1 gap-3 ${
                prisonCells.length === 1
                  ? 'max-w-md mx-auto'
                  : prisonCells.length === 2
                    ? 'md:grid-cols-2'
                    : 'md:grid-cols-3'
              }`}
            >
              {prisonCells.map((cell, idx) => {
                const prisoner = prisoners.find((p) => p.cellStructureId === cell.id) ?? null;

                if (!prisoner) {
                  return (
                    <div
                      key={cell.id}
                      data-testid={`prison-slot-${idx}`}
                      className="rounded-xl bg-[#141724] border border-dashed border-[#343B56] p-4 flex flex-col items-center justify-center text-center min-h-[240px]"
                    >
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#8C87A4] mb-1.5">
                        CELL #{idx + 1} · TILE ({cell.col}, {cell.row})
                      </span>
                      <div className="w-11 h-11 rounded-full bg-[#1C2032] border border-[#323854] flex items-center justify-center mb-2">
                        <UserCheck className="w-5 h-5 text-[#6D6887]" />
                      </div>
                      <div className="font-display text-xs font-bold text-[#D7D2E8]">
                        EMPTY IRON CAGE
                      </div>
                      <p className="mt-1 text-[11px] text-[#8F8BA6]">
                        Enable CAPTURE: ON during a Raid to snare an adventurer here.
                      </p>
                    </div>
                  );
                }

                const prof = prisoner.profile;
                const elem = prof.elementId ? getElementById(prof.elementId) : null;
                const thrallCheck = canConvertToThrall({
                  dungeonRank,
                  gold,
                  prisoner,
                  currentMonsterCount,
                  monsterCap,
                });
                const ransomGold = RANSOM_GOLD_BY_RANK[prof.rank];
                const minerGold = MINER_GOLD_BY_RANK[prof.rank];
                const trapPct = Math.round(getPrisonerTrapBonusPct(prof.rank) * 100);
                const siphonPct = Math.round(getPrisonerSiphonCdPct(prof.rank) * 100);
                const isMage = prof.classId === 'mage';
                const confirmingRansom = confirmRansomId === prisoner.id;

                return (
                  <div
                    key={cell.id}
                    data-testid={`prison-slot-${idx}`}
                    className="rounded-xl bg-[#151827] border border-[#8B5CF6]/65 p-3.5 flex flex-col justify-between gap-2.5"
                  >
                    {/* Prisoner Identity */}
                    <div>
                      <div className="flex items-center justify-between gap-1.5 mb-1">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#A5A0BE]">
                          CELL #{idx + 1}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-[#291E45] border border-[#C89B3C]/65 text-[10px] font-extrabold text-[#FACC15]">
                          RANK {prof.rank} · LV {prof.level}
                        </span>
                      </div>

                      <div className="font-display text-sm font-extrabold text-[#F8F5FF]">
                        {prof.className} · {prof.wardrobe.weaponName}
                      </div>
                      <div className="text-[11px] text-[#A8A3BD] flex flex-wrap items-center gap-1.5 mt-0.5">
                        <span>{getAdventurerPersonalityById(prof.personalityId).name}</span>
                        <span>·</span>
                        <span>
                          HP {prof.maxHp} / DMG {prof.dmg}
                        </span>
                      </div>

                      {elem && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-1">
                          <span
                            className="px-1.5 py-0.5 rounded text-[10px] font-extrabold border"
                            style={{
                              color: elem.glowHex,
                              borderColor: `${elem.glowHex}80`,
                              backgroundColor: '#12101F',
                            }}
                          >
                            {elem.name} Mage
                          </span>
                          {prof.spells.slice(0, 2).map((sp) => (
                            <span
                              key={sp.id}
                              className="px-1.5 py-0.5 rounded bg-[#1E1A31] text-[9px] text-[#D8B4FE]"
                            >
                              {sp.name}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Workforce Job Assignment */}
                      <div className="mt-2.5">
                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#9A96AE] mb-1">
                          WORKFORCE JOB
                        </div>
                        <div className="grid grid-cols-1 gap-1.5">
                          <button
                            type="button"
                            onClick={() => onAssignJob(prisoner.id, 'miner')}
                            className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                              prisoner.job === 'miner'
                                ? 'bg-[#2B2212] border-[#FACC15] text-[#FDE68A]'
                                : 'bg-[#10121C] border-[#292E44] text-[#B7B2CB] hover:border-[#C89B3C]'
                            }`}
                          >
                            <span className="flex items-center gap-1.5">
                              <Pickaxe className="w-3.5 h-3.5 text-[#FACC15]" />
                              Gold Miner
                            </span>
                            <span className="font-mono text-[10px]">+{minerGold} G/Wave</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onAssignJob(prisoner.id, 'tinkerer')}
                            className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                              prisoner.job === 'tinkerer'
                                ? 'bg-[#2B1B12] border-[#FB923C] text-[#FED7AA]'
                                : 'bg-[#10121C] border-[#292E44] text-[#B7B2CB] hover:border-[#FB923C]'
                            }`}
                          >
                            <span className="flex items-center gap-1.5">
                              <Cog className="w-3.5 h-3.5 text-[#FB923C]" />
                              Trap Tinkerer
                            </span>
                            <span className="font-mono text-[10px]">+{trapPct}% Trap DMG</span>
                          </button>

                          <button
                            type="button"
                            disabled={!canAssignPrisonerJob(prisoner, 'siphoner')}
                            onClick={() => onAssignJob(prisoner.id, 'siphoner')}
                            className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-[11px] font-bold ${
                              !isMage
                                ? 'bg-[#10121B] border-[#212436] text-[#615D78] cursor-not-allowed'
                                : prisoner.job === 'siphoner'
                                  ? 'bg-[#27193D] border-[#C084FC] text-[#E9D5FF] cursor-pointer'
                                  : 'bg-[#10121C] border-[#292E44] text-[#B7B2CB] hover:border-[#C084FC] cursor-pointer'
                            }`}
                          >
                            <span className="flex items-center gap-1.5">
                              <Sparkles className="w-3.5 h-3.5 text-[#C084FC]" />
                              Arcane Siphon
                            </span>
                            <span className="font-mono text-[10px]">
                              {isMage ? `-${siphonPct}% Spell CD` : 'Mages Only'}
                            </span>
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Dark Thrall Conversion & Guild Ransom */}
                    <div className="pt-2 border-t border-[#262B40] space-y-1.5">
                      <button
                        type="button"
                        data-testid={`convert-thrall-${idx}`}
                        disabled={!thrallCheck.ok}
                        onClick={() => onConvertToThrall(prisoner.id)}
                        className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[11px] font-extrabold tracking-wide ${
                          thrallCheck.ok
                            ? 'bg-gradient-to-r from-[#5B21B6] to-[#A21CAF] text-white hover:brightness-110 cursor-pointer'
                            : 'bg-[#1B1E2D] border border-[#2F354D] text-[#7D7896] cursor-not-allowed'
                        }`}
                      >
                        <span className="flex items-center gap-1.5">
                          {thrallUnlocked ? (
                            <Skull className="w-3.5 h-3.5" />
                          ) : (
                            <Lock className="w-3.5 h-3.5" />
                          )}
                          DARK THRALL
                        </span>
                        <span className="font-mono text-[10px]">
                          {!thrallUnlocked
                            ? 'Rank B'
                            : thrallCheck.reason === 'cap'
                              ? 'Cap Full'
                              : `-${thrallCheck.cost} G`}
                        </span>
                      </button>

                      {confirmingRansom ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            data-testid={`confirm-ransom-${idx}`}
                            onClick={() => {
                              setConfirmRansomId(null);
                              onRansomPrisoner(prisoner.id);
                            }}
                            className="flex-1 px-2 py-1.5 rounded-lg bg-[#1F4D36] border border-[#4ADE80] text-[11px] font-extrabold text-[#4ADE80] cursor-pointer"
                          >
                            Confirm +{ransomGold} G
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmRansomId(null)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#1C2032] border border-[#343A54] text-[11px] text-[#B8B4CC] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          data-testid={`ransom-btn-${idx}`}
                          onClick={() => setConfirmRansomId(prisoner.id)}
                          className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#1C1F2E] border border-[#3B425E] hover:border-[#FACC15] text-[11px] font-bold text-[#E6E2F5] cursor-pointer"
                        >
                          <span className="flex items-center gap-1.5">
                            <Coins className="w-3.5 h-3.5 text-[#FACC15]" />
                            Ransom to Guild
                          </span>
                          <span className="font-mono text-[10px] text-[#4ADE80]">
                            +{ransomGold} G
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
