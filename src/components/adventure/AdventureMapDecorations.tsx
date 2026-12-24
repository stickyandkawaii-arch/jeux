import React, { useId } from 'react';
import { Flag, Trophy } from 'lucide-react';
import {
  MapDestinationStyle,
  MapHeaderIllustrationStyle,
} from '../../types';

/**
 * Subtle warm paper grain overlay so the parchment card always feels like thick vintage stationery.
 * Kept completely clear of busy clipart so custom illustrated backgrounds shine cleanly.
 */
export const VintagePaperTextureOverlay: React.FC<{
  borderColor?: string;
}> = ({ borderColor = '#C49A45' }) => {
  const patternId = useId().replace(/:/g, '');
  return (
    <div
      className="absolute inset-0 pointer-events-none overflow-hidden rounded-[22px] select-none"
      aria-hidden="true"
    >
      <svg className="absolute inset-0 w-full h-full opacity-[0.38]" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern
            id={`sk-paper-${patternId}`}
            width="36"
            height="36"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="4" cy="6" r="0.7" fill={borderColor} fillOpacity="0.18" />
            <circle cx="21" cy="14" r="0.55" fill="#7A6238" fillOpacity="0.1" />
            <circle cx="12" cy="29" r="0.65" fill={borderColor} fillOpacity="0.14" />
            <circle cx="30" cy="26" r="0.5" fill="#7A6238" fillOpacity="0.09" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#sk-paper-${patternId})`} />
      </svg>
      <div
        className="absolute inset-0"
        style={{
          boxShadow: 'inset 0 0 36px rgba(164, 134, 82, 0.13)',
        }}
      />
    </div>
  );
};

/**
 * Vintage header decoration displayed below the adventure title:
 * - 'postal_valbrume': Tilted silver-ivory envelope + circular Valbrume mountain postmark + wavy lines + golden rules
 * - 'envelope_only': Centered wax-sealed envelope between golden rules
 * - 'compass': Vintage compass rose between golden rules
 * - 'ornate_line': Minimal golden hairline with diamond star
 * - 'none': Nothing rendered
 */
