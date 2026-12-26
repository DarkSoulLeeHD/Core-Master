import type { SilhouetteType } from '../game/codexData';

export function CoreCrestEmblem({
  className = 'w-24 h-24',
  showSpinningRing = true,
}: {
  className?: string;
  showSpinningRing?: boolean;
}) {
  return (
    <div className={`relative inline-flex items-center justify-center ${className}`}>
      {showSpinningRing && (
        <svg
          viewBox="0 0 120 120"
          className="absolute inset-0 w-full h-full animate-rune-spin"
          aria-hidden="true"
        >
          <circle
            cx="60"
            cy="60"
            r="52"
            fill="none"
            stroke="#C89B3C"
            strokeWidth="1.6"
            strokeDasharray="10 6 3 6"
            opacity="0.88"
          />
          <polygon points="60,3 65,9 60,15 55,9" fill="#FBBF24" />
          <polygon points="60,105 65,111 60,117 55,111" fill="#FBBF24" />
          <polygon points="3,60 9,55 15,60 9,65" fill="#C89B3C" />
          <polygon points="105,60 111,55 117,60 111,65" fill="#C89B3C" />
        </svg>
      )}
      <svg
        viewBox="0 0 100 100"
        className="w-[74%] h-[74%] drop-shadow-[0_0_18px_rgba(139,92,246,0.75)]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="coreOuterGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#C084FC" />
            <stop offset="50%" stopColor="#8B5CF6" />
            <stop offset="100%" stopColor="#4C1D95" />
          </linearGradient>
          <linearGradient id="coreInnerGrad" x1="50%" y1="0%" x2="50%" y2="100%">
            <stop offset="0%" stopColor="#FDF4FF" />
            <stop offset="45%" stopColor="#E879F9" />
            <stop offset="100%" stopColor="#9333EA" />
          </linearGradient>
        </defs>
        {/* Outer faceted amethyst silhouette */}
        <polygon
          points="50,6 79,40 50,94 21,40"
          fill="url(#coreOuterGrad)"
          stroke="#F4F1EA"
          strokeOpacity="0.45"
          strokeWidth="1.5"
        />
        {/* Facet planes */}
        <polygon points="50,6 79,40 50,48" fill="#A855F7" opacity="0.65" />
        <polygon points="50,6 21,40 50,48" fill="#DDD6FE" opacity="0.35" />
        <polygon points="50,94 79,40 50,48" fill="#3B0764" opacity="0.65" />
        <polygon points="50,94 21,40 50,48" fill="#6D28D9" opacity="0.5" />
        {/* Inner radiant magenta heart */}
        <polygon
          points="50,24 63,44 50,70 37,44"
          fill="url(#coreInnerGrad)"
          opacity="0.94"
        />
        <polygon points="50,31 56,44 50,57 44,44" fill="#FFFFFF" opacity="0.6" />
      </svg>
    </div>
  );
}

export function SmallAmethystDiamond({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <polygon
        points="12,2 20,12 12,22 4,12"
        fill="#8B5CF6"
        stroke="#E879F9"
        strokeWidth="1.5"
      />
      <polygon points="12,6 16,12 12,18 8,12" fill="#F5D0FE" opacity="0.85" />
    </svg>
  );
}

export function DungeonGateIcon({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      {/* Outer obsidian arch frame */}
      <path
        d="M5 29V14C5 7.9 9.9 3 16 3C22.1 3 27 7.9 27 14V29H23V14.5C23 10.4 19.9 7 16 7C12.1 7 9 10.4 9 14.5V29H5Z"
        fill="#FBBF24"
      />
      {/* Portcullis bars */}
      <rect x="11.5" y="10" width="2" height="19" fill="#FBBF24" opacity="0.82" />
      <rect x="18.5" y="10" width="2" height="19" fill="#FBBF24" opacity="0.82" />
      <rect x="9" y="15" width="14" height="2" fill="#FBBF24" opacity="0.82" />
      <rect x="9" y="21" width="14" height="2" fill="#FBBF24" opacity="0.82" />
      {/* Center amethyst keystone */}
      <polygon points="16,1.5 18.5,5 16,8.5 13.5,5" fill="#E879F9" />
    </svg>
  );
}

