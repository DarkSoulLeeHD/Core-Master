import { clampWalkZoom, WALK_ZOOM_DEFAULT } from './cryptPhysics';
import { sanitizeCodexProgress, type CodexProgress } from './codexData';
import type { PlacedMonster, PlacedStructure } from './dungeonState';
import type { LootItem } from './lootCatalog';
import type { CapturedPrisoner, TrophyCounts } from './progressionEngine';
import type { DungeonThemeId, RoomSizeId } from './shopCatalog';
import {
  formatCompactStat,
  sanitizeLedgerStats,
  sanitizeOnboardingState,
  type OnboardingState,
  type OverlordLedgerStats,
} from './overlordFinale';

export type VisualQuality = 'high' | 'battery';

export interface GameSettings {
  musicVolume: number; // 0..100
  sfxVolume: number; // 0..100
  hapticsEnabled: boolean;
  visualQuality: VisualQuality;
  autoStartNextRaid: boolean;
  muted: boolean;
  walkZoom: number; // 0.75..2.20
}

export interface DungeonSaveData {
  gold: number;
  rank: 'E' | 'D' | 'C' | 'B' | 'A' | 'S';
  wave: number;
  codexUnlockedCount: number;
  updatedAt: number;
  coreLevel?: number;
  activeRoomSize?: RoomSizeId;
  activeTheme?: DungeonThemeId;
  ownedThemes?: DungeonThemeId[];
  trophies?: TrophyCounts;
  structures?: PlacedStructure[];
  monsters?: PlacedMonster[];
  prisoners?: CapturedPrisoner[];
  lootVault?: LootItem[];
  unreadLootCount?: number;
  codex?: CodexProgress;
  ledger?: OverlordLedgerStats;
  endlessModeUnlocked?: boolean;
  rankSVictoryShown?: boolean;
  onboarding?: OnboardingState;
}

export const SETTINGS_STORAGE_KEY = 'coremaster_settings_v1';
export const SAVE_STORAGE_KEY = 'coremaster_save_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  musicVolume: 70,
  sfxVolume: 85,
  hapticsEnabled: true,
  visualQuality: 'high',
  autoStartNextRaid: false,
  muted: false,
  walkZoom: WALK_ZOOM_DEFAULT,
};

export function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function sanitizeSettings(raw: unknown): GameSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_SETTINGS };
  }
  const obj = raw as Record<string, unknown>;
  const musicVolume =
    typeof obj.musicVolume === 'number'
      ? clampVolume(obj.musicVolume)
      : DEFAULT_SETTINGS.musicVolume;
  const sfxVolume =
    typeof obj.sfxVolume === 'number'
      ? clampVolume(obj.sfxVolume)
      : DEFAULT_SETTINGS.sfxVolume;
  const hapticsEnabled =
    typeof obj.hapticsEnabled === 'boolean'
      ? obj.hapticsEnabled
      : DEFAULT_SETTINGS.hapticsEnabled;
  const visualQuality: VisualQuality =
    obj.visualQuality === 'battery' ? 'battery' : 'high';
  const autoStartNextRaid =
    typeof obj.autoStartNextRaid === 'boolean'
      ? obj.autoStartNextRaid
      : DEFAULT_SETTINGS.autoStartNextRaid;
  const muted =
    typeof obj.muted === 'boolean' ? obj.muted : DEFAULT_SETTINGS.muted;
  const walkZoom =
    typeof obj.walkZoom === 'number'
      ? clampWalkZoom(obj.walkZoom)
      : DEFAULT_SETTINGS.walkZoom;

  return {
    musicVolume,
    sfxVolume,
    hapticsEnabled,
    visualQuality,
    autoStartNextRaid,
    muted,
    walkZoom,
  };
}

export function loadSettings(): GameSettings {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ...DEFAULT_SETTINGS };
    }
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return sanitizeSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify(sanitizeSettings(settings)),
    );
  } catch {
    // Ignore storage quota or privacy-mode errors gracefully
  }
}

