import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Backpack,
  Copy,
  Check,
  KeyRound,
  ScrollText,
  ArrowLeft,
  Eye,
  ChevronRight,
  RotateCw,
  RotateCcw,
} from 'lucide-react';
import { AdventureVirtualItem } from '../types';
import { MazeAssetBadge } from '../utils/mazeAssets';
import { parseRectoVersoContent } from '../utils/adventureEngine';

interface ReadableDocumentCardProps {
  readableContent: string;
  itemId: string;
  compact?: boolean;
}

/**
 * Displays an item's readableContent with full support for Recto / Verso flip animation
 * when the text contains both "Recto —" and "Verso —".
 * Falls back seamlessly to a classic parchment note for single-sided items.
 */
export const ReadableDocumentCard: React.FC<ReadableDocumentCardProps> = ({
  readableContent,
  itemId,
  compact = false,
}) => {
  const parsed = useMemo(() => parseRectoVersoContent(readableContent), [readableContent]);
  const [isFlipped, setIsFlipped] = useState(false);

  // Always start on the Recto when opening or switching items
  useEffect(() => {
    setIsFlipped(false);
  }, [itemId, readableContent]);

  if (!parsed.recto) return null;

  // Legacy single-sided readable document
  if (!parsed.hasVerso || !parsed.verso) {
    if (compact) {
      return (
        <div className="bg-white/85 border border-[#C99A3B]/35 rounded-xl p-2.5 mt-2 text-xs text-[#2C241E] whitespace-pre-line leading-relaxed font-serif">
          {parsed.recto}
        </div>
      );
    }
    return (
      <div className="bg-[#FFFDF7] border-2 border-[#C99A3B]/55 rounded-3xl p-4 sm:p-5 space-y-2.5 shadow-2xs">
        <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-wider text-[#8C641D] border-b border-[#E6DEC8] pb-2">
          <ScrollText className="w-4 h-4 text-[#B82E3D]" />
          <span>Contenu / Inscription à lire</span>
        </div>
        <div className="p-3.5 sm:p-4 bg-[#FAF6EE] border border-[#C99A3B]/35 rounded-2xl text-sm sm:text-[15px] text-[#2C241E] font-medium leading-relaxed whitespace-pre-line font-serif">
          {parsed.recto}
        </div>
      </div>
    );
  }

  // Interactive Recto / Verso document with smooth 3D flip animation
  return (
    <div
      className={
        compact
          ? 'mt-2.5 space-y-2.5'
          : 'bg-[#FFFDF7] border-2 border-[#C99A3B]/55 rounded-3xl p-4 sm:p-5 space-y-3.5 shadow-2xs'
      }
    >
      <div className="flex items-center justify-between gap-2 border-b border-[#E6DEC8] pb-2">
        <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-wider text-[#8C641D]">
          <ScrollText className="w-4 h-4 text-[#B82E3D] shrink-0" />
          <span>Document recto / verso</span>
        </div>
        <span
          className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider transition-colors ${
            isFlipped
              ? 'bg-[#B82E3D] text-[#FAF6EE]'
              : 'bg-[#21463A] text-[#F3D27A]'
          }`}
        >
          {isFlipped ? 'Verso' : 'Recto'}
        </span>
      </div>

      {/* 3D Flip Stage — stacked CSS grid keeps both faces aligned with zero height jump */}
      <div className="[perspective:1200px] w-full">
        <div
          className={`grid grid-cols-1 grid-rows-1 transition-transform duration-500 ease-[cubic-bezier(0.4,0,0.2,1)] [transform-style:preserve-3d] ${
            isFlipped ? '[transform:rotateY(180deg)]' : '[transform:rotateY(0deg)]'
          }`}
        >
          {/* FRONT FACE: RECTO */}
          <div
            aria-hidden={isFlipped}
            className={`col-start-1 row-start-1 [backface-visibility:hidden] [-webkit-backface-visibility:hidden] rounded-2xl border-2 border-[#C99A3B]/45 bg-gradient-to-br from-[#FAF6EE] via-[#FFFDF8] to-[#F4ECD9] p-4 sm:p-5 shadow-inner flex flex-col justify-between gap-3 ${
              isFlipped ? 'pointer-events-none select-none' : ''
            }`}
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-[#8C641D]">
                <span>Face avant · Recto</span>
                <span className="opacity-70">✦</span>
              </div>
              <p
                className={`${
                  compact ? 'text-xs sm:text-sm' : 'text-sm sm:text-[15px]'
                } text-[#2C241E] font-medium leading-relaxed whitespace-pre-line font-serif`}
              >
                {parsed.recto}
              </p>
            </div>
            <div className="pt-2 border-t border-[#C99A3B]/25 text-[10px] font-bold text-[#7A6A58] italic">
              Ce document comporte aussi un verso.
            </div>
          </div>

          {/* BACK FACE: VERSO */}
          <div
            aria-hidden={!isFlipped}
            className={`col-start-1 row-start-1 [backface-visibility:hidden] [-webkit-backface-visibility:hidden] [transform:rotateY(180deg)] rounded-2xl border-2 border-[#B82E3D]/35 bg-gradient-to-br from-[#FDF8EE] via-[#FAF2E1] to-[#F3E6CC] p-4 sm:p-5 shadow-inner flex flex-col justify-between gap-3 ${
              !isFlipped ? 'pointer-events-none select-none' : ''
            }`}
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-[#B82E3D]">
                <span>Dos du document · Verso</span>
                <span className="opacity-70">✦</span>
              </div>
              <p
                className={`${
                  compact ? 'text-xs sm:text-sm' : 'text-sm sm:text-[15px]'
                } text-[#2C241E] font-medium leading-relaxed whitespace-pre-line font-serif`}
              >
                {parsed.verso}
              </p>
            </div>
            <div className="pt-2 border-t border-[#B82E3D]/20 text-[10px] font-bold text-[#7A5248] italic">
              Dos du document examiné.
            </div>
          </div>
        </div>
      </div>

      {/* FLIP ACTION BUTTON */}
      <div className="flex justify-center sm:justify-end pt-0.5">
        <button
          type="button"
          onClick={() => setIsFlipped((prev) => !prev)}
          className={`w-full sm:w-auto px-4 py-2.5 rounded-xl font-black text-xs transition-all cursor-pointer inline-flex items-center justify-center gap-2 shadow-xs active:scale-95 ${
            isFlipped
              ? 'bg-white hover:bg-[#EEF6F3] border-2 border-[#21463A]/35 text-[#1D3B31]'
              : 'bg-[#21463A] hover:bg-[#17332A] border border-[#C99A3B]/65 text-[#FAF6EE]'
          }`}
        >
          {isFlipped ? (
            <>
              <RotateCcw className="w-4 h-4 text-[#21463A]" />
              <span>Revoir le recto</span>
            </>
          ) : (
            <>
              <RotateCw className="w-4 h-4 text-[#F3D27A]" />
              <span>Retourner le document</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};

interface AdventureInventoryModalProps {
  adventureTitle: string;
  items: AdventureVirtualItem[];
  initialSelectedItemId?: string | null;
  onClose: () => void;
}

export const AdventureInventoryModal: React.FC<AdventureInventoryModalProps> = ({
  adventureTitle,
  items,
  initialSelectedItemId = null,
  onClose,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(() => {
    if (initialSelectedItemId && items.some((i) => i.id === initialSelectedItemId)) {
      return initialSelectedItemId;
    }
    return null;
  });

  useEffect(() => {
    if (initialSelectedItemId && items.some((i) => i.id === initialSelectedItemId)) {
      setSelectedItemId(initialSelectedItemId);
    }
  }, [initialSelectedItemId, items]);

  const selectedItem =
    selectedItemId ? items.find((i) => i.id === selectedItemId) || null : null;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (selectedItem) {
          setSelectedItemId(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedItem, onClose]);

  const handleCopySecret = (item: AdventureVirtualItem, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!item.secretValue) return;
    navigator.clipboard?.writeText(item.secretValue).catch(() => {});
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-[150] bg-[#142820]/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Inventaire — ${adventureTitle}`}
    >
      <div
        className="w-full max-w-2xl max-h-[90dvh] overflow-hidden bg-gradient-to-b from-[#FAF6EE] via-[#FFFDF9] to-[#F5EFE2] border-2 border-[#C99A3B] rounded-[28px] sm:rounded-[32px] shadow-2xl flex flex-col relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* TOP HEADER */}
        <div className="relative px-4 sm:px-6 py-4 bg-gradient-to-r from-[#21463A] via-[#2A5647] to-[#1A382E] text-[#FAF6EE] flex items-center justify-between gap-3 border-b-2 border-[#C99A3B]/60 shadow-sm shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {selectedItem ? (
              <button
                type="button"
                onClick={() => setSelectedItemId(null)}
                className="w-10 h-10 rounded-2xl bg-[#FAF6EE]/15 hover:bg-[#FAF6EE]/25 border border-[#F3D27A]/50 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                aria-label="Retour à la liste des objets"
                title="Retour à l’inventaire"
              >
                <ArrowLeft className="w-5 h-5 text-[#F3D27A]" />
              </button>
            ) : (
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-[#FAF6EE]/15 border border-[#F3D27A]/50 flex items-center justify-center shrink-0 shadow-xs">
                <Backpack className="w-5 h-5 sm:w-6 sm:h-6 text-[#F3D27A]" />
              </div>
            )}
            <div className="min-w-0 text-left">
              <p className="text-[10px] font-black uppercase tracking-widest text-[#F3D27A]">
                {selectedItem
                  ? 'Examen d’objet · Inventaire'
                  : 'Besace d’enquêteur · Inventaire'}
              </p>
              <h3 className="text-sm sm:text-lg font-black truncate text-white">
                {selectedItem ? selectedItem.name : adventureTitle}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Fermer l’inventaire"
          >
            <X className="w-5 h-5 text-[#FAF6EE]" />
          </button>
        </div>

        {/* BODY: EITHER DETAILED ITEM VIEW OR CLICKABLE ITEM GRID */}
        {selectedItem ? (
          <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1 text-left">
            {/* Illustration + Title + Description */}
            <div className="bg-white rounded-3xl border-2 border-[#C99A3B]/45 p-4 sm:p-5 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-5">
                <div
                  className={`rounded-2xl bg-[#FAF6EE] border-2 border-[#C99A3B]/50 flex items-center justify-center shrink-0 overflow-hidden shadow-xs ${
                    selectedItem.imageUrl
                      ? 'w-full sm:w-44 max-h-56 sm:max-h-44'
                      : 'w-24 h-24 sm:w-28 sm:h-28'
                  }`}
                >
                  {selectedItem.imageUrl ? (
                    <img
                      src={selectedItem.imageUrl}
                      alt={selectedItem.name}
                      className="w-full h-full max-h-56 object-contain bg-[#FAF6EE]"
                    />
                  ) : (
                    <MazeAssetBadge
                      asset={{
                        kind: 'svg',
                        svgId: (selectedItem.iconSvgId as any) || 'key',
                      }}
                      size={68}
                    />
                  )}
                </div>

                <div className="min-w-0 flex-1 w-full text-center sm:text-left space-y-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#EEF6F3] border border-[#21463A]/20 text-[10px] font-black uppercase tracking-wider text-[#21463A]">
                    <Eye className="w-3 h-3" />
                    <span>Objet conservé</span>
                  </span>
                  <h4 className="text-lg sm:text-xl font-black text-[#1D3B31] leading-snug">
                    {selectedItem.name}
                  </h4>
                  {selectedItem.description && (
                    <p className="text-xs sm:text-sm text-[#5C534A] leading-relaxed whitespace-pre-line">
                      {selectedItem.description}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Readable Content (Single-sided OR Interactive Recto/Verso Flip) */}
            {selectedItem.readableContent && (
              <ReadableDocumentCard
                readableContent={selectedItem.readableContent}
                itemId={selectedItem.id}
              />
            )}

            {/* Secret Value / Code */}
            {selectedItem.secretValue && (
              <div className="bg-[#EEF6F3] border-2 border-[#21463A]/25 rounded-2xl p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#21463A] text-[#F3D27A] flex items-center justify-center shrink-0">
                    <KeyRound className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-black uppercase tracking-wider text-[#21463A]">
                      Code / Mot-clé révélé
                    </p>
                    <p className="font-mono font-black text-sm sm:text-base text-[#1D3B31] break-all">
                      {selectedItem.secretValue}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => handleCopySecret(selectedItem, e)}
                  className="px-3.5 py-2 rounded-xl bg-[#21463A] hover:bg-[#18352C] text-[#FAF6EE] text-xs font-black flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                >
                  {copiedId === selectedItem.id ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#F3D27A]" />
                      <span>Copié !</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copier le code</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="p-4 sm:p-6 overflow-y-auto space-y-4 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#5C534A] border-b border-[#E6DEC8] pb-2">
              <span>Clique sur un objet pour l’examiner en détail</span>
              <span className="font-extrabold text-[#1D3B31]">
                {items.length} objet{items.length > 1 ? 's' : ''} obtenu{items.length > 1 ? 's' : ''}
              </span>
            </div>

            {items.length === 0 ? (
              <div className="text-center py-10 px-4 bg-white/80 rounded-3xl border-2 border-dashed border-[#C99A3B]/45 space-y-2.5">
                <div className="w-14 h-14 rounded-2xl bg-[#FAF6EE] border border-[#C99A3B]/40 flex items-center justify-center mx-auto text-[#C99A3B]">
                  <Backpack className="w-7 h-7" />
                </div>
                <h4 className="text-base font-black text-[#1D3B31]">
                  Ton inventaire est encore vide
                </h4>
                <p className="text-xs text-[#5C534A] max-w-sm mx-auto leading-relaxed">
                  Avance dans les étapes de l’aventure pour récupérer des lettres, clés et indices. Chaque objet obtenu restera ici et pourra être examiné à tout moment.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {items.map((item) => {
                  const docInfo = parseRectoVersoContent(item.readableContent);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedItemId(item.id)}
                      className="group w-full text-left bg-white hover:bg-[#FFFDF8] rounded-2xl border-2 border-[#C99A3B]/40 hover:border-[#C99A3B] p-4 shadow-xs hover:shadow-md flex flex-col justify-between gap-3 transition-all cursor-pointer active:scale-[0.99]"
                    >
                      <div className="flex items-start gap-3 w-full">
                        <div className="w-14 h-14 rounded-2xl bg-[#FAF6EE] border border-[#C99A3B]/45 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs">
                          {item.imageUrl ? (
                            <img
                              src={item.imageUrl}
                              alt={item.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <MazeAssetBadge
                              asset={{
                                kind: 'svg',
                                svgId: (item.iconSvgId as any) || 'key',
                              }}
                              size={36}
                            />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <h4 className="text-sm font-black text-[#1D3B31] group-hover:text-[#B82E3D] transition-colors leading-snug">
                            {item.name}
                          </h4>
                          {item.description && (
                            <p className="text-xs text-[#5C534A] mt-1 leading-relaxed line-clamp-2">
                              {item.description}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#EFE8DC] w-full">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {item.readableContent && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#FAF6EE] border border-[#C99A3B]/35 text-[10px] font-black text-[#8C641D]">
                              {docInfo.hasVerso ? (
                                <>
                                  <RotateCw className="w-3 h-3 text-[#B82E3D]" />
                                  <span>Recto / Verso</span>
                                </>
                              ) : (
                                <>
                                  <ScrollText className="w-3 h-3" />
                                  <span>Note à lire</span>
                                </>
                              )}
                            </span>
                          )}
                          {item.secretValue && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#EEF6F3] border border-[#21463A]/20 text-[10px] font-black text-[#21463A]">
                              <KeyRound className="w-3 h-3" />
                              <span>Code</span>
                            </span>
                          )}
                        </div>
                        <span className="inline-flex items-center gap-1 text-[11px] font-black text-[#21463A] group-hover:text-[#B82E3D] shrink-0">
                          <span>Examiner</span>
                          <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* FOOTER ACTIONS */}
        <div className="px-4 sm:px-6 py-3.5 bg-[#FAF6EE] border-t border-[#E6DEC8] flex items-center justify-between gap-3 shrink-0">
          {selectedItem ? (
            <button
              type="button"
              onClick={() => setSelectedItemId(null)}
              className="px-4 py-2 rounded-xl bg-white hover:bg-[#EEF6F3] border border-[#C99A3B]/50 text-[#1D3B31] text-xs font-black cursor-pointer inline-flex items-center gap-1.5 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Retour à l’inventaire</span>
            </button>
          ) : (
            <span className="text-[11px] font-semibold text-[#6B5F52] hidden sm:inline">
              Consulte tes indices librement sans perdre ta partie en cours.
            </span>
          )}
          <button
            type="button"
            onClick={onClose}
            className="ml-auto px-5 py-2 rounded-xl bg-[#21463A] hover:bg-[#18362C] text-[#FAF6EE] text-xs font-black cursor-pointer shadow-xs transition-colors"
          >
            {selectedItem ? 'Reprendre l’aventure' : 'Fermer l’inventaire'}
          </button>
        </div>
      </div>
    </div>
  );
};
