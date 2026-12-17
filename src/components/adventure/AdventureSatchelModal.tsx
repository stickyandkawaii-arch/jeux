import React, { useState } from 'react';
import {
  X,
  Backpack,
  Copy,
  Check,
  KeyRound,
  ScrollText,
  Sparkles,
  BookOpen,
} from 'lucide-react';
import { AdventureVirtualItem } from '../../types';
import { MazeAssetBadge } from '../../utils/mazeAssets';

interface AdventureSatchelModalProps {
  adventureTitle: string;
  items: AdventureVirtualItem[];
  onClose: () => void;
}

export const AdventureSatchelModal: React.FC<AdventureSatchelModalProps> = ({
  adventureTitle,
  items,
  onClose,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selectedItemForReading, setSelectedItemForReading] = useState<AdventureVirtualItem | null>(null);

  const handleCopySecret = (item: AdventureVirtualItem) => {
    if (!item.secretValue) return;
    navigator.clipboard?.writeText(item.secretValue);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-[120] bg-[#142820]/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-hidden bg-gradient-to-b from-[#FAF6EE] via-[#FFFDF9] to-[#F5EFE2] border-3 border-[#C99A3B] rounded-[32px] shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* SATCHEL LEATHER FLAP TOP HEADER */}
        <div className="relative px-6 py-4 bg-gradient-to-r from-[#21463A] via-[#2A5647] to-[#1A382E] text-[#FAF6EE] flex items-center justify-between gap-3 border-b-2 border-[#C99A3B]/60 shadow-sm">
          {/* Decorative Satchel Buckle Accents */}
          <div className="absolute -bottom-2.5 left-10 w-6 h-5 rounded-sm bg-[#C99A3B] border border-[#8C641D] shadow-xs flex items-center justify-center">
            <div className="w-3 h-2 border border-[#523A0F] rounded-2xs" />
          </div>
          <div className="absolute -bottom-2.5 right-16 w-6 h-5 rounded-sm bg-[#C99A3B] border border-[#8C641D] shadow-xs flex items-center justify-center">
            <div className="w-3 h-2 border border-[#523A0F] rounded-2xs" />
          </div>

          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#FAF6EE]/15 border border-[#F3D27A]/50 flex items-center justify-center shrink-0 shadow-xs">
              <Backpack className="w-6 h-6 text-[#F3D27A]" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase tracking-widest text-[#F3D27A]">
                Besace d’enquêteur · Inventaire
              </p>
              <h3 className="text-base sm:text-lg font-black truncate text-white">
                {adventureTitle}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Fermer la besace"
          >
            <X className="w-5 h-5 text-[#FAF6EE]" />
          </button>
        </div>

        {/* SATCHEL COMPARTMENTS / ITEMS LIST */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-4">
          <div className="flex items-center justify-between text-xs font-bold text-[#5C534A] border-b border-[#E6DEC8] pb-2">
            <span>Indices et artefacts collectés</span>
            <span className="font-extrabold text-[#1D3B31]">
              {items.length} objet{items.length > 1 ? 's' : ''} dans la besace
            </span>
          </div>

          {items.length === 0 ? (
            <div className="text-center py-12 px-4 bg-white/70 rounded-3xl border-2 border-dashed border-[#C99A3B]/45 space-y-2.5">
              <div className="w-14 h-14 rounded-2xl bg-[#FAF6EE] border border-[#C99A3B]/40 flex items-center justify-center mx-auto text-[#C99A3B]">
                <Backpack className="w-7 h-7" />
              </div>
              <h4 className="text-base font-black text-[#1D3B31]">
                Ta besace d’enquête est encore vide
              </h4>
              <p className="text-xs text-[#5C534A] max-w-sm mx-auto leading-relaxed">
                Avance le long du chemin sur la carte pour dénicher des lettres secrètes, des clés anciennes et des sceaux précieux utiles pour ouvrir les portes scellées.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="bg-white rounded-2xl border-2 border-[#C99A3B]/40 p-4 shadow-xs flex flex-col justify-between gap-3 hover:border-[#C99A3B] transition-colors"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-[#FAF6EE] border border-[#C99A3B]/40 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs">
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
                          size={32}
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 text-left">
                      <h4 className="text-sm font-black text-[#1D3B31] leading-tight">
                        {item.name}
                      </h4>
                      {item.description && (
                        <p className="text-xs text-[#5C534A] mt-1 leading-relaxed">
                          {item.description}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Secret code value or readable note preview */}
                  <div className="space-y-2 pt-2 border-t border-stone-100">
                    {item.secretValue && (
                      <div className="bg-[#FAF6EE] border border-[#C99A3B]/40 rounded-xl px-3 py-1.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[9px] font-black uppercase text-[#8C641D]">
                            Code secret gravé
                          </p>
                          <p className="font-mono font-black text-xs text-[#1D3B31] truncate">
                            {item.secretValue}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopySecret(item)}
                          className="px-2 py-1 rounded-lg bg-[#21463A] hover:bg-[#18362C] text-white text-[10px] font-black cursor-pointer flex items-center gap-1 shrink-0"
                          title="Copier le code"
                        >
                          {copiedId === item.id ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-300" />
                              <span>Copié !</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Copier</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}

                    {item.readableContent && (
                      <div>
                        <button
                          type="button"
                          onClick={() => setSelectedItemForReading(item)}
                          className="w-full py-1.5 px-3 rounded-xl bg-[#EEF6F3] hover:bg-[#E2F0EA] border border-[#21463A]/25 text-[#1D3B31] text-[11px] font-black flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <ScrollText className="w-3.5 h-3.5 text-[#21463A]" />
                          <span>Lire le message secret</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* INNER READABLE DOCUMENT MODAL (IF CLICKED) */}
        {selectedItemForReading && (
          <div
            className="absolute inset-0 z-30 bg-[#1D3B31]/80 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setSelectedItemForReading(null)}
          >
            <div
              className="w-full max-w-md bg-[#FFFDF8] border-2 border-[#C99A3B] rounded-3xl p-6 shadow-2xl space-y-4 text-left"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-[#E6DEC8] pb-3">
                <div className="flex items-center gap-2">
                  <ScrollText className="w-5 h-5 text-[#B82E3D]" />
                  <h4 className="text-sm font-black text-[#1D3B31]">
                    {selectedItemForReading.name}
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedItemForReading(null)}
                  className="w-7 h-7 rounded-full bg-stone-100 hover:bg-stone-200 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4 text-stone-600" />
                </button>
              </div>

              <div className="p-4 bg-[#FAF6EE] border border-[#C99A3B]/35 rounded-2xl text-xs sm:text-sm text-[#2C241E] font-medium leading-relaxed whitespace-pre-line font-serif italic">
                {selectedItemForReading.readableContent}
              </div>

              <button
                type="button"
                onClick={() => setSelectedItemForReading(null)}
                className="w-full py-2.5 rounded-xl bg-[#21463A] text-white text-xs font-black cursor-pointer"
              >
                Ranger dans ma besace
              </button>
            </div>
          </div>
        )}

        {/* BOTTOM ACTION */}
        <div className="px-6 py-3.5 bg-[#FAF6EE] border-t border-[#E6DEC8] flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#21463A] hover:bg-[#18362C] text-[#FAF6EE] text-xs font-black cursor-pointer shadow-xs"
          >
            Refermer la besace
          </button>
        </div>
      </div>
    </div>
  );
};