export function sanitizeSaveData(raw: unknown): DungeonSaveData | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const validRanks = new Set(['E', 'D', 'C', 'B', 'A', 'S']);
  const rank =
    typeof obj.rank === 'string' && validRanks.has(obj.rank)
      ? (obj.rank as DungeonSaveData['rank'])
      : null;
  if (!rank) return null;
  const wave =
    typeof obj.wave === 'number' && Number.isFinite(obj.wave) && obj.wave >= 1
      ? Math.floor(obj.wave)
      : 1;
  const gold =
    typeof obj.gold === 'number' && Number.isFinite(obj.gold) && obj.gold >= 0
      ? Math.floor(obj.gold)
      : 280;
  const codexUnlockedCount =
    typeof obj.codexUnlockedCount === 'number' &&
    Number.isFinite(obj.codexUnlockedCount) &&
    obj.codexUnlockedCount >= 0
      ? Math.floor(obj.codexUnlockedCount)
      : 0;
  const updatedAt =
    typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt)
      ? obj.updatedAt
      : Date.now();

  const result: DungeonSaveData = {
    gold,
    rank,
    wave,
    codexUnlockedCount,
    updatedAt,
  };

  if (
    typeof obj.coreLevel === 'number' &&
    Number.isFinite(obj.coreLevel) &&
    obj.coreLevel >= 1 &&
    obj.coreLevel <= 6
  ) {
    result.coreLevel = Math.floor(obj.coreLevel);
  }
  const validRooms = new Set(['11x13', 'deep_caverns', 'chasm', 'abyssal_hollow']);
  if (typeof obj.activeRoomSize === 'string' && validRooms.has(obj.activeRoomSize)) {
    result.activeRoomSize = obj.activeRoomSize as RoomSizeId;
  }
  const validThemes = new Set([
    'obsidian_crypt',
    'cursed_catacombs',
    'magma_forge',
    'abyssal_citadel',
  ]);
  if (typeof obj.activeTheme === 'string' && validThemes.has(obj.activeTheme)) {
    result.activeTheme = obj.activeTheme as DungeonThemeId;
  }
  if (Array.isArray(obj.ownedThemes)) {
    const cleaned = obj.ownedThemes.filter(
      (t): t is DungeonThemeId => typeof t === 'string' && validThemes.has(t),
    );
    if (cleaned.length > 0) result.ownedThemes = cleaned;
  }
  if (obj.trophies && typeof obj.trophies === 'object') {
    const tr = obj.trophies as Record<string, unknown>;
    const toInt = (v: unknown) =>
      typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0;
    result.trophies = {
      D: toInt(tr.D),
      C: toInt(tr.C),
      B: toInt(tr.B),
      A: toInt(tr.A),
      S: toInt(tr.S),
    };
  }
  if (Array.isArray(obj.structures)) {
    result.structures = obj.structures as PlacedStructure[];
  }
  if (Array.isArray(obj.monsters)) {
    result.monsters = obj.monsters as PlacedMonster[];
  }
  if (Array.isArray(obj.prisoners)) {
    result.prisoners = obj.prisoners as CapturedPrisoner[];
  }
  if (Array.isArray(obj.lootVault)) {
    result.lootVault = obj.lootVault as LootItem[];
  }
  if (
    typeof obj.unreadLootCount === 'number' &&
    Number.isFinite(obj.unreadLootCount) &&
    obj.unreadLootCount >= 0
  ) {
    result.unreadLootCount = Math.floor(obj.unreadLootCount);
  }
  if (obj.codex && typeof obj.codex === 'object') {
    result.codex = sanitizeCodexProgress(obj.codex);
  }
  if (obj.ledger && typeof obj.ledger === 'object') {
    result.ledger = sanitizeLedgerStats(obj.ledger);
  }
  if (typeof obj.endlessModeUnlocked === 'boolean') {
    result.endlessModeUnlocked = obj.endlessModeUnlocked;
  }
  if (typeof obj.rankSVictoryShown === 'boolean') {
    result.rankSVictoryShown = obj.rankSVictoryShown;
  }
  if (obj.onboarding && typeof obj.onboarding === 'object') {
    result.onboarding = sanitizeOnboardingState(obj.onboarding, wave);
  }

  return result;
}

export function loadSaveData(): DungeonSaveData | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return null;
    return sanitizeSaveData(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveSaveData(data: DungeonSaveData): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const sanitized = sanitizeSaveData(data);
    if (!sanitized) return;
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(sanitized));
  } catch {
    // Ignore storage quota or privacy-mode errors gracefully
  }
}

export function clearSaveData(): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(SAVE_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function getEffectiveMusicGain(settings: GameSettings): number {
  if (settings.muted) return 0;
  return clampVolume(settings.musicVolume) / 100;
}

export function getEffectiveSfxGain(settings: GameSettings): number {
  if (settings.muted) return 0;
  return clampVolume(settings.sfxVolume) / 100;
}

export function getOverlordStatusLabel(saveData: DungeonSaveData | null): string {
  if (!saveData) {
    return 'RANK E • NEW OVERLORD';
  }
  if (saveData.endlessModeUnlocked) {
    return `RANK ${saveData.rank} ★ OVERLORD • WAVE ${saveData.wave}`;
  }
  return `RANK ${saveData.rank} • WAVE ${saveData.wave}`;
}

export function getEnterDungeonMeta(saveData: DungeonSaveData | null): {
  label: string;
  subtitle: string | null;
} {
  if (!saveData) {
    return {
      label: 'ENTER DUNGEON',
      subtitle: null,
    };
  }
  return {
    label: 'CONTINUE DUNGEON',
    subtitle: `Wave ${saveData.wave} • Rank ${saveData.rank} • ${formatCompactStat(saveData.gold)} Gold`,
  };
}
