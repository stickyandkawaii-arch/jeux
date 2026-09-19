import React, { useState, useEffect } from 'react';
import { Grid } from 'lucide-react';

interface FutoshikiEditorProps {
  data: any;
  setData: (data: any) => void;
}

const DEFAULT_INITIAL_4X4 = [
  [0, 0, 4, 0],
  [0, 0, 0, 1],
  [0, 2, 0, 0],
  [0, 0, 0, 0]
];

const DEFAULT_SOLUTION_4X4 = [
  [2, 1, 4, 3],
  [4, 3, 2, 1],
  [1, 2, 3, 4],
  [3, 4, 1, 2]
];

const HORIZONTAL_INEQUALITIES = [
  ['>', null, null],
  ['>', null, '>'],
  ['<', null, '<'],
  ['<', null, null]
];

const VERTICAL_INEQUALITIES = [
  ['v', 'v', '^', '^'],
  ['^', '^', 'v', 'v'],
  ['v', 'v', '^', '^']
];

export const FutoshikiEditor: React.FC<FutoshikiEditorProps> = ({ data, setData }) => {
  const [initialGrid, setInitialGrid] = useState<number[][]>(() => {
    return data?.initialGrid || DEFAULT_INITIAL_4X4;
  });

  const [solution, setSolution] = useState<number[][]>(() => {
    return data?.solution || DEFAULT_SOLUTION_4X4;
  });

  const [hIneq, setHIneq] = useState<(string | null)[][]>(() => {
    return data?.horizontalInequalities || HORIZONTAL_INEQUALITIES;
  });

  const [vIneq, setVIneq] = useState<(string | null)[][]>(() => {
    return data?.verticalInequalities || VERTICAL_INEQUALITIES;
  });

  useEffect(() => {
    setData({
      initialGrid,
      solution,
      horizontalInequalities: hIneq,
      verticalInequalities: vIneq
    });
  }, [initialGrid, solution, hIneq, vIneq, setData]);

  const toggleHIneq = (r: number, c: number) => {
    const copy = hIneq.map(row => [...row]);
    const current = copy[r][c];
    copy[r][c] = current === '>' ? '<' : current === '<' ? null : '>';
    setHIneq(copy);
  };

  const toggleVIneq = (r: number, c: number) => {
    const copy = vIneq.map(row => [...row]);
    const current = copy[r][c];
    copy[r][c] = current === 'v' ? '^' : current === '^' ? null : 'v';
    setVIneq(copy);
  };

  return (
    <div className="p-6 bg-white border border-slate-200 rounded-3xl shadow-xs space-y-5">
      <div>
        <h3 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
          <Grid className="w-5 h-5 text-purple-600" />
          Éditeur Futoshiki (4x4)
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          Saisissez les chiffres de départ (0 = case vide) et cliquez entre les cases pour alterner les signes &gt; et &lt;.
        </p>
      </div>

      <div className="flex justify-center select-none py-2">
        <div className="p-4 bg-purple-50/50 border border-purple-200 rounded-2xl">
          {initialGrid.map((row, rIdx) => (
            <React.Fragment key={rIdx}>
              {/* Row with cells and horizontal inequalities */}
              <div className="flex items-center">
                {row.map((val, cIdx) => (
                  <React.Fragment key={cIdx}>
                    <input
                      type="number"
                      min="0"
                      max="4"
                      value={val === 0 ? '' : val}
                      onChange={(e) => {
                        const copy = initialGrid.map(r => [...r]);
                        copy[rIdx][cIdx] = parseInt(e.target.value) || 0;
                        setInitialGrid(copy);
                      }}
                      placeholder="·"
                      className="w-12 h-12 text-center text-lg font-black bg-white border border-purple-200 rounded-xl shadow-2xs focus:ring-2 focus:ring-purple-400"
                    />

                    {/* Horizontal sign between cIdx and cIdx+1 */}
                    {cIdx < 3 && (
                      <button
                        type="button"
                        onClick={() => toggleHIneq(rIdx, cIdx)}
                        className="w-6 h-12 flex items-center justify-center font-black text-sm text-purple-700 hover:bg-purple-100 rounded-md transition-colors cursor-pointer"
                      >
                        {hIneq[rIdx]?.[cIdx] || '·'}
                      </button>
                    )}
                  </React.Fragment>
                ))}
              </div>

              {/* Vertical signs row between rIdx and rIdx+1 */}
              {rIdx < 3 && (
                <div className="flex items-center my-1">
                  {row.map((_, cIdx) => (
                    <React.Fragment key={cIdx}>
                      <button
                        type="button"
                        onClick={() => toggleVIneq(rIdx, cIdx)}
                        className="w-12 h-6 flex items-center justify-center font-black text-xs text-purple-700 hover:bg-purple-100 rounded-md transition-colors cursor-pointer"
                      >
                        {vIneq[rIdx]?.[cIdx] === 'v' ? '▼' : vIneq[rIdx]?.[cIdx] === '^' ? '▲' : '·'}
                      </button>
                      {cIdx < 3 && <div className="w-6 h-6" />}
                    </React.Fragment>
                  ))}
                </div>
              )}
            </React.Fragment>
          ))}
        </div>
      </div>
    </div>
  );
};
