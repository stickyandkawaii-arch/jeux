import React from 'react';
import { useSiteTheme } from '../../utils/siteTheme';

export const FestivePineGarland: React.FC<{ className?: string }> = ({ className = '' }) => {
  const siteTheme = useSiteTheme();

  if (siteTheme === 'classique') {
    return (
      <svg
        viewBox="0 0 1200 54"
        preserveAspectRatio="none"
        className={`w-full h-6 sm:h-8 block pointer-events-none select-none ${className}`}
        aria-hidden="true"
      >
        <path
          d="M 0 10 Q 150 38 300 12 Q 450 38 600 12 Q 750 38 900 12 Q 1050 38 1200 10"
          fill="none"
          stroke="#D8C5ED"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M 0 12 Q 150 42 300 14 Q 450 42 600 14 Q 750 42 900 14 Q 1050 42 1200 12"
          fill="none"
          stroke="#8A5EB0"
          strokeWidth="1.6"
          strokeDasharray="4 7"
          strokeLinecap="round"
          opacity="0.7"
        />
        {[75, 150, 225, 375, 450, 525, 675, 750, 825, 975, 1050, 1125].map((cx, i) => {
          const cy = i % 3 === 1 ? 30 : 23;
          return (
            <g key={cx}>
              <circle cx={cx} cy={cy} r="6.5" fill="#E8D8F8" opacity="0.55" />
              <circle cx={cx} cy={cy} r="3.2" fill={i % 2 === 0 ? '#8A5EB0' : '#B896D8'} />
            </g>
          );
        })}
        {[300, 600, 900].map((cx) => (
          <g key={`parme-star-${cx}`}>
            <path
              d={`M ${cx} 14 L ${cx + 3} 21 L ${cx + 10} 23 L ${cx + 3} 25 L ${cx} 32 L ${cx - 3} 25 L ${cx - 10} 23 L ${cx - 3} 21 Z`}
              fill="#734998"
              opacity="0.85"
            />
          </g>
        ))}
      </svg>
    );
  }

  if (siteTheme === 'hiver') {
    return (
      <svg
        viewBox="0 0 1200 60"
        preserveAspectRatio="none"
        className={`w-full h-7 sm:h-9 block pointer-events-none select-none ${className}`}
        aria-hidden="true"
      >
        <path
          d="M 0 10 Q 150 44 300 14 Q 450 44 600 14 Q 750 44 900 14 Q 1050 44 1200 10"
          fill="none"
          stroke="#B5D3E7"
          strokeWidth="6.5"
          strokeLinecap="round"
        />
        <path
          d="M 0 12 Q 150 46 300 16 Q 450 46 600 16 Q 750 46 900 16 Q 1050 46 1200 12"
          fill="none"
          stroke="#4E82A6"
          strokeWidth="2.5"
          strokeDasharray="5 8"
          strokeLinecap="round"
          opacity="0.7"
        />
        {[75, 150, 225, 375, 450, 525, 675, 750, 825, 975, 1050, 1125].map((cx, i) => {
          const cy = i % 3 === 1 ? 35 : 27;
          return (
            <g
              key={cx}
              className="animate-festive-twinkle"
              style={{ animationDelay: `${(i % 4) * 0.6}s` }}
            >
              <circle cx={cx} cy={cy} r="7.5" fill="#DFF0FA" opacity="0.75" />
              <circle cx={cx} cy={cy} r="3.4" fill="#6AA5CD" />
            </g>
          );
        })}
        {[300, 600, 900].map((cx) => (
          <g key={`snow-${cx}`}>
            <line x1={cx} y1="18" x2={cx} y2="38" stroke="#4E82A6" strokeWidth="1.6" />
            <line x1={cx - 8} y1="28" x2={cx + 8} y2="28" stroke="#4E82A6" strokeWidth="1.6" />
            <circle cx={cx} cy="28" r="3" fill="#FFFFFF" stroke="#4E82A6" strokeWidth="1.4" />
          </g>
        ))}
      </svg>
    );
  }

  return (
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
};

export const HollySprigCorner: React.FC<{ className?: string }> = ({ className = '' }) => {
  const siteTheme = useSiteTheme();

  if (siteTheme === 'classique') {
    return (
      <svg
        viewBox="0 0 64 64"
        className={`absolute w-9 h-9 sm:w-10 sm:h-10 pointer-events-none select-none ${className}`}
        aria-hidden="true"
      >
        <path
          d="M36 14 L39 24 L49 27 L39 30 L36 40 L33 30 L23 27 L33 24 Z"
          fill="#8A5EB0"
          opacity="0.75"
        />
        <path
          d="M18 36 L20 42 L26 44 L20 46 L18 52 L16 46 L10 44 L16 42 Z"
          fill="#B896D8"
          opacity="0.85"
        />
        <circle cx="48" cy="42" r="2.8" fill="#D8C5ED" />
      </svg>
    );
  }

  if (siteTheme === 'hiver') {
    return (
      <svg
        viewBox="0 0 64 64"
        className={`absolute w-9 h-9 sm:w-10 sm:h-10 pointer-events-none select-none ${className}`}
        aria-hidden="true"
      >
        <g stroke="#4E82A6" strokeWidth="2.2" strokeLinecap="round" opacity="0.8">
          <line x1="34" y1="14" x2="34" y2="50" />
          <line x1="16" y1="32" x2="52" y2="32" />
          <line x1="21" y1="19" x2="47" y2="45" />
          <line x1="47" y1="19" x2="21" y2="45" />
        </g>
        <circle cx="34" cy="32" r="4" fill="#EBF4FA" stroke="#2B5B7A" strokeWidth="1.6" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 64 64"
      className={`absolute w-10 h-10 sm:w-11 sm:h-11 pointer-events-none select-none drop-shadow-[0_1px_1px_rgba(0,0,0,0.12)] ${className}`}
      aria-hidden="true"
    >
      {/* Left spiky Christmas holly leaf */}
      <path
        d="M31 24 C27 16, 20 13, 12 13 C15 19, 12 24, 7 28 C14 29, 17 33, 17 39 C23 34, 28 31, 32 27 Z"
        fill="#1E6B47"
        stroke="#144D32"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path d="M30 25 L14 16" stroke="#4CA978" strokeWidth="1" strokeLinecap="round" opacity="0.7" />

      {/* Right spiky Christmas holly leaf */}
      <path
        d="M33 25 C39 17, 46 15, 55 17 C51 23, 53 28, 58 33 C50 33, 46 37, 45 43 C40 37, 36 33, 32 28 Z"
        fill="#247A52"
        stroke="#144D32"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path d="M34 26 L51 20" stroke="#5BC08A" strokeWidth="1" strokeLinecap="round" opacity="0.7" />

      {/* Bottom small holly leaf */}
      <path
        d="M32 29 C28 36, 27 44, 31 52 C35 45, 38 38, 35 29 Z"
        fill="#1A5C3D"
        stroke="#144D32"
        strokeWidth="1"
        strokeLinejoin="round"
      />

      {/* Three vivid glossy red Christmas holly berries */}
      <circle cx="28" cy="27" r="4.6" fill="#D62839" stroke="#8E1622" strokeWidth="0.9" />
      <circle cx="36.5" cy="27.5" r="4.4" fill="#C41E30" stroke="#8E1622" strokeWidth="0.9" />
      <circle cx="32" cy="33.5" r="4.6" fill="#E33243" stroke="#8E1622" strokeWidth="0.9" />

      {/* Crisp white berry shine highlights */}
      <circle cx="26.5" cy="25.5" r="1.3" fill="#FFFFFF" opacity="0.9" />
      <circle cx="35.2" cy="26" r="1.2" fill="#FFFFFF" opacity="0.9" />
      <circle cx="30.6" cy="32" r="1.3" fill="#FFFFFF" opacity="0.9" />
    </svg>
  );
};

export const CandyCaneRibbonTrim: React.FC<{ className?: string }> = ({ className = '' }) => {
  const siteTheme = useSiteTheme();

  if (siteTheme === 'classique') {
    return (
      <div
        aria-hidden="true"
        className={`w-full h-2 pointer-events-none select-none ${className}`}
        style={{
          background:
            'repeating-linear-gradient(-45deg, #7A4FA6 0px, #7A4FA6 8px, #FAF6FE 8px, #FAF6FE 16px)',
        }}
      />
    );
  }

  if (siteTheme === 'hiver') {
    return (
      <div
        aria-hidden="true"
        className={`w-full h-2 pointer-events-none select-none ${className}`}
        style={{
          background:
            'repeating-linear-gradient(-45deg, #2B6E9E 0px, #2B6E9E 8px, #F2F9FD 8px, #F2F9FD 16px)',
        }}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`w-full h-2 pointer-events-none select-none border-b border-[#E7C675]/60 ${className}`}
      style={{
        background:
          'repeating-linear-gradient(-45deg, #C62839 0px, #C62839 8px, #FFFDF9 8px, #FFFDF9 15px, #1F6B48 15px, #1F6B48 18px, #FFFDF9 18px, #FFFDF9 25px)',
      }}
    />
  );
};

export const ChaletAwningStrip: React.FC<{ className?: string; withScallops?: boolean }> = ({
  className = '',
  withScallops = true,
}) => {
  const siteTheme = useSiteTheme();
  const patternId = React.useId();

  const colors =
    siteTheme === 'classique'
      ? { a: '#8A5EB0', b: '#FAF6FE', c: '#5D3B82' }
      : siteTheme === 'hiver'
      ? { a: '#4E82A6', b: '#FFFFFF', c: '#2B5B7A' }
      : { a: '#B82E3D', b: '#FBF4E4', c: '#21463A' };

  if (!withScallops) {
    return (
      <div className={`relative w-full select-none pointer-events-none shrink-0 ${className}`} aria-hidden="true">
        <div
          className="h-4 sm:h-5 w-full"
          style={{
            background: `repeating-linear-gradient(90deg, ${colors.a} 0px, ${colors.a} 34px, ${colors.b} 34px, ${colors.b} 68px, ${colors.c} 68px, ${colors.c} 102px, ${colors.b} 102px, ${colors.b} 136px)`,
          }}
        />
      </div>
    );
  }

  return (
    <div className={`relative w-full select-none pointer-events-none shrink-0 ${className}`} aria-hidden="true">
      <svg className="w-full h-9 sm:h-10 block" preserveAspectRatio="none">
        <defs>
          <pattern
            id={`awning-${patternId}`}
            width="136"
            height="40"
            patternUnits="userSpaceOnUse"
          >
            <path d="M 0 0 H 34 V 24 A 17 15 0 0 1 0 24 Z" fill={colors.a} />
            <path d="M 34 0 H 68 V 24 A 17 15 0 0 1 34 24 Z" fill={colors.b} />
            <path d="M 68 0 H 102 V 24 A 17 15 0 0 1 68 24 Z" fill={colors.c} />
            <path d="M 102 0 H 136 V 24 A 17 15 0 0 1 102 24 Z" fill={colors.b} />
          </pattern>
        </defs>
        <rect x="0" y="0" width="100%" height="40" fill={`url(#awning-${patternId})`} />
      </svg>
    </div>
  );
};

export const FestiveFormulaTopDecor: React.FC<{ theme?: 'crimson' | 'pine' }> = ({
  theme = 'crimson',
}) => {
  const siteTheme = useSiteTheme();
  const isCrimson = theme === 'crimson';

  if (siteTheme === 'classique') {
    // No snow cap; delicate violet parme & lilas ribbon bow
    return (
      <svg
        viewBox="0 0 96 64"
        aria-hidden="true"
        className="pointer-events-none select-none absolute -top-[22px] left-1/2 -translate-x-1/2 w-[62px] sm:w-[70px] h-auto z-20 drop-shadow-[0_3px_4px_rgba(93,59,130,0.18)]"
      >
        {!isCrimson && (
          <path d="M14 4 L16 9 L21 11 L16 13 L14 18 L12 13 L7 11 L12 9 Z" fill="#B896D8" />
        )}
        <path
          d="M44 27 L32 56 L40 50 L45 57 L48 28 Z"
          fill={isCrimson ? '#8A5EB0' : '#5D3B82'}
        />
        <path
          d="M52 27 L64 56 L56 50 L51 57 L48 28 Z"
          fill={isCrimson ? '#734998' : '#4C2E6B'}
        />
        <path
          d="M46 23 C33 10 15 11 16 24 C17 35 34 33 46 25 Z"
          fill={isCrimson ? '#A278C8' : '#734998'}
        />
        <path
          d="M42 23 C33 15 23 16 23 23 C23 28 33 27 42 24 Z"
          fill={isCrimson ? '#C6A6E4' : '#966EC0'}
          opacity="0.65"
        />
        <path
          d="M50 23 C63 10 81 11 80 24 C79 35 62 33 50 25 Z"
          fill={isCrimson ? '#A278C8' : '#734998'}
        />
        <path
          d="M54 23 C63 15 73 16 73 23 C73 28 63 27 54 24 Z"
          fill={isCrimson ? '#C6A6E4' : '#966EC0'}
          opacity="0.65"
        />
        <rect
          x="42"
          y="17"
          width="12"
          height="13"
          rx="5"
          fill={isCrimson ? '#734998' : '#B896D8'}
        />
        {!isCrimson && <rect x="44.5" y="19.5" width="7" height="8" rx="3" fill="#5D3B82" />}
      </svg>
    );
  }

  if (siteTheme === 'hiver') {
    // Winter snow cap + frost blue / glacier ribbon bow
    return (
      <>
        <svg
          viewBox="0 0 420 22"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none select-none absolute -top-[8px] left-5 right-5 w-[calc(100%-2.5rem)] h-[18px] z-10 drop-shadow-[0_2px_2px_rgba(140,180,210,0.5)]"
        >
          <path
            d="M0 14 Q28 4 62 11 Q96 17 132 8 Q170 2 210 7 Q250 2 288 8 Q324 17 358 11 Q392 4 420 14 L420 19 Q360 15 300 18 Q210 14 120 18 Q60 15 0 19 Z"
            fill="#FFFFFF"
          />
        </svg>

        <svg
          viewBox="0 0 96 64"
          aria-hidden="true"
          className="pointer-events-none select-none absolute -top-[24px] left-1/2 -translate-x-1/2 w-[66px] sm:w-[74px] h-auto z-20 drop-shadow-[0_3px_4px_rgba(43,91,122,0.18)]"
        >
          <path
            d="M44 27 L32 56 L40 50 L45 57 L48 28 Z"
            fill={isCrimson ? '#4E82A6' : '#2B5B7A'}
          />
          <path
            d="M52 27 L64 56 L56 50 L51 57 L48 28 Z"
            fill={isCrimson ? '#3A6C8E' : '#214A65'}
          />
          <path
            d="M46 23 C33 10 15 11 16 24 C17 35 34 33 46 25 Z"
            fill={isCrimson ? '#689EC2' : '#3C7093'}
          />
          <path
            d="M50 23 C63 10 81 11 80 24 C79 35 62 33 50 25 Z"
            fill={isCrimson ? '#689EC2' : '#3C7093'}
          />
          <rect
            x="42"
            y="17"
            width="12"
            height="13"
            rx="5"
            fill={isCrimson ? '#2B5B7A' : '#96C1DC'}
          />
        </svg>
      </>
    );
  }

  return (
    <>
      <svg
        viewBox="0 0 420 22"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none select-none absolute -top-[8px] left-5 right-5 w-[calc(100%-2.5rem)] h-[18px] z-10 drop-shadow-[0_2px_2px_rgba(195,212,208,0.6)]"
      >
        <path
          d="M0 14 Q28 4 62 11 Q96 17 132 8 Q170 2 210 7 Q250 2 288 8 Q324 17 358 11 Q392 4 420 14 L420 19 Q360 15 300 18 Q210 14 120 18 Q60 15 0 19 Z"
          fill="#FFFFFF"
        />
      </svg>

      <svg
        viewBox="0 0 96 64"
        aria-hidden="true"
        className="pointer-events-none select-none absolute -top-[24px] left-1/2 -translate-x-1/2 w-[66px] sm:w-[74px] h-auto z-20 drop-shadow-[0_3px_4px_rgba(92,54,48,0.16)]"
      >
        {!isCrimson && (
          <path d="M14 4 L16 9 L21 11 L16 13 L14 18 L12 13 L7 11 L12 9 Z" fill="#E7BE52" />
        )}
        <path
          d="M44 27 L32 56 L40 50 L45 57 L48 28 Z"
          fill={isCrimson ? '#C33F56' : '#2E6A50'}
        />
        <path
          d="M52 27 L64 56 L56 50 L51 57 L48 28 Z"
          fill={isCrimson ? '#B23349' : '#245842'}
        />
        <path
          d="M46 23 C33 10 15 11 16 24 C17 35 34 33 46 25 Z"
          fill={isCrimson ? '#DC526A' : '#3C7E61'}
        />
        <path
          d="M42 23 C33 15 23 16 23 23 C23 28 33 27 42 24 Z"
          fill={isCrimson ? '#EC7287' : '#539879'}
          opacity="0.6"
        />
        <path
          d="M50 23 C63 10 81 11 80 24 C79 35 62 33 50 25 Z"
          fill={isCrimson ? '#DC526A' : '#3C7E61'}
        />
        <path
          d="M54 23 C63 15 73 16 73 23 C73 28 63 27 54 24 Z"
          fill={isCrimson ? '#EC7287' : '#539879'}
          opacity="0.6"
        />
        <rect
          x="42"
          y="17"
          width="12"
          height="13"
          rx="5"
          fill={isCrimson ? '#B5354B' : '#E7BE52'}
        />
        {!isCrimson && <rect x="44.5" y="19.5" width="7" height="8" rx="3" fill="#2A614A" />}
      </svg>
    </>
  );
};

export const CHRISTMAS_PAGE_BG =
  'sk-themed-page-bg bg-gradient-to-b from-[#EDF4F8] via-[#FAF6F4] to-[#F6EFE9]';
