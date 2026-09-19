import React, { useState, useEffect } from 'react';
import { Layers, RotateCcw } from 'lucide-react';

interface Island {
  id: string;
  r: number;
  c: number;
  target: number;
}

interface HashiEditorProps {
  data: any;
  setData: (data: any) => void;
}

const DEFAULT_ISLANDS: Island[] = [
  { id: 'i1', r: 0, c: 0, target: 2 },
  { id: 'i2', r: 0, c: 4, target: 3 },
  { id: 'i3', r: 2, c: 2, target: 4 },
  { id: 'i4', r: 2, c: 4, target: 3 },
  { id: 'i5', r: 4, c: 0, target: 2 },
  { id: 'i6', r: 4, c: 2, target: 2 }
];

export const HashiEditor: React.FC<HashiEditorProps> = ({ data, setData }) => {
  const [size] = useState(5);
  const [islands, setIslands] = useState<Island[]>(() => {
    return data?.islands && Array.isArray(data.islands) ? data.islands : DEFAULT_ISLANDS;
  });

  useEffect(() => {
    setData({
      islands,
      gridSize: size
    });
  }, [islands, size, setData]);

  const handleCellClick = (r: number, c: number) => {
    const existingIdx = islands.findIndex(isl => isl.r === r && isl.c === c);
    if (existingIdx >= 0) {
      const current = islands[existingIdx].target;
      if (current >= 8) {
        // Remove island
        setIslands(islands.filter((_, idx) => idx !== existingIdx));
      } else {
        // Increment target
        const copy = [...islands];
        copy[existingIdx].target = current + 1;
        setIslands(copy);
      }
    } else {
      // Add new island with target 1
      setIslands([
        ...islands,
        { id: `isl_${r}_${c}`, r, c, target: 1 }
      ]);
    }
  };

  const handleClear = () => setIslands([]);

  return (
    <div className="p-6 bg-white border border-slate-200 rounded-3xl shadow-xs space-y-5">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
            <Layers className="w-5 h-5 text-sky-600" />
            Éditeur Hashi (Ponts) (5x5)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Cliquez sur une case pour ajouter une île (1 à 8 ponts) ou l'effacer après 8.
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
        <div className="p-4 bg-sky-50/50 border border-sky-200 rounded-2xl">
          {Array.from({ length: size }, (_, r) => (
            <div key={r} className="flex">
              {Array.from({ length: size }, (_, c) => {
                const island = islands.find(isl => isl.r === r && isl.c === c);
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => handleCellClick(r, c)}
                    className={`w-12 h-12 m-1 rounded-2xl flex items-center justify-center font-black text-base transition-all cursor-pointer ${
                      island
                        ? 'bg-sky-500 text-white shadow-sm ring-2 ring-sky-300'
                        : 'bg-white border border-slate-200 hover:bg-sky-100/50 text-slate-300'
                    }`}
                  >
                    {island ? island.target : '+'}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
