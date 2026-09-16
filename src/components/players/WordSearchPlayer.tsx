import React, { useState, useEffect, useMemo } from 'react';
import { Trophy, RefreshCcw, CheckCircle, Clock } from 'lucide-react';

interface WordSearchPlayerProps {
  gameData: { words: string[] } | any;
  onComplete: (score: number, maxScore: number, timeSpent: number) => void;
  title: string;
  description: string;
}

export const WordSearchPlayer: React.FC<WordSearchPlayerProps> = ({
  gameData,
  onComplete,
  title,
  description
}) => {
  const words = useMemo(() => {
    const dataWords = gameData?.words || (Array.isArray(gameData) ? gameData : ["CHAT", "CHIEN", "OISEAU", "LAPIN", "SOURIS"]);
    return dataWords.map((w: string) => w.toUpperCase().trim());
  }, [gameData]);

  const gridSize = 10;
  
  const [grid, setGrid] = useState<string[][]>([]);
  const [foundWords, setFoundWords] = useState<string[]>([]);
  const [foundCells, setFoundCells] = useState<{ r: number; c: number }[]>([]);
  const [selectedCells, setSelectedCells] = useState<{ r: number; c: number }[]>([]);
  const [startTime] = useState(Date.now());
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isFinished, setIsFinished] = useState(false);
  const [placedWords, setPlacedWords] = useState<string[]>([]);

  // Initialize grid and place words
  useEffect(() => {
    const newGrid: string[][] = Array(gridSize).fill(null).map(() => Array(gridSize).fill(''));
    
    // Simple random letter fill for empty cells
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const successfullyPlaced: string[] = [];
    
    // Place words horizontally or vertically for simplicity & reliability
    words.forEach(word => {
      let placed = false;
      let attempts = 0;
      while (!placed && attempts < 50) {
        attempts++;
        const horizontal = Math.random() > 0.5;
        const row = Math.floor(Math.random() * gridSize);
        const col = Math.floor(Math.random() * (gridSize - word.length + 1));
        
        if (horizontal) {
          let canPlace = true;
          for (let i = 0; i < word.length; i++) {
            if (newGrid[row][col + i] !== '' && newGrid[row][col + i] !== word[i]) {
              canPlace = false;
              break;
            }
          }
          if (canPlace) {
            for (let i = 0; i < word.length; i++) {
              newGrid[row][col + i] = word[i];
            }
            placed = true;
          }
        } else {
          // vertical
          const vRow = Math.floor(Math.random() * (gridSize - word.length + 1));
          let canPlace = true;
          for (let i = 0; i < word.length; i++) {
            if (newGrid[vRow + i][col] !== '' && newGrid[vRow + i][col] !== word[i]) {
              canPlace = false;
              break;
            }
          }
          if (canPlace) {
            for (let i = 0; i < word.length; i++) {
              newGrid[vRow + i][col] = word[i];
            }
            placed = true;
          }
        }
      }
      if (placed) successfullyPlaced.push(word);
    });

    // Fill remaining empty cells with random letters
    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        if (newGrid[r][c] === '') {
          newGrid[r][c] = alphabet[Math.floor(Math.random() * alphabet.length)];
        }
      }
    }

    setGrid(newGrid);
    setPlacedWords(successfullyPlaced);
  }, [words]);

  // Timer
  useEffect(() => {
    if (isFinished) return;
    const interval = setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startTime) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [startTime, isFinished]);

  // Check completion
  useEffect(() => {
    if (placedWords.length > 0 && foundWords.length === placedWords.length && !isFinished) {
      setIsFinished(true);
      const timeSpent = Math.floor((Date.now() - startTime) / 1000);
      onComplete(placedWords.length, placedWords.length, timeSpent);
    }
  }, [foundWords, placedWords, isFinished, startTime, onComplete]);

  const handleCellClick = (r: number, c: number) => {
    if (isFinished) return;
    
    const isAlreadySelected = selectedCells.some(cell => cell.r === r && cell.c === c);
    
    let newSelection;
    if (isAlreadySelected) {
      // Toggle off
      newSelection = selectedCells.filter(cell => !(cell.r === r && cell.c === c));
    } else {
      // Toggle on
      newSelection = [...selectedCells, { r, c }];
    }

    setSelectedCells(newSelection);

    // Check if newSelection forms any of the remaining words
    // 1. in the exact order they clicked
    const clickedWord = newSelection.map(cell => grid[cell.r][cell.c]).join('');
    const clickedWordRev = [...newSelection].reverse().map(cell => grid[cell.r][cell.c]).join('');

    // 2. in geometric order (top-left to bottom-right)
    const sorted = [...newSelection].sort((a, b) => {
      if (a.r !== b.r) return a.r - b.r;
      return a.c - b.c;
    });
    const sortedWord = sorted.map(cell => grid[cell.r][cell.c]).join('');
    const sortedWordRev = [...sorted].reverse().map(cell => grid[cell.r][cell.c]).join('');

    const possibleWords = [clickedWord, clickedWordRev, sortedWord, sortedWordRev];
    
    const matchingWord = words.find(w => !foundWords.includes(w) && possibleWords.includes(w));

    if (matchingWord) {
      setFoundWords(prev => [...prev, matchingWord]);
      setFoundCells(prev => [...prev, ...newSelection]);
      setSelectedCells([]); // clear selection after finding
    }
  };

  return (
    <div className="max-w-3xl mx-auto p-6 bg-white rounded-2xl shadow-xl border border-slate-100">
      <div className="text-center mb-6">
        <h2 className="text-2xl font-bold text-slate-800">{title}</h2>
        <p className="text-slate-600 mt-1">{description}</p>
        <div className="flex justify-center items-center gap-6 mt-4 text-sm font-medium text-slate-500">
          <span className="flex items-center gap-1 bg-slate-50 px-3 py-1.5 rounded-full border border-slate-200">
            <Clock className="w-4 h-4 text-indigo-500" /> {Math.floor(elapsedSeconds / 60)}m {elapsedSeconds % 60}s
          </span>
          <span className="flex items-center gap-1 bg-emerald-50 text-emerald-700 px-3 py-1.5 rounded-full border border-emerald-200">
            <CheckCircle className="w-4 h-4 text-emerald-500" /> Trouvés : {foundWords.length} / {words.length}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-start">
        {/* Grid */}
        <div className="md:col-span-2 flex justify-center select-none">
          <div 
            className="grid gap-1.5 bg-slate-100 p-3 rounded-xl border border-slate-200"
            style={{ gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))` }}
          >
            {grid.map((row, r) =>
              row.map((letter, c) => {
                const isSelected = selectedCells.some(cell => cell.r === r && cell.c === c);
                const isFound = foundCells.some(cell => cell.r === r && cell.c === c);
                
                let classes = 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200 shadow-sm';
                if (isSelected) {
                  classes = 'bg-sky-500 text-white scale-95 shadow-md border-sky-600';
                } else if (isFound) {
                  classes = 'bg-emerald-500 text-white border-emerald-600 shadow-md';
                }

                return (
                  <div
                    key={`${r}-${c}`}
                    onClick={() => handleCellClick(r, c)}
                    className={`w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center font-bold text-base sm:text-lg rounded-lg cursor-pointer transition-all duration-150 ${classes}`}
                  >
                    {letter}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Word List */}
        <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
          <h3 className="font-semibold text-slate-800 mb-3 flex items-center gap-2">
            Mots à trouver ({words.length})
          </h3>
          <ul className="space-y-2">
            {words.map((word, idx) => {
              const found = foundWords.includes(word);
              return (
                <li 
                  key={idx} 
                  className={`px-3 py-2 rounded-lg text-sm font-medium flex items-center justify-between transition-colors ${
                    found 
                      ? 'bg-emerald-100 text-emerald-800 line-through' 
                      : 'bg-white text-slate-700 border border-slate-200 shadow-sm'
                  }`}
                >
                  <span>{word}</span>
                  {found && <CheckCircle className="w-4 h-4 text-emerald-600" />}
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {isFinished && (
        <div className="mt-8 p-6 bg-emerald-50 border border-emerald-200 rounded-xl text-center animate-fade-in">
          <Trophy className="w-12 h-12 text-emerald-600 mx-auto mb-2" />
          <h3 className="text-xl font-bold text-emerald-900">Félicitations ! Jeu terminé !</h3>
          <p className="text-emerald-700 mt-1">Vous avez trouvé tous les mots en {Math.floor(elapsedSeconds / 60)}m {elapsedSeconds % 60}s.</p>
        </div>
      )}
    </div>
  );
};
