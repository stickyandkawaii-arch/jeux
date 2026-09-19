import React, { useState, useEffect } from 'react';
import { Grid, RotateCcw } from 'lucide-react';

interface SlitherlinkEditorProps {
  data: any;
  setData: (data: any) => void;
}

const DEFAULT_CLUES = [
  [3, null, 2, null],
  [null, 3, null, 2],
  [2, null, 3, null],
  [null, 2, null, 3]
];

export const SlitherlinkEditor: React.FC<SlitherlinkEditorProps> = ({ data, setData }) => {
  const [clues, setClues] = useState<(number | null)[][]>(() => {
    return data?.clues || DEFAULT_CLUES;
  });

  useEffect(() => {
    setData({
      clues
    });
  }, [clues, setData]);

  const cycleCell = (r: number, c: number) => {
    const copy = clues.map(row => [...row]);
    const current = copy[r][c];
    if (current === null) copy[r][c] = 0;
    else if (current === 0) copy[r][c] = 1;
    else if (current === 1) copy[r][c] = 2;
    else if (current === 2) copy[r][c] = 3;
    else copy[r][c] = null;
    setClues(copy);
  };

  return (
    <div className="p-6 bg-white border border-slate-200 rounded-3xl shadow-xs space-y-5">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
            <Grid className="w-5 h-5 text-purple-600" />
            Éditeur Slitherlink (4x4)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Cliquez sur les cases pour définir le nombre de segments entourant la case (0, 1, 2, 3 ou vide).
          </p>
        </div>

        <button
          type="button"
          onClick={() => setClues(Array.from({ length: 4 }, () => Array(4).fill(null)))}
          className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Effacer</span>
        </button>
      </div>

      <div className="flex justify-center select-none py-2">
        <div className="border-2 border-slate-700 rounded-2xl p-4 bg-slate-50 shadow-inner">
          {clues.map((row, rIdx) => (
            <div key={rIdx} className="flex">
              {row.map((val, cIdx) => (
                <button
                  key={cIdx}
                  type="button"
                  onClick={() => cycleCell(rIdx, cIdx)}
                  className={`w-14 h-14 border border-dashed border-slate-300 flex items-center justify-center text-xl font-black transition-colors cursor-pointer ${
                    val !== null
                      ? 'bg-purple-100 text-purple-900 border-solid border-purple-400'
                      : 'bg-white hover:bg-slate-100 text-slate-300'
                  }`}
                >
                  {val !== null ? val : '·'}
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
