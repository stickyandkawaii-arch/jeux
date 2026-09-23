import React, { useId } from 'react';

interface ProtectedWatermarkOverlayProps {
  label?: string;
  showTag?: boolean;
  showBottomBadge?: boolean;
}

export const ProtectedWatermarkOverlay: React.FC<ProtectedWatermarkOverlayProps> = ({
  label = 'STICKY AND KAWAII',
  showTag = false,
  showBottomBadge = false
}) => {
  const rawId = useId();
  const patternId = `watermark-${rawId.replace(/:/g, '')}`;

  return (
    <div 
      className="absolute inset-0 pointer-events-none select-none overflow-hidden z-10"
      onContextMenu={(e) => e.preventDefault()}
      style={{ userSelect: 'none', WebkitUserSelect: 'none' }}
    >
      {/* Repeating soft white translucent diagonal watermark pattern */}
      <svg 
        className="absolute inset-0 w-full h-full pointer-events-none select-none" 
        xmlns="http://www.w3.org/2000/svg"
        style={{ filter: 'drop-shadow(0px 1px 2px rgba(0, 0, 0, 0.25))' }}
      >
        <defs>
          <pattern 
            id={patternId} 
            width="220" 
            height="120" 
            patternUnits="userSpaceOnUse" 
            patternTransform="rotate(-26)"
          >
            {/* Elegant white translucent main brand line */}
            <text 
              x="20" 
              y="42" 
              fill="rgba(255, 255, 255, 0.50)" 
              fontSize="13.5" 
              fontWeight="900" 
              fontFamily="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" 
              letterSpacing="2"
            >
              🌸 {label}
            </text>
            {/* Elegant white translucent sub-line */}
            <text 
              x="25" 
              y="64" 
              fill="rgba(255, 255, 255, 0.40)" 
              fontSize="9" 
              fontWeight="800" 
              fontFamily="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" 
              letterSpacing="1.2"
            >
              GAZETTE EXCLUSIVE • PROPRIÉTÉ PRIVÉE
            </text>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${patternId})`} />
      </svg>

      {/* Optional top-left security badge for full view */}
      {showTag && (
        <div className="absolute top-3 left-3 z-20">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-black/50 backdrop-blur-xs text-white/95 text-[11px] font-black rounded-lg border border-white/20 shadow-md">
            🔒 Gazette Exclusive • Reproduction Interdite
          </span>
        </div>
      )}

      {/* Optional bottom-left branded watermark pill (placed on left so it never collides with buttons) */}
      {showBottomBadge && (
        <div className="absolute bottom-3 left-3 z-20">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-black/50 backdrop-blur-xs text-white/95 text-xs font-black rounded-full border border-white/20 shadow-md">
            <span>🌸</span>
            <span>Sticky and Kawaii</span>
          </span>
        </div>
      )}
    </div>
  );
};
