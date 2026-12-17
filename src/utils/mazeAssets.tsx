import React, { useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  KawaiiSymbolIcon,
  isValidSvgSymbolId,
} from './codedPhraseSymbols';
import {
  MazeVisualAsset,
  MAZE_WALL_STYLES,
  MAZE_PATH_STYLES,
  MAZE_THEME_PRESETS,
  convertLegacyEmojiToMazeSvgId,
} from './mazeThemes';

export { MAZE_WALL_STYLES, MAZE_PATH_STYLES, MAZE_THEME_PRESETS };

const INK = '#2A2330';

export interface MazeSvgDef {
  id: string;
  label: string;
  category: 'hero' | 'destination' | 'nature' | 'cozy';
  render: () => React.ReactNode;
}

// ============================================================================
// DEDICATED STICKY & KAWAII MATURE SVG ILLUSTRATION LIBRARY FOR MAZES
// Self-contained, crisp 36x36 viewBox, warm cohesive outlines, zero Unicode deps
// ============================================================================

export const MAZE_SVG_LIBRARY: MazeSvgDef[] = [
  {
    id: 'silver_envelope',
    label: 'Enveloppe argentée',
    category: 'hero',
    render: () => (
      <g>
        {/* Soft drop aura */}
        <ellipse cx="18" cy="29.5" rx="11" ry="2.2" fill="#94A3B8" opacity="0.28" />
        {/* Envelope body with silver-blue shading */}
        <rect x="4.5" y="9.5" width="27" height="18" rx="3.4" fill="#EEF4FA" stroke={INK} strokeWidth="1.9" />
        <path d="M5.5 26.2 L15 17.8 M30.5 26.2 L21 17.8" stroke="#B6C6DA" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M5.5 26.5 L15.5 18.2 L18 20 L20.5 18.2 L30.5 26.5 Z" fill="#DDE7F3" />
        {/* Metallic top flap */}
        <path d="M5.2 10.6 L18 20.6 L30.8 10.6" fill="#F8FBFF" stroke={INK} strokeWidth="1.85" strokeLinejoin="round" />
        {/* Silver sheen stripe */}
        <path d="M9.5 12.2 L14.5 12.2" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
        {/* Wax seal in deep wintry silver-blue with star dot */}
        <circle cx="18" cy="19.8" r="4.1" fill="#7D9EC2" stroke={INK} strokeWidth="1.5" />
        <circle cx="18" cy="19.8" r="2.1" fill="#DCEBFF" />
        {/* Sparkle corner */}
        <path d="M29.8 6.2 L30.6 8 L32.4 8.8 L30.6 9.6 L29.8 11.4 L29 9.6 L27.2 8.8 L29 8 Z" fill="#F3D27A" stroke={INK} strokeWidth="0.9" strokeLinejoin="round" />
      </g>
    ),
  },
  {
    id: 'belfry',
    label: 'Beffroi enneigé',
    category: 'destination',
    render: () => (
      <g>
        {/* Ground snow bank */}
        <ellipse cx="18" cy="31.5" rx="12.5" ry="2.6" fill="#DCE8F7" />
        {/* Spire & finial */}
        <line x1="18" y1="2.8" x2="18" y2="6.2" stroke="#C99A3B" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="18" cy="3.2" r="1.3" fill="#F3D27A" stroke={INK} strokeWidth="0.9" />
        {/* Slate spire roof */}
        <polygon points="18,5.2 26.5,14.2 9.5,14.2" fill="#2B4366" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
        {/* Snow cap along roof */}
        <path d="M18 5.8 L24.5 13 C22.5 14 20.5 12.2 18 13.4 C15.5 12.2 13.5 14 11.5 13 Z" fill="#F8FBFF" />
        {/* Main belfry stone tower */}
        <rect x="10.5" y="14.2" width="15" height="16.8" rx="1.6" fill="#E8DFD1" stroke={INK} strokeWidth="1.8" />
        {/* Side buttress accents */}
        <rect x="8.8" y="21.5" width="2.8" height="9.5" rx="1" fill="#D4C7B4" stroke={INK} strokeWidth="1.5" />
        <rect x="24.4" y="21.5" width="2.8" height="9.5" rx="1" fill="#D4C7B4" stroke={INK} strokeWidth="1.5" />
        {/* Golden clock dial */}
        <circle cx="18" cy="19.2" r="3.6" fill="#FFFDF5" stroke="#C99A3B" strokeWidth="1.6" />
        <path d="M18 19.2 L18 17.1 M18 19.2 L19.8 19.8" stroke={INK} strokeWidth="1.3" strokeLinecap="round" />
        {/* Warm glowing arched doorway */}
        <path d="M15 31 V26.4 A3 3 0 0 1 21 26.4 V31 Z" fill="#F6C86E" stroke={INK} strokeWidth="1.6" />
        <line x1="18" y1="24.2" x2="18" y2="30.8" stroke="#B7791F" strokeWidth="1" />
      </g>
    ),
  },
  {
    id: 'lantern',
    label: 'Lanterne dorée',
    category: 'hero',
    render: () => (
      <g>
        <path d="M14.5 6.5 A3.5 3.5 0 0 1 21.5 6.5" fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
        <path d="M11 10.5 H25 L23 7.5 H13 Z" fill="#3B4D63" stroke={INK} strokeWidth="1.7" strokeLinejoin="round" />
        <rect x="10.5" y="10.5" width="15" height="16.5" rx="3" fill="#FFF3C4" stroke={INK} strokeWidth="1.8" />
        <ellipse cx="18" cy="19" rx="4.2" ry="5.2" fill="#F59E0B" opacity="0.85" />
        <ellipse cx="18" cy="19.5" rx="2" ry="3" fill="#FFFBEB" />
        <line x1="14.5" y1="10.8" x2="14.5" y2="26.8" stroke={INK} strokeWidth="1.2" opacity="0.55" />
        <line x1="21.5" y1="10.8" x2="21.5" y2="26.8" stroke={INK} strokeWidth="1.2" opacity="0.55" />
        <rect x="9.5" y="27" width="17" height="3.2" rx="1.5" fill="#3B4D63" stroke={INK} strokeWidth="1.7" />
      </g>
    ),
  },
  {
    id: 'compass',
    label: 'Boussole dorée',
    category: 'hero',
    render: () => (
      <g>
        <circle cx="18" cy="6.2" r="2.2" fill="none" stroke="#C99A3B" strokeWidth="1.8" />
        <circle cx="18" cy="19" r="11.5" fill="#C99A3B" stroke={INK} strokeWidth="1.8" />
        <circle cx="18" cy="19" r="8.8" fill="#FFFBF2" stroke={INK} strokeWidth="1.3" />
        <polygon points="18,11.5 20.6,19 18,19 15.4,19" fill="#B82E3D" />
        <polygon points="18,26.5 20.6,19 18,19 15.4,19" fill="#21463A" />
        <circle cx="18" cy="19" r="1.8" fill="#F3D27A" stroke={INK} strokeWidth="1" />
      </g>
    ),
  },
  {
    id: 'fox',
    label: 'Petit renard',
    category: 'hero',
    render: () => (
      <g>
        <polygon points="8,14 11.5,5.5 16.2,12" fill="#E67E45" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
        <polygon points="28,14 24.5,5.5 19.8,12" fill="#E67E45" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
        <polygon points="10.2,12.5 12,7.8 14.6,11.8" fill="#FDE6D4" />
        <polygon points="25.8,12.5 24,7.8 21.4,11.8" fill="#FDE6D4" />
        <path d="M7.5 18.5 C7.5 12.2 12.2 10.5 18 10.5 C23.8 10.5 28.5 12.2 28.5 18.5 C28.5 24.5 22.8 29 18 29 C13.2 29 7.5 24.5 7.5 18.5 Z" fill="#E67E45" stroke={INK} strokeWidth="1.85" />
        <path d="M8.5 20.5 C11.5 19.2 14.5 22 18 22 C21.5 22 24.5 19.2 27.5 20.5 C26.6 25.2 22 28.6 18 28.6 C14 28.6 9.4 25.2 8.5 20.5 Z" fill="#FFF8F0" />
        <circle cx="13.5" cy="18.2" r="1.5" fill={INK} />
        <circle cx="22.5" cy="18.2" r="1.5" fill={INK} />
        <ellipse cx="11.5" cy="21" rx="1.6" ry="0.9" fill="#F497A6" opacity="0.65" />
        <ellipse cx="24.5" cy="21" rx="1.6" ry="0.9" fill="#F497A6" opacity="0.65" />
        <ellipse cx="18" cy="22.4" rx="2.1" ry="1.5" fill={INK} />
      </g>
    ),
  },
  {
    id: 'cat',
    label: 'Chat kawaii',
    category: 'hero',
    render: () => (
      <g>
        <polygon points="8.5,14.5 10.5,6.5 16,12" fill="#F6E6D8" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
        <polygon points="27.5,14.5 25.5,6.5 20,12" fill="#F6E6D8" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
        <polygon points="10.4,13 11.4,8.6 14.4,11.8" fill="#F5B5C0" />
        <polygon points="25.6,13 24.6,8.6 21.6,11.8" fill="#F5B5C0" />
        <ellipse cx="18" cy="20" rx="10.8" ry="9.2" fill="#FFF8F2" stroke={INK} strokeWidth="1.85" />
        <circle cx="13.8" cy="19.2" r="1.55" fill={INK} />
        <circle cx="22.2" cy="19.2" r="1.55" fill={INK} />
        <ellipse cx="11.4" cy="21.6" rx="1.6" ry="0.9" fill="#F4A7B9" opacity="0.7" />
        <ellipse cx="24.6" cy="21.6" rx="1.6" ry="0.9" fill="#F4A7B9" opacity="0.7" />
        <path d="M16.5 21.8 Q18 23.4 19.5 21.8" fill="none" stroke={INK} strokeWidth="1.5" strokeLinecap="round" />
        <polygon points="17,20.3 19,20.3 18,21.5" fill="#E88D9E" />
        <path d="M6.5 20 H10.2 M6.8 22.5 H10.4 M25.8 20 H29.5 M25.6 22.5 H29.2" stroke={INK} strokeWidth="1.2" strokeLinecap="round" opacity="0.65" />
      </g>
    ),
  },
  {
    id: 'rabbit',
    label: 'Petit lapin',
    category: 'hero',
    render: () => (
      <g>
        <ellipse cx="13.5" cy="9.5" rx="2.8" ry="6.2" fill="#FFF9FA" stroke={INK} strokeWidth="1.75" />
        <ellipse cx="22.5" cy="9.5" rx="2.8" ry="6.2" fill="#FFF9FA" stroke={INK} strokeWidth="1.75" />
        <ellipse cx="13.5" cy="9.8" rx="1.3" ry="3.8" fill="#F6B8C6" />
        <ellipse cx="22.5" cy="9.8" rx="1.3" ry="3.8" fill="#F6B8C6" />
        <ellipse cx="18" cy="22" rx="9.8" ry="8.4" fill="#FFF9FA" stroke={INK} strokeWidth="1.85" />
        <circle cx="14.2" cy="21" r="1.5" fill={INK} />
        <circle cx="21.8" cy="21" r="1.5" fill={INK} />
        <ellipse cx="11.8" cy="23.2" rx="1.7" ry="1" fill="#F4A7B9" opacity="0.72" />
        <ellipse cx="24.2" cy="23.2" rx="1.7" ry="1" fill="#F4A7B9" opacity="0.72" />
        <circle cx="18" cy="22.8" r="1.1" fill="#E68A9F" />
        <path d="M16.4 24.4 Q18 25.6 19.6 24.4" fill="none" stroke={INK} strokeWidth="1.4" strokeLinecap="round" />
      </g>
    ),
  },
  {
    id: 'owl',
    label: 'Chouette nocturne',
    category: 'hero',
    render: () => (
      <g>
        <path d="M9.5 10 L13 12.5 L23 12.5 L26.5 10 L25.5 25 C25.5 28.5 22 30.5 18 30.5 C14 30.5 10.5 28.5 10.5 25 Z" fill="#6D5A7B" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
        <ellipse cx="18" cy="24.2" rx="5.2" ry="4.5" fill="#F3E8D8" />
        <circle cx="14" cy="17.5" r="3.6" fill="#FFFBF2" stroke={INK} strokeWidth="1.5" />
        <circle cx="22" cy="17.5" r="3.6" fill="#FFFBF2" stroke={INK} strokeWidth="1.5" />
        <circle cx="14.2" cy="17.5" r="1.6" fill={INK} />
        <circle cx="21.8" cy="17.5" r="1.6" fill={INK} />
        <polygon points="16.6,19.4 19.4,19.4 18,22.2" fill="#F2B84B" stroke={INK} strokeWidth="1.1" strokeLinejoin="round" />
      </g>
    ),
  },
  {
    id: 'penguin',
    label: 'Pingouin d’hiver',
    category: 'hero',
    render: () => (
      <g>
        <ellipse cx="18" cy="19.5" rx="10" ry="11" fill="#2A4059" stroke={INK} strokeWidth="1.85" />
        <ellipse cx="18" cy="21.5" rx="6.8" ry="8" fill="#F8FBFF" />
        <circle cx="14.2" cy="16.2" r="1.45" fill={INK} />
        <circle cx="21.8" cy="16.2" r="1.45" fill={INK} />
        <ellipse cx="11.8" cy="18.2" rx="1.4" ry="0.8" fill="#F4A7B9" opacity="0.7" />
        <ellipse cx="24.2" cy="18.2" rx="1.4" ry="0.8" fill="#F4A7B9" opacity="0.7" />
        <polygon points="15.8,17.8 20.2,17.8 18,20.5" fill="#F59E0B" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
        {/* Cozy red scarf */}
        <rect x="10.2" y="21.6" width="15.6" height="3.2" rx="1.6" fill="#B82E3D" stroke={INK} strokeWidth="1.3" />
        <rect x="20.2" y="23.4" width="3.2" height="4.8" rx="1.2" fill="#B82E3D" stroke={INK} strokeWidth="1.2" />
      </g>
    ),
  },
  {
    id: 'hedgehog',
    label: 'Hérisson d’automne',
    category: 'hero',
    render: () => (
      <g>
        <path d="M6.5 23 C6 13.5 11.5 9 18 9 C24.5 9 30 13.5 29.5 23 C29.2 26.8 25 28.5 18 28.5 C11 28.5 6.8 26.8 6.5 23 Z" fill="#8C5A3C" stroke={INK} strokeWidth="1.85" />
        <ellipse cx="18" cy="22.5" rx="7.8" ry="5.6" fill="#F7E5D0" stroke={INK} strokeWidth="1.5" />
        <circle cx="14.5" cy="21.4" r="1.4" fill={INK} />
        <circle cx="21.5" cy="21.4" r="1.4" fill={INK} />
        <circle cx="18" cy="23.5" r="1.6" fill={INK} />
        <path d="M12 12 L14 14.5 M18 10.5 L18 13.8 M24 12 L22 14.5" stroke="#F5D3A8" strokeWidth="1.5" strokeLinecap="round" />
      </g>
    ),
  },
  {
    id: 'christmas_tree',
    label: 'Sapin de Noël',
    category: 'destination',
    render: () => (
      <g>
        <rect x="15.5" y="26.5" width="5" height="5" rx="1" fill="#7A4B2A" stroke={INK} strokeWidth="1.6" />
        <polygon points="18,12 28.5,27 7.5,27" fill="#1F513F" stroke={INK} strokeWidth="1.75" strokeLinejoin="round" />
        <polygon points="18,8.5 26.2,20.5 9.8,20.5" fill="#27674F" stroke={INK} strokeWidth="1.75" strokeLinejoin="round" />
        <polygon points="18,5.5 23.8,14.5 12.2,14.5" fill="#2F7D5F" stroke={INK} strokeWidth="1.75" strokeLinejoin="round" />
        <circle cx="15" cy="18.2" r="1.5" fill="#E11D48" />
        <circle cx="21.2" cy="22.5" r="1.5" fill="#F3D27A" />
        <circle cx="14.2" cy="24.2" r="1.4" fill="#F3D27A" />
        <circle cx="20.4" cy="15.4" r="1.3" fill="#E11D48" />
        <polygon points="18,2.2 19.1,4.8 21.8,5.1 19.7,6.8 20.3,9.3 18,7.9 15.7,9.3 16.3,6.8 14.2,5.1 16.9,4.8" fill="#F3D27A" stroke={INK} strokeWidth="1" strokeLinejoin="round" />
      </g>
    ),
  },
  {
    id: 'castle',
    label: 'Château mystérieux',
    category: 'destination',
    render: () => (
      <g>
        <rect x="7" y="13" width="6.5" height="17.5" rx="1" fill="#C9C2D6" stroke={INK} strokeWidth="1.7" />
        <rect x="22.5" y="13" width="6.5" height="17.5" rx="1" fill="#C9C2D6" stroke={INK} strokeWidth="1.7" />
        <rect x="13" y="16" width="10" height="14.5" fill="#DFD9EA" stroke={INK} strokeWidth="1.7" />
        <polygon points="10.25,6.2 14.2,13.2 6.3,13.2" fill="#4E4668" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
        <polygon points="25.75,6.2 29.7,13.2 21.8,13.2" fill="#4E4668" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M15 30.5 V24.5 A3 3 0 0 1 21 24.5 V30.5 Z" fill="#F59E0B" stroke={INK} strokeWidth="1.6" />
        <circle cx="10.25" cy="18.2" r="1.2" fill="#FDE68A" />
        <circle cx="25.75" cy="18.2" r="1.2" fill="#FDE68A" />
      </g>
    ),
  },
  {
    id: 'chalet',
    label: 'Chalet cosy',
    category: 'destination',
    render: () => (
      <g>
        <rect x="23" y="8" width="3.5" height="7" rx="0.8" fill="#8E3B46" stroke={INK} strokeWidth="1.5" />
        <rect x="8.5" y="16.5" width="19" height="13.5" rx="1.8" fill="#E8C69B" stroke={INK} strokeWidth="1.8" />
        <polygon points="18,7 30.5,17.5 5.5,17.5" fill="#8E2B38" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M8 16.5 L18 8.2 L28 16.5" fill="none" stroke="#FAF6EE" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="15.2" y="21.5" width="5.6" height="8.5" rx="1.2" fill="#6E4226" stroke={INK} strokeWidth="1.5" />
        <rect x="10.5" y="20" width="3.5" height="3.5" rx="0.8" fill="#FDE68A" stroke={INK} strokeWidth="1.2" />
        <rect x="22" y="20" width="3.5" height="3.5" rx="0.8" fill="#FDE68A" stroke={INK} strokeWidth="1.2" />
      </g>
    ),
  },
  {
    id: 'house',
    label: 'Maison illuminée',
    category: 'destination',
    render: () => (
      <g>
        <rect x="8.5" y="16" width="19" height="14" rx="2" fill="#FAF4E8" stroke={INK} strokeWidth="1.8" />
        <polygon points="18,6.5 30,17 6,17" fill="#3B556E" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
        <rect x="15.2" y="21.5" width="5.6" height="8.5" rx="1.2" fill="#C99A3B" stroke={INK} strokeWidth="1.5" />
        <circle cx="12" cy="21" r="1.9" fill="#FDE68A" stroke={INK} strokeWidth="1.2" />
        <circle cx="24" cy="21" r="1.9" fill="#FDE68A" stroke={INK} strokeWidth="1.2" />
      </g>
    ),
  },
  {
    id: 'torii',
    label: 'Portail Torii',
    category: 'destination',
    render: () => (
      <g>
        <rect x="10" y="12" width="3.2" height="18.5" rx="1" fill="#C83E4D" stroke={INK} strokeWidth="1.6" />
        <rect x="22.8" y="12" width="3.2" height="18.5" rx="1" fill="#C83E4D" stroke={INK} strokeWidth="1.6" />
        <rect x="7" y="14.5" width="22" height="2.8" rx="1" fill="#C83E4D" stroke={INK} strokeWidth="1.5" />
        <path d="M5.5 9.5 Q18 12.2 30.5 9.5 L29.5 12.8 Q18 14.8 6.5 12.8 Z" fill="#C83E4D" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
        <rect x="16.4" y="12.5" width="3.2" height="4.4" rx="0.6" fill="#2A2330" />
      </g>
    ),
  },
  {
    id: 'lighthouse',
    label: 'Phare côtier',
    category: 'destination',
    render: () => (
      <g>
        <polygon points="14,13 22,13 24.8,30.5 11.2,30.5" fill="#FFFDF8" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
        <polygon points="13.2,18 22.8,18 23.6,22.5 12.4,22.5" fill="#C83E4D" />
        <polygon points="12,26.2 24,26.2 24.6,30.2 11.4,30.2" fill="#C83E4D" />
        <rect x="13.5" y="8.2" width="9" height="4.8" rx="1" fill="#FDE68A" stroke={INK} strokeWidth="1.6" />
        <polygon points="18,4 23.5,8.5 12.5,8.5" fill="#2B5B73" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
        <line x1="6" y1="10.5" x2="11" y2="10.5" stroke="#F59E0B" strokeWidth="1.8" strokeLinecap="round" />
        <line x1="25" y1="10.5" x2="30" y2="10.5" stroke="#F59E0B" strokeWidth="1.8" strokeLinecap="round" />
      </g>
    ),
  },
  {
    id: 'gift',
    label: 'Cadeau de Noël',
    category: 'cozy',
    render: () => (
      <g>
        <rect x="7" y="14.5" width="22" height="15.5" rx="2.4" fill="#C83243" stroke={INK} strokeWidth="1.8" />
        <rect x="5.5" y="11" width="25" height="5" rx="1.6" fill="#DF4657" stroke={INK} strokeWidth="1.7" />
        <rect x="15.6" y="11.2" width="4.8" height="18.6" fill="#F3D27A" stroke={INK} strokeWidth="1.3" />
        <path d="M18 11 C14 5.5 9.5 7.5 12 11 Z M18 11 C22 5.5 26.5 7.5 24 11 Z" fill="#F3D27A" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
      </g>
    ),
  },
  {
    id: 'star',
    label: 'Étoile dorée',
    category: 'cozy',
    render: () => (
      <g>
        <polygon
          points="18,4.2 21.8,12.5 30.8,13.6 24.1,19.8 25.9,28.8 18,24.4 10.1,28.8 11.9,19.8 5.2,13.6 14.2,12.5"
          fill="#F5CB5C"
          stroke={INK}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <circle cx="15.4" cy="17.2" r="1.15" fill={INK} />
        <circle cx="20.6" cy="17.2" r="1.15" fill={INK} />
        <path d="M16.6 19.6 Q18 20.8 19.4 19.6" fill="none" stroke={INK} strokeWidth="1.3" strokeLinecap="round" />
      </g>
    ),
  },
  {
    id: 'moon',
    label: 'Croissant de lune',
    category: 'nature',
    render: () => (
      <g>
        <path
          d="M23.5 7.5 C16.5 6.8 9.8 12.2 9.8 19 C9.8 25.8 15.6 30.5 22.8 29.2 C25 28.8 26.8 27.6 28 26 C22.5 27 17.6 23.2 17.6 17.6 C17.6 13 20 9.5 23.5 7.5 Z"
          fill="#F6D57A"
          stroke={INK}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path d="M25.5 12 L26.3 13.8 L28.1 14.6 L26.3 15.4 L25.5 17.2 L24.7 15.4 L22.9 14.6 L24.7 13.8 Z" fill="#FFF8DC" stroke={INK} strokeWidth="0.9" strokeLinejoin="round" />
      </g>
    ),
  },
  {
    id: 'snowflake',
    label: 'Flocon de givre',
    category: 'nature',
    render: () => (
      <g>
        <circle cx="18" cy="18" r="12" fill="#EBF5FF" opacity="0.85" />
        <g stroke="#3B82C4" strokeWidth="2.1" strokeLinecap="round">
          <line x1="18" y1="6.5" x2="18" y2="29.5" />
          <line x1="8" y1="12.2" x2="28" y2="23.8" />
          <line x1="28" y1="12.2" x2="8" y2="23.8" />
        </g>
        <circle cx="18" cy="18" r="3" fill="#FFFFFF" stroke="#3B82C4" strokeWidth="1.8" />
      </g>
    ),
  },
  {
    id: 'snowman',
    label: 'Bonhomme de neige',
    category: 'hero',
    render: () => (
      <g>
        <circle cx="18" cy="23.5" r="7.5" fill="#F8FBFF" stroke={INK} strokeWidth="1.8" />
        <circle cx="18" cy="13.8" r="5.5" fill="#FFFFFF" stroke={INK} strokeWidth="1.8" />
        <rect x="13" y="17.8" width="10" height="2.6" rx="1.2" fill="#B82E3D" stroke={INK} strokeWidth="1.2" />
        <circle cx="16" cy="12.8" r="1.1" fill={INK} />
        <circle cx="20" cy="12.8" r="1.1" fill={INK} />
        <polygon points="18,13.6 22,14.8 18,15.6" fill="#EA580C" />
        <rect x="13.5" y="6.8" width="9" height="2.4" rx="1" fill="#1E3252" stroke={INK} strokeWidth="1.2" />
        <rect x="15" y="3.8" width="6" height="3.6" rx="0.8" fill="#1E3252" stroke={INK} strokeWidth="1.2" />
      </g>
    ),
  },
  {
    id: 'sakura',
    label: 'Fleur de cerisier',
    category: 'nature',
    render: () => (
      <g>
        {[0, 72, 144, 216, 288].map((deg) => (
          <path
            key={deg}
            d="M18 18 C14 13 13.5 7 18 6 C22.5 7 22 13 18 18 Z"
            fill="#F9C5D1"
            stroke={INK}
            strokeWidth="1.5"
            transform={`rotate(${deg} 18 18)`}
          />
        ))}
        <circle cx="18" cy="18" r="3.2" fill="#F5CB5C" stroke={INK} strokeWidth="1.4" />
      </g>
    ),
  },
  {
    id: 'maple_leaf',
    label: 'Feuille d’automne',
    category: 'nature',
    render: () => (
      <g>
        <path
          d="M18 5 L21 11.5 L27.5 10 L24 16 L29.5 19.5 L22.5 22 L23.8 26.5 L18 24 L12.2 26.5 L13.5 22 L6.5 19.5 L12 16 L8.5 10 L15 11.5 Z"
          fill="#E07234"
          stroke={INK}
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <line x1="18" y1="15" x2="18" y2="30.5" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
      </g>
    ),
  },
  {
    id: 'mushroom',
    label: 'Champignon enchanté',
    category: 'nature',
    render: () => (
      <g>
        <path d="M13.5 20 H22.5 L23.5 29.5 H12.5 Z" fill="#FAF2E4" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M6.5 20.5 C6.5 11.5 11.5 7 18 7 C24.5 7 29.5 11.5 29.5 20.5 Z" fill="#D44A52" stroke={INK} strokeWidth="1.85" strokeLinejoin="round" />
        <circle cx="13" cy="14" r="2.2" fill="#FFF8F0" />
        <circle cx="22.5" cy="13.5" r="2.4" fill="#FFF8F0" />
        <circle cx="18.2" cy="17.8" r="1.6" fill="#FFF8F0" />
      </g>
    ),
  },
  {
    id: 'acorn',
    label: 'Gland forestier',
    category: 'nature',
    render: () => (
      <g>
        <path d="M18 5.5 C19.5 5.5 20.5 7 20 9" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
        <path d="M10 16.5 C10 24.5 13.8 29.5 18 30.5 C22.2 29.5 26 24.5 26 16.5 Z" fill="#C98A4B" stroke={INK} strokeWidth="1.8" />
        <path d="M8.5 16.8 C8.5 11.2 12.6 8.8 18 8.8 C23.4 8.8 27.5 11.2 27.5 16.8 Z" fill="#6E4427" stroke={INK} strokeWidth="1.8" />
      </g>
    ),
  },
  {
    id: 'book',
    label: 'Livre relié',
    category: 'cozy',
    render: () => (
      <g>
        <rect x="8.5" y="6.5" width="19" height="23" rx="2.5" fill="#7D2E3B" stroke={INK} strokeWidth="1.85" />
        <rect x="8.5" y="6.5" width="4.5" height="23" rx="1.5" fill="#5D1F2A" stroke={INK} strokeWidth="1.6" />
        <rect x="15.5" y="10.5" width="9" height="5.5" rx="1" fill="#F3D27A" stroke={INK} strokeWidth="1.2" />
        <path d="M16 20 H24 M16 23.2 H22" stroke="#F3D27A" strokeWidth="1.5" strokeLinecap="round" />
      </g>
    ),
  },
  {
    id: 'quill',
    label: 'Plume créative',
    category: 'hero',
    render: () => (
      <g>
        <path
          d="M28.5 6.5 C20 7.2 12.5 13.5 9.5 24.5 L12.8 26.8 C22.5 24.2 28.5 15.8 28.5 6.5 Z"
          fill="#F4C2CF"
          stroke={INK}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path d="M26 9 L8 29.5" stroke={INK} strokeWidth="1.9" strokeLinecap="round" />
        <path d="M19 14.5 L24 14.2 M15.5 18.8 L21.5 18.5" stroke="#FFF9FA" strokeWidth="1.4" strokeLinecap="round" />
      </g>
    ),
  },
  {
    id: 'palette',
    label: 'Palette d’artiste',
    category: 'destination',
    render: () => (
      <g>
        <path
          d="M18 7 C10.8 7 6 12.2 6 18.5 C6 24.8 11 29.2 17.5 29.2 C20.4 29.2 21.8 27.6 21.5 25.8 C21.2 24.1 22.8 23.2 24.5 23.2 C28 23.2 30 20.8 30 17.4 C30 11.5 24.8 7 18 7 Z"
          fill="#F5E5CE"
          stroke={INK}
          strokeWidth="1.8"
        />
        <circle cx="13" cy="14" r="2.2" fill="#E15B6B" />
        <circle cx="19.5" cy="12" r="2.2" fill="#F3C65F" />
        <circle cx="24.5" cy="15.8" r="2.1" fill="#5EA3B8" />
        <circle cx="11.8" cy="20.5" r="2.1" fill="#77B27B" />
        <circle cx="17.2" cy="23.5" r="2.1" fill="#FFFFFF" stroke={INK} strokeWidth="1.3" />
      </g>
    ),
  },
  {
    id: 'shell',
    label: 'Coquillage nacré',
    category: 'hero',
    render: () => (
      <g>
        <path
          d="M18 28.5 C10 28.5 6.5 22 6.5 16.5 C6.5 11.2 11.6 8 18 8 C24.4 8 29.5 11.2 29.5 16.5 C29.5 22 26 28.5 18 28.5 Z"
          fill="#F8D8C8"
          stroke={INK}
          strokeWidth="1.8"
        />
        <path d="M18 27.5 L18 9 M18 27.5 L12.5 10.5 M18 27.5 L23.5 10.5" stroke="#D99882" strokeWidth="1.4" strokeLinecap="round" />
      </g>
    ),
  },
  {
    id: 'candle',
    label: 'Bougie chaude',
    category: 'hero',
    render: () => (
      <g>
        <path d="M18 5.2 C20.5 8.6 21 11.5 18 13.5 C15 11.5 15.5 8.6 18 5.2 Z" fill="#F59E0B" stroke={INK} strokeWidth="1.4" />
        <ellipse cx="18" cy="10.8" rx="1.2" ry="1.8" fill="#FEF3C7" />
        <rect x="12.5" y="14.5" width="11" height="14.5" rx="2" fill="#FFF8EB" stroke={INK} strokeWidth="1.8" />
        <ellipse cx="18" cy="29.5" rx="9" ry="2.2" fill="#C99A3B" stroke={INK} strokeWidth="1.5" />
      </g>
    ),
  },
  {
    id: 'key',
    label: 'Clé ancienne',
    category: 'cozy',
    render: () => (
      <g>
        <circle cx="12.5" cy="18" r="5.5" fill="#F3D27A" stroke={INK} strokeWidth="1.8" />
        <circle cx="12.5" cy="18" r="2" fill="#FFFBF2" stroke={INK} strokeWidth="1.2" />
        <path d="M18 18 H30 M25.5 18 V22.5 M29 18 V21.5" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
        <path d="M18 18 H29.5" stroke="#F3D27A" strokeWidth="1.2" strokeLinecap="round" />
      </g>
    ),
  },
  {
    id: 'crown',
    label: 'Couronne royale',
    category: 'destination',
    render: () => (
      <g>
        <path
          d="M6.5 24.5 L9 12.5 L14.8 17.5 L18 9 L21.2 17.5 L27 12.5 L29.5 24.5 Z"
          fill="#F3C95E"
          stroke={INK}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <rect x="7.5" y="24.5" width="21" height="4" rx="1.5" fill="#B82E3D" stroke={INK} strokeWidth="1.6" />
        <circle cx="18" cy="26.5" r="1.2" fill="#FFFDF5" />
      </g>
    ),
  },
  {
    id: 'gem',
    label: 'Cristal précieux',
    category: 'cozy',
    render: () => (
      <g>
        <polygon points="11,8 25,8 30.5,15.5 18,29.5 5.5,15.5" fill="#5BC0BE" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
        <polyline points="5.5,15.5 30.5,15.5" stroke="#E0FBF9" strokeWidth="1.4" fill="none" />
        <polyline points="11,8 14,15.5 18,29.5 22,15.5 25,8" stroke="#E0FBF9" strokeWidth="1.3" fill="none" />
      </g>
    ),
  },
  {
    id: 'teacup',
    label: 'Tasse fumante',
    category: 'destination',
    render: () => (
      <g>
        <path d="M24.5 17.5 H27.2 A3 3 0 0 1 27.2 23.5 H24" fill="none" stroke={INK} strokeWidth="1.8" />
        <path d="M8.5 15.5 H25.5 V22.5 C25.5 26.8 22 29.2 17 29.2 C12 29.2 8.5 26.8 8.5 22.5 Z" fill="#F6C8D4" stroke={INK} strokeWidth="1.8" />
        <path d="M13 11.5 Q14 9 13 7 M17 11.5 Q18 9 17 7 M21 11.5 Q22 9 21 7" fill="none" stroke="#B8939E" strokeWidth="1.5" strokeLinecap="round" />
      </g>
    ),
  },
  {
    id: 'cupcake',
    label: 'Cupcake gourmand',
    category: 'destination',
    render: () => (
      <g>
        <polygon points="10.5,19.5 25.5,19.5 23.5,29.5 12.5,29.5" fill="#E8B682" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M8.5 19.5 C8.5 14 12.8 11.2 18 11.2 C23.2 11.2 27.5 14 27.5 19.5 Z" fill="#F6B8C8" stroke={INK} strokeWidth="1.8" />
        <circle cx="18" cy="9.2" r="2.5" fill="#D93D4C" stroke={INK} strokeWidth="1.4" />
      </g>
    ),
  },
  {
    id: 'butterfly',
    label: 'Papillon doux',
    category: 'hero',
    render: () => (
      <g>
        <ellipse cx="12.2" cy="15" rx="5.8" ry="4.8" fill="#A9C7E8" stroke={INK} strokeWidth="1.7" />
        <ellipse cx="23.8" cy="15" rx="5.8" ry="4.8" fill="#A9C7E8" stroke={INK} strokeWidth="1.7" />
        <ellipse cx="13" cy="22.5" rx="4.2" ry="3.8" fill="#F4C2CF" stroke={INK} strokeWidth="1.7" />
        <ellipse cx="23" cy="22.5" rx="4.2" ry="3.8" fill="#F4C2CF" stroke={INK} strokeWidth="1.7" />
        <rect x="16.8" y="12" width="2.4" height="14" rx="1.2" fill={INK} />
      </g>
    ),
  },
  {
    id: 'bell',
    label: 'Cloche dorée',
    category: 'destination',
    render: () => (
      <g>
        <path d="M18 7.5 C12.5 7.5 10.5 13 10.5 19 L8 24.5 H28 L25.5 19 C25.5 13 23.5 7.5 18 7.5 Z" fill="#F3C95E" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
        <circle cx="18" cy="26.8" r="2.4" fill="#C98A2E" stroke={INK} strokeWidth="1.4" />
        <circle cx="18" cy="6.2" r="1.8" fill="#C98A2E" stroke={INK} strokeWidth="1.3" />
      </g>
    ),
  },
  {
    id: 'heart',
    label: 'Cœur tendre',
    category: 'cozy',
    render: () => (
      <g>
        <path
          d="M18 29.2 C18 29.2 6.5 22 6.5 13.8 C6.5 9.8 9.6 7 13.2 7 C15.5 7 17.1 8.2 18 9.8 C18.9 8.2 20.5 7 22.8 7 C26.4 7 29.5 9.8 29.5 13.8 C29.5 22 18 29.2 18 29.2 Z"
          fill="#E87A90"
          stroke={INK}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </g>
    ),
  },
  {
    id: 'flower',
    label: 'Fleur douce',
    category: 'nature',
    render: () => (
      <g>
        {[0, 60, 120, 180, 240, 300].map((deg) => (
          <ellipse
            key={deg}
            cx="18"
            cy="11"
            rx="3.4"
            ry="5"
            fill="#F7C7D4"
            stroke={INK}
            strokeWidth="1.45"
            transform={`rotate(${deg} 18 18)`}
          />
        ))}
        <circle cx="18" cy="18" r="3.6" fill="#F5CB5C" stroke={INK} strokeWidth="1.5" />
      </g>
    ),
  },
  {
    id: 'clover',
    label: 'Trèfle porte-bonheur',
    category: 'nature',
    render: () => (
      <g>
        <circle cx="14.5" cy="13.5" r="4.5" fill="#5BA66E" stroke={INK} strokeWidth="1.6" />
        <circle cx="21.5" cy="13.5" r="4.5" fill="#5BA66E" stroke={INK} strokeWidth="1.6" />
        <circle cx="14.5" cy="20.5" r="4.5" fill="#5BA66E" stroke={INK} strokeWidth="1.6" />
        <circle cx="21.5" cy="20.5" r="4.5" fill="#5BA66E" stroke={INK} strokeWidth="1.6" />
        <path d="M18 22 C18 26 19.5 28.5 22 30" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
      </g>
    ),
  },
  {
    id: 'crystal_ball',
    label: 'Boule de cristal',
    category: 'cozy',
    render: () => (
      <g>
        <circle cx="18" cy="16" r="9.5" fill="#C4B5FD" stroke={INK} strokeWidth="1.8" />
        <path d="M13.5 11.8 A6 6 0 0 1 19 9.5" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
        <rect x="11.5" y="25" width="13" height="4.2" rx="1.6" fill="#7C5C8E" stroke={INK} strokeWidth="1.6" />
      </g>
    ),
  },
];

