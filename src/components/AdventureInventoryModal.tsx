import React, { useState } from 'react';
import { X, Backpack, Copy, Check, KeyRound, ScrollText } from 'lucide-react';
import { AdventureVirtualItem } from '../types';
import { MazeAssetBadge } from '../utils/mazeAssets';

interface AdventureInventoryModalProps {
  adventureTitle: string;
  items: AdventureVirtualItem[];
  onClose: () => void;
}

export const AdventureInventoryModal: React.FC<AdventureInventoryModalProps> = ({
  adventureTitle,
  items,
  onClose,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopySecret = (item: AdventureVirtualItem) => {
    if (!item.secretValue) return;
    navigator.clipboard?.writeText(item.secretValue);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-[120] bg-[#142820]/70 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[85vh] overflow-hidden bg-[#FAF6EE] border-2 border-[#C99A3B]/65 rounded-[28px] shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-[#21463A] text-[#FAF6EE] flex items-center justify-between gap-3 border-b border-[#C99A3B]/45">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#FAF6EE]/12 border border-[#F3D27A]/40 flex items-center justify-center shrink-0">
              <Backpack className="w-5 h-5 text-[#F3D27A]" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase tracking-widest text-[#F3D27A]">
                Inventaire de l’aventure
              </p>
              <h3 className="text-base sm:text-lg font-black truncate">
                {adventureTitle}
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

        <div className="p-5 sm:p-6 overflow-y-auto space-y-4">
          {items.length === 0 ? (
            <div className="text-center py-10 px-4 bg-white/80 rounded-2xl border border-dashed border-[#C99A3B]/50 space-y-2">
              <Backpack className="w-10 h-10 text-[#C99A3B] mx-auto opacity-75" />
              <p className="text-sm font-black text-[#1D3B31]">
                Ton sac d’aventure est encore vide
              </p>
              <p className="text-xs text-[#5C534A] max-w-sm mx-auto leading-relaxed">
                Avance dans les étapes de l’aventure pour récupérer des clés, lettres secrètes et indices utiles pour la suite.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="bg-white rounded-2xl border-2 border-[#C99A3B]/35 p-4 shadow-xs flex flex-col gap-3"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-[#FAF6EE] border border-[#C99A3B]/45 flex items-center justify-center shrink-0 overflow-hidden">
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
                          size={34}
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h4 className="text-sm font-black text-[#1D3B31] leading-snug">
                        {item.name}
                      </h4>
                      {item.description && (
                        <p className="text-xs text-[#5C534A] mt-1 leading-relaxed">
                          {item.description}
                        </p>
                      )}
                    </div>
                  </div>

                  {item.readableContent && (
                    <div className="bg-[#FAF6EE] border border-[#C99A3B]/30 rounded-xl p-3 space-y-1">
                      <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-[#8C641D]">
                        <ScrollText className="w-3.5 h-3.5" />
                        <span>Note / Indice</span>
                      </div>
                      <p className="text-xs text-[#2C241E] whitespace-pre-line leading-relaxed font-medium">
                        {item.readableContent}
                      </p>
                    </div>
                  )}

                  {item.secretValue && (
                    <div className="flex items-center justify-between gap-2 bg-[#EEF6F3] border border-[#21463A]/20 rounded-xl px-3 py-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <KeyRound className="w-3.5 h-3.5 text-[#21463A] shrink-0" />
                        <span className="text-xs font-mono font-black text-[#1D3B31] truncate">
                          {item.secretValue}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopySecret(item)}
                        className="px-2.5 py-1 rounded-lg bg-[#21463A] hover:bg-[#18352C] text-[#FAF6EE] text-[10px] font-black flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
                      >
                        {copiedId === item.id ? (
                          <>
                            <Check className="w-3 h-3 text-[#F3D27A]" />
                            <span>Copié</span>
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
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="px-6 py-3.5 bg-white border-t border-[#C99A3B]/25 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-[#21463A] hover:bg-[#18352C] text-[#FAF6EE] text-xs font-black cursor-pointer transition-colors"
          >
            Fermer mon inventaire
          </button>
        </div>
      </div>
    </div>
  );
};
