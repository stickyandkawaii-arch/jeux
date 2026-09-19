import React, { useState, useEffect } from 'react';
import { HelpCircle, Plus, Trash2, CheckCircle2 } from 'lucide-react';

interface OddOneOutItem {
  id: string;
  label: string;
  emoji?: string;
}

interface OddOneOutRound {
  question?: string;
  items: OddOneOutItem[];
  intruderId: string;
  explanation: string;
}

interface OddOneOutEditorProps {
  data: any;
  setData: (data: any) => void;
}

const DEFAULT_ROUNDS: OddOneOutRound[] = [
  {
    question: "Trouvez l'intrus parmi ces éléments du jardin !",
    items: [
      { id: '1', label: 'Escargot', emoji: '🐌' },
      { id: '2', label: 'Limace', emoji: '🪱' },
      { id: '3', label: 'Fusée spatiale', emoji: '🚀' },
      { id: '4', label: 'Coccinelle', emoji: '🐞' }
    ],
    intruderId: '3',
    explanation: "La fusée 🚀 est un véhicule spatial, les autres sont de gentils petits animaux de notre jardin !"
  }
];

export const OddOneOutEditor: React.FC<OddOneOutEditorProps> = ({ data, setData }) => {
  const [rounds, setRounds] = useState<OddOneOutRound[]>(() => {
    return data?.rounds && Array.isArray(data.rounds) ? data.rounds : DEFAULT_ROUNDS;
  });

  useEffect(() => {
    setData({ rounds });
  }, [rounds, setData]);

  const handleAddRound = () => {
    const id1 = `item_${Date.now()}_1`;
    const id2 = `item_${Date.now()}_2`;
    const id3 = `item_${Date.now()}_3`;
    const id4 = `item_${Date.now()}_4`;
    setRounds([
      ...rounds,
      {
        question: "Quel est l'intrus ?",
        items: [
          { id: id1, label: 'Élément A', emoji: '🌸' },
          { id: id2, label: 'Élément B', emoji: '🌼' },
          { id: id3, label: 'Intrus C', emoji: '🍕' },
          { id: id4, label: 'Élément D', emoji: '🌺' }
        ],
        intruderId: id3,
        explanation: 'Explication de la différence...'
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
            <HelpCircle className="w-5 h-5 text-rose-600" />
            Éditeur Cherchez l'Intrus ({rounds.length} énigmes)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Configurez une question, 4 propositions et marquez l'intrus.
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

      <div className="space-y-6">
        {rounds.map((round, rIdx) => (
          <div key={rIdx} className="p-5 bg-slate-50 border border-slate-200 rounded-2xl space-y-4">
            <div className="flex items-center justify-between">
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

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Question / Consigne</label>
              <input
                type="text"
                value={round.question || ''}
                onChange={(e) => {
                  const copy = [...rounds];
                  copy[rIdx].question = e.target.value;
                  setRounds(copy);
                }}
                placeholder="Ex: Trouvez l'intrus parmi ces fleurs !"
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold"
              />
            </div>

            {/* 4 Items with intruder selector */}
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                Propositions (Cliquez sur la coche pour désigner l'INTRUS)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {round.items.map((item, iIdx) => {
                  const isIntruder = round.intruderId === item.id;
                  return (
                    <div
                      key={item.id || iIdx}
                      className={`p-2.5 rounded-xl border flex items-center gap-2 transition-all ${
                        isIntruder
                          ? 'bg-rose-50 border-rose-300 ring-2 ring-rose-400'
                          : 'bg-white border-slate-200'
                      }`}
                    >
                      <input
                        type="text"
                        value={item.emoji || ''}
                        onChange={(e) => {
                          const copy = [...rounds];
                          copy[rIdx].items[iIdx].emoji = e.target.value;
                          setRounds(copy);
                        }}
                        className="w-8 text-center text-sm px-1 py-1 bg-slate-50 border border-slate-200 rounded-lg"
                        placeholder="🐌"
                      />
                      <input
                        type="text"
                        value={item.label}
                        onChange={(e) => {
                          const copy = [...rounds];
                          copy[rIdx].items[iIdx].label = e.target.value;
                          setRounds(copy);
                        }}
                        placeholder="Nom de l'élément"
                        className="flex-1 text-xs font-bold bg-transparent outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const copy = [...rounds];
                          copy[rIdx].intruderId = item.id;
                          setRounds(copy);
                        }}
                        className={`px-2 py-1 rounded-lg text-[10px] font-black cursor-pointer transition-all ${
                          isIntruder
                            ? 'bg-rose-600 text-white shadow-2xs'
                            : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                        }`}
                      >
                        {isIntruder ? '★ INTRUS' : 'Désigner'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Explication de l'anomalie</label>
              <input
                type="text"
                value={round.explanation}
                onChange={(e) => {
                  const copy = [...rounds];
                  copy[rIdx].explanation = e.target.value;
                  setRounds(copy);
                }}
                placeholder="Explication affichée à la validation..."
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium"
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
