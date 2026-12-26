import {
  ADVENTURER_RANK_SCALES,
  getAdventurerPersonalityById,
  type AdventurerProfile,
} from '../game/adventurerCatalog';
import { getMagePotentialById } from '../game/spellGrimoire';
import { getElementById } from '../game/shopCatalog';
import { getLootRankSpec } from '../game/lootCatalog';
import type { RaidSummary } from '../game/raidEngine';
import { CoreCrestEmblem } from './GameIcons';

export interface InspectedAdventurerSnapshot {
  profile: AdventurerProfile;
  hp: number;
  maxHp: number;
  alive: boolean;
}

interface AdventurerInspectorCardProps {
  adventurer: InspectedAdventurerSnapshot;
  isTargeted: boolean;
  onClose: () => void;
}

export function AdventurerInspectorCard({
  adventurer,
  isTargeted,
  onClose,
}: AdventurerInspectorCardProps) {
  const { profile, hp, maxHp } = adventurer;
  const rankScale = ADVENTURER_RANK_SCALES[profile.rank];
  const personality = getAdventurerPersonalityById(profile.personalityId);
  const element = getElementById(profile.elementId);
  const potential = profile.potentialId
    ? getMagePotentialById(profile.potentialId)
    : null;
  const hpPct = Math.max(0, Math.min(100, Math.round((hp / Math.max(1, maxHp)) * 100)));

  return (
    <aside
      role="dialog"
      aria-label={`${profile.className} Inspector`}
      data-testid="adventurer-inspector-card"
      className="fixed right-[2.5%] top-[15%] z-30 w-[310px] sm:w-[345px] max-h-[64vh] overflow-y-auto rounded-2xl bg-[#151722]/96 border-2 border-[#EF4444]/85 shadow-[0_20px_54px_rgba(0,0,0,0.88),0_0_26px_rgba(239,68,68,0.22)] animate-modal-pop select-none"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 px-4 py-3 border-b border-[#292D3F] bg-[#141620]">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span
              style={{ borderColor: rankScale.hex, color: rankScale.hex }}
              className="px-1.5 py-0.5 rounded bg-[#222536] border font-mono-num font-extrabold text-[10px]"
            >
              RANK <span className="font-rank">{profile.rank}</span>
            </span>
            <h3 className="font-display font-extrabold text-sm tracking-[0.08em] text-[#F4F1EA]">
              {profile.className} • Lv {profile.level}
            </h3>
          </div>
          {isTargeted && (
            <div className="mt-1 font-mono-num text-[10px] font-bold tracking-[0.12em] text-[#E879F9] uppercase">
              ✦ Targeted by Shadow Bolt
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Adventurer Inspector"
          className="btn-squish w-7 h-7 rounded-lg bg-[#222536] hover:bg-[#EF4444] border border-[#3C4257] text-[#F4F1EA] text-xs font-bold flex items-center justify-center cursor-pointer shrink-0"
        >
          ✕
        </button>
      </div>

      {/* Live HP Bar */}
      <div className="px-4 pt-3">
        <div className="flex items-center justify-between text-[11px] mb-1">
          <span className="text-[#9CA3AF] font-semibold">Health</span>
          <span className="font-mono-num font-bold text-[#FCA5A5]">
            {Math.ceil(hp)} / {maxHp}
          </span>
        </div>
        <div className="w-full h-2 rounded-full bg-[#0E1018] border border-[#3C4257] overflow-hidden">
          <div
            style={{ width: `${hpPct}%` }}
            className="h-full bg-[#EF4444] transition-all duration-150"
          />
        </div>
      </div>

      {/* Traits: Personality + Element + Potential */}
      <div className="px-4 pt-2.5 flex flex-wrap gap-1.5">
        <span
          style={{ borderColor: personality.badgeHex, color: personality.badgeHex }}
          className="px-2 py-0.5 rounded-md bg-[#1D2030] border font-mono-num font-bold text-[10px] uppercase tracking-wider"
        >
          {personality.name}
        </span>
        {element && (
          <span
            style={{ borderColor: element.glowHex, color: element.glowHex }}
            className="px-2 py-0.5 rounded-md bg-[#1D2030] border font-mono-num font-bold text-[10px] uppercase tracking-wider"
          >
            {element.name}
          </span>
        )}
        {potential && (
          <span
            style={{ borderColor: potential.badgeHex, color: potential.badgeHex }}
            className="px-2 py-0.5 rounded-md bg-[#1D2030] border font-mono-num font-bold text-[10px] uppercase tracking-wider"
          >
            {potential.name}
          </span>
        )}
      </div>
      <p className="px-4 pt-1 text-[11px] text-[#D1D5DB]">{personality.summary}</p>

      {/* Combat Stats */}
      <div className="px-4 py-2.5 grid grid-cols-2 gap-1.5 text-xs">
        <div className="rounded-lg bg-[#222536] border border-[#292D3F] px-2.5 py-1.5 flex justify-between">
          <span className="text-[#9CA3AF]">DMG</span>
          <span className="font-mono-num font-bold text-[#F4F1EA]">{profile.dmg}</span>
        </div>
        <div className="rounded-lg bg-[#222536] border border-[#292D3F] px-2.5 py-1.5 flex justify-between">
          <span className="text-[#9CA3AF]">ATK SPD</span>
          <span className="font-mono-num font-bold text-[#FBBF24]">{profile.atkSpd}/s</span>
        </div>
        <div className="rounded-lg bg-[#222536] border border-[#292D3F] px-2.5 py-1.5 flex justify-between">
          <span className="text-[#9CA3AF]">RANGE</span>
          <span className="font-mono-num font-bold text-[#38BDF8]">{profile.range}</span>
        </div>
        <div className="rounded-lg bg-[#222536] border border-[#292D3F] px-2.5 py-1.5 flex justify-between">
          <span className="text-[#9CA3AF]">BOUNTY</span>
          <span className="font-mono-num font-bold text-[#FBBF24]">{profile.goldDrop} G</span>
        </div>
      </div>

      {/* Gear & Mage Spell Loadout */}
      <div className="px-4 pb-3.5 space-y-2 text-[11px]">
        <div className="rounded-lg bg-[#141620] border border-[#292D3F] px-2.5 py-1.5">
          <span className="font-bold text-[#9CA3AF]">Gear: </span>
          <span className="text-[#F4F1EA]">
            {profile.wardrobe.weaponName}
            {profile.wardrobe.shieldName ? ` + ${profile.wardrobe.shieldName}` : ''}
          </span>
        </div>

        {profile.spells.length > 0 && (
          <div className="rounded-lg bg-[#141620] border border-[#8B5CF6]/45 px-2.5 py-2 space-y-1">
            <div className="font-mono-num font-bold text-[10px] tracking-[0.12em] text-[#E879F9] uppercase">
              Grimoire Loadout ({profile.spells.length})
            </div>
            {profile.spells.map((sp) => (
              <div key={sp.id} className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-bold text-[#F4F1EA]">
                  T{sp.tier} {sp.name}
                </span>
                <span className="text-[#9CA3AF] truncate">{sp.summary}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}

interface RaidVictoryModalProps {
  summary: RaidSummary;
  onContinue: () => void;
}

export function RaidVictoryModal({ summary, onContinue }: RaidVictoryModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="raid-victory-heading"
      data-testid="raid-victory-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0B0C12]/78 p-4 select-none"
    >
      <div className="animate-modal-pop w-full max-w-[460px] rounded-2xl bg-[#151722] border-2 border-[#FBBF24] shadow-[0_24px_70px_rgba(0,0,0,0.92),0_0_44px_rgba(251,191,36,0.28)] overflow-hidden">
        <div className="px-6 py-4 bg-gradient-to-b from-[#2A1F10] to-[#151722] border-b border-[#C89B3C]/50 text-center">
          <div className="font-mono-num text-[11px] font-bold tracking-[0.22em] text-[#10B981] uppercase">
            DUNGEON DEFENDED
          </div>
          <h2
            id="raid-victory-heading"
            className="font-display font-extrabold text-2xl tracking-[0.14em] text-[#FBBF24] chiseled-title mt-0.5"
          >
            WAVE {summary.wave} CLEARED!
          </h2>
        </div>

        <div className="px-6 py-4 space-y-3 text-xs sm:text-sm">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl bg-[#222536] border border-[#C89B3C]/60 p-3 text-center">
              <div className="text-[11px] text-[#9CA3AF] font-semibold">Gold Plundered</div>
              <div className="font-mono-num font-extrabold text-lg text-[#FBBF24] mt-0.5">
                +{summary.goldEarned} G
              </div>
            </div>
            <div className="rounded-xl bg-[#222536] border border-[#10B981]/50 p-3 text-center">
              <div className="text-[11px] text-[#9CA3AF] font-semibold">Garrison Survivors</div>
              <div className="font-mono-num font-extrabold text-lg text-[#10B981] mt-0.5">
                {summary.survivors} / {summary.initialMonsters}
              </div>
            </div>
          </div>

          {summary.minerBonusGold > 0 && (
            <div className="rounded-xl bg-[#261E11] border border-[#FACC15]/60 px-3.5 py-2 flex items-center justify-between">
              <span className="font-bold text-[#FDE68A]">⛏ Prison Miners Tribute</span>
              <span className="font-mono-num font-extrabold text-[#FACC15]">
                +{summary.minerBonusGold} G
              </span>
            </div>
          )}

          {summary.collectedLoot.length > 0 && (
            <div
              data-testid="victory-loot-section"
              className="rounded-xl bg-[#221A10] border border-[#F59E0B]/65 px-3.5 py-2.5"
            >
              <div className="font-mono-num text-[10px] font-bold tracking-[0.14em] text-[#FDE68A] uppercase mb-1.5">
                ✦ Loot Stored in Vault ({summary.collectedLoot.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {summary.collectedLoot.slice(0, 6).map((item) => {
                  const spec = getLootRankSpec(item.rank);
                  return (
                    <span
                      key={item.id}
                      style={{
                        borderColor: `${spec.hex}88`,
                        backgroundColor: `${spec.hex}18`,
                        color: spec.hex,
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-bold"
                    >
                      <span className="font-rank">{item.rank}</span>
                      <span className="text-[#F4F1EA]">{item.name}</span>
                    </span>
                  );
                })}
                {summary.collectedLoot.length > 6 && (
                  <span className="px-2 py-0.5 rounded bg-white/10 text-[10px] font-bold text-[#CBD5E1]">
                    +{summary.collectedLoot.length - 6} more
                  </span>
                )}
              </div>
            </div>
          )}

          {summary.capturedAdventurers.length > 0 && (
            <div className="rounded-xl bg-[#211536] border border-[#E879F9]/65 px-3.5 py-2.5">
              <div className="font-mono-num text-[10px] font-bold tracking-[0.14em] text-[#F5D0FE] uppercase mb-1">
                ⛓ Captured Into Dungeon Prison ({summary.capturedAdventurers.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {summary.capturedAdventurers.map((cap) => (
                  <span
                    key={cap.id}
                    className="px-2 py-0.5 rounded bg-[#140D24] border border-[#A855F7]/70 font-mono-num font-bold text-[11px] text-[#E9D5FF]"
                  >
                    Rank <span className="font-rank">{cap.rank}</span> {cap.className} (Lv {cap.level})
                  </span>
                ))}
              </div>
            </div>
          )}

          {summary.trophies.length > 0 && (
            <div className="rounded-xl bg-[#1C1A2A] border border-[#FBBF24]/70 px-3.5 py-2.5 flex items-center justify-between">
              <span className="font-bold text-[#FDE68A]">Rank Trophies Claimed</span>
              <span className="font-mono-num font-extrabold text-[#FBBF24]">
                {summary.trophies.map((r) => `Rank ${r}`).join(', ')}
              </span>
            </div>
          )}

          {summary.leveledUp.length > 0 && (
            <div className="rounded-xl bg-[#1A2420] border border-[#10B981]/50 px-3.5 py-2.5">
              <div className="font-mono-num text-[10px] font-bold tracking-[0.14em] text-[#34D399] uppercase mb-1">
                Minions Leveled Up
              </div>
              <div className="flex flex-wrap gap-1.5">
                {summary.leveledUp.map((u, idx) => (
                  <span
                    key={`${u.name}-${idx}`}
                    className="px-2 py-0.5 rounded bg-[#0F2920] border border-[#10B981]/60 font-mono-num font-bold text-[11px] text-[#F4F1EA]"
                  >
                    {u.name} → Lv {u.level}
                  </span>
                ))}
              </div>
            </div>
          )}

          {summary.slainMonsters.length > 0 && (
            <div className="rounded-xl bg-[#2A1116] border border-[#EF4444]/65 px-3.5 py-2.5">
              <div className="font-mono-num text-[10px] font-bold tracking-[0.14em] text-[#FCA5A5] uppercase mb-1">
                Fallen in Battle (Permadeath)
              </div>
              <div className="text-xs text-[#FECACA]">
                {summary.slainMonsters
                  .map((m) =>
                    m.lostGearName
                      ? `${m.name} (Lv ${m.level} • Lost ${m.lostGearName})`
                      : `${m.name} (Lv ${m.level})`,
                  )
                  .join(' • ')}
              </div>
            </div>
          )}
        </div>

        <div className="px-6 pb-5 pt-1">
          <button
            type="button"
            data-testid="victory-continue-btn"
            onClick={onContinue}
            style={{
              background: 'linear-gradient(135deg, #7C3AED 0%, #6D28D9 48%, #4C1D95 100%)',
            }}
            className="btn-squish w-full min-h-[50px] px-5 py-3 rounded-xl border-2 border-[#FBBF24] font-display font-extrabold text-xs sm:text-sm tracking-[0.14em] text-[#F4F1EA] shadow-[0_8px_24px_rgba(139,92,246,0.42)] hover:brightness-110 cursor-pointer"
          >
            CONTINUE TO BUILD PHASE (WAVE {summary.wave + 1})
          </button>
        </div>
      </div>
    </div>
  );
}

interface RaidDefeatModalProps {
  wave: number;
  recoveryGold: number;
  slainCount: number;
  onRetry: () => void;
}

export function RaidDefeatModal({
  wave,
  recoveryGold,
  slainCount,
  onRetry,
}: RaidDefeatModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="raid-defeat-heading"
      data-testid="raid-defeat-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0B0C12]/82 p-4 select-none"
    >
      <div className="animate-modal-pop w-full max-w-[440px] rounded-2xl bg-[#151722] border-2 border-[#EF4444] shadow-[0_24px_70px_rgba(0,0,0,0.92),0_0_44px_rgba(239,68,68,0.28)] overflow-hidden text-center">
        <div className="px-6 py-5 bg-gradient-to-b from-[#2A1116] to-[#151722] border-b border-[#EF4444]/40 flex flex-col items-center">
          <CoreCrestEmblem className="w-12 h-12 mb-2" showSpinningRing={false} />
          <h2
            id="raid-defeat-heading"
            className="font-display font-extrabold text-xl sm:text-2xl tracking-[0.14em] text-[#FCA5A5]"
          >
            CORE SHATTERED!
          </h2>
          <p className="text-xs text-[#D1D5DB] mt-1">
            Adventurers breached your Sanctuary on Wave {wave}.
          </p>
        </div>

        <div className="px-6 py-4 space-y-2.5 text-xs sm:text-sm text-[#D1D5DB]">
          <p>
            Your walls, traps, and surviving minions remain intact, and your Dungeon
            Core reforms at <span className="font-bold text-[#10B981]">100% HP</span>.
          </p>
          <div className="rounded-xl bg-[#222536] border border-[#FBBF24]/60 px-4 py-2.5 flex items-center justify-between">
            <span className="text-[#9CA3AF] font-semibold">Emergency Recovery Gold</span>
            <span className="font-mono-num font-extrabold text-[#FBBF24]">
              +{recoveryGold} G
            </span>
          </div>
          {slainCount > 0 && (
            <p className="text-[11px] text-[#FCA5A5]">
              {slainCount} defender{slainCount > 1 ? 's' : ''} fell in combat. Summon
              reinforcements or sculpt a longer maze before retrying!
            </p>
          )}
        </div>

        <div className="px-6 pb-5 pt-1">
          <button
            type="button"
            data-testid="defeat-retry-btn"
            onClick={onRetry}
            style={{
              background: 'linear-gradient(135deg, #B91C1C 0%, #7F1D1D 100%)',
            }}
            className="btn-squish w-full min-h-[50px] px-5 py-3 rounded-xl border-2 border-[#FBBF24] font-display font-extrabold text-xs sm:text-sm tracking-[0.14em] text-[#F4F1EA] hover:brightness-110 cursor-pointer"
          >
            REBUILD &amp; RETRY WAVE {wave}
          </button>
        </div>
      </div>
    </div>
  );
}
