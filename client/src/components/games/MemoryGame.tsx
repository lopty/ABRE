import React, { useState, useEffect } from 'react';
import { Brain, Target, CheckCircle, Trophy } from 'lucide-react';

interface MemoryGameProps {
  level: number;
  onComplete: (score: number, timeSpent: number) => void;
}

const MemoryGame: React.FC<MemoryGameProps> = ({ level, onComplete }) => {
  const gridSize = Math.min(4 + Math.floor(level / 2), 6);
  const totalCards = gridSize * gridSize;
  const cardPairs = totalCards / 2;
  
  const [cards, setCards] = useState<number[]>([]);
  const [flippedCards, setFlippedCards] = useState<number[]>([]);
  const [matchedCards, setMatchedCards] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [startTime, setStartTime] = useState<number>(Date.now());
  const [gameComplete, setGameComplete] = useState(false);

  // Initialize cards
  useEffect(() => {
    const cardNumbers = Array.from({length: cardPairs}, (_, i) => i + 1);
    const shuffledCards = [...cardNumbers, ...cardNumbers].sort(() => Math.random() - 0.5);
    setCards(shuffledCards);
    setStartTime(Date.now());
  }, [cardPairs]);

  // Check for matches
  useEffect(() => {
    if (flippedCards.length === 2) {
      const [first, second] = flippedCards;
      if (cards[first] === cards[second]) {
        setMatchedCards(prev => [...prev, first, second]);
      }
      
      setTimeout(() => {
        setFlippedCards([]);
        setMoves(prev => prev + 1);
      }, 1000);
    }
  }, [flippedCards, cards]);

  // Check for game completion
  useEffect(() => {
    if (matchedCards.length === totalCards && totalCards > 0) {
      const timeSpent = Math.round((Date.now() - startTime) / 1000);
      const efficiency = Math.max(0, 100 - moves);
      const timeBonus = Math.max(0, 120 - timeSpent);
      const score = efficiency + timeBonus + level * 10;
      
      setGameComplete(true);
      onComplete(score, timeSpent);
    }
  }, [matchedCards, totalCards, moves, startTime, level, onComplete]);

  const handleCardClick = (index: number) => {
    if (flippedCards.length < 2 && !flippedCards.includes(index) && !matchedCards.includes(index)) {
      setFlippedCards(prev => [...prev, index]);
    }
  };

  const isCardFlipped = (index: number) => {
    return flippedCards.includes(index) || matchedCards.includes(index);
  };

  const getCardColor = (value: number) => {
    const colors = [
      'bg-gradient-to-br from-pink-400 via-pink-500 to-pink-600 border-pink-300 shadow-pink-500/30',
      'bg-gradient-to-br from-blue-400 via-blue-500 to-blue-600 border-blue-300 shadow-blue-500/30',
      'bg-gradient-to-br from-emerald-400 via-emerald-500 to-emerald-600 border-emerald-300 shadow-emerald-500/30',
      'bg-gradient-to-br from-purple-400 via-purple-500 to-purple-600 border-purple-300 shadow-purple-500/30',
      'bg-gradient-to-br from-orange-400 via-orange-500 to-orange-600 border-orange-300 shadow-orange-500/30',
      'bg-gradient-to-br from-cyan-400 via-cyan-500 to-cyan-600 border-cyan-300 shadow-cyan-500/30',
      'bg-gradient-to-br from-red-400 via-red-500 to-red-600 border-red-300 shadow-red-500/30',
      'bg-gradient-to-br from-yellow-400 via-yellow-500 to-yellow-600 border-yellow-300 shadow-yellow-500/30',
      'bg-gradient-to-br from-indigo-400 via-indigo-500 to-indigo-600 border-indigo-300 shadow-indigo-500/30',
      'bg-gradient-to-br from-teal-400 via-teal-500 to-teal-600 border-teal-300 shadow-teal-500/30',
    ];
    return colors[(value - 1) % colors.length];
  };

  if (gameComplete) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
        <div className="bg-gray-800 p-8 rounded-2xl shadow-2xl text-center max-w-md mx-4">
          <div className="w-20 h-20 bg-gradient-to-br from-pink-400 to-pink-600 rounded-full mx-auto mb-4 flex items-center justify-center">
            <Trophy className="h-10 w-10 text-white animate-bounce" />
          </div>
          <h3 className="text-2xl font-bold text-white mb-2">Memory Master!</h3>
          <p className="text-gray-400 mb-4">
            You completed the memory game in {moves} moves!
          </p>
          <div className="text-3xl font-bold bg-gradient-to-r from-pink-600 to-purple-600 bg-clip-text text-transparent mb-6">
            Amazing Work!
          </div>
          <button
            onClick={() => window.location.reload()}
            className="px-6 py-3 bg-gradient-to-r from-pink-500 to-purple-600 text-white rounded-xl font-medium hover:from-pink-600 hover:to-purple-700 transform hover:scale-105 transition-all duration-200 shadow-lg"
          >
            Play Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-900 via-pink-800 to-red-900 text-white p-6">
      <div className="max-w-4xl mx-auto">
        {/* Compact Premium Header */}
        <div className="text-center mb-6">
          <div className="inline-block bg-gradient-to-r from-yellow-600 to-orange-600 rounded-2xl p-4 border-2 border-yellow-400 shadow-xl">
            <div className="bg-gradient-to-b from-amber-800 to-amber-900 rounded-xl p-4 border border-amber-400">
              <div className="flex items-center justify-center space-x-4">
                <div className="text-3xl">🧠</div>
                <div>
                  <h1 className="text-2xl font-bold bg-gradient-to-r from-yellow-300 to-orange-300 bg-clip-text text-transparent">
                    MEMORY MASTER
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
            <div className="bg-gradient-to-r from-red-600 to-red-700 rounded-xl px-4 py-2 border border-red-400 shadow-lg">
              <div className="text-red-200 text-xs font-bold">MOVES</div>
              <div className="text-xl font-bold text-white">{moves}</div>
            </div>
            
            <div className="bg-gradient-to-r from-green-600 to-emerald-700 rounded-xl px-4 py-2 border border-green-400 shadow-lg">
              <div className="text-green-200 text-xs font-bold">MATCHED</div>
              <div className="text-xl font-bold text-white">{matchedCards.length / 2} / {cardPairs}</div>
            </div>
            
            <div className="bg-gradient-to-r from-purple-600 to-pink-700 rounded-xl px-4 py-2 border border-purple-400 shadow-lg">
              <div className="text-purple-200 text-xs font-bold">PROGRESS</div>
              <div className="text-xl font-bold text-white">{Math.round((matchedCards.length / totalCards) * 100)}%</div>
            </div>
          </div>
        </div>
      
        {/* Game Grid - Centered and Properly Sized */}
        <div className="flex justify-center">
          <div 
            className="grid gap-3 p-6 bg-black/40 backdrop-blur-sm rounded-2xl border border-white/20 shadow-2xl"
            style={{ 
              gridTemplateColumns: `repeat(${gridSize}, 1fr)`,
              width: 'fit-content'
            }}
          >
            {cards.map((card, index) => (
              <button
                key={index}
                onClick={() => handleCardClick(index)}
                className={`
                  w-14 h-14 md:w-16 md:h-16 rounded-lg font-bold text-white text-sm md:text-lg
                  transition-all duration-300 transform hover:scale-105 active:scale-95
                  shadow-lg hover:shadow-xl disabled:cursor-not-allowed border-2 relative
                  ${isCardFlipped(index)
                    ? getCardColor(card) + ' animate-pulse'
                    : 'bg-gradient-to-br from-slate-600 to-slate-800 hover:from-slate-500 hover:to-slate-700 border-slate-400'
                  }
                `}
                disabled={flippedCards.length >= 2}
              >
                <div className={`transition-all duration-500 ${isCardFlipped(index) ? 'scale-100 opacity-100' : 'scale-0 opacity-0'}`}>
                  {isCardFlipped(index) ? card : ''}
                </div>
                <div className={`absolute inset-0 flex items-center justify-center transition-all duration-500 ${isCardFlipped(index) ? 'scale-0 opacity-0' : 'scale-100 opacity-100'}`}>
                  <div className="text-xl">🎴</div>
                </div>
              </button>
            ))}
          </div>
        </div>
        
        {/* Instructions */}
        <div className="text-center mt-6 p-3 bg-white/10 backdrop-blur-sm rounded-xl border border-white/20">
          <div className="flex items-center justify-center space-x-2 text-white/80">
            <Brain className="h-4 w-4" />
            <span className="text-sm">Click cards to flip them and find matching pairs!</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MemoryGame;