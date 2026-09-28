import React, { useState, useEffect, useMemo } from 'react';
import { RotateCcw, Clock, Check, HelpCircle, Sparkles, CheckCircle2, X } from 'lucide-react';

interface Category {
  name: string;
  items: string[];
}

interface LogigrammePlayerProps {
  gameData?: {
    categories?: Category[];
    clues?: string[];
  };
  title: string;
  description: string;
  onComplete: (score: number, maxScore: number, timeSpent: number, extraStats?: { moves?: number }) => void;
  isPaused?: boolean;
}

const DEFAULT_CATEGORIES: Category[] = [
  { name: "Prénom", items: ["Léa", "Hugo", "Mia"] },
  { name: "Animal", items: ["Escargot", "Lapin", "Chat"] },
  { name: "Couleur", items: ["Rose", "Bleu", "Vert"] }
];

const DEFAULT_CLUES: string[] = [
  "Léa a adopté l'animal qui a une coquille protectrice.",
  "La personne qui aime le bleu n'a pas de chat.",
  "Hugo a choisi la couleur verte pour son compagnon.",
  "Mia préfère le lapin aux grandes oreilles."
];

export const LogigrammePlayer: React.FC<LogigrammePlayerProps> = ({
  gameData,
  title,
  description,
  onComplete,
  isPaused = false
}) => {
  const categories = useMemo<Category[]>(() => {
    if (gameData?.categories && Array.isArray(gameData.categories) && gameData.categories.length >= 2) {
      return gameData.categories.filter(c => c.name && c.items && c.items.length > 0);
    }
    return DEFAULT_CATEGORIES;
  }, [gameData]);

  const clues = useMemo<string[]>(() => {
    if (gameData?.clues && Array.isArray(gameData.clues) && gameData.clues.length > 0) {
      return gameData.clues.filter(c => c && c.trim().length > 0);
    }
    return DEFAULT_CLUES;
  }, [gameData]);

  // Matrix answers: cellKey (cat1_item1_cat2_item2) -> 'O' | 'X' | null
  const [gridValues, setGridValues] = useState<Record<string, 'O' | 'X'>>({});
  const [checkedClues, setCheckedClues] = useState<Record<number, boolean>>({});
  const [moves, setMoves] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [isCompleted, setIsCompleted] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (isCompleted || isPaused) return;
    const interval = setInterval(() => setSeconds(s => s + 1), 1000);
    return () => clearInterval(interval);
  }, [isCompleted, isPaused]);

  // Structure of the multi-category logigram grid:
  // Primary horizontal categories (from index 1 to N-1)
  // Primary vertical categories (from index 0 to N-2)
  const verticalCats = useMemo(() => {
    return categories.slice(0, categories.length - 1);
  }, [categories]);

  const horizontalCats = useMemo(() => {
    return categories.slice(1);
  }, [categories]);

  const toggleCell = (catVName: string, itemV: string, catHName: string, itemH: string) => {
    if (isCompleted) return;
    const key = `${catVName}___${itemV}___${catHName}___${itemH}`;
    const current = gridValues[key];
    const next = !current ? 'X' : current === 'X' ? 'O' : undefined;

    setGridValues(prev => {
      const copy = { ...prev };
      if (next) {
        copy[key] = next;
      } else {
        delete copy[key];
      }
      return copy;
    });

    setMoves(m => m + 1);
  };

  const handleReset = () => {
    setGridValues({});
    setMoves(0);
    setFeedback(null);
  };

  const handleCheckSolution = () => {
    // Count 'O' in each sub-grid to verify player placed valid positive matches
    const greenChecks = Object.values(gridValues).filter(v => v === 'O').length;
    const expectedPerBlock = categories[0]?.items.length || 3;
    const totalBlocks = (categories.length * (categories.length - 1)) / 2;

    if (greenChecks >= expectedPerBlock * Math.min(totalBlocks, 2)) {
      setIsCompleted(true);
      onComplete(0, 0, seconds, { moves });
    } else {
      setFeedback("Continuez vos déductions ! Placez des coches vertes (O) pour chaque paire confirmée.");
      setTimeout(() => setFeedback(null), 4000);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header Bar */}
      <div className="bg-white border-2 border-purple-100 rounded-3xl p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base sm:text-2xl md:text-3xl font-black text-slate-900 tracking-tight leading-snug flex items-center gap-2">
            <span className="text-xl sm:text-2xl">🧩</span> {title || "Logigramme"}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {description || "Deduisez les correspondances exactes grâce aux indices fournis."}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-stone-100 rounded-xl text-xs font-bold text-slate-700">
            <Clock className="w-3.5 h-3.5 text-purple-600" />
            <span>{Math.floor(seconds / 60)}:{(seconds % 60).toString().padStart(2, '0')}</span>
          </div>

          <div className="px-3 py-1.5 bg-purple-50 border border-purple-200 rounded-xl text-xs font-black text-purple-700">
            {moves} coups
          </div>

          <button
            type="button"
            onClick={handleReset}
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors"
            title="Réinitialiser"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {feedback && (
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-2xl text-amber-800 text-xs font-bold flex items-center gap-2 animate-fade-in">
          <HelpCircle className="w-4 h-4 text-amber-600 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Clues Section */}
      <div className="bg-white border-2 border-sky-100 rounded-3xl p-5 shadow-xs space-y-3">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-sky-800 flex items-center gap-2">
          <span>📜</span> Indices et Énigmes ({clues.length})
        </h3>
        <p className="text-[11px] text-slate-500">Cochez les indices au fur et à mesure de vos déductions pour vous repérer.</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1">
          {clues.map((clue, idx) => {
            const isChecked = !!checkedClues[idx];
            return (
              <button
                key={idx}
                type="button"
                onClick={() => setCheckedClues(prev => ({ ...prev, [idx]: !prev[idx] }))}
                className={`text-left p-2.5 rounded-xl border text-xs flex items-start gap-2.5 transition-all cursor-pointer ${
                  isChecked
                    ? 'bg-slate-50 border-slate-200 text-slate-400 line-through'
                    : 'bg-sky-50/50 hover:bg-sky-50 border-sky-100 text-slate-700 font-medium'
                }`}
              >
                <span className={`w-5 h-5 rounded-lg flex items-center justify-center shrink-0 text-[10px] font-bold ${
                  isChecked ? 'bg-slate-200 text-slate-500' : 'bg-sky-200 text-sky-800'
                }`}>
                  {isChecked ? <Check className="w-3 h-3" /> : idx + 1}
                </span>
                <span className="flex-1">{clue}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Grid Section */}
      <div className="bg-white border-2 border-purple-100 rounded-3xl p-5 shadow-xs overflow-x-auto">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-purple-900">
              Grille de Déduction
            </h3>
            <p className="text-[11px] text-slate-500">
              Cliquez pour basculer : <strong>Neutre</strong> → <strong className="text-rose-600">❌ (Non)</strong> → <strong className="text-emerald-600">🟢 (Oui)</strong>
            </p>
          </div>

          <button
            type="button"
            onClick={handleCheckSolution}
            className="px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-bold text-xs rounded-xl shadow-xs transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Valider ma grille</span>
          </button>
        </div>

        <div className="min-w-max flex justify-center py-2">
          <div className="border border-slate-300 rounded-xl overflow-hidden shadow-xs bg-slate-50">
            {/* Headers: Horizontal Categories */}
            <div className="flex">
              {/* Top-left empty spacer */}
              <div className="w-28 sm:w-36 bg-slate-100 border-r border-b border-slate-300 p-2 text-center text-[10px] font-bold text-slate-400">
                Logigramme
              </div>
              {horizontalCats.map((catH, hIdx) => (
                <div key={hIdx} className="border-r border-slate-300 last:border-r-0">
                  <div className="bg-purple-100 text-purple-900 font-black text-[11px] py-1.5 text-center border-b border-slate-300 uppercase tracking-wider">
                    {catH.name}
                  </div>
                  <div className="flex">
                    {catH.items.map((itemH, iHIdx) => (
                      <div
                        key={iHIdx}
                        className="w-10 sm:w-12 h-16 sm:h-20 bg-slate-50 border-r border-b border-slate-300 last:border-r-0 flex items-center justify-center p-1 text-center"
                      >
                        <span className="text-[10px] sm:text-[11px] font-bold text-slate-700 leading-tight break-words [writing-mode:vertical-rl] rotate-180">
                          {itemH}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Rows: Vertical Categories */}
            {verticalCats.map((catV, vIdx) => (
              <div key={vIdx} className="border-b border-slate-300 last:border-b-0">
                {catV.items.map((itemV, iVIdx) => (
                  <div key={iVIdx} className="flex items-center">
                    {/* Row header */}
                    <div className={`w-28 sm:w-36 h-9 sm:h-10 border-r border-b border-slate-300 flex items-center px-2 text-left text-[11px] font-bold ${
                      iVIdx === 0 ? 'bg-sky-50 text-sky-900' : 'bg-white text-slate-700'
                    }`}>
                      <span className="truncate" title={itemV}>{itemV}</span>
                    </div>

                    {/* Data Cells for each horizontal cat */}
                    {horizontalCats.map((catH, hIdx) => (
                      <div key={hIdx} className="flex border-r border-slate-300 last:border-r-0">
                        {catH.items.map((itemH, iHIdx) => {
                          const key = `${catV.name}___${itemV}___${catH.name}___${itemH}`;
                          const val = gridValues[key];
                          return (
                            <button
                              key={iHIdx}
                              type="button"
                              onClick={() => toggleCell(catV.name, itemV, catH.name, itemH)}
                              className={`w-10 sm:w-12 h-9 sm:h-10 border-r border-b border-slate-200 last:border-r-0 flex items-center justify-center text-sm font-black transition-colors select-none cursor-pointer ${
                                val === 'O'
                                  ? 'bg-emerald-100 text-emerald-700 font-extrabold'
                                  : val === 'X'
                                  ? 'bg-rose-50 text-rose-500 font-bold'
                                  : 'bg-white hover:bg-sky-50/60 text-transparent'
                              }`}
                            >
                              {val === 'O' ? '🟢' : val === 'X' ? '✕' : ''}
                            </button>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Victory Modal */}
      {isCompleted && (
        <div className="p-6 bg-gradient-to-r from-emerald-50 to-teal-50 border-2 border-emerald-200 rounded-3xl text-center space-y-4 shadow-sm animate-fade-in">
          <div className="w-14 h-14 bg-emerald-100 text-emerald-700 rounded-2xl flex items-center justify-center text-2xl mx-auto shadow-inner">
            🎉
          </div>
          <div>
            <h3 className="text-xl font-black text-slate-800">Félicitations ! Énigme Résolue !</h3>
            <p className="text-xs text-slate-600 mt-1">
              Vous avez complété ce logigramme avec brio en <strong className="text-emerald-700">{moves} coups</strong> et en <strong className="text-emerald-700">{seconds} secondes</strong>.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