export const MapHeaderOrnament: React.FC<{
  style: MapHeaderIllustrationStyle;
  stampText?: string;
  primaryColor?: string;
  secondaryColor?: string;
  borderColor?: string;
}> = ({
  style,
  stampText = 'VALBRUME',
  primaryColor = '#234232',
  secondaryColor = '#8B232B',
  borderColor = '#C49A45',
}) => {
  const arcId = useId().replace(/:/g, '');

  if (style === 'none') return null;

  if (style === 'ornate_line') {
    return (
      <div className="flex items-center justify-center gap-3 w-full max-w-md mx-auto pt-1" aria-hidden="true">
        <div className="h-[1.5px] flex-1 max-w-[120px] rounded-full" style={{ backgroundColor: borderColor }} />
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
          <path d="M10 1L12.2 7.8L19 10L12.2 12.2L10 19L7.8 12.2L1 10L7.8 7.8Z" fill={borderColor} />
        </svg>
        <div className="h-[1.5px] flex-1 max-w-[120px] rounded-full" style={{ backgroundColor: borderColor }} />
      </div>
    );
  }

  if (style === 'compass') {
    return (
      <div className="flex items-center justify-center gap-3.5 w-full max-w-md mx-auto pt-1" aria-hidden="true">
        <div className="h-[1.5px] flex-1 max-w-[110px] rounded-full" style={{ backgroundColor: borderColor }} />
        <svg width="42" height="42" viewBox="0 0 44 44" fill="none">
          <circle cx="22" cy="22" r="18" stroke={borderColor} strokeWidth="1.5" />
          <circle cx="22" cy="22" r="14" stroke={primaryColor} strokeWidth="0.9" strokeDasharray="2 2.5" />
          <path d="M22 5L25.5 18.5L39 22L25.5 25.5L22 39L18.5 25.5L5 22L18.5 18.5Z" fill={borderColor} fillOpacity="0.3" stroke={primaryColor} strokeWidth="1.2" />
          <circle cx="22" cy="22" r="2.8" fill={secondaryColor} />
        </svg>
        <div className="h-[1.5px] flex-1 max-w-[110px] rounded-full" style={{ backgroundColor: borderColor }} />
      </div>
    );
  }

  if (style === 'envelope_only') {
    return (
      <div className="flex items-center justify-center gap-3.5 w-full max-w-md mx-auto pt-1" aria-hidden="true">
        <div className="h-[1.5px] flex-1 max-w-[110px] rounded-full" style={{ backgroundColor: borderColor }} />
        <svg width="52" height="36" viewBox="0 0 54 38" fill="none" className="-rotate-3">
          <rect x="2" y="3" width="50" height="32" rx="4" fill="#F5EFE3" stroke={borderColor} strokeWidth="1.6" />
          <path d="M3.5 5L27 21.5L50.5 5" stroke={borderColor} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M3.5 33L19 19M50.5 33L35 19" stroke={borderColor} strokeOpacity="0.45" strokeWidth="1.2" />
          <circle cx="27" cy="20.5" r="4.5" fill={secondaryColor} stroke="#FAF3E6" strokeWidth="1" />
          <circle cx="27" cy="20.5" r="1.4" fill="#E8C56E" />
        </svg>
        <div className="h-[1.5px] flex-1 max-w-[110px] rounded-full" style={{ backgroundColor: borderColor }} />
      </div>
    );
  }

  // Default: 'postal_valbrume' — finely engraved vintage envelope + Valbrume mountain postmark + cancellation waves
  const cleanStamp = (stampText || 'VALBRUME').toUpperCase().slice(0, 14);
  const stampFontSize = cleanStamp.length > 10 ? 5.6 : cleanStamp.length > 8 ? 6.2 : 6.8;
  const stampLetterSpacing = cleanStamp.length > 10 ? 0.65 : 1.15;

  return (
    <div
      className="flex items-center justify-center gap-2.5 sm:gap-4 w-full max-w-lg mx-auto pt-0.5"
      aria-hidden="true"
    >
      <div
        className="h-[1.4px] flex-1 max-w-[78px] sm:max-w-[125px] rounded-full opacity-80"
        style={{ backgroundColor: borderColor }}
      />

      <svg
        viewBox="0 0 212 64"
        className="w-[144px] sm:w-[174px] h-auto shrink-0 overflow-visible"
        fill="none"
      >
        <defs>
          {/* Baseline arc inset at r=16.5 inside inner ring (r=24.2) so uppercase cap height (~5px) stays comfortably inside with generous margin */}
          <path
            id={`valbrume-arc-${arcId}`}
            d="M 91.5 32.5 A 16.5 16.5 0 0 1 124.5 32.5"
          />
          <linearGradient id={`env-silver-${arcId}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F5F3EF" />
            <stop offset="55%" stopColor="#E7E3DC" />
            <stop offset="100%" stopColor="#D7D2C8" />
          </linearGradient>
          <linearGradient id={`env-flap-silver-${arcId}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#EBE7DF" />
          </linearGradient>
          <clipPath id={`stamp-inner-${arcId}`}>
            <circle cx="108" cy="32" r="23.4" />
          </clipPath>
        </defs>

        {/* Left tilted silver-ivory envelope */}
        <g transform="translate(8 14) rotate(-6.5 26 17)">
          {/* Soft paper shadow */}
          <rect
            x="2.2"
            y="2.8"
            width="51"
            height="33"
            rx="3.2"
            fill="#5C4E3E"
            fillOpacity="0.1"
          />
          <rect
            x="1"
            y="1"
            width="51"
            height="33"
            rx="3"
            fill={`url(#env-silver-${arcId})`}
            stroke="#594C3E"
            strokeWidth="1.35"
          />
          <path
            d="M2.5 32.5L19.5 17.5M50.5 32.5L33.5 17.5"
            stroke="#594C3E"
            strokeOpacity="0.38"
            strokeWidth="1.05"
            strokeLinecap="round"
          />
          <path
            d="M2 2.2L26.5 20L51 2.2Z"
            fill={`url(#env-flap-silver-${arcId})`}
            stroke="#594C3E"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
        </g>

        {/* Circular Valbrume Postmark Cachet */}
        <g>
          {/* Outer & inner engraved double rings */}
          <circle
            cx="108"
            cy="32"
            r="27"
            fill="#FAF3E6"
            fillOpacity="0.65"
            stroke="#5B4A38"
            strokeWidth="1.45"
          />
          <circle
            cx="108"
            cy="32"
            r="24.2"
            stroke="#5B4A38"
            strokeWidth="0.7"
            strokeOpacity="0.65"
          />

          {/* Curved city text neatly nested inside top arc with crisp whitespace */}
          <text
            fill="#473A2C"
            fontSize={stampFontSize}
            fontWeight="700"
            letterSpacing={stampLetterSpacing}
            style={{ fontFamily: 'Fraunces, Lora, Georgia, serif' }}
          >
            <textPath href={`#valbrume-arc-${arcId}`} startOffset="50%" textAnchor="middle">
              {cleanStamp}
            </textPath>
          </text>

          {/* Engraved alpine mountain range inside inner circle */}
          <g clipPath={`url(#stamp-inner-${arcId})`}>
            {/* Distant back ridge */}
            <path
              d="M87 43.2L96.5 32.2L103 37.2L109.5 26.8L116 35.4L121.5 31.8L129 43.2Z"
              fill="#CBBFA8"
              fillOpacity="0.32"
            />
            {/* Sunlit snow faces (left slopes) */}
            <path
              d="M96.5 32.2L90.5 43.2H101.5L96.5 32.2Z"
              fill="#FFFDF8"
              fillOpacity="0.85"
            />
            <path
              d="M109.5 26.8L101.2 43.2H109.2L108.4 35.5L111.4 33.4L109.5 26.8Z"
              fill="#FFFDF8"
              fillOpacity="0.92"
            />
            {/* Shaded alpine rock faces (right slopes) */}
            <path
              d="M96.5 32.2L103.5 43.2H97.8L96.5 32.2Z"
              fill="#6A5A48"
              fillOpacity="0.34"
            />
            <path
              d="M109.5 26.8L121.5 43.2H109.2L111.4 33.4L108.4 35.5L109.5 26.8Z"
              fill="#6A5A48"
              fillOpacity="0.4"
            />
            <path
              d="M121.5 31.8L128.5 43.2H121.2L121.5 31.8Z"
              fill="#6A5A48"
              fillOpacity="0.3"
            />
            {/* Fine engraved mountain outlines & ridge lines */}
            <path
              d="M88.5 43.2L96.5 32.2L101.8 36.8M101.2 43.2L109.5 26.8L121.2 43.2M116.5 36.8L121.5 31.8L127.8 43.2"
              stroke="#5B4A38"
              strokeWidth="1.05"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Subtle ridge shadow line */}
            <path
              d="M109.5 26.8L108.5 35.2L111.6 33.2"
              stroke="#5B4A38"
              strokeWidth="0.75"
              strokeOpacity="0.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Horizon ground line */}
            <path
              d="M88 43.4H128"
              stroke="#5B4A38"
              strokeWidth="1"
              strokeLinecap="round"
            />
            {/* Subtle vintage stamp lower ornamental dots */}
            <circle cx="99.5" cy="49" r="0.9" fill="#5B4A38" fillOpacity="0.55" />
            <path
              d="M104 49.2H112"
              stroke="#5B4A38"
              strokeWidth="0.85"
              strokeOpacity="0.55"
              strokeLinecap="round"
            />
            <circle cx="116.5" cy="49" r="0.9" fill="#5B4A38" fillOpacity="0.55" />
          </g>
        </g>

        {/* Three graceful wavy postal cancellation lines flowing cleanly from the right rim */}
        <g stroke="#5B4A38" strokeWidth="1.05" strokeLinecap="round" strokeOpacity="0.72">
          <path d="M136.5 24.5C147 19.8 158 29.2 169 24.5C179 20.2 190 27.6 204 23.5" />
          <path d="M137.5 31.5C148 26.8 159 36.2 170 31.5C180 27.2 191 34.6 205 30.5" />
          <path d="M136.5 38.5C147 33.8 158 43.2 169 38.5C179 34.2 190 41.6 204 37.5" />
        </g>
      </svg>

      <div
        className="h-[1.4px] flex-1 max-w-[78px] sm:max-w-[125px] rounded-full opacity-80"
        style={{ backgroundColor: borderColor }}
      />
    </div>
  );
};

