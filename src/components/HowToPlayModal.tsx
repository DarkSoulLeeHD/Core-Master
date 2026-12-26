import { useEffect, useRef, useState } from 'react';
import { HOW_TO_PLAY_PAGES } from '../game/codexData';
import { HowToPlayIllustration } from './GameIcons';

interface HowToPlayModalProps {
  onClose: () => void;
  onPlayClick: () => void;
  onPlayDisabledFeedback: () => void;
  onReplayOnboarding?: () => void;
}

export function HowToPlayModal({
  onClose,
  onPlayClick,
  onPlayDisabledFeedback,
  onReplayOnboarding,
}: HowToPlayModalProps) {
  const [pageIndex, setPageIndex] = useState(0);
  const [shakePrev, setShakePrev] = useState(false);
  const swipeStartXRef = useRef<number | null>(null);

  const totalPages = HOW_TO_PLAY_PAGES.length;
  const currentPage = HOW_TO_PLAY_PAGES[pageIndex];
  const isFirst = pageIndex === 0;
  const isLast = pageIndex === totalPages - 1;

  const goPrev = () => {
    if (isFirst) {
      onPlayDisabledFeedback();
      setShakePrev(false);
      requestAnimationFrame(() => setShakePrev(true));
      return;
    }
    onPlayClick();
    setPageIndex((i) => Math.max(0, i - 1));
  };

  const goNext = () => {
    if (isLast) {
      onPlayClick();
      onClose();
      return;
    }
    onPlayClick();
    setPageIndex((i) => Math.min(totalPages - 1, i + 1));
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (pageIndex > 0) {
          onPlayClick();
          setPageIndex((i) => Math.max(0, i - 1));
        }
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (pageIndex < totalPages - 1) {
          onPlayClick();
          setPageIndex((i) => Math.min(totalPages - 1, i + 1));
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pageIndex, totalPages, onPlayClick]);

  const handlePointerDown = (e: React.PointerEvent) => {
    swipeStartXRef.current = e.clientX;
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (swipeStartXRef.current === null) return;
    const dx = e.clientX - swipeStartXRef.current;
    swipeStartXRef.current = null;
    if (dx < -44 && !isLast) {
      onPlayClick();
      setPageIndex((i) => Math.min(totalPages - 1, i + 1));
    } else if (dx > 44 && !isFirst) {
      onPlayClick();
      setPageIndex((i) => Math.max(0, i - 1));
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="how-to-play-heading"
      onClick={onClose}
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0B0C12]/72 p-4 sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        className="animate-modal-pop w-full max-w-[740px] max-h-[84vh] rounded-2xl bg-[#151722] border-2 border-[#C89B3C] shadow-[0_24px_64px_rgba(0,0,0,0.85),0_0_40px_rgba(139,92,246,0.2)] flex flex-col overflow-hidden"
      >
        {/* Header Bar */}
        <div className="flex items-center justify-between px-5 sm:px-7 py-3.5 sm:py-4 border-b border-[#292D3F] bg-[#141620]">
          <div className="flex items-center gap-3 min-w-0">
            <h2
              id="how-to-play-heading"
              className="font-display font-extrabold tracking-[0.14em] text-sm sm:text-lg text-[#FBBF24] truncate"
            >
              OVERLORD&apos;S FIELD GUIDE
            </h2>
            <span className="font-mono-num text-xs text-[#9CA3AF] whitespace-nowrap">
              {pageIndex + 1} / {totalPages}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close How To Play guide"
            className="btn-squish w-10 h-10 rounded-lg bg-[#222536] hover:bg-[#EF4444] active:bg-[#EF4444] border border-[#3C4257] hover:border-[#F87171] text-[#F4F1EA] flex items-center justify-center font-bold text-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] cursor-pointer shrink-0"
          >
            ✕
          </button>
        </div>

        {/* Content Stage (Swipeable Illustrated Card) */}
        <div className="flex-1 flex flex-col sm:flex-row items-center justify-center gap-5 sm:gap-7 px-6 sm:px-9 py-6 sm:py-8 overflow-y-auto obsidian-scroll">
          <div className="shrink-0 flex items-center justify-center p-2 rounded-2xl bg-[#141620] border border-[#292D3F] shadow-[inset_0_0_24px_rgba(139,92,246,0.12)]">
            <HowToPlayIllustration iconKey={currentPage.iconKey} />
          </div>

          <div className="flex flex-col text-center sm:text-left max-w-md">
            <span className="font-mono-num text-[11px] font-semibold tracking-[0.18em] text-[#C89B3C] uppercase mb-1.5">
              Chapter 0{currentPage.id}
            </span>
            <h3 className="font-display font-extrabold text-base sm:text-xl tracking-[0.08em] text-[#F4F1EA] mb-2.5 leading-snug">
              {currentPage.title}
            </h3>
            <p className="text-xs sm:text-sm text-[#D1D5DB] leading-relaxed">
              {currentPage.body}
            </p>
          </div>
        </div>

        {/* Footer Navigation */}
        <div className="flex items-center justify-between px-5 sm:px-7 py-3.5 sm:py-4 border-t border-[#292D3F] bg-[#141620]">
          <button
            type="button"
            onClick={goPrev}
            aria-disabled={isFirst}
            className={`btn-squish min-w-[100px] min-h-[42px] px-4 py-2 rounded-xl bg-[#222536] border border-[#C89B3C]/80 font-bold text-xs sm:text-sm tracking-[0.1em] text-[#F4F1EA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] cursor-pointer whitespace-nowrap ${
              isFirst ? 'opacity-35 hover:opacity-45' : 'hover:border-[#FBBF24] hover:bg-[#2B2F44]'
            } ${shakePrev ? 'animate-gentle-shake' : ''}`}
          >
            ‹ PREV
          </button>

          {/* 4 Interactive Progress Dots + Optional Replay Wave 1 Tips */}
          <div className="flex flex-col items-center gap-1.5">
            <div className="flex items-center gap-2.5" role="tablist" aria-label="Guide pages">
              {HOW_TO_PLAY_PAGES.map((p, idx) => {
                const active = idx === pageIndex;
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-label={`Page ${idx + 1}: ${p.title}`}
                    onClick={() => {
                      onPlayClick();
                      setPageIndex(idx);
                    }}
                    className={`h-2.5 rounded-full transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] ${
                      active
                        ? 'w-7 bg-[#FBBF24] shadow-[0_0_10px_rgba(251,191,36,0.75)]'
                        : 'w-2.5 bg-[#3C4257] hover:bg-[#9CA3AF]'
                    }`}
                  />
                );
              })}
            </div>
            {onReplayOnboarding && (
              <button
                type="button"
                data-testid="replay-onboarding-btn"
                onClick={() => {
                  onPlayClick();
                  onReplayOnboarding();
                }}
                className="text-[10px] font-bold tracking-[0.12em] text-[#9CA3AF] hover:text-[#FBBF24] underline underline-offset-2 cursor-pointer"
              >
                REPLAY WAVE 1 TIPS
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={goNext}
            className={`btn-squish min-w-[106px] min-h-[42px] px-4 py-2 rounded-xl font-bold text-xs sm:text-sm tracking-[0.1em] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4F1EA] cursor-pointer whitespace-nowrap ${
              isLast
                ? 'bg-[#FBBF24] hover:bg-[#FCD34D] text-[#0B0C12] border border-[#FEF08A] shadow-[0_0_18px_rgba(251,191,36,0.42)]'
                : 'bg-[#222536] hover:bg-[#2B2F44] text-[#F4F1EA] border border-[#C89B3C] hover:border-[#FBBF24]'
            }`}
          >
            {isLast ? 'GOT IT!' : 'NEXT ›'}
          </button>
        </div>
      </div>
    </div>
  );
}
