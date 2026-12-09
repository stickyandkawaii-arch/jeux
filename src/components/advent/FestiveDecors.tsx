import React from 'react';

/**
 * Festive pine garland with fairy lights, red berries & golden star pendants
 * to adorn the top border of the Advent calendar modal.
 */
export const FestiveModalGarland: React.FC<{ className?: string }> = ({
  className = '',
}) => (
  <svg
    viewBox="0 0 800 52"
    preserveAspectRatio="none"
    className={`w-full h-7 sm:h-9 block pointer-events-none select-none ${className}`}
    aria-hidden="true"
  >
    {/* Pine boughs */}
    <path
      d="M 0 8 Q 100 36 200 10 Q 300 36 400 10 Q 500 36 600 10 Q 700 36 800 8"
      fill="none"
      stroke="#143D2E"
      strokeWidth="8.5"
      strokeLinecap="round"
    />
    <path
      d="M 0 8 Q 100 36 200 10 Q 300 36 400 10 Q 500 36 600 10 Q 700 36 800 8"
      fill="none"
      stroke="#2D7258"
      strokeWidth="4"
      strokeDasharray="4 6"
      strokeLinecap="round"
    />
    {/* Crimson ribbon accent */}
    <path
      d="M 0 11 Q 100 40 200 13 Q 300 40 400 13 Q 500 40 600 13 Q 700 40 800 11"
      fill="none"
      stroke="#C83E4D"
      strokeWidth="1.6"
      opacity="0.85"
    />
    {/* Golden light string */}
    <path
      d="M 5 11 Q 100 42 200 13 Q 300 42 400 13 Q 500 42 600 13 Q 700 42 795 11"
      fill="none"
      stroke="#F3C95E"
      strokeWidth="1.2"
      opacity="0.85"
    />
    {/* Glowing golden & crimson fairy lights */}
    {[50, 100, 150, 250, 300, 350, 450, 500, 550, 650, 700, 750].map((cx, i) => {
      const cy = i % 3 === 1 ? 28 : 21;
      const isRed = i % 4 === 2;
      return (
        <g key={`light-${cx}`}>
          <circle
            cx={cx}
            cy={cy}
            r="6.5"
            fill={isRed ? '#FCA5A5' : '#FDF3DF'}
            opacity="0.4"
          />
          <circle
            cx={cx}
            cy={cy}
            r="3"
            fill={isRed ? '#E11D48' : '#F7C95C'}
          />
        </g>
      );
    })}
    {/* Berries and gold star pendants at swag crests */}
    {[200, 400, 600].map((cx) => (
      <g key={`crest-${cx}`}>
        <circle cx={cx - 4} cy="12" r="3.5" fill="#C83E4D" />
        <circle cx={cx + 4} cy="12" r="3.5" fill="#C83E4D" />
        <circle cx={cx} cy="16" r="3.6" fill="#9E1F2E" />
        {/* Tiny gold drop star */}
        <line x1={cx} y1="18" x2={cx} y2="30" stroke="#F3C95E" strokeWidth="1.3" />
        <polygon
          points={`${cx},30 ${cx + 2.7},34 ${cx + 6.5},34.6 ${cx + 3.5},37.3 ${cx + 4.3},41.5 ${cx},38.9 ${cx - 4.3},41.5 ${cx - 3.5},37.3 ${cx - 6.5},34.6 ${cx - 2.7},34`}
          fill="#FFE07D"
          stroke="#C99738"
          strokeWidth="0.6"
        />
      </g>
    ))}
  </svg>
);

/**
 * Fluffy winter snowbank draped along the top edge of an Advent popup.
 */
export const FestiveSnowCapTop: React.FC<{ className?: string }> = ({
  className = '',
}) => (
  <svg
    viewBox="0 0 800 34"
    preserveAspectRatio="none"
    className={`w-full h-5 sm:h-6 block pointer-events-none select-none drop-shadow-[0_2px_3px_rgba(20,56,42,0.22)] ${className}`}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="advent-snow-top-grad" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="72%" stopColor="#F5FAFD" />
        <stop offset="100%" stopColor="#D9ECF7" />
      </linearGradient>
    </defs>
    {/* Soft snowy overhang */}
    <path
      d="M 0 0 L 800 0 L 800 13
         C 776 23, 756 10, 730 19
         C 705 27, 684 12, 656 17
         C 626 23, 608 30, 582 15
         C 554 21, 526 11, 498 20
         C 470 28, 442 12, 412 18
         C 386 24, 362 31, 336 16
         C 308 22, 282 12, 254 21
         C 228 29, 200 11, 170 17
         C 142 23, 118 28, 92 16
         C 66 22, 34 11, 0 15 Z"
      fill="url(#advent-snow-top-grad)"
    />
    {/* Crisp upper frost highlight */}
    <path
      d="M 6 3 Q 200 7 400 3 T 794 3"
      fill="none"
      stroke="#FFFFFF"
      strokeWidth="2.5"
      strokeLinecap="round"
      opacity="0.9"
    />
    {/* Delicate ice-crystal dots in the snow */}
    {[48, 128, 224, 316, 404, 488, 586, 676, 752].map((cx, i) => (
      <circle
        key={`snow-glint-${cx}`}
        cx={cx}
        cy={i % 2 === 0 ? 9 : 13}
        r="1.6"
        fill="#FFFFFF"
        opacity="0.95"
      />
    ))}
  </svg>
);

/**
 * Snowy drift cap settled in the bottom corners of an Advent popup.
 */
