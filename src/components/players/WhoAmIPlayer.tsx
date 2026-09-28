import React, { useState, useEffect } from 'react';
import { Trophy, RefreshCw, HelpCircle, CheckCircle2, ChevronDown, Lightbulb } from 'lucide-react';

interface WhoAmIRound {
  id: string;
  answer: string;
  emoji: string;
  clues: string[];
  options: string[];
}

interface WhoAmIPlayerProps {
  gameData?: any;
  title: string;
  description: string;
  onComplete: (score: number, maxScore: number, timeSpent: number) => void;
  isPaused?: boolean;
}

const DEFAULT_ROUNDS: WhoAmIRound[] = [
  {
    id: 'who1',
    answer: "L'Escargot",
    emoji: "🐌",
    clues: [
      "Indice 1 : Je me déplace très lentement et je laisse une trace brillante derrière moi.",
      "Indice 2 : Je transporte ma maison permanente sur mon dos partout où je vais.",
      "Indice 3 : Mes yeux sont situés au bout de deux antennes rétractables.",
      "Indice 4 : Je raffole de la salade fraîche et des temps pluvieux !"
    ],
    options: ["La Tortue", "L'Escargot", "Le Hérisson", "La Chenille"]
  },
  {
    id: 'who2',
    answer: "La Fraise",
    emoji: "🍓",
    clues: [
      "Indice 1 : Je suis d'un rouge écarlate éclatant et je porte un petit chapeau vert feuillu.",
      "Indice 2 : Contrairement à la plupart des fruits, mes petites graines dorées sont à l'extérieur.",
      "Indice 3 : Les desserts gourmands et les tartes d'été m'adorent avec de la crème fouettée.",
      "Indice 4 : Je suis le fruit emblématique préféré des animaux mignons de la Gazette !"
    ],
    options: ["La Cerise", "La Fraise", "La Pomme", "La Tomate"]
  },
  {
    id: 'who3',
    answer: "L'Étoile",
    emoji: "⭐",
    clues: [
      "Indice 1 : On m'aperçoit principalement dans le ciel quand la nuit tombe.",
      "Indice 2 : J'ai généralement cinq branches pointues dans les contes et dessins animés.",
      "Indice 3 : On fait souvent un vœu secret quand l'une d'entre nous semble traverser le ciel.",
      "Indice 4 : Je brille comme un diamant céleste pour guider les rêves des dormeurs."
    ],
    options: ["La Lune", "L'Étoile", "La Luciole", "Le Phare"]
  }
];

