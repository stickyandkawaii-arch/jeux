import React, { useEffect } from 'react';
import { ArrowLeft, X } from 'lucide-react';
import { GameItem } from '../types';
import { getStaticGameSrc } from '../data/staticGamesRegistry';

interface StaticGameViewerProps {
  game: GameItem;
  onClose: () => void;
}

/**
 * Visionneuse 100 % locale pour les jeux statiques autonomes.
 * - Charge le fichier HTML uniquement à l'ouverture (aucun préchargement).
 * - Aucun appel Firebase, score, listener ou sauvegarde serveur.
 */
export const StaticGameViewer: React.FC<StaticGameViewerProps> = ({ game, onClose }) => {
  const src = getStaticGameSrc(game);
  const collection = (game.data as any)?.staticCollection || 'Jeu statique local';

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  if (!src) return null;

  return (
    <div
      className="fixed inset-0 z-[80] bg-[#14231E]/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={game.title}
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[96dvh] bg-[#FAF6EE] border-2 border-[#C99A3B]/55 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 sm:px-5 sm:py-3 bg-white border-b border-[#C99A3B]/35 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF6EE] hover:bg-[#EFE7D5] border border-[#C99A3B]/45 text-xs font-bold text-[#1D3B31] cursor-pointer shrink-0 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Retour au Salon</span>
              <span className="sm:hidden">Retour</span>
            </button>
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#8E202C] truncate">
                {collection}
              </div>
              <h2 className="font-editorial text-sm sm:text-base font-semibold text-[#1D3B31] truncate">
                {game.title}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le jeu"
            className="p-1.5 rounded-lg border border-[#E5DDD0] bg-[#FAF7F2] hover:bg-[#EFEAE1] text-[#1E1B18] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 bg-[#F5EFE2]">
          <iframe
            title={game.title}
            src={src}
            className="block w-full border-0"
            style={{ height: 'min(85dvh, calc(96dvh - 60px))' }}
          />
        </div>
      </div>
    </div>
  );
};
