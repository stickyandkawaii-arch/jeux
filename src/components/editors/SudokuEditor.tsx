import React, { useState, useEffect } from 'react';
import { Grid, Sparkles, RotateCcw } from 'lucide-react';

interface SudokuEditorProps {
  data: any;
  setData: (data: any) => void;
}

const PRESET_4X4 = {
  initialGrid: [
    [1, 0, 0, 4],
    [0, 4, 1, 0],
    [0, 1, 4, 0],
    [4, 0, 0, 1]
  ],
  solution: [
    [1, 2, 3, 4],
    [3, 4, 1, 2],
    [2, 1, 4, 3],
    [4, 3, 2, 1]
  ]
};

export const SudokuEditor: React.FC<SudokuEditorProps> = ({ data, setData }) => {
  const [size, setSize] = useState<number>(() => {
    return data?.solution?.length || 4;
  });

  const [initialGrid, setInitialGrid] = useState<number[][]>(() => {
    return data?.initialGrid || PRESET_4X4.initialGrid;
  });

  const [solution, setSolution] = useState<number[][]>(() => {
    return data?.solution || PRESET_4X4.solution;
  });

  const [editMode, setEditMode] = useState<'initial' | 'solution'>('initial');

  useEffect(() => {
    setData({
      initialGrid,
      solution
    });
  }, [initialGrid, solution, setData]);

  const handleCellChange = (r: number, c: number, val: number) => {
    if (editMode === 'initial') {
      const copy = initialGrid.map(row => [...row]);
      copy[r][c] = val;
      setInitialGrid(copy);
      // Also update solution if empty
      if (val > 0 && solution[r][c] === 0) {
        const solCopy = solution.map(row => [...row]);
        solCopy[r][c] = val;
        setSolution(solCopy);
      }
    } else {
      const copy = solution.map(row => [...row]);
      copy[r][c] = val;
      setSolution(copy);
    }
  };

  const currentGrid = editMode === 'initial' ? initialGrid : solution;

  return (
    <div className="p-6 bg-white border border-slate-200 rounded-3xl shadow-xs space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
            <Grid className="w-5 h-5 text-sky-600" />
            Éditeur Manuel de Sudoku
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Définissez la grille de départ (indices visibles) et la solution complète.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setEditMode('initial')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              editMode === 'initial'
                ? 'bg-sky-500 text-white shadow-2xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Indices de départ
          </button>
          <button
            type="button"
            onClick={() => setEditMode('solution')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              editMode === 'solution'
                ? 'bg-purple-600 text-white shadow-2xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Solution complète
          </button>
        </div>
      </div>

      <div className="flex flex-col items-center gap-4">
        <div className="inline-block border-2 border-slate-800 rounded-xl overflow-hidden shadow-xs bg-white p-1">
          {currentGrid.map((row, rIdx) => (
            <div key={rIdx} className="flex">
              {row.map((cellVal, cIdx) => {
                const isThickRight = (cIdx + 1) % (size === 4 ? 2 : 3) === 0 && cIdx + 1 < size;
                const isThickBottom = (rIdx + 1) % (size === 4 ? 2 : 3) === 0 && rIdx + 1 < size;

                return (
                  <input
                    key={cIdx}
                    type="number"
                    min="0"
                    max={size}
                    value={cellVal === 0 ? '' : cellVal}
                    onChange={(e) => {
                      const v = parseInt(e.target.value) || 0;
                      if (v >= 0 && v <= size) {
                        handleCellChange(rIdx, cIdx, v);
                      }
                    }}
                    className={`w-12 h-12 text-center text-base font-black border border-slate-200 focus:bg-sky-50 focus:outline-none ${
                      isThickRight ? 'border-r-2 border-r-slate-800' : ''
                    } ${
                      isThickBottom ? 'border-b-2 border-b-slate-800' : ''
                    } ${
                      editMode === 'initial' && cellVal > 0 ? 'bg-sky-50 text-sky-800' : 'text-slate-800'
                    }`}
                  />
                );
              })}
            </div>
          ))}
        </div>

        <p className="text-[11px] text-slate-400 text-center font-medium">
          Astuce : Laissez vide ou tapez 0 pour une case vide. Cliquez sur "Solution complète" pour spécifier les chiffres attendus.
        </p>
      </div>
    </div>
  );
};
