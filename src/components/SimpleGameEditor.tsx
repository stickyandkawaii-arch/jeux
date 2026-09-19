import React from 'react';

interface SimpleGameEditorProps {
  gameType: string;
  data: any;
  setData: (data: any) => void;
}

export const SimpleGameEditor: React.FC<SimpleGameEditorProps> = ({ gameType, data, setData }) => {
  return (
    <div className="p-6 bg-white border border-slate-200 rounded-3xl space-y-4">
      <h3 className="text-sm font-bold text-slate-800">Éditeur pour {gameType}</h3>
      <p className="text-xs text-slate-500">Configuration manuelle du jeu.</p>
      <textarea
        value={JSON.stringify(data, null, 2)}
        onChange={(e) => {
            try {
                setData(JSON.parse(e.target.value));
            } catch (err) {}
        }}
        className="w-full h-40 p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono"
        placeholder="Données du jeu (JSON)"
      />
    </div>
  );
};
