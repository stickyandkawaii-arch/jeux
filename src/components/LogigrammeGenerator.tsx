import React from 'react';
import { Plus, Trash2 } from 'lucide-react';

interface LogigrammeGeneratorProps {
  initialGame?: any; // Add proper typing if available
  logigrammeCategories: any[];
  setLogigrammeCategories: (categories: any[]) => void;
  logigrammeClues: string[];
  setLogigrammeClues: (clues: string[]) => void;
  renderLogigrammeGrid: () => React.ReactNode;
}

export const LogigrammeGenerator: React.FC<LogigrammeGeneratorProps> = ({
  initialGame,
  logigrammeCategories,
  setLogigrammeCategories,
  logigrammeClues,
  setLogigrammeClues,
  renderLogigrammeGrid
}) => {
  return (
    <div className="space-y-4">
      {logigrammeCategories.map((cat, catIdx) => (
        <div key={catIdx} className="mb-4 p-4 border border-slate-200 bg-slate-50 rounded-xl">
          <div className="flex justify-between items-center mb-3">
            <input 
              type="text" 
              value={cat.name} 
              onChange={(e) => {
                const newCats = [...logigrammeCategories];
                newCats[catIdx].name = e.target.value;
                setLogigrammeCategories(newCats);
              }}
              placeholder="Nom de la catégorie"
              className="font-bold text-sm bg-white border border-slate-300 rounded-lg px-3 py-1.5 focus:ring-2 focus:ring-sky-400"
            />
            <button type="button" onClick={() => {
                if (logigrammeCategories.length <= 3) return; // Prevent removing below 3
                const newCats = logigrammeCategories.filter((_, i) => i !== catIdx);
                setLogigrammeCategories(newCats);
            }} className={`p-1.5 rounded-lg transition-colors ${logigrammeCategories.length <= 3 ? 'text-slate-300 cursor-not-allowed' : 'text-rose-400 hover:bg-rose-100'}`}>
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {cat.items.map((item: string, itemIdx: number) => (
                  <input 
                    key={itemIdx}
                    type="text"
                    value={item}
                    onChange={(e) => {
                      const newCats = [...logigrammeCategories];
                      newCats[catIdx].items[itemIdx] = e.target.value;
                      setLogigrammeCategories(newCats);
                    }}
                    placeholder={`Élément ${itemIdx + 1}`}
                    className="text-xs bg-white border border-slate-200 rounded-lg px-2 py-1.5 focus:ring-2 focus:ring-sky-400"
                  />
              ))}
          </div>
        </div>
      ))}
      
      <div className="flex justify-between mt-4">
        <button type="button" onClick={() => {
            if (logigrammeCategories.length >= 5) return;
            const newItemCount = logigrammeCategories[0]?.items.length || 4;
            setLogigrammeCategories([...logigrammeCategories, { name: `Catégorie ${logigrammeCategories.length + 1}`, items: Array(newItemCount).fill("") }]);
        }} className={`text-xs px-3 py-1.5 rounded-lg font-bold flex items-center gap-1 ${logigrammeCategories.length >= 5 ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'bg-sky-100 text-sky-700 hover:bg-sky-200'}`}>
          <Plus className="w-3 h-3"/> Ajouter une catégorie
        </button>

        <div className="flex items-center gap-2 text-xs">
           <span className="font-bold text-slate-700">Taille de la grille:</span>
           <button type="button" onClick={() => {
              const newCats = logigrammeCategories.map(c => ({...c, items: [...c.items, ""]}));
              setLogigrammeCategories(newCats);
           }} className="px-2 py-1 bg-slate-200 rounded-lg font-bold hover:bg-slate-300 transition-colors">+1 Élément</button>
           <button type="button" onClick={() => {
              if (logigrammeCategories[0].items.length <= 2) return;
              const newCats = logigrammeCategories.map(c => ({...c, items: c.items.slice(0, -1)}));
              setLogigrammeCategories(newCats);
           }} className={`px-2 py-1 rounded-lg font-bold transition-colors ${logigrammeCategories[0].items.length <= 2 ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'bg-slate-200 hover:bg-slate-300'}`}>-1 Élément</button>
        </div>
      </div>

      {/* Logigramme Clues */}
      <div className="mt-6">
        <div className="flex items-center justify-between mb-3">
          <label className="block text-xs font-bold text-slate-700">Indices et Enigmes</label>
          <button
            type="button"
            onClick={() => setLogigrammeClues([...logigrammeClues, ""])}
            className="text-xs font-bold px-3 py-1.5 bg-sky-100 hover:bg-sky-200 text-sky-700 rounded-lg flex items-center gap-1 cursor-pointer transition-colors"
          >
            <Plus className="w-3 h-3" /> Ajouter un indice
          </button>
        </div>
        <div className="space-y-2">
          {logigrammeClues.map((clue, idx) => (
            <div key={idx} className="flex gap-2 items-center">
              <span className="text-xs font-bold text-slate-400">{idx + 1}.</span>
              <input
                type="text"
                value={clue}
                onChange={(e) => {
                  const newClues = [...logigrammeClues];
                  newClues[idx] = e.target.value;
                  setLogigrammeClues(newClues);
                }}
                placeholder="Indice de résolution..."
                className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-medium focus:ring-2 focus:ring-sky-400"
              />
              <button
                type="button"
                onClick={() => {
                  const newClues = logigrammeClues.filter((_, i) => i !== idx);
                  setLogigrammeClues(newClues.length ? newClues : [""]);
                }}
                className="p-2 text-rose-400 hover:bg-rose-50 hover:text-rose-600 rounded-lg transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-6 p-4 bg-[#F8FBFC] border border-sky-100 rounded-2xl shadow-inner overflow-x-auto">
        <h4 className="font-bold text-xs text-sky-700 uppercase mb-4 text-center">Aperçu interactif de la grille</h4>
        <div className="flex justify-center min-w-max">
           {renderLogigrammeGrid()}
        </div>
      </div>
    </div>
  );
};
