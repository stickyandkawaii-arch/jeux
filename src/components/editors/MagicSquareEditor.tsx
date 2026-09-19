import React, { useState, useEffect } from 'react';
import { Calculator, Sparkles } from 'lucide-react';

interface MagicSquareEditorProps {
  data: any;
  setData: (data: any) => void;
}

const DEFAULT_INITIAL = [
  [8, 0, 0],
  [0, 5, 0],
  [4, 0, 2]
];

export const MagicSquareEditor: React.FC<MagicSquareEditorProps> = ({ data, setData }) => {
  const [targetSum, setTargetSum] = useState<number>(data?.targetSum || 15);
  const [initialGrid, setInitialGrid] = useState<number[][]>(() => {
    return data?.initialGrid || DEFAULT_INITIAL;
  });

  useEffect(() => {
    setData({
      initialGrid,
      targetSum
    });
  }, [initialGrid, targetSum, setData]);

  const handleCellChange = (r: number, c: number, val: number) => {
    const copy = initialGrid.map(row => [...row]);
    copy[r][c] = val;
    setInitialGrid(copy);
  };

  return (
    <div className="p-6 bg-white border border-slate-200 rounded-3xl shadow-xs space-y-5">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
            <Calculator className="w-5 h-5 text-amber-600" />
            Éditeur Carré Magique (3x3)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Définissez la somme cible et les chiffres pré-remplis de départ (0 = case vide à trouver).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs font-bold text-slate-700">Somme Cible :</label>
          <input
            type="number"
            value={targetSum}
            onChange={(e) => setTargetSum(parseInt(e.target.value) || 15)}
            className="w-16 px-2 py-1 bg-amber-50 border border-amber-200 rounded-xl text-center text-sm font-black text-amber-800"
          />
        </div>
      </div>

      <div className="flex justify-center py-4">
        <div className="border-2 border-amber-400 rounded-2xl p-2 bg-amber-50/50 shadow-inner">
          {initialGrid.map((row, rIdx) => (
            <div key={rIdx} className="flex">
              {row.map((cellVal, cIdx) => (
                <div key={cIdx} className="p-1">
                  <input
                    type="number"
                    min="0"
                    max="9"
                    value={cellVal === 0 ? '' : cellVal}
                    onChange={(e) => {
                      const v = parseInt(e.target.value) || 0;
                      if (v >= 0 && v <= 9) {
                        handleCellChange(rIdx, cIdx, v);
                      }
                    }}
                    placeholder="?"
                    className={`w-14 h-14 text-center text-xl font-black rounded-xl border-2 transition-all outline-none ${
                      cellVal > 0
                        ? 'bg-amber-200 border-amber-400 text-amber-900 shadow-2xs'
                        : 'bg-white border-dashed border-amber-300 text-slate-400 focus:border-amber-500'
                    }`}
                  />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
      <p className="text-center text-[11px] text-slate-400 font-medium">
        Laissez une case vide ou tapez 0 pour que le joueur doive la compléter avec les chiffres restants de 1 à 9.
      </p>
    </div>
  );
};
