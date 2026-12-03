import React from 'react';
import {
  AdventArticleData,
  AdventEmojiGameData,
  AdventOrderGiftData,
  AdventPersonalityTestData,
  AdventQuizData,
  AdventRecipeData,
} from '../../types';
import { compressImageFileToDataUrl } from '../../utils/imageUpload';
import { ImagePlus, Plus, Trash2 } from 'lucide-react';

interface ArticleEditorProps {
  value: AdventArticleData;
  onChange: (next: AdventArticleData) => void;
  onError: (msg: string) => void;
}

export const ArticleSurpriseEditor: React.FC<ArticleEditorProps> = ({
  value,
  onChange,
  onError,
}) => {
  const images = value.images || [];

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await compressImageFileToDataUrl(file, 1200, 0.84);
      onChange({ ...value, images: [...images, { url, caption: '' }] });
    } catch (err: any) {
      onError(err?.message || 'Impossible de charger cette image.');
    }
  };

  return (
    <div className="bg-[#FFF5F8] border-2 border-[#F9A8D4] rounded-2xl p-4 sm:p-5 space-y-4">
      <p className="text-xs font-bold text-[#4A2E35] uppercase tracking-wider">
        Configuration · Article / Découverte
      </p>

      <div>
        <label className="block text-xs font-semibold text-[#37322D] mb-1">
          Titre intérieur de l’article
        </label>
        <input
          type="text"
          value={value.innerTitle}
          onChange={(e) => onChange({ ...value, innerTitle: e.target.value })}
          placeholder="Ex : Les secrets d’atelier pour vos cartes d’hiver"
          className="w-full px-3.5 py-2 bg-white border border-[#E5BAC8] rounded-xl text-xs sm:text-sm text-[#4A2E35]"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-[#37322D] mb-1">
          Texte enrichi (utilisez ## Titre, **gras**, *italique*, - liste)
        </label>
        <textarea
          rows={6}
          value={value.richContent}
          onChange={(e) => onChange({ ...value, richContent: e.target.value })}
          placeholder={'## Mon sous-titre\n\nUn paragraphe avec du **texte en gras** et une liste :\n- Point 1\n- Point 2'}
          className="w-full px-3.5 py-2.5 bg-white border border-[#E5BAC8] rounded-xl text-xs sm:text-sm text-[#4A2E35] font-postal-sans"
        />
      </div>

      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-xs font-semibold text-[#37322D]">
            Images facultatives ({images.length})
          </label>
          <div className="flex items-center gap-2">
            <label className="px-3 py-1.5 bg-white hover:bg-[#FFF0F6] border border-[#E5BAC8] rounded-lg text-xs font-semibold text-[#4A2E35] cursor-pointer inline-flex items-center gap-1.5">
              <ImagePlus className="w-3.5 h-3.5 text-[#DB2777]" />
              <span>Importer une image</span>
              <input type="file" accept="image/*" onChange={handleUploadImage} className="hidden" />
            </label>
            <button
              type="button"
              onClick={() => onChange({ ...value, images: [...images, { url: '', caption: '' }] })}
              className="px-3 py-1.5 bg-white hover:bg-[#FFF0F6] border border-[#E5BAC8] rounded-lg text-xs font-semibold text-[#4A2E35] cursor-pointer inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5 text-[#DB2777]" />
              <span>Ajouter par URL</span>
            </button>
          </div>
        </div>

        {images.map((img, idx) => (
          <div key={idx} className="p-3 bg-white border border-[#F5D0DC] rounded-xl space-y-2">
            <div className="flex items-center gap-2">
              <input
                type="url"
                value={img.url}
                onChange={(e) => {
                  const next = images.map((item, i) =>
                    i === idx ? { ...item, url: e.target.value } : item
                  );
                  onChange({ ...value, images: next });
                }}
                placeholder="https://... ou image importée"
                className="flex-1 px-3 py-1.5 bg-[#FFF9FB] border border-[#E5BAC8] rounded-lg text-xs text-[#4A2E35]"
              />
              <button
                type="button"
                onClick={() =>
                  onChange({ ...value, images: images.filter((_, i) => i !== idx) })
                }
                className="p-1.5 rounded-lg text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
            <input
              type="text"
              value={img.caption || ''}
              onChange={(e) => {
                const next = images.map((item, i) =>
                  i === idx ? { ...item, caption: e.target.value } : item
                );
                onChange({ ...value, images: next });
              }}
              placeholder="Légende facultative"
              className="w-full px-3 py-1.5 bg-[#FFF9FB] border border-[#E5BAC8] rounded-lg text-xs text-[#6B4A53]"
            />
          </div>
        ))}
      </div>
    </div>
  );
};

interface RecipeEditorProps {
  value: AdventRecipeData;
  onChange: (next: AdventRecipeData) => void;
  onError: (msg: string) => void;
}

export const RecipeSurpriseEditor: React.FC<RecipeEditorProps> = ({
  value,
  onChange,
  onError,
}) => {
  const handleUploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await compressImageFileToDataUrl(file, 1200, 0.84);
      onChange({ ...value, photoUrl: url });
    } catch (err: any) {
      onError(err?.message || 'Impossible de charger la photo.');
    }
  };

  return (
    <div className="bg-[#FFF5F8] border-2 border-[#F9A8D4] rounded-2xl p-4 sm:p-5 space-y-4">
      <p className="text-xs font-bold text-[#4A2E35] uppercase tracking-wider">
        Configuration · Recette
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-[#37322D] mb-1">
            Nom de la recette
          </label>
          <input
            type="text"
            value={value.name}
            onChange={(e) => onChange({ ...value, name: e.target.value })}
            className="w-full px-3 py-2 bg-white border border-[#E5BAC8] rounded-xl text-xs text-[#4A2E35]"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#37322D] mb-1">
            Photo facultative (URL ou import)
          </label>
          <div className="flex items-center gap-2">
            <input
              type="url"
              value={value.photoUrl || ''}
              onChange={(e) => onChange({ ...value, photoUrl: e.target.value })}
              placeholder="https://..."
              className="flex-1 px-3 py-2 bg-white border border-[#E5BAC8] rounded-xl text-xs text-[#4A2E35]"
            />
            <label className="px-2.5 py-2 bg-white border border-[#E5BAC8] rounded-xl text-xs cursor-pointer hover:bg-[#FFF0F6]">
              <ImagePlus className="w-4 h-4 text-[#DB2777]" />
              <input type="file" accept="image/*" onChange={handleUploadPhoto} className="hidden" />
            </label>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-semibold text-[#37322D] mb-1">
            Nombre de portions
          </label>
          <input
            type="text"
            value={value.servings}
            onChange={(e) => onChange({ ...value, servings: e.target.value })}
            placeholder="Ex : 4 personnes"
            className="w-full px-3 py-2 bg-white border border-[#E5BAC8] rounded-xl text-xs text-[#4A2E35]"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#37322D] mb-1">
            Temps de préparation
          </label>
          <input
            type="text"
            value={value.prepTime}
            onChange={(e) => onChange({ ...value, prepTime: e.target.value })}
            placeholder="Ex : 15 min"
            className="w-full px-3 py-2 bg-white border border-[#E5BAC8] rounded-xl text-xs text-[#4A2E35]"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#37322D] mb-1">
            Temps de cuisson
          </label>
          <input
            type="text"
            value={value.cookTime}
            onChange={(e) => onChange({ ...value, cookTime: e.target.value })}
            placeholder="Ex : 12 min"
            className="w-full px-3 py-2 bg-white border border-[#E5BAC8] rounded-xl text-xs text-[#4A2E35]"
          />
        </div>
      </div>

      {/* Ingredients */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-[#37322D]">
            Ingrédients avec quantités ({value.ingredients.length})
          </label>
          <button
            type="button"
            onClick={() =>
              onChange({
                ...value,
                ingredients: [...value.ingredients, { quantity: '', name: '' }],
              })
            }
            className="px-2.5 py-1 bg-white border border-[#E5BAC8] rounded-lg text-xs font-semibold text-[#BE185D] inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Ajouter un ingrédient</span>
          </button>
        </div>

        {value.ingredients.map((ing, idx) => (
          <div key={idx} className="flex items-center gap-2">
            <input
              type="text"
              value={ing.quantity}
              onChange={(e) => {
                const next = value.ingredients.map((item, i) =>
                  i === idx ? { ...item, quantity: e.target.value } : item
                );
                onChange({ ...value, ingredients: next });
              }}
              placeholder="Quantité (ex : 150 g)"
              className="w-32 sm:w-40 px-3 py-1.5 bg-white border border-[#E5BAC8] rounded-lg text-xs text-[#4A2E35]"
            />
            <input
              type="text"
              value={ing.name}
              onChange={(e) => {
                const next = value.ingredients.map((item, i) =>
                  i === idx ? { ...item, name: e.target.value } : item
                );
                onChange({ ...value, ingredients: next });
              }}
              placeholder="Ingrédient (ex : farine)"
              className="flex-1 px-3 py-1.5 bg-white border border-[#E5BAC8] rounded-lg text-xs text-[#4A2E35]"
            />
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...value,
                  ingredients: value.ingredients.filter((_, i) => i !== idx),
                })
              }
              className="p-1.5 text-[#991B1B] hover:bg-[#FEF2F2] rounded-lg cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Numbered Steps */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-[#37322D]">
            Étapes de préparation numérotées ({value.steps.length})
          </label>
          <button
            type="button"
            onClick={() => onChange({ ...value, steps: [...value.steps, ''] })}
            className="px-2.5 py-1 bg-white border border-[#E5BAC8] rounded-lg text-xs font-semibold text-[#BE185D] inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Ajouter une étape</span>
          </button>
        </div>

        {value.steps.map((step, idx) => (
          <div key={idx} className="flex items-start gap-2">
            <span className="w-6 h-6 rounded-full bg-[#DB2777] text-white font-postal-mono text-xs font-bold flex items-center justify-center shrink-0 mt-1">
              {idx + 1}
            </span>
            <textarea
              rows={2}
              value={step}
              onChange={(e) => {
                const next = value.steps.map((s, i) => (i === idx ? e.target.value : s));
                onChange({ ...value, steps: next });
              }}
              placeholder={`Étape ${idx + 1}…`}
              className="flex-1 px-3 py-1.5 bg-white border border-[#E5BAC8] rounded-lg text-xs text-[#4A2E35]"
            />
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...value,
                  steps: value.steps.filter((_, i) => i !== idx),
                })
              }
              className="p-1.5 text-[#991B1B] hover:bg-[#FEF2F2] rounded-lg cursor-pointer mt-1"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      <div>
        <label className="block text-xs font-semibold text-[#37322D] mb-1">
          Conseils facultatifs
        </label>
        <textarea
          rows={2}
          value={value.tips || ''}
          onChange={(e) => onChange({ ...value, tips: e.target.value })}
          placeholder="Astuce de présentation ou de conservation…"
          className="w-full px-3 py-2 bg-white border border-[#E5BAC8] rounded-xl text-xs text-[#4A2E35]"
        />
      </div>
    </div>
  );
};

interface QuizEditorProps {
  value: AdventQuizData;
  onChange: (next: AdventQuizData) => void;
}

export const QuizSurpriseEditor: React.FC<QuizEditorProps> = ({ value, onChange }) => {
  const questions = value.questions || [];
  const resultMessages = value.resultMessages || [];

  const handleSetQuestionCount = (targetCount: number) => {
    const safeCount = Math.max(1, Math.min(20, targetCount));
    if (safeCount === questions.length) return;
    if (safeCount > questions.length) {
      const additions = Array.from({ length: safeCount - questions.length }, (_, idx) => ({
        id: `q_${Date.now().toString(36)}_${idx}`,
        question: `Question ${questions.length + idx + 1}`,
        options: ['Réponse A', 'Réponse B', 'Réponse C'],
        correctIndex: 0,
        explanation: '',
      }));
      onChange({ ...value, questions: [...questions, ...additions] });
    } else {
      onChange({ ...value, questions: questions.slice(0, safeCount) });
    }
  };

  return (
    <div className="bg-[#FFF5F8] border-2 border-[#F9A8D4] rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold text-[#4A2E35] uppercase tracking-wider">
          Configuration · Quiz
        </p>
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-[#7D5A63]">Nombre de questions :</span>
          <input
            type="number"
            min={1}
            max={20}
            value={questions.length}
            onChange={(e) => handleSetQuestionCount(parseInt(e.target.value, 10) || 1)}
            className="w-16 px-2 py-1 bg-white border border-[#E5BAC8] rounded-lg font-bold text-center text-[#4A2E35]"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-[#37322D] mb-1">
          Texte d’introduction (facultatif)
        </label>
        <input
          type="text"
          value={value.intro || ''}
          onChange={(e) => onChange({ ...value, intro: e.target.value })}
          className="w-full px-3 py-2 bg-white border border-[#E5BAC8] rounded-xl text-xs text-[#4A2E35]"
        />
      </div>

      <div className="space-y-3">
        {questions.map((q, qIdx) => (
          <div key={q.id || qIdx} className="p-3.5 bg-white border border-[#F5D0DC] rounded-xl space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-postal-mono text-xs font-bold text-[#BE185D]">
                Question {qIdx + 1}
              </span>
              <button
                type="button"
                disabled={questions.length <= 1}
                onClick={() =>
                  onChange({
                    ...value,
                    questions: questions.filter((_, i) => i !== qIdx),
                  })
                }
                className="p-1 text-[#991B1B] disabled:opacity-30 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <input
              type="text"
              value={q.question}
              onChange={(e) => {
                const next = questions.map((item, i) =>
                  i === qIdx ? { ...item, question: e.target.value } : item
                );
                onChange({ ...value, questions: next });
              }}
              placeholder="Intitulé de la question"
              className="w-full px-3 py-1.5 bg-[#FFF9FB] border border-[#E5BAC8] rounded-lg text-xs font-semibold text-[#4A2E35]"
            />

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[#7D5A63]">
                  Réponses proposées (cochez la bonne réponse) :
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const next = questions.map((item, i) =>
                      i === qIdx
                        ? { ...item, options: [...item.options, `Réponse ${item.options.length + 1}`] }
                        : item
                    );
                    onChange({ ...value, questions: next });
                  }}
                  className="text-[11px] font-semibold text-[#BE185D] hover:underline cursor-pointer"
                >
                  + Ajouter une réponse
                </button>
              </div>

              {q.options.map((opt, optIdx) => (
                <div key={optIdx} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name={`quiz-correct-${qIdx}`}
                    checked={q.correctIndex === optIdx}
                    onChange={() => {
                      const next = questions.map((item, i) =>
                        i === qIdx ? { ...item, correctIndex: optIdx } : item
                      );
                      onChange({ ...value, questions: next });
                    }}
                    title="Définir comme bonne réponse"
                    className="text-[#DB2777]"
                  />
                  <input
                    type="text"
                    value={opt}
                    onChange={(e) => {
                      const next = questions.map((item, i) =>
                        i === qIdx
                          ? {
                              ...item,
                              options: item.options.map((o, oi) =>
                                oi === optIdx ? e.target.value : o
                              ),
                            }
                          : item
                      );
                      onChange({ ...value, questions: next });
                    }}
                    className="flex-1 px-2.5 py-1 bg-[#FFF9FB] border border-[#E5BAC8] rounded-lg text-xs text-[#4A2E35]"
                  />
                  <button
                    type="button"
                    disabled={q.options.length <= 2}
                    onClick={() => {
                      const nextOpts = q.options.filter((_, oi) => oi !== optIdx);
                      const nextCorrect =
                        q.correctIndex >= nextOpts.length ? 0 : q.correctIndex;
                      const next = questions.map((item, i) =>
                        i === qIdx ? { ...item, options: nextOpts, correctIndex: nextCorrect } : item
                      );
                      onChange({ ...value, questions: next });
                    }}
                    className="p-1 text-[#991B1B] disabled:opacity-30 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>

            <input
              type="text"
              value={q.explanation || ''}
              onChange={(e) => {
                const next = questions.map((item, i) =>
                  i === qIdx ? { ...item, explanation: e.target.value } : item
                );
                onChange({ ...value, questions: next });
              }}
              placeholder="Explication affichée après la réponse…"
              className="w-full px-3 py-1.5 bg-[#FFF9FB] border border-[#E5BAC8] rounded-lg text-xs text-[#6B4A53]"
            />
          </div>
        ))}
      </div>

      {/* Result messages */}
      <div className="space-y-2 pt-1">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-[#37322D]">
            Messages de score final (par seuil %)
          </label>
          <button
            type="button"
            onClick={() =>
              onChange({
                ...value,
                resultMessages: [
                  ...resultMessages,
                  { minPercentage: 50, title: 'Bravo !', message: 'Joli score !' },
                ],
              })
            }
            className="text-xs font-semibold text-[#BE185D] hover:underline cursor-pointer"
          >
            + Ajouter un palier
          </button>
        </div>

        {resultMessages.map((tier, tIdx) => (
          <div key={tIdx} className="p-2.5 bg-white border border-[#F5D0DC] rounded-xl grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
            <div className="sm:col-span-2 flex items-center gap-1">
              <span className="text-[11px] text-[#7D5A63]">≥</span>
              <input
                type="number"
                min={0}
                max={100}
                value={tier.minPercentage}
                onChange={(e) => {
                  const next = resultMessages.map((m, i) =>
                    i === tIdx ? { ...m, minPercentage: parseInt(e.target.value, 10) || 0 } : m
                  );
                  onChange({ ...value, resultMessages: next });
                }}
                className="w-full px-2 py-1 bg-[#FFF9FB] border border-[#E5BAC8] rounded-lg text-xs font-bold"
              />
              <span className="text-[11px] text-[#7D5A63]">%</span>
            </div>
            <input
              type="text"
              value={tier.title}
              onChange={(e) => {
                const next = resultMessages.map((m, i) =>
                  i === tIdx ? { ...m, title: e.target.value } : m
                );
                onChange({ ...value, resultMessages: next });
              }}
              placeholder="Titre"
              className="sm:col-span-4 px-2.5 py-1 bg-[#FFF9FB] border border-[#E5BAC8] rounded-lg text-xs"
            />
            <input
              type="text"
              value={tier.message}
              onChange={(e) => {
                const next = resultMessages.map((m, i) =>
                  i === tIdx ? { ...m, message: e.target.value } : m
                );
                onChange({ ...value, resultMessages: next });
              }}
              placeholder="Message adapté"
              className="sm:col-span-5 px-2.5 py-1 bg-[#FFF9FB] border border-[#E5BAC8] rounded-lg text-xs"
            />
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...value,
                  resultMessages: resultMessages.filter((_, i) => i !== tIdx),
                })
              }
              className="sm:col-span-1 p-1 text-[#991B1B] cursor-pointer justify-self-end"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

interface PersonalityTestEditorProps {
  value: AdventPersonalityTestData;
  onChange: (next: AdventPersonalityTestData) => void;
  onError: (msg: string) => void;
}

export const PersonalityTestSurpriseEditor: React.FC<PersonalityTestEditorProps> = ({
  value,
  onChange,
  onError,
}) => {
  const profiles = value.profiles || [];
  const questions = value.questions || [];

  const handleUploadProfileImage = async (
    pIdx: number,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await compressImageFileToDataUrl(file, 1000, 0.84);
      const next = profiles.map((p, i) => (i === pIdx ? { ...p, imageUrl: url } : p));
      onChange({ ...value, profiles: next });
    } catch (err: any) {
      onError(err?.message || 'Impossible de charger cette image.');
    }
  };

  return (
    <div className="bg-[#FFF5F8] border-2 border-[#F9A8D4] rounded-2xl p-4 sm:p-5 space-y-5">
      <p className="text-xs font-bold text-[#4A2E35] uppercase tracking-wider">
        Configuration · Test de personnalité
      </p>

      <div>
        <label className="block text-xs font-semibold text-[#37322D] mb-1">
          Texte d’introduction (facultatif)
        </label>
        <input
          type="text"
          value={value.intro || ''}
          onChange={(e) => onChange({ ...value, intro: e.target.value })}
          className="w-full px-3 py-2 bg-white border border-[#E5BAC8] rounded-xl text-xs text-[#4A2E35]"
        />
      </div>

      {/* Profiles */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-[#37322D]">
            Profils de résultats ({profiles.length})
          </label>
          <button
            type="button"
            onClick={() => {
              const id = `p_${Date.now().toString(36)}`;
              onChange({
                ...value,
                profiles: [
                  ...profiles,
                  { id, title: `Profil ${profiles.length + 1}`, description: '', imageUrl: '' },
                ],
              });
            }}
            className="px-2.5 py-1 bg-white border border-[#E5BAC8] rounded-lg text-xs font-semibold text-[#BE185D] inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Ajouter un profil</span>
          </button>
        </div>

        {profiles.map((prof, pIdx) => (
          <div key={prof.id} className="p-3 bg-white border border-[#F5D0DC] rounded-xl space-y-2">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={prof.title}
                onChange={(e) => {
                  const next = profiles.map((p, i) =>
                    i === pIdx ? { ...p, title: e.target.value } : p
                  );
                  onChange({ ...value, profiles: next });
                }}
                placeholder="Titre du profil"
                className="flex-1 px-2.5 py-1.5 bg-[#FFF9FB] border border-[#E5BAC8] rounded-lg text-xs font-bold text-[#4A2E35]"
              />
              <button
                type="button"
                disabled={profiles.length <= 2}
                onClick={() =>
                  onChange({
                    ...value,
                    profiles: profiles.filter((_, i) => i !== pIdx),
                  })
                }
                className="p-1.5 text-[#991B1B] disabled:opacity-30 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <textarea
              rows={2}
              value={prof.description}
              onChange={(e) => {
                const next = profiles.map((p, i) =>
                  i === pIdx ? { ...p, description: e.target.value } : p
                );
                onChange({ ...value, profiles: next });
              }}
              placeholder="Description du profil résultat"
              className="w-full px-2.5 py-1.5 bg-[#FFF9FB] border border-[#E5BAC8] rounded-lg text-xs text-[#4A2E35]"
            />

            <div className="flex items-center gap-2">
              <input
                type="url"
                value={prof.imageUrl || ''}
                onChange={(e) => {
                  const next = profiles.map((p, i) =>
                    i === pIdx ? { ...p, imageUrl: e.target.value } : p
                  );
                  onChange({ ...value, profiles: next });
                }}
                placeholder="Image facultative (URL ou import)"
                className="flex-1 px-2.5 py-1.5 bg-[#FFF9FB] border border-[#E5BAC8] rounded-lg text-xs text-[#4A2E35]"
              />
              <label className="px-2.5 py-1.5 bg-[#FFF9FB] border border-[#E5BAC8] rounded-lg text-xs cursor-pointer">
                <ImagePlus className="w-3.5 h-3.5 text-[#DB2777]" />
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleUploadProfileImage(pIdx, e)}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        ))}
      </div>

      {/* Questions + Points per profile */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-[#37322D]">
            Questions & points par profil ({questions.length})
          </label>
          <button
            type="button"
            onClick={() => {
              const qId = `pt_q_${Date.now().toString(36)}`;
              onChange({
                ...value,
                questions: [
                  ...questions,
                  {
                    id: qId,
                    question: `Question ${questions.length + 1}`,
                    options: [
                      { id: `${qId}_o1`, text: 'Réponse 1', points: {} },
                      { id: `${qId}_o2`, text: 'Réponse 2', points: {} },
                    ],
                  },
                ],
              });
            }}
            className="px-2.5 py-1 bg-white border border-[#E5BAC8] rounded-lg text-xs font-semibold text-[#BE185D] inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Ajouter une question</span>
          </button>
        </div>

        {questions.map((q, qIdx) => (
          <div key={q.id} className="p-3 bg-white border border-[#F5D0DC] rounded-xl space-y-2.5">
            <div className="flex items-center gap-2">
              <span className="font-postal-mono text-xs font-bold text-[#BE185D]">Q{qIdx + 1}</span>
              <input
                type="text"
                value={q.question}
                onChange={(e) => {
                  const next = questions.map((item, i) =>
                    i === qIdx ? { ...item, question: e.target.value } : item
                  );
                  onChange({ ...value, questions: next });
                }}
                className="flex-1 px-2.5 py-1.5 bg-[#FFF9FB] border border-[#E5BAC8] rounded-lg text-xs font-semibold text-[#4A2E35]"
              />
              <button
                type="button"
                disabled={questions.length <= 1}
                onClick={() =>
                  onChange({ ...value, questions: questions.filter((_, i) => i !== qIdx) })
                }
                className="p-1 text-[#991B1B] disabled:opacity-30 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-2">
              {q.options.map((opt, oIdx) => (
                <div key={opt.id} className="p-2.5 rounded-lg bg-[#FFF9FB] border border-[#F5D0DC] space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={opt.text}
                      onChange={(e) => {
                        const next = questions.map((item, i) =>
                          i === qIdx
                            ? {
                                ...item,
                                options: item.options.map((o, oi) =>
                                  oi === oIdx ? { ...o, text: e.target.value } : o
                                ),
                              }
                            : item
                        );
                        onChange({ ...value, questions: next });
                      }}
                      placeholder="Texte de la réponse"
                      className="flex-1 px-2.5 py-1 bg-white border border-[#E5BAC8] rounded-lg text-xs text-[#4A2E35]"
                    />
                    <button
                      type="button"
                      disabled={q.options.length <= 2}
                      onClick={() => {
                        const next = questions.map((item, i) =>
                          i === qIdx
                            ? { ...item, options: item.options.filter((_, oi) => oi !== oIdx) }
                            : item
                        );
                        onChange({ ...value, questions: next });
                      }}
                      className="p-1 text-[#991B1B] disabled:opacity-30 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-bold uppercase text-[#7D5A63]">Points :</span>
                    {profiles.map((prof) => (
                      <label
                        key={prof.id}
                        className="inline-flex items-center gap-1 px-2 py-0.5 bg-white border border-[#E5BAC8] rounded-md text-[11px]"
                      >
                        <span className="truncate max-w-[110px] text-[#4A2E35]">{prof.title}</span>
                        <input
                          type="number"
                          min={0}
                          max={20}
                          value={opt.points?.[prof.id] ?? 0}
                          onChange={(e) => {
                            const pts = Math.max(0, parseInt(e.target.value, 10) || 0);
                            const next = questions.map((item, i) =>
                              i === qIdx
                                ? {
                                    ...item,
                                    options: item.options.map((o, oi) =>
                                      oi === oIdx
                                        ? { ...o, points: { ...o.points, [prof.id]: pts } }
                                        : o
                                    ),
                                  }
                                : item
                            );
                            onChange({ ...value, questions: next });
                          }}
                          className="w-10 text-center font-bold text-[#DB2777]"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={() => {
                  const next = questions.map((item, i) =>
                    i === qIdx
                      ? {
                          ...item,
                          options: [
                            ...item.options,
                            {
                              id: `${q.id}_o_${Date.now().toString(36)}`,
                              text: `Réponse ${item.options.length + 1}`,
                              points: {},
                            },
                          ],
                        }
                      : item
                  );
                  onChange({ ...value, questions: next });
                }}
                className="text-[11px] font-semibold text-[#BE185D] hover:underline cursor-pointer"
              >
                + Ajouter une réponse à cette question
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

interface EmojiGameEditorProps {
  value: AdventEmojiGameData;
  onChange: (next: AdventEmojiGameData) => void;
}

export const EmojiGameSurpriseEditor: React.FC<EmojiGameEditorProps> = ({ value, onChange }) => {
  const items = value.items || [];

  return (
    <div className="bg-[#FFF5F8] border-2 border-[#F9A8D4] rounded-2xl p-4 sm:p-5 space-y-4">
      <p className="text-xs font-bold text-[#4A2E35] uppercase tracking-wider">
        Configuration · Devinettes en émojis
      </p>

      <div>
        <label className="block text-xs font-semibold text-[#37322D] mb-1">
          Texte d’introduction (facultatif)
        </label>
        <input
          type="text"
          value={value.intro || ''}
          onChange={(e) => onChange({ ...value, intro: e.target.value })}
          className="w-full px-3 py-2 bg-white border border-[#E5BAC8] rounded-xl text-xs text-[#4A2E35]"
        />
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-[#37322D]">
            Suites d’émojis ({items.length})
          </label>
          <button
            type="button"
            onClick={() =>
              onChange({
                ...value,
                items: [
                  ...items,
                  {
                    id: `eg_${Date.now().toString(36)}`,
                    emojis: '🎄🎁',
                    acceptedAnswers: ['cadeau de noel'],
                    hint: '',
                    explanation: '',
                  },
                ],
              })
            }
            className="px-2.5 py-1 bg-white border border-[#E5BAC8] rounded-lg text-xs font-semibold text-[#BE185D] inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Ajouter une devinette</span>
          </button>
        </div>

        {items.map((item, idx) => (
          <div key={item.id || idx} className="p-3 bg-white border border-[#F5D0DC] rounded-xl space-y-2">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={item.emojis}
                onChange={(e) => {
                  const next = items.map((it, i) =>
                    i === idx ? { ...it, emojis: e.target.value } : it
                  );
                  onChange({ ...value, items: next });
                }}
                placeholder="☕🍫🔥"
                className="w-36 px-3 py-1.5 bg-[#FFF9FB] border border-[#E5BAC8] rounded-lg text-lg text-center"
              />
              <input
                type="text"
                value={item.acceptedAnswers.join(', ')}
                onChange={(e) => {
                  const list = e.target.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean);
                  const next = items.map((it, i) =>
                    i === idx ? { ...it, acceptedAnswers: list } : it
                  );
                  onChange({ ...value, items: next });
                }}
                placeholder="Réponses acceptées séparées par des virgules"
                className="flex-1 px-3 py-1.5 bg-[#FFF9FB] border border-[#E5BAC8] rounded-lg text-xs text-[#4A2E35]"
              />
              <button
                type="button"
                disabled={items.length <= 1}
                onClick={() =>
                  onChange({ ...value, items: items.filter((_, i) => i !== idx) })
                }
                className="p-1.5 text-[#991B1B] disabled:opacity-30 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={item.hint || ''}
                onChange={(e) => {
                  const next = items.map((it, i) =>
                    i === idx ? { ...it, hint: e.target.value } : it
                  );
                  onChange({ ...value, items: next });
                }}
                placeholder="Indice facultatif"
                className="px-3 py-1.5 bg-[#FFF9FB] border border-[#E5BAC8] rounded-lg text-xs text-[#4A2E35]"
              />
              <input
                type="text"
                value={item.explanation || ''}
                onChange={(e) => {
                  const next = items.map((it, i) =>
                    i === idx ? { ...it, explanation: e.target.value } : it
                  );
                  onChange({ ...value, items: next });
                }}
                placeholder="Mot d’explication après validation"
                className="px-3 py-1.5 bg-[#FFF9FB] border border-[#E5BAC8] rounded-lg text-xs text-[#4A2E35]"
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

interface OrderGiftEditorProps {
  value: AdventOrderGiftData;
  onChange: (next: AdventOrderGiftData) => void;
  onError: (msg: string) => void;
}

export const OrderGiftSurpriseEditor: React.FC<OrderGiftEditorProps> = ({
  value,
  onChange,
  onError,
}) => {
  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await compressImageFileToDataUrl(file, 1200, 0.84);
      onChange({ ...value, giftImageUrl: url });
    } catch (err: any) {
      onError(err?.message || 'Impossible de charger cette image.');
    }
  };

  return (
    <div className="bg-[#FFF5F8] border-2 border-[#F9A8D4] rounded-2xl p-4 sm:p-5 space-y-4">
      <p className="text-xs font-bold text-[#4A2E35] uppercase tracking-wider">
        Configuration · Cadeau avec commande (sans code promo)
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-[#37322D] mb-1">
            Nom du cadeau
          </label>
          <input
            type="text"
            value={value.giftName}
            onChange={(e) => onChange({ ...value, giftName: e.target.value })}
            className="w-full px-3 py-2 bg-white border border-[#E5BAC8] rounded-xl text-xs text-[#4A2E35]"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#37322D] mb-1">
            Image facultative (URL ou import)
          </label>
          <div className="flex items-center gap-2">
            <input
              type="url"
              value={value.giftImageUrl || ''}
              onChange={(e) => onChange({ ...value, giftImageUrl: e.target.value })}
              placeholder="https://..."
              className="flex-1 px-3 py-2 bg-white border border-[#E5BAC8] rounded-xl text-xs text-[#4A2E35]"
            />
            <label className="px-2.5 py-2 bg-white border border-[#E5BAC8] rounded-xl text-xs cursor-pointer hover:bg-[#FFF0F6]">
              <ImagePlus className="w-4 h-4 text-[#DB2777]" />
              <input type="file" accept="image/*" onChange={handleUploadImage} className="hidden" />
            </label>
          </div>
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-[#37322D] mb-1">
          Description du cadeau
        </label>
        <textarea
          rows={2}
          value={value.giftDescription}
          onChange={(e) => onChange({ ...value, giftDescription: e.target.value })}
          className="w-full px-3 py-2 bg-white border border-[#E5BAC8] rounded-xl text-xs text-[#4A2E35]"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-semibold text-[#37322D] mb-1">
            Minimum d’achat (facultatif)
          </label>
          <input
            type="text"
            value={value.minOrderAmount || ''}
            onChange={(e) => onChange({ ...value, minOrderAmount: e.target.value })}
            placeholder="Ex : 20 €"
            className="w-full px-3 py-2 bg-white border border-[#E5BAC8] rounded-xl text-xs text-[#4A2E35]"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#37322D] mb-1">
            Date de début
          </label>
          <input
            type="date"
            value={value.validFrom || ''}
            onChange={(e) => onChange({ ...value, validFrom: e.target.value })}
            className="w-full px-3 py-2 bg-white border border-[#E5BAC8] rounded-xl text-xs text-[#4A2E35]"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#37322D] mb-1">
            Date de fin
          </label>
          <input
            type="date"
            value={value.validTo || ''}
            onChange={(e) => onChange({ ...value, validTo: e.target.value })}
            className="w-full px-3 py-2 bg-white border border-[#E5BAC8] rounded-xl text-xs text-[#4A2E35]"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-[#37322D] mb-1">
          Conditions d’obtention
        </label>
        <textarea
          rows={2}
          value={value.conditions || ''}
          onChange={(e) => onChange({ ...value, conditions: e.target.value })}
          placeholder="Ex : Ajouté manuellement à chaque commande passée avant minuit…"
          className="w-full px-3 py-2 bg-white border border-[#E5BAC8] rounded-xl text-xs text-[#4A2E35]"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-[#37322D] mb-1">
            Lien vers la boutique
          </label>
          <input
            type="url"
            value={value.shopUrl || 'https://stickyandkawaii.eu'}
            onChange={(e) => onChange({ ...value, shopUrl: e.target.value })}
            className="w-full px-3 py-2 bg-white border border-[#E5BAC8] rounded-xl text-xs text-[#4A2E35]"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#37322D] mb-1">
            Libellé du bouton boutique
          </label>
          <input
            type="text"
            value={value.shopButtonLabel || ''}
            onChange={(e) => onChange({ ...value, shopButtonLabel: e.target.value })}
            placeholder="Accéder à la boutique"
            className="w-full px-3 py-2 bg-white border border-[#E5BAC8] rounded-xl text-xs text-[#4A2E35]"
          />
        </div>
      </div>
    </div>
  );
};
