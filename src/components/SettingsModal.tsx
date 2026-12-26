import { useEffect, useState } from 'react';
import type { DungeonSaveData, GameSettings, VisualQuality } from '../game/settings';
import { ForgedGearIcon } from './GameIcons';

interface SettingsModalProps {
  settings: GameSettings;
  saveData: DungeonSaveData | null;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onSfxSliderRelease: () => void;
  onHapticsEnabledNow: () => void;
  onPlayClick: () => void;
  onPlayDisabledFeedback: () => void;
  onResetProgress: () => void;
  onClose: () => void;
}

export function SettingsModal({
  settings,
  saveData,
  onUpdateSettings,
  onSfxSliderRelease,
  onHapticsEnabledNow,
  onPlayClick,
  onPlayDisabledFeedback,
  onResetProgress,
  onClose,
}: SettingsModalProps) {
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [confirmEraseOpen, setConfirmEraseOpen] = useState(false);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const effectiveMusic = settings.muted ? 0 : settings.musicVolume;
  const effectiveSfx = settings.muted ? 0 : settings.sfxVolume;

  const handleMusicChange = (val: number) => {
    onUpdateSettings({
      musicVolume: val,
      muted: val > 0 ? false : settings.muted,
    });
  };

  const handleSfxChange = (val: number) => {
    onUpdateSettings({
      sfxVolume: val,
      muted: val > 0 ? false : settings.muted,
    });
  };

  const handleToggleHaptics = () => {
    const next = !settings.hapticsEnabled;
    onUpdateSettings({ hapticsEnabled: next });
    onPlayClick();
    if (next) {
      onHapticsEnabledNow();
    }
  };

  const handleQualityChange = (q: VisualQuality) => {
    if (settings.visualQuality === q) return;
    onUpdateSettings({ visualQuality: q });
    onPlayClick();
  };

  const handleToggleAutoRaid = () => {
    onUpdateSettings({ autoStartNextRaid: !settings.autoStartNextRaid });
    onPlayClick();
  };

  const handleResetButtonClick = () => {
    if (!saveData) {
      onPlayDisabledFeedback();
      setToastMessage('Start a dungeon first before resetting progress.');
      return;
    }
    onPlayClick();
    setConfirmEraseOpen(true);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-heading"
      onClick={onClose}
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0B0C12]/72 p-4 sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-pop relative w-full max-w-[660px] max-h-[84vh] rounded-2xl bg-[#151722] border-2 border-[#C89B3C] shadow-[0_24px_64px_rgba(0,0,0,0.85),0_0_40px_rgba(139,92,246,0.18)] flex flex-col overflow-hidden"
      >
        {/* Header Bar */}
        <div className="flex items-center justify-between px-5 sm:px-7 py-3.5 sm:py-4 border-b border-[#292D3F] bg-[#141620]">
          <div className="flex items-center gap-2.5">
            <ForgedGearIcon className="w-5 h-5 sm:w-6 sm:h-6" />
            <h2
              id="settings-heading"
              className="font-display font-extrabold tracking-[0.14em] text-base sm:text-xl text-[#F4F1EA]"
            >
              SETTINGS
            </h2>
            {settings.muted && (
              <span className="font-mono-num text-[11px] font-bold tracking-wider text-[#EF4444] ml-2">
                MUTED
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings"
            className="btn-squish w-10 h-10 rounded-lg bg-[#222536] hover:bg-[#EF4444] active:bg-[#EF4444] border border-[#3C4257] hover:border-[#F87171] text-[#F4F1EA] flex items-center justify-center font-bold text-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] cursor-pointer shrink-0"
          >
            ✕
          </button>
        </div>

        {/* Scrollable Controls List */}
        <div className="flex-1 overflow-y-auto obsidian-scroll px-5 sm:px-7 py-4 sm:py-5 space-y-4">
          {/* 1. Music Volume */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="music-volume-slider"
                className="text-xs sm:text-sm font-bold text-[#F4F1EA] tracking-wide"
              >
                Music Volume
              </label>
              <span className="font-mono-num text-xs sm:text-sm font-bold text-[#FBBF24]">
                {effectiveMusic}%
              </span>
            </div>
            <input
              id="music-volume-slider"
              type="range"
              min={0}
              max={100}
              step={1}
              value={effectiveMusic}
              onChange={(e) => handleMusicChange(Number(e.target.value))}
              style={{
                background: `linear-gradient(90deg, #8B5CF6 0%, #FBBF24 ${effectiveMusic}%, #292D3F ${effectiveMusic}%, #292D3F 100%)`,
              }}
              className="obsidian-slider w-full"
            />
          </div>

          {/* 2. Sound Effects Volume */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="sfx-volume-slider"
                className="text-xs sm:text-sm font-bold text-[#F4F1EA] tracking-wide"
              >
                Sound Effects Volume
              </label>
              <span className="font-mono-num text-xs sm:text-sm font-bold text-[#FBBF24]">
                {effectiveSfx}%
              </span>
            </div>
            <input
              id="sfx-volume-slider"
              type="range"
              min={0}
              max={100}
              step={1}
              value={effectiveSfx}
              onChange={(e) => handleSfxChange(Number(e.target.value))}
              onPointerUp={onSfxSliderRelease}
              onKeyUp={onSfxSliderRelease}
              style={{
                background: `linear-gradient(90deg, #8B5CF6 0%, #FBBF24 ${effectiveSfx}%, #292D3F ${effectiveSfx}%, #292D3F 100%)`,
              }}
              className="obsidian-slider w-full"
            />
          </div>

          <div className="h-[1px] bg-[#292D3F]" />

          {/* 3. Phone Vibrations (Haptics) */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <span className="block text-xs sm:text-sm font-bold text-[#F4F1EA]">
                Phone Vibrations (Haptics)
              </span>
              <span className="block text-[11px] text-[#9CA3AF]">
                Tactile pulse on primary controls and switches.
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.hapticsEnabled}
              aria-label="Phone Vibrations (Haptics)"
              onClick={handleToggleHaptics}
              className={`btn-squish relative inline-flex items-center w-16 h-9 rounded-full p-1 transition-colors duration-200 border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] shrink-0 ${
                settings.hapticsEnabled
                  ? 'bg-[#10B981] border-[#34D399] shadow-[0_0_14px_rgba(16,185,129,0.4)]'
                  : 'bg-[#3C4257] border-[#4B5563]'
              }`}
            >
              <span
                className={`w-6 h-6 rounded-full bg-[#F4F1EA] shadow-md transition-transform duration-200 ${
                  settings.hapticsEnabled ? 'translate-x-7' : 'translate-x-0'
                }`}
              />
              <span className="sr-only">
                {settings.hapticsEnabled ? 'ON' : 'OFF'}
              </span>
            </button>
          </div>

          {/* 4. Visual Quality: HIGH vs BATTERY SAVER */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <span className="block text-xs sm:text-sm font-bold text-[#F4F1EA]">
                Visual Quality
              </span>
              <span className="block text-[11px] text-[#9CA3AF]">
                {settings.visualQuality === 'high'
                  ? 'Full torch lighting flicker & 100% rising embers.'
                  : 'Reduced embers & softer brazier light updates.'}
              </span>
            </div>
            <div
              role="group"
              aria-label="Visual Quality"
              className="inline-flex rounded-xl bg-[#141620] border border-[#3C4257] p-1 shrink-0"
            >
              <button
                type="button"
                aria-pressed={settings.visualQuality === 'high'}
                onClick={() => handleQualityChange('high')}
                className={`px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold tracking-wider transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] ${
                  settings.visualQuality === 'high'
                    ? 'bg-[#8B5CF6] text-[#F4F1EA] shadow-[0_0_12px_rgba(139,92,246,0.45)]'
                    : 'text-[#9CA3AF] hover:text-[#F4F1EA]'
                }`}
              >
                HIGH
              </button>
              <button
                type="button"
                aria-pressed={settings.visualQuality === 'battery'}
                onClick={() => handleQualityChange('battery')}
                className={`px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold tracking-wider transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] ${
                  settings.visualQuality === 'battery'
                    ? 'bg-[#10B981] text-[#0B0C12] shadow-[0_0_12px_rgba(16,185,129,0.4)]'
                    : 'text-[#9CA3AF] hover:text-[#F4F1EA]'
                }`}
              >
                BATTERY SAVER
              </button>
            </div>
          </div>

          {/* 5. Auto-Start Next Raid */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <span className="block text-xs sm:text-sm font-bold text-[#F4F1EA]">
                Auto-Start Next Raid
              </span>
              <span className="block text-[11px] text-[#9CA3AF]">
                Automatically starts the next wave after a 10s prep countdown.
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.autoStartNextRaid}
              aria-label="Auto-Start Next Raid"
              onClick={handleToggleAutoRaid}
              className={`btn-squish relative inline-flex items-center w-16 h-9 rounded-full p-1 transition-colors duration-200 border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] shrink-0 ${
                settings.autoStartNextRaid
                  ? 'bg-[#10B981] border-[#34D399] shadow-[0_0_14px_rgba(16,185,129,0.4)]'
                  : 'bg-[#3C4257] border-[#4B5563]'
              }`}
            >
              <span
                className={`w-6 h-6 rounded-full bg-[#F4F1EA] shadow-md transition-transform duration-200 ${
                  settings.autoStartNextRaid ? 'translate-x-7' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Bottom Danger Zone */}
        <div className="px-5 sm:px-7 py-3.5 border-t border-[#292D3F] bg-[#141620] flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={handleResetButtonClick}
            className={`btn-squish min-h-[42px] px-5 py-2 rounded-xl border font-bold text-xs sm:text-sm tracking-[0.1em] flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF4444] cursor-pointer whitespace-nowrap ${
              saveData
                ? 'bg-[#2A151B] hover:bg-[#3A1922] border-[#EF4444] text-[#FCA5A5]'
                : 'bg-[#1E1A22] border-[#EF4444]/60 text-[#F4F1EA] opacity-45 hover:opacity-60'
            }`}
          >
            {!saveData && (
              <svg viewBox="0 0 20 20" className="w-4 h-4 shrink-0" fill="none" aria-hidden="true">
                <rect x="4" y="9" width="12" height="8" rx="1.5" stroke="#EF4444" strokeWidth="1.6" />
                <path d="M7 9V6.5C7 4.8 8.3 3.5 10 3.5C11.7 3.5 13 4.8 13 6.5V9" stroke="#EF4444" strokeWidth="1.6" />
              </svg>
            )}
            <span>RESET DUNGEON PROGRESS</span>
          </button>

          {!saveData && (
            <span className="font-mono-num text-[10px] tracking-[0.14em] uppercase text-[#9CA3AF]">
              NO SAVED DUNGEON YET
            </span>
          )}
        </div>

        {/* Gentle non-blocking toast for fresh players */}
        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className="absolute top-[62px] left-1/2 -translate-x-1/2 z-20 px-4 py-2 rounded-xl bg-[#222536] border border-[#FBBF24] text-xs font-semibold text-[#F4F1EA] shadow-[0_10px_28px_rgba(0,0,0,0.88)] whitespace-nowrap"
          >
            {toastMessage}
          </div>
        )}

        {/* 2-Step Confirmation Popup when Save Data exists */}
        {confirmEraseOpen && (
          <div
            role="alertdialog"
            aria-modal="true"
            aria-label="Confirm Erase Progress"
            className="absolute inset-0 z-30 flex items-center justify-center bg-[#0B0C12]/88 p-6"
          >
            <div className="animate-modal-pop w-full max-w-sm rounded-2xl bg-[#151722] border-2 border-[#EF4444] p-6 text-center shadow-[0_18px_48px_rgba(0,0,0,0.9)]">
              <h3 className="font-display font-extrabold text-base sm:text-lg text-[#EF4444] tracking-[0.1em] mb-2">
                ERASE DUNGEON SAVE?
              </h3>
              <p className="text-xs sm:text-sm text-[#D1D5DB] mb-5 leading-relaxed">
                Erase your entire Dungeon, Gold, Monsters &amp; Codex?
              </p>
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    onPlayClick();
                    setConfirmEraseOpen(false);
                  }}
                  className="btn-squish flex-1 min-h-[42px] px-4 py-2 rounded-xl bg-[#222536] hover:bg-[#2E3247] border border-[#C89B3C] font-bold text-xs tracking-wider text-[#F4F1EA] cursor-pointer"
                >
                  CANCEL
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResetProgress();
                    setConfirmEraseOpen(false);
                    setToastMessage('Dungeon progress erased.');
                  }}
                  className="btn-squish flex-1 min-h-[42px] px-4 py-2 rounded-xl bg-[#EF4444] hover:bg-[#DC2626] border border-[#FCA5A5] font-bold text-xs tracking-wider text-[#F4F1EA] cursor-pointer"
                >
                  YES, ERASE ALL
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
