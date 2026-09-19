import React, { useState, useEffect } from 'react';
import { Compass, RotateCcw } from 'lucide-react';

interface BattleshipEditorProps {
  data: any;
  setData: (data: any) => void;
}

const DEFAULT_SOLUTION_6X6 = [
  [0, 1, 1, 1, 0, 0],
  [0, 0, 0, 0, 0, 0],
  [1, 0, 0, 0, 1, 0],
  [1, 0, 0, 0, 0, 0],
  [0, 0, 1, 0, 0, 0],
  [0, 0, 0, 0, 0, 0]
];

export const BattleshipEditor: React.FC<BattleshipEditorProps> = ({ data, setData }) => {
  const [size] = useState(6);
  const [solution, setSolution] = useState<number[][]>(() => {
    return data?.solution || DEFAULT_SOLUTION_6X6;
  });

  // Calculate rowCounts and colCounts
  const rowCounts = solution.map(row => row.filter(c => c === 1).length);
  const colCounts = Array.from({ length: size }, (_, c) =>
    solution.map(row => row[c]).filter(v => v === 1).length
  );

  useEffect(() => {
    setData({
      solution,
      rowCounts,
      colCounts
    });
  }, [solution, setData]);

  const toggleCell = (r: number, c: number) => {
    const copy = solution.map(row => [...row]);
    copy[r][c] = copy[r][c] === 1 ? 0 : 1;
    setSolution(copy);
  };

  const handleClear = () => {
    setSolution(Array.from({ length: size }, () => Array(size).fill(0)));
  };

  return (
    <div className="p-6 bg-white border border-slate-200 rounded-3xl shadow-xs space-y-5">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
            <Compass className="w-5 h-5 text-sky-600" />
            Éditeur Bataille Navale Solo (6x6)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Placez les navires (cases bleues). Les totaux par ligne et colonne se calculent automatiquement.
          </p>
        </div>

        <button
          type="button"
          onClick={handleClear}
          className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Effacer</span>
        </button>
      </div>

      <div className="flex justify-center select-none py-2">
        <div className="inline-block border border-slate-300 rounded-2xl p-4 bg-slate-50 shadow-inner">
          {/* Top Col Counts */}
          <div className="flex">
            <div className="w-10 h-8" />
            {colCounts.map((count, cIdx) => (
              <div key={cIdx} className="w-12 h-8 flex items-center justify-center font-black text-sm text-sky-700">
                {count}
              </div>
            ))}
          </div>

          {/* Rows */}
          {solution.map((row, rIdx) => (
            <div key={rIdx} className="flex items-center">
              {/* Row count on left */}
              <div className="w-10 h-12 flex items-center justify-center font-black text-sm text-sky-700">
                {rowCounts[rIdx]}
              </div>

              {/* Grid cells */}
              {row.map((val, cIdx) => (
                <button
                  key={cIdx}
                  type="button"
                  onClick={() => toggleCell(rIdx, cIdx)}
                  className={`w-12 h-12 border border-slate-300 flex items-center justify-center text-lg font-black transition-colors cursor-pointer ${
                    val === 1
                      ? 'bg-sky-500 text-white shadow-inner'
                      : 'bg-white hover:bg-sky-50 text-transparent'
                  }`}
                >
                  {val === 1 ? '⛵' : ''}
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
