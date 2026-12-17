import React, { useState, useEffect } from 'react';
import { Layers, Plus, Trash2, ArrowRight } from 'lucide-react';

interface PairItem {
  id: string;
  left: string;
  right: string;
}

interface AssociationEditorProps {
  data: any;
  setData: (data: any) => void;
}

const DEFAULT_PAIRS: PairItem[] = [
  { id: 'p1', left: "🦌 Renne de Noël", right: "🛷 Traîneau enneigé" },
  { id: 'p2', left: "🐝 Abeille", right: "🌸 Nectar de fleur" },
  { id: 'p3', left: "🐿️ Écureuil", right: "🌰 Gland doré" },
  { id: 'p4', left: "🦔 Hérisson", right: "🍂 Feuilles d’automne" },
  { id: 'p5', left: "🐰 Lapin", right: "🥕 Carotte croquante" }
];

export const AssociationEditor: React.FC<AssociationEditorProps> = ({ data, setData }) => {
  const [pairs, setPairs] = useState<PairItem[]>(() => {
    const raw = data?.pairs && Array.isArray(data.pairs) ? data.pairs : Array.isArray(data) ? data : DEFAULT_PAIRS;
    return raw.map((p: any, idx: number) => ({
      id: p?.id ? String(p.id) : `p_${idx + 1}`,
      left: String(p?.left || p?.term || p?.a || ''),
      right: String(p?.right || p?.match || p?.b || '')
    }));
  });

  useEffect(() => {
    setData({ pairs });
  }, [pairs, setData]);

  const handleAddPair = () => {
    setPairs([
      ...pairs,
      {
        id: `pair_${Date.now()}`,
        left: '',
        right: ''
      }
    ]);
  };

  const handleRemovePair = (idx: number) => {
    if (pairs.length <= 2) return;
    setPairs(pairs.filter((_, i) => i !== idx));
  };

  return (
    <div className="p-6 bg-white border border-slate-200 rounded-3xl shadow-xs space-y-5">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
            <Layers className="w-5 h-5 text-indigo-600" />
            Éditeur d’Associations & Paires ({pairs.length} paires)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Définissez les éléments de gauche et leurs correspondances exactes à droite.
          </p>
        </div>

        <button
          type="button"
          onClick={handleAddPair}
          className="px-3 py-1.5 bg-indigo-100 hover:bg-indigo-200 text-indigo-800 font-bold text-xs rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Ajouter une paire</span>
        </button>
      </div>

      <div className="space-y-3">
        {pairs.map((pair, idx) => (
          <div key={pair.id || idx} className="flex items-center gap-3 p-3 bg-slate-50 border border-slate-200 rounded-2xl">
            <span className="text-xs font-bold text-slate-400 w-6">#{idx + 1}</span>
            <div className="flex-1">
              <input
                type="text"
                value={pair.left}
                onChange={(e) => {
                  const copy = [...pairs];
                  copy[idx].left = e.target.value;
                  setPairs(copy);
                }}
                placeholder="Élément A (ex: 🐝 Abeille)"
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold"
              />
            </div>

            <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />

            <div className="flex-1">
              <input
                type="text"
                value={pair.right}
                onChange={(e) => {
                  const copy = [...pairs];
                  copy[idx].right = e.target.value;
                  setPairs(copy);
                }}
                placeholder="Association B (ex: 🌸 Nectar de fleur)"
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold"
              />
            </div>

            <button
              type="button"
              onClick={() => handleRemovePair(idx)}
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