/**
 * Decorative golden burst rays floating outside top-left of the active medallion (exact mockup detail).
 */
export const ActiveMedallionBurstRays: React.FC<{
  color?: string;
  className?: string;
}> = ({ color = '#C49A45', className = '' }) => (
  <svg
    width="36"
    height="36"
    viewBox="0 0 36 36"
    fill="none"
    className={`pointer-events-none select-none ${className}`}
    aria-hidden="true"
  >
    <path
      d="M27 5L29.5 13.5"
      stroke={color}
      strokeWidth="2.8"
      strokeLinecap="round"
    />
    <path
      d="M12 12L21 19"
      stroke={color}
      strokeWidth="2.8"
      strokeLinecap="round"
    />
    <path
      d="M6 25.5L15 27.5"
      stroke={color}
      strokeWidth="2.8"
      strokeLinecap="round"
    />
  </svg>
);

/**
 * Miniature gliding wax-sealed SVG envelope used when advancing between steps.
 */
export const TinyPostalEnvelopeSvg: React.FC<{
  size?: number;
  className?: string;
  borderColor?: string;
  secondaryColor?: string;
}> = ({
  size = 26,
  className = '',
  borderColor = '#C49A45',
  secondaryColor = '#8B232B',
}) => (
  <svg
    width={size}
    height={Math.round(size * 0.78)}
    viewBox="0 0 32 25"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    <rect
      x="1.5"
      y="2"
      width="29"
      height="21"
      rx="3.5"
      fill="#FFFDF8"
      stroke={borderColor}
      strokeWidth="1.8"
    />
    <path
      d="M2.5 3.5L16 14L29.5 3.5"
      stroke={borderColor}
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M2.5 21.5L11 13.5M29.5 21.5L21 13.5"
      stroke={borderColor}
      strokeOpacity="0.45"
      strokeWidth="1.3"
      strokeLinecap="round"
    />
    <circle cx="16" cy="13.5" r="3.4" fill={secondaryColor} stroke="#FAF3E6" strokeWidth="1" />
    <circle cx="16" cy="13.5" r="1.2" fill="#E8C56E" />
  </svg>
);

