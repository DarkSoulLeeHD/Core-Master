import { useState } from 'react';
import { ArrowRight, Coins, Flame, Shield, Sparkles, Swords, X } from 'lucide-react';
import type { PlacedMonster } from '../game/dungeonState';
import {
  EVOLUTION_TREES,
  evaluateMonsterEvolution,
  previewEvolvedStats,
  type EvolutionNodeDef,
} from '../game/evolutionCatalog';
import {
  getElementById,
  getMonsterCatalogItem,
  type DungeonRank,
} from '../game/shopCatalog';

interface EvolutionChamberModalProps {
  monster: PlacedMonster;
  dungeonRank: DungeonRank;
  gold: number;
  onConfirmEvolution: (monsterId: string, node: EvolutionNodeDef) => void;
  onClose: () => void;
}

export function EvolutionChamberModal({
  monster,
  dungeonRank,
  gold,
  onConfirmEvolution,
  onClose,
}: EvolutionChamberModalProps) {
  const eligibility = evaluateMonsterEvolution(monster, dungeonRank, gold);
  const tree = EVOLUTION_TREES[monster.monsterId];
  const [selectedIdx, setSelectedIdx] = useState<number>(0);

  const options = eligibility.options;
  const chosenNode: EvolutionNodeDef | null = options[selectedIdx] ?? options[0] ?? null;
  const currentElem = monster.elementId ? getElementById(monster.elementId) : null;

  if (!chosenNode) {
    return null;
  }

  const preview = previewEvolvedStats(monster, chosenNode);
  const hpGain = preview.maxHp - monster.maxHp;
  const dmgGain = preview.dmg - monster.dmg;
  const mightGain = preview.might - monster.might;
  const canAfford = gold >= chosenNode.goldCost;
  const canExecute = eligibility.levelMet && eligibility.rankMet && canAfford;

  return (
    <div
      data-testid="evolution-chamber-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#06070D]/84 p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl max-h-[88vh] flex flex-col rounded-xl bg-[#11131D] border-2 border-[#C89B3C]/85 shadow-[0_24px_70px_rgba(0,0,0,0.88)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[#181529] border-b border-[#8B5CF6]/45">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#2B1D4A] border border-[#E879F9]/70 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-[#E879F9]" />
            </div>
            <div>
              <h2 className="font-display text-base sm:text-lg font-extrabold tracking-wider text-[#F6F2FC]">
                EVOLUTION RITUAL CHAMBER
              </h2>
              <p className="text-[11px] text-[#B3ADC8]">
                {getMonsterCatalogItem(monster.monsterId).name} Line · Stage {monster.stage} → Stage{' '}
                {chosenNode.stage} of {tree.maxStage}
                {options.length > 1 ? ' · Choose Permanent Specialization Branch!' : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Evolution Chamber"
            className="w-9 h-9 rounded-lg bg-[#1D2030] border border-[#343952] text-[#D7D2E8] hover:border-[#C89B3C] hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
          {/* Current Monster Banner */}
          <div className="rounded-lg bg-[#151825] border border-[#2B3048] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-sm font-extrabold text-[#F5F2FA]">
                  {monster.name}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-[#241E3B] border border-[#8B5CF6]/55 text-[10px] font-bold text-[#D8B4FE]">
                  LV {monster.level} · STAGE {monster.stage}
                </span>
                {currentElem && (
                  <span
                    className="px-1.5 py-0.5 rounded text-[10px] font-extrabold border"
                    style={{
                      color: currentElem.glowHex,
                      borderColor: `${currentElem.glowHex}80`,
                      backgroundColor: '#181426',
                    }}
                  >
                    {currentElem.name}
                  </span>
                )}
              </div>
              <div className="mt-1 flex items-center gap-3 text-[11px] font-mono text-[#ACA7C0]">
                <span>HP {monster.maxHp}</span>
                <span>DMG {monster.dmg}</span>
                <span>MIGHT {monster.might}</span>
                <span>RNG {monster.range.toFixed(1)}</span>
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#FACC15]">
              <ArrowRight className="w-4 h-4" />
              <span>STAGE {chosenNode.stage} ASCENSION</span>
            </div>
          </div>

          {/* Branch / Evolution Card Selector */}
          <div
            className={`grid gap-3 ${
              options.length > 1 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
            }`}
          >
            {options.map((opt, idx) => {
              const optPreview = previewEvolvedStats(monster, opt);
              const selected = idx === selectedIdx;
              return (
                <button
                  key={`${opt.stage}-${opt.branch ?? 'single'}`}
                  type="button"
                  data-testid={`evo-option-${opt.branch ?? 'single'}`}
                  onClick={() => setSelectedIdx(idx)}
                  className={`text-left rounded-xl p-3.5 border-2 transition-all cursor-pointer ${
                    selected
                      ? 'bg-[#211A36] border-[#FACC15] shadow-[0_0_24px_rgba(250,204,21,0.22)]'
                      : 'bg-[#151826] border-[#2C314A] hover:border-[#8B5CF6]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#E879F9]">
                      {opt.branch
                        ? `BRANCH ${opt.branch} · ${opt.branchLabel ?? ''}`
                        : `STAGE ${opt.stage} EVOLUTION`}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#272015] border border-[#C89B3C]/65 font-mono text-[11px] font-bold text-[#FACC15]">
                      {opt.goldCost} G
                    </span>
                  </div>

                  <div className="font-display text-base font-extrabold text-[#F9F6FF]">
                    {opt.name}
                  </div>
                  <div className="text-[11px] font-semibold text-[#C084FC] mb-2">
                    {opt.roleTitle}
                  </div>

                  {/* Exact Stat Jump Preview */}
                  <div className="grid grid-cols-3 gap-1.5 mb-2.5">
                    <div className="rounded bg-[#0F111B] border border-[#262B40] px-2 py-1.5">
                      <div className="text-[9px] uppercase text-[#8F8BA6]">HP</div>
                      <div className="font-mono text-xs font-extrabold text-[#4ADE80]">
                        {optPreview.maxHp}{' '}
                        <span className="text-[10px]">
                          (+{optPreview.maxHp - monster.maxHp})
                        </span>
                      </div>
                    </div>
                    <div className="rounded bg-[#0F111B] border border-[#262B40] px-2 py-1.5">
                      <div className="text-[9px] uppercase text-[#8F8BA6]">DMG</div>
                      <div className="font-mono text-xs font-extrabold text-[#F87171]">
                        {optPreview.dmg}{' '}
                        <span className="text-[10px]">(+{optPreview.dmg - monster.dmg})</span>
                      </div>
                    </div>
                    <div className="rounded bg-[#0F111B] border border-[#262B40] px-2 py-1.5">
                      <div className="text-[9px] uppercase text-[#8F8BA6]">MIGHT</div>
                      <div className="font-mono text-xs font-extrabold text-[#FACC15]">
                        {optPreview.might}{' '}
                        <span className="text-[10px]">
                          (+{optPreview.might - monster.might})
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1 text-[11px] text-[#D7D2E8]">
                    <div className="flex items-start gap-1.5">
                      <Swords className="w-3.5 h-3.5 text-[#E879F9] shrink-0 mt-0.5" />
                      <span>{opt.traitSummary}</span>
                    </div>
                    <div className="flex items-start gap-1.5 text-[#A9A4BE]">
                      <Shield className="w-3.5 h-3.5 text-[#C89B3C] shrink-0 mt-0.5" />
                      <span>3D Morph: {opt.visualNote}</span>
                    </div>
                    {opt.rollsElement && !monster.elementId && (
                      <div className="flex items-start gap-1.5 text-[#FDE68A] font-semibold">
                        <Flame className="w-3.5 h-3.5 text-[#FACC15] shrink-0 mt-0.5" />
                        <span>
                          Awakens 1 of 7 Magic Elements (1.5% Light / 1.5% Darkness ultra-rare)!
                        </span>
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer Confirm Ritual */}
        <div className="px-4 py-3 bg-[#151824] border-t border-[#C89B3C]/35 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-[#ADA8C2] flex items-center gap-2">
            <Coins className="w-4 h-4 text-[#FACC15]" />
            <span>
              Selected: <strong className="text-[#F5F2FA]">{chosenNode.name}</strong> (+{hpGain}{' '}
              HP, +{dmgGain} DMG, +{mightGain} Might)
            </span>
          </div>

          <div className="flex items-center gap-2">
            {!canAfford && (
              <span className="text-[11px] font-bold text-[#F87171]">
                Need {chosenNode.goldCost - gold} more G
              </span>
            )}
            <button
              type="button"
              data-testid="confirm-evolution-btn"
              disabled={!canExecute}
              onClick={() => onConfirmEvolution(monster.id, chosenNode)}
              className={`px-5 py-2.5 rounded-lg text-xs sm:text-sm font-extrabold tracking-wider transition-all ${
                canExecute
                  ? 'bg-gradient-to-r from-[#7C3AED] via-[#C026D3] to-[#C89B3C] text-white shadow-[0_0_24px_rgba(232,121,249,0.45)] hover:brightness-110 active:scale-[0.98] cursor-pointer'
                  : 'bg-[#1D2030] border border-[#343952] text-[#7D7894] cursor-not-allowed'
              }`}
            >
              ✦ BEGIN EVOLUTION RITUAL (-{chosenNode.goldCost} G) ✦
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