export function SpeakerIcon({
  muted,
  className = 'w-5 h-5',
}: {
  muted: boolean;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M4 9.5H8.2L13.5 5V19L8.2 14.5H4V9.5Z"
        fill={muted ? '#EF4444' : '#F4F1EA'}
      />
      {muted ? (
        <>
          <path
            d="M16.5 9L21.5 15M21.5 9L16.5 15"
            stroke="#EF4444"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M3 3L21 21"
            stroke="#EF4444"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.9"
          />
        </>
      ) : (
        <>
          <path
            d="M16.5 8.5C17.9 9.8 18.5 11.1 18.5 12C18.5 12.9 17.9 14.2 16.5 15.5"
            stroke="#FBBF24"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M19 6C21.1 8 22 10 22 12C22 14 21.1 16 19 18"
            stroke="#F4F1EA"
            strokeWidth="1.8"
            strokeLinecap="round"
            opacity="0.8"
          />
        </>
      )}
    </svg>
  );
}

export function ForgedGearIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M10.4 2.2H13.6L14.2 4.7C14.9 4.9 15.5 5.2 16.1 5.6L18.4 4.3L20.7 6.6L19.4 8.9C19.8 9.5 20.1 10.1 20.3 10.8L22.8 11.4V14.6L20.3 15.2C20.1 15.9 19.8 16.5 19.4 17.1L20.7 19.4L18.4 21.7L16.1 20.4C15.5 20.8 14.9 21.1 14.2 21.3L13.6 23.8H10.4L9.8 21.3C9.1 21.1 8.5 20.8 7.9 20.4L5.6 21.7L3.3 19.4L4.6 17.1C4.2 16.5 3.9 15.9 3.7 15.2L1.2 14.6V11.4L3.7 10.8C3.9 10.1 4.2 9.5 4.6 8.9L3.3 6.6L5.6 4.3L7.9 5.6C8.5 5.2 9.1 4.9 9.8 4.7L10.4 2.2Z"
        fill="#F4F1EA"
      />
      <circle cx="12" cy="13" r="3.8" fill="#222536" stroke="#C89B3C" strokeWidth="1.5" />
    </svg>
  );
}

export function ScrollGuideIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" className={className} fill="none" aria-hidden="true">
      <path
        d="M4 6.5C4 5.4 4.9 4.5 6 4.5H12.5C13.6 4.5 14 5.2 14 6.2V22.5C14 21.6 13.1 21 12 21H6C4.9 21 4 20.1 4 19V6.5Z"
        fill="#292D3F"
        stroke="#FBBF24"
        strokeWidth="1.8"
      />
      <path
        d="M24 6.5C24 5.4 23.1 4.5 22 4.5H15.5C14.4 4.5 14 5.2 14 6.2V22.5C14 21.6 14.9 21 16 21H22C23.1 21 24 20.1 24 19V6.5Z"
        fill="#1F2230"
        stroke="#FBBF24"
        strokeWidth="1.8"
      />
      <path d="M7 9.5H11.5M7 13H11.5M7 16.5H10.5" stroke="#C89B3C" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M16.5 9.5H21M16.5 13H21M16.5 16.5H19.5" stroke="#FBBF24" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function RunicTomeIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <div className={`relative inline-flex items-center justify-center ${className}`}>
      <svg viewBox="0 0 28 28" className="w-full h-full" fill="none" aria-hidden="true">
        <rect
          x="5"
          y="3.5"
          width="18"
          height="21"
          rx="2.5"
          fill="#292D3F"
          stroke="#C89B3C"
          strokeWidth="1.8"
        />
        <line x1="8.5" y1="4" x2="8.5" y2="24" stroke="#C89B3C" strokeWidth="1.5" />
        <polygon
          points="15.8,8.5 19.6,14 15.8,19.5 12,14"
          fill="#8B5CF6"
          stroke="#E879F9"
          strokeWidth="1.2"
        />
        <circle cx="15.8" cy="14" r="1.4" fill="#FBBF24" />
      </svg>
      <span
        aria-hidden="true"
        className="absolute -top-0.5 -right-0.5 w-2 h-2 rotate-45 bg-[#E879F9] animate-tome-sparkle"
      />
    </div>
  );
}

