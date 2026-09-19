import React, { useState, useEffect } from 'react';
import { Grid, Sparkles, Check } from 'lucide-react';

interface HitoriEditorProps {
  data: any;
  setData: (data: any) => void;
}

const DEFAULT_HITORI_GRID = [
  [2, 2, 1, 5, 3],
  [2, 3, 1, 4, 5],
  [1, 1, 1, 3, 5],
  [1, 3, 4, 5, 2],
  [4, 5, 5, 4, 1]
];

const DEFAULT_BLACKOUT_SOLUTION = [
  [1, 0, 0, 0, 0],
  [0, 0, 1, 0, 0],
  [0, 1, 0, 0, 1],
  [0, 0, 0, 0, 0],
  [0, 1, 0, 1, 0]
];

export const HitoriEditor: React.FC<HitoriEditorProps> = ({ data, setData }) => {
  const [grid, setGrid] = useState<number[][]>(() => {
    return data?.grid || DEFAULT_HITORI_GRID;
  });

  const [solution, setSolution] = useState<number[][]>(() => {
    return data?.solution || DEFAULT_BLACKOUT_SOLUTION;
  });

  const [mode, setMode] = useState<'numbers' | 'solution'>('numbers');

  useEffect(() => {
    setData({
      grid,
      solution
    });
  }, [grid, solution, setData]);

  const handleNumberChange = (r: number, c: number, val: number) => {
    const copy = grid.map(row => [...row]);
    copy[r][c] = val;
    setGrid(copy);
  };

  const toggleSolutionCell = (r: number, c: number) => {
    const copy = solution.map(row => [...row]);
    copy[r][c] = copy[r][c] === 1 ? 0 : 1;
    setSolution(copy);
  };

  return (
    <div className="p-6 bg-white border border-slate-200 rounded-3xl shadow-xs space-y-5">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h3 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
            <Grid className="w-5 h-5 text-purple-600" />
            Éditeur Hitori (5x5)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Saisissez les chiffres de la grille puis définissez les cases qui doivent être noircies.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMode('numbers')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              mode === 'numbers' ? 'bg-purple-600 text-white' : 'bg-slate-100 text-slate-600'
            }`}
          >
            Chiffres
          </button>
          <button
            type="button"
            onClick={() => setMode('solution')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              mode === 'solution' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'
            }`}
          >
            Cases Noires Solution
          </button>
        </div>
      </div>

      <div className="flex justify-center select-none py-2">
        <div className="border border-slate-300 rounded-xl overflow-hidden shadow-xs">
          {grid.map((row, rIdx) => (
            <div key={rIdx} className="flex">
              {row.map((val, cIdx) => {
                const isBlackedOut = solution[rIdx]?.[cIdx] === 1;

                if (mode === 'numbers') {
                  return (
                    <input
                      key={cIdx}
                      type="number"
                      min="1"
                      max="9"
                      value={val}
                      onChange={(e) => handleNumberChange(rIdx, cIdx, parseInt(e.target.value) || 1)}
                      className="w-12 h-12 text-center text-base font-black border border-slate-200 focus:bg-purple-50 outline-none"
                    />
                  );
                }

                return (
                  <button
                    key={cIdx}
                    type="button"
                    onClick={() => toggleSolutionCell(rIdx, cIdx)}
                    className={`w-12 h-12 text-center text-base font-black border border-slate-200 transition-colors cursor-pointer ${
                      isBlackedOut ? 'bg-slate-900 text-white' : 'bg-white text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    {val}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <p className="text-center text-[11px] text-slate-400">
        {mode === 'numbers'
          ? 'Mode saisie : modifiez les chiffres de 1 à 5.'
          : 'Mode solution : cliquez sur une case pour la marquer comme case à noircir.'}
      </p>
    </div>
  );
};
