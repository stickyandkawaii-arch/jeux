import React, { useState } from 'react';
import { GameItem } from '../types';
import { CardGenerator } from './CardGenerator';
import { ShortUrlGenerator } from './ShortUrlGenerator';
import { FortuneWheelGenerator } from './FortuneWheelGenerator';
import { ImageIcon, Link2, Sparkles, QrCode, Gift } from 'lucide-react';

interface GeneratorHubProps {
  games: GameItem[];
  onPlayGame?: (game: GameItem) => void;
  onSaveGame?: (game: GameItem) => void;
}

export const GeneratorHub: React.FC<GeneratorHubProps> = ({ games, onPlayGame, onSaveGame }) => {
  const [activeTool, setActiveTool] = useState<'urls' | 'cards' | 'wheel'>('urls');

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* TOP TOOL SELECTOR TABS */}
      <div className="bg-white rounded-3xl p-3 sm:p-4 shadow-2xs border border-[#FFE3E8] flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-[#FFE4E6] text-[#E11D48] flex items-center justify-center font-bold text-lg shrink-0">
            ⚡
          </div>
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-[#FF758F] block leading-none">
              Outils de Génération Studio
            </span>
            <h3 className="text-sm sm:text-base font-black text-slate-800 leading-tight mt-0.5">
              Centre des Générateurs • The Snail's Gazette
            </h3>
          </div>
        </div>

        {/* SWITCHER PILLS */}
        <div className="flex items-center bg-stone-100 p-1.5 rounded-2xl gap-1 w-full sm:w-auto flex-wrap">
          <button
            onClick={() => setActiveTool('urls')}
            className={`flex-1 sm:flex-none px-4 py-2 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-all cursor-pointer ${
              activeTool === 'urls'
                ? 'bg-[#FF758F] text-white shadow-sm scale-[1.02]'
                : 'text-slate-600 hover:text-slate-900 hover:bg-stone-200/60'
            }`}
          >
            <Link2 className="w-4 h-4" />
            <span>URLs Raccourcies & QR Codes</span>
          </button>

          <button
            onClick={() => setActiveTool('cards')}
            className={`flex-1 sm:flex-none px-4 py-2 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-all cursor-pointer ${
              activeTool === 'cards'
                ? 'bg-purple-600 text-white shadow-sm scale-[1.02]'
                : 'text-slate-600 hover:text-slate-900 hover:bg-stone-200/60'
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            <span>Fiches & Cartes (Excel/PDF)</span>
          </button>

          <button
            onClick={() => setActiveTool('wheel')}
            className={`flex-1 sm:flex-none px-4 py-2 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-all cursor-pointer ${
              activeTool === 'wheel'
                ? 'bg-gradient-to-r from-[#FF4D6D] to-[#E11D48] text-white shadow-sm scale-[1.02]'
                : 'text-slate-600 hover:text-slate-900 hover:bg-stone-200/60'
            }`}
          >
            <Gift className="w-4 h-4" />
            <span>🎡 Roue de la Fortune</span>
          </button>
        </div>
      </div>

      {/* ACTIVE GENERATOR COMPONENT */}
      {activeTool === 'urls' && (
        <ShortUrlGenerator games={games} onPlayGame={onPlayGame} />
      )}
      {activeTool === 'cards' && (
        <CardGenerator />
      )}
      {activeTool === 'wheel' && (
        <FortuneWheelGenerator onSaveGame={onSaveGame} />
      )}
    </div>
  );
};
