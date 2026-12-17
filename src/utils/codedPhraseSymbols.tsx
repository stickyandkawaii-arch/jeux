import React from 'react';

export type CodedPhraseCollectionId =
  | 'kawaii'
  | 'animals'
  | 'treats'
  | 'nature'
  | 'winter'
  | 'everyday'
  | 'geometric'
  | 'random';

export interface KawaiiSymbolDefinition {
  id: string;
  label: string;
  render: () => React.ReactNode;
}

export interface CodedPhraseCollection {
  id: CodedPhraseCollectionId;
  label: string;
  description: string;
  symbolIds: string[];
}

const INK = '#2F3A36';
const STROKE = {
  stroke: INK,
  strokeWidth: 1.75,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

/**
 * 74 completely distinct inline SVG illustrations (no OS/emoji font dependency,
 * no color-only duplicates — every symbol has its own unmistakable silhouette).
 */
export const KAWAII_SVG_SYMBOLS: KawaiiSymbolDefinition[] = [
  // === CIEL & NATURE ===
  {
    id: 'star',
    label: 'Étoile',
    render: () => (
      <g>
        <path
          d="M18 4.2 L21.7 12.2 L30.4 13.2 L23.9 19.1 L25.7 27.8 L18 23.4 L10.3 27.8 L12.1 19.1 L5.6 13.2 L14.3 12.2 Z"
          fill="#F9D56E"
          {...STROKE}
        />
        <circle cx="15.2" cy="17.2" r="1.1" fill={INK} />
        <circle cx="20.8" cy="17.2" r="1.1" fill={INK} />
        <path d="M16.7 19.5 Q18 20.6 19.3 19.5" fill="none" stroke={INK} strokeWidth="1.3" strokeLinecap="round" />
      </g>
    ),
  },
  {
    id: 'moon',
    label: 'Lune',
    render: () => (
      <g>
        <path
          d="M23.5 6.5 A12 12 0 1 0 29.5 24.5 A9.5 9.5 0 0 1 23.5 6.5 Z"
          fill="#FBE48F"
          {...STROKE}
        />
        <circle cx="15.5" cy="18.2" r="1.1" fill={INK} />
        <path d="M17.5 21 Q19 22 20.3 20.8" fill="none" stroke={INK} strokeWidth="1.3" strokeLinecap="round" />
      </g>
    ),
  },
  {
    id: 'sun',
    label: 'Soleil',
    render: () => (
      <g>
        <g stroke="#E9A23B" strokeWidth="2.2" strokeLinecap="round">
          <line x1="18" y1="3.5" x2="18" y2="7" />
          <line x1="18" y1="29" x2="18" y2="32.5" />
          <line x1="3.5" y1="18" x2="7" y2="18" />
          <line x1="29" y1="18" x2="32.5" y2="18" />
          <line x1="7.8" y1="7.8" x2="10.2" y2="10.2" />
          <line x1="25.8" y1="25.8" x2="28.2" y2="28.2" />
          <line x1="28.2" y1="7.8" x2="25.8" y2="10.2" />
          <line x1="10.2" y1="25.8" x2="7.8" y2="28.2" />
        </g>
        <circle cx="18" cy="18" r="8" fill="#FFD166" {...STROKE} />
        <circle cx="15.4" cy="17.2" r="1" fill={INK} />
        <circle cx="20.6" cy="17.2" r="1" fill={INK} />
        <path d="M16.5 19.8 Q18 21 19.5 19.8" fill="none" stroke={INK} strokeWidth="1.2" strokeLinecap="round" />
      </g>
    ),
  },
  {
    id: 'cloud',
    label: 'Nuage',
    render: () => (
      <g>
        <path
          d="M9.5 26.5 H26.8 A5.2 5.2 0 0 0 27.4 16.2 A7.2 7.2 0 0 0 13.7 13.8 A5.8 5.8 0 0 0 9.5 26.5 Z"
          fill="#DCEFF8"
          {...STROKE}
        />
        <circle cx="15.2" cy="20.2" r="1.1" fill={INK} />
        <circle cx="20.8" cy="20.2" r="1.1" fill={INK} />
        <path d="M16.8 22.3 Q18 23.3 19.2 22.3" fill="none" stroke={INK} strokeWidth="1.2" strokeLinecap="round" />
      </g>
    ),
  },
  {
    id: 'heart',
    label: 'Cœur',
    render: () => (
      <g>
        <path
          d="M18 30 C18 30 5.5 22.4 5.5 13.5 C5.5 9.2 8.9 6.2 12.8 6.2 C15.2 6.2 17 7.4 18 9.2 C19 7.4 20.8 6.2 23.2 6.2 C27.1 6.2 30.5 9.2 30.5 13.5 C30.5 22.4 18 30 18 30 Z"
          fill="#F48A9E"
          {...STROKE}
        />
        <path d="M10.5 11.5 Q11.8 9.8 14 10.2" fill="none" stroke="#FFF" strokeWidth="1.8" strokeLinecap="round" />
      </g>
    ),
  },
  {
    id: 'mushroom',
    label: 'Champignon',
    render: () => (
      <g>
        <path d="M13.5 20.5 H22.5 L23.5 29.2 A2.5 2.5 0 0 1 21 31.5 H15 A2.5 2.5 0 0 1 12.5 29.2 Z" fill="#F8EBD6" {...STROKE} />
        <path d="M5.5 20.5 C5.5 10.5 11 5.5 18 5.5 C25 5.5 30.5 10.5 30.5 20.5 Z" fill="#E46962" {...STROKE} />
        <circle cx="12.5" cy="13.5" r="2.2" fill="#FFF7EC" />
        <circle cx="22.5" cy="12" r="2" fill="#FFF7EC" />
        <circle cx="18" cy="16.5" r="1.6" fill="#FFF7EC" />
      </g>
    ),
  },
  {
    id: 'flower',
    label: 'Fleur',
    render: () => (
      <g>
        <circle cx="18" cy="9.5" r="4.8" fill="#F9B4C4" {...STROKE} />
        <circle cx="25.8" cy="15.2" r="4.8" fill="#F9B4C4" {...STROKE} />
        <circle cx="22.8" cy="24.5" r="4.8" fill="#F9B4C4" {...STROKE} />
        <circle cx="13.2" cy="24.5" r="4.8" fill="#F9B4C4" {...STROKE} />
        <circle cx="10.2" cy="15.2" r="4.8" fill="#F9B4C4" {...STROKE} />
        <circle cx="18" cy="18" r="5" fill="#FBE07B" {...STROKE} />
      </g>
    ),
  },
  {
    id: 'leaf',
    label: 'Feuille',
    render: () => (
      <g>
        <path
          d="M8.5 27.5 C7.5 16 14.5 7 28 6.5 C28.5 19.5 20 27.5 8.5 27.5 Z"
          fill="#8AC98E"
          {...STROKE}
        />
        <path d="M6.5 29.5 L22 13.5" fill="none" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
        <path d="M14 21.5 L14 16.5 M18 17.5 L22.5 17.5" fill="none" stroke={INK} strokeWidth="1.3" strokeLinecap="round" />
      </g>
    ),
  },
  {
    id: 'clover',
    label: 'Trèfle',
    render: () => (
      <g>
        <path d="M18 19 Q19 27 14 31" fill="none" stroke="#4D8B55" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="18" cy="11.5" r="5.2" fill="#77BE7E" {...STROKE} />
        <circle cx="11.8" cy="17.5" r="5.2" fill="#77BE7E" {...STROKE} />
        <circle cx="24.2" cy="17.5" r="5.2" fill="#77BE7E" {...STROKE} />
        <circle cx="18" cy="16.8" r="2.2" fill="#A4D9A6" />
      </g>
    ),
  },
  {
    id: 'cactus',
    label: 'Cactus',
    render: () => (
      <g>
        <path d="M11 25 H25 L23.5 31.5 H12.5 Z" fill="#D98A63" {...STROKE} />
        <path
          d="M14.5 25 V9.5 A3.5 3.5 0 0 1 21.5 9.5 V25 M14.5 17 H10.5 A2 2 0 0 1 8.5 15 V12.5 A1.8 1.8 0 0 1 12.1 12.5 V14.2 M21.5 15 H25.2 A2 2 0 0 0 27.2 13 V10.5 A1.8 1.8 0 0 0 23.6 10.5 V12.2"
          fill="#76BA86"
          {...STROKE}
        />
        <circle cx="18" cy="6.2" r="2" fill="#F48A9E" stroke={INK} strokeWidth="1.2" />
      </g>
    ),
  },
  {
    id: 'shell',
    label: 'Coquillage',
    render: () => (
      <g>
        <path
          d="M18 29 C11 29 5.5 23.5 5.5 16.5 C5.5 10.5 11 7 18 7 C25 7 30.5 10.5 30.5 16.5 C30.5 23.5 25 29 18 29 Z"
          fill="#F8C8B4"
          {...STROKE}
        />
        <path d="M18 28.5 V8 M18 28.5 L11.5 10 M18 28.5 L24.5 10 M18 28.5 L7.5 16 M18 28.5 L28.5 16" fill="none" stroke={INK} strokeWidth="1.2" />
        <rect x="14.5" y="27.5" width="7" height="3.2" rx="1.4" fill="#F2AE95" {...STROKE} />
      </g>
    ),
  },
  {
    id: 'mountain',
    label: 'Montagne',
    render: () => (
      <g>
        <path d="M4 29 L14.5 9 L25 29 Z" fill="#8EA8B8" {...STROKE} />
        <path d="M15.5 29 L23.5 14 L32 29 Z" fill="#6F8C9E" {...STROKE} />
        <path d="M14.5 9 L11.2 15.2 L14.5 13.8 L17.8 15.2 Z" fill="#FFF" {...STROKE} />
      </g>
    ),
  },
  {
    id: 'pine',
    label: 'Sapin',
    render: () => (
      <g>
        <rect x="15.8" y="26.5" width="4.4" height="5" rx="1" fill="#9C6B4E" {...STROKE} />
        <path d="M18 4.5 L27 15 H22.5 L28.5 22 H23 L29.5 27.5 H6.5 L13 22 H7.5 L13.5 15 H9 Z" fill="#52946B" {...STROKE} />
      </g>
    ),
  },
  {
    id: 'rainbow',
    label: 'Arc-en-ciel',
    render: () => (
      <g>
        <path d="M6 25 A12 12 0 0 1 30 25" fill="none" stroke="#EC7687" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M9.5 25 A8.5 8.5 0 0 1 26.5 25" fill="none" stroke="#F8CE6A" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M13 25 A5 5 0 0 1 23 25" fill="none" stroke="#7CC6DE" strokeWidth="3" strokeLinecap="round" />
        <circle cx="8" cy="26.5" r="3.2" fill="#FFF" {...STROKE} />
        <circle cx="28" cy="26.5" r="3.2" fill="#FFF" {...STROKE} />
      </g>
    ),
  },
  {
    id: 'acorn',
    label: 'Gland',
    render: () => (
      <g>
        <path d="M18 5 V8.5" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
        <path d="M10.5 16.5 C10.5 25 14 29.5 18 31 C22 29.5 25.5 25 25.5 16.5 Z" fill="#D49A6A" {...STROKE} />
        <path d="M8.5 16.5 C8.5 10.5 12.8 8 18 8 C23.2 8 27.5 10.5 27.5 16.5 Z" fill="#8B5A3C" {...STROKE} />
      </g>
    ),
  },

  // === GOURMANDISES & FRUITS ===
  {
    id: 'strawberry',
    label: 'Fraise',
    render: () => (
      <g>
        <path
          d="M18 31 C11.5 28 7.5 21 8.5 14.5 C9.3 10.2 13.2 8.5 18 8.5 C22.8 8.5 26.7 10.2 27.5 14.5 C28.5 21 24.5 28 18 31 Z"
          fill="#EC6A7A"
          {...STROKE}
        />
        <path d="M11 10.2 L14.8 12.5 L18 7 L21.2 12.5 L25 10.2 L21.5 8 L18 5.5 L14.5 8 Z" fill="#6BB876" {...STROKE} />
        <circle cx="14" cy="17" r="1" fill="#FFF3B0" />
        <circle cx="22" cy="17" r="1" fill="#FFF3B0" />
        <circle cx="18" cy="21" r="1" fill="#FFF3B0" />
        <circle cx="15" cy="24.5" r="1" fill="#FFF3B0" />
        <circle cx="21" cy="24.5" r="1" fill="#FFF3B0" />
      </g>
    ),
  },
  {
    id: 'cherry',
    label: 'Cerise',
    render: () => (
      <g>
        <path d="M12.5 22 Q15 11 22 7 M23.5 23 Q23 14 22 7" fill="none" stroke="#5A8E58" strokeWidth="2" strokeLinecap="round" />
        <path d="M22 7 Q27 6 28 10 Q23 11 22 7 Z" fill="#7AC17E" {...STROKE} />
        <circle cx="12" cy="24.5" r="5.5" fill="#D94A5A" {...STROKE} />
        <circle cx="23.5" cy="25.5" r="5.5" fill="#E65D6C" {...STROKE} />
        <circle cx="10.2" cy="22.8" r="1.2" fill="#FFF" />
        <circle cx="21.7" cy="23.8" r="1.2" fill="#FFF" />
      </g>
    ),
  },
  {
    id: 'apple',
    label: 'Pomme',
    render: () => (
      <g>
        <path d="M18 10.5 V6.2" stroke="#7A4F34" strokeWidth="2" strokeLinecap="round" />
        <path d="M18.5 8 Q23 5 24.5 8.5 Q21 10.5 18.5 8 Z" fill="#7CC07D" {...STROKE} />
        <path
          d="M18 11 C14 9 8 11.5 8 18.5 C8 25.5 12.5 30.5 16 30.5 C17.2 30.5 17.6 29.8 18 29.8 C18.4 29.8 18.8 30.5 20 30.5 C23.5 30.5 28 25.5 28 18.5 C28 11.5 22 9 18 11 Z"
          fill="#E55B5B"
          {...STROKE}
        />
        <path d="M12 15.5 Q12.8 13.5 14.5 13.5" fill="none" stroke="#FFF" strokeWidth="1.6" strokeLinecap="round" />
      </g>
    ),
  },
  {
    id: 'pear',
    label: 'Poire',
    render: () => (
      <g>
        <path d="M18 8.5 V5" stroke="#7A4F34" strokeWidth="2" strokeLinecap="round" />
        <path
          d="M18 8.5 C14.5 8.5 13.5 12 13 15 C11.5 18.5 9.5 21 9.5 24.5 C9.5 28.5 13 31 18 31 C23 31 26.5 28.5 26.5 24.5 C26.5 21 24.5 18.5 23 15 C22.5 12 21.5 8.5 18 8.5 Z"
          fill="#C5DC76"
          {...STROKE}
        />
        <circle cx="15.2" cy="23.5" r="1.2" fill="#FFF" />
      </g>
    ),
  },
  {
    id: 'carrot',
    label: 'Carotte',
    render: () => (
      <g>
        <path d="M23 12 L27 5.5 M24 13 L30.5 9.5 M22 11.5 L23 5" fill="none" stroke="#68B26B" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M25 14 C22 10.5 17.5 11.5 15.5 13.5 L6.5 29.5 L22.5 20.5 C24.5 18.5 26.5 16 25 14 Z" fill="#F2944B" {...STROKE} />
        <path d="M16 17 L19 20 M12.5 21.5 L15 24" stroke={INK} strokeWidth="1.2" strokeLinecap="round" />
      </g>
    ),
  },
  {
    id: 'lemon',
    label: 'Citron',
    render: () => (
      <g>
        <path
          d="M6.5 18 C7.5 11 13 9 18 9 C23 9 28.5 11 29.5 18 C28.5 25 23 27 18 27 C13 27 7.5 25 6.5 18 Z"
          fill="#FBE26B"
          {...STROKE}
        />
        <circle cx="5.2" cy="18" r="2" fill="#FBE26B" {...STROKE} />
        <circle cx="30.8" cy="18" r="2" fill="#FBE26B" {...STROKE} />
        <path d="M12.5 14.5 Q18 12.5 23.5 14.5" fill="none" stroke="#FFF" strokeWidth="1.6" strokeLinecap="round" />
      </g>
    ),
  },
  {
    id: 'cup',
    label: 'Tasse',
    render: () => (
      <g>
        <path d="M13 8 Q14 5.5 13 4 M18.5 8 Q19.5 5.5 18.5 4" fill="none" stroke="#A6B7B1" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M25 14.5 H28.5 A3.5 3.5 0 0 1 28.5 21.5 H25" fill="none" {...STROKE} />
        <path d="M7.5 12 H25.5 V22.5 A6.5 6.5 0 0 1 19 29 H14 A6.5 6.5 0 0 1 7.5 22.5 Z" fill="#F5D3C8" {...STROKE} />
        <circle cx="13.5" cy="19.5" r="1" fill={INK} />
        <circle cx="19.5" cy="19.5" r="1" fill={INK} />
        <path d="M15.3 21.5 Q16.5 22.6 17.7 21.5" fill="none" stroke={INK} strokeWidth="1.2" strokeLinecap="round" />
      </g>
    ),
  },
  {
    id: 'cupcake',
    label: 'Cupcake',
    render: () => (
      <g>
        <path d="M10 19.5 H26 L24 30.5 H12 Z" fill="#E8B88A" {...STROKE} />
        <path d="M14.5 19.5 L15.2 30.5 M21.5 19.5 L20.8 30.5" stroke={INK} strokeWidth="1.1" />
        <path
          d="M8.5 19.5 C8.5 14.5 11.5 12 14.5 11.5 C15 8.5 21 8.5 21.5 11.5 C24.5 12 27.5 14.5 27.5 19.5 Z"
          fill="#F9B8CB"
          {...STROKE}
        />
        <circle cx="18" cy="7.5" r="2.6" fill="#E25464" {...STROKE} />
      </g>
    ),
  },
  {
    id: 'croissant',
    label: 'Croissant',
    render: () => (
      <g>
        <path
          d="M6 24 C6 15 11.5 10 18 10 C24.5 10 30 15 30 24 C27.5 26 24.5 25 23.5 22 C21.5 19 14.5 19 12.5 22 C11.5 25 8.5 26 6 24 Z"
          fill="#EBB367"
          {...STROKE}
        />
        <path d="M13 11.5 L14.5 19.5 M23 11.5 L21.5 19.5" stroke={INK} strokeWidth="1.4" strokeLinecap="round" />
      </g>
    ),
  },
  {
    id: 'candy',
    label: 'Bonbon',
    render: () => (
      <g>
        <path d="M5.5 12.5 L11.5 16.5 L5.5 23.5 Z" fill="#B59DF0" {...STROKE} />
        <path d="M30.5 12.5 L24.5 16.5 L30.5 23.5 Z" fill="#B59DF0" {...STROKE} />
        <ellipse cx="18" cy="18" rx="7.5" ry="6.2" fill="#F79EC2" {...STROKE} />
        <path d="M14.5 13 Q18 18 14.5 23 M21.5 13 Q18 18 21.5 23" fill="none" stroke="#FFF" strokeWidth="1.6" />
      </g>
    ),
  },
  {
    id: 'icecream',
    label: 'Glace',
    render: () => (
      <g>
        <path d="M11.5 17.5 H24.5 L18 32 Z" fill="#E9B87D" {...STROKE} />
        <circle cx="14" cy="14.5" r="5" fill="#F9B4C9" {...STROKE} />
        <circle cx="22" cy="14.5" r="5" fill="#A9E3C6" {...STROKE} />
        <circle cx="18" cy="10" r="5" fill="#FFF0C2" {...STROKE} />
      </g>
    ),
  },
  {
    id: 'donut',
    label: 'Donut',
    render: () => (
      <g>
        <circle cx="18" cy="18" r="11.5" fill="#E8B87E" {...STROKE} />
        <path d="M7.5 16 C9 10 13.5 7 18 7 C22.5 7 27 10 28.5 16 C26.5 18 24.5 16.5 22.5 17.5 C20.5 18.5 15.5 18.5 13.5 17.5 C11.5 16.5 9.5 18 7.5 16 Z" fill="#F59AB7" stroke={INK} strokeWidth="1.3" />
        <circle cx="18" cy="18" r="4.2" fill="#FAF6EE" {...STROKE} />
      </g>
    ),
  },
  {
    id: 'pretzel',
    label: 'Bretzel',
    render: () => (
      <g>
        <path
          d="M11 26 C6 22 6 12 12.5 10 C17 8.5 19 14 18 18 C17 14 19 8.5 23.5 10 C30 12 30 22 25 26 C21 28.5 15 28.5 11 26 Z"
          fill="none"
          stroke="#C88446"
          strokeWidth="4.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M11 26 C6 22 6 12 12.5 10 C17 8.5 19 14 18 18 C17 14 19 8.5 23.5 10 C30 12 30 22 25 26 C21 28.5 15 28.5 11 26 Z"
          fill="none"
          stroke={INK}
          strokeWidth="1.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    ),
  },
  {
    id: 'cheese',
    label: 'Fromage',
    render: () => (
      <g>
        <path d="M6 25.5 V15.5 L28 9.5 L30 25.5 Z" fill="#F9D66A" {...STROKE} />
        <circle cx="13" cy="20" r="2.2" fill="#E3AD39" />
        <circle cx="22.5" cy="18.5" r="2.6" fill="#E3AD39" />
        <circle cx="18.5" cy="23.2" r="1.4" fill="#E3AD39" />
      </g>
    ),
  },

  // === ANIMAUX ===
  {
    id: 'butterfly',
    label: 'Papillon',
    render: () => (
      <g>
        <ellipse cx="11.5" cy="13.5" rx="6.2" ry="5.5" fill="#B79CED" {...STROKE} />
        <ellipse cx="24.5" cy="13.5" rx="6.2" ry="5.5" fill="#B79CED" {...STROKE} />
        <ellipse cx="12.5" cy="23" rx="4.8" ry="4.4" fill="#F7A8C8" {...STROKE} />
        <ellipse cx="23.5" cy="23" rx="4.8" ry="4.4" fill="#F7A8C8" {...STROKE} />
        <rect x="16.4" y="10.5" width="3.2" height="15.5" rx="1.6" fill="#4B4258" {...STROKE} />
        <path d="M17 10.5 Q14.5 6 12.5 7 M19 10.5 Q21.5 6 23.5 7" fill="none" stroke={INK} strokeWidth="1.3" strokeLinecap="round" />
      </g>
    ),
  },
  {
    id: 'bee',
    label: 'Abeille',
    render: () => (
      <g>
        <ellipse cx="14.5" cy="10.5" rx="4.2" ry="3.2" fill="#E2F4FC" {...STROKE} />
        <ellipse cx="21.5" cy="10.5" rx="4.2" ry="3.2" fill="#E2F4FC" {...STROKE} />
        <ellipse cx="18" cy="20.5" rx="10" ry="7.2" fill="#FBD35D" {...STROKE} />
        <path d="M14.5 13.8 V27.2 M20.5 13.8 V27.2" stroke={INK} strokeWidth="2.4" />
        <circle cx="11.2" cy="19.5" r="1.2" fill={INK} />
      </g>
    ),
  },
  {
    id: 'snail',
    label: 'Escargot',
    render: () => (
      <g>
        <path d="M6 27.5 H26.5 C29.5 27.5 31 25 30 22.5 C29 20.5 26.5 20.5 25 22 H11 C8 22 6 24.5 6 27.5 Z" fill="#F2D7B6" {...STROKE} />
        <circle cx="15" cy="18.5" r="8.2" fill="#E5988B" {...STROKE} />
        <path d="M15 18.5 m-3.5 0 a3.5 3.5 0 1 0 7 0 a2.2 2.2 0 1 0 -4.4 0" fill="none" stroke={INK} strokeWidth="1.5" strokeLinecap="round" />
        <path d="M27.5 21.5 L29.5 15.5 M25.5 21.5 L25 16" stroke={INK} strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="29.5" cy="15" r="1.1" fill={INK} />
        <circle cx="25" cy="15.5" r="1.1" fill={INK} />
      </g>
    ),
  },
  {
    id: 'cat',
    label: 'Chat',
    render: () => (
      <g>
        <path d="M8.5 16.5 L9.5 7.5 L15.5 12 H20.5 L26.5 7.5 L27.5 16.5 C28.5 23.5 24 29 18 29 C12 29 7.5 23.5 8.5 16.5 Z" fill="#F6C89F" {...STROKE} />
        <circle cx="14.2" cy="18.5" r="1.3" fill={INK} />
        <circle cx="21.8" cy="18.5" r="1.3" fill={INK} />
        <path d="M16.8 21.2 L18 22.2 L19.2 21.2" fill="none" stroke={INK} strokeWidth="1.3" strokeLinecap="round" />
        <path d="M6 19.5 H10.5 M6.5 22.2 H10.5 M25.5 19.5 H30 M25.5 22.2 H29.5" stroke={INK} strokeWidth="1.2" strokeLinecap="round" />
      </g>
    ),
  },
  {
    id: 'rabbit',
    label: 'Lapin',
    render: () => (
      <g>
        <ellipse cx="13.5" cy="10.5" rx="3.2" ry="6.8" fill="#FFF5F7" {...STROKE} />
        <ellipse cx="22.5" cy="10.5" rx="3.2" ry="6.8" fill="#FFF5F7" {...STROKE} />
        <ellipse cx="13.5" cy="10.5" rx="1.4" ry="4" fill="#F9B8C8" />
        <ellipse cx="22.5" cy="10.5" rx="1.4" ry="4" fill="#F9B8C8" />
        <circle cx="18" cy="22.5" r="8.5" fill="#FFF5F7" {...STROKE} />
        <circle cx="14.8" cy="21.5" r="1.2" fill={INK} />
        <circle cx="21.2" cy="21.5" r="1.2" fill={INK} />
        <circle cx="18" cy="23.8" r="1.1" fill="#F2859C" />
      </g>
    ),
  },
  {
    id: 'fox',
    label: 'Renard',
    render: () => (
      <g>
        <path d="M7 10 L13.5 13 H22.5 L29 10 L27 21 L18 29.5 L9 21 Z" fill="#EB8B52" {...STROKE} />
        <path d="M9.5 20.5 L18 29.5 L26.5 20.5 Q22 21.5 18 24.5 Q14 21.5 9.5 20.5 Z" fill="#FFF6EC" />
        <circle cx="14" cy="18.2" r="1.3" fill={INK} />
        <circle cx="22" cy="18.2" r="1.3" fill={INK} />
        <circle cx="18" cy="24.8" r="1.5" fill={INK} />
      </g>
    ),
  },
  {
    id: 'panda',
    label: 'Panda',
    render: () => (
      <g>
        <circle cx="10" cy="10.5" r="3.8" fill="#373D3B" {...STROKE} />
        <circle cx="26" cy="10.5" r="3.8" fill="#373D3B" {...STROKE} />
        <circle cx="18" cy="19.5" r="10.2" fill="#FFFFFF" {...STROKE} />
        <ellipse cx="13.5" cy="18.5" rx="2.9" ry="3.5" fill="#373D3B" />
        <ellipse cx="22.5" cy="18.5" rx="2.9" ry="3.5" fill="#373D3B" />
        <circle cx="13.8" cy="18" r="1" fill="#FFF" />
        <circle cx="22.2" cy="18" r="1" fill="#FFF" />
        <ellipse cx="18" cy="22.5" rx="2" ry="1.3" fill="#373D3B" />
      </g>
    ),
  },
  {
    id: 'fish',
    label: 'Poisson',
    render: () => (
      <g>
        <path d="M24 18 L31.5 11.5 V24.5 Z" fill="#77C3E0" {...STROKE} />
        <ellipse cx="15.5" cy="18" rx="10.5" ry="7.2" fill="#95D6EC" {...STROKE} />
        <circle cx="10.8" cy="16.5" r="1.4" fill={INK} />
        <path d="M16.5 13.5 Q19 18 16.5 22.5" fill="none" stroke={INK} strokeWidth="1.4" strokeLinecap="round" />
      </g>
    ),
  },
  {
    id: 'whale',
    label: 'Baleine',
    render: () => (
      <g>
        <path d="M16 9.5 Q14 5.5 11.5 7 M16 9.5 Q18 5.5 20.5 7" fill="none" stroke="#6ABCE2" strokeWidth="1.8" strokeLinecap="round" />
        <path
          d="M6.5 22 C6.5 14.5 11.5 11.5 18 11.5 C23.5 11.5 26 15.5 26 19.5 L31 16.5 V24 L25.5 22.5 C24.5 26 21 27.5 15.5 27.5 C9.5 27.5 6.5 25.5 6.5 22 Z"
          fill="#7AAFD4"
          {...STROKE}
        />
        <circle cx="12" cy="20" r="1.2" fill={INK} />
      </g>
    ),
  },
  {
    id: 'owl',
    label: 'Hibou',
    render: () => (
      <g>
        <path d="M10 10 L13.5 12 H22.5 L26 10 L27 21 C27 26.5 23 30 18 30 C13 30 9 26.5 9 21 Z" fill="#B58E6D" {...STROKE} />
        <circle cx="14.2" cy="17.5" r="3.6" fill="#FFF8EA" {...STROKE} />
        <circle cx="21.8" cy="17.5" r="3.6" fill="#FFF8EA" {...STROKE} />
        <circle cx="14.2" cy="17.5" r="1.4" fill={INK} />
        <circle cx="21.8" cy="17.5" r="1.4" fill={INK} />
        <path d="M16.5 21 L18 23.5 L19.5 21 Z" fill="#F1B24A" {...STROKE} />
      </g>
    ),
  },
  {
    id: 'turtle',
    label: 'Tortue',
    render: () => (
      <g>
        <circle cx="28" cy="21" r="3.8" fill="#8CC98A" {...STROKE} />
        <rect x="9.5" y="24" width="3.5" height="4.5" rx="1.5" fill="#8CC98A" {...STROKE} />
        <rect x="20.5" y="24" width="3.5" height="4.5" rx="1.5" fill="#8CC98A" {...STROKE} />
        <path d="M6.5 24 C6.5 14.5 11.5 10.5 17 10.5 C22.5 10.5 26 15 26 24 Z" fill="#5D9E68" {...STROKE} />
        <circle cx="29" cy="20.2" r="0.9" fill={INK} />
      </g>
    ),
  },
  {
    id: 'frog',
    label: 'Grenouille',
    render: () => (
      <g>
        <circle cx="12" cy="12" r="4" fill="#88CE83" {...STROKE} />
        <circle cx="24" cy="12" r="4" fill="#88CE83" {...STROKE} />
        <ellipse cx="18" cy="21.5" rx="11" ry="8" fill="#88CE83" {...STROKE} />
        <circle cx="12" cy="12" r="1.5" fill={INK} />
        <circle cx="24" cy="12" r="1.5" fill={INK} />
        <path d="M13.5 22.5 Q18 25.5 22.5 22.5" fill="none" stroke={INK} strokeWidth="1.5" strokeLinecap="round" />
      </g>
    ),
  },
  {
    id: 'penguin',
    label: 'Manchot',
    render: () => (
      <g>
        <ellipse cx="18" cy="19.5" rx="9.5" ry="11" fill="#465766" {...STROKE} />
        <ellipse cx="18" cy="22" rx="6.2" ry="7.5" fill="#FFFFFF" />
        <circle cx="14.8" cy="15.5" r="1.2" fill="#FFF" />
        <circle cx="21.2" cy="15.5" r="1.2" fill="#FFF" />
        <path d="M16 18 L18 20.5 L20 18 Z" fill="#F4A259" {...STROKE} />
      </g>
    ),
  },
  {
    id: 'ladybug',
    label: 'Coccinelle',
    render: () => (
      <g>
        <circle cx="18" cy="10.5" r="4.2" fill="#393D3F" {...STROKE} />
        <circle cx="18" cy="20.5" r="9.2" fill="#E35D5B" {...STROKE} />
        <line x1="18" y1="11.5" x2="18" y2="29.5" stroke={INK} strokeWidth="1.7" />
        <circle cx="13.5" cy="17.5" r="1.6" fill={INK} />
        <circle cx="22.5" cy="17.5" r="1.6" fill={INK} />
        <circle cx="14" cy="23.5" r="1.5" fill={INK} />
        <circle cx="22" cy="23.5" r="1.5" fill={INK} />
      </g>
    ),
  },
  {
    id: 'hedgehog',
    label: 'Hérisson',
    render: () => (
      <g>
        <path d="M6 24 L8 16 L11 18 L14 11 L17.5 14 L21.5 10.5 L24 16 L28.5 19.5 C30 22 28.5 26 25 26 H8.5 Z" fill="#9A7254" {...STROKE} />
        <path d="M20 26 C20 20 24 18 29 21.5 C30 23.5 28 26 25 26 Z" fill="#F2D7B6" {...STROKE} />
        <circle cx="26.2" cy="22" r="1" fill={INK} />
        <circle cx="29.2" cy="22.8" r="1.2" fill={INK} />
      </g>
    ),
  },
  {
    id: 'chick',
    label: 'Poussin',
    render: () => (
      <g>
        <path d="M16.5 7.5 Q18 4.5 19.5 7.5" fill="none" stroke="#E5B03B" strokeWidth="2" strokeLinecap="round" />
        <circle cx="18" cy="19.5" r="9.5" fill="#FCE068" {...STROKE} />
        <circle cx="14.5" cy="18" r="1.2" fill={INK} />
        <circle cx="21.5" cy="18" r="1.2" fill={INK} />
        <path d="M16.2 20.5 L18 22.8 L19.8 20.5 Z" fill="#F08B49" {...STROKE} />
        <path d="M14.5 29 V31.5 M21.5 29 V31.5" stroke="#E07D3E" strokeWidth="2" strokeLinecap="round" />
      </g>
    ),
  },

  // === HIVER ===
  {
    id: 'snowflake',
    label: 'Flocon',
    render: () => (
      <g stroke="#5FA7D4" strokeWidth="2.1" strokeLinecap="round">
        <line x1="18" y1="4.5" x2="18" y2="31.5" />
        <line x1="4.5" y1="18" x2="31.5" y2="18" />
        <line x1="8.5" y1="8.5" x2="27.5" y2="27.5" />
        <line x1="27.5" y1="8.5" x2="8.5" y2="27.5" />
        <path d="M15 8 L18 11 L21 8 M15 28 L18 25 L21 28 M8 15 L11 18 L8 21 M28 15 L25 18 L28 21" fill="none" />
        <circle cx="18" cy="18" r="2.6" fill="#E4F4FC" stroke="#5FA7D4" strokeWidth="1.6" />
      </g>
    ),
  },
  {
    id: 'snowman',
    label: 'Bonhomme de neige',
    render: () => (
      <g>
        <circle cx="18" cy="24.2" r="7" fill="#FFFFFF" {...STROKE} />
        <circle cx="18" cy="13.5" r="5.2" fill="#FFFFFF" {...STROKE} />
        <rect x="12.5" y="17.2" width="11" height="2.6" rx="1.2" fill="#D9535E" stroke={INK} strokeWidth="1.2" />
        <circle cx="16.2" cy="12.5" r="0.9" fill={INK} />
        <circle cx="19.8" cy="12.5" r="0.9" fill={INK} />
        <path d="M18 14 L22 14.8 L18 15.6 Z" fill="#F08B42" />
      </g>
    ),
  },
  {
    id: 'mitten',
    label: 'Moufle',
    render: () => (
      <g>
        <path
          d="M12 24 V13.5 A6.5 6.5 0 0 1 25 13.5 V18 L28.2 15.8 A2.2 2.2 0 0 1 30.8 19.2 L25 24 Z"
          fill="#E06C78"
          {...STROKE}
        />
        <rect x="10.5" y="24" width="16" height="5.5" rx="2.2" fill="#FFF7EE" {...STROKE} />
      </g>
    ),
  },
  {
    id: 'beanie',
    label: 'Bonnet',
    render: () => (
      <g>
        <circle cx="18" cy="7.5" r="3.2" fill="#FFF6EC" {...STROKE} />
        <path d="M8 23.5 C8 14.5 12 10 18 10 C24 10 28 14.5 28 23.5 Z" fill="#6F9CC4" {...STROKE} />
        <rect x="6.5" y="23" width="23" height="6" rx="2.8" fill="#E8EEF4" {...STROKE} />
      </g>
    ),
  },
  {
    id: 'candle',
    label: 'Bougie',
    render: () => (
      <g>
        <path d="M18 4.5 C21 8.5 21 11.5 18 13 C15 11.5 15 8.5 18 4.5 Z" fill="#F7BE4F" {...STROKE} />
        <rect x="12.5" y="14.5" width="11" height="15.5" rx="2" fill="#FBF2DE" {...STROKE} />
        <path d="M12.5 18 Q15.5 21 18 18 Q20.5 20.5 23.5 18" fill="none" stroke="#E5CFA3" strokeWidth="1.6" />
      </g>
    ),
  },
  {
    id: 'bell',
    label: 'Clochette',
    render: () => (
      <g>
        <circle cx="18" cy="27.5" r="2.8" fill="#D89B3C" {...STROKE} />
        <path d="M18 7.5 C12.5 7.5 10.5 12 10 18.5 L7.5 25.5 H28.5 L26 18.5 C25.5 12 23.5 7.5 18 7.5 Z" fill="#F5CB64" {...STROKE} />
        <circle cx="18" cy="6.2" r="2" fill="#E05D6A" {...STROKE} />
      </g>
    ),
  },
  {
    id: 'holly',
    label: 'Houx',
    render: () => (
      <g>
        <path d="M18 18 C11 11 5.5 14 7 21 C11 23 14.5 22 18 18 Z" fill="#529668" {...STROKE} />
        <path d="M18 18 C25 11 30.5 14 29 21 C25 23 21.5 22 18 18 Z" fill="#529668" {...STROKE} />
        <circle cx="18" cy="19.5" r="2.6" fill="#D84654" {...STROKE} />
        <circle cx="15.4" cy="22.8" r="2.4" fill="#D84654" {...STROKE} />
        <circle cx="20.6" cy="22.8" r="2.4" fill="#D84654" {...STROKE} />
      </g>
    ),
  },
  {
    id: 'sled',
    label: 'Luge',
    render: () => (
      <g>
        <rect x="8.5" y="13.5" width="19" height="4.5" rx="2" fill="#C97F51" {...STROKE} />
        <path d="M12.5 18 V24.5 M23.5 18 V24.5" stroke={INK} strokeWidth="2" />
        <path d="M6 25 H26.5 C29.5 25 31 23 30.5 20.5" fill="none" stroke="#5A748A" strokeWidth="2.4" strokeLinecap="round" />
      </g>
    ),
  },
  {
    id: 'chalet',
    label: 'Chalet',
    render: () => (
      <g>
        <rect x="9.5" y="16.5" width="17" height="13" rx="1.5" fill="#C79063" {...STROKE} />
        <path d="M5 18.5 L18 7.5 L31 18.5 Z" fill="#FFFFFF" {...STROKE} />
        <rect x="15.5" y="21.5" width="5" height="8" rx="1" fill="#7D4F30" {...STROKE} />
        <circle cx="18" cy="14" r="2" fill="#FBE07B" stroke={INK} strokeWidth="1.2" />
      </g>
    ),
  },

  // === LIEUX & OBJETS DU QUOTIDIEN ===
  {
    id: 'house',
    label: 'Maison',
    render: () => (
      <g>
        <rect x="9" y="16.5" width="18" height="13.5" rx="1.5" fill="#F8E7CE" {...STROKE} />
        <path d="M5.5 17.5 L18 7 L30.5 17.5 Z" fill="#D8696A" {...STROKE} />
        <rect x="15.5" y="21.5" width="5" height="8.5" rx="1" fill="#8C624A" {...STROKE} />
        <rect x="11.2" y="19.5" width="3.2" height="3.2" fill="#9ED6EE" stroke={INK} strokeWidth="1" />
      </g>
    ),
  },
  {
    id: 'castle',
    label: 'Château',
    render: () => (
      <g>
        <rect x="7" y="13" width="6" height="17" fill="#D7CBEB" {...STROKE} />
        <rect x="23" y="13" width="6" height="17" fill="#D7CBEB" {...STROKE} />
        <rect x="13" y="17" width="10" height="13" fill="#EAE2F8" {...STROKE} />
        <path d="M6 13 L10 6.5 L14 13 Z M22 13 L26 6.5 L30 13 Z" fill="#9478C7" {...STROKE} />
        <path d="M15.5 30 V24 A2.5 2.5 0 0 1 20.5 24 V30 Z" fill="#6D5894" {...STROKE} />
      </g>
    ),
  },
  {
    id: 'envelope',
    label: 'Enveloppe',
    render: () => (
      <g>
        <rect x="5.5" y="10" width="25" height="17" rx="2.5" fill="#FFF8EE" {...STROKE} />
        <path d="M6.5 11 L18 20 L29.5 11" fill="none" {...STROKE} />
        <circle cx="18" cy="19.5" r="2.6" fill="#E3657A" stroke={INK} strokeWidth="1.2" />
      </g>
    ),
  },
  {
    id: 'book',
    label: 'Livre',
    render: () => (
      <g>
        <path d="M6 10.5 Q12 8.5 18 11.5 Q24 8.5 30 10.5 V26.5 Q24 24.5 18 27.5 Q12 24.5 6 26.5 Z" fill="#FAF2E4" {...STROKE} />
        <line x1="18" y1="11.5" x2="18" y2="27.5" stroke={INK} strokeWidth="1.6" />
        <path d="M9.5 15 H14.5 M9.5 19 H14.5 M21.5 15 H26.5 M21.5 19 H26.5" stroke="#8CA49B" strokeWidth="1.5" strokeLinecap="round" />
      </g>
    ),
  },
  {
    id: 'pencil',
    label: 'Crayon',
    render: () => (
      <g>
        <path d="M23.5 7.5 L28.5 12.5 L13.5 27.5 L7 29 L8.5 22.5 Z" fill="#F8CA5C" {...STROKE} />
        <path d="M21 10 L26 15" stroke={INK} strokeWidth="1.6" />
        <path d="M8.5 22.5 L13.5 27.5" stroke={INK} strokeWidth="1.4" />
        <path d="M7 29 L9.8 28.2 L7.8 26.2 Z" fill={INK} />
      </g>
    ),
  },
  {
    id: 'gift',
    label: 'Cadeau',
    render: () => (
      <g>
        <rect x="7.5" y="15" width="21" height="15" rx="2" fill="#F8D2DC" {...STROKE} />
        <rect x="6" y="11" width="24" height="4.8" rx="1.5" fill="#F4A7BE" {...STROKE} />
        <rect x="15.8" y="11" width="4.4" height="19" fill="#D9506B" stroke={INK} strokeWidth="1.3" />
        <path d="M18 11 C13 6 10 9.5 14.5 11 M18 11 C23 6 26 9.5 21.5 11" fill="#D9506B" {...STROKE} />
      </g>
    ),
  },
  {
    id: 'crown',
    label: 'Couronne',
    render: () => (
      <g>
        <path d="M6.5 26.5 L5.5 12 L12.5 17.5 L18 9.5 L23.5 17.5 L30.5 12 L29.5 26.5 Z" fill="#F6C956" {...STROKE} />
        <circle cx="18" cy="21.5" r="2" fill="#E25D70" />
        <circle cx="11.5" cy="22" r="1.4" fill="#6BB6E3" />
        <circle cx="24.5" cy="22" r="1.4" fill="#6BB6E3" />
      </g>
    ),
  },
  {
    id: 'key',
    label: 'Clé',
    render: () => (
      <g>
        <circle cx="12.5" cy="18" r="6.2" fill="#F3C65D" {...STROKE} />
        <circle cx="12.5" cy="18" r="2.2" fill="#FAF6EE" {...STROKE} />
        <path d="M18.7 18 H30.5 M25.5 18 V22.5 M29.5 18 V21.5" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
      </g>
    ),
  },
  {
    id: 'balloon',
    label: 'Ballon',
    render: () => (
      <g>
        <path d="M18 24.5 Q16.5 28 19.5 31.5" fill="none" stroke={INK} strokeWidth="1.5" strokeLinecap="round" />
        <ellipse cx="18" cy="14.5" rx="8.5" ry="10" fill="#82C7E8" {...STROKE} />
        <path d="M14 10.5 Q14.8 8.5 16.8 8.2" fill="none" stroke="#FFF" strokeWidth="1.8" strokeLinecap="round" />
      </g>
    ),
  },
  {
    id: 'umbrella',
    label: 'Parapluie',
    render: () => (
      <g>
        <path d="M18 18 V28.5 A2.5 2.5 0 0 1 13 28.5" fill="none" {...STROKE} />
        <path d="M5.5 18.5 C5.5 10.5 11 6.5 18 6.5 C25 6.5 30.5 10.5 30.5 18.5 Q26.5 16 22.5 18.5 Q18 16 13.5 18.5 Q9.5 16 5.5 18.5 Z" fill="#A68FE0" {...STROKE} />
      </g>
    ),
  },
  {
    id: 'clock',
    label: 'Horloge',
    render: () => (
      <g>
        <circle cx="18" cy="18.5" r="10.5" fill="#FFFFFF" {...STROKE} />
        <circle cx="18" cy="18.5" r="8.2" fill="#EEF6F3" />
        <path d="M18 18.5 V12.5 M18 18.5 L22.5 20.5" stroke={INK} strokeWidth="2" strokeLinecap="round" />
        <circle cx="18" cy="18.5" r="1.4" fill="#D9506B" />
      </g>
    ),
  },
  {
    id: 'lantern',
    label: 'Lanterne',
    render: () => (
      <g>
        <path d="M14 8 A4 4 0 0 1 22 8" fill="none" {...STROKE} />
        <rect x="11" y="9" width="14" height="3.2" rx="1.2" fill="#4E665D" {...STROKE} />
        <rect x="10" y="12.2" width="16" height="13.8" rx="3" fill="#FBE394" {...STROKE} />
        <rect x="11" y="26" width="14" height="3.2" rx="1.2" fill="#4E665D" {...STROKE} />
        <circle cx="18" cy="19" r="2.6" fill="#F29E38" />
      </g>
    ),
  },
  {
    id: 'camera',
    label: 'Appareil photo',
    render: () => (
      <g>
        <path d="M12.5 11 L14.5 8.2 H21.5 L23.5 11 Z" fill="#89B4C4" {...STROKE} />
        <rect x="6" y="11" width="24" height="16.5" rx="3.2" fill="#A5CDD9" {...STROKE} />
        <circle cx="18" cy="19.2" r="5" fill="#FFFFFF" {...STROKE} />
        <circle cx="18" cy="19.2" r="2.5" fill="#3D5A68" />
      </g>
    ),
  },
  {
    id: 'compass',
    label: 'Boussole',
    render: () => (
      <g>
        <circle cx="18" cy="18" r="11" fill="#F5E6C8" {...STROKE} />
        <path d="M18 9.5 L21 18 L18 26.5 L15 18 Z" fill="#E36566" {...STROKE} />
        <path d="M18 18 L21 18 L18 26.5 L15 18 Z" fill="#5D8AA8" {...STROKE} />
        <circle cx="18" cy="18" r="1.6" fill="#FFF" />
      </g>
    ),
  },

  // === SYMBOLES GÉOMÉTRIQUES (26 silhouettes distinctes garanties) ===
  {
    id: 'geo_circle',
    label: 'Cercle',
    render: () => <circle cx="18" cy="18" r="10.5" fill="#73B59B" {...STROKE} />,
  },
  {
    id: 'geo_square',
    label: 'Carré',
    render: () => <rect x="8.5" y="8.5" width="19" height="19" rx="2.2" fill="#E88B8E" {...STROKE} />,
  },
  {
    id: 'geo_triangle',
    label: 'Triangle',
    render: () => <path d="M18 6.5 L29.5 27.5 H6.5 Z" fill="#F2C967" {...STROKE} />,
  },
  {
    id: 'geo_diamond',
    label: 'Losange',
    render: () => <path d="M18 5.5 L28.5 18 L18 30.5 L7.5 18 Z" fill="#82BCE0" {...STROKE} />,
  },
  {
    id: 'geo_pentagon',
    label: 'Pentagone',
    render: () => <path d="M18 6 L29 14 L25 28 H11 L7 14 Z" fill="#B79BE0" {...STROKE} />,
  },
  {
    id: 'geo_hexagon',
    label: 'Hexagone',
    render: () => <path d="M11.5 7 H24.5 L30.5 18 L24.5 29 H11.5 L5.5 18 Z" fill="#F0A574" {...STROKE} />,
  },
  {
    id: 'geo_cross',
    label: 'Croix',
    render: () => (
      <path d="M14 6.5 H22 V14 H29.5 V22 H22 V29.5 H14 V22 H6.5 V14 H14 Z" fill="#7AC7A7" {...STROKE} />
    ),
  },
  {
    id: 'geo_ring',
    label: 'Anneau',
    render: () => (
      <g>
        <circle cx="18" cy="18" r="10.8" fill="#E89CB8" {...STROKE} />
        <circle cx="18" cy="18" r="4.8" fill="#FAF6EE" {...STROKE} />
      </g>
    ),
  },
  {
    id: 'geo_hourglass',
    label: 'Sablier',
    render: () => <path d="M8.5 7 H27.5 L18 18 L27.5 29 H8.5 L18 18 Z" fill="#F2BF6D" {...STROKE} />,
  },
  {
    id: 'geo_star4',
    label: 'Étoile 4 branches',
    render: () => (
      <path d="M18 5 L21.5 14.5 L31 18 L21.5 21.5 L18 31 L14.5 21.5 L5 18 L14.5 14.5 Z" fill="#F6D574" {...STROKE} />
    ),
  },
  {
    id: 'geo_drop',
    label: 'Goutte',
    render: () => (
      <path d="M18 5.5 C18 5.5 27.5 16 27.5 22 A9.5 9.5 0 0 1 8.5 22 C8.5 16 18 5.5 18 5.5 Z" fill="#77C3DE" {...STROKE} />
    ),
  },
  {
    id: 'geo_arch',
    label: 'Arche',
    render: () => (
      <path d="M8 29 V17 A10 10 0 0 1 28 17 V29 H22.5 V17.5 A4.5 4.5 0 0 0 13.5 17.5 V29 Z" fill="#D98A74" {...STROKE} />
    ),
  },
  {
    id: 'geo_chevron',
    label: 'Chevron',
    render: () => (
      <path d="M6.5 22.5 L18 10.5 L29.5 22.5 L25.5 26.5 L18 18.5 L10.5 26.5 Z" fill="#6AA894" {...STROKE} />
    ),
  },
  {
    id: 'geo_bowtie',
    label: 'Nœud papillon',
    render: () => <path d="M6.5 9.5 L18 18 L6.5 26.5 Z M29.5 9.5 L18 18 L29.5 26.5 Z" fill="#E37C95" {...STROKE} />,
  },
  {
    id: 'geo_trapezoid',
    label: 'Trapèze',
    render: () => <path d="M11 10.5 H25 L30 26.5 H6 Z" fill="#8CC48B" {...STROKE} />,
  },
  {
    id: 'geo_semicircle',
    label: 'Demi-disque',
    render: () => <path d="M6 23.5 A12 12 0 0 1 30 23.5 Z" fill="#9FAFE2" {...STROKE} />,
  },
  {
    id: 'geo_shield',
    label: 'Écu',
    render: () => <path d="M8.5 7.5 H27.5 V18 C27.5 24.5 22.5 28.5 18 30.5 C13.5 28.5 8.5 24.5 8.5 18 Z" fill="#6F9DC2" {...STROKE} />,
  },
  {
    id: 'geo_flag',
    label: 'Fanion',
    render: () => <path d="M9 6.5 H27.5 V29.5 L18.2 23.5 L9 29.5 Z" fill="#E39368" {...STROKE} />,
  },
  {
    id: 'geo_spiral',
    label: 'Spirale',
    render: () => (
      <path
        d="M18 18 m0 -2 a2 2 0 1 1 -2 2 a4.5 4.5 0 1 1 4.5 4.5 a7.5 7.5 0 1 1 -7.5 -7.5 a10.5 10.5 0 0 1 10.5 -10.5"
        fill="none"
        stroke="#6B8E7E"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    ),
  },
  {
    id: 'geo_parallelogram',
    label: 'Parallélogramme',
    render: () => <path d="M12 9.5 H30 L24 26.5 H6 Z" fill="#C9A0DC" {...STROKE} />,
  },
  {
    id: 'geo_pill',
    label: 'Gélule',
    render: () => <rect x="6" y="12.5" width="24" height="11" rx="5.5" fill="#F2A4B5" {...STROKE} />,
  },
  {
    id: 'geo_star6',
    label: 'Étoile 6 branches',
    render: () => (
      <g>
        <path d="M18 5.5 L28 23 H8 Z" fill="#F8D26E" {...STROKE} />
        <path d="M18 30.5 L8 13 H28 Z" fill="#F8D26E" fillOpacity="0.88" {...STROKE} />
      </g>
    ),
  },
  {
    id: 'geo_wave',
    label: 'Vague',
    render: () => (
      <path
        d="M5.5 21 C8.5 13.5 13 13.5 16 20 C19 26.5 23.5 26.5 26.5 19 C28 15.5 29.5 14 30.5 14"
        fill="none"
        stroke="#4B9AC7"
        strokeWidth="3.4"
        strokeLinecap="round"
      />
    ),
  },
  {
    id: 'geo_arrow',
    label: 'Flèche',
    render: () => <path d="M6.5 14 H19 V9 L29.5 18 L19 27 V22 H6.5 Z" fill="#77BA84" {...STROKE} />,
  },
  {
    id: 'geo_crescent',
    label: 'Croissant géo',
    render: () => <path d="M24 7 A11.5 11.5 0 1 0 24 29 A8 8 0 1 1 24 7 Z" fill="#7D8EC9" {...STROKE} />,
  },
  {
    id: 'geo_octagon',
    label: 'Octogone',
    render: () => (
      <path d="M13 6.5 H23 L29.5 13 V23 L23 29.5 H13 L6.5 23 V13 Z" fill="#DF8F7A" {...STROKE} />
    ),
  },
];

export const FALLBACK_SYMBOL_ID = '__fallback_symbol__';

const SYMBOL_MAP_BY_ID: Record<string, KawaiiSymbolDefinition> = Object.fromEntries(
  KAWAII_SVG_SYMBOLS.map((s) => [s.id, s])
);

export const ALL_SYMBOL_IDS: string[] = KAWAII_SVG_SYMBOLS.map((s) => s.id);

/**
 * 8 Collections — EVERY collection has >= 26 completely distinct symbol IDs
 * so even a 26-letter pangram always gets 26 unique, unmistakable SVG symbols.
 */
export const CODED_PHRASE_COLLECTIONS: CodedPhraseCollection[] = [
  {
    id: 'kawaii',
    label: 'Kawaii',
    description: 'Sélection douce et emblématique de Sticky & Kawaii',
    symbolIds: [
      'star', 'moon', 'cloud', 'heart', 'mushroom', 'strawberry', 'flower', 'clover',
      'butterfly', 'bee', 'snail', 'cat', 'rabbit', 'fox', 'panda', 'whale',
      'shell', 'house', 'cup', 'cupcake', 'croissant', 'candy', 'icecream', 'envelope',
      'book', 'gift', 'crown', 'key', 'balloon', 'rainbow', 'cherry', 'sun',
    ],
  },
  {
    id: 'animals',
    label: 'Animaux',
    description: 'Compagnons mignons et créatures de la nature',
    symbolIds: [
      'cat', 'rabbit', 'fox', 'panda', 'snail', 'butterfly', 'bee', 'fish',
      'whale', 'owl', 'turtle', 'frog', 'penguin', 'ladybug', 'hedgehog', 'chick',
      'shell', 'flower', 'leaf', 'clover', 'mushroom', 'sun', 'moon', 'cloud',
      'star', 'pine', 'mountain', 'acorn',
    ],
  },
  {
    id: 'treats',
    label: 'Gourmandises',
    description: 'Fruits, pâtisseries et douceurs du goûter',
    symbolIds: [
      'strawberry', 'cherry', 'apple', 'pear', 'carrot', 'lemon', 'cup', 'cupcake',
      'croissant', 'candy', 'icecream', 'donut', 'pretzel', 'cheese', 'heart', 'star',
      'flower', 'gift', 'candle', 'bell', 'bee', 'cat', 'rabbit', 'snail',
      'cloud', 'sun', 'balloon', 'crown',
    ],
  },
  {
    id: 'nature',
    label: 'Nature',
    description: 'Forêt, jardin, ciel et montagnes',
    symbolIds: [
      'star', 'moon', 'sun', 'cloud', 'mushroom', 'flower', 'leaf', 'clover',
      'cactus', 'shell', 'mountain', 'pine', 'rainbow', 'acorn', 'butterfly', 'bee',
      'snail', 'fox', 'owl', 'turtle', 'frog', 'ladybug', 'hedgehog', 'whale',
      'fish', 'snowflake', 'holly', 'apple',
    ],
  },
  {
    id: 'winter',
    label: 'Hiver',
    description: 'Ambiance cocooning, neige et village d’hiver',
    symbolIds: [
      'snowflake', 'snowman', 'mitten', 'beanie', 'candle', 'bell', 'holly', 'sled',
      'chalet', 'pine', 'mountain', 'star', 'moon', 'cloud', 'cup', 'gift',
      'lantern', 'fox', 'owl', 'penguin', 'rabbit', 'book', 'envelope', 'crown',
      'heart', 'castle', 'key', 'acorn',
    ],
  },
  {
    id: 'everyday',
    label: 'Objets du quotidien',
    description: 'Papeterie, maison et petits trésors',
    symbolIds: [
      'house', 'castle', 'envelope', 'book', 'pencil', 'gift', 'crown', 'key',
      'balloon', 'umbrella', 'clock', 'lantern', 'camera', 'compass', 'cup', 'candle',
      'bell', 'heart', 'star', 'flower', 'cactus', 'cupcake', 'croissant', 'candy',
      'beanie', 'mitten', 'sled', 'chalet',
    ],
  },
  {
    id: 'geometric',
    label: 'Symboles géométriques',
    description: '26 formes géométriques pures et très contrastées',
    symbolIds: [
      'geo_circle', 'geo_square', 'geo_triangle', 'geo_diamond', 'geo_pentagon', 'geo_hexagon',
      'geo_cross', 'geo_ring', 'geo_hourglass', 'geo_star4', 'geo_drop', 'geo_arch',
      'geo_chevron', 'geo_bowtie', 'geo_trapezoid', 'geo_semicircle', 'geo_shield', 'geo_flag',
      'geo_spiral', 'geo_parallelogram', 'geo_pill', 'geo_star6', 'geo_wave', 'geo_arrow',
      'geo_crescent', 'geo_octagon',
    ],
  },
  {
    id: 'random',
    label: 'Mélange aléatoire',
    description: 'Pioche variée parmi toute la bibliothèque SVG',
    symbolIds: ALL_SYMBOL_IDS,
  },
];

/**
 * Automatic compatibility map converting legacy Unicode emojis stored in older
 * coded_phrase games to crisp embedded SVG symbol IDs.
 */
const LEGACY_EMOJI_TO_SYMBOL_ID: Record<string, string> = {
  '⭐': 'star', '🌟': 'star', '✨': 'geo_star4',
  '🌙': 'moon',
  '☀️': 'sun', '🌞': 'sun',
  '☁️': 'cloud', '🌫️': 'cloud', '⛅': 'cloud',
  '❤️': 'heart', '💖': 'heart', '💗': 'heart',
  '🍄': 'mushroom',
  '🍓': 'strawberry',
  '🍒': 'cherry',
  '🍎': 'apple',
  '🍐': 'pear',
  '🥕': 'carrot',
  '🍋': 'lemon',
  '🌸': 'flower', '🌼': 'flower', '🌺': 'flower', '🌻': 'flower', '🌷': 'flower', '🌹': 'flower',
  '🍃': 'leaf', '🌿': 'leaf', '🍂': 'leaf', '🍁': 'leaf', '🌱': 'leaf',
  '🍀': 'clover',
  '🌵': 'cactus',
  '🦋': 'butterfly',
  '🐝': 'bee',
  '🐌': 'snail',
  '🐱': 'cat',
  '🐰': 'rabbit',
  '🦊': 'fox',
  '🐼': 'panda',
  '🐠': 'fish', '🐟': 'fish',
  '🐳': 'whale', '🐋': 'whale', '🐬': 'whale',
  '🐚': 'shell',
  '🏡': 'house', '🏠': 'house', '🏘️': 'house',
  '🏰': 'castle',
  '⛰️': 'mountain', '🗻': 'mountain', '🌋': 'mountain',
  '🌲': 'pine', '🌳': 'pine', '🌴': 'pine',
  '☕': 'cup', '🍵': 'cup',
  '🧁': 'cupcake', '🍰': 'cupcake',
  '🥐': 'croissant',
  '🍬': 'candy', '🍭': 'candy',
  '🍦': 'icecream', '🍨': 'icecream', '🍧': 'icecream',
  '🍩': 'donut',
  '🥨': 'pretzel',
  '🧀': 'cheese',
  '💌': 'envelope', '✉️': 'envelope',
  '📚': 'book', '📖': 'book', '📜': 'book',
  '🖊️': 'pencil', '✏️': 'pencil',
  '🎁': 'gift',
  '👑': 'crown',
  '🔑': 'key',
  '🎈': 'balloon',
  '💎': 'geo_diamond',
  '🌈': 'rainbow',
  '🌰': 'acorn',
  '🦉': 'owl',
  '🐢': 'turtle',
  '🐸': 'frog',
  '🐧': 'penguin',
  '🐞': 'ladybug',
  '🦔': 'hedgehog',
  '🐤': 'chick',
  '❄️': 'snowflake',
  '☃️': 'snowman', '⛄': 'snowman',
  '🕯️': 'candle',
  '🔔': 'bell',
  '🏕️': 'chalet', '⛺': 'chalet', '🛖': 'chalet',
  '☂️': 'umbrella', '☔': 'umbrella',
  '🧭': 'compass',
  '📷': 'camera',
};

export function isValidSvgSymbolId(id: unknown): id is string {
  return typeof id === 'string' && Boolean(SYMBOL_MAP_BY_ID[id]);
}

export function getSymbolDefinition(id: string): KawaiiSymbolDefinition | null {
  return SYMBOL_MAP_BY_ID[id] || null;
}

export function getSymbolLabel(id: string): string {
  return SYMBOL_MAP_BY_ID[id]?.label || 'Symbole';
}

export function getCollectionSymbolIds(collectionId?: string): string[] {
  const found = CODED_PHRASE_COLLECTIONS.find((c) => c.id === collectionId);
  if (!found || found.id === 'random') {
    return ALL_SYMBOL_IDS;
  }
  return found.symbolIds.filter(isValidSvgSymbolId);
}

/**
 * Deterministic hash so legacy games always receive stable, non-flickering SVG mappings.
 */
function deterministicHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function deterministicShuffle<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  let s = seed || 1;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Normalizes a single letter to its base uppercase A-Z letter (e.g. É -> E, Ç -> C).
 */
export function normalizeToBaseLetter(char: string): string {
  return char
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Generates a fresh 26-letter (A-Z) bijective SVG symbol map for a given collection.
 * Guarantees 26 unique, verified SVG symbol IDs with zero duplicates.
 */
export function generateSvgSymbolMap(
  collectionId: CodedPhraseCollectionId = 'kawaii',
  seed?: number
): Record<string, string> {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const pool = getCollectionSymbolIds(collectionId);
  const fullPool = Array.from(new Set([...pool, ...ALL_SYMBOL_IDS])).filter(isValidSvgSymbolId);

  const orderedPool =
    collectionId === 'random'
      ? deterministicShuffle(fullPool, seed ?? Math.floor(Math.random() * 1e9))
      : deterministicShuffle(pool, seed ?? Math.floor(Math.random() * 1e9));

  const finalPool = Array.from(new Set([...orderedPool, ...fullPool]));
  const map: Record<string, string> = {};
  alphabet.forEach((letter, idx) => {
    map[letter] = finalPool[idx];
  });
  return map;
}

/**
 * Resolves and validates a symbol map for ANY coded_phrase game (new OR legacy emoji-based).
 * Guarantees:
 * - Every letter maps to a verified embedded SVG symbol ID (never a raw Unicode emoji).
 * - Two different letters NEVER share the same symbol ID.
 * - Legacy saved games are upgraded seamlessly and deterministically.
 */
export function resolveVerifiedSymbolMap(
  letters: string[],
  rawSymbolMap?: Record<string, string>,
  collectionId: CodedPhraseCollectionId = 'kawaii',
  seedSource = ''
): { map: Record<string, string>; allAvailable: boolean } {
  const cleanLetters = Array.from(
    new Set(letters.map(normalizeToBaseLetter).filter((l) => /^[A-Z]$/.test(l)))
  ).sort();

  const preferredPool = getCollectionSymbolIds(collectionId);
  const fallbackPool = Array.from(
    new Set([
      ...deterministicShuffle(preferredPool, deterministicHash(seedSource || collectionId)),
      ...deterministicShuffle(ALL_SYMBOL_IDS, deterministicHash((seedSource || '') + '_all')),
    ])
  ).filter(isValidSvgSymbolId);

  const usedSymbols = new Set<string>();
  const resolved: Record<string, string> = {};

  // First pass: keep valid unique SVG IDs or translate legacy emojis deterministically
  for (const letter of cleanLetters) {
    const rawVal = rawSymbolMap?.[letter];
    if (typeof rawVal === 'string' && rawVal.trim()) {
      const trimmed = rawVal.trim();
      let candidate: string | null = null;
      if (isValidSvgSymbolId(trimmed)) {
        candidate = trimmed;
      } else if (LEGACY_EMOJI_TO_SYMBOL_ID[trimmed] && isValidSvgSymbolId(LEGACY_EMOJI_TO_SYMBOL_ID[trimmed])) {
        candidate = LEGACY_EMOJI_TO_SYMBOL_ID[trimmed];
      }
      if (candidate && !usedSymbols.has(candidate)) {
        resolved[letter] = candidate;
        usedSymbols.add(candidate);
      }
    }
  }

  // Second pass: assign unique verified SVG symbols to any remaining / colliding letters
  let poolCursor = 0;
  for (const letter of cleanLetters) {
    if (!resolved[letter]) {
      while (poolCursor < fallbackPool.length && usedSymbols.has(fallbackPool[poolCursor])) {
        poolCursor++;
      }
      const nextId = fallbackPool[poolCursor] || FALLBACK_SYMBOL_ID;
      resolved[letter] = nextId;
      usedSymbols.add(nextId);
      poolCursor++;
    }
  }

  const allAvailable =
    cleanLetters.every((l) => isValidSvgSymbolId(resolved[l])) &&
    new Set(cleanLetters.map((l) => resolved[l])).size === cleanLetters.length;

  return { map: resolved, allAvailable };
}

interface KawaiiSymbolIconProps {
  id: string;
  size?: number;
  className?: string;
  title?: string;
}

/**
 * Renders any SVG symbol from the built-in Sticky & Kawaii library, with a
 * unique, non-colliding fallback emblem if an invalid ID is ever supplied.
 */
export const KawaiiSymbolIcon: React.FC<KawaiiSymbolIconProps> = ({
  id,
  size = 24,
  className = '',
  title,
}) => {
  const def = SYMBOL_MAP_BY_ID[id];
  const accessibleLabel = title || def?.label || 'Symbole de remplacement';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={accessibleLabel}
      className={`inline-block shrink-0 ${className}`}
    >
      <title>{accessibleLabel}</title>
      {def ? (
        def.render()
      ) : (
        /* Dedicated unique fallback emblem (never part of the playable pool) */
        <g>
          <rect x="5" y="5" width="26" height="26" rx="7" fill="#EEF6F3" stroke={INK} strokeWidth="1.8" strokeDasharray="3 2" />
          <path d="M14.5 14.5 A3.5 3.5 0 1 1 20 17.5 C18.8 18.4 18 19.2 18 21" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="18" cy="25.2" r="1.4" fill={INK} />
        </g>
      )}
    </svg>
  );
};
