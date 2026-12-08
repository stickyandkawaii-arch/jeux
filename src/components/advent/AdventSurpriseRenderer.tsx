import React, { useMemo, useState } from 'react';
import {
  AdventArticleData,
  AdventDay,
  AdventEmojiGameData,
  AdventOrderGiftData,
  AdventPersonalityTestData,
  AdventQuizData,
  AdventRecipeData,
} from '../../types';
import {
  computeDominantPersonalityProfile,
  createDefaultArticleData,
  createDefaultEmojiGameData,
  createDefaultOrderGiftData,
  createDefaultPersonalityTestData,
  createDefaultQuizData,
  createDefaultRecipeData,
  getEffectiveAdventSurpriseType,
  isEmojiAnswerMatch,
} from '../../utils/adventSurpriseHelpers';
import { exportRecipeToPdf } from '../../utils/recipePdfExport';
import { isSafeHttpOrRelativeUrl } from '../../utils/rewardFiles';
import {
  BookOpen,
  ChefHat,
  Clock,
  Users,
  Check,
  Sparkles,
  HelpCircle,
  RotateCcw,
  Award,
  Lightbulb,
  Send,
  ShoppingBag,
  ExternalLink,
  Calendar,
  Gift,
  CheckCircle2,
  XCircle,
  FileDown,
  Loader2,
} from 'lucide-react';
import { FestiveCornerHolly } from './FestiveDecors';

interface AdventSurpriseRendererProps {
  dayItem: AdventDay;
}

function renderInlineRichText(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={`b-${keyIdx++}`} className="font-bold text-[#1E1B18]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(
        <em key={`i-${keyIdx++}`} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    }
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function RichArticleContent({ content }: { content: string }) {
  const lines = content.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let listBuffer: string[] = [];

  const flushList = (keyPrefix: string) => {
    if (listBuffer.length === 0) return;
    blocks.push(
      <ul key={`${keyPrefix}-ul`} className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-[#2D2620]">
        {listBuffer.map((item, idx) => (
          <li key={idx} className="leading-relaxed">
            {renderInlineRichText(item)}
          </li>
        ))}
      </ul>
    );
    listBuffer = [];
  };

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushList(`b-${idx}`);
      return;
    }
    if (trimmed.startsWith('- ') || trimmed.startsWith('• ') || trimmed.startsWith('* ')) {
      listBuffer.push(trimmed.slice(2).trim());
      return;
    }
    flushList(`b-${idx}`);
    if (trimmed.startsWith('### ')) {
      blocks.push(
        <h5 key={`h3-${idx}`} className="font-editorial text-base sm:text-lg font-semibold text-[#B5354B] pt-2">
          {renderInlineRichText(trimmed.slice(4))}
        </h5>
      );
    } else if (trimmed.startsWith('## ')) {
      blocks.push(
        <h4 key={`h2-${idx}`} className="font-editorial text-lg sm:text-xl font-semibold text-[#1E1B18] pt-2">
          {renderInlineRichText(trimmed.slice(3))}
        </h4>
      );
    } else {
      blocks.push(
        <p key={`p-${idx}`} className="text-sm sm:text-base text-[#2D2620] leading-relaxed">
          {renderInlineRichText(trimmed)}
        </p>
      );
    }
  });
  flushList('end');

  return <div className="space-y-3">{blocks}</div>;
}

