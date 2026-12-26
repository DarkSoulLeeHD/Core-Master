export interface SplashFrameState {
  elapsedMs: number;
  backdropGlowOpacity: number; // 0..0.22
  coreScale: number; // 0.65..1.04..1.0
  coreOpacity: number; // 0..1
  titleOpacity: number; // 0..1
  titleOffsetPercent: number; // 2.5..0
  subtitleOpacity: number; // 0..1
  barOpacity: number; // 0..1
  progressPercent: number; // 0..100
  statusText: string;
  showSkipHint: boolean;
  canSkip: boolean;
  overlayOpacity: number; // 1..0 during 2050..2400ms crossfade
  isComplete: boolean;
}

export const SPLASH_TOTAL_MS = 2400;
export const SPLASH_CROSSFADE_START_MS = 2050;
export const SPLASH_SKIP_ENABLE_MS = 600;

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

function easeOutBack(t: number): number {
  const x = clamp01(t);
  const c1 = 1.35;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

export function evaluateSplashState(elapsedMs: number): SplashFrameState {
  const t = Math.max(0, elapsedMs);

  // 0ms - 300ms: Radial amethyst glow fades from 0% to 22%
  const glowT = easeOutCubic(t / 300);
  const backdropGlowOpacity = glowT * 0.22;

  // 300ms - 900ms: Core crest scales 65% -> 100% with gentle bounce
  const coreT = clamp01((t - 300) / 600);
  const coreScale = t < 300 ? 0.65 : 0.65 + 0.35 * easeOutBack(coreT);
  const coreOpacity = clamp01((t - 260) / 260);

  // 900ms - 1350ms: CORE MASTER fades in & glides upward 2.5%
  const titleT = easeOutCubic((t - 900) / 450);
  const titleOpacity = titleT;
  const titleOffsetPercent = (1 - titleT) * 2.5;

  // 1050ms - 1400ms (150ms after title): SHADOW DUNGEON fades in
  const subtitleOpacity = easeOutCubic((t - 1050) / 350);

  // 1350ms - 2050ms: Progress bar fills 0% -> 100%
  const barOpacity = easeOutCubic((t - 1250) / 220);
  const progressT = clamp01((t - 1350) / 700);
  // Smooth ease-in-out curve for the loading bar
  const progressEased =
    progressT < 0.5
      ? 2 * progressT * progressT
      : 1 - Math.pow(-2 * progressT + 2, 2) / 2;
  const progressPercent = Math.round(progressEased * 100);

  let statusText = 'Awakening the Dungeon Core...';
  if (t >= 1980) {
    statusText = 'Ready.';
  } else if (t >= 1700) {
    statusText = 'Lighting Obsidian Braziers...';
  }

  const canSkip = t >= SPLASH_SKIP_ENABLE_MS && t < SPLASH_CROSSFADE_START_MS;
  const showSkipHint = t >= SPLASH_SKIP_ENABLE_MS && t < SPLASH_CROSSFADE_START_MS;

  // 2050ms - 2400ms: Cross-fade out over 350ms
  const crossfadeT = clamp01((t - SPLASH_CROSSFADE_START_MS) / 350);
  const overlayOpacity = 1 - crossfadeT;

  return {
    elapsedMs: t,
    backdropGlowOpacity,
    coreScale,
    coreOpacity,
    titleOpacity,
    titleOffsetPercent,
    subtitleOpacity,
    barOpacity,
    progressPercent,
    statusText,
    showSkipHint,
    canSkip,
    overlayOpacity,
    isComplete: t >= SPLASH_TOTAL_MS,
  };
}

// Pure 3D Diorama camera orbit helpers
export const MAX_DRAG_YAW_RAD = (45 * Math.PI) / 180;
export const MAX_DRAG_PITCH_RAD = (10 * Math.PI) / 180;
export const IDLE_SWAY_AMPLITUDE_RAD = (14 * Math.PI) / 180;
export const IDLE_SWAY_PERIOD_SEC = 14.0;

export function clampOrbitOffsets(
  yawRad: number,
  pitchRad: number,
): { yaw: number; pitch: number } {
  return {
    yaw: Math.max(-MAX_DRAG_YAW_RAD, Math.min(MAX_DRAG_YAW_RAD, yawRad)),
    pitch: Math.max(-MAX_DRAG_PITCH_RAD, Math.min(MAX_DRAG_PITCH_RAD, pitchRad)),
  };
}

export function computeIdleOrbitAngle(elapsedSec: number): number {
  return (
    Math.sin((elapsedSec * Math.PI * 2) / IDLE_SWAY_PERIOD_SEC) *
    IDLE_SWAY_AMPLITUDE_RAD
  );
}

export function dampScalar(
  current: number,
  target: number,
  lambda: number,
  dt: number,
): number {
  const alpha = 1 - Math.exp(-lambda * Math.max(0, dt));
  return current + (target - current) * alpha;
}
