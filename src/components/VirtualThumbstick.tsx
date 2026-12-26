import { useRef, useState, type MutableRefObject } from 'react';

interface VirtualThumbstickProps {
  inputRef: MutableRefObject<{ x: number; y: number }>;
  disabled?: boolean;
}

const MAX_KNOB_RADIUS = 40;

export function VirtualThumbstick({
  inputRef,
  disabled = false,
}: VirtualThumbstickProps) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [active, setActive] = useState(false);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [angleDeg, setAngleDeg] = useState<number | null>(null);

  const updateFromPointer = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(MAX_KNOB_RADIUS, dist);
    const angle = Math.atan2(dy, dx);

    const kx = dist > 0.5 ? Math.cos(angle) * clampedDist : 0;
    const ky = dist > 0.5 ? Math.sin(angle) * clampedDist : 0;

    setKnobOffset({ x: kx, y: ky });
    setAngleDeg(dist > 6 ? (angle * 180) / Math.PI + 90 : null);

    inputRef.current.x = kx / MAX_KNOB_RADIUS;
    inputRef.current.y = ky / MAX_KNOB_RADIUS;
  };

  const resetStick = () => {
    pointerIdRef.current = null;
    setActive(false);
    setKnobOffset({ x: 0, y: 0 });
    setAngleDeg(null);
    inputRef.current.x = 0;
    inputRef.current.y = 0;
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    e.stopPropagation();
    pointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setActive(true);
    updateFromPointer(e.clientX, e.clientY);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateFromPointer(e.clientX, e.clientY);
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    resetStick();
  };

  return (
    <div
      data-testid="virtual-thumbstick"
      aria-label="Movement thumbstick"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      className={`pointer-events-auto relative flex items-center justify-center w-[124px] h-[124px] sm:w-[138px] sm:h-[138px] touch-none select-none cursor-grab active:cursor-grabbing transition-opacity duration-150 ${
        active ? 'opacity-100' : 'opacity-65 hover:opacity-85'
      }`}
    >
      {/* Outer Obsidian-and-Gold Base Ring */}
      <div
        ref={baseRef}
        className="relative w-full h-full rounded-full bg-[#151722]/60 border-2 border-[#C89B3C]/65 shadow-[0_8px_24px_rgba(0,0,0,0.65),inset_0_0_20px_rgba(11,12,18,0.85)] flex items-center justify-center"
      >
        {/* Subtle cardinal direction ticks */}
        <span aria-hidden="true" className="absolute top-2.5 w-1.5 h-1.5 rotate-45 bg-[#C89B3C]/60" />
        <span aria-hidden="true" className="absolute bottom-2.5 w-1.5 h-1.5 rotate-45 bg-[#C89B3C]/60" />
        <span aria-hidden="true" className="absolute left-2.5 w-1.5 h-1.5 rotate-45 bg-[#C89B3C]/60" />
        <span aria-hidden="true" className="absolute right-2.5 w-1.5 h-1.5 rotate-45 bg-[#C89B3C]/60" />

        {/* Directional Amethyst Glow Arc when dragging */}
        {active && angleDeg !== null && (
          <div
            aria-hidden="true"
            style={{ transform: `rotate(${angleDeg}deg)` }}
            className="pointer-events-none absolute inset-0 rounded-full border-t-[3px] border-[#E879F9] opacity-90"
          />
        )}

        {/* Inner Amethyst-Trimmed Thumb Nub */}
        <div
          style={{
            transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
            transition: active ? 'none' : 'transform 110ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
          className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#222536] border-2 border-[#8B5CF6] shadow-[0_4px_16px_rgba(0,0,0,0.8),0_0_16px_rgba(139,92,246,0.45)] flex items-center justify-center"
        >
          <span className="w-3 h-3 rotate-45 bg-[#E879F9]/85" />
        </div>
      </div>
    </div>
  );
}