/**
 * Vintage Sealed Envelope Destination SVG + Notched Gold Cartouche.
 * Faithfully reproduces the mockup's Destination I / II / III sealed envelopes,
 * and animates softly open when the player discovers that ending!
 */
export const VintageDestinationItem: React.FC<{
  style: MapDestinationStyle;
  label: string;
  isReached: boolean;
  isSelected: boolean;
  isAlternative: boolean;
  animationsEnabled: boolean;
  primaryColor: string;
  secondaryColor: string;
  borderColor: string;
  paperColor: string;
  onClick: () => void;
  buttonRef: (el: HTMLButtonElement | null) => void;
}> = ({
  style,
  label,
  isReached,
  isSelected,
  isAlternative,
  animationsEnabled,
  primaryColor,
  secondaryColor,
  borderColor,
  paperColor,
  onClick,
  buttonRef,
}) => {
  const gradId = useId().replace(/:/g, '');

  const renderCartouche = () => (
    <div className="relative mt-1.5 w-full max-w-[138px] sm:max-w-[158px] lg:max-w-[172px] mx-auto">
      <div
        className="relative px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-[9px] border-[1.75px] shadow-[0_2px_6px_rgba(65,48,22,0.08)] transition-all"
        style={{
          backgroundColor: isReached ? primaryColor : paperColor,
          borderColor: borderColor,
          boxShadow: isSelected
            ? `0 0 0 2px ${secondaryColor}, 0 4px 12px rgba(65,48,22,0.16)`
            : undefined,
        }}
      >
        {/* Subtle vintage notched corner accents */}
        <span
          className="absolute top-1 left-1 w-1 h-1 rounded-full opacity-55"
          style={{ backgroundColor: borderColor }}
          aria-hidden="true"
        />
        <span
          className="absolute top-1 right-1 w-1 h-1 rounded-full opacity-55"
          style={{ backgroundColor: borderColor }}
          aria-hidden="true"
        />
        <span
          className="block font-map-serif font-bold text-[11px] sm:text-[13px] lg:text-[14px] leading-tight text-center break-words"
          style={{ color: isReached ? '#FAF3E6' : primaryColor }}
        >
          {label}
        </span>
      </div>
    </div>
  );

  // Alternative style: classic Flag Medallion
  if (style === 'flag_medallion') {
    return (
      <div
        className={`flex flex-col items-center transition-opacity ${
          isAlternative ? 'opacity-65 hover:opacity-95' : ''
        }`}
      >
        <button
          ref={buttonRef}
          type="button"
          onClick={onClick}
          aria-pressed={isSelected}
          aria-label={isReached ? `Dénouement découvert : ${label}` : `Destination mystérieuse : ${label}`}
          className="group relative w-[74px] h-[74px] sm:w-[92px] sm:h-[92px] rounded-full p-[3.5px] cursor-pointer transition-transform duration-200 hover:scale-105 active:scale-95 focus:outline-none"
          style={{
            border: `2.5px solid ${borderColor}`,
            backgroundColor: paperColor,
            boxShadow: isSelected
              ? `0 0 0 3px ${secondaryColor}, 0 8px 20px rgba(35,66,50,0.22)`
              : '0 6px 16px rgba(60,46,24,0.16)',
          }}
        >
          <span
            className="w-full h-full rounded-full flex items-center justify-center border-2"
            style={{
              backgroundColor: isReached ? primaryColor : '#F6EFDC',
              borderColor: borderColor,
            }}
          >
            {isReached ? (
              <Trophy className="w-7 h-7 sm:w-9 sm:h-9 text-[#E8C56E]" />
            ) : (
              <Flag className="w-7 h-7 sm:w-8 sm:h-8" style={{ color: primaryColor }} />
            )}
          </span>
        </button>
        {renderCartouche()}
      </div>
    );
  }

  // Alternative style: Wax Seal Emblem
  if (style === 'vintage_seal') {
    return (
      <div
        className={`flex flex-col items-center transition-opacity ${
          isAlternative ? 'opacity-65 hover:opacity-95' : ''
        }`}
      >
        <button
          ref={buttonRef}
          type="button"
          onClick={onClick}
          aria-pressed={isSelected}
          aria-label={isReached ? `Dénouement découvert : ${label}` : `Destination mystérieuse : ${label}`}
          className="group relative w-[76px] h-[76px] sm:w-[94px] sm:h-[94px] flex items-center justify-center cursor-pointer transition-transform duration-200 hover:scale-105 active:scale-95 focus:outline-none"
        >
          <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_6px_12px_rgba(70,30,24,0.22)]">
            <path
              d="M50 6C59 5 67 11 75 15C83 19 91 25 93 34C95 43 92 52 93 61C94 70 87 79 80 84C72 90 62 93 52 94C42 95 32 91 24 85C16 79 9 71 7 61C5 51 9 42 10 32C11 23 18 16 26 11C34 7 42 7 50 6Z"
              fill={isReached ? primaryColor : secondaryColor}
              stroke={borderColor}
              strokeWidth="2.5"
            />
            <circle cx="50" cy="50" r="32" fill="none" stroke="#E8C56E" strokeWidth="2" strokeDasharray="3 2.5" />
            {/* Fleur-de-lis / star */}
            <path
              d="M50 28C53 35 55 41 53 48C58 43 64 43 65 49C66 54 60 57 54 56C55 61 57 65 59 68H41C43 65 45 61 46 56C40 57 34 54 35 49C36 43 42 43 47 48C45 41 47 35 50 28Z"
              fill="#E8C56E"
            />
          </svg>
        </button>
        {renderCartouche()}
      </div>
    );
  }

  // Default styles: 'wax_envelope_holly' (mockup exact!) or 'wax_envelope' (clean)
  const showHolly = style === 'wax_envelope_holly';

  return (
    <div
      className={`flex flex-col items-center w-full transition-opacity ${
        isAlternative ? 'opacity-65 hover:opacity-95' : ''
      }`}
    >
      <button
        ref={buttonRef}
        type="button"
        onClick={onClick}
        aria-pressed={isSelected}
        aria-label={isReached ? `Dénouement découvert : ${label}` : `Destination mystérieuse : ${label}`}
        className="group relative w-full max-w-[116px] sm:max-w-[136px] lg:max-w-[148px] flex items-center justify-center cursor-pointer transition-transform duration-200 hover:-translate-y-1 hover:scale-[1.03] active:scale-95 focus:outline-none"
      >
        <svg
          viewBox="0 0 184 114"
          className="w-full h-auto overflow-visible drop-shadow-[0_6px_12px_rgba(74,54,28,0.16)]"
          fill="none"
        >
          <defs>
            <linearGradient id={`env-body-${gradId}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FDF7E8" />
              <stop offset="100%" stopColor="#EFE3C7" />
            </linearGradient>
            <linearGradient id={`env-flap-${gradId}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFFBF0" />
              <stop offset="100%" stopColor="#F3E7CC" />
            </linearGradient>
            <radialGradient id={`wax-seal-${gradId}`} cx="40%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#B63740" />
              <stop offset="65%" stopColor={secondaryColor} />
              <stop offset="100%" stopColor="#65161C" />
            </radialGradient>
          </defs>

          {/* Subtle grounded shadow ellipse */}
          <ellipse cx="92" cy="104" rx="68" ry="6.5" fill="#7D6949" fillOpacity="0.16" />

          {/* If reached: open flap + golden revealed letter peeking out! */}
          {isReached && (
            <g className={animationsEnabled ? 'sk-map-envelope-open' : undefined}>
              {/* Open top flap */}
              <path
                d="M24 28L92 2L160 28Z"
                fill={`url(#env-flap-${gradId})`}
                stroke={borderColor}
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              {/* Glowing parchment note emerging */}
              <rect
                x="42"
                y="12"
                width="100"
                height="42"
                rx="4"
                fill="#FFFDF6"
                stroke={borderColor}
                strokeWidth="1.6"
              />
              <path d="M62 24H122M70 32H114" stroke={borderColor} strokeWidth="1.6" strokeLinecap="round" strokeOpacity="0.7" />
              <path
                d="M92 14L93.8 18.6L98.5 20.2L93.8 21.8L92 26.4L90.2 21.8L85.5 20.2L90.2 18.6Z"
                fill={borderColor}
              />
            </g>
          )}

          {/* Envelope main body */}
          <rect
            x="22"
            y="26"
            width="140"
            height="76"
            rx="6"
            fill={`url(#env-body-${gradId})`}
            stroke={borderColor}
            strokeWidth="2.4"
          />

          {/* Subtle bottom interior fold creases */}
          <path
            d="M25 99L74 60M159 99L110 60"
            stroke={borderColor}
            strokeOpacity="0.52"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M24 98H160"
            stroke="#D2BE93"
            strokeOpacity="0.45"
            strokeWidth="2"
          />

          {/* Closed triangular flap (when undiscovered) OR lower tuck (when reached) */}
          {!isReached ? (
            <>
              <path
                d="M24 28L92 72L160 28Z"
                fill={`url(#env-flap-${gradId})`}
                stroke={borderColor}
                strokeWidth="2.1"
                strokeLinejoin="round"
              />
              {/* Soft inner frost/paper highlight along top rim */}
              <path
                d="M29 30.5H155"
                stroke="#FFFFFF"
                strokeOpacity="0.72"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </>
          ) : (
            <path
              d="M24 28L92 68L160 28"
              fill="none"
              stroke={borderColor}
              strokeWidth="2"
              strokeLinejoin="round"
            />
          )}

          {/* Sculpted Burgundy Wax Seal with Golden Fleur-de-lis */}
          <g transform={isReached ? 'translate(0 12) scale(0.92)' : 'translate(0 0)'} style={{ transformOrigin: '92px 67px' }}>
            {/* Outer irregular organic wax rim */}
            <path
              d="M92 47C98 46.5 103.5 49 107.5 52.5C111.5 56 113.5 61.5 113 67C112.5 72.5 110 78 105.5 81.5C101 85 95.5 86.5 90 86C84.5 85.5 79 83.5 75.5 79C72 74.5 70.5 68.5 71.5 62.5C72.5 56.5 75.5 52 80.5 49.5C84.5 47.5 88 47.2 92 47Z"
              fill={`url(#wax-seal-${gradId})`}
              stroke="#6A181E"
              strokeWidth="1.2"
            />
            <circle
              cx="92"
              cy="66.5"
              r="15.2"
              fill="none"
              stroke="#E8C56E"
              strokeOpacity="0.55"
              strokeWidth="1.15"
            />
            {/* Ornate golden fleur-de-lis inside seal */}
            <path
              d="M92 54.5C94.2 58.6 95.2 62.2 93.8 66.2C97.2 63.2 101.2 63.5 101.6 67.2C102 70.4 98.4 72.2 94.4 71.5C95 74.4 96.4 76.6 97.6 78.2H86.4C87.6 76.6 89 74.4 89.6 71.5C85.6 72.2 82 70.4 82.4 67.2C82.8 63.5 86.8 63.2 90.2 66.2C88.8 62.2 89.8 58.6 92 54.5Z"
              fill="#E8C56E"
            />
            <rect x="86.5" y="69.5" width="11" height="1.8" rx="0.9" fill="#E8C56E" />
          </g>

          {/* Botanical winter holly sprigs & berries at lower left & right corners (mockup detail!) */}
          {showHolly && (
            <>
              {/* Left corner foliage */}
              <g>
                <ellipse cx="18" cy="96" rx="13" ry="5" fill="#FFFFFF" fillOpacity="0.78" />
                <path
                  d="M25 99C18 92 14 84 13 76C18 81 23 87 27 94Z"
                  fill={primaryColor}
                  fillOpacity="0.88"
                />
                <path
                  d="M22 100C13 98 6 95 2 91C9 90 16 92 23 96Z"
                  fill="#446C57"
                />
                <path
                  d="M29 101C25 93 26 84 30 78C32 85 33 93 31 100Z"
                  fill="#3B614D"
                />
                <circle cx="19" cy="92" r="2.7" fill={secondaryColor} />
                <circle cx="13.5" cy="96" r="2.3" fill="#B2323B" />
                <circle cx="24.5" cy="97.5" r="2.2" fill={secondaryColor} />
              </g>

              {/* Right corner foliage */}
              <g>
                <ellipse cx="166" cy="96" rx="13" ry="5" fill="#FFFFFF" fillOpacity="0.78" />
                <path
                  d="M159 99C166 92 170 84 171 76C166 81 161 87 157 94Z"
                  fill={primaryColor}
                  fillOpacity="0.88"
                />
                <path
                  d="M162 100C171 98 178 95 182 91C175 90 168 92 161 96Z"
                  fill="#446C57"
                />
                <path
                  d="M155 101C159 93 158 84 154 78C152 85 151 93 153 100Z"
                  fill="#3B614D"
                />
                <circle cx="165" cy="92" r="2.7" fill={secondaryColor} />
                <circle cx="170.5" cy="96" r="2.3" fill="#B2323B" />
                <circle cx="159.5" cy="97.5" r="2.2" fill={secondaryColor} />
              </g>
            </>
          )}
        </svg>
      </button>

      {renderCartouche()}
    </div>
  );
};
