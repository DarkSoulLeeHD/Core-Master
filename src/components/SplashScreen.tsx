import { useEffect, useRef, useState } from 'react';
import {
  evaluateSplashState,
  SPLASH_CROSSFADE_START_MS,
  SPLASH_TOTAL_MS,
} from '../game/splashTimeline';
import { CoreCrestEmblem } from './GameIcons';

interface SplashScreenProps {
  onComplete: () => void;
  onUserInteraction: () => void;
}

// 12 deterministic diamond spark motes alternating #E879F9 and #FBBF24
const SPARK_MOTES = Array.from({ length: 12 }, (_, idx) => ({
  id: idx,
  leftPercent: 28 + ((idx * 17) % 44),
  topPercent: 24 + ((idx * 23) % 48),
  sizePx: idx % 3 === 0 ? 7 : 5,
  color: idx % 2 === 0 ? '#E879F9' : '#FBBF24',
  delaySec: (idx * 0.27) % 2.4,
}));

export function SplashScreen({ onComplete, onUserInteraction }: SplashScreenProps) {
  const [elapsedMs, setElapsedMs] = useState(0);
  const lastTimeRef = useRef<number | null>(null);
  const elapsedRef = useRef<number>(0);
  const completedRef = useRef(false);

  useEffect(() => {
    let rafId = 0;

    const step = (now: number) => {
      if (lastTimeRef.current === null) {
        lastTimeRef.current = now;
      }
      // Clamp frame dt to 50ms so initial WebGL setup never skips the opening animation
      const dt = Math.min(Math.max(0, now - lastTimeRef.current), 50);
      lastTimeRef.current = now;
      elapsedRef.current += dt;
      setElapsedMs(elapsedRef.current);

      if (elapsedRef.current >= SPLASH_TOTAL_MS) {
        if (!completedRef.current) {
          completedRef.current = true;
          onComplete();
        }
        return;
      }
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [onComplete]);

  const frame = evaluateSplashState(elapsedMs);

  const handleSkipTap = () => {
    onUserInteraction();
    if (!frame.canSkip) return;
    // Jump cleanly to the 2050ms crossfade start without stuttering
    if (elapsedRef.current < SPLASH_CROSSFADE_START_MS) {
      elapsedRef.current = SPLASH_CROSSFADE_START_MS;
      setElapsedMs(SPLASH_CROSSFADE_START_MS);
    }
  };

  return (
    <div
      role="region"
      aria-label="Core Master Startup Sequence"
      onClick={handleSkipTap}
      style={{ opacity: frame.overlayOpacity }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0B0C12] select-none cursor-pointer"
    >
      {/* Layer 2: Soft circular radial amethyst bloom centered at (50% X, 42% Y) */}
      <div
        aria-hidden="true"
        style={{
          opacity: frame.backdropGlowOpacity / 0.22,
          background:
            'radial-gradient(circle at 50% 42%, rgba(139, 92, 246, 0.22) 0%, rgba(139, 92, 246, 0.08) 26%, rgba(11, 12, 18, 0) 48%)',
        }}
        className="pointer-events-none absolute inset-0"
      />

      {/* Layer 3: 12 Ambient Diamond Spark Motes */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {SPARK_MOTES.map((mote) => (
          <span
            key={mote.id}
            style={{
              left: `${mote.leftPercent}%`,
              top: `${mote.topPercent}%`,
              width: `${mote.sizePx}px`,
              height: `${mote.sizePx}px`,
              backgroundColor: mote.color,
              boxShadow: `0 0 10px ${mote.color}`,
              animationDelay: `${mote.delaySec}s`,
            }}
            className="absolute rotate-45 animate-spark-drift"
          />
        ))}
      </div>

      {/* Layer 4: Core Emblem, Title, Progress Bar & Status */}
      <div className="relative z-10 flex flex-col items-center justify-center w-full max-w-2xl px-6">
        {/* Central Faceted Amethyst Core Crest (~18% screen height) */}
        <div
          style={{
            opacity: frame.coreOpacity,
            transform: `scale(${frame.coreScale})`,
          }}
          className="mb-3 sm:mb-4 flex items-center justify-center"
        >
          <CoreCrestEmblem className="w-[18vh] h-[18vh] min-w-[76px] min-h-[76px] max-w-[144px] max-h-[144px]" />
        </div>

        {/* Title: CORE MASTER */}
        <h1
          style={{
            opacity: frame.titleOpacity,
            transform: `translateY(${frame.titleOffsetPercent}vh)`,
          }}
          className="font-display font-black tracking-[0.26em] text-[#F4F1EA] text-2xl sm:text-4xl md:text-5xl chiseled-title text-center whitespace-nowrap"
        >
          CORE MASTER
        </h1>

        {/* Subtitle: --- SHADOW DUNGEON --- */}
        <div
          style={{ opacity: frame.subtitleOpacity }}
          className="mt-2 sm:mt-2.5 flex items-center justify-center gap-3"
        >
          <span className="flex items-center">
            <span className="w-8 sm:w-14 h-[1.5px] bg-[#C89B3C]" />
            <span className="w-1.5 h-1.5 rotate-45 bg-[#FBBF24] -ml-0.5" />
          </span>
          <span className="font-display font-bold tracking-[0.3em] text-xs sm:text-sm md:text-base text-[#FBBF24] gold-title-shadow whitespace-nowrap">
            SHADOW DUNGEON
          </span>
          <span className="flex items-center">
            <span className="w-1.5 h-1.5 rotate-45 bg-[#FBBF24] -mr-0.5" />
            <span className="w-8 sm:w-14 h-[1.5px] bg-[#C89B3C]" />
          </span>
        </div>

        {/* Loading Bar (34% width) */}
        <div
          style={{ opacity: frame.barOpacity }}
          className="mt-6 sm:mt-8 w-[34vw] min-w-[210px] max-w-[380px] flex flex-col items-center"
        >
          <div className="w-full h-2.5 sm:h-3 rounded-full bg-[#151722] border border-[#C89B3C]/80 overflow-hidden p-[1px] shadow-[0_0_16px_rgba(139,92,246,0.28)]">
            <div
              style={{
                width: `${frame.progressPercent}%`,
                background: 'linear-gradient(90deg, #8B5CF6 0%, #C084FC 48%, #FBBF24 100%)',
              }}
              className="h-full rounded-full transition-[width] duration-75 ease-linear"
            />
          </div>
          <p className="mt-2.5 text-xs sm:text-sm text-[#9CA3AF] font-medium tracking-wide text-center">
            {frame.statusText}
          </p>
        </div>
      </div>

      {/* Skip Tap Hint at Y: 91% */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          handleSkipTap();
        }}
        style={{ opacity: frame.showSkipHint ? 0.62 : 0 }}
        disabled={!frame.canSkip}
        className="absolute bottom-[7%] text-xs sm:text-sm tracking-[0.16em] uppercase text-[#9CA3AF] hover:text-[#F4F1EA] transition-opacity duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] rounded px-3 py-1"
      >
        Tap anywhere to continue
      </button>
    </div>
  );
}
