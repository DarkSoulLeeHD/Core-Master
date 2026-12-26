import {
  ADVENTURER_CLASSES,
  ADVENTURER_RANK_SCALES,
  getWaveBlueprint,
} from '../game/adventurerCatalog';
import { CoreCrestEmblem, SmallAmethystDiamond } from './GameIcons';

interface CoreStatusCardProps {
  coreLevel: number;
  coreHp: number;
  coreMaxHp: number;
  monsterCount: number;
  monsterCap: number;
  shadowBoltDmg: number;
  passiveZapDmg: number;
  onOpenCoreShop: () => void;
  onClose: () => void;
}

export function CoreStatusCard({
  coreLevel,
  coreHp,
  coreMaxHp,
  monsterCount,
  monsterCap,
  shadowBoltDmg,
  passiveZapDmg,
  onOpenCoreShop,
  onClose,
}: CoreStatusCardProps) {
  const pct = Math.max(0, Math.min(100, Math.round((coreHp / Math.max(1, coreMaxHp)) * 100)));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="core-status-heading"
      onClick={onClose}
      className="fixed inset-0 z-30 flex items-start justify-end p-4 sm:p-6 pt-[15vh] bg-[#0B0C12]/35"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-pop w-full max-w-[340px] rounded-2xl bg-[#151722]/96 border-2 border-[#C89B3C] shadow-[0_20px_54px_rgba(0,0,0,0.85),0_0_32px_rgba(139,92,246,0.28)] overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#292D3F] bg-[#141620]">
          <div className="flex items-center gap-2.5">
            <SmallAmethystDiamond className="w-5 h-5" />
            <h3
              id="core-status-heading"
              className="font-display font-extrabold text-sm tracking-[0.12em] text-[#F4F1EA]"
            >
              DUNGEON CORE • LV {coreLevel}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Core Status card"
            className="btn-squish w-8 h-8 rounded-lg bg-[#222536] hover:bg-[#EF4444] border border-[#3C4257] text-[#F4F1EA] text-sm font-bold flex items-center justify-center cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Stat Rows */}
        <div className="px-4 py-4 space-y-3 text-xs sm:text-sm">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[#9CA3AF]">Core Health:</span>
              <span className="font-mono-num font-bold text-[#10B981]">
                {coreHp} / {coreMaxHp} HP
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-[#0E1018] border border-[#3C4257] overflow-hidden">
              <div
                style={{ width: `${pct}%` }}
                className="h-full bg-[#10B981] rounded-full"
              />
            </div>
          </div>

          <div className="flex items-center justify-between py-1.5 border-t border-[#292D3F]">
            <span className="text-[#9CA3AF]">Monster Capacity:</span>
            <span className="font-mono-num font-bold text-[#F4F1EA]">
              {monsterCount} / {monsterCap} Stationed
            </span>
          </div>

          <div className="flex items-center justify-between py-1.5 border-t border-[#292D3F]">
            <span className="text-[#9CA3AF]">Shadow Bolt Power:</span>
            <span className="font-mono-num font-bold text-[#E879F9]">
              {shadowBoltDmg} Magic DMG
            </span>
          </div>

          <div className="flex items-center justify-between py-1.5 border-t border-[#292D3F]">
            <span className="text-[#9CA3AF]">Passive Defense Zap:</span>
            <span className="font-mono-num font-semibold text-[#FBBF24]">
              {passiveZapDmg > 0 ? `${passiveZapDmg} DMG / 3s` : 'Unlocks at Core Lv 3'}
            </span>
          </div>
        </div>

        {/* Bottom Action Strip */}
        <div className="px-4 py-3 border-t border-[#C89B3C]/45 bg-[#1C1A18]">
          <button
            type="button"
            onClick={onOpenCoreShop}
            className="btn-squish w-full py-2 rounded-xl bg-[#2B1B4D] hover:bg-[#3A2368] border border-[#FBBF24] font-display font-bold text-xs tracking-[0.12em] text-[#FBBF24] cursor-pointer"
          >
            UPGRADE CORE IN SHOP ›
          </button>
        </div>
      </div>
    </div>
  );
}

interface WaveIntelPopoverProps {
  wave: number;
  raidMode: boolean;
  endlessMode?: boolean;
  onStartRaid: () => void;
  onClose: () => void;
}

export function WaveIntelPopover({
  wave,
  raidMode,
  endlessMode = false,
  onStartRaid,
  onClose,
}: WaveIntelPopoverProps) {
  const bp = getWaveBlueprint(wave, endlessMode);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="wave-intel-heading"
      onClick={onClose}
      className="fixed inset-0 z-30 flex items-start justify-center pt-[13vh] px-4 bg-[#0B0C12]/48"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-pop w-full max-w-[460px] rounded-2xl bg-[#151722]/96 border-2 border-[#C89B3C] shadow-[0_20px_54px_rgba(0,0,0,0.88),0_0_32px_rgba(239,68,68,0.2)] overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#292D3F] bg-[#141620]">
          <div>
            <h3
              id="wave-intel-heading"
              className="font-display font-extrabold text-sm sm:text-base tracking-[0.12em] text-[#FBBF24]"
            >
              INCOMING RAID: WAVE {bp.wave}
            </h3>
            <span className="text-[11px] font-semibold text-[#9CA3AF] tracking-wide">
              {bp.title} • {bp.subtitle}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Wave Intel popover"
            className="btn-squish w-8 h-8 rounded-lg bg-[#222536] hover:bg-[#EF4444] border border-[#3C4257] text-[#F4F1EA] text-sm font-bold flex items-center justify-center cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="px-5 py-3.5 space-y-2 max-h-[42vh] overflow-y-auto">
          {bp.groups.map((grp, idx) => {
            const cls = ADVENTURER_CLASSES[grp.classId];
            const rankScale = ADVENTURER_RANK_SCALES[grp.rank];
            const lvRange =
              grp.minLevel === grp.maxLevel
                ? `Lv ${grp.minLevel}`
                : `Lv ${grp.minLevel}–${grp.maxLevel}`;
            return (
              <div
                key={`${grp.classId}-${grp.rank}-${idx}`}
                className="rounded-xl bg-[#222536] border border-[#3C4257] px-3.5 py-2.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    style={{ borderColor: rankScale.hex, color: rankScale.hex }}
                    className="px-1.5 py-0.5 rounded bg-[#141620] border font-mono-num font-extrabold text-[10px]"
                  >
                    RANK {grp.rank}
                  </span>
                  <div>
                    <div className="font-bold text-xs sm:text-sm text-[#F4F1EA]">
                      {grp.count} × {cls.name} ({lvRange})
                    </div>
                    <div className="text-[11px] text-[#9CA3AF]">
                      {grp.isParty ? 'Coordinated Hero Party' : 'Solo Scout'} • Skill:{' '}
                      {cls.skillName}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}

          <div className="flex items-center justify-between pt-1 text-xs">
            <span className="text-[#9CA3AF]">
              Total Foes: <strong className="text-[#F4F1EA]">{bp.totalFoes}</strong>
            </span>
            <span className="font-mono-num font-bold text-[#FBBF24]">
              Est. Bounty: ~{bp.estimatedGold} G
              {bp.trophyRank ? ` • Rank ${bp.trophyRank} Trophy` : ''}
            </span>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-[#C89B3C]/45 bg-[#1C1A18]">
          {!raidMode ? (
            <button
              type="button"
              data-testid="popover-launch-raid-btn"
              onClick={() => {
                onClose();
                onStartRaid();
              }}
              style={{
                background: 'linear-gradient(135deg, #DC2626 0%, #991B1B 100%)',
              }}
              className="btn-squish w-full py-2.5 rounded-xl border-2 border-[#FBBF24] font-display font-extrabold text-xs tracking-[0.14em] text-[#F4F1EA] shadow-[0_6px_20px_rgba(220,38,38,0.38)] hover:brightness-110 cursor-pointer"
            >
              ⚔ LAUNCH WAVE {bp.wave} RAID
            </button>
          ) : (
            <p className="text-center text-[11px] font-bold text-[#FCA5A5]">
              Raid currently in progress! Defend the Dungeon Core!
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

interface RankTrialPopoverProps {
  gold: number;
  might: number;
  trophiesD: number;
  onClose: () => void;
}

export function RankTrialPopover({
  gold,
  might,
  trophiesD,
  onClose,
}: RankTrialPopoverProps) {
  const hasGold = gold >= 200;
  const hasMight = might >= 350;
  const hasTrophy = trophiesD >= 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="rank-trial-heading"
      onClick={onClose}
      className="fixed inset-0 z-30 flex items-start justify-start p-4 sm:p-6 pt-[18vh] bg-[#0B0C12]/38"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-pop w-full max-w-[360px] rounded-2xl bg-[#151722]/96 border-2 border-[#C89B3C] shadow-[0_20px_54px_rgba(0,0,0,0.88)] overflow-hidden"
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#292D3F] bg-[#141620]">
          <h3
            id="rank-trial-heading"
            className="font-display font-extrabold text-sm tracking-[0.12em] text-[#FBBF24]"
          >
            RANK E → D TRIAL PREVIEW
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Rank Trial preview"
            className="btn-squish w-8 h-8 rounded-lg bg-[#222536] hover:bg-[#EF4444] border border-[#3C4257] text-[#F4F1EA] text-sm font-bold flex items-center justify-center cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="px-4 py-4 space-y-3 text-xs sm:text-sm">
          <div className="flex items-center justify-between">
            <span className="text-[#9CA3AF]">Living Monster Might:</span>
            <span
              className={`font-mono-num font-bold ${
                hasMight ? 'text-[#10B981]' : 'text-[#F4F1EA]'
              }`}
            >
              {might} / 350 {hasMight ? '✓' : ''}
            </span>
          </div>

          <div className="flex items-center justify-between border-t border-[#292D3F] pt-2.5">
            <span className="text-[#9CA3AF]">Gold Tribute:</span>
            <span
              className={`font-mono-num font-bold ${
                hasGold ? 'text-[#10B981]' : 'text-[#FBBF24]'
              }`}
            >
              200 G {hasGold ? '✓' : ''}
            </span>
          </div>

          <div className="flex items-center justify-between border-t border-[#292D3F] pt-2.5 gap-3">
            <span className="text-[#9CA3AF] shrink-0">Rank D Trophy:</span>
            <span
              className={`font-mono-num font-bold text-right ${
                hasTrophy ? 'text-[#10B981]' : 'text-[#F4F1EA]'
              }`}
            >
              {trophiesD} / 1 {hasTrophy ? '✓' : '(Wave 4+)'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

interface PauseOverlayProps {
  wave: number;
  rank: string;
  gold: number;
  onResume: () => void;
  onOpenLedger: () => void;
  onOpenSettings: () => void;
  onReturnToMainMenu: () => void;
}

export function PauseOverlay({
  wave,
  rank,
  gold,
  onResume,
  onOpenLedger,
  onOpenSettings,
  onReturnToMainMenu,
}: PauseOverlayProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-heading"
      className="fixed inset-0 z-35 flex items-center justify-center bg-[#0B0C12]/75 p-4"
    >
      <div className="animate-modal-pop w-full max-w-[440px] rounded-2xl bg-[#151722] border-2 border-[#C89B3C] ring-1 ring-inset ring-[#C89B3C]/30 shadow-[0_24px_68px_rgba(0,0,0,0.9),0_0_40px_rgba(139,92,246,0.22)] px-6 sm:px-8 py-6 sm:py-7 flex flex-col items-center text-center">
        <CoreCrestEmblem className="w-12 h-12 mb-2" showSpinningRing={false} />

        <h2
          id="pause-heading"
          className="font-display font-extrabold text-xl sm:text-2xl tracking-[0.16em] text-[#FBBF24] chiseled-title"
        >
          DUNGEON PAUSED
        </h2>
        <p className="font-mono-num text-xs sm:text-sm text-[#9CA3AF] mt-1 mb-5">
          Wave {wave} • Rank {rank} • {gold.toLocaleString()} Gold
        </p>

        <div className="w-[84%] flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            style={{
              background:
                'linear-gradient(135deg, #7C3AED 0%, #6D28D9 48%, #4C1D95 100%)',
            }}
            className="btn-squish min-h-[48px] w-full px-5 py-2.5 rounded-xl border-2 border-[#FBBF24] font-display font-extrabold text-xs sm:text-sm tracking-[0.14em] text-[#F4F1EA] shadow-[0_8px_22px_rgba(139,92,246,0.36)] hover:brightness-110 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4F1EA]"
          >
            RESUME DUNGEON
          </button>

          <button
            type="button"
            data-testid="pause-overlord-ledger-btn"
            onClick={onOpenLedger}
            className="btn-squish min-h-[46px] w-full px-5 py-2.5 rounded-xl bg-[#222536] hover:bg-[#2C3046] border border-[#FBBF24]/85 hover:border-[#FEF08A] font-display font-bold text-xs sm:text-sm tracking-[0.14em] text-[#FBBF24] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24]"
          >
            OVERLORD LEDGER
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="btn-squish min-h-[46px] w-full px-5 py-2.5 rounded-xl bg-[#222536] hover:bg-[#2C3046] border border-[#C89B3C] hover:border-[#FBBF24] font-display font-bold text-xs sm:text-sm tracking-[0.14em] text-[#F4F1EA] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24]"
          >
            SETTINGS
          </button>

          <button
            type="button"
            onClick={onReturnToMainMenu}
            className="btn-squish min-h-[46px] w-full px-5 py-2.5 rounded-xl bg-[#1A1D2B] hover:bg-[#2A1A22] border border-[#EF4444]/65 hover:border-[#EF4444] font-display font-bold text-xs sm:text-sm tracking-[0.12em] text-[#F4F1EA] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF4444]"
          >
            RETURN TO MAIN MENU
          </button>
        </div>
      </div>
    </div>
  );
}
