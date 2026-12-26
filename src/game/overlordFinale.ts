import type { PlacedMonster } from './dungeonState';
import type { DungeonRank } from './shopCatalog';

export const ONBOARDING_INITIATION_BONUS_GOLD = 50;

export type OnboardingStepNumber = 1 | 2 | 3;

export interface OnboardingState {
  status: 'active' | 'completed' | 'skipped';
  step: OnboardingStepNumber;
  rewardClaimed: boolean;
}

export type OnboardingHighlightTarget =
  | 'shop'
  | 'start_raid'
  | 'shadow_bolt'
  | 'vault'
  | 'rank'
  | null;

export interface FallenMinionRecord {
  name: string;
  level: number;
  stage: number;
  lostGearName?: string;
}

export interface OverlordLedgerStats {
  highestWaveReached: number;
  totalGoldPlundered: number;
  slainByRank: Record<DungeonRank, number>;
  ultraRareMagesSeen: number;
  adventurersCaptured: number;
  thrallsConverted: number;
  tacticalRecallsSaved: number;
  monstersLostForever: number;
  legendaryGearLost: number;
  sRankLootFound: number;
  lastFallen: FallenMinionRecord | null;
}

export function createEmptySlainByRank(): Record<DungeonRank, number> {
  return { E: 0, D: 0, C: 0, B: 0, A: 0, S: 0 };
}

export function createEmptyLedgerStats(): OverlordLedgerStats {
  return {
    highestWaveReached: 1,
    totalGoldPlundered: 0,
    slainByRank: createEmptySlainByRank(),
    ultraRareMagesSeen: 0,
    adventurersCaptured: 0,
    thrallsConverted: 0,
    tacticalRecallsSaved: 0,
    monstersLostForever: 0,
    legendaryGearLost: 0,
    sRankLootFound: 0,
    lastFallen: null,
  };
}

export function sanitizeLedgerStats(raw: unknown): OverlordLedgerStats {
  const base = createEmptyLedgerStats();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;
  const toInt = (v: unknown, min = 0) =>
    typeof v === 'number' && Number.isFinite(v) && v >= min ? Math.floor(v) : min;

  const slainRaw =
    obj.slainByRank && typeof obj.slainByRank === 'object'
      ? (obj.slainByRank as Record<string, unknown>)
      : {};

  let lastFallen: FallenMinionRecord | null = null;
  if (obj.lastFallen && typeof obj.lastFallen === 'object') {
    const lf = obj.lastFallen as Record<string, unknown>;
    if (typeof lf.name === 'string' && lf.name.trim().length > 0) {
      lastFallen = {
        name: lf.name.trim().slice(0, 48),
        level: toInt(lf.level, 1),
        stage: toInt(lf.stage, 1),
        lostGearName:
          typeof lf.lostGearName === 'string' && lf.lostGearName.trim().length > 0
            ? lf.lostGearName.trim().slice(0, 64)
            : undefined,
      };
    }
  }

  return {
    highestWaveReached: toInt(obj.highestWaveReached, 1),
    totalGoldPlundered: toInt(obj.totalGoldPlundered, 0),
    slainByRank: {
      E: toInt(slainRaw.E, 0),
      D: toInt(slainRaw.D, 0),
      C: toInt(slainRaw.C, 0),
      B: toInt(slainRaw.B, 0),
      A: toInt(slainRaw.A, 0),
      S: toInt(slainRaw.S, 0),
    },
    ultraRareMagesSeen: toInt(obj.ultraRareMagesSeen, 0),
    adventurersCaptured: toInt(obj.adventurersCaptured, 0),
    thrallsConverted: toInt(obj.thrallsConverted, 0),
    tacticalRecallsSaved: toInt(obj.tacticalRecallsSaved, 0),
    monstersLostForever: toInt(obj.monstersLostForever, 0),
    legendaryGearLost: toInt(obj.legendaryGearLost, 0),
    sRankLootFound: toInt(obj.sRankLootFound, 0),
    lastFallen,
  };
}

export function createInitialOnboardingState(isVeteranSave: boolean): OnboardingState {
  if (isVeteranSave) {
    return { status: 'completed', step: 3, rewardClaimed: true };
  }
  return { status: 'active', step: 1, rewardClaimed: false };
}

