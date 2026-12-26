import { useEffect, useState } from 'react';
import { SmallAmethystDiamond } from './GameIcons';

interface LandscapeGuardProps {
  onPortraitChange?: (isPortrait: boolean) => void;
}

export function LandscapeGuard({ onPortraitChange }: LandscapeGuardProps) {
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);

  useEffect(() => {
    const check = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const portrait = h > w && w < 768;
      setIsPortraitMobile(portrait);
      onPortraitChange?.(portrait);
    };
    check();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
    };
  }, [onPortraitChange]);

  if (!isPortraitMobile) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="landscape-guard-overlay"
      aria-label="Rotate Device to Landscape"
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#0B0C12] px-8 text-center"
    >
      <div className="w-full max-w-xs rounded-2xl bg-[#151722] border-2 border-[#C89B3C] px-7 py-9 shadow-[0_20px_60px_rgba(0,0,0,0.9),0_0_32px_rgba(139,92,246,0.22)] flex flex-col items-center">
        <div className="mb-5 flex items-center justify-center w-20 h-20 rounded-2xl bg-[#222536] border border-[#3C4257]">
          <svg
            viewBox="0 0 48 48"
            className="w-11 h-11 animate-rotate-phone"
            fill="none"
            aria-hidden="true"
          >
            <rect
              x="14"
              y="6"
              width="20"
              height="36"
              rx="3.5"
              fill="#141620"
              stroke="#FBBF24"
              strokeWidth="2.4"
            />
            <line x1="21" y1="10" x2="27" y2="10" stroke="#9CA3AF" strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="24" cy="37.5" r="1.7" fill="#E879F9" />
          </svg>
        </div>

        <div className="flex items-center gap-2 mb-2">
          <SmallAmethystDiamond className="w-3.5 h-3.5" />
          <span className="font-display font-bold text-xs tracking-[0.22em] text-[#FBBF24]">
            CORE MASTER
          </span>
          <SmallAmethystDiamond className="w-3.5 h-3.5" />
        </div>

        <h2 className="font-display font-extrabold text-lg tracking-[0.1em] text-[#F4F1EA] mb-2">
          ROTATE DEVICE TO LANDSCAPE
        </h2>
        <p className="text-xs text-[#9CA3AF] leading-relaxed">
          Turn your phone horizontally to command your 3D Obsidian Dungeon Core
          in full landscape view.
        </p>
      </div>
    </div>
  );
}
