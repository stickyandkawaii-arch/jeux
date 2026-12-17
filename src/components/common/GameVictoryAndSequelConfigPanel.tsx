import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  ChevronDown,
  ChevronUp,
  Eye,
  Image as ImageIcon,
  Link2,
  Search,
  Sparkles,
  Trophy,
  Upload,
  X,
} from 'lucide-react';
import {
  GameItem,
  GameSequelConfig,
  GameVictoryAnimation,
  GameVictoryConfig,
  GameVisibilityMode,
} from '../../types';

interface GameVictoryAndSequelConfigPanelProps {
  currentGameId?: string;
  allGames: GameItem[];
  visibility: GameVisibilityMode;
  onVisibilityChange: (mode: GameVisibilityMode) => void;
  victory: GameVictoryConfig;
  onVictoryChange: (next: GameVictoryConfig) => void;
  sequel: GameSequelConfig;
  onSequelChange: (next: GameSequelConfig) => void;
}

const VISIBILITY_OPTIONS: Array<{
  value: GameVisibilityMode;
  label: string;
  desc: string;
}> = [
  {
    value: 'individual',
    label: 'Visible individuellement dans le Salon',
    desc: 'Comportement classique : le jeu apparaît dans le catalogue du Salon de jeux.',
  },
  {
    value: 'both',
    label: 'Visible dans le Salon ET dans une aventure',
    desc: 'Jouable librement dans le Salon et réutilisable comme étape d’une ou plusieurs aventures.',
  },
  {
    value: 'adventure_only',
    label: 'Uniquement dans une aventure',
    desc: 'Masqué du catalogue principal : accessible seulement via le parcours d’une aventure.',
  },
  {
    value: 'link_only',
    label: 'Uniquement via un lien direct autorisé',
    desc: 'Masqué du catalogue : accessible uniquement par son lien privé ou comme suite débloquée.',
  },
];

const ANIMATION_OPTIONS: Array<{ value: GameVictoryAnimation; label: string }> = [
  { value: 'sparkles', label: 'Étincelles dorées' },
  { value: 'confetti', label: 'Pluie de confettis' },
  { value: 'stars', label: 'Étoiles scintillantes' },
  { value: 'snow', label: 'Flocons d’hiver' },
  { value: 'fireflies', label: 'Lucioles magiques' },
  { value: 'none', label: 'Aucune animation' },
];

export const GameVictoryAndSequelConfigPanel: React.FC<
  GameVictoryAndSequelConfigPanelProps