export function HowToPlayIllustration({
  iconKey,
}: {
  iconKey: 'labyrinth' | 'command' | 'evolution' | 'loot';
}) {
  if (iconKey === 'labyrinth') {
    return (
      <svg viewBox="0 0 120 120" className="w-24 h-24 sm:w-28 sm:h-28" fill="none" aria-hidden="true">
        <rect x="10" y="10" width="100" height="100" rx="14" fill="#1F2230" stroke="#C89B3C" strokeWidth="2" />
        {/* Maze wall blocks */}
        <rect x="22" y="22" width="18" height="46" rx="2" fill="#3C4257" stroke="#C89B3C" strokeOpacity="0.45" />
        <rect x="40" y="50" width="38" height="18" rx="2" fill="#3C4257" stroke="#C89B3C" strokeOpacity="0.45" />
        <rect x="62" y="22" width="36" height="16" rx="2" fill="#3C4257" stroke="#C89B3C" strokeOpacity="0.45" />
        <rect x="22" y="80" width="44" height="16" rx="2" fill="#3C4257" stroke="#C89B3C" strokeOpacity="0.45" />
        {/* Glowing path line */}
        <path
          d="M28 74H86V42H50V28"
          stroke="#FBBF24"
          strokeWidth="3"
          strokeDasharray="5 4"
          strokeLinecap="round"
        />
        {/* Spike trap */}
        <polygon points="75,92 80,78 85,92" fill="#EF4444" />
        <polygon points="85,92 90,78 95,92" fill="#F59E0B" />
        {/* Core gem */}
        <polygon points="50,18 57,28 50,38 43,28" fill="#8B5CF6" stroke="#E879F9" strokeWidth="1.5" />
      </svg>
    );
  }
  if (iconKey === 'command') {
    return (
      <svg viewBox="0 0 120 120" className="w-24 h-24 sm:w-28 sm:h-28" fill="none" aria-hidden="true">
        <rect x="10" y="10" width="100" height="100" rx="14" fill="#1F2230" stroke="#C89B3C" strokeWidth="2" />
        {/* Isometric eye above */}
        <path
          d="M28 38C38 25 82 25 92 38C82 51 38 51 28 38Z"
          fill="#141620"
          stroke="#FBBF24"
          strokeWidth="2"
        />
        <circle cx="60" cy="38" r="7" fill="#8B5CF6" stroke="#E879F9" strokeWidth="1.6" />
        <circle cx="60" cy="38" r="2.5" fill="#F4F1EA" />
        {/* Blocky Hooded Dungeon Master */}
        <rect x="44" y="57" width="32" height="24" rx="3" fill="#141620" stroke="#C89B3C" strokeWidth="1.8" />
        <rect x="49" y="62" width="22" height="14" fill="#07080D" />
        <rect x="53" y="67" width="5" height="3" fill="#E879F9" />
        <rect x="62" y="67" width="5" height="3" fill="#E879F9" />
        <path d="M36 98V85C36 81 42 79 60 79C78 79 84 81 84 85V98H36Z" fill="#292D3F" stroke="#C89B3C" strokeWidth="1.6" />
        {/* Staff */}
        <line x1="92" y1="54" x2="92" y2="98" stroke="#9CA3AF" strokeWidth="3.5" strokeLinecap="round" />
        <polygon points="92,43 97,51 92,58 87,51" fill="#E879F9" />
      </svg>
    );
  }
  if (iconKey === 'evolution') {
    return (
      <svg viewBox="0 0 120 120" className="w-24 h-24 sm:w-28 sm:h-28" fill="none" aria-hidden="true">
        <rect x="10" y="10" width="100" height="100" rx="14" fill="#1F2230" stroke="#C89B3C" strokeWidth="2" />
        {/* Rising evolution chevrons */}
        <path d="M26 78L44 62L62 78" stroke="#10B981" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M26 60L44 44L62 60" stroke="#34D399" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M26 42L44 26L62 42" stroke="#FBBF24" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
        {/* Permadeath Shield + Skull warning */}
        <path
          d="M72 48L86 43L100 48V67C100 79 93 88 86 92C79 88 72 79 72 67V48Z"
          fill="#29151B"
          stroke="#EF4444"
          strokeWidth="2.2"
        />
        <circle cx="86" cy="64" r="7" fill="#F4F1EA" />
        <rect x="82.5" y="69" width="7" height="6" rx="1" fill="#F4F1EA" />
        <circle cx="83.5" cy="63.5" r="1.5" fill="#141620" />
        <circle cx="88.5" cy="63.5" r="1.5" fill="#141620" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 120 120" className="w-24 h-24 sm:w-28 sm:h-28" fill="none" aria-hidden="true">
      <rect x="10" y="10" width="100" height="100" rx="14" fill="#1F2230" stroke="#C89B3C" strokeWidth="2" />
      {/* Golden S-Rank Sword */}
      <path d="M34 86L78 42L86 30L74 38L30 82L34 86Z" fill="#FBBF24" stroke="#FEF08A" strokeWidth="1.5" />
      <path d="M28 70L46 88" stroke="#C89B3C" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M22 94L33 83" stroke="#9CA3AF" strokeWidth="4.5" strokeLinecap="round" />
      {/* 7 Colored Elemental Gems in an arc */}
      {[
        { cx: 26, cy: 36, c: '#EF4444' }, // Fire
        { cx: 36, cy: 25, c: '#38BDF8' }, // Ice
        { cx: 51, cy: 21, c: '#FACC15' }, // Lightning
        { cx: 66, cy: 24, c: '#A16207' }, // Earth
        { cx: 90, cy: 52, c: '#10B981' }, // Wind
        { cx: 92, cy: 70, c: '#FEF9C3' }, // Light
        { cx: 80, cy: 86, c: '#8B5CF6' }, // Darkness
      ].map((gem, idx) => (
        <polygon
          key={idx}
          points={`${gem.cx},${gem.cy - 6} ${gem.cx + 5},${gem.cy} ${gem.cx},${gem.cy + 6} ${gem.cx - 5},${gem.cy}`}
          fill={gem.c}
          stroke="#0B0C12"
          strokeWidth="1"
        />
      ))}
    </svg>
  );
}

export function CodexSilhouetteIcon({
  type,
  unlocked = false,
  accentHex = '#8B5CF6',
  className = 'w-12 h-12',
}: {
  type: SilhouetteType;
  unlocked?: boolean;
  accentHex?: string;
  className?: string;
}) {
  const fill = unlocked ? '#171A27' : '#0E1018';
  const stroke = unlocked ? accentHex : '#33384B';
  const glow = unlocked ? accentHex : '#4B526B';
  const glowOpacity = unlocked ? '0.9' : '0.28';

  switch (type) {
    case 'slime':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <path d="M12 46C12 30 20 18 32 18C44 18 52 30 52 46C52 50 48 52 32 52C16 52 12 50 12 46Z" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <rect x="23" y="34" width="5" height="5" fill={glow} opacity={glowOpacity} />
          <rect x="36" y="34" width="5" height="5" fill={glow} opacity={glowOpacity} />
        </svg>
      );
    case 'goblin':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <polygon points="10,24 22,22 20,32" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <polygon points="54,24 42,22 44,32" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <rect x="20" y="18" width="24" height="22" rx="3" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <rect x="23" y="40" width="18" height="14" rx="2" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <rect x="25" y="27" width="4" height="3" fill={glow} opacity={glowOpacity} />
          <rect x="35" y="27" width="4" height="3" fill={glow} opacity={glowOpacity} />
        </svg>
      );
    case 'skeleton':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="20" y="14" width="24" height="22" rx="5" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <rect x="25" y="36" width="14" height="10" rx="2" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <circle cx="27" cy="24" r="3" fill={glow} opacity={glowOpacity} />
          <circle cx="37" cy="24" r="3" fill={glow} opacity={glowOpacity} />
          <line x1="20" y1="50" x2="44" y2="50" stroke={stroke} strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'spider':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <circle cx="32" cy="34" r="11" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <circle cx="32" cy="22" r="6" fill={fill} stroke={stroke} strokeWidth="2" />
          <path d="M21 30L10 22M21 35L9 36M22 40L12 49M43 30L54 22M43 35L55 36M42 40L52 49" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="29" cy="21" r="1.6" fill={glow} opacity={glowOpacity} />
          <circle cx="35" cy="21" r="1.6" fill={glow} opacity={glowOpacity} />
        </svg>
      );
    case 'wolf':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <polygon points="16,14 24,26 16,30" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <polygon points="48,14 40,26 48,30" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <polygon points="18,26 46,26 40,48 32,54 24,48" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <polygon points="24,33 29,35 25,37" fill={glow} opacity={glowOpacity} />
          <polygon points="40,33 35,35 39,37" fill={glow} opacity={glowOpacity} />
        </svg>
      );
    case 'imp':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <path d="M22 20L15 10L27 16M42 20L49 10L37 16" fill={fill} stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
          <polygon points="8,32 22,26 20,42" fill={fill} stroke={stroke} strokeWidth="2" />
          <polygon points="56,32 42,26 44,42" fill={fill} stroke={stroke} strokeWidth="2" />
          <rect x="21" y="18" width="22" height="22" rx="4" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <polygon points="25,28 30,30 25,31" fill={glow} opacity={glowOpacity} />
          <polygon points="39,28 34,30 39,31" fill={glow} opacity={glowOpacity} />
        </svg>
      );
    case 'orc':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="17" y="14" width="30" height="26" rx="4" fill={fill} stroke={stroke} strokeWidth="2.4" />
          <polygon points="22,36 26,30 27,38" fill={glow} opacity={glowOpacity} />
          <polygon points="42,36 38,30 37,38" fill={glow} opacity={glowOpacity} />
          <rect x="14" y="40" width="36" height="14" rx="2" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <rect x="24" y="23" width="5" height="3" fill={glow} opacity={glowOpacity} />
          <rect x="35" y="23" width="5" height="3" fill={glow} opacity={glowOpacity} />
        </svg>
      );
    case 'golem':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="14" y="16" width="36" height="26" rx="2" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <rect x="22" y="10" width="20" height="10" fill={fill} stroke={stroke} strokeWidth="2" />
          <rect x="18" y="42" width="11" height="14" fill={fill} stroke={stroke} strokeWidth="2" />
          <rect x="35" y="42" width="11" height="14" fill={fill} stroke={stroke} strokeWidth="2" />
          <rect x="27" y="25" width="10" height="4" fill={glow} opacity={glowOpacity} />
        </svg>
      );
    case 'wraith':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <path d="M32 10L48 26L44 54L36 46L32 54L28 46L20 54L16 26L32 10Z" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <rect x="26" y="24" width="4" height="3" fill={glow} opacity={glowOpacity} />
          <rect x="34" y="24" width="4" height="3" fill={glow} opacity={glowOpacity} />
        </svg>
      );
    case 'drake':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <polygon points="8,24 24,18 22,38" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <polygon points="56,24 40,18 42,38" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <polygon points="32,12 42,28 36,52 28,52 22,28" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <circle cx="32" cy="25" r="2.8" fill={glow} opacity={glowOpacity} />
        </svg>
      );
    case 'knight':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <path d="M20 14H44V34L32 44L20 34V14Z" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <rect x="24" y="24" width="16" height="3.5" fill={glow} opacity={glowOpacity} />
          <rect x="16" y="44" width="32" height="12" rx="2" fill={fill} stroke={stroke} strokeWidth="2.2" />
        </svg>
      );
    case 'overlord':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <polygon points="16,12 24,20 20,28" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <polygon points="48,12 40,20 44,28" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <polygon points="27,18 32,8 37,18" fill={glow} opacity={glowOpacity} />
          <rect x="20" y="18" width="24" height="22" rx="2" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <path d="M14 54L20 40H44L50 54H14Z" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <rect x="25" y="27" width="4.5" height="3" fill={glow} opacity={glowOpacity} />
          <rect x="34.5" y="27" width="4.5" height="3" fill={glow} opacity={glowOpacity} />
        </svg>
      );
    case 'shield':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <path d="M16 14L32 9L48 14V33C48 45 40 52 32 56C24 52 16 45 16 33V14Z" fill={fill} stroke={stroke} strokeWidth="2.4" />
          <path d="M32 18V46M22 29H42" stroke={glow} strokeWidth="2.2" opacity={glowOpacity} />
        </svg>
      );
    case 'trophy':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <path d="M20 14H44V28C44 36 39 41 32 41C25 41 20 36 20 28V14Z" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <path d="M20 18H13C13 26 16 30 20 30M44 18H51C51 26 48 30 44 30" stroke={stroke} strokeWidth="2.2" />
          <line x1="32" y1="41" x2="32" y2="50" stroke={stroke} strokeWidth="3.5" />
          <rect x="21" y="50" width="22" height="5" rx="1.5" fill={fill} stroke={stroke} strokeWidth="2" />
          <polygon points="32,20 35,26 32,32 29,26" fill={glow} opacity={glowOpacity} />
        </svg>
      );
    case 'ring':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <circle cx="32" cy="36" r="15" stroke={stroke} strokeWidth="4.8" fill="none" />
          <polygon points="32,12 39,20 32,26 25,20" fill={glow} opacity={glowOpacity} stroke={stroke} strokeWidth="1.6" />
        </svg>
      );
    case 'amulet':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <path d="M20 12C20 26 24 30 32 30C40 30 44 26 44 12" stroke={stroke} strokeWidth="2.2" />
          <polygon points="32,26 44,40 32,54 20,40" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <polygon points="32,33 37,40 32,47 27,40" fill={glow} opacity={glowOpacity} />
        </svg>
      );
    case 'cloak':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <path d="M22 14H42L50 52H14L22 14Z" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <path d="M24 14L32 24L40 14" stroke={stroke} strokeWidth="2.2" />
          <circle cx="32" cy="24" r="3" fill={glow} opacity={glowOpacity} />
        </svg>
      );
    case 'relic':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <polygon points="32,10 50,24 44,50 20,50 14,24" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <polygon points="32,21 41,32 32,43 23,32" fill={glow} opacity={glowOpacity} />
        </svg>
      );
    case 'dagger':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <polygon points="44,14 48,18 28,42 22,36" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <line x1="18" y1="32" x2="32" y2="46" stroke={stroke} strokeWidth="3.5" />
          <line x1="16" y1="48" x2="24" y2="40" stroke={stroke} strokeWidth="4" />
        </svg>
      );
    case 'sword':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <polygon points="48,10 52,14 26,44 20,38" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <line x1="16" y1="32" x2="32" y2="48" stroke={stroke} strokeWidth="3.5" />
          <line x1="12" y1="52" x2="23" y2="41" stroke={stroke} strokeWidth="4.5" />
        </svg>
      );
    case 'axe':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <line x1="20" y1="52" x2="42" y2="14" stroke={stroke} strokeWidth="4" strokeLinecap="round" />
          <path d="M36 16C48 16 54 24 48 36L32 28L36 16Z" fill={fill} stroke={stroke} strokeWidth="2.2" />
        </svg>
      );
    case 'hammer':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <line x1="32" y1="54" x2="32" y2="24" stroke={stroke} strokeWidth="4.5" strokeLinecap="round" />
          <rect x="14" y="14" width="36" height="16" rx="2" fill={fill} stroke={stroke} strokeWidth="2.2" />
        </svg>
      );
    case 'spear':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <line x1="14" y1="52" x2="44" y2="22" stroke={stroke} strokeWidth="3.5" strokeLinecap="round" />
          <polygon points="52,12 46,28 36,18" fill={fill} stroke={stroke} strokeWidth="2.2" />
        </svg>
      );
    case 'bow':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <path d="M22 14C44 16 48 48 22 50" stroke={stroke} strokeWidth="3.5" fill="none" strokeLinecap="round" />
          <line x1="22" y1="14" x2="22" y2="50" stroke={stroke} strokeWidth="1.5" />
          <line x1="14" y1="32" x2="48" y2="32" stroke={glow} strokeWidth="2.2" opacity={glowOpacity} />
        </svg>
      );
    case 'staff':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <line x1="32" y1="54" x2="32" y2="24" stroke={stroke} strokeWidth="4" strokeLinecap="round" />
          <polygon points="32,8 41,18 32,27 23,18" fill={glow} opacity={glowOpacity} stroke={stroke} strokeWidth="2" />
        </svg>
      );
    case 'grimoire':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <rect x="15" y="10" width="34" height="44" rx="3" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <line x1="22" y1="11" x2="22" y2="53" stroke={stroke} strokeWidth="2" />
          <polygon points="36,22 43,32 36,42 29,32" fill={glow} opacity={glowOpacity} />
        </svg>
      );
    case 'fire':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <path d="M32 10C40 22 46 28 46 38C46 47 40 53 32 53C24 53 18 47 18 38C18 30 24 23 28 18C28 24 31 26 32 10Z" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <polygon points="32,30 38,41 32,48 26,41" fill={glow} opacity={glowOpacity} />
        </svg>
      );
    case 'water':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <path d="M32 10C32 10 48 29 48 39C48 48 41 54 32 54C23 54 16 48 16 39C16 29 32 10 32 10Z" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <path d="M25 40C26 45 30 47 34 47" stroke={glow} strokeWidth="2.6" strokeLinecap="round" opacity={glowOpacity} />
        </svg>
      );
    case 'earth':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <polygon points="12,50 26,18 38,34 44,24 54,50" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <line x1="16" y1="50" x2="48" y2="50" stroke={glow} strokeWidth="2.8" opacity={glowOpacity} />
        </svg>
      );
    case 'air':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <path d="M12 24H38C44 24 46 16 39 14" stroke={stroke} strokeWidth="2.8" strokeLinecap="round" />
          <path d="M10 34H46C52 34 54 42 47 45" stroke={glow} strokeWidth="2.8" strokeLinecap="round" opacity={glowOpacity} />
          <path d="M16 44H34" stroke={stroke} strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      );
    case 'healing':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <circle cx="32" cy="32" r="21" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <rect x="28" y="18" width="8" height="28" rx="2" fill={glow} opacity={glowOpacity} />
          <rect x="18" y="28" width="28" height="8" rx="2" fill={glow} opacity={glowOpacity} />
        </svg>
      );
    case 'light':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <polygon points="32,8 37,26 55,32 37,38 32,56 27,38 9,32 27,26" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <circle cx="32" cy="32" r="5" fill={glow} opacity={glowOpacity} />
        </svg>
      );
    case 'darkness':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <path d="M38 14C26 14 18 22 18 33C18 44 27 51 39 50C31 46 28 39 28 32C28 24 32 18 38 14Z" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <polygon points="44,20 48,26 44,32 40,26" fill={glow} opacity={glowOpacity} />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <circle cx="32" cy="32" r="20" stroke={stroke} strokeWidth="2.2" strokeDasharray="5 3" fill={fill} />
          <polygon points="32,14 46,32 32,50 18,32" stroke={stroke} strokeWidth="2" fill="none" />
          <circle cx="32" cy="32" r="5" fill={glow} opacity={glowOpacity} />
        </svg>
      );
  }
}