const MAZE_SVG_MAP: Record<string, MazeSvgDef> = Object.fromEntries(
  MAZE_SVG_LIBRARY.map((d) => [d.id, d])
);

export const RECOMMENDED_MAZE_SVG_IDS: string[] = MAZE_SVG_LIBRARY.map(
  (d) => d.id
);

export function getMazeSvgLabel(id: string): string {
  return MAZE_SVG_MAP[id]?.label || 'Illustration';
}

/**
 * Guarantees a valid local SVG ID is always returned — NEVER a question mark!
 */
export function resolveSafeMazeSvgId(
  rawId?: string,
  fallbackId = 'silver_envelope'
): string {
  const cleaned = String(rawId || '').trim();
  if (!cleaned) return fallbackId;
  if (MAZE_SVG_MAP[cleaned]) return cleaned;
  const converted = convertLegacyEmojiToMazeSvgId(cleaned, '');
  if (converted && MAZE_SVG_MAP[converted]) return converted;
  if (isValidSvgSymbolId(cleaned)) return cleaned;
  return MAZE_SVG_MAP[fallbackId] ? fallbackId : 'silver_envelope';
}

export interface MazeIconDef {
  id: string;
  label: string;
  defaultColor: string;
  paths: React.ReactNode;
}

export const MAZE_BUILT_IN_ICONS: MazeIconDef[] = [
  {
    id: 'compass',
    label: 'Boussole',
    defaultColor: '#B82E3D',
    paths: (
      <>
        <circle cx="16" cy="16" r="12" fill="#FFFDF9" stroke="currentColor" strokeWidth="2.4" />
        <polygon points="16,7 19.5,16 16,25 12.5,16" fill="currentColor" />
        <polygon points="16,16 19.5,16 16,25 12.5,16" fill="#1D3B31" opacity="0.85" />
        <circle cx="16" cy="16" r="2" fill="#FAF6EE" />
      </>
    ),
  },
  {
    id: 'lantern',
    label: 'Lanterne',
    defaultColor: '#D97706',
    paths: (
      <>
        <path d="M12 7h8M14 5h4" stroke="#1D3B31" strokeWidth="2.2" strokeLinecap="round" />
        <rect x="9" y="8" width="14" height="16" rx="4" fill="#FEF3C7" stroke="#1D3B31" strokeWidth="2.2" />
        <circle cx="16" cy="16" r="4" fill="currentColor" />
        <path d="M10 26h12" stroke="#1D3B31" strokeWidth="2.4" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: 'crown_icon',
    label: 'Couronne',
    defaultColor: '#C99A3B',
    paths: (
      <>
        <path
          d="M5 23L7.5 11L13 16L16 8L19 16L24.5 11L27 23Z"
          fill="currentColor"
          stroke="#6B4A12"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <rect x="6" y="23" width="20" height="3.5" rx="1.5" fill="#B82E3D" />
      </>
    ),
  },
  {
    id: 'gem',
    label: 'Cristal',
    defaultColor: '#0D9488',
    paths: (
      <>
        <polygon
          points="10,6 22,6 28,13 16,27 4,13"
          fill="currentColor"
          stroke="#134E4A"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <polyline points="4,13 28,13" stroke="#CCFBF1" strokeWidth="1.6" fill="none" />
        <polyline points="10,6 13,13 16,27 19,13 22,6" stroke="#CCFBF1" strokeWidth="1.4" fill="none" />
      </>
    ),
  },
  {
    id: 'flag',
    label: 'Drapeau',
    defaultColor: '#B82E3D',
    paths: (
      <>
        <line x1="8" y1="5" x2="8" y2="27" stroke="#1D3B31" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M9 6h16l-3.5 5.5L25 17H9Z" fill="currentColor" stroke="#7F1D1D" strokeWidth="1.8" strokeLinejoin="round" />
      </>
    ),
  },
  {
    id: 'chest',
    label: 'Coffre',
    defaultColor: '#9A5B25',
    paths: (
      <>
        <rect x="5" y="10" width="22" height="16" rx="3" fill="currentColor" stroke="#451A03" strokeWidth="2" />
        <path d="M5 16h22" stroke="#451A03" strokeWidth="2" />
        <rect x="13" y="13.5" width="6" height="5" rx="1" fill="#FACC15" stroke="#451A03" strokeWidth="1.5" />
      </>
    ),
  },
  {
    id: 'heart_icon',
    label: 'Cœur',
    defaultColor: '#E11D48',
    paths: (
      <path
        d="M16 26.5S5.5 20 5.5 12.2C5.5 8.5 8.4 6 11.7 6c2 0 3.4 1 4.3 2.4C16.9 7 18.3 6 20.3 6 23.6 6 26.5 8.5 26.5 12.2 26.5 20 16 26.5 16 26.5Z"
        fill="currentColor"
        stroke="#881337"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    ),
  },
  {
    id: 'star_icon',
    label: 'Étoile dorée',
    defaultColor: '#EAB308',
    paths: (
      <polygon
        points="16,4 19.6,11.6 28,12.6 21.8,18.4 23.4,26.6 16,22.5 8.6,26.6 10.2,18.4 4,12.6 12.4,11.6"
        fill="currentColor"
        stroke="#854D0E"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    ),
  },
  {
    id: 'sparkle_icon',
    label: 'Éclat',
    defaultColor: '#7C3AED',
    paths: (
      <path
        d="M16 4c1 6.5 5.5 11 12 12-6.5 1-11 5.5-12 12-1-6.5-5.5-11-12-12 6.5-1 11-5.5 12-12Z"
        fill="currentColor"
        stroke="#4C1D95"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    ),
  },
  {
    id: 'cabin',
    label: 'Pavillon',
    defaultColor: '#21463A',
    paths: (
      <>
        <polygon points="16,5 28,15 4,15" fill="#B82E3D" stroke="#7F1D1D" strokeWidth="1.8" strokeLinejoin="round" />
        <rect x="7" y="15" width="18" height="12" rx="1.5" fill="#FAF6EE" stroke="#1D3B31" strokeWidth="2" />
        <rect x="13" y="19" width="6" height="8" rx="1" fill="currentColor" />
      </>
    ),
  },
  {
    id: 'explorer',
    label: 'Explorateur',
    defaultColor: '#21463A',
    paths: (
      <>
        <circle cx="16" cy="16" r="11.5" fill="#FAF6EE" stroke="currentColor" strokeWidth="2.4" />
        <circle cx="16" cy="12.5" r="4" fill="currentColor" />
        <path d="M9.5 23.5c1.2-3.5 3.8-5.5 6.5-5.5s5.3 2 6.5 5.5" fill="currentColor" />
      </>
    ),
  },
  {
    id: 'portal_icon',
    label: 'Portail',
    defaultColor: '#6366F1',
    paths: (
      <>
        <ellipse cx="16" cy="16" rx="9" ry="12" fill="#E0E7FF" stroke="currentColor" strokeWidth="2.6" />
        <ellipse cx="16" cy="16" rx="4.5" ry="7.5" fill="currentColor" opacity="0.7" />
        <circle cx="16" cy="16" r="2" fill="#FFFFFF" />
      </>
    ),
  },
];

// Internal SVG renderer that NEVER produces a question mark
const MazeSvgIllustration: React.FC<{
  id: string;
  size: number;
  className?: string;
  fallbackId?: string;
}> = ({ id, size, className = '', fallbackId = 'silver_envelope' }) => {
  const safeId = resolveSafeMazeSvgId(id, fallbackId);
  const mazeDef = MAZE_SVG_MAP[safeId];

  if (mazeDef) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label={mazeDef.label}
        className={`inline-block shrink-0 ${className}`}
      >
        <title>{mazeDef.label}</title>
        {mazeDef.render()}
      </svg>
    );
  }

  // Fallback to codedPhraseSymbols using the CORRECT `id` prop!
  return <KawaiiSymbolIcon id={safeId} size={size} className={className} />;
};

