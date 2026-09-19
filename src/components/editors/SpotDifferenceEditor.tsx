import React, { useState, useEffect } from 'react';
import { Search, Plus, Trash2 } from 'lucide-react';

interface DifferenceItem {
  id: string;
  name: string;
  x: number;
  y: number;
  radius?: number;
}

interface SpotDifferenceEditorProps {
  data: any;
  setData: (data: any) => void;
}

const DEFAULT_DIFFERENCES: DifferenceItem[] = [
  { id: 'diff1', name: 'Nœud papillon sur l’escargot', x: 42, y: 55, radius: 8 },
  { id: 'diff2', name: 'Couleur du champignon', x: 78, y: 72, radius: 8 },
  { id: 'diff3', name: 'Nuage supplémentaire', x: 22, y: 20, radius: 9 },
  { id: 'diff4', name: 'Étoile brillante', x: 80, y: 25, radius: 8 },
  { id: 'diff5', name: 'Fraise dans l’herbe', x: 18, y: 80, radius: 8 }
];

export const SpotDifferenceEditor: React.FC<SpotDifferenceEditorProps> = ({ data, setData }) => {
  const [differences, setDifferences] = useState<DifferenceItem[]>(() => {
    return data?.differences && Array.isArray(data.differences) ? data.differences : DEFAULT_DIFFERENCES;
  });

  useEffect(() => {
    setData({
      differences
    });
  }, [differences, setData]);

  const handleAddDiff = () => {
    setDifferences([
      ...differences,
      {
        id: `diff_${Date.now()}`,
        name: `Différence #${differences.length + 1}`,
        x: 50,
        y: 50,
        radius: 8
      }
    ]);
  };

  const handleRemoveDiff = (idx: number) => {
    if (differences.length <= 1) return;
    setDifferences(differences.filter((_, i) => i !== idx));
  };

  return (
    <div className="p-6 bg-white border border-slate-200 rounded-3xl shadow-xs space-y-5">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
            <Search className="w-5 h-5 text-rose-600" />
            Éditeur Trouve les Différences ({differences.length} anomalies)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Définissez les coordonnées en pourcentage (X, Y) et le nom de chaque différence cachée.
          </p>
        </div>

        <button
          type="button"
          onClick={handleAddDiff}
          className="px-3 py-1.5 bg-rose-100 hover:bg-rose-200 text-rose-800 font-bold text-xs rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Ajouter une anomalie</span>
        </button>
      </div>

      <div className="space-y-3">
        {differences.map((diff, idx) => (
          <div key={diff.id || idx} className="flex flex-wrap items-center gap-3 p-3 bg-slate-50 border border-slate-200 rounded-2xl">
            <span className="text-xs font-bold text-slate-400 w-6">#{idx + 1}</span>
            <div className="flex-1 min-w-[200px]">
              <input
                type="text"
                value={diff.name}
                onChange={(e) => {
                  const copy = [...differences];
                  copy[idx].name = e.target.value;
                  setDifferences(copy);
                }}
                placeholder="Description de la différence..."
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold"
              />
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="font-bold text-slate-500">X:</span>
              <input
                type="number"
                min="0"
                max="100"
                value={diff.x}
                onChange={(e) => {
                  const copy = [...differences];
                  copy[idx].x = parseInt(e.target.value) || 0;
                  setDifferences(copy);
                }}
                className="w-16 px-2 py-1.5 bg-white border border-slate-200 rounded-xl text-center font-bold"
              />
              <span className="font-bold text-slate-500">%</span>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="font-bold text-slate-500">Y:</span>
              <input
                type="number"
                min="0"
                max="100"
                value={diff.y}
                onChange={(e) => {
                  const copy = [...differences];
                  copy[idx].y = parseInt(e.target.value) || 0;
                  setDifferences(copy);
                }}
                className="w-16 px-2 py-1.5 bg-white border border-slate-200 rounded-xl text-center font-bold"
              />
              <span className="font-bold text-slate-500">%</span>
            </div>

            <button
              type="button"
              onClick={() => handleRemoveDiff(idx)}
              className="p-2 text-rose-400 hover:bg-rose-100 rounded-xl transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
