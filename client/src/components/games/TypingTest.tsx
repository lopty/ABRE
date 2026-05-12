import React, { useState, useEffect, useRef } from 'react';
import { Clock, Keyboard, Repeat, Zap, Trophy, Target, CheckCircle, Star, X, Award } from 'lucide-react';

interface TypingTestProps {
  level: number;
  onComplete: (score: number, timeSpent: number) => void;
}

const TypingTest: React.FC<TypingTestProps> = ({ level, onComplete }) => {
  const [text, setText] = useState<string>('');
  const [input, setInput] = useState<string>('');
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [correctChars, setCorrectChars] = useState<number>(0);
  const [incorrectChars, setIncorrectChars] = useState<number>(0);
  const [startTime, setStartTime] = useState<number | null>(null);
  const [endTime, setEndTime] = useState<number | null>(null);
  const [wpm, setWpm] = useState<number>(0);
  const [accuracy, setAccuracy] = useState<number>(100);
  const [timeLeft, setTimeLeft] = useState<number>(60);
  const [gameStarted, setGameStarted] = useState<boolean>(false);
  const [gameOver, setGameOver] = useState<boolean>(false);
  const [showResults, setShowResults] = useState<boolean>(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Get text based on level
  const getTextForLevel = (level: number) => {
    // Basic business phrases for level 1
    const level1Texts = [
      "Our company focuses on delivering high-quality products to our customers. We believe in innovation and customer satisfaction.",
      "The quarterly report shows significant growth in our market share. We expect this trend to continue in the coming months.",
      "Team collaboration is essential for project success. Regular meetings help us stay on track and address issues promptly."
    ];
    
    // More complex business texts for higher levels
    const level2Texts = [
      "The implementation of our new customer relationship management system has significantly improved our sales team's efficiency and customer retention rates.",
      "Our financial analysis indicates that the return on investment for the proposed expansion project exceeds our minimum threshold, making it a viable opportunity for growth.",
      "The marketing department has developed a comprehensive digital strategy that leverages social media platforms and content marketing to increase brand awareness."
    ];
    
    const level3Texts = [
      "The board of directors has approved the strategic five-year plan, which includes significant investments in research and development, market expansion, and talent acquisition to maintain our competitive advantage.",
      "Our supply chain optimization initiative has resulted in a 15% reduction in procurement costs and a 20% improvement in delivery times, enhancing both our profitability and customer satisfaction metrics.",
      "The human resources department is implementing a new performance management system that aligns individual goals with organizational objectives and provides more frequent feedback opportunities."
    ];
    
    const level4Texts = [
      "The cross-functional team responsible for the enterprise resource planning system implementation has successfully completed the initial phase, which included data migration, user training, and process documentation, all within the established timeline and budget constraints.",
      "Our comprehensive market analysis reveals significant opportunities in emerging markets, particularly in Southeast Asia and Latin America, where rising middle-class populations and increasing digital adoption rates create favorable conditions for our product portfolio.",
      "The sustainability committee has proposed an ambitious carbon neutrality plan that encompasses renewable energy procurement, energy efficiency improvements in our facilities, and a transition to electric vehicles for our corporate fleet by 2030."
    ];
    
    const level5Texts = [
      "The quarterly financial results exceeded analyst expectations, with revenue growth of 12.5% year-over-year and an EBITDA margin improvement of 150 basis points, primarily driven by operational efficiencies and the successful integration of our recent acquisitions.",
      "Our comprehensive digital transformation initiative encompasses the modernization of legacy systems, implementation of artificial intelligence and machine learning capabilities, and the development of a data-driven decision-making framework to enhance our competitive positioning in an increasingly technology-dependent marketplace.",
      "The board's risk management committee has conducted a thorough assessment of potential geopolitical, economic, and environmental factors that could impact our global operations, resulting in the development of robust contingency plans and strategic hedging mechanisms to mitigate identified vulnerabilities."
    ];
    
    // Even more complex and longer texts for highest levels
    const highLevelTexts = [
      "The strategic merger between our organization and our primary competitor represents a paradigm shift in the industry landscape, creating unprecedented opportunities for synergistic value creation through combined research and development capabilities, complementary product portfolios, and expanded geographic reach, while simultaneously presenting complex integration challenges that will require meticulous planning and execution to realize the projected $500 million in annual cost savings and revenue enhancements.",
      "Our comprehensive environmental, social, and governance (ESG) framework has been recognized by independent rating agencies as industry-leading, with particular commendation for our science-based carbon reduction targets, diversity and inclusion initiatives, and transparent reporting practices, all of which contribute to our long-term resilience and appeal to increasingly conscientious investors and consumers who prioritize sustainability in their decision-making processes.",
      "The implementation of our enterprise-wide artificial intelligence and machine learning platform has fundamentally transformed our operational capabilities, enabling predictive maintenance in manufacturing facilities, personalized customer experiences across digital touchpoints, algorithmic optimization of supply chain logistics, and data-driven insights for strategic decision-making, collectively generating an estimated $75 million in incremental annual value through efficiency gains and revenue opportunities."
    ];
    
    // Select text based on level
    let selectedTexts;
    if (level <= 2) {
      selectedTexts = level1Texts;
    } else if (level <= 4) {
      selectedTexts = level2Texts;
    } else if (level <= 6) {
      selectedTexts = level3Texts;
    } else if (level <= 8) {
      selectedTexts = level4Texts;
    } else if (level <= 9) {
      selectedTexts = level5Texts;
    } else {
      selectedTexts = highLevelTexts;
    }
    
    // Randomly select one text from the appropriate array
    return selectedTexts[Math.floor(Math.random() * selectedTexts.length)];
  };

  // Initialize game
  useEffect(() => {
    setText(getTextForLevel(level));
    setInput('');
    setCurrentIndex(0);
    setCorrectChars(0);
    setIncorrectChars(0);
    setStartTime(null);
    setEndTime(null);
    setWpm(0);
    setAccuracy(100);
    setTimeLeft(60);
    setGameStarted(false);
    setGameOver(false);
    setShowResults(false);
  }, [level]);

  // Timer
  useEffect(() => {
    let timer: NodeJS.Timeout;
    
    if (gameStarted && !gameOver) {
      timer = setInterval(() => {
        setTimeLeft(prevTime => {
          if (prevTime <= 1) {
            clearInterval(timer);
            endGame();
            return 0;
          }
          return prevTime - 1;
        });
      }, 1000);
    }
    
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [gameStarted, gameOver]);

  // End game
  const endGame = () => {
    if (!startTime) return;
    
    const end = Date.now();
    setEndTime(end);
    
    const timeInMinutes = (end - startTime) / 60000;
    const wordsTyped = input.trim().split(/\s+/).length;
    const calculatedWpm = Math.round(wordsTyped / timeInMinutes);
    
    const totalChars = correctChars + incorrectChars;
    const calculatedAccuracy = totalChars > 0 ? Math.round((correctChars / totalChars) * 100) : 100;
    
    setWpm(calculatedWpm);
    setAccuracy(calculatedAccuracy);
    setGameOver(true);
    setShowResults(true);
    
    // Calculate score based on WPM, accuracy, and level
    const score = Math.round(calculatedWpm * (calculatedAccuracy / 100) * (1 + level * 0.1));
    
    // Delay to show the completed text before showing results
    setTimeout(() => {
      onComplete(score, Math.round((end - startTime) / 1000));
    }, 2000);
  };

  // Handle input change
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    
    if (!gameStarted && value.length > 0) {
      setGameStarted(true);
      setStartTime(Date.now());
    }
    
    setInput(value);
    
    // Check correctness
    const textToCheck = text.substring(0, value.length);
    let correct = 0;
    let incorrect = 0;
    
    for (let i = 0; i < value.length; i++) {
      if (i < textToCheck.length) {
        if (value[i] === textToCheck[i]) {
          correct++;
        } else {
          incorrect++;
        }
      } else {
        incorrect++;
      }
    }
    
    setCorrectChars(correct);
    setIncorrectChars(incorrect);
    setCurrentIndex(value.length);
    
    // Check if completed
    if (value.length === text.length) {
      endGame();
    }
  };

  // Reset game
  const resetGame = () => {
    setText(getTextForLevel(level));
    setInput('');
    setCurrentIndex(0);
    setCorrectChars(0);
    setIncorrectChars(0);
    setStartTime(null);
    setEndTime(null);
    setWpm(0);
    setAccuracy(100);
    setTimeLeft(60);
    setGameStarted(false);
    setGameOver(false);
    setShowResults(false);
    
    // Focus input
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  // Render text with highlighting
  const renderText = () => {
    return (
      <div className="text-lg leading-relaxed font-mono">
        {text.split('').map((char, index) => {
          let className = '';
          
          if (index < currentIndex) {
            className = input[index] === char ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400';
          } else if (index === currentIndex) {
            className = 'bg-blue-200 dark:bg-blue-800 text-white';
          } else {
            className = 'text-white';
          }
          
          return (
            <span key={index} className={className}>
              {char}
            </span>
          );
        })}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-900 via-cyan-800 to-teal-900 text-white p-6">
      <div className="max-w-5xl mx-auto">
        {/* Compact Premium Header */}
        <div className="text-center mb-6">
          <div className="inline-block bg-gradient-to-r from-cyan-600 to-blue-600 rounded-2xl p-4 border-2 border-cyan-400 shadow-xl">
            <div className="bg-gradient-to-b from-blue-800 to-blue-900 rounded-xl p-4 border border-blue-400">
              <div className="flex items-center justify-center space-x-4">
                <div className="text-3xl">⚡</div>
                <div>
                  <h1 className="text-2xl font-bold bg-gradient-to-r from-cyan-300 to-blue-300 bg-clip-text text-transparent">
                    SPEED TYPING
                  </h1>
                  <div className="flex items-center justify-center space-x-2 mt-1">
                    <span className="text-cyan-300 text-sm font-bold">LEVEL {level}</span>
                    <div className="flex space-x-1">
                      {[...Array(3)].map((_, i) => (
                        <span key={i} className={`text-sm ${i < level ? 'text-cyan-400' : 'text-gray-600'}`}>⭐</span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Stats Header */}
        <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="text-center p-4 bg-gradient-to-br from-cyan-500 to-cyan-600 rounded-xl text-white shadow-lg">
          <div className="flex items-center justify-center mb-2">
            <Clock className="h-5 w-5 mr-2" />
            <span className="text-sm font-medium opacity-90">Time</span>
          </div>
          <div className="text-2xl font-bold">{timeLeft}s</div>
        </div>
        
        <div className="text-center p-4 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl text-white shadow-lg">
          <div className="flex items-center justify-center mb-2">
            <Zap className="h-5 w-5 mr-2" />
            <span className="text-sm font-medium opacity-90">WPM</span>
          </div>
          <div className="text-2xl font-bold">{wpm}</div>
        </div>
        
        <div className="text-center p-4 bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-xl text-white shadow-lg">
          <div className="flex items-center justify-center mb-2">
            <Target className="h-5 w-5 mr-2" />
            <span className="text-sm font-medium opacity-90">Accuracy</span>
          </div>
          <div className="text-2xl font-bold">{accuracy}%</div>
        </div>
      </div>
      
      {/* Game Board */}
      <div className="space-y-6">
        {/* Text Display - Clickable */}
        <div 
          className="bg-gray-800 p-6 rounded-xl border-2 border-cyan-200 dark:border-cyan-800 shadow-lg cursor-text hover:border-cyan-400 dark:hover:border-cyan-600 transition-all"
          onClick={() => {
            if (inputRef.current) {
              inputRef.current.focus();
            }
          }}
        >
          <div className="text-lg leading-relaxed font-mono">
            {renderText()}
          </div>
        </div>
        
        {/* Hidden Input - Only for capturing keystrokes */}
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={handleInputChange}
          disabled={gameOver}
          className="sr-only"
          autoFocus
        />
        
        {/* Progress Bar */}
        <div className="bg-gray-800 p-4 rounded-xl shadow-lg">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-gray-400">Progress</span>
            <span className="text-sm font-bold text-cyan-600 dark:text-cyan-400">
              {Math.round((currentIndex / text.length) * 100)}%
            </span>
          </div>
          <div className="w-full bg-gray-700 dark:bg-gray-700 rounded-full h-3 shadow-inner">
            <div 
              className="bg-gradient-to-r from-cyan-500 to-blue-600 h-3 rounded-full transition-all duration-500 shadow-lg"
              style={{ width: `${(currentIndex / text.length) * 100}%` }}
            ></div>
          </div>
        </div>
      </div>

      {/* Action Button */}
      <div className="flex justify-center mt-8">
        <button
          onClick={resetGame}
          className="flex items-center px-8 py-4 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700 text-white rounded-xl font-medium transition-all duration-200 shadow-lg hover:shadow-xl transform hover:scale-105"
        >
          <Repeat className="h-5 w-5 mr-2" />
          New Challenge
        </button>
      </div>
      
      {/* Game Results Modal */}
      {showResults && (
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
          <div className="bg-gray-800 rounded-2xl shadow-2xl max-w-md w-full mx-4">
            <div className="p-6 text-center">
              <div className="w-20 h-20 bg-gradient-to-br from-cyan-400 to-blue-600 rounded-full mx-auto mb-4 flex items-center justify-center">
                <Trophy className="h-10 w-10 text-white animate-bounce" />
              </div>
              <h3 className="text-2xl font-bold text-white mb-2">Typing Master!</h3>
              <p className="text-gray-400 mb-6">
                You've completed the typing challenge!
              </p>
              
              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="bg-gradient-to-br from-cyan-500 to-cyan-600 p-4 rounded-xl text-white">
                  <div className="text-3xl font-bold">{wpm}</div>
                  <div className="text-sm opacity-90">WPM</div>
                </div>
                
                <div className="bg-gradient-to-br from-blue-500 to-blue-600 p-4 rounded-xl text-white">
                  <div className="text-3xl font-bold">{accuracy}%</div>
                  <div className="text-sm opacity-90">Accuracy</div>
                </div>
              </div>
              
              <div className="text-3xl font-bold bg-gradient-to-r from-cyan-600 to-blue-600 bg-clip-text text-transparent mb-6">
                Score: {Math.round(wpm * (accuracy / 100) * (1 + level * 0.1))}
              </div>
              
              <button
                onClick={() => setShowResults(false)}
                className="px-6 py-3 bg-gradient-to-r from-cyan-500 to-blue-600 text-white rounded-xl font-medium hover:from-cyan-600 hover:to-blue-700 transform hover:scale-105 transition-all duration-200 shadow-lg"
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
};

export default TypingTest;