// Render any MazeVisualAsset in React JSX (cards, pickers, HUD, title badge, victory screen)
export const MazeAssetBadge: React.FC<{
  asset?: MazeVisualAsset;
  size?: number;
  className?: string;
  fallbackSvgId?: string;
}> = ({ asset, size = 28, className = '', fallbackSvgId = 'silver_envelope' }) => {
  const [imgFailed, setImgFailed] = useState(false);

  const safeAsset: MazeVisualAsset = asset?.value
    ? asset
    : { kind: 'svg', value: fallbackSvgId };

  if (safeAsset.kind === 'image' && !imgFailed) {
    return (
      <img
        src={safeAsset.value}
        alt="Illustration"
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        style={{ width: size, height: size }}
        className={`object-contain rounded-lg shrink-0 ${className}`}
      />
    );
  }

  if (safeAsset.kind === 'icon') {
    const iconDef =
      MAZE_BUILT_IN_ICONS.find((i) => i.id === safeAsset.value) ||
      MAZE_BUILT_IN_ICONS[0];
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        className={`inline-block shrink-0 ${className}`}
        style={{ color: safeAsset.color || iconDef.defaultColor }}
        aria-label={iconDef.label}
      >
        {iconDef.paths}
      </svg>
    );
  }

  // Both 'svg' and legacy 'emoji' (or broken image fallback) render a crisp local colored SVG — NEVER a '?'!
  const resolvedId = resolveSafeMazeSvgId(safeAsset.value, fallbackSvgId);
  return (
    <MazeSvgIllustration
      id={resolvedId}
      size={size}
      className={className}
      fallbackId={fallbackSvgId}
    />
  );
};

