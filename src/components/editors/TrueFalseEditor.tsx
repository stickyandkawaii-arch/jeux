import React, { useState, useEffect } from 'react';
import { HelpCircle, Plus, Trash2, CheckCircle2, XCircle } from 'lucide-react';

interface TrueFalseItem {
  id: string;
  statement: string;
  isTrue: boolean;
  explanation: string;
}

interface TrueFalseEditorProps {
  data: any;
  setData: (data: any) => void;
}

const DEFAULT_ITEMS: TrueFalseItem[] = [
  {
    id: 'tf1',
    statement: "Les flocons de neige possèdent presque toujours 6 branches grâce à la structure moléculaire de la glace.",
    isTrue: true,
    explanation: "C'est VRAI ! Les molécules d'eau s'assemblent en cristaux hexagonaux, créant des flocons à 6 branches."
  },
  {
    id: 'tf2',
    statement: "La tradition de décorer un sapin de Noël est apparue pour la première fois en Alsace au XVIe siècle.",
    isTrue: true,
    explanation: "C'est VRAI ! Les premiers sapins décorés de pommes et d'hosties sont attestés en Alsace dès le XVIe siècle."
  },
  {
    id: 'tf3',
    statement: "Le houx perd toutes ses feuilles dès les premières gelées de décembre.",
    isTrue: false,
    explanation: "C'est FAUX ! Le houx possède un feuillage persistant qui reste bien vert tout l'hiver."
  }
];

export const TrueFalseEditor: React.FC<TrueFalseEditorProps> = ({ data, setData }) => {
  const [items, setItems] = useState<TrueFalseItem[]>(() => {
    const raw = data?.items || data?.statements || data?.questions || (Array.isArray(data) ? data : DEFAULT_ITEMS);
    if (!Array.isArray(raw)) return DEFAULT_ITEMS;
    return raw.map((it: any, idx: number) => ({
      id: it?.id ? String(it.id) : `tf_${idx + 1}`,
      statement: String(it?.statement || it?.text || it?.question || ''),
      isTrue: typeof it?.isTrue === 'boolean' ? it.isTrue : (typeof it?.correctAnswer === 'boolean' ? it.correctAnswer : true),
      explanation: String(it?.explanation || it?.feedback || '')
    }));
  });

  useEffect(() => {
    setData({
      items,
      statements: items,
      questions: items
    });
  }, [items, setData]);

  const handleAddItem = () => {
    setItems([
      ...items,
      {
        id: `tf_${Date.now()}`,
        statement: '',
        isTrue: true,
        explanation: ''
      }
    ]);
  };

  const handleRemoveItem = (idx: number) => {
    if (items.length <= 1) return;
    setItems(items.filter((_, i) => i !== idx));
  };

  return (
    <div className="p-6 bg-white border border-slate-200 rounded-3xl shadow-xs space-y-5">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-emerald-600" />
            Éditeur Vrai ou Faux ({items.length} questions)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Ajoutez des affirmations et indiquez si elles sont vraies ou fausses.
          </p>
        </div>

        <button
          type="button"
          onClick={handleAddItem}
          className="px-3 py-1.5 bg-emerald-100 hover:bg-emerald-200 text-emerald-800 font-bold text-xs rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Ajouter une affirmation</span>
        </button>
      </div>

      <div className="space-y-4">
        {items.map((item, idx) => (
          <div key={item.id || idx} className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-black text-slate-400">#{idx + 1}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const copy = [...items];
                    copy[idx].isTrue = true;
                    setItems(copy);
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-black flex items-center gap-1 cursor-pointer transition-all ${
                    item.isTrue
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-emerald-50'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>VRAI</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const copy = [...items];
                    copy[idx].isTrue = false;
                    setItems(copy);
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-black flex items-center gap-1 cursor-pointer transition-all ${
                    !item.isTrue
                      ? 'bg-rose-600 text-white shadow-2xs'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-rose-50'
                  }`}
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>FAUX</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRemoveItem(idx)}
                  className="p-1.5 text-rose-400 hover:bg-rose-100 rounded-lg transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Affirmation</label>
              <input
                type="text"
                value={item.statement}
                onChange={(e) => {
                  const copy = [...items];
                  copy[idx].statement = e.target.value;
                  setItems(copy);
                }}
                placeholder="Ex: Les escargots n'ont pas de poumons."
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-emerald-400"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Explication ou anecdote éducative</label>
              <input
                type="text"
                value={item.explanation}
                onChange={(e) => {
                  const copy = [...items];
                  copy[idx].explanation = e.target.value;
                  setItems(copy);
                }}
                placeholder="Explication affichée après la réponse du joueur..."
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-emerald-400"
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
