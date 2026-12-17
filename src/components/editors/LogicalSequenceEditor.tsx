import React, { useState, useEffect } from 'react';
import { Shuffle, Plus, Trash2, CheckCircle2 } from 'lucide-react';

interface SequenceQuestion {
  id: string;
  sequence: string[];
  options: string[];
  correctIndex: number;
  explanation: string;
}

interface LogicalSequenceEditorProps {
  data: any;
  setData: (data: any) => void;
}

const DEFAULT_QUESTIONS: SequenceQuestion[] = [
  {
    id: 'seq1',
    sequence: ['🎄', '❄️', '🎄', '❄️', '🎄', '?'],
    options: ['❄️', '🎁', '🎄', '⭐'],
    correctIndex: 0,
    explanation: 'Alternance simple entre le sapin de Noël et le flocon de neige.'
  },
  {
    id: 'seq2',
    sequence: ['2', '4', '8', '16', '?'],
    options: ['24', '32', '30', '18'],
    correctIndex: 1,
    explanation: 'Chaque nombre est multiplié par 2 : 16 × 2 = 32.'
  }
];

export const LogicalSequenceEditor: React.FC<LogicalSequenceEditorProps> = ({ data, setData }) => {
  const [questions, setQuestions] = useState<SequenceQuestion[]>(() => {
    return data?.questions && Array.isArray(data.questions) ? data.questions : DEFAULT_QUESTIONS;
  });

  useEffect(() => {
    setData({ questions });
  }, [questions, setData]);

  const handleAddQuestion = () => {
    setQuestions([
      ...questions,
      {
        id: `seq_${Date.now()}`,
        sequence: ['', '', '', '', '?'],
        options: ['', '', '', ''],
        correctIndex: 0,
        explanation: ''
      }
    ]);
  };

  const handleRemoveQuestion = (idx: number) => {
    if (questions.length <= 1) return;
    setQuestions(questions.filter((_, i) => i !== idx));
  };

  return (
    <div className="p-6 bg-white border border-slate-200 rounded-3xl shadow-xs space-y-5">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
            <Shuffle className="w-5 h-5 text-purple-600" />
            Éditeur de Suites Logiques ({questions.length} suites)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Créez des motifs ou séries numériques se terminant par un point d'interrogation.
          </p>
        </div>

        <button
          type="button"
          onClick={handleAddQuestion}
          className="px-3 py-1.5 bg-purple-100 hover:bg-purple-200 text-purple-800 font-bold text-xs rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Ajouter une suite</span>
        </button>
      </div>

      <div className="space-y-6">
        {questions.map((q, qIdx) => (
          <div key={q.id || qIdx} className="p-5 bg-slate-50 border border-slate-200 rounded-2xl space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-purple-700 bg-purple-100 px-2.5 py-1 rounded-lg">
                Suite #{qIdx + 1}
              </span>
              <button
                type="button"
                onClick={() => handleRemoveQuestion(qIdx)}
                className="p-1.5 text-rose-400 hover:bg-rose-100 rounded-lg transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            {/* Sequence Tokens */}
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                Éléments de la suite (séparés dans l'ordre)
              </label>
              <div className="flex flex-wrap gap-2 items-center">
                {q.sequence.map((token, tIdx) => (
                  <input
                    key={tIdx}
                    type="text"
                    value={token}
                    onChange={(e) => {
                      const copy = [...questions];
                      const newSeq = [...copy[qIdx].sequence];
                      newSeq[tIdx] = e.target.value;
                      copy[qIdx].sequence = newSeq;
                      setQuestions(copy);
                    }}
                    placeholder={tIdx === q.sequence.length - 1 ? '?' : `Item ${tIdx + 1}`}
                    className="w-16 px-2 py-2 text-center text-sm font-black bg-white border border-slate-300 rounded-xl"
                  />
                ))}
                <button
                  type="button"
                  onClick={() => {
                    const copy = [...questions];
                    const seq = copy[qIdx].sequence;
                    // Insert before last '?'
                    const newSeq = [...seq.slice(0, -1), '', seq[seq.length - 1] || '?'];
                    copy[qIdx].sequence = newSeq;
                    setQuestions(copy);
                  }}
                  className="px-2 py-2 text-xs font-bold text-purple-600 bg-purple-50 hover:bg-purple-100 rounded-xl"
                >
                  + Élément
                </button>
              </div>
            </div>

            {/* Options with correct radio */}
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                4 Choix proposés au joueur (cochez la bonne réponse)
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[0, 1, 2, 3].map((optIdx) => {
                  const isCorrect = q.correctIndex === optIdx;
                  return (
                    <div
                      key={optIdx}
                      onClick={() => {
                        const copy = [...questions];
                        copy[qIdx].correctIndex = optIdx;
                        setQuestions(copy);
                      }}
                      className={`p-2.5 rounded-xl border flex items-center gap-2 cursor-pointer transition-all ${
                        isCorrect
                          ? 'bg-emerald-50 border-emerald-300 ring-2 ring-emerald-400'
                          : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                        isCorrect ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-300'
                      }`}>
                        {isCorrect && <div className="w-1.5 h-1.5 bg-white rounded-full" />}
                      </div>
                      <input
                        type="text"
                        value={q.options[optIdx] || ''}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => {
                          const copy = [...questions];
                          const newOpts = [...(copy[qIdx].options || ['', '', '', ''])];
                          newOpts[optIdx] = e.target.value;
                          copy[qIdx].options = newOpts;
                          setQuestions(copy);
                        }}
                        placeholder={`Option ${optIdx + 1}`}
                        className="w-full text-xs font-bold bg-transparent outline-none"
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Règle / Explication logique</label>
              <input
                type="text"
                value={q.explanation}
                onChange={(e) => {
                  const copy = [...questions];
                  copy[qIdx].explanation = e.target.value;
                  setQuestions(copy);
                }}
                placeholder="Ex: Alternance régulière entre feuille et escargot."
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium"
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