const ArticleSurpriseView: React.FC<{ data: AdventArticleData }> = ({ data }) => {
  const images = Array.isArray(data.images) ? data.images.filter((img) => img?.url) : [];

  return (
    <div className="bg-white/95 border-2 border-[#DFB342]/60 rounded-2xl p-5 sm:p-6 space-y-5 relative shadow-xs overflow-hidden">
      <FestiveCornerHolly position="top-right" size={38} className="absolute top-1 right-1 opacity-60 pointer-events-none" />
      <div className="flex items-start gap-3 border-b border-[#E5DDD0] pb-3.5">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#1B4D3B] to-[#123629] border-2 border-[#DFB342] text-white flex items-center justify-center shrink-0 shadow-xs">
          <BookOpen className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#1B4D3B] flex items-center gap-1">
            <span className="text-[#DFB342]">✦</span>
            <span>Article & Découverte</span>
          </p>
          {data.innerTitle && (
            <h4 className="font-editorial text-xl sm:text-2xl font-bold text-[#1E1B18] leading-snug mt-0.5">
              {data.innerTitle}
            </h4>
          )}
        </div>
      </div>

      {data.richContent && <RichArticleContent content={data.richContent} />}

      {images.length > 0 && (
        <div className={`grid gap-4 pt-1 ${images.length > 1 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
          {images.map((img, idx) => (
            <figure
              key={idx}
              className="rounded-2xl overflow-hidden border border-[#E5DDD0] bg-[#FAF7F2]"
            >
              <img
                src={img.url}
                alt={img.caption || `Illustration ${idx + 1}`}
                referrerPolicy="no-referrer"
                className="w-full max-h-72 object-cover"
              />
              {img.caption && (
                <figcaption className="px-3.5 py-2 text-xs text-[#5C534A] italic text-center">
                  {img.caption}
                </figcaption>
              )}
            </figure>
          ))}
        </div>
      )}
    </div>
  );
};

const RecipeSurpriseView: React.FC<{ data: AdventRecipeData; dayNumber?: number }> = ({
  data,
  dayNumber,
}) => {
  const [checkedIngredients, setCheckedIngredients] = useState<Record<number, boolean>>({});
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const toggleIngredient = (idx: number) => {
    setCheckedIngredients((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const handleExportPdf = async () => {
    if (isExportingPdf) return;
    setPdfError(null);
    setIsExportingPdf(true);
    try {
      await exportRecipeToPdf(data, { dayNumber });
    } catch (err: any) {
      setPdfError(err?.message || 'Impossible de générer le PDF pour le moment.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="bg-white/95 border-2 border-[#DFB342]/60 rounded-2xl overflow-hidden space-y-5 p-5 sm:p-6 relative shadow-xs">
      <FestiveCornerHolly position="top-right" size={38} className="absolute top-1 right-1 opacity-60 pointer-events-none" />
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-[#E5DDD0] pb-4">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#D97706] to-[#B45309] border-2 border-[#DFB342] text-white flex items-center justify-center shrink-0 shadow-xs">
            <ChefHat className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#B45309] flex items-center gap-1">
              <span className="text-[#DFB342]">✦</span>
              <span>Recette festive de l’atelier</span>
            </p>
            <h4 className="font-editorial text-xl sm:text-2xl font-bold text-[#1E1B18] leading-snug mt-0.5 break-words">
              {data.name}
            </h4>
          </div>
        </div>

        <button
          type="button"
          onClick={handleExportPdf}
          disabled={isExportingPdf}
          className="self-start px-3.5 py-2 rounded-xl border-2 border-[#DFB342]/60 bg-[#FAF5EC] hover:bg-[#1B4D3B] hover:text-white hover:border-[#1B4D3B] disabled:opacity-60 text-[#1B4D3B] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all shrink-0 whitespace-nowrap shadow-2xs"
          title="Télécharger la fiche recette au format PDF pour l’imprimer"
        >
          {isExportingPdf ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <FileDown className="w-3.5 h-3.5" />
          )}
          <span>{isExportingPdf ? 'Génération…' : 'Exporter en PDF'}</span>
        </button>
      </div>

      {pdfError && (
        <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs font-semibold text-[#991B1B]">
          {pdfError}
        </div>
      )}

      {data.photoUrl && (
        <div className="rounded-2xl overflow-hidden border border-[#E5DDD0]">
          <img
            src={data.photoUrl}
            alt={data.name}
            referrerPolicy="no-referrer"
            className="w-full max-h-72 object-cover"
          />
        </div>
      )}

      {/* Info strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {data.servings && (
          <div className="px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] flex items-center gap-2.5 text-xs">
            <Users className="w-4 h-4 text-[#B5354B] shrink-0" />
            <div>
              <span className="text-[10px] uppercase font-bold text-[#6E655B] block">Portions</span>
              <span className="font-semibold text-[#1E1B18]">{data.servings}</span>
            </div>
          </div>
        )}
        {data.prepTime && (
          <div className="px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] flex items-center gap-2.5 text-xs">
            <Clock className="w-4 h-4 text-[#215847] shrink-0" />
            <div>
              <span className="text-[10px] uppercase font-bold text-[#6E655B] block">Préparation</span>
              <span className="font-semibold text-[#1E1B18]">{data.prepTime}</span>
            </div>
          </div>
        )}
        {data.cookTime && (
          <div className="px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] flex items-center gap-2.5 text-xs">
            <Clock className="w-4 h-4 text-[#B45309] shrink-0" />
            <div>
              <span className="text-[10px] uppercase font-bold text-[#6E655B] block">Cuisson</span>
              <span className="font-semibold text-[#1E1B18]">{data.cookTime}</span>
            </div>
          </div>
        )}
      </div>

      {/* Ingredients */}
      {data.ingredients.length > 0 && (
        <div className="space-y-2.5">
          <h5 className="font-editorial text-base font-semibold text-[#1E1B18]">
            Ingrédients
          </h5>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {data.ingredients.map((ing, idx) => {
              const checked = Boolean(checkedIngredients[idx]);
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => toggleIngredient(idx)}
                  className={`px-3 py-2 rounded-xl border text-left text-xs flex items-center gap-2.5 transition-colors cursor-pointer ${
                    checked
                      ? 'bg-[#EEF5F1] border-[#84B89E] text-[#1E4D3B] line-through'
                      : 'bg-[#FAF7F2] border-[#E5DDD0] text-[#1E1B18] hover:bg-[#FDF6E8]'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 ${
                      checked
                        ? 'bg-[#215847] border-[#215847] text-white'
                        : 'bg-white border-[#C9B99F]'
                    }`}
                  >
                    {checked && <Check className="w-3 h-3" />}
                  </span>
                  <span className="min-w-0">
                    {ing.quantity && (
                      <strong className="font-bold mr-1.5">{ing.quantity}</strong>
                    )}
                    <span>{ing.name}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Steps */}
      {data.steps.length > 0 && (
        <div className="space-y-3">
          <h5 className="font-editorial text-base font-semibold text-[#1E1B18]">
            Étapes de préparation
          </h5>
          <ol className="space-y-2.5">
            {data.steps.map((step, idx) => (
              <li
                key={idx}
                className="flex items-start gap-3 p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0]"
              >
                <span className="w-6 h-6 rounded-full bg-[#B5354B] ring-2 ring-[#DFB342]/60 text-white font-postal-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  {idx + 1}
                </span>
                <p className="text-xs sm:text-sm text-[#1E1B18] leading-relaxed">
                  {step}
                </p>
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* Tips */}
      {data.tips && (
        <div className="p-4 rounded-2xl bg-[#FDF6E8] border border-[#DFB342] flex items-start gap-3">
          <Lightbulb className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="text-xs font-bold text-[#92400E]">Conseil de l’atelier</p>
            <p className="text-xs sm:text-sm text-[#78350F] leading-relaxed whitespace-pre-line">
              {data.tips}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

const QuizSurpriseView: React.FC<{ data: AdventQuizData }> = ({ data }) => {
  const questions = data.questions || [];
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [isFinished, setIsFinished] = useState(false);

  const currentQuestion = questions[currentIndex];
  const selectedForCurrent = selectedAnswers[currentIndex];
  const hasAnsweredCurrent = selectedForCurrent !== undefined;

  const score = useMemo(() => {
    return questions.reduce((acc, q, idx) => {
      return acc + (selectedAnswers[idx] === q.correctIndex ? 1 : 0);
    }, 0);
  }, [questions, selectedAnswers]);

  const percentage = questions.length > 0 ? Math.round((score / questions.length) * 100) : 0;

  const resultFeedback = useMemo(() => {
    const tiers = [...(data.resultMessages || [])].sort(
      (a, b) => b.minPercentage - a.minPercentage
    );
    const matched = tiers.find((t) => percentage >= t.minPercentage);
    if (matched) return matched;
    if (percentage >= 80) {
      return {
        title: 'Excellent résultat !',
        message: 'Bravo ! Tu as presque tout juste sur ce quiz de l’Avent.',
      };
    }
    if (percentage >= 50) {
      return {
        title: 'Bien joué !',
        message: 'Un joli score festif ! Tu peux retenter pour viser le sans-faute.',
      };
    }
    return {
      title: 'Belle participation !',
      message: 'Recommence le quiz pour améliorer ton score !',
    };
  }, [data.resultMessages, percentage]);

  const handleRestart = () => {
    setSelectedAnswers({});
    setCurrentIndex(0);
    setIsFinished(false);
  };

  if (questions.length === 0) {
    return (
      <div className="bg-white border border-[#E5DDD0] rounded-2xl p-5 text-xs text-[#6E655B]">
        Aucune question configurée pour ce quiz.
      </div>
    );
  }

  return (
    <div className="bg-white border-2 border-[#E2D5C0] rounded-2xl p-5 sm:p-6 space-y-5">
      <div className="flex items-center justify-between gap-3 border-b border-[#E5DDD0] pb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#FDF3DF] border border-[#DFB342] text-[#B5354B] flex items-center justify-center shrink-0">
            <HelpCircle className="w-4 h-4" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#215847]">
              Quiz de l’Avent
            </p>
            {data.intro && <p className="text-xs text-[#5C534A]">{data.intro}</p>}
          </div>
        </div>
        {!isFinished && (
          <span className="font-postal-mono text-xs font-bold text-[#B5354B] shrink-0">
            {currentIndex + 1} / {questions.length}
          </span>
        )}
      </div>

      {isFinished ? (
        <div className="text-center space-y-4 py-3">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#FDF3DF] border-2 border-dashed border-[#DFB342] flex items-center justify-center text-[#B5354B]">
            <Award className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <p className="font-postal-mono text-2xl font-bold text-[#215847]">
              {score} / {questions.length} ({percentage}%)
            </p>
            <h4 className="font-editorial text-xl font-semibold text-[#1E1B18]">
              {resultFeedback.title}
            </h4>
            <p className="text-sm text-[#5C534A] max-w-md mx-auto leading-relaxed">
              {resultFeedback.message}
            </p>
          </div>
          <button
            type="button"
            onClick={handleRestart}
            className="px-5 py-2.5 rounded-xl bg-[#215847] hover:bg-[#184336] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Recommencer le quiz</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="h-1.5 w-full bg-[#EFEAE1] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#215847] transition-all duration-300"
              style={{ width: `${((currentIndex + 1) / questions.length) * 100}%` }}
            />
          </div>

          <h4 className="font-editorial text-lg font-semibold text-[#1E1B18] leading-snug">
            {currentQuestion.question}
          </h4>

          <div className="space-y-2">
            {currentQuestion.options.map((opt, optIdx) => {
              const isSelected = selectedForCurrent === optIdx;
              const isCorrect = currentQuestion.correctIndex === optIdx;
              let btnStyle =
                'bg-[#FAF7F2] border-[#E5DDD0] text-[#1E1B18] hover:bg-[#FDF6E8] hover:border-[#DFB342]';

              if (hasAnsweredCurrent) {
                if (isCorrect) {
                  btnStyle = 'bg-[#EEF5F1] border-[#34A874] text-[#1B4332] font-semibold';
                } else if (isSelected && !isCorrect) {
                  btnStyle = 'bg-[#FEF2F2] border-[#F87171] text-[#991B1B]';
                } else {
                  btnStyle = 'bg-white border-[#E5DDD0]/60 text-[#8B8175]';
                }
              }

              return (
                <button
                  key={optIdx}
                  type="button"
                  disabled={hasAnsweredCurrent}
                  onClick={() =>
                    setSelectedAnswers((prev) => ({ ...prev, [currentIndex]: optIdx }))
                  }
                  className={`w-full px-4 py-3 rounded-xl border-2 text-left text-xs sm:text-sm flex items-center justify-between gap-3 transition-all ${
                    hasAnsweredCurrent ? 'cursor-default' : 'cursor-pointer'
                  } ${btnStyle}`}
                >
                  <span>{opt}</span>
                  {hasAnsweredCurrent && isCorrect && (
                    <CheckCircle2 className="w-4 h-4 text-[#215847] shrink-0" />
                  )}
                  {hasAnsweredCurrent && isSelected && !isCorrect && (
                    <XCircle className="w-4 h-4 text-[#DC2626] shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {hasAnsweredCurrent && (
            <div className="space-y-3 pt-1">
              <div
                className={`p-3.5 rounded-xl border text-xs leading-relaxed ${
                  selectedForCurrent === currentQuestion.correctIndex
                    ? 'bg-[#EEF5F1] border-[#B8D2C5] text-[#1B4332]'
                    : 'bg-[#FDF2F4] border-[#E8BAC2] text-[#1E1B18]'
                }`}
              >
                <p className="font-bold mb-0.5">
                  {selectedForCurrent === currentQuestion.correctIndex
                    ? 'Bonne réponse !'
                    : `La bonne réponse était : ${currentQuestion.options[currentQuestion.correctIndex] || ''}`}
                </p>
                {currentQuestion.explanation && <p>{currentQuestion.explanation}</p>}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    if (currentIndex < questions.length - 1) {
                      setCurrentIndex((i) => i + 1);
                    } else {
                      setIsFinished(true);
                    }
                  }}
                  className="px-5 py-2.5 rounded-xl bg-[#215847] hover:bg-[#184336] text-white text-xs font-semibold cursor-pointer transition-colors"
                >
                  {currentIndex < questions.length - 1 ? 'Question suivante →' : 'Voir mon score →'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const PersonalityTestSurpriseView: React.FC<{ data: AdventPersonalityTestData }> = ({ data }) => {
  const questions = data.questions || [];
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOptionIds, setSelectedOptionIds] = useState<Record<string, string>>({});
  const [isFinished, setIsFinished] = useState(false);

  const currentQuestion = questions[currentIndex];

  const { winner } = useMemo(
    () => computeDominantPersonalityProfile(data, selectedOptionIds),
    [data, selectedOptionIds]
  );

  const handleChooseOption = (optionId: string) => {
    if (!currentQuestion) return;
    const nextMap = { ...selectedOptionIds, [currentQuestion.id]: optionId };
    setSelectedOptionIds(nextMap);
    if (currentIndex < questions.length - 1) {
      setCurrentIndex((i) => i + 1);
    } else {
      setIsFinished(true);
    }
  };

  const handleRestart = () => {
    setSelectedOptionIds({});
    setCurrentIndex(0);
    setIsFinished(false);
  };

  if (questions.length === 0 || data.profiles.length === 0) {
    return (
      <div className="bg-white border border-[#E5DDD0] rounded-2xl p-5 text-xs text-[#6E655B]">
        Ce test de personnalité est en cours de préparation.
      </div>
    );
  }

  return (
    <div className="bg-white border-2 border-[#E2D5C0] rounded-2xl p-5 sm:p-6 space-y-5">
      <div className="flex items-center justify-between gap-3 border-b border-[#E5DDD0] pb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#EEF5F1] border border-[#B8D2C5] text-[#215847] flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#215847]">
              Test de personnalité
            </p>
            {data.intro && <p className="text-xs text-[#5C534A]">{data.intro}</p>}
          </div>
        </div>
        {!isFinished && (
          <span className="font-postal-mono text-xs font-bold text-[#B5354B] shrink-0">
            {currentIndex + 1} / {questions.length}
          </span>
        )}
      </div>

      {isFinished && winner ? (
        <div className="space-y-4 text-center py-2">
          <p className="text-xs font-bold uppercase tracking-wider text-[#215847]">
            Ton profil dominant
          </p>
          <h4 className="font-editorial text-2xl font-semibold text-[#1E1B18]">
            {winner.title}
          </h4>
          {winner.imageUrl && (
            <div className="rounded-2xl overflow-hidden border border-[#E5DDD0] max-w-md mx-auto">
              <img
                src={winner.imageUrl}
                alt={winner.title}
                referrerPolicy="no-referrer"
                className="w-full max-h-60 object-cover"
              />
            </div>
          )}
          <p className="text-sm text-[#2D2620] leading-relaxed max-w-lg mx-auto">
            {winner.description}
          </p>
          <button
            type="button"
            onClick={handleRestart}
            className="px-5 py-2.5 rounded-xl bg-[#B5354B] hover:bg-[#992330] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Recommencer le test</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="h-1.5 w-full bg-[#EFEAE1] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#B5354B] transition-all duration-300"
              style={{ width: `${((currentIndex + 1) / questions.length) * 100}%` }}
            />
          </div>

          <h4 className="font-editorial text-lg font-semibold text-[#1E1B18] leading-snug">
            {currentQuestion.question}
          </h4>

          <div className="space-y-2">
            {currentQuestion.options.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleChooseOption(opt.id)}
                className="w-full px-4 py-3 rounded-xl border-2 border-[#E5DDD0] bg-[#FAF7F2] hover:bg-[#FDF6E8] hover:border-[#DFB342] text-left text-xs sm:text-sm font-medium text-[#1E1B18] transition-all cursor-pointer"
              >
                {opt.text}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

const EmojiGameSurpriseView: React.FC<{ data: AdventEmojiGameData }> = ({ data }) => {
  const items = data.items || [];
  const [currentIndex, setCurrentIndex] = useState(0);
  const [inputVal, setInputVal] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [results, setResults] = useState<
    Record<number, { userAnswer: string; isCorrect: boolean }>
  >({});
  const [isFinished, setIsFinished] = useState(false);

  const currentItem = items[currentIndex];
  const currentResult = results[currentIndex];
  const score = items.filter((_, idx) => results[idx]?.isCorrect).length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentItem || currentResult || !inputVal.trim()) return;
    const isCorrect = isEmojiAnswerMatch(inputVal, currentItem.acceptedAnswers);
    setResults((prev) => ({
      ...prev,
      [currentIndex]: { userAnswer: inputVal.trim(), isCorrect },
    }));
  };

  const handleNext = () => {
    if (currentIndex < items.length - 1) {
      setCurrentIndex((i) => i + 1);
      setInputVal('');
      setShowHint(false);
    } else {
      setIsFinished(true);
    }
  };

  const handleRestart = () => {
    setCurrentIndex(0);
    setInputVal('');
    setShowHint(false);
    setResults({});
    setIsFinished(false);
  };

  if (items.length === 0) {
    return (
      <div className="bg-white border border-[#E5DDD0] rounded-2xl p-5 text-xs text-[#6E655B]">
        Aucune devinette en émojis configurée.
      </div>
    );
  }

  return (
    <div className="bg-white border-2 border-[#E2D5C0] rounded-2xl p-5 sm:p-6 space-y-5">
      <div className="flex items-center justify-between gap-3 border-b border-[#E5DDD0] pb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#FDF3DF] border border-[#DFB342] text-[#B5354B] flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#B5354B]">
              Devinettes en émojis
            </p>
            {data.intro && <p className="text-xs text-[#5C534A]">{data.intro}</p>}
          </div>
        </div>
        {!isFinished && (
          <span className="font-postal-mono text-xs font-bold text-[#215847] shrink-0">
            {currentIndex + 1} / {items.length}
          </span>
        )}
      </div>

      {isFinished ? (
        <div className="space-y-4 py-2">
          <div className="text-center space-y-1.5">
            <p className="font-postal-mono text-2xl font-bold text-[#215847]">
              Score final : {score} / {items.length}
            </p>
            <p className="text-sm text-[#5C534A]">
              {score === items.length
                ? 'Carton plein ! Tu as décodé toutes les suites d’émojis.'
                : 'Voici le récapitulatif des réponses :'}
            </p>
          </div>

          <div className="space-y-2">
            {items.map((item, idx) => {
              const r = results[idx];
              return (
                <div
                  key={item.id || idx}
                  className={`p-3 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-2 ${
                    r?.isCorrect
                      ? 'bg-[#EEF5F1] border-[#B8D2C5] text-[#1B4332]'
                      : 'bg-[#FDF2F4] border-[#E8BAC2] text-[#1E1B18]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-xl">{item.emojis}</span>
                    <div>
                      <p className="font-bold">
                        Réponse : {item.acceptedAnswers[0] || ''}
                      </p>
                      {r && !r.isCorrect && (
                        <p className="text-[11px] text-[#991B1B]">
                          Ta proposition : « {r.userAnswer} »
                        </p>
                      )}
                    </div>
                  </div>
                  {r?.isCorrect ? (
                    <CheckCircle2 className="w-4 h-4 text-[#215847]" />
                  ) : (
                    <XCircle className="w-4 h-4 text-[#DC2626]" />
                  )}
                </div>
              );
            })}
          </div>

          <div className="text-center pt-1">
            <button
              type="button"
              onClick={handleRestart}
              className="px-5 py-2.5 rounded-xl bg-[#215847] hover:bg-[#184336] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Rejouer</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="p-6 rounded-2xl bg-[#FAF7F2] border-2 border-dashed border-[#DFB342] text-center space-y-2">
            <p className="text-4xl sm:text-5xl tracking-widest select-none">
              {currentItem.emojis}
            </p>
            {currentItem.hint && (
              <div>
                {showHint ? (
                  <p className="text-xs font-medium text-[#92400E] bg-[#FDF6E8] border border-[#DFB342] rounded-lg px-3 py-1.5 inline-block mt-2">
                    Indice : {currentItem.hint}
                  </p>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowHint(true)}
                    className="text-xs font-semibold text-[#B5354B] hover:underline inline-flex items-center gap-1 mt-2 cursor-pointer"
                  >
                    <Lightbulb className="w-3.5 h-3.5" />
                    <span>Afficher un indice</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {!currentResult ? (
            <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={inputVal}
                onChange={(e) => setInputVal(e.target.value)}
                placeholder="Tape ta réponse…"
                className="flex-1 px-4 py-2.5 bg-white border-2 border-[#D6CEC2] rounded-xl text-sm text-[#1E1B18] focus:outline-none focus:border-[#215847]"
              />
              <button
                type="submit"
                disabled={!inputVal.trim()}
                className="px-5 py-2.5 rounded-xl bg-[#215847] hover:bg-[#184336] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Valider</span>
              </button>
            </form>
          ) : (
            <div className="space-y-3">
              <div
                className={`p-4 rounded-xl border text-xs space-y-1 ${
                  currentResult.isCorrect
                    ? 'bg-[#EEF5F1] border-[#B8D2C5] text-[#1B4332]'
                    : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                }`}
              >
                <p className="font-bold text-sm">
                  {currentResult.isCorrect ? 'Bravo, c’est exact !' : 'Pas tout à fait !'}
                </p>
                <p>
                  Réponse attendue :{' '}
                  <strong>{currentItem.acceptedAnswers[0] || ''}</strong>
                </p>
                {currentItem.explanation && <p>{currentItem.explanation}</p>}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleNext}
                  className="px-5 py-2.5 rounded-xl bg-[#215847] hover:bg-[#184336] text-white text-xs font-semibold cursor-pointer"
                >
                  {currentIndex < items.length - 1
                    ? 'Devinette suivante →'
                    : 'Voir mon score final →'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const OrderGiftSurpriseView: React.FC<{ data: AdventOrderGiftData }> = ({ data }) => {
  const shopUrl =
    data.shopUrl && isSafeHttpOrRelativeUrl(data.shopUrl)
      ? data.shopUrl
      : 'https://stickyandkawaii.eu';

  const validityText = useMemo(() => {
    if (data.validityLabel?.trim()) return data.validityLabel.trim();
    if (data.validFrom && data.validTo) {
      return `Du ${new Date(data.validFrom).toLocaleDateString('fr-FR')} au ${new Date(data.validTo).toLocaleDateString('fr-FR')}`;
    }
    if (data.validFrom) {
      return `À partir du ${new Date(data.validFrom).toLocaleDateString('fr-FR')}`;
    }
    if (data.validTo) {
      return `Jusqu’au ${new Date(data.validTo).toLocaleDateString('fr-FR')}`;
    }
    return '';
  }, [data.validFrom, data.validTo, data.validityLabel]);

  return (
    <div className="bg-white border-2 border-[#E2D5C0] rounded-2xl p-5 sm:p-6 space-y-5">
      <div className="flex items-start gap-3 border-b border-[#E5DDD0] pb-3.5">
        <div className="w-9 h-9 rounded-xl bg-[#FDF2F4] border border-[#E8BAC2] text-[#B5354B] flex items-center justify-center shrink-0">
          <Gift className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#B5354B]">
            Cadeau avec ta commande
          </p>
          <h4 className="font-editorial text-xl sm:text-2xl font-semibold text-[#1E1B18] leading-snug mt-0.5">
            {data.giftName}
          </h4>
        </div>
      </div>

      {data.giftImageUrl && (
        <div className="rounded-2xl overflow-hidden border border-[#E5DDD0]">
          <img
            src={data.giftImageUrl}
            alt={data.giftName}
            referrerPolicy="no-referrer"
            className="w-full max-h-72 object-cover"
          />
        </div>
      )}

      {data.giftDescription && (
        <p className="text-sm sm:text-base text-[#2D2620] leading-relaxed whitespace-pre-line">
          {data.giftDescription}
        </p>
      )}

      <div className="p-4 rounded-2xl bg-[#EEF5F1] border border-[#B8D2C5] text-[#1B4332] text-xs sm:text-sm font-semibold flex items-start gap-2.5">
        <CheckCircle2 className="w-4 h-4 text-[#215847] shrink-0 mt-0.5" />
        <span>
          Aucun code promotionnel nécessaire : ce cadeau sera ajouté manuellement à ta commande !
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {data.minOrderAmount && (
          <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] space-y-0.5 text-xs">
            <span className="text-[10px] uppercase font-bold text-[#6E655B] block">
              Minimum d’achat
            </span>
            <span className="font-bold text-[#1E1B18]">{data.minOrderAmount}</span>
          </div>
        )}

        {validityText && (
          <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] space-y-0.5 text-xs">
            <span className="text-[10px] uppercase font-bold text-[#6E655B] flex items-center gap-1">
              <Calendar className="w-3 h-3 text-[#B5354B]" />
              <span>Dates de validité</span>
            </span>
            <span className="font-bold text-[#1E1B18]">{validityText}</span>
          </div>
        )}
      </div>

      {data.conditions && (
        <div className="p-3.5 rounded-xl bg-[#FDF6E8] border border-[#DFB342] text-xs text-[#78350F] space-y-1">
          <p className="font-bold text-[#92400E]">Conditions d’obtention</p>
          <p className="leading-relaxed whitespace-pre-line">{data.conditions}</p>
        </div>
      )}

      <div className="pt-1">
        <a
          href={shopUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="px-5 py-3 bg-[#B5354B] hover:bg-[#992330] text-white text-xs sm:text-sm font-semibold rounded-xl transition-colors inline-flex items-center gap-2 shadow-xs"
        >
          <ShoppingBag className="w-4 h-4" />
          <span>{data.shopButtonLabel || 'Accéder à la boutique Sticky & Kawaii'}</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </div>
  );
};

export const AdventSurpriseRenderer: React.FC<AdventSurpriseRendererProps> = ({ dayItem }) => {
  const effectiveType = getEffectiveAdventSurpriseType(dayItem);

  if (effectiveType === 'article') {
    return <ArticleSurpriseView data={dayItem.articleData || createDefaultArticleData()} />;
  }
  if (effectiveType === 'recipe') {
    return <RecipeSurpriseView data={dayItem.recipeData || createDefaultRecipeData()} dayNumber={dayItem.day} />;
  }
  if (effectiveType === 'quiz') {
    return <QuizSurpriseView data={dayItem.quizData || createDefaultQuizData()} />;
  }
  if (effectiveType === 'personality_test') {
    return <PersonalityTestSurpriseView data={dayItem.personalityTestData || createDefaultPersonalityTestData()} />;
  }
  if (effectiveType === 'emoji_game') {
    return <EmojiGameSurpriseView data={dayItem.emojiGameData || createDefaultEmojiGameData()} />;
  }
  if (effectiveType === 'order_gift') {
    return <OrderGiftSurpriseView data={dayItem.orderGiftData || createDefaultOrderGiftData()} />;
  }

  return null;
};
