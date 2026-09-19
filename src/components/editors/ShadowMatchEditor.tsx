import React, { useState, useEffect } from 'react';
import { Sparkles, Plus, Trash2, CheckCircle2 } from 'lucide-react';

interface ShadowRound {
  id: string;
  name: string;
  originalEmoji: string;
  silhouetteOptions: {
    id: string;
    label: string;
    variant: 'exact' | 'wrong1' | 'wrong2' | 'wrong3';
  }[];
  correctId: string;
}

interface ShadowMatchEditorProps {
  data: any;
  setData: (data: any) => void;
}

const DEFAULT_ROUNDS: ShadowRound[] = [
  {
    id: 'round1',
    name: "L'Escargot Kawaii",
    originalEmoji: "🐌",
    silhouetteOptions: [
      { id: 's1', label: "A", variant: 'wrong1' },
      { id: 's2', label: "B", variant: 'exact' },
      { id: 's3', label: "C", variant: 'wrong2' },
      { id: 's4', label: "D", variant: 'wrong3' }
    ],
    correctId: 's2'
  },
  {
    id: 'round2',
    name: "La Petite Grenouille",
    originalEmoji: "🐸",
    silhouetteOptions: [
      { id: 's1', label: "A", variant: 'exact' },
      { id: 's2', label: "B", variant: 'wrong1' },
      { id: 's3', label: "C", variant: 'wrong2' },
      { id: 's4', label: "D", variant: 'wrong3' }
    ],
    correctId: 's1'
  }
];

export const ShadowMatchEditor: React.FC<ShadowMatchEditorProps> = ({ data, setData }) => {
  const [rounds, setRounds] = useState<ShadowRound[]>(() => {
    return data?.rounds && Array.isArray(data.rounds) ? data.rounds : DEFAULT_ROUNDS;
  });

  useEffect(() => {
    setData({ rounds });
  }, [rounds, setData]);

  const handleAddRound = () => {
    setRounds([
      ...rounds,
      {
        id: `rnd_${Date.now()}`,
        name: 'Nouvel Objet',
        originalEmoji: '🌸',
        silhouetteOptions: [
          { id: 's1', label: 'A', variant: 'exact' },
          { id: 's2', label: 'B', variant: 'wrong1' },
          { id: 's3', label: 'C', variant: 'wrong2' },
          { id: 's4', label: 'D', variant: 'wrong3' }
        ],
        correctId: 's1'
      }
    ]);
  };

  const handleRemoveRound = (idx: number) => {
    if (rounds.length <= 1) return;
    setRounds(rounds.filter((_, i) => i !== idx));
  };

  return (
    <div className="p-6 bg-white border border-slate-200 rounded-3xl shadow-xs space-y-5">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-rose-600" />
            Éditeur Jeu des Ombres ({rounds.length} énigmes)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Définissez l'élément modèle et indiquez quelle silhouette est l'ombre exacte.
          </p>
        </div>

        <button
          type="button"
          onClick={handleAddRound}
          className="px-3 py-1.5 bg-rose-100 hover:bg-rose-200 text-rose-800 font-bold text-xs rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Ajouter une énigme</span>
        </button>
      </div>

      <div className="space-y-5">
        {rounds.map((round, rIdx) => (
          <div key={round.id || rIdx} className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-xs font-black text-rose-700 bg-rose-100 px-2.5 py-1 rounded-lg">
                Énigme #{rIdx + 1}
              </span>
              <button
                type="button"
                onClick={() => handleRemoveRound(rIdx)}
                className="p-1.5 text-rose-400 hover:bg-rose-100 rounded-lg transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="sm:col-span-1">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Émoji Modèle</label>
                <input
                  type="text"
                  value={round.originalEmoji}
                  onChange={(e) => {
                    const copy = [...rounds];
                    copy[rIdx].originalEmoji = e.target.value;
                    setRounds(copy);
                  }}
                  className="w-full text-center text-xl px-2 py-1.5 bg-white border border-slate-200 rounded-xl"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Nom / Titre</label>
                <input
                  type="text"
                  value={round.name}
                  onChange={(e) => {
                    const copy = [...rounds];
                    copy[rIdx].name = e.target.value;
                    setRounds(copy);
                  }}
                  placeholder="Ex: L'Escargot Kawaii"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                Silhouettes (Cochez la bonne silhouette identique)
              </label>
              <div className="grid grid-cols-4 gap-2">
                {round.silhouetteOptions.map((opt) => {
                  const isCorrect = round.correctId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        const copy = [...rounds];
                        copy[rIdx].correctId = opt.id;
                        setRounds(copy);
                      }}
                      className={`p-3 rounded-xl border flex flex-col items-center justify-center gap-1 cursor-pointer transition-all ${
                        isCorrect
                          ? 'bg-rose-50 border-rose-400 ring-2 ring-rose-400'
                          : 'bg-white border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <span className="text-xl filter brightness-0 opacity-85">
                        {round.originalEmoji}
                      </span>
                      <span className="text-xs font-black text-slate-700">Option {opt.label}</span>
                      {isCorrect && (
                        <span className="text-[9px] font-black text-rose-600 uppercase">Exacte</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
