import React, { useState, useEffect } from 'react';
import { Footprints, RotateCcw, Sparkles } from 'lucide-react';

interface MazeEditorProps {
  data: any;
  setData: (data: any) => void;
}

const DEFAULT_MAZE: number[][] = [
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  [1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1],
  [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1],
  [1, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1],
  [1, 0, 1, 1, 1, 1, 1, 0, 1, 0, 1],
  [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1],
  [1, 1, 1, 0, 1, 1, 1, 0, 1, 0, 1],
  [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1],
  [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1],
  [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1],
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
];

export const MazeEditor: React.FC<MazeEditorProps> = ({ data, setData }) => {
  const [mazeGrid, setMazeGrid] = useState<number[][]>(() => {
    return data?.mazeGrid || DEFAULT_MAZE;
  });

  const [playerEmoji, setPlayerEmoji] = useState(data?.playerEmoji || '🐌');
  const [goalEmoji, setGoalEmoji] = useState(data?.goalEmoji || '🥬');

  useEffect(() => {
    setData({
      mazeGrid,
      playerEmoji,
      goalEmoji,
      startPos: { r: 1, c: 1 },
      goalPos: { r: mazeGrid.length - 2, c: mazeGrid[0].length - 2 }
    });
  }, [mazeGrid, playerEmoji, goalEmoji, setData]);

  const toggleCell = (r: number, c: number) => {
    // Keep borders walls
    if (r === 0 || r === mazeGrid.length - 1 || c === 0 || c === mazeGrid[0].length - 1) return;
    const copy = mazeGrid.map(row => [...row]);
    copy[r][c] = copy[r][c] === 1 ? 0 : 1;
    setMazeGrid(copy);
  };

  return (
    <div className="p-6 bg-white border border-slate-200 rounded-3xl shadow-xs space-y-5">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
            <Footprints className="w-5 h-5 text-emerald-600" />
            Éditeur de Labyrinthe (11x11)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Cliquez sur les cases intérieures pour alterner Mur (vert foncé) et Couloir (blanc).
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
            <span>Joueur:</span>
            <input
              type="text"
              value={playerEmoji}
              onChange={(e) => setPlayerEmoji(e.target.value)}
              className="w-10 text-center px-1 py-1 bg-slate-50 border rounded-lg"
            />
          </div>
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
            <span>Arrivée:</span>
            <input
              type="text"
              value={goalEmoji}
              onChange={(e) => setGoalEmoji(e.target.value)}
              className="w-10 text-center px-1 py-1 bg-slate-50 border rounded-lg"
            />
          </div>
        </div>
      </div>

      <div className="flex justify-center select-none py-2 overflow-x-auto">
        <div className="border-2 border-emerald-900 rounded-xl p-2 bg-emerald-950 shadow-inner">
          {mazeGrid.map((row, rIdx) => (
            <div key={rIdx} className="flex">
              {row.map((val, cIdx) => {
                const isStart = rIdx === 1 && cIdx === 1;
                const isGoal = rIdx === mazeGrid.length - 2 && cIdx === row.length - 2;

                return (
                  <button
                    key={cIdx}
                    type="button"
                    onClick={() => toggleCell(rIdx, cIdx)}
                    className={`w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center text-xs font-black transition-colors cursor-pointer ${
                      val === 1
                        ? 'bg-emerald-900 text-emerald-950 border border-emerald-950'
                        : 'bg-emerald-50 text-slate-800 hover:bg-emerald-100'
                    }`}
                  >
                    {isStart ? playerEmoji : isGoal ? goalEmoji : ''}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