// ============================================================================
// CANVAS SPRITE & TEXTURE CACHE (60 FPS HiDPI rendering for SVG / Icon / Image)
// ============================================================================

const spriteImageCache = new Map<string, HTMLImageElement | 'loading' | 'error'>();
const textureImageCache = new Map<string, HTMLImageElement | 'loading' | 'error'>();

export function getAssetCacheKey(
  asset: MazeVisualAsset,
  fallbackSvgId = 'silver_envelope'
): string {
  const effectiveKind = asset.kind === 'emoji' ? 'svg' : asset.kind;
  const effectiveVal =
    effectiveKind === 'svg'
      ? resolveSafeMazeSvgId(asset.value, fallbackSvgId)
      : asset.value;
  return `${effectiveKind}:${effectiveVal}:${asset.color || ''}`;
}

function buildSvgMarkupForAsset(
  asset: MazeVisualAsset,
  fallbackSvgId = 'silver_envelope'
): string | null {
  if (asset.kind === 'icon') {
    const iconDef =
      MAZE_BUILT_IN_ICONS.find((i) => i.id === asset.value) ||
      MAZE_BUILT_IN_ICONS[0];
    const color = asset.color || iconDef.defaultColor;
    return renderToStaticMarkup(
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width={128}
        height={128}
        viewBox="0 0 32 32"
        style={{ color }}
      >
        {iconDef.paths}
      </svg>
    );
  }

  // Both 'svg' and 'emoji' convert cleanly to crisp 128x128 local SVG markup
  const safeId = resolveSafeMazeSvgId(asset.value, fallbackSvgId);
  const markup = renderToStaticMarkup(
    <MazeSvgIllustration id={safeId} size={128} fallbackId={fallbackSvgId} />
  );
  return markup.includes('xmlns=')
    ? markup
    : markup.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
}

