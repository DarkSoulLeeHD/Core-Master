export const MAX_VISIBLE_HUD_TOASTS = 2;

export type HudNoticeKind =
  | 'codex'
  | 'loot'
  | 'capture'
  | 'permadeath'
  | 'rank'
  | 'ultra_rare'
  | 'info';

export interface HudQueuedNotice {
  id: number;
  kind: HudNoticeKind;
  title: string;
  subtitle?: string;
  accentHex: string;
  ultraRare?: boolean;
  durationMs: number;
}

export interface HudToastQueueState {
  visible: HudQueuedNotice[];
  pending: HudQueuedNotice[];
}

export function createHudToastQueue(): HudToastQueueState {
  return { visible: [], pending: [] };
}

const MAX_PENDING_TOASTS = 10;

function isHighPriorityNotice(kind: HudNoticeKind, ultraRare?: boolean): boolean {
  return Boolean(ultraRare) || kind === 'permadeath' || kind === 'ultra_rare' || kind === 'rank';
}

export function enqueueHudNotice(
  state: HudToastQueueState,
  notice: HudQueuedNotice,
  maxVisible: number = MAX_VISIBLE_HUD_TOASTS,
): HudToastQueueState {
  const duplicateVisible = state.visible.some(
    (item) => item.kind === notice.kind && item.title === notice.title && item.subtitle === notice.subtitle,
  );
  if (duplicateVisible) return state;

  if (state.visible.length < maxVisible) {
    return {
      visible: [...state.visible, notice],
      pending: state.pending,
    };
  }

  const nextPending = isHighPriorityNotice(notice.kind, notice.ultraRare)
    ? [notice, ...state.pending]
    : [...state.pending, notice];

  return {
    visible: state.visible,
    pending: nextPending.slice(0, MAX_PENDING_TOASTS),
  };
}

export function dismissHudNotice(
  state: HudToastQueueState,
  id: number,
  maxVisible: number = MAX_VISIBLE_HUD_TOASTS,
): HudToastQueueState {
  const nextVisible = state.visible.filter((item) => item.id !== id);
  const nextPending = state.pending.filter((item) => item.id !== id);

  while (nextVisible.length < maxVisible && nextPending.length > 0) {
    const promoted = nextPending.shift();
    if (promoted) {
      nextVisible.push(promoted);
    }
  }

  return {
    visible: nextVisible,
    pending: nextPending,
  };
}

/**
 * Smooth ease-out cubic integer roll-up for Gold and Might HUD counters.
 */
export function stepRollingNumber(start: number, target: number, progress: number): number {
  const t = Math.max(0, Math.min(1, progress));
  if (t >= 1) return Math.round(target);
  if (t <= 0) return Math.round(start);
  const eased = 1 - Math.pow(1 - t, 3);
  return Math.round(start + (target - start) * eased);
}
