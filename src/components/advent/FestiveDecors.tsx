import React from 'react';

/**
 * Festive pine garland with fairy lights, red berries & golden star pendants
 * to adorn the top border of the Advent calendar modal.
 */
export const FestiveModalGarland: React.FC<{ className?: string }> = ({
  className = '',
}) => (
  <svg
    viewBox="0 0 800 48"
    preserveAspectRatio="none"
    className={`w-full h-6 sm:h-8 block pointer-events-none select-none ${className}`}
    aria-hidden="true"
  >
    {/* Pine boughs */}
    <path
      d="M 0 6 Q 100 32 200 8 Q 300 32 400 8 Q 500 32 600 8 Q 700 32 800 6"
      fill="none"
      stroke="#1B4D3B"
      strokeWidth="7"
      strokeLinecap="round"
    />
    <path
      d="M 0 6 Q 100 32 200 8 Q 300 32 400 8 Q 500 32 600 8 Q 700 32 800 6"
      fill="none"
      stroke="#2D7258"
      strokeWidth="3.5"
      strokeDasharray="4 6"
      strokeLinecap="round"
    />
    {/* Golden light string */}
    <path
      d="M 5 9 Q 100 38 200 11 Q 300 38 400 11 Q 500 38 600 11 Q 700 38 795 9"
      fill="none"
      stroke="#D4AF37"
      strokeWidth="1.2"
      opacity="0.8"
    />
    {/* Glowing golden fairy lights */}
    {[50, 100, 150, 250, 300, 350, 450, 500, 550, 650, 700, 750].map((cx, i) => {
      const cy = i % 3 === 1 ? 26 : 19;
      return (
        <g key={`light-${cx}`}>
          <circle cx={cx} cy={cy} r="6" fill="#FDF3DF" opacity="0.45" />
          <circle cx={cx} cy={cy} r="2.8" fill="#F7C95C" />
        </g>
      );
    })}
    {/* Berries and gold star pendants at swag crests */}
    {[200, 400, 600].map((cx) => (
      <g key={`crest-${cx}`}>
        <circle cx={cx - 4} cy="10" r="3.2" fill="#B82E3D" />
        <circle cx={cx + 4} cy="10" r="3.2" fill="#B82E3D" />
        <circle cx={cx} cy="14" r="3.4" fill="#8F1D2A" />
        {/* Tiny gold drop star */}
        <line x1={cx} y1="16" x2={cx} y2="28" stroke="#D4AF37" strokeWidth="1.2" />
        <polygon
          points={`${cx},28 ${cx + 2.5},32 ${cx + 6},32.5 ${cx + 3.2},35 ${cx + 4},39 ${cx},36.5 ${cx - 4},39 ${cx - 3.2},35 ${cx - 6},32.5 ${cx - 2.5},32`}
          fill="#DFB342"
          stroke="#C99738"
          strokeWidth="0.5"
        />
      </g>
    ))}
  </svg>
);

/**
 * Corner Holly Sprig with rich evergreen leaves, glossy red winter berries,
 * and a small golden sparkle.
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
