import React, { useState, useEffect } from 'react';
import { RefreshCw, Trophy, Lightbulb, Timer, Target } from 'lucide-react';

interface LogicPuzzleProps {
  level: number;
  onComplete: (score: number, timeSpent: number) => void;
}

interface PuzzleData {
  tiles: number[];
  solution: number[];
  size: number;
}

const LogicPuzzle: React.FC<LogicPuzzleProps> = ({ level, onComplete }) => {
  const [puzzle, setPuzzle] = useState<PuzzleData>({ tiles: [], solution: [], size: 3 });
  const [startTime, setStartTime] = useState<number | null>(null);
  const [moves, setMoves] = useState(0);
  const [isComplete, setIsComplete] = useState(false);
  const [timeElapsed, setTimeElapsed] = useState(0);

  // Generate puzzle based on level
  const generatePuzzle = (level: number): PuzzleData => {
    const size = Math.min(3 + Math.floor(level / 2), 5); // Size increases with level (3x3 to 5x5)
    const totalTiles = size * size;
    const solution = Array.from({ length: totalTiles - 1 }, (_, i) => i + 1).concat([0]); // 0 represents empty space
    
    // Create shuffled puzzle
    let tiles = [...solution];
    
    // Shuffle with guaranteed solvability
    for (let i = 0; i < 1000; i++) {
      const emptyIndex = tiles.indexOf(0);
      const possibleMoves = getPossibleMoves(emptyIndex, size);
      const randomMove = possibleMoves[Math.floor(Math.random() * possibleMoves.length)];
      [tiles[emptyIndex], tiles[randomMove]] = [tiles[randomMove], tiles[emptyIndex]];
    }
    
    return { tiles, solution, size };
  };

  const getPossibleMoves = (emptyIndex: number, size: number): number[] => {
    const moves: number[] = [];
    const row = Math.floor(emptyIndex / size);
    const col = emptyIndex % size;
    
    // Up
    if (row > 0) moves.push(emptyIndex - size);
    // Down
    if (row < size - 1) moves.push(emptyIndex + size);
    // Left
    if (col > 0) moves.push(emptyIndex - 1);
    // Right
    if (col < size - 1) moves.push(emptyIndex + 1);
    
    return moves;
  };

  const handleTileClick = (index: number) => {
    if (isComplete) return;
    
    if (!startTime) {
      setStartTime(Date.now());
    }

    const emptyIndex = puzzle.tiles.indexOf(0);
    const possibleMoves = getPossibleMoves(emptyIndex, puzzle.size);
    
    if (possibleMoves.includes(index)) {
      const newTiles = [...puzzle.tiles];
      [newTiles[emptyIndex], newTiles[index]] = [newTiles[index], newTiles[emptyIndex]];
      
      setPuzzle({ ...puzzle, tiles: newTiles });
      setMoves(moves + 1);
      
      // Check if solved
      if (JSON.stringify(newTiles) === JSON.stringify(puzzle.solution)) {
        setIsComplete(true);
        const finalTime = Date.now() - (startTime || Date.now());
        const score = Math.max(100 - moves + (level * 20), 50); // Higher score for fewer moves and higher level
        setTimeout(() => {
          onComplete(score, Math.floor(finalTime / 1000));
        }, 1000);
      }
    }
  };

  const resetPuzzle = () => {
    const newPuzzle = generatePuzzle(level);
    setPuzzle(newPuzzle);
    setStartTime(null);
    setMoves(0);
    setIsComplete(false);
    setTimeElapsed(0);
  };

  useEffect(() => {
    resetPuzzle();
  }, [level]);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (startTime && !isComplete) {
      interval = setInterval(() => {
        setTimeElapsed(Math.floor((Date.now() - startTime) / 1000));
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [startTime, isComplete]);

  const getTileColor = (value: number) => {
    if (value === 0) return 'bg-gradient-to-br from-gray-800 to-gray-900 border-gray-600';
    
    const colors = [
      'bg-gradient-to-br from-emerald-400 via-emerald-500 to-emerald-600 border-emerald-300 shadow-emerald-500/30',
      'bg-gradient-to-br from-blue-400 via-blue-500 to-blue-600 border-blue-300 shadow-blue-500/30',
      'bg-gradient-to-br from-purple-400 via-purple-500 to-purple-600 border-purple-300 shadow-purple-500/30',
      'bg-gradient-to-br from-orange-400 via-orange-500 to-orange-600 border-orange-300 shadow-orange-500/30',
      'bg-gradient-to-br from-pink-400 via-pink-500 to-pink-600 border-pink-300 shadow-pink-500/30',
      'bg-gradient-to-br from-indigo-400 via-indigo-500 to-indigo-600 border-indigo-300 shadow-indigo-500/30',
      'bg-gradient-to-br from-red-400 via-red-500 to-red-600 border-red-300 shadow-red-500/30',
      'bg-gradient-to-br from-yellow-400 via-yellow-500 to-yellow-600 border-yellow-300 shadow-yellow-500/30',
      'bg-gradient-to-br from-cyan-400 via-cyan-500 to-cyan-600 border-cyan-300 shadow-cyan-500/30',
      'bg-gradient-to-br from-teal-400 via-teal-500 to-teal-600 border-teal-300 shadow-teal-500/30',
      'bg-gradient-to-br from-lime-400 via-lime-500 to-lime-600 border-lime-300 shadow-lime-500/30',
      'bg-gradient-to-br from-rose-400 via-rose-500 to-rose-600 border-rose-300 shadow-rose-500/30',
      'bg-gradient-to-br from-violet-400 via-violet-500 to-violet-600 border-violet-300 shadow-violet-500/30',
      'bg-gradient-to-br from-amber-400 via-amber-500 to-amber-600 border-amber-300 shadow-amber-500/30',
      'bg-gradient-to-br from-fuchsia-400 via-fuchsia-500 to-fuchsia-600 border-fuchsia-300 shadow-fuchsia-500/30',
    ];
    
    return colors[(value - 1) % colors.length];
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/20 via-primary/10 to-primary/5 p-6">
      <div className="max-w-4xl mx-auto">
        {/* Compact Premium Header */}
        <div className="text-center mb-6">
          <div className="inline-block bg-gradient-to-r from-yellow-600 to-orange-600 rounded-2xl p-4 border-2 border-yellow-400 shadow-xl">
            <div className="bg-gradient-to-b from-emerald-800 to-emerald-900 rounded-xl p-4 border border-emerald-400">
              <div className="flex items-center justify-center space-x-4">
                <div className="text-3xl">🧩</div>
                <div>
                  <h1 className="text-2xl font-bold bg-gradient-to-r from-yellow-300 to-orange-300 bg-clip-text text-transparent">
                    LOGIC PUZZLE
                  </h1>
                  <div className="flex items-center justify-center space-x-2 mt-1">
                    <span className="text-yellow-300 text-sm font-bold">LEVEL {level}</span>
                    <div className="flex space-x-1">
                      {[...Array(3)].map((_, i) => (
                        <span key={i} className={`text-sm ${i < level ? 'text-yellow-400' : 'text-gray-600'}`}>⭐</span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Compact HUD Stats */}
        <div className="flex justify-center mb-6">
          <div className="flex space-x-4">
            <div className="bg-card border rounded-xl px-4 py-2 shadow-lg">
              <div className="text-muted-foreground text-xs font-bold">TIME</div>
              <div className="text-xl font-bold text-foreground">{timeElapsed}s</div>
            </div>
            
            <div className="bg-card border rounded-xl px-4 py-2 shadow-lg">
              <div className="text-muted-foreground text-xs font-bold">MOVES</div>
              <div className="text-xl font-bold text-foreground">{moves}</div>
            </div>
            
            <div className="bg-card border rounded-xl px-4 py-2 shadow-lg">
              <div className="text-muted-foreground text-xs font-bold">SCORE</div>
              <div className="text-xl font-bold text-foreground">{Math.max(100 - moves, 0)}</div>
            </div>
          </div>
        </div>

        {/* Puzzle Grid - Centered and Properly Sized */}
      <div className="mb-8 flex justify-center">
        <div 
          className="grid gap-2 p-4 bg-card rounded-xl shadow-inner"
          style={{ 
            gridTemplateColumns: `repeat(${puzzle.size}, minmax(0, 1fr))`,
            width: 'fit-content'
          }}
        >
          {puzzle.tiles.map((value, index) => (
            <button
              key={index}
              onClick={() => handleTileClick(index)}
              disabled={isComplete}
              className={`
                w-16 h-16 md:w-20 md:h-20 rounded-lg font-bold text-white text-lg md:text-xl
                transition-all duration-200 transform hover:scale-105 active:scale-95
                shadow-lg hover:shadow-xl disabled:cursor-not-allowed
                ${value === 0 ? 'invisible' : getTileColor(value)}
                ${!isComplete && puzzle.tiles.indexOf(0) !== -1 && 
                  getPossibleMoves(puzzle.tiles.indexOf(0), puzzle.size).includes(index) 
                  ? 'ring-2 ring-yellow-400 hover:ring-yellow-500' 
                  : ''}
              `}
            >
              {value || ''}
            </button>
          ))}
        </div>
      </div>

      {/* Instructions */}
      <div className="mb-6 p-4 bg-muted/50 rounded-xl">
        <div className="flex items-start space-x-3">
          <Lightbulb className="h-5 w-5 text-primary mt-0.5 flex-shrink-0" />
          <div className="text-sm text-muted-foreground">
            <p className="font-medium mb-1">How to play:</p>
            <p>Click on tiles adjacent to the empty space to move them. Arrange the numbers in order from 1 to {puzzle.size * puzzle.size - 1}.</p>
          </div>
        </div>
      </div>

      {/* Success Animation */}
      {isComplete && (
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
          <div className="bg-gray-800 p-8 rounded-2xl shadow-2xl text-center max-w-md mx-4">
            <div className="w-20 h-20 bg-gradient-to-br from-green-400 to-green-600 rounded-full mx-auto mb-4 flex items-center justify-center">
              <Trophy className="h-10 w-10 text-white animate-bounce" />
            </div>
            <h3 className="text-2xl font-bold text-white mb-2">Puzzle Solved!</h3>
            <p className="text-gray-400 mb-4">
              Completed in {moves} moves and {timeElapsed} seconds
            </p>
            <div className="text-3xl font-bold bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent mb-6">
              Score: {Math.max(100 - moves + (level * 20), 50)}
            </div>
            <button
              onClick={resetPuzzle}
              className="px-6 py-3 bg-gradient-to-r from-purple-500 to-blue-600 text-white rounded-xl font-medium hover:from-purple-600 hover:to-blue-700 transform hover:scale-105 transition-all duration-200 shadow-lg"
            >
              Play Again
            </button>
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="flex justify-center space-x-4">
        <button
          onClick={resetPuzzle}
          className="flex items-center px-6 py-3 bg-gradient-to-r from-gray-500 to-gray-600 
                   hover:from-gray-600 hover:to-gray-700 text-white rounded-xl 
                   transition-all duration-200 shadow-lg hover:shadow-xl transform hover:-translate-y-0.5"
        >
          <RefreshCw className="h-5 w-5 mr-2" />
          New Puzzle
        </button>
        
        {isComplete && (
          <div className="flex items-center px-6 py-3 bg-gradient-to-r from-green-500 to-green-600 
                        text-white rounded-xl shadow-lg animate-pulse">
            <Trophy className="h-5 w-5 mr-2" />
            <span className="font-semibold">
              Completed in {moves} moves!
            </span>
          </div>
        )}
        </div>
      </div>
    </div>
  );
};

export default LogicPuzzle;