import React, { useState, useEffect } from 'react';
import { Trophy, RotateCcw, Clock } from 'lucide-react';

interface MemoryItem {
  term: string;
  match: string;
}

interface MemoryPlayerProps {
  gameData: MemoryItem[] | any;
  onComplete: (score: number, maxScore: number, timeSpent: number) => void;
  title: string;
  description: string;
  isPaused?: boolean;
  playerName?: string;
  isFullScreen?: boolean;
}

interface Card {
  id: number;
  text: string;
  pairId: number;
  isFlipped: boolean;
  isMatched: boolean;
}

export const MemoryPlayer: React.FC<MemoryPlayerProps> = ({
  gameData,
  onComplete,
  title,
  description,
  isPaused = false,
  playerName,
  isFullScreen = false
}) => {
  const items: MemoryItem[] = Array.isArray(gameData) ? gameData : [
    { term: "France", match: "Paris" },
    { term: "Japon", match: "Tokyo" },
    { term: "Italie", match: "Rome" }
  ];

  const [cards, setCards] = useState<Card[]>([]);
  const [firstSelection, setFirstSelection] = useState<Card | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [matchesCount, setMatchesCount] = useState(0);
  const [moves, setMoves] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isFinished, setIsFinished] = useState(false);

  const resetGame = () => {
    const deck: Card[] = [];
    items.forEach((item, index) => {
      deck.push({ id: index * 2, text: item.term, pairId: index, isFlipped: false, isMatched: false });
      deck.push({ id: index * 2 + 1, text: item.match, pairId: index, isFlipped: false, isMatched: false });
    });
    setCards(deck.sort(() => Math.random() - 0.5));
    setFirstSelection(null);
    setIsChecking(false);
    setMatchesCount(0);
    setMoves(0);
    setElapsedSeconds(0);
    setIsFinished(false);
  };

  useEffect(() => {
    resetGame();
  }, [items]);

  useEffect(() => {
    if (isFinished || isPaused) return;
    const interval = setInterval(() => {
      setElapsedSeconds(prev => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isFinished, isPaused]);

  const handleCardClick = (clickedCard: Card) => {
    if (isChecking || clickedCard.isFlipped || clickedCard.isMatched || isFinished || isPaused) return;

    // Flip card
    setCards(prev => prev.map(c => c.id === clickedCard.id ? { ...c, isFlipped: true } : c));

    if (!firstSelection) {
      setFirstSelection(clickedCard);
    } else {
      setMoves(prev => prev + 1);
      setIsChecking(true);

      if (firstSelection.pairId === clickedCard.pairId && firstSelection.id !== clickedCard.id) {
        // Match found!
        setCards(prev => prev.map(c => c.pairId === clickedCard.pairId ? { ...c, isMatched: true } : c));
        setFirstSelection(null);
        setIsChecking(false);

        const newMatches = matchesCount + 1;
        setMatchesCount(newMatches);
        if (newMatches === items.length) {
          setIsFinished(true);
          onComplete(items.length, items.length, elapsedSeconds);
        }
      } else {
        // No match, flip back after 1 second
        setTimeout(() => {
          setCards(prev => prev.map(c => c.id === firstSelection.id || c.id === clickedCard.id ? { ...c, isFlipped: false } : c));
          setFirstSelection(null);
          setIsChecking(false);
        }, 1000);
      }
    }
  };

  if (isFinished) {
    return (
      <div className="max-w-xl mx-auto p-8 bg-white rounded-2xl shadow-xl border border-slate-100 text-center">
        <Trophy className="w-16 h-16 text-violet-600 mx-auto mb-4 animate-bounce" />
        <h2 className="text-2xl font-bold text-slate-800">
          {playerName ? `Félicitations, ${playerName} !` : "Memory réussi !"}
        </h2>
        <p className="text-slate-600 mt-2">{title}</p>
        <div className="my-6 p-6 bg-slate-50 rounded-2xl border border-slate-200 flex justify-around">
          <div>
            <div className="text-2xl font-bold text-violet-600">{moves}</div>
            <div className="text-xs text-slate-500 font-medium">Coups</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-violet-600">{Math.floor(elapsedSeconds / 60)}m {elapsedSeconds % 60}s</div>
            <div className="text-xs text-slate-500 font-medium">Temps</div>
          </div>
        </div>
        <button
          onClick={resetGame}
          className="inline-flex items-center gap-2 px-6 py-3 bg-violet-600 hover:bg-violet-700 text-white font-semibold rounded-xl shadow-md transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" /> Recommencer
        </button>
      </div>
    );
  }

  return (
    <div className={`max-w-2xl mx-auto ${isFullScreen ? 'p-2 sm:p-4 border-0 shadow-none' : 'p-6 md:p-8 bg-white rounded-2xl shadow-xl border border-slate-100'}`}>
      {!isFullScreen && (
        <div className="text-center mb-6">
          <h2 className="text-base sm:text-2xl md:text-3xl font-black text-slate-900 tracking-tight leading-snug">{title}</h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">{description}</p>
          <div className="mt-3 flex justify-center items-center gap-6 text-sm font-medium text-slate-500">
            <span className="flex items-center gap-1 bg-slate-50 px-3 py-1 rounded-full border border-slate-200">
              <Clock className="w-4 h-4 text-violet-500" /> {Math.floor(elapsedSeconds / 60)}m {elapsedSeconds % 60}s
            </span>
            <span className="bg-violet-50 text-violet-700 px-3 py-1 rounded-full border border-violet-200">
              Coups : {moves}
            </span>
          </div>
        </div>
      )}

      {isFullScreen && (
        <div className="flex justify-between items-center mb-4 px-2">
           <span className="flex items-center gap-1 bg-violet-50 text-violet-700 px-3 py-1 rounded-full border border-violet-100 text-xs font-bold">
            <Clock className="w-3.5 h-3.5" /> {Math.floor(elapsedSeconds / 60)}m {elapsedSeconds % 60}s
          </span>
          <span className="bg-violet-50 text-violet-700 px-3 py-1 rounded-full border border-violet-100 text-xs font-bold">
            Coups : {moves}
          </span>
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
        {cards.map(card => {
          const visible = card.isFlipped || card.isMatched;
          return (
            <button
              key={card.id}
              onClick={() => handleCardClick(card)}
              disabled={visible}
              className={`h-24 sm:h-28 p-3 rounded-xl font-semibold text-sm sm:text-base flex items-center justify-center text-center transition-all shadow-sm border ${
                card.isMatched 
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200 opacity-90' 
                  : visible 
                    ? 'bg-violet-600 text-white border-violet-700 shadow-md scale-105' 
                    : 'bg-slate-100 text-slate-400 hover:bg-slate-200 border-slate-200'
              }`}
            >
              {visible ? card.text : '❓'}
            </button>
          );
        })}
      </div>
    </div>
  );
};