export function sanitizeOnboardingState(
  raw: unknown,
  savedWave: number,
): OnboardingState {
  if (!raw || typeof raw !== 'object') {
    // Existing Wave 2+ saves never get interrupted by Wave 1 onboarding
    return createInitialOnboardingState(savedWave >= 2);
  }
  const obj = raw as Record<string, unknown>;
  const status: OnboardingState['status'] =
    obj.status === 'active' || obj.status === 'completed' || obj.status === 'skipped'
      ? obj.status
      : savedWave >= 2
        ? 'completed'
        : 'active';
  const step: OnboardingStepNumber =
    obj.step === 1 || obj.step === 2 || obj.step === 3 ? obj.step : 1;
  const rewardClaimed =
    typeof obj.rewardClaimed === 'boolean' ? obj.rewardClaimed : status === 'completed';

  return { status, step, rewardClaimed };
}

export function computeTotalSlainAdventurers(ledger: OverlordLedgerStats): number {
  return (
    ledger.slainByRank.E +
    ledger.slainByRank.D +
    ledger.slainByRank.C +
    ledger.slainByRank.B +
    ledger.slainByRank.A +
    ledger.slainByRank.S
  );
}

export function computeStrongestLivingMinion(
  monsters: readonly PlacedMonster[],
): { monster: PlacedMonster; effectiveMight: number } | null {
  if (monsters.length === 0) return null;
  let best = monsters[0];
  let bestMight = best.might + (best.equippedItem?.mightBonus ?? 0);
  for (let i = 1; i < monsters.length; i++) {
    const m = monsters[i];
    const eff = m.might + (m.equippedItem?.mightBonus ?? 0);
    if (
      eff > bestMight ||
      (eff === bestMight && m.level > best.level) ||
      (eff === bestMight && m.level === best.level && m.stage > best.stage)
    ) {
      best = m;
      bestMight = eff;
    }
  }
  return { monster: best, effectiveMight: bestMight };
}

/**
 * Formats large HUD numbers cleanly (e.g. 950 -> "950", 1,250 -> "1,250",
 * 14,200 -> "14.2K", 125,000 -> "125K", 1,250,000 -> "1.2M") so compact pills never overflow.
 */
export function formatCompactStat(value: number): string {
  const safe = Math.max(0, Math.round(Number.isFinite(value) ? value : 0));
  if (safe >= 1_000_000) {
    const m = safe / 1_000_000;
    const formatted = m >= 100 ? Math.round(m).toString() : m.toFixed(1).replace(/\.0$/, '');
    return `${formatted}M`;
  }
  if (safe >= 10_000) {
    const k = safe / 1_000;
    const formatted = k >= 100 ? Math.round(k).toString() : k.toFixed(1).replace(/\.0$/, '');
    return `${formatted}K`;
  }
  return safe.toLocaleString('en-US');
}

export function resolveOnboardingHighlight(params: {
  onboarding: OnboardingState;
  raidMode: boolean;
  hasVaultLoot: boolean;
}): OnboardingHighlightTarget {
  const { onboarding, raidMode, hasVaultLoot } = params;
  if (onboarding.status !== 'active') return null;
  if (onboarding.step === 1) return 'shop';
  if (onboarding.step === 2) return raidMode ? 'shadow_bolt' : 'start_raid';
  return hasVaultLoot ? 'vault' : 'rank';
}

export function getEndlessWaveModifiers(wave: number, endlessUnlocked: boolean): {
  isEndlessExpedition: boolean;
  isEndlessBossWave: boolean;
  goldBonusMult: number;
  highRankLootBoost: number;
  ultraRareMageChance: number;
} {
  const isEndlessExpedition = endlessUnlocked && wave >= 27;
  if (!isEndlessExpedition) {
    return {
      isEndlessExpedition: false,
      isEndlessBossWave: false,
      goldBonusMult: 1.0,
      highRankLootBoost: 0,
      ultraRareMageChance: 0.015,
    };
  }
  return {
    isEndlessExpedition: true,
    isEndlessBossWave: (wave - 26) % 3 === 0,
    goldBonusMult: 1.25,
    highRankLootBoost: 0.14,
    ultraRareMageChance: 0.12,
  };
}

/**
 * Pure double-tap guard helper to prevent rapid double-spends or duplicate triggers
 * on irreversible or high-value buttons (Claim Rank, Evolve, Core Upgrade, Sell, Start Raid).
 */
export function createDoubleTapGuard(cooldownMs = 380): {
  allow: (actionKey: string, nowMs?: number) => boolean;
  reset: () => void;
} {
  const lastCalls = new Map<string, number>();
  return {
    allow(actionKey: string, nowMs = Date.now()): boolean {
      const prev = lastCalls.get(actionKey);
      if (prev !== undefined && nowMs - prev < cooldownMs) {
        return false;
      }
      lastCalls.set(actionKey, nowMs);
      return true;
    },
    reset(): void {
      lastCalls.clear();
    },
  };
}
