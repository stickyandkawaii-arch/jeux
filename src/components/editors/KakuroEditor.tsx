import React, { useState, useEffect } from 'react';
import { Grid } from 'lucide-react';

interface KakuroCellData {
  type: 'clue' | 'play' | 'block';
  rightSum?: number;
  downSum?: number;
  solution?: number;
}

interface KakuroEditorProps {
  data: any;
  setData: (data: any) => void;
}

const DEFAULT_GRID: KakuroCellData[][] = [
  [
    { type: 'block' },
    { type: 'clue', downSum: 4 },
    { type: 'clue', downSum: 16 },
    { type: 'block' }
  ],
  [
    { type: 'clue', rightSum: 3 },
    { type: 'play', solution: 1 },
    { type: 'play', solution: 2 },
    { type: 'block' }
  ],
  [
    { type: 'clue', rightSum: 10 },
    { type: 'play', solution: 3 },
    { type: 'play', solution: 7 },
    { type: 'block' }
  ],
  [
    { type: 'block' },
    { type: 'block' },
    { type: 'block' },
    { type: 'block' }
  ]
];

export const KakuroEditor: React.FC<KakuroEditorProps> = ({ data, setData }) => {
  const [grid, setGrid] = useState<KakuroCellData[][]>(() => {
    return data?.grid || DEFAULT_GRID;
  });

  const [selectedCell, setSelectedCell] = useState<[number, number] | null>(null);

  useEffect(() => {
    setData({ grid });
  }, [grid, setData]);

  const updateCell = (r: number, c: number, updates: Partial<KakuroCellData>) => {
    const copy = grid.map(row => [...row]);
    copy[r][c] = { ...copy[r][c], ...updates };
    setGrid(copy);
  };

  const selectedData = selectedCell ? grid[selectedCell[0]]?.[selectedCell[1]] : null;

  return (
    <div className="p-6 bg-white border border-slate-200 rounded-3xl shadow-xs space-y-5">
      <div>
        <h3 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
          <Grid className="w-5 h-5 text-sky-600" />
          Éditeur Kakuro Mots Fléchés Numériques (4x4)
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          Cliquez sur une case pour la configurer en Case Noire, Somme (Indice) ou Case Jouable.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-center gap-6 py-2 select-none">
        {/* Grid Preview */}
        <div className="border-2 border-slate-800 rounded-2xl p-2 bg-slate-900 shadow-md">
          {grid.map((row, rIdx) => (
            <div key={rIdx} className="flex">
              {row.map((cell, cIdx) => {
                const isSelected = selectedCell?.[0] === rIdx && selectedCell?.[1] === cIdx;

                if (cell.type === 'block') {
                  return (
                    <button
                      key={cIdx}
                      type="button"
                      onClick={() => setSelectedCell([rIdx, cIdx])}
                      className={`w-14 h-14 bg-slate-800 border border-slate-700 m-0.5 rounded-lg flex items-center justify-center cursor-pointer ${
                        isSelected ? 'ring-2 ring-sky-400' : ''
                      }`}
                    >
                      <span className="text-slate-600 text-xs">■</span>
                    </button>
                  );
                }

                if (cell.type === 'clue') {
                  return (
                    <button
                      key={cIdx}
                      type="button"
                      onClick={() => setSelectedCell([rIdx, cIdx])}
                      className={`w-14 h-14 bg-slate-700 border border-slate-600 m-0.5 rounded-lg relative overflow-hidden cursor-pointer ${
                        isSelected ? 'ring-2 ring-sky-400' : ''
                      }`}
                    >
                      <div className="absolute inset-0 border-t border-slate-500 origin-top-left -rotate-45 scale-150" />
                      {cell.downSum && (
                        <span className="absolute bottom-1 left-1 text-[10px] font-black text-amber-300">
                          {cell.downSum}
                        </span>
                      )}
                      {cell.rightSum && (
                        <span className="absolute top-1 right-1 text-[10px] font-black text-sky-300">
                          {cell.rightSum}
                        </span>
                      )}
                    </button>
                  );
                }

                return (
                  <button
                    key={cIdx}
                    type="button"
                    onClick={() => setSelectedCell([rIdx, cIdx])}
                    className={`w-14 h-14 bg-white border border-slate-300 m-0.5 rounded-lg flex items-center justify-center text-lg font-black text-slate-800 cursor-pointer ${
                      isSelected ? 'ring-2 ring-sky-400' : ''
                    }`}
                  >
                    {cell.solution || '·'}
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        {/* Selected Cell Panel */}
        {selectedCell && selectedData && (
          <div className="w-full sm:w-64 p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
            <span className="text-xs font-black text-slate-700">
              Case sélectionnée ({selectedCell[0] + 1}, {selectedCell[1] + 1})
            </span>

            {/* Type selector */}
            <div className="grid grid-cols-3 gap-1">
              {(['play', 'clue', 'block'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => updateCell(selectedCell[0], selectedCell[1], { type: t })}
                  className={`py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-all ${
                    selectedData.type === t ? 'bg-sky-500 text-white shadow-2xs' : 'bg-white border text-slate-600'
                  }`}
                >
                  {t === 'play' ? 'Jouable' : t === 'clue' ? 'Indice' : 'Bloquée'}
                </button>
              ))}
            </div>

            {selectedData.type === 'play' && (
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Chiffre Solution (1-9)</label>
                <input
                  type="number"
                  min="1"
                  max="9"
                  value={selectedData.solution || 1}
                  onChange={(e) =>
                    updateCell(selectedCell[0], selectedCell[1], { solution: parseInt(e.target.value) || 1 })
                  }
                  className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold"
                />
              </div>
            )}

            {selectedData.type === 'clue' && (
              <div className="space-y-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-0.5">Somme vers la droite →</label>
                  <input
                    type="number"
                    value={selectedData.rightSum || ''}
                    onChange={(e) =>
                      updateCell(selectedCell[0], selectedCell[1], {
                        rightSum: parseInt(e.target.value) || undefined
                      })
                    }
                    placeholder="ex: 10"
                    className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-0.5">Somme vers le bas ↓</label>
                  <input
                    type="number"
                    value={selectedData.downSum || ''}
                    onChange={(e) =>
                      updateCell(selectedCell[0], selectedCell[1], {
                        downSum: parseInt(e.target.value) || undefined
                      })
                    }
                    placeholder="ex: 16"
                    className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold"
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