> = ({
  currentGameId,
  allGames,
  visibility,
  onVisibilityChange,
  victory,
  onVictoryChange,
  sequel,
  onSequelChange,
}) => {
  const [openVictory, setOpenVictory] = useState(
    Boolean(victory.title || victory.message || victory.story || victory.imageUrl || victory.nextGameId)
  );
  const [openSequel, setOpenSequel] = useState(Boolean(sequel.enabled || sequel.nextGameId));
  const [gameSearch, setGameSearch] = useState('');

  const selectableGames = useMemo(() => {
    const q = gameSearch.trim().toLowerCase();
    return allGames
      .filter((g) => g.id !== currentGameId)
      .filter((g) => {
        if (!q) return true;
        return (
          g.title.toLowerCase().includes(q) ||
          g.id.toLowerCase().includes(q) ||
          (g.shortCode || '').toLowerCase().includes(q) ||
          g.gameType.toLowerCase().includes(q)
        );
      });
  }, [allGames, currentGameId, gameSearch]);

  const handleImageUpload = (
    file: File | undefined,
    onDone: (dataUrl: string) => void
  ) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onDone(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-4">
      {/* 1. VISIBILITÉ DU JEU */}
      <div className="p-4 sm:p-5 bg-[#FAF6EE] border-2 border-[#C99A3B]/40 rounded-2xl space-y-3">
        <div className="flex items-center gap-2">
          <Eye className="w-4 h-4 text-[#21463A]" />
          <h4 className="text-xs font-black uppercase tracking-wider text-[#1D3B31]">
            Visibilité dans le Salon de jeux
          </h4>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {VISIBILITY_OPTIONS.map((opt) => {
            const active = visibility === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onVisibilityChange(opt.value)}
                className={`text-left p-3 rounded-xl border-2 transition-all cursor-pointer ${
                  active
                    ? 'bg-white border-[#21463A] shadow-xs'
                    : 'bg-white/60 border-stone-200 hover:border-[#C99A3B]/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-[#1D3B31]">{opt.label}</span>
                  <span
                    className={`w-3.5 h-3.5 rounded-full border-2 shrink-0 ${
                      active
                        ? 'bg-[#21463A] border-[#21463A]'
                        : 'border-slate-300 bg-white'
                    }`}
                  />
                </div>
                <p className="text-[11px] text-slate-500 mt-1 leading-snug">{opt.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. ÉCRAN DE VICTOIRE PERSONNALISABLE */}
      <div className="bg-white border-2 border-amber-200/80 rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setOpenVictory((v) => !v)}
          className="w-full px-4 sm:px-5 py-3.5 bg-gradient-to-r from-amber-50/80 to-[#FAF6EE] flex items-center justify-between gap-3 cursor-pointer"
        >
          <div className="flex items-center gap-2.5 text-left">
            <div className="w-8 h-8 rounded-xl bg-[#21463A] text-[#F3D27A] flex items-center justify-center shrink-0">
              <Trophy className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-black uppercase tracking-wider text-[#1D3B31]">
                Écran de victoire personnalisé (Histoire & félicitations)
              </div>
              <div className="text-[11px] text-slate-500 font-medium">
                Titre, message, conclusion narrative, illustration, animation et libellés des boutons
              </div>
            </div>
          </div>
          {openVictory ? (
            <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
          )}
        </button>

        {openVictory && (
          <div className="p-4 sm:p-5 space-y-4 border-t border-amber-100">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-black uppercase tracking-wider text-slate-700 mb-1">
                  Titre de victoire personnalisé
                </label>
                <input
                  type="text"
                  value={victory.title || ''}
                  onChange={(e) => onVictoryChange({ ...victory, title: e.target.value })}
                  placeholder="Ex : Le courrier est arrivé !"
                  className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold text-slate-800 focus:ring-2 focus:ring-amber-400"
                />
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase tracking-wider text-slate-700 mb-1">
                  Animation de victoire
                </label>
                <select
                  value={victory.animation || 'sparkles'}
                  onChange={(e) =>
                    onVictoryChange({
                      ...victory,
                      animation: e.target.value as GameVictoryAnimation,
                    })
                  }
                  className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold text-slate-800 focus:ring-2 focus:ring-amber-400"
                >
                  {ANIMATION_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-black uppercase tracking-wider text-slate-700 mb-1">
                Message de félicitations personnalisé (en tutoyant)
              </label>
              <input
                type="text"
                value={victory.message || ''}
                onChange={(e) => onVictoryChange({ ...victory, message: e.target.value })}
                placeholder="Ex : Bravo, tu as retrouvé ton chemin dans les ruelles enneigées de Valbrume !"
                className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-medium text-slate-800 focus:ring-2 focus:ring-amber-400"
              />
            </div>

            <div>
              <label className="block text-[11px] font-black uppercase tracking-wider text-slate-700 mb-1">
                Conclusion narrative complète (affichée en entier avant les statistiques)
              </label>
              <textarea
                rows={4}
                value={victory.story || ''}
                onChange={(e) => onVictoryChange({ ...victory, story: e.target.value })}
                placeholder={
                  'Auguste t’attend au pied du beffroi. Il récupère délicatement l’enveloppe argentée et la retourne entre ses doigts...\n\nLes retours à la ligne sont conservés.'
                }
                className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-medium text-slate-800 leading-relaxed focus:ring-2 focus:ring-amber-400"
              />
            </div>

            {/* Illustration de victoire */}
            <div className="space-y-2">
              <label className="block text-[11px] font-black uppercase tracking-wider text-slate-700">
                Illustration de victoire facultative
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={victory.imageUrl || ''}
                  onChange={(e) => onVictoryChange({ ...victory, imageUrl: e.target.value })}
                  placeholder="URL de l’image ou importe un fichier..."
                  className="flex-1 px-3.5 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-medium text-slate-800"
                />
                <label className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-black cursor-pointer shrink-0 transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Importer une image</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="hidden"
                    onChange={(e) =>
                      handleImageUpload(e.target.files?.[0], (url) =>
                        onVictoryChange({ ...victory, imageUrl: url })
                      )
                    }
                  />
                </label>
                {victory.imageUrl && (
                  <button
                    type="button"
                    onClick={() => onVictoryChange({ ...victory, imageUrl: '' })}
                    className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer"
                    title="Retirer l’image"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              {victory.imageUrl && (
                <img
                  src={victory.imageUrl}
                  alt="Aperçu victoire"
                  className="h-28 rounded-xl border border-stone-200 object-contain bg-stone-50 p-1"
                />
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-black uppercase tracking-wider text-slate-700 mb-1">
                  Texte du bouton Rejouer
                </label>
                <input
                  type="text"
                  value={victory.replayLabel || ''}
                  onChange={(e) => onVictoryChange({ ...victory, replayLabel: e.target.value })}
                  placeholder="Ex : Recommencer l’aventure"
                  className="w-full px-3.5 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-medium text-slate-800"
                />
              </div>
              <div>
                <label className="block text-[11px] font-black uppercase tracking-wider text-slate-700 mb-1">
                  Texte du bouton Retour au Salon
                </label>
                <input
                  type="text"
                  value={victory.returnLabel || ''}
                  onChange={(e) => onVictoryChange({ ...victory, returnLabel: e.target.value })}
                  placeholder="Ex : Retour au Salon de jeux"
                  className="w-full px-3.5 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-medium text-slate-800"
                />
              </div>
            </div>

            <label className="flex items-center gap-2.5 p-3 rounded-xl bg-stone-50 border border-stone-200 cursor-pointer text-xs font-bold text-slate-700">
              <input
                type="checkbox"
                checked={Boolean(victory.hideStats)}
                onChange={(e) =>
                  onVictoryChange({ ...victory, hideStats: e.target.checked })
                }
                className="w-4 h-4 text-[#21463A] rounded border-stone-300"
              />
              <span>Masquer les statistiques (temps, coups, score) sur l’écran de victoire</span>
            </label>
          </div>
        )}
      </div>

      {/* 3. SUITE DE L'AVENTURE / LIAISON VERS UN AUTRE JEU */}
      <div className="bg-white border-2 border-emerald-200/80 rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setOpenSequel((v) => !v)}
          className="w-full px-4 sm:px-5 py-3.5 bg-gradient-to-r from-[#EEF6F3] to-white flex items-center justify-between gap-3 cursor-pointer"
        >
          <div className="flex items-center gap-2.5 text-left">
            <div className="w-8 h-8 rounded-xl bg-[#B82E3D] text-white flex items-center justify-center shrink-0">
              <Link2 className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-black uppercase tracking-wider text-[#1D3B31] flex items-center gap-2">
                <span>Suite de l’aventure (Lier un jeu suivant)</span>
                {sequel.enabled && sequel.nextGameId && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px]">
                    Actif
                  </span>
                )}
              </div>
              <div className="text-[11px] text-slate-500 font-medium">
                Enchaîner directement vers n’importe quel autre jeu avec transition narrative et condition de déblocage
              </div>
            </div>
          </div>
          {openSequel ? (
            <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
          )}
        </button>

        {openSequel && (
          <div className="p-4 sm:p-5 space-y-4 border-t border-emerald-100">
            <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#EEF6F3] border border-[#21463A]/20 cursor-pointer text-xs font-black text-[#1D3B31]">
              <input
                type="checkbox"
                checked={sequel.enabled}
                onChange={(e) =>
                  onSequelChange({ ...sequel, enabled: e.target.checked })
                }
                className="w-4 h-4 text-[#21463A] rounded border-stone-300"
              />
              <span>Activer le bouton « Poursuivre vers un autre jeu » après ce jeu</span>
            </label>

            {sequel.enabled && (
              <div className="space-y-4">
                {/* Sélecteur avec recherche */}
                <div className="space-y-2">
                  <label className="block text-[11px] font-black uppercase tracking-wider text-slate-700">
                    Jeu suivant à lancer (tous les modèles compatibles)
                  </label>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={gameSearch}
                      onChange={(e) => setGameSearch(e.target.value)}
                      placeholder="Rechercher par titre, type ou code..."
                      className="w-full pl-9 pr-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-medium text-slate-800"
                    />
                  </div>
                  <select
                    value={sequel.nextGameId || ''}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      onSequelChange({ ...sequel, nextGameId: nextId });
                      onVictoryChange({ ...victory, nextGameId: nextId });
                    }}
                    className="w-full px-3.5 py-2.5 bg-white border-2 border-emerald-200 rounded-xl text-xs font-bold text-slate-800 focus:ring-2 focus:ring-emerald-400"
                  >
                    <option value="">— Choisir un jeu existant —</option>
                    {selectableGames.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.title} ({g.gameType} · #{g.shortCode || g.id})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-black uppercase tracking-wider text-slate-700 mb-1">
                      Libellé du bouton de suite
                    </label>
                    <input
                      type="text"
                      value={sequel.buttonLabel || victory.nextGameLabel || ''}
                      onChange={(e) => {
                        onSequelChange({ ...sequel, buttonLabel: e.target.value });
                        onVictoryChange({ ...victory, nextGameLabel: e.target.value });
                      }}
                      placeholder="Ex : Poursuivre l’enquête"
                      className="w-full px-3.5 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-medium text-slate-800"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-black uppercase tracking-wider text-slate-700 mb-1">
                      Condition de déblocage
                    </label>
                    <select
                      value={sequel.unlockCondition || 'after_success'}
                      onChange={(e) =>
                        onSequelChange({
                          ...sequel,
                          unlockCondition: e.target.value as 'after_success' | 'always',
                        })
                      }
                      className="w-full px-3.5 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold text-slate-800"
                    >
                      <option value="after_success">Après réussite de ce jeu</option>
                      <option value="always">Toujours accessible</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-black uppercase tracking-wider text-slate-700 mb-1 flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-emerald-700" />
                      <span>Disponibilité de la suite</span>
                    </label>
                    <select
                      value={sequel.availabilityMode || 'immediate'}
                      onChange={(e) =>
                        onSequelChange({
                          ...sequel,
                          availabilityMode: e.target.value as 'immediate' | 'scheduled_date',
                        })
                      }
                      className="w-full px-3.5 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold text-slate-800"
                    >
                      <option value="immediate">Immédiate</option>
                      <option value="scheduled_date">À partir d’une date précise</option>
                    </select>
                  </div>

                  {sequel.availabilityMode === 'scheduled_date' && (
                    <div>
                      <label className="block text-[11px] font-black uppercase tracking-wider text-slate-700 mb-1">
                        Date et heure de déblocage
                      </label>
                      <input
                        type="datetime-local"
                        value={sequel.availableAt || ''}
                        onChange={(e) =>
                          onSequelChange({ ...sequel, availableAt: e.target.value })
                        }
                        className="w-full px-3.5 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-mono font-bold text-slate-800"
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-[11px] font-black uppercase tracking-wider text-slate-700 mb-1">
                    Texte de transition narrative (facultatif)
                  </label>
                  <textarea
                    rows={3}
                    value={sequel.transitionText || ''}
                    onChange={(e) =>
                      onSequelChange({ ...sequel, transitionText: e.target.value })
                    }
                    placeholder="Décris ce qui mène le joueur vers le jeu suivant..."
                    className="w-full px-3.5 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-medium text-slate-800 leading-relaxed"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-[11px] font-black uppercase tracking-wider text-slate-700 flex items-center gap-1">
                    <ImageIcon className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Illustration de transition (facultative)</span>
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={sequel.transitionImageUrl || ''}
                      onChange={(e) =>
                        onSequelChange({ ...sequel, transitionImageUrl: e.target.value })
                      }
                      placeholder="URL ou importe une image..."
                      className="flex-1 px-3.5 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-medium text-slate-800"
                    />
                    <label className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-950 text-xs font-black cursor-pointer shrink-0">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Importer</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/svg+xml"
                        className="hidden"
                        onChange={(e) =>
                          handleImageUpload(e.target.files?.[0], (url) =>
                            onSequelChange({ ...sequel, transitionImageUrl: url })
                          )
                        }
                      />
                    </label>
                    {sequel.transitionImageUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          onSequelChange({ ...sequel, transitionImageUrl: '' })
                        }
                        className="px-3 py-2 rounded-xl bg-rose-50 text-rose-700 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
