import React, { useState, useEffect } from 'react';
import { HelpCircle, Plus, Trash2, Sparkles } from 'lucide-react';

interface WhoAmIRound {
  id: string;
  answer: string;
  emoji: string;
  clues: string[];
  options: string[];
}

interface WhoAmIEditorProps {
  data: any;
  setData: (data: any) => void;
}

const DEFAULT_ROUNDS: WhoAmIRound[] = [
  {
    id: 'who1',
    answer: "L'Escargot",
    emoji: "🐌",
    clues: [
      "Je me déplace très lentement et je laisse une trace brillante derrière moi.",
      "Je transporte ma maison permanente sur mon dos partout où je vais.",
      "Mes yeux sont situés au bout de deux antennes rétractables.",
      "Je raffole de la salade fraîche et des temps pluvieux !"
    ],
    options: ["La Tortue", "L'Escargot", "Le Hérisson", "La Chenille"]
  },
  {
    id: 'who2',
    answer: "La Fraise",
    emoji: "🍓",
    clues: [
      "Je suis d'un rouge écarlate éclatant et je porte un petit chapeau vert feuillu.",
      "Mes petites graines dorées sont à l'extérieur.",
      "On m'adore dans les tartes et avec de la chantilly.",
      "Je suis le fruit préféré de la Gazette !"
    ],
    options: ["La Cerise", "La Fraise", "La Pomme", "La Tomate"]
  }
];

export const WhoAmIEditor: React.FC<WhoAmIEditorProps> = ({ data, setData }) => {
  const [rounds, setRounds] = useState<WhoAmIRound[]>(() => {
    return data?.rounds && Array.isArray(data.rounds) ? data.rounds : DEFAULT_ROUNDS;
  });

  useEffect(() => {
    setData({ rounds });
  }, [rounds, setData]);

  const handleAddRound = () => {
    setRounds([
      ...rounds,
      {
        id: `who_${Date.now()}`,
        answer: '',
        emoji: '❓',
        clues: ['', '', '', ''],
        options: ['', '', '', '']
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
            <HelpCircle className="w-5 h-5 text-amber-600" />
            Éditeur Qui suis-je ? ({rounds.length} énigmes)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Configurez les énigmes avec 4 indices progressifs et 4 choix.
          </p>
        </div>

        <button
          type="button"
          onClick={handleAddRound}
          className="px-3 py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-800 font-bold text-xs rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Ajouter une énigme</span>
        </button>
      </div>

      <div className="space-y-6">
        {rounds.map((round, rIdx) => (
          <div key={round.id || rIdx} className="p-5 bg-slate-50 border border-slate-200 rounded-2xl space-y-4">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-black text-amber-700 bg-amber-100 px-2.5 py-1 rounded-lg">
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

            {/* Answer & Emoji */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="sm:col-span-1">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Émoji</label>
                <input
                  type="text"
                  value={round.emoji}
                  onChange={(e) => {
                    const copy = [...rounds];
                    copy[rIdx].emoji = e.target.value;
                    setRounds(copy);
                  }}
                  className="w-full text-center text-lg px-3 py-1.5 bg-white border border-slate-200 rounded-xl"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Réponse exacte</label>
                <input
                  type="text"
                  value={round.answer}
                  onChange={(e) => {
                    const copy = [...rounds];
                    copy[rIdx].answer = e.target.value;
                    setRounds(copy);
                  }}
                  placeholder="Ex: L'Escargot"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold"
                />
              </div>
            </div>

            {/* 4 Clues */}
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                4 Indices progressifs (du plus mystérieux au plus évident)
              </label>
              <div className="space-y-2">
                {[0, 1, 2, 3].map((cIdx) => (
                  <div key={cIdx} className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-400 w-5">#{cIdx + 1}</span>
                    <input
                      type="text"
                      value={round.clues[cIdx] || ''}
                      onChange={(e) => {
                        const copy = [...rounds];
                        const newClues = [...(copy[rIdx].clues || ['', '', '', ''])];
                        newClues[cIdx] = e.target.value;
                        copy[rIdx].clues = newClues;
                        setRounds(copy);
                      }}
                      placeholder={`Indice ${cIdx + 1}...`}
                      className="flex-1 px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-medium"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* 4 Options */}
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                4 Choix de réponses pour le joueur (incluez la bonne réponse)
              </label>
              <div className="grid grid-cols-2 gap-2">
                {[0, 1, 2, 3].map((oIdx) => (
                  <input
                    key={oIdx}
                    type="text"
                    value={round.options[oIdx] || ''}
                    onChange={(e) => {
                      const copy = [...rounds];
                      const newOpts = [...(copy[rIdx].options || ['', '', '', ''])];
                      newOpts[oIdx] = e.target.value;
                      copy[rIdx].options = newOpts;
                      setRounds(copy);
                    }}
                    placeholder={`Choix ${oIdx + 1}`}
                    className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-medium"
                  />
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