/**
 * Retrieves a cached HTMLImageElement for drawing any SVG / Icon / Emoji / Custom Image on Canvas.
 * Never returns a broken glyph — automatically falls back to a crisp local SVG if a custom image fails!
 */
export function getCanvasSpriteImage(
  asset: MazeVisualAsset,
  onReady?: () => void,
  fallbackSvgId = 'silver_envelope'
): HTMLImageElement | null {
  const key = getAssetCacheKey(asset, fallbackSvgId);
  const existing = spriteImageCache.get(key);
  if (existing instanceof HTMLImageElement) {
    return existing.complete && existing.naturalWidth > 0 ? existing : null;
  }
  if (existing === 'loading') {
    return null;
  }
  if (existing === 'error') {
    // Graceful fallback to local SVG if a custom external image failed to load
    if (asset.kind === 'image') {
      return getCanvasSpriteImage(
        { kind: 'svg', value: fallbackSvgId },
        onReady,
        fallbackSvgId
      );
    }
    return null;
  }

  spriteImageCache.set(key, 'loading');
  const img = new Image();

  if (asset.kind === 'image') {
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      spriteImageCache.set(key, img);
      onReady?.();
    };
    img.onerror = () => {
      spriteImageCache.set(key, 'error');
      onReady?.();
    };
    img.src = asset.value;
    return null;
  }

  const svgStr = buildSvgMarkupForAsset(asset, fallbackSvgId);
  if (!svgStr) {
    spriteImageCache.set(key, 'error');
    return null;
  }

  img.onload = () => {
    spriteImageCache.set(key, img);
    onReady?.();
  };
  img.onerror = () => {
    spriteImageCache.set(key, 'error');
    onReady?.();
  };
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgStr)}`;
  return null;
}

/**
 * Loads & caches a user-uploaded PNG / WebP / SVG texture image for walls, paths, or backgrounds.
 */
export function getCanvasTextureImage(
  url?: string,
  onReady?: () => void
): HTMLImageElement | null {
  const trimmed = String(url || '').trim();
  if (!trimmed) return null;

  const existing = textureImageCache.get(trimmed);
  if (existing instanceof HTMLImageElement) {
    return existing.complete && existing.naturalWidth > 0 ? existing : null;
  }
  if (existing === 'loading' || existing === 'error') {
    return null;
  }

  textureImageCache.set(trimmed, 'loading');
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.referrerPolicy = 'no-referrer';
  img.onload = () => {
    textureImageCache.set(trimmed, img);
    onReady?.();
  };
  img.onerror = () => {
    textureImageCache.set(trimmed, 'error');
    onReady?.();
  };
  img.src = trimmed;
  return null;
}
