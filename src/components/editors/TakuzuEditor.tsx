import React, { useState, useEffect } from 'react';
import { Grid, RotateCcw } from 'lucide-react';

interface TakuzuEditorProps {
  data: any;
  setData: (data: any) => void;
}

const DEFAULT_INITIAL = [
  [null, 0, null, null, 1, null],
  [null, null, 1, null, 1, null],
  [1, null, null, 0, null, 0],
  [null, 1, null, null, null, null],
  [0, null, 0, null, 1, null],
  [null, null, null, 1, null, 1]
];

export const TakuzuEditor: React.FC<TakuzuEditorProps> = ({ data, setData }) => {
  const [size] = useState(6);
  const [theme, setTheme] = useState<'numbers' | 'symbols'>(data?.theme || 'numbers');
  const [initialGrid, setInitialGrid] = useState<(number | null)[][]>(() => {
    return data?.initialGrid || DEFAULT_INITIAL;
  });

  useEffect(() => {
    setData({
      gridSize: size,
      theme,
      initialGrid
    });
  }, [size, theme, initialGrid, setData]);

  const cycleCell = (r: number, c: number) => {
    const copy = initialGrid.map(row => [...row]);
    const curr = copy[r][c];
    if (curr === null) copy[r][c] = 0;
    else if (curr === 0) copy[r][c] = 1;
    else copy[r][c] = null;
    setInitialGrid(copy);
  };

  return (
    <div className="p-6 bg-white border border-slate-200 rounded-3xl shadow-xs space-y-5">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
            <Grid className="w-5 h-5 text-sky-600" />
            Éditeur Takuzu Binaire (6x6)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Cliquez sur les cases pour alterner : Vide → 0 → 1 → Vide.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTheme(theme === 'numbers' ? 'symbols' : 'numbers')}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-colors cursor-pointer"
          >
            Thème : {theme === 'numbers' ? 'Chiffres (0/1)' : 'Symboles (☀️/🌙)'}
          </button>
        </div>
      </div>

      <div className="flex justify-center select-none py-2">
        <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl shadow-inner">
          {initialGrid.map((row, rIdx) => (
            <div key={rIdx} className="flex">
              {row.map((val, cIdx) => (
                <button
                  key={cIdx}
                  type="button"
                  onClick={() => cycleCell(rIdx, cIdx)}
                  className={`w-12 h-12 m-0.5 rounded-xl border flex items-center justify-center text-lg font-black transition-all cursor-pointer ${
                    val === 0
                      ? 'bg-sky-100 border-sky-300 text-sky-800'
                      : val === 1
                      ? 'bg-amber-100 border-amber-300 text-amber-800'
                      : 'bg-white border-slate-200 hover:bg-slate-100 text-slate-300'
                  }`}
                >
                  {val === 0
                    ? (theme === 'symbols' ? '☀️' : '0')
                    : val === 1
                    ? (theme === 'symbols' ? '🌙' : '1')
                    : '·'}
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
