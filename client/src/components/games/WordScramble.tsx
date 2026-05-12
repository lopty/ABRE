import React, { useState, useEffect } from 'react';
import { Shuffle, Clock, CheckCircle, XCircle, RefreshCw, Trophy, Lightbulb, Star, Zap, Target } from 'lucide-react';

interface WordScrambleProps {
  level: number;
  onComplete: (score: number, timeSpent: number) => void;
}

interface WordData {
  word: string;
  scrambled: string;
  hint: string;
  category: string;
  difficulty: string;
}

const WordScrambleGame: React.FC<WordScrambleProps> = ({ level, onComplete }) => {
  const [words, setWords] = useState<WordData[]>([]);
  const [currentWord, setCurrentWord] = useState(0);
  const [userInput, setUserInput] = useState('');
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(45);
  const [gameStarted, setGameStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [feedback, setFeedback] = useState<'correct' | 'incorrect' | null>(null);
  const [startTime, setStartTime] = useState<number | null>(null);

  // Business and professional vocabulary organized by difficulty
  const wordBank: WordData[] = [
    // Easy Level (1-2)
    { word: "PROFIT", scrambled: "FIPTOR", hint: "Money earned after expenses", category: "Finance", difficulty: "easy" },
    { word: "BUDGET", scrambled: "TEGDUB", hint: "Financial plan for spending", category: "Finance", difficulty: "easy" },
    { word: "MARKET", scrambled: "TEMRAK", hint: "Place where goods are sold", category: "Business", difficulty: "easy" },
    { word: "LEADER", scrambled: "REDAEL", hint: "Person who guides others", category: "Management", difficulty: "easy" },
    { word: "CLIENT", scrambled: "TEILNC", hint: "Customer or business partner", category: "Sales", difficulty: "easy" },
    { word: "OFFICE", scrambled: "CEFIFO", hint: "Workplace environment", category: "Workplace", difficulty: "easy" },
    { word: "SKILLS", scrambled: "LLSIKS", hint: "Abilities and competencies", category: "Professional", difficulty: "easy" },
    { word: "GROWTH", scrambled: "HTWORG", hint: "Increase or development", category: "Business", difficulty: "easy" },

    // Medium Level (3-5)
    { word: "STRATEGY", scrambled: "GYETARTS", hint: "Long-term business plan", category: "Planning", difficulty: "medium" },
    { word: "REVENUE", scrambled: "EEVENUR", hint: "Total income generated", category: "Finance", difficulty: "medium" },
    { word: "DEADLINE", scrambled: "NEADEILD", hint: "Final date for completion", category: "Project", difficulty: "medium" },
    { word: "QUALITY", scrambled: "YTILAQU", hint: "Standard of excellence", category: "Standards", difficulty: "medium" },
    { word: "TRAINING", scrambled: "GNINIART", hint: "Skill development process", category: "Learning", difficulty: "medium" },
    { word: "MEETING", scrambled: "GNITEEM", hint: "Formal business gathering", category: "Communication", difficulty: "medium" },
    { word: "PROJECT", scrambled: "TCEJORP", hint: "Temporary endeavor with goals", category: "Management", difficulty: "medium" },
    { word: "CUSTOMER", scrambled: "REMOTSUC", hint: "Person who buys products", category: "Sales", difficulty: "medium" },

    // Hard Level (6-8)
    { word: "INNOVATION", scrambled: "NOITAVONNI", hint: "Introduction of new ideas", category: "Development", difficulty: "hard" },
    { word: "EFFICIENCY", scrambled: "YCNEICIFFE", hint: "Achieving maximum productivity", category: "Operations", difficulty: "hard" },
    { word: "STAKEHOLDER", scrambled: "REDLOHEKATS", hint: "Person with interest in company", category: "Business", difficulty: "hard" },
    { word: "ANALYTICS", scrambled: "SCITYLANA", hint: "Data analysis for insights", category: "Technology", difficulty: "hard" },
    { word: "BENCHMARK", scrambled: "KRAMHCNEB", hint: "Standard for comparison", category: "Performance", difficulty: "hard" },
    { word: "PORTFOLIO", scrambled: "OILOFTROP", hint: "Collection of investments", category: "Finance", difficulty: "hard" },
    { word: "SYNERGY", scrambled: "YGRENS", hint: "Combined effect greater than sum", category: "Collaboration", difficulty: "hard" },
    { word: "COMPLIANCE", scrambled: "ECNAILPMOC", hint: "Following rules and regulations", category: "Legal", difficulty: "hard" },

    // Expert Level (9-10)
    { word: "OPTIMIZATION", scrambled: "NOITAZIMITPO", hint: "Making best use of resources", category: "Operations", difficulty: "expert" },
    { word: "DIVERSIFICATION", scrambled: "NOITACIFISREVID", hint: "Spreading investments or risks", category: "Strategy", difficulty: "expert" },
    { word: "SCALABILITY", scrambled: "YTILIBAALCS", hint: "Ability to grow efficiently", category: "Growth", difficulty: "expert" },
    { word: "SUSTAINABILITY", scrambled: "YTILIBANIATSUS", hint: "Long-term environmental responsibility", category: "Environment", difficulty: "expert" },
    { word: "PROCUREMENT", scrambled: "TNEMERUCOPRP", hint: "Process of obtaining goods/services", category: "Supply Chain", difficulty: "expert" },
    { word: "ENTREPRENEUR", scrambled: "RUENERPRETNE", hint: "Person starting new business", category: "Business", difficulty: "expert" },
    { word: "DIGITALIZATION", scrambled: "NOITAZITLATIGID", hint: "Converting to digital processes", category: "Technology", difficulty: "expert" },
    { word: "TRANSFORMATION", scrambled: "NOITAMROFSNART", hint: "Fundamental change process", category: "Change", difficulty: "expert" }
  ];

  // Scramble a word randomly
  const scrambleWord = (word: string): string => {
    const letters = word.split('');
    for (let i = letters.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [letters[i], letters[j]] = [letters[j], letters[i]];
    }
    return letters.join('');
  };

  // Generate words based on level
  const generateWords = (level: number): WordData[] => {
    const numWords = 5; // Always 5 words
    let availableWords: WordData[] = [];

    // Select words based on level difficulty
    if (level <= 2) {
      availableWords = wordBank.filter(w => w.difficulty === 'easy');
    } else if (level <= 5) {
      availableWords = wordBank.filter(w => w.difficulty === 'medium');
    } else if (level <= 8) {
      availableWords = wordBank.filter(w => w.difficulty === 'hard');
    } else {
      availableWords = wordBank.filter(w => w.difficulty === 'expert');
    }

    // Randomly select and re-scramble words
    const shuffled = [...availableWords].sort(() => 0.5 - Math.random());
    const selectedWords = shuffled.slice(0, numWords);
    
    // Re-scramble each word to ensure uniqueness
    return selectedWords.map(word => ({
      ...word,
      scrambled: scrambleWord(word.word)
    }));
  };

  const startGame = () => {
    const gameWords = generateWords(level);
    setWords(gameWords);
    setGameStarted(true);
    setStartTime(Date.now());
    setTimeLeft(45); // 45 seconds per word
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!userInput.trim()) return;

    const currentWordData = words[currentWord];
    const isCorrect = userInput.toUpperCase() === currentWordData.word;

    setFeedback(isCorrect ? 'correct' : 'incorrect');

    if (isCorrect) {
      setScore(score + (showHint ? 5 : 10)); // Reduced points if hint was used
    }

    setTimeout(() => {
      if (currentWord < words.length - 1) {
        setCurrentWord(currentWord + 1);
        setUserInput('');
        setShowHint(false);
        setFeedback(null);
        setTimeLeft(45);
      } else {
        finishGame();
      }
    }, 2000);
  };

  const finishGame = () => {
    setGameOver(true);
    if (startTime) {
      const totalTime = Math.floor((Date.now() - startTime) / 1000);
      const finalScore = score + (level * 5); // Level bonus
      setTimeout(() => {
        onComplete(finalScore, totalTime);
      }, 2000);
    }
  };

  const resetGame = () => {
    setWords([]);
    setCurrentWord(0);
    setUserInput('');
    setScore(0);
    setTimeLeft(45);
    setGameStarted(false);
    setGameOver(false);
    setShowHint(false);
    setFeedback(null);
    setStartTime(null);
  };

  const checkAnswer = () => {
    if (!userInput.trim()) return;
    
    const isCorrect = userInput.toUpperCase() === currentWordData.word.toUpperCase();
    setFeedback(isCorrect ? 'correct' : 'incorrect');
    
    if (isCorrect) {
      const points = showHint ? 5 : 10; // Less points if hint was used
      setScore(score + points);
    }
    
    setTimeout(() => {
      if (currentWord < words.length - 1) {
        setCurrentWord(currentWord + 1);
        setUserInput('');
        setShowHint(false);
        setFeedback(null);
        setTimeLeft(45);
      } else {
        finishGame();
      }
    }, 2000);
  };

  const skipWord = () => {
    if (currentWord < words.length - 1) {
      setCurrentWord(currentWord + 1);
      setUserInput('');
      setShowHint(false);
      setFeedback(null);
      setTimeLeft(45);
    } else {
      finishGame();
    }
  };

  // Timer countdown
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (gameStarted && !gameOver && timeLeft > 0 && feedback === null) {
      timer = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            skipWord();
            return 45;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [gameStarted, gameOver, timeLeft, feedback, currentWord]);

  if (!gameStarted) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-purple-900 to-pink-900 text-white relative overflow-hidden flex items-center justify-center">
        {/* Animated Background Elements */}
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute top-20 left-10 w-32 h-32 bg-indigo-500/10 rounded-full animate-pulse"></div>
          <div className="absolute bottom-20 right-10 w-40 h-40 bg-pink-500/10 rounded-full animate-pulse delay-1000"></div>
          <div className="absolute top-1/2 left-1/4 w-24 h-24 bg-purple-500/10 rounded-full animate-pulse delay-500"></div>
        </div>

        <div className="relative z-10 text-center">
          <div className="inline-block relative mb-8">
            <div className="bg-gradient-to-r from-yellow-600 to-orange-600 rounded-3xl p-8 border-4 border-yellow-400 shadow-2xl transform rotate-1">
              <div className="bg-gradient-to-b from-indigo-800 to-purple-900 rounded-2xl p-8 border-2 border-indigo-400 transform -rotate-1">
                <div className="text-8xl mb-4 animate-spin">🔤</div>
                <h1 className="text-5xl font-bold bg-gradient-to-r from-yellow-300 to-orange-300 bg-clip-text text-transparent mb-4">
                  WORD SCRAMBLE
                </h1>
                <div className="flex items-center justify-center space-x-4 mb-6">
                  <span className="text-yellow-300 text-2xl font-bold">LEVEL {level}</span>
                  <div className="flex space-x-1">
                    {[...Array(5)].map((_, i) => (
                      <span key={i} className={`text-3xl ${i < level ? 'text-yellow-400' : 'text-gray-600'}`}>⭐</span>
                    ))}
                  </div>
                </div>
                <p className="text-purple-200 text-lg mb-8">
                  Unscramble business terms and professional vocabulary!<br/>
                  You have 45 seconds per word. Ready to play?
                </p>
                <button
                  onClick={startGame}
                  className="bg-gradient-to-r from-indigo-500 to-pink-500 hover:from-indigo-600 hover:to-pink-600 px-16 py-6 rounded-3xl font-bold text-2xl transition-all transform hover:scale-105 shadow-2xl border-4 border-indigo-300 animate-bounce"
                >
                  🎮 START GAME
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (gameOver) {
    const maxScore = words.length * 10;
    const percentage = Math.round((score / maxScore) * 100);
    
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
        <div className="bg-gradient-to-br from-pink-50 via-purple-50 to-indigo-50 dark:from-gray-800 dark:to-gray-900 p-8 rounded-2xl shadow-2xl text-center max-w-md mx-4">
          <div className="w-24 h-24 bg-gradient-to-br from-yellow-400 via-orange-500 to-red-500 rounded-full mx-auto mb-6 flex items-center justify-center animate-bounce">
            <Trophy className="h-12 w-12 text-white animate-pulse" />
          </div>
          <h3 className="text-3xl font-bold bg-gradient-to-r from-pink-600 via-purple-600 to-indigo-600 bg-clip-text text-transparent mb-4">
            🎉 Amazing Work! 🎉
          </h3>
          <div className="mb-6">
            <div className="text-5xl font-bold bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent mb-2">
              {score} / {maxScore}
            </div>
            <div className="text-xl font-semibold text-purple-400">
              {percentage}% Success Rate
            </div>
          </div>
          <div className="text-lg text-gray-400 mb-8">
            You unscrambled {Math.floor(score / 10)} words correctly!
          </div>
          <button
            onClick={resetGame}
            className="px-8 py-4 bg-gradient-to-r from-pink-500 via-purple-500 to-indigo-500 text-white rounded-xl font-bold text-lg hover:from-pink-600 hover:via-purple-600 hover:to-indigo-600 transform hover:scale-105 transition-all duration-300 shadow-xl"
          >
            <RefreshCw className="h-6 w-6 mr-2 inline" />
            🎮 Play Again
          </button>
        </div>
      </div>
    );
  }

  const currentWordData = words[currentWord];
  if (!currentWordData) return null;

  return (
    <div className="max-w-4xl mx-auto p-8 bg-gradient-to-br from-pink-50 via-purple-50 to-indigo-50 dark:from-gray-800 dark:to-gray-900 rounded-2xl shadow-2xl">
      {/* Header */}
      <div className="text-center mb-8">
        <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-pink-500 via-purple-500 to-indigo-500 rounded-full mb-4">
          <Shuffle className="h-8 w-8 text-white" />
        </div>
        <h2 className="text-3xl font-bold bg-gradient-to-r from-pink-600 via-purple-600 to-indigo-600 bg-clip-text text-transparent mb-2">
          Word Scramble
        </h2>
        <div className="flex items-center justify-center space-x-4 text-sm text-gray-400">
          <span className="px-3 py-1 bg-pink-100 dark:bg-pink-900/30 text-pink-700 dark:text-pink-300 rounded-full font-medium">
            Level {level}
          </span>
          <span>•</span>
          <span>Word {currentWord + 1} of {words.length}</span>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        <div className="text-center p-4 bg-gradient-to-br from-orange-500 to-red-500 rounded-xl text-white shadow-lg">
          <div className="flex items-center justify-center mb-2">
            <Clock className="h-5 w-5 mr-2" />
            <span className="text-sm font-medium opacity-90">Time</span>
          </div>
          <div className="text-2xl font-bold">{timeLeft}s</div>
        </div>
        
        <div className="text-center p-4 bg-gradient-to-br from-purple-500 to-indigo-500 rounded-xl text-white shadow-lg">
          <div className="flex items-center justify-center mb-2">
            <Target className="h-5 w-5 mr-2" />
            <span className="text-sm font-medium opacity-90">Score</span>
          </div>
          <div className="text-2xl font-bold">{score}</div>
        </div>
        
        <div className="text-center p-4 bg-gradient-to-br from-emerald-500 to-teal-500 rounded-xl text-white shadow-lg">
          <div className="flex items-center justify-center mb-2">
            <Zap className="h-5 w-5 mr-2" />
            <span className="text-sm font-medium opacity-90">Progress</span>
          </div>
          <div className="text-lg font-bold">{currentWord + 1}/{words.length}</div>
        </div>
      </div>

      {/* Scrambled Word Card */}
      <div className="mb-8">
        <div className="bg-gradient-to-br from-white to-gray-50 dark:from-gray-800 dark:to-gray-900 p-8 rounded-2xl shadow-2xl border-4 border-gradient-to-r from-pink-300 via-purple-300 to-indigo-300">
          <div className="text-center mb-6">
            <span className="px-4 py-2 bg-gradient-to-r from-pink-100 to-purple-100 dark:from-pink-900/30 dark:to-purple-900/30 text-pink-700 dark:text-pink-300 rounded-full text-sm font-medium">
              {currentWordData.category}
            </span>
          </div>
          
          <div className="text-center mb-8">
            <div className="text-6xl font-bold font-mono tracking-wider mb-4">
              {currentWordData.scrambled.split('').map((letter, index) => (
                <span 
                  key={index} 
                  className="inline-block mx-2 p-3 bg-gradient-to-br from-blue-500 to-purple-600 text-white rounded-xl shadow-lg transform hover:scale-110 transition-all duration-200 animate-bounce border-2 border-white"
                  style={{ animationDelay: `${index * 0.1}s` }}
                >
                  {letter}
                </span>
              ))}
            </div>
            <p className="text-lg text-gray-400">
              Unscramble this {currentWordData.category.toLowerCase()} term!</p>
          </div>

          {/* Input Section */}
          <div className="space-y-4">
            <input
              type="text"
              value={userInput}
              onChange={(e) => setUserInput(e.target.value.toUpperCase())}
              onKeyPress={(e) => e.key === 'Enter' && checkAnswer()}
              placeholder="Type your answer here..."
              className="w-full p-4 text-2xl font-bold text-center bg-gradient-to-r from-pink-50 to-purple-50 dark:from-gray-700 dark:to-gray-800 border-3 border-purple-300 dark:border-purple-600 rounded-xl focus:outline-none focus:ring-4 focus:ring-purple-400 focus:border-purple-500 transition-all duration-200"
              disabled={feedback !== null}
            />
            
            <div className="flex space-x-4">
              <button
                onClick={checkAnswer}
                disabled={!userInput.trim() || feedback !== null}
                className="flex-1 px-6 py-3 bg-gradient-to-r from-green-500 to-emerald-500 text-white rounded-xl font-bold text-lg hover:from-green-600 hover:to-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed transform hover:scale-105 transition-all duration-200 shadow-lg"
              >
                <CheckCircle className="h-6 w-6 mr-2 inline" />
                Submit Answer
              </button>
              
              <button
                onClick={() => setShowHint(!showHint)}
                className="px-6 py-3 bg-gradient-to-r from-yellow-500 to-orange-500 text-white rounded-xl font-bold hover:from-yellow-600 hover:to-orange-600 transform hover:scale-105 transition-all duration-200 shadow-lg"
              >
                <Lightbulb className="h-6 w-6 mr-2 inline" />
                {showHint ? 'Hide' : 'Show'} Hint
              </button>
              
              <button
                onClick={skipWord}
                className="px-6 py-3 bg-gradient-to-r from-gray-500 to-gray-600 text-white rounded-xl font-bold hover:from-gray-600 hover:to-gray-700 transform hover:scale-105 transition-all duration-200 shadow-lg"
              >
                <XCircle className="h-6 w-6 mr-2 inline" />
                Skip
              </button>
            </div>
            
            {showHint && (
              <div className="p-4 bg-gradient-to-r from-yellow-100 to-orange-100 dark:from-yellow-900/30 dark:to-orange-900/30 rounded-xl border-2 border-yellow-300 dark:border-yellow-600">
                <div className="flex items-center text-yellow-200">
                  <Lightbulb className="h-5 w-5 mr-2" />
                  <span className="font-semibold">Hint: {currentWordData.hint}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="bg-gray-800 p-4 rounded-xl shadow-lg">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium text-gray-400">Game Progress</span>
          <span className="text-sm font-bold text-purple-400">
            {Math.round(((currentWord + 1) / words.length) * 100)}%
          </span>
        </div>
        <div className="w-full bg-gray-700 dark:bg-gray-700 rounded-full h-3 shadow-inner">
          <div 
            className="bg-gradient-to-r from-pink-500 via-purple-500 to-indigo-500 h-3 rounded-full transition-all duration-500 shadow-lg"
            style={{ width: `${((currentWord + 1) / words.length) * 100}%` }}
          ></div>
        </div>
      </div>

      {/* Feedback */}
      {feedback && (
        <div className={`fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-50 p-8 rounded-2xl shadow-2xl text-center ${
          feedback === 'correct' 
            ? 'bg-gradient-to-br from-green-400 to-emerald-500 text-white' 
            : 'bg-gradient-to-br from-red-400 to-red-500 text-white'
        }`}>
          <div className="text-6xl mb-4">
            {feedback === 'correct' ? '🎉' : '😔'}
          </div>
          <div className="text-2xl font-bold">
            {feedback === 'correct' ? 'Correct!' : 'Incorrect!'}
          </div>
          {feedback === 'incorrect' && (
            <div className="text-lg mt-2">
              The correct answer was: <span className="font-bold">{currentWordData.word}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default WordScrambleGame;