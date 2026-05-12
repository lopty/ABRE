import React, { useState, useEffect } from 'react';
import { Repeat, Clock, X, Award, Star, Move } from 'lucide-react';

interface PuzzleGameProps {
  level: number;
  onComplete: (score: number, timeSpent: number) => void;
}

interface Tile {
  value: number;
  position: number;
}

const PuzzleGame: React.FC<PuzzleGameProps> = ({ level, onComplete }) => {
  const [tiles, setTiles] = useState<Tile[]>([]);
  const [emptyIndex, setEmptyIndex] = useState<number>(0);
  const [moves, setMoves] = useState<number>(0);
  const [time, setTime] = useState<number>(0);
  const [gameStarted, setGameStarted] = useState<boolean>(false);
  const [gameOver, setGameOver] = useState<boolean>(false);
  const [score, setScore] = useState<number>(0);
  const [showResults, setShowResults] = useState<boolean>(false);

  // Calculate grid size based on level
  const getGridSize = () => {
    // Level 1-3: 3x3, Level 4-6: 4x4, Level 7-10: 5x5
    if (level <= 3) return 3;
    if (level <= 6) return 4;
    return 5;
  };

  // Initialize game
  useEffect(() => {
    const gridSize = getGridSize();
    const totalTiles = gridSize * gridSize;
    
    // Create ordered tiles
    const orderedTiles: Tile[] = Array.from({ length: totalTiles - 1 }, (_, i) => ({
      value: i + 1,
      position: i
    }));
    
    // Add empty tile
    orderedTiles.push({ value: 0, position: totalTiles - 1 });
    setEmptyIndex(totalTiles - 1);
    
    // Shuffle tiles (ensure it's solvable)
    const shuffledTiles = shuffleTiles(orderedTiles, gridSize);
    
    setTiles(shuffledTiles);
    setMoves(0);
    setTime(0);
    setGameStarted(false);
    setGameOver(false);
    setScore(0);
    setShowResults(false);
  }, [level]);

  // Shuffle tiles (ensuring the puzzle is solvable)
  const shuffleTiles = (tiles: Tile[], gridSize: number) => {
    const totalTiles = gridSize * gridSize;
    let shuffled = [...tiles];
    let currentIndex = totalTiles - 1;
    
    // Fisher-Yates shuffle
    while (currentIndex > 0) {
      const randomIndex = Math.floor(Math.random() * currentIndex);
      
      // Swap
      [shuffled[currentIndex], shuffled[randomIndex]] = [
        shuffled[randomIndex],
        shuffled[currentIndex]
      ];
      
      // Update empty index if needed
      if (shuffled[currentIndex].value === 0) {
        setEmptyIndex(currentIndex);
      } else if (shuffled[randomIndex].value === 0) {
        setEmptyIndex(randomIndex);
      }
      
      currentIndex--;
    }
    
    // Check if solvable
    if (!isSolvable(shuffled, gridSize)) {
      // If not solvable, swap the first two tiles to make it solvable
      if (shuffled[0].value !== 0 && shuffled[1].value !== 0) {
        [shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]];
      } else {
        // If one of the first two tiles is empty, swap two non-empty tiles
        let i = 0;
        while (shuffled[i].value === 0) i++;
        let j = i + 1;
        while (shuffled[j].value === 0) j++;
        
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
    }
    
    // Update empty index
    const emptyTileIndex = shuffled.findIndex(tile => tile.value === 0);
    setEmptyIndex(emptyTileIndex);
    
    return shuffled;
  };

  // Check if puzzle is solvable
  const isSolvable = (tiles: Tile[], gridSize: number) => {
    // For odd grid sizes, the puzzle is solvable if the number of inversions is even
    // For even grid sizes, the puzzle is solvable if:
    // - the empty tile is on an even row (from bottom) and the number of inversions is odd, or
    // - the empty tile is on an odd row (from bottom) and the number of inversions is even
    
    // Count inversions
    let inversions = 0;
    const values = tiles.map(tile => tile.value);
    
    for (let i = 0; i < values.length - 1; i++) {
      if (values[i] === 0) continue;
      
      for (let j = i + 1; j < values.length; j++) {
        if (values[j] === 0) continue;
        
        if (values[i] > values[j]) {
          inversions++;
        }
      }
    }
    
    // For odd grid sizes
    if (gridSize % 2 === 1) {
      return inversions % 2 === 0;
    }
    
    // For even grid sizes
    const emptyTileIndex = tiles.findIndex(tile => tile.value === 0);
    const emptyTileRow = Math.floor(emptyTileIndex / gridSize);
    const rowFromBottom = gridSize - emptyTileRow;
    
    if (rowFromBottom % 2 === 0) {
      return inversions % 2 === 1;
    } else {
      return inversions % 2 === 0;
    }
  };

  // Timer
  useEffect(() => {
    let timer: NodeJS.Timeout;
    
    if (gameStarted && !gameOver) {
      timer = setInterval(() => {
        setTime(prevTime => prevTime + 1);
      }, 1000);
    }
    
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [gameStarted, gameOver]);

  // Check if puzzle is solved
  const isPuzzleSolved = () => {
    const gridSize = getGridSize();
    const totalTiles = gridSize * gridSize;
    
    for (let i = 0; i < totalTiles - 1; i++) {
      if (tiles[i].value !== i + 1) {
        return false;
      }
    }
    
    return tiles[totalTiles - 1].value === 0;
  };

  // Handle tile click
  const handleTileClick = (index: number) => {
    if (!gameStarted) {
      setGameStarted(true);
    }
    
    if (gameOver || !isMovable(index)) return;
    
    // Move tile
    const newTiles = [...tiles];
    [newTiles[index], newTiles[emptyIndex]] = [newTiles[emptyIndex], newTiles[index]];
    
    setTiles(newTiles);
    setEmptyIndex(index);
    setMoves(prevMoves => prevMoves + 1);
    
    // Check if solved
    if (isPuzzleSolved()) {
      const timeBonus = Math.max(0, 300 - time) * 2;
      const movesBonus = Math.max(0, 100 - moves) * 5;
      const levelBonus = level * 50;
      const finalScore = 1000 + timeBonus + movesBonus + levelBonus;
      
      setScore(finalScore);
      setGameOver(true);
      setShowResults(true);
      
      // Delay to show the completed puzzle before showing results
      setTimeout(() => {
        onComplete(finalScore, time);
      }, 2000);
    }
  };

  // Check if tile is movable
  const isMovable = (index: number) => {
    const gridSize = getGridSize();
    const row = Math.floor(index / gridSize);
    const col = index % gridSize;
    const emptyRow = Math.floor(emptyIndex / gridSize);
    const emptyCol = emptyIndex % gridSize;
    
    // Tile is movable if it's in the same row or column as the empty tile
    // and it's adjacent to the empty tile
    return (
      (row === emptyRow && Math.abs(col - emptyCol) === 1) ||
      (col === emptyCol && Math.abs(row - emptyRow) === 1)
    );
  };

  // Reset game
  const resetGame = () => {
    const gridSize = getGridSize();
    const totalTiles = gridSize * gridSize;
    
    // Create ordered tiles
    const orderedTiles: Tile[] = Array.from({ length: totalTiles - 1 }, (_, i) => ({
      value: i + 1,
      position: i
    }));
    
    // Add empty tile
    orderedTiles.push({ value: 0, position: totalTiles - 1 });
    
    // Shuffle tiles
    const shuffledTiles = shuffleTiles(orderedTiles, gridSize);
    
    setTiles(shuffledTiles);
    setMoves(0);
    setTime(0);
    setGameStarted(false);
    setGameOver(false);
    setScore(0);
    setShowResults(false);
  };

  // Format time
  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds < 10 ? '0' : ''}${remainingSeconds}`;
  };

  // Get grid template columns based on grid size
  const gridSize = getGridSize();
  const gridTemplateColumns = `repeat(${gridSize}, minmax(0, 1fr))`;

  return (
    <div className="p-6 max-w-4xl mx-auto">
      {/* Game Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 space-y-4 sm:space-y-0">
        <div>
          <h2 className="text-xl font-bold text-white">Sliding Puzzle</h2>
          <p className="text-sm text-gray-400">Level {level} - Arrange the tiles in order</p>
        </div>
        
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2 bg-gray-700/50 px-3 py-1 rounded-lg">
            <Clock className="h-4 w-4 text-gray-400" />
            <span className="text-sm font-medium text-white">{formatTime(time)}</span>
          </div>
          
          <div className="flex items-center space-x-2 bg-gray-700/50 px-3 py-1 rounded-lg">
            <Move className="h-4 w-4 text-gray-400" />
            <span className="text-sm font-medium text-white">{moves} Moves</span>
          </div>
          
          <button
            onClick={resetGame}
            className="p-2 text-gray-400 hover:text-gray-300 hover:bg-gray-700 rounded-lg transition-colors duration-200"
            title="Reset Game"
          >
            <Repeat className="h-5 w-5" />
          </button>
        </div>
      </div>
      
      {/* Game Board */}
      <div 
        className="grid gap-2 mb-6 mx-auto"
        style={{ 
          gridTemplateColumns,
          maxWidth: gridSize === 3 ? '400px' : gridSize === 4 ? '480px' : '560px'
        }}
      >
        {tiles.map((tile, index) => (
          <div
            key={tile.value}
            className={`aspect-square rounded-xl cursor-pointer transition-all duration-200 transform ${
              isMovable(index) ? 'hover:scale-105 hover:shadow-lg' : ''
            } ${
              tile.value === 0 
                ? 'bg-transparent' 
                : tile.value === index + 1
                  ? 'bg-green-900/30 border-2 border-green-300 dark:border-green-700'
                  : 'bg-gray-700 border border-gray-600'
            }`}
            onClick={() => handleTileClick(index)}
          >
            {tile.value !== 0 && (
              <div className="w-full h-full flex items-center justify-center">
                <span className="text-2xl font-bold text-white">{tile.value}</span>
              </div>
            )}
          </div>
        ))}
      </div>
      
      {/* Game Results Modal */}
      {showResults && (
        <div className="monday-modal">
          <div className="bg-gray-800 rounded-2xl shadow-xl max-w-md w-full animate-scale-in">
            <div className="monday-modal-header">
              <h2 className="text-xl font-bold text-white">Puzzle Solved!</h2>
              <button
                onClick={() => setShowResults(false)}
                className="p-2 hover:bg-gray-700 rounded-xl transition-colors duration-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <div className="p-6 space-y-6">
              <div className="text-center">
                <div className="inline-flex items-center justify-center p-4 bg-green-900/30 rounded-full mb-4">
                  <Award className="h-10 w-10 text-green-600 dark:text-green-400" />
                </div>
                <h3 className="text-2xl font-bold text-white mb-2">Congratulations!</h3>
                <p className="text-gray-400">You've solved the {gridSize}x{gridSize} puzzle!</p>
              </div>
              
              <div className="bg-gray-800/50 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-400">Final Score</span>
                  <div className="flex items-center">
                    <Star className="h-4 w-4 text-yellow-500 mr-1" />
                    <span className="text-lg font-bold text-white">{score}</span>
                  </div>
                </div>
                
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-400">Time</span>
                  <span className="text-sm font-medium text-white">{formatTime(time)}</span>
                </div>
                
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-400">Moves</span>
                  <span className="text-sm font-medium text-white">{moves}</span>
                </div>
                
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-400">Level</span>
                  <span className="text-sm font-medium text-white">{level}</span>
                </div>
              </div>
              
              <div className="flex space-x-4 pt-4">
                <button
                  onClick={() => {
                    setShowResults(false);
                    resetGame();
                  }}
                  className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 text-gray-300 rounded-lg hover:bg-gray-700 transition-all duration-200 shadow-md"
                >
                  Play Again
                </button>
                
                {level < 10 && (
                  <button
                    onClick={() => {
                      setShowResults(false);
                      onComplete(score, time);
                    }}
                    className="flex-1 px-4 py-2 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg hover:from-blue-700 hover:to-purple-700 transition-all duration-200 shadow-md hover:shadow-lg transform hover:translate-y-[-2px]"
                  >
                    Next Level
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PuzzleGame;