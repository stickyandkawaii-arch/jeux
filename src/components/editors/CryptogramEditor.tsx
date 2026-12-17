import React, { useState, useEffect } from 'react';
import { KeyRound, Sparkles, RefreshCw } from 'lucide-react';

interface CryptogramEditorProps {
  data: any;
  setData: (data: any) => void;
}

export const CryptogramEditor: React.FC<CryptogramEditorProps> = ({ data, setData }) => {
  const [sentence, setSentence] = useState<string>(() => {
    return data?.sentence || "LES FLOCONS DE NOEL SCINTILLENT AU CHALET STICKY";
  });

  const [author, setAuthor] = useState<string>(() => {
    const raw = data?.author;
    if (!raw) return "Club Sticky";
    const normalized = raw.trim().toLowerCase().replace(/[\u2019\u2018]/g, "'");
    if (
      normalized === "the snail's gazette" ||
      normalized === "snail's gazette" ||
      normalized.includes("snail's gazette")
    )
      return "Club Sticky";
    return raw;
  });

  useEffect(() => {
    setData({
      sentence: sentence.toUpperCase().trim(),
      author: author.trim()
    });
  }, [sentence, author, setData]);

  // Unique letters preview
  const letters = Array.from(new Set(sentence.toUpperCase().replace(/[^A-Z]/g, ''))).sort();

  return (
    <div className="p-6 bg-white border border-slate-200 rounded-3xl shadow-xs space-y-5">
      <div>
        <h3 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
          <KeyRound className="w-5 h-5 text-amber-600" />
          Éditeur de Cryptogramme / Code Secret
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          Saisissez la citation ou phrase secrète que le joueur devra déchiffrer.
        </p>
      </div>

      <div className="space-y-4">
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            Phrase ou Message Mystère à décrypter
          </label>
          <textarea
            rows={3}
            value={sentence}
            onChange={(e) => setSentence(e.target.value)}
            placeholder="Ex: UN PETIT ESCARGOT QUI REGARDE LA PLUIE TOMBER"
            className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-bold uppercase tracking-wider focus:ring-2 focus:ring-amber-400"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            Auteur / Indice de signature (optionnel)
          </label>
          <input
            type="text"
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            placeholder="Ex: Dicton de la Gazette"
            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-amber-400"
          />
        </div>

        <div className="p-4 bg-amber-50/50 border border-amber-200 rounded-2xl space-y-2">
          <span className="text-[11px] font-extrabold uppercase text-amber-800">
            Aperçu des lettres chiffrées ({letters.length} caractères distincts)
          </span>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {letters.map((char, idx) => (
              <div
                key={char}
                className="w-8 h-10 bg-white border border-amber-200 rounded-lg flex flex-col items-center justify-center text-xs font-black shadow-2xs"
              >
                <span className="text-[10px] text-amber-600">{(idx * 3 + 7) % 29 + 1}</span>
                <span className="text-slate-800">{char}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
