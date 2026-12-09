import React from 'react';

export const FestivePineGarland: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 1200 68"
    preserveAspectRatio="none"
    className={`w-full h-8 sm:h-10 block pointer-events-none select-none ${className}`}
    aria-hidden="true"
  >
    {/* Deep evergreen pine swags */}
    <path
      d="M 0 10 Q 150 48 300 14 Q 450 48 600 14 Q 750 48 900 14 Q 1050 48 1200 10"
      fill="none"
      stroke="#234F3E"
      strokeWidth="9"
      strokeLinecap="round"
    />
    <path
      d="M 0 10 Q 150 48 300 14 Q 450 48 600 14 Q 750 48 900 14 Q 1050 48 1200 10"
      fill="none"
      stroke="#3A755E"
      strokeWidth="4.5"
      strokeDasharray="6 8"
      strokeLinecap="round"
    />
    {/* Warm fairy-light wire */}
    <path
      d="M 10 14 Q 150 56 300 18 Q 450 56 600 18 Q 750 56 900 18 Q 1050 56 1190 14"
      fill="none"
      stroke="#C99A3B"
      strokeWidth="1.4"
      opacity="0.75"
    />
    {/* Twinkling golden fairy lights */}
    {[75, 150, 225, 375, 450, 525, 675, 750, 825, 975, 1050, 1125].map((cx, i) => {
      const cy = i % 3 === 1 ? 39 : 30;
      return (
        <g
          key={cx}
          className="animate-festive-twinkle"
          style={{ animationDelay: `${(i % 4) * 0.6}s` }}
        >
          <circle cx={cx} cy={cy} r="8" fill="#FBE192" opacity="0.35" />
          <circle cx={cx} cy={cy} r="3.8" fill="#F7C95C" />
        </g>
      );
    })}
    {/* Crimson holly berries & ornaments at swag crests */}
    {[300, 600, 900].map((cx) => (
      <g key={`crest-${cx}`}>
        <circle cx={cx - 5} cy="16" r="4" fill="#C83E4D" />
        <circle cx={cx + 5} cy="16" r="4" fill="#C83E4D" />
        <circle cx={cx} cy="21" r="4.2" fill="#A92E3C" />
        <line x1={cx} y1="24" x2={cx} y2="42" stroke="#D1A64D" strokeWidth="1.5" />
        <circle cx={cx} cy="45" r="4.5" fill="#FBF2DE" stroke="#C83E4D" strokeWidth="1.5" />
      </g>
    ))}
  </svg>
);

export const HollySprigCorner: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 64 64"
    className={`absolute w-10 h-10 sm:w-11 sm:h-11 pointer-events-none select-none ${className}`}
    aria-hidden="true"
  >
    <path
      d="M12 46 C14 30, 24 20, 40 16 C32 28, 28 38, 12 46 Z"
      fill="#2E6450"
      opacity="0.92"
    />
    <path
      d="M20 48 C28 34, 42 30, 56 34 C44 44, 34 48, 20 48 Z"
      fill="#3D7B63"
      opacity="0.92"
    />
    <circle cx="17" cy="45" r="4.2" fill="#C83E4D" />
    <circle cx="24" cy="42" r="3.8" fill="#B32D3C" />
    <circle cx="20" cy="49" r="3.6" fill="#D94F5E" />
    <circle cx="16" cy="43.5" r="1.1" fill="#FCE7EA" />
  </svg>
);

export const CHRISTMAS_PAGE_BG =
  'bg-gradient-to-b from-[#EDF4F8] via-[#FAF6F4] to-[#F6EFE9]';
