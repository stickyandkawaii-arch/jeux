import React from 'react';
import { useSiteTheme } from '../../utils/siteTheme';

export const FestivePineGarland: React.FC<{ className?: string }> = ({ className = '' }) => {
  const siteTheme = useSiteTheme();
  const uid = React.useId().replace(/:/g, '');
  const swagCount = 12;
  const swagW = 240;
  const totalW = swagCount * swagW; // 2880px wide, 74px tall — stays 1:1 undistorted via xMidYMin slice
  const swagIndices = Array.from({ length: swagCount }, (_, idx) => idx);

  if (siteTheme === 'classique') {
    return (
      <svg
        viewBox={`0 0 ${totalW} 64`}
        preserveAspectRatio="xMidYMin slice"
        className={`w-full h-10 sm:h-12 block pointer-events-none select-none ${className}`}
        aria-hidden="true"
      >
        {swagIndices.map((idx) => {
          const x = idx * swagW;
          return (
            <g key={`parme-${idx}`} transform={`translate(${x}, 0)`}>
              <path
                d="M 0 10 Q 120 46 240 10"
                fill="none"
                stroke="#C9B2E3"
                strokeWidth="4.5"
                strokeLinecap="round"
              />
              <path
                d="M 0 12 Q 120 49 240 12"
                fill="none"
                stroke="#8A5EB0"
                strokeWidth="1.5"
                strokeDasharray="5 7"
                strokeLinecap="round"
                opacity="0.75"
              />
              {[
                { cx: 58, cy: 25, r: 3.4, c: '#8A5EB0' },
                { cx: 120, cy: 33, r: 4, c: '#B896D8' },
                { cx: 182, cy: 25, r: 3.4, c: '#8A5EB0' },
              ].map((dot, di) => (
                <g key={di}>
                  <circle cx={dot.cx} cy={dot.cy} r={dot.r + 3} fill="#EFE3FA" opacity="0.75" />
                  <circle cx={dot.cx} cy={dot.cy} r={dot.r} fill={dot.c} />
                </g>
              ))}
              {/* 4-point lilas star pendant at swag crest */}
              <line x1="240" y1="12" x2="240" y2="30" stroke="#A67EC9" strokeWidth="1.3" />
              <path
                d="M 240 27 L 243 34 L 250 36.5 L 243 39 L 240 46 L 237 39 L 230 36.5 L 237 34 Z"
                fill="#734998"
              />
              <circle cx="240" cy="36.5" r="1.8" fill="#FAF6FE" />
            </g>
          );
        })}
      </svg>
    );
  }

  if (siteTheme === 'hiver') {
    const leafAnchors = [
      { px: 20, py: 13, ang: 15 },
      { px: 44, py: 18, ang: 12 },
      { px: 68, py: 22, ang: 8 },
      { px: 94, py: 25, ang: 4 },
      { px: 120, py: 26, ang: 0 },
      { px: 146, py: 25, ang: -4 },
      { px: 172, py: 22, ang: -8 },
      { px: 196, py: 18, ang: -12 },
      { px: 220, py: 13, ang: -15 },
    ];

    return (
      <svg
        viewBox={`0 0 ${totalW} 64`}
        preserveAspectRatio="xMidYMin slice"
        className={`w-full h-10 sm:h-[52px] block pointer-events-none select-none ${className}`}
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={`hiver-glow-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="45%" stopColor="#B8DDF5" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#B8DDF5" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`hiver-crystal-${uid}`} x1="25%" y1="0%" x2="80%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="45%" stopColor="#CBE6F7" />
            <stop offset="100%" stopColor="#5C97BF" />
          </linearGradient>
          <linearGradient id={`hiver-leaf-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#8CC0DF" />
            <stop offset="100%" stopColor="#3B6F94" />
          </linearGradient>
        </defs>

        {swagIndices.map((idx) => {
          const x = idx * swagW;
          const isEven = idx % 2 === 0;

          return (
            <g key={`hiver-${idx}`} transform={`translate(${x}, 0)`}>
              {/* Airy silver-ice secondary pearl filament */}
              <path
                d="M 0 10 Q 120 43 240 10"
                fill="none"
                stroke="#BBD9EC"
                strokeWidth="1.15"
                strokeDasharray="2 5"
                strokeLinecap="round"
                opacity="0.9"
              />

              {/* Graceful main frosted stem */}
              <path
                d="M 0 8 Q 120 38 240 8"
                fill="none"
                stroke="#3A6C8E"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <path
                d="M 2 7.5 Q 120 37 238 7.5"
                fill="none"
                stroke="#E5F3FC"
                strokeWidth="0.9"
                strokeLinecap="round"
                opacity="0.85"
              />

              {/* Delicate frosted winter eucalyptus & pine sprig leaves */}
              {leafAnchors.map((pt, li) => {
                const isAlt = li % 2 === 0;
                return (
                  <g
                    key={li}
                    transform={`translate(${pt.px}, ${pt.py}) rotate(${pt.ang})`}
                  >
                    {/* Upper petite frosted leaf */}
                    <path
                      d="M -2 -1 C -1 -7, 4 -9, 7 -5 C 4 -2, 1 -1, -2 -1 Z"
                      fill={isAlt ? `url(#hiver-leaf-${uid})` : '#9AC8E4'}
                      stroke="#2F5E7E"
                      strokeWidth="0.55"
                      opacity="0.92"
                    />
                    {/* Lower petite frosted leaf */}
                    <path
                      d="M 2 1 C 1 7, -4 9, -7 5 C -4 2, -1 1, 2 1 Z"
                      fill={isAlt ? '#B8D9EE' : `url(#hiver-leaf-${uid})`}
                      stroke="#3B6F94"
                      strokeWidth="0.55"
                      opacity="0.88"
                    />
                    {/* Subtle frost berry / ice pearl accent every other pair */}
                    {li % 3 === 1 && (
                      <circle
                        cx="0"
                        cy="-1.5"
                        r="1.7"
                        fill="#FFFFFF"
                        stroke="#6BA3C8"
                        strokeWidth="0.65"
                      />
                    )}
                  </g>
                );
              })}

              {/* Soft twinkling ice-pearl fairy lights */}
              {[
                { cx: 52, cy: 21 },
                { cx: 188, cy: 21 },
              ].map((pt, i) => (
                <g
                  key={i}
                  className="animate-festive-twinkle"
                  style={{ animationDelay: `${((idx + i) % 4) * 0.55}s` }}
                >
                  <circle cx={pt.cx} cy={pt.cy} r="6.5" fill={`url(#hiver-glow-${uid})`} />
                  <circle
                    cx={pt.cx}
                    cy={pt.cy}
                    r="2.2"
                    fill="#FFFFFF"
                    stroke="#5B95BC"
                    strokeWidth="0.8"
                  />
                </g>
              ))}

              {/* Center swag delicate pendant: alternates faceted ice-drop & 4-point frost star */}
              <line
                x1="120"
                y1="27"
                x2="120"
                y2="37"
                stroke="#7EB2D4"
                strokeWidth="1"
                opacity="0.9"
              />
              {isEven ? (
                <g transform="translate(120, 44)">
                  <circle cx="0" cy="-7" r="1.3" fill="#FFFFFF" stroke="#538CB3" strokeWidth="0.7" />
                  <path
                    d="M 0 -5.5 C 3.8 -1.2, 4.5 2.5, 0 6.5 C -4.5 2.5, -3.8 -1.2, 0 -5.5 Z"
                    fill={`url(#hiver-crystal-${uid})`}
                    stroke="#386B8E"
                    strokeWidth="0.85"
                    strokeLinejoin="round"
                  />
                  <path d="M -1.2 -1.2 L -0.4 2.4" stroke="#FFFFFF" strokeWidth="1" strokeLinecap="round" opacity="0.9" />
                </g>
              ) : (
                <g
                  transform="translate(120, 43)"
                  className="animate-festive-twinkle"
                  style={{ animationDelay: `${(idx % 3) * 0.6}s` }}
                >
                  <circle cx="0" cy="0" r="8" fill={`url(#hiver-glow-${uid})`} />
                  <path
                    d="M 0 -6.5 L 1.7 -1.7 L 6.5 0 L 1.7 1.7 L 0 6.5 L -1.7 1.7 L -6.5 0 L -1.7 -1.7 Z"
                    fill="#FFFFFF"
                    stroke="#3C7196"
                    strokeWidth="0.9"
                    strokeLinejoin="round"
                  />
                  <circle cx="0" cy="0" r="1.4" fill="#6AA5CC" />
                </g>
              )}

              {/* Crest knot: tiny frosted bow + intricate 6-point crystalline snowflake */}
              <g transform="translate(240, 8)">
                {/* Petite glacier-blue ribbon bow */}
                <path
                  d="M 0 0 C -5 -4, -9 -2, -7 2 C -5 4, -2 2, 0 0 Z"
                  fill="#6BA3C8"
                  stroke="#2F5E7E"
                  strokeWidth="0.7"
                />
                <path
                  d="M 0 0 C 5 -4, 9 -2, 7 2 C 5 4, 2 2, 0 0 Z"
                  fill="#6BA3C8"
                  stroke="#2F5E7E"
                  strokeWidth="0.7"
                />
                <circle cx="0" cy="0" r="1.9" fill="#EBF6FC" stroke="#2F5E7E" strokeWidth="0.7" />

                {/* Fine silver thread */}
                <line x1="0" y1="2" x2="0" y2="23" stroke="#7EB2D4" strokeWidth="1" />
                <circle cx="0" cy="14" r="1.2" fill="#FFFFFF" stroke="#6BA3C8" strokeWidth="0.6" />

                {/* Intricate 6-point snowflake crystal (lightweight, delicate) */}
                <g transform="translate(0, 32)">
                  <circle cx="0" cy="0" r="11" fill={`url(#hiver-glow-${uid})`} opacity="0.6" />
                  {[0, 60, 120, 180, 240, 300].map((deg) => (
                    <g key={deg} transform={`rotate(${deg})`}>
                      <line
                        x1="0"
                        y1="-2.2"
                        x2="0"
                        y2="-9.2"
                        stroke="#2E5F80"
                        strokeWidth="1.1"
                        strokeLinecap="round"
                      />
                      <path
                        d="M -2.4 -6.8 L 0 -4.8 L 2.4 -6.8"
                        fill="none"
                        stroke="#4C86AD"
                        strokeWidth="0.9"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <circle cx="0" cy="-9.5" r="0.9" fill="#FFFFFF" stroke="#3A6E94" strokeWidth="0.55" />
                    </g>
                  ))}
                  {/* Hexagonal frost crystal center */}
                  <polygon
                    points="0,-2.6 2.25,-1.3 2.25,1.3 0,2.6 -2.25,1.3 -2.25,-1.3"
                    fill="#FFFFFF"
                    stroke="#2E5F80"
                    strokeWidth="0.85"
                  />
                </g>
              </g>
            </g>
          );
        })}
      </svg>
    );
  }

  // Rich crisp Christmas pine garland (Noël)
  return (
    <svg
      viewBox={`0 0 ${totalW} 74`}
      preserveAspectRatio="xMidYMin slice"
      className={`w-full h-12 sm:h-[60px] block pointer-events-none select-none ${className}`}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`bauble-red-${uid}`} cx="34%" cy="30%" r="68%">
          <stop offset="0%" stopColor="#F26373" />
          <stop offset="48%" stopColor="#C8283A" />
          <stop offset="100%" stopColor="#7C1320" />
        </radialGradient>
        <radialGradient id={`bauble-gold-${uid}`} cx="34%" cy="30%" r="68%">
          <stop offset="0%" stopColor="#FFF2B8" />
          <stop offset="50%" stopColor="#E4B244" />
          <stop offset="100%" stopColor="#9A6C19" />
        </radialGradient>
        <radialGradient id={`bulb-glow-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFF7D4" stopOpacity="0.95" />
          <stop offset="45%" stopColor="#F9CF5E" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#F9CF5E" stopOpacity="0" />
        </radialGradient>
      </defs>

      {swagIndices.map((idx) => {
        const x = idx * swagW;
        const isEven = idx % 2 === 0;
        // Pine needle tuft anchor points along the quadratic curve M 0 11 Q 120 48 240 11
        const needleAnchors = [
          { px: 18, py: 16, ang: 16 },
          { px: 38, py: 21, ang: 13 },
          { px: 58, py: 25, ang: 10 },
          { px: 78, py: 28, ang: 6 },
          { px: 98, py: 30, ang: 3 },
          { px: 120, py: 31, ang: 0 },
          { px: 142, py: 30, ang: -3 },
          { px: 162, py: 28, ang: -6 },
          { px: 182, py: 25, ang: -10 },
          { px: 202, py: 21, ang: -13 },
          { px: 222, py: 16, ang: -16 },
        ];
        return (
          <g key={`noel-swag-${idx}`} transform={`translate(${x}, 0)`}>
            {/* Core dark spruce branch */}
            <path
              d="M 0 11 Q 120 48 240 11"
              fill="none"
              stroke="#143B2C"
              strokeWidth="10"
              strokeLinecap="round"
            />
            {/* Lush layered evergreen pine needles fanning above & below */}
            {needleAnchors.map((n, ni) => (
              <g key={ni} transform={`translate(${n.px}, ${n.py}) rotate(${n.ang})`}>
                <path
                  d="M -7 -1 L 0 -9 L 7 -1 M -8 1 L 0 9 L 8 1"
                  fill="none"
                  stroke={ni % 2 === 0 ? '#1F5A42' : '#2C7556'}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M -4 -1 L 0 -6 L 4 -1 M -4 1 L 0 6 L 4 1"
                  fill="none"
                  stroke="#499873"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                  opacity="0.85"
                />
              </g>
            ))}

            {/* Delicate crimson velvet ribbon weaving through the pine */}
            <path
              d="M 0 13 C 42 29, 76 18, 120 33 C 164 46, 198 20, 240 13"
              fill="none"
              stroke="#C42537"
              strokeWidth="2.6"
              strokeLinecap="round"
              opacity="0.92"
            />
            {/* Thin golden garland wire */}
            <path
              d="M 4 14 Q 120 53 236 14"
              fill="none"
              stroke="#DFB34C"
              strokeWidth="1.2"
              opacity="0.85"
            />

            {/* Crisp twinkling golden fairy lights */}
            {[
              { cx: 44, cy: 24 },
              { cx: 84, cy: 32 },
              { cx: 156, cy: 32 },
              { cx: 196, cy: 24 },
            ].map((pt, li) => (
              <g
                key={li}
                className="animate-festive-twinkle"
                style={{ animationDelay: `${((idx + li) % 4) * 0.5}s` }}
              >
                <circle cx={pt.cx} cy={pt.cy} r="7.5" fill={`url(#bulb-glow-${uid})`} />
                <circle cx={pt.cx} cy={pt.cy} r="2.7" fill="#FFF8DC" stroke="#D99F2B" strokeWidth="0.9" />
              </g>
            ))}

            {/* Center swag hanging glossy Christmas bauble (alternating crimson & champagne gold) */}
            <line x1="120" y1="33" x2="120" y2="44" stroke="#D9A842" strokeWidth="1.4" />
            <rect x="117.5" y="42.5" width="5" height="3.2" rx="1" fill="#E6BE5C" stroke="#9A6D1C" strokeWidth="0.6" />
            <circle
              cx="120"
              cy="53.5"
              r="8.5"
              fill={isEven ? `url(#bauble-red-${uid})` : `url(#bauble-gold-${uid})`}
              stroke={isEven ? '#7B1522' : '#966A17'}
              strokeWidth="0.8"
            />
            <path
              d="M 115.8 50.5 A 5.2 5.2 0 0 1 119.5 47.4"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.5"
              strokeLinecap="round"
              opacity="0.82"
            />

            {/* Crest holly cluster + red bow + hanging golden star at x = 240 */}
            <g transform="translate(240, 12)">
              {/* Holly leaves */}
              <path
                d="M -2 0 C -8 -7, -17 -7, -20 -1 C -15 3, -10 7, -2 2 Z"
                fill="#1D6445"
                stroke="#113D29"
                strokeWidth="0.9"
              />
              <path
                d="M 2 0 C 8 -7, 17 -7, 20 -1 C 15 3, 10 7, 2 2 Z"
                fill="#247852"
                stroke="#113D29"
                strokeWidth="0.9"
              />
              {/* 3 glossy holly berries */}
              <circle cx="-4" cy="1.5" r="3.4" fill="#D42638" stroke="#7E1420" strokeWidth="0.7" />
              <circle cx="4" cy="1.5" r="3.4" fill="#C41E30" stroke="#7E1420" strokeWidth="0.7" />
              <circle cx="0" cy="5.5" r="3.6" fill="#E33243" stroke="#7E1420" strokeWidth="0.7" />
              <circle cx="-5" cy="0.3" r="1" fill="#FFFFFF" opacity="0.9" />
              <circle cx="3" cy="0.3" r="1" fill="#FFFFFF" opacity="0.9" />
              <circle cx="-1" cy="4.3" r="1" fill="#FFFFFF" opacity="0.9" />

              {/* Hanging crisp golden star ornament */}
              <line x1="0" y1="9" x2="0" y2="27" stroke="#DFB149" strokeWidth="1.4" />
              <polygon
                points="0,25 2.8,31 9.2,31.6 4.2,35.6 5.8,42 0,38.4 -5.8,42 -4.2,35.6 -9.2,31.6 -2.8,31"
                fill="#FFE184"
                stroke="#B88322"
                strokeWidth="0.9"
                strokeLinejoin="round"
              />
              <circle cx="0" cy="34" r="1.5" fill="#FFFDF5" opacity="0.9" />
            </g>
          </g>
        );
      })}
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
            'repeating-linear-gradient(-45deg, var(--sk-primary, #7A4FA6) 0px, var(--sk-primary, #7A4FA6) 8px, var(--sk-soft, #FAF6FE) 8px, var(--sk-soft, #FAF6FE) 16px)',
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
            'repeating-linear-gradient(-45deg, var(--sk-primary, #2B6E9E) 0px, var(--sk-primary, #2B6E9E) 8px, var(--sk-soft, #F2F9FD) 8px, var(--sk-soft, #F2F9FD) 16px)',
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

export const FestiveFormulaTopDecor: React.FC<{
  theme?: 'crimson' | 'pine';
  showSnow?: boolean;
}> = ({ theme = 'crimson', showSnow = false }) => {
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
    // Frost blue / glacier ribbon bow
    return (
      <>
        {showSnow && (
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
        )}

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
      {showSnow && (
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
      )}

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