export const WhoAmIPlayer: React.FC<WhoAmIPlayerProps> = ({
  gameData,
  title,
  description,
  onComplete,
  isPaused = false
}) => {
  const rounds: WhoAmIRound[] = gameData?.rounds || DEFAULT_ROUNDS;
  const [currentRoundIdx, setCurrentRoundIdx] = useState(0);
  const [revealedCluesCount, setRevealedCluesCount] = useState(1);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [totalScore, setTotalScore] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [isCompleted, setIsCompleted] = useState(false);

  const currentRound = rounds[currentRoundIdx];

  useEffect(() => {
    if (isCompleted || isPaused) return;
    const timer = setInterval(() => setSeconds(s => s + 1), 1000);
    return () => clearInterval(timer);
  }, [isCompleted, isPaused]);

  const handleRevealClue = () => {
    if (revealedCluesCount < currentRound.clues.length) {
      setRevealedCluesCount(c => c + 1);
    }
  };

  const handleGuess = (option: string) => {
    if (selectedOption !== null || isCompleted) return;
    setSelectedOption(option);

    const isCorrect = option.toLowerCase() === currentRound.answer.toLowerCase();
    if (isCorrect) {
      // Score calculation: more points for fewer clues revealed (100 for 1 clue, 75 for 2, 50 for 3, 25 for 4)
      const points = Math.max(25, 125 - revealedCluesCount * 25);
      setTotalScore(s => s + points);
    }
  };

  const handleNextRound = () => {
    if (currentRoundIdx + 1 < rounds.length) {
      setCurrentRoundIdx(i => i + 1);
      setRevealedCluesCount(1);
      setSelectedOption(null);
    } else {
      setIsCompleted(true);
      onComplete(totalScore, rounds.length * 100, seconds);
    }
  };

  const handleReset = () => {
    setCurrentRoundIdx(0);
    setRevealedCluesCount(1);
    setSelectedOption(null);
    setTotalScore(0);
    setSeconds(0);
    setIsCompleted(false);
  };

  return (
    <div className="w-full max-w-2xl mx-auto bg-white rounded-3xl p-6 sm:p-8 shadow-md border border-slate-100 flex flex-col items-center">
      {/* Title */}
      <div className="text-center mb-4">
        <h2 className="text-base sm:text-2xl md:text-3xl font-black text-slate-900 tracking-tight leading-snug flex items-center justify-center gap-2">
          <span>🎭</span> {title}
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1">{description}</p>
      </div>

      {/* Progress Bar */}
      <div className="w-full flex items-center justify-between bg-amber-50/80 border border-amber-100 px-4 py-2.5 rounded-2xl mb-6 text-xs sm:text-sm font-bold text-amber-900">
        <div>Énigme : <span className="text-amber-600 font-black">{currentRoundIdx + 1} / {rounds.length}</span></div>
        <div>Score : <span className="text-emerald-600 font-black">{totalScore} pts</span></div>
        <div>Temps : <span className="text-slate-600 font-black">{seconds}s</span></div>
      </div>

      {!isCompleted ? (
        <div className="w-full flex flex-col items-center space-y-5">
          {/* Mystery Avatar */}
          <div className="w-20 h-20 bg-amber-100/70 border-2 border-amber-300 rounded-3xl flex items-center justify-center shadow-xs">
            <span className="text-4xl">
              {selectedOption === currentRound.answer ? currentRound.emoji : '❓'}
            </span>
          </div>

          {/* Clues Stack */}
          <div className="w-full space-y-2.5">
            {currentRound.clues.map((clue, idx) => {
              const isRevealed = idx < revealedCluesCount;
              return (
                <div
                  key={idx}
                  className={`p-3.5 sm:p-4 rounded-2xl border transition-all text-xs sm:text-sm ${
                    isRevealed
                      ? 'bg-amber-50/60 border-amber-200 text-slate-800 font-bold shadow-2xs'
                      : 'bg-slate-50 border-dashed border-slate-200 text-slate-400 font-medium opacity-60'
                  }`}
                >
                  {isRevealed ? (
                    <div className="flex items-start gap-2">
                      <span className="text-amber-600 font-black shrink-0">💡</span>
                      <span>{clue}</span>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between text-xs">
                      <span>Indice {idx + 1} (masqué)</span>
                      <span className="text-[10px] text-slate-400">Coûte des points</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Reveal Next Clue button */}
          {selectedOption === null && revealedCluesCount < currentRound.clues.length && (
            <button
              onClick={handleRevealClue}
              className="px-4 py-2 bg-white hover:bg-amber-50 text-amber-700 border border-amber-300 rounded-xl font-bold text-xs shadow-2xs transition-all cursor-pointer flex items-center gap-1.5"
            >
              <Lightbulb className="w-3.5 h-3.5" />
              <span>Révéler l’indice suivant ({revealedCluesCount + 1}/{currentRound.clues.length})</span>
            </button>
          )}

          {/* Options choices */}
          <div className="w-full pt-2">
            <div className="text-xs font-black text-slate-700 text-center mb-3">
              Avez-vous deviné qui je suis ?
            </div>
            <div className="grid grid-cols-2 gap-3 max-w-md mx-auto">
              {currentRound.options.map((opt, idx) => {
                const isSelected = selectedOption === opt;
                const isCorrect = opt === currentRound.answer;
                let btnStyle = 'bg-white hover:bg-amber-50/50 border-slate-200 text-slate-800';

                if (selectedOption !== null) {
                  if (isCorrect) {
                    btnStyle = 'bg-emerald-100 border-emerald-400 text-emerald-900 font-black ring-2 ring-emerald-300';
                  } else if (isSelected) {
                    btnStyle = 'bg-rose-100 border-rose-400 text-rose-800 font-black ring-2 ring-rose-300';
                  } else {
                    btnStyle = 'bg-slate-100 border-slate-200 text-slate-400 opacity-60';
                  }
                }

                return (
                  <button
                    key={idx}
                    disabled={selectedOption !== null}
                    onClick={() => handleGuess(opt)}
                    className={`py-3 px-3 rounded-2xl border-2 font-bold text-xs sm:text-sm shadow-xs transition-all cursor-pointer text-center ${btnStyle}`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Result card */}
          {selectedOption !== null && (
            <div className={`w-full p-4 rounded-2xl border text-center space-y-2 animate-fade-in ${
              selectedOption === currentRound.answer
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}>
              <div className="font-black text-sm">
                {selectedOption === currentRound.answer
                  ? `Bravo ! C'était bien ${currentRound.answer} ! (+${Math.max(25, 125 - revealedCluesCount * 25)} pts)`
                  : `Dommage ! La bonne réponse était ${currentRound.answer}.`}
              </div>
              <button
                onClick={handleNextRound}
                className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white font-black text-xs rounded-xl shadow-xs transition-all cursor-pointer"
              >
                {currentRoundIdx + 1 < rounds.length ? 'Énigme Suivante' : 'Voir mon Score'}
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="w-full bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-6 text-center space-y-3 animate-fade-in shadow-xs">
          <div className="text-4xl">🎭</div>
          <h3 className="text-xl font-black text-emerald-800">Toutes les énigmes sont démasquées !</h3>
          <p className="text-sm text-emerald-700 font-medium">
            Score total : <span className="font-black">{totalScore} / {rounds.length * 100} points</span> en {seconds}s.
          </p>
          <button
            onClick={handleReset}
            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs transition-all cursor-pointer inline-flex items-center gap-2"
          >
            <RefreshCw className="w-4 h-4" /> Recommencer
          </button>
        </div>
      )}
    </div>
  );
};