export const FestiveSnowCornerBottom: React.FC<{
  side: 'left' | 'right';
  className?: string;
}> = ({ side, className = '' }) => (
  <svg
    viewBox="0 0 180 46"
    className={`w-28 sm:w-36 h-7 sm:h-9 pointer-events-none select-none ${
      side === 'right' ? 'scale-x-[-1]' : ''
    } ${className}`}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id={`advent-snow-bot-${side}`} x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="100%" stopColor="#DCEEF8" />
      </linearGradient>
    </defs>
    <path
      d="M 0 46 L 0 8 C 22 6, 38 22, 58 21 C 82 20, 96 32, 122 33 C 144 34, 160 40, 180 46 Z"
      fill={`url(#advent-snow-bot-${side})`}
      opacity="0.96"
    />
    <path
      d="M 4 12 C 22 10, 36 23, 56 23"
      fill="none"
      stroke="#FFFFFF"
      strokeWidth="2"
      strokeLinecap="round"
    />
  </svg>
);

/**
 * Delicate snowflakes along the side & corner edges of an Advent popup.
 */
export const FestiveSnowflakeBorderOverlay: React.FC<{
  compact?: boolean;
}> = ({ compact = false }) => {
  const flakes = compact
    ? [
        { cls: 'top-12 left-1.5 w-3.5 h-3.5 opacity-80' },
        { cls: 'top-12 right-1.5 w-3.5 h-3.5 opacity-80' },
        { cls: 'bottom-10 left-2 w-4 h-4 opacity-75' },
        { cls: 'bottom-10 right-2 w-4 h-4 opacity-75' },
      ]
    : [
        { cls: 'top-20 left-1.5 w-4 h-4 opacity-80' },
        { cls: 'top-1/2 -translate-y-1/2 left-1.5 w-3.5 h-3.5 opacity-70' },
        { cls: 'bottom-20 left-2 w-4 h-4 opacity-80' },
        { cls: 'top-24 right-1.5 w-4 h-4 opacity-80' },
        { cls: 'top-1/2 -translate-y-1/2 right-1.5 w-3.5 h-3.5 opacity-70' },
        { cls: 'bottom-20 right-2 w-4 h-4 opacity-80' },
      ];

  return (
    <div className="absolute inset-0 pointer-events-none select-none z-20 overflow-hidden">
      {/* Subtle icy frost glow along the 4 inner edges */}
      <div
        className="absolute inset-0 rounded-[inherit] border-[3px] border-white/70"
        aria-hidden="true"
      />
      {flakes.map((item, idx) => (
        <svg
          key={idx}
          viewBox="0 0 24 24"
          className={`absolute text-[#B8D9EC] drop-shadow-[0_1px_1px_rgba(255,255,255,0.95)] ${item.cls}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M19.07 4.93L4.93 19.07" />
          <circle cx="12" cy="12" r="2.1" fill="#FFFFFF" />
        </svg>
      ))}
    </div>
  );
};

/**
 * Corner Holly Sprig with rich evergreen leaves, glossy red winter berries,
 * snow touch and a small golden sparkle.
 */
export const FestiveCornerHolly: React.FC<{
  position?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  className?: string;
  size?: number;
}> = ({ position = 'top-right', className = '', size = 48 }) => {
  const transform =
    position === 'top-left'
      ? 'scale-x-[-1]'
      : position === 'bottom-right'
      ? 'scale-y-[-1]'
      : position === 'bottom-left'
      ? 'scale-x-[-1] scale-y-[-1]'
      : '';

  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={`pointer-events-none select-none ${transform} ${className}`}
      aria-hidden="true"
    >
      {/* Pine sprig behind */}
      <path
        d="M 8 16 Q 24 20 36 12"
        stroke="#164433"
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M 14 24 Q 28 22 42 16"
        stroke="#235A46"
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
      />
      {/* First holly leaf */}
      <path
        d="M 12 44 C 14 28, 24 18, 40 14 C 32 26, 28 36, 12 44 Z"
        fill="#215847"
        stroke="#133C2D"
        strokeWidth="0.8"
      />
      {/* Second holly leaf */}
      <path
        d="M 20 46 C 28 32, 42 28, 56 32 C 44 42, 34 46, 20 46 Z"
        fill="#2D7258"
        stroke="#133C2D"
        strokeWidth="0.8"
      />
      {/* Leaf veins */}
      <path
        d="M 16 40 Q 25 28 36 18"
        stroke="#7FC4A8"
        strokeWidth="0.8"
        strokeLinecap="round"
        fill="none"
        opacity="0.6"
      />
      <path
        d="M 24 42 Q 36 36 50 33"
        stroke="#7FC4A8"
        strokeWidth="0.8"
        strokeLinecap="round"
        fill="none"
        opacity="0.6"
      />
      {/* Three Red Holly Berries with highlights */}
      <circle cx="16" cy="43" r="4.2" fill="#B82E3D" stroke="#7A1824" strokeWidth="0.6" />
      <circle cx="14.8" cy="41.5" r="1.3" fill="#FFE5E8" />

      <circle cx="23" cy="40" r="3.8" fill="#C83E4D" stroke="#7A1824" strokeWidth="0.6" />
      <circle cx="21.8" cy="38.7" r="1.2" fill="#FFE5E8" />

      <circle cx="19" cy="47" r="3.6" fill="#8F1D2A" stroke="#5E1019" strokeWidth="0.6" />
      <circle cx="18" cy="45.8" r="1.1" fill="#FFE5E8" />

      {/* Little gold sparkle */}
      <path
        d="M 36 8 L 37.5 12 L 41.5 13.5 L 37.5 15 L 36 19 L 34.5 15 L 30.5 13.5 L 34.5 12 Z"
        fill="#DFB342"
      />
    </svg>
  );
};
