import React, { useState, useEffect } from 'react';
import { Clock, Repeat, X, Award, Star, Lightbulb } from 'lucide-react';

interface QuizGameProps {
  level: number;
  onComplete: (score: number, timeSpent: number) => void;
}

interface Question {
  id: number;
  question: string;
  options: string[];
  correctAnswer: number;
  difficulty: number;
}

const QuizGame: React.FC<QuizGameProps> = ({ level, onComplete }) => {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState<number>(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [correctAnswers, setCorrectAnswers] = useState<number>(0);
  const [time, setTime] = useState<number>(0);
  const [gameStarted, setGameStarted] = useState<boolean>(false);
  const [gameOver, setGameOver] = useState<boolean>(false);
  const [score, setScore] = useState<number>(0);
  const [showResults, setShowResults] = useState<boolean>(false);
  const [showFeedback, setShowFeedback] = useState<boolean>(false);
  const [isCorrect, setIsCorrect] = useState<boolean>(false);

  // Generate questions based on level
  const generateQuestions = () => {
    // Business-related questions with increasing difficulty
    const easyQuestions: Question[] = [
      {
        id: 1,
        question: "What does ROI stand for in business?",
        options: ["Return On Investment", "Rate Of Inflation", "Risk Of Inventory", "Revenue Over Income"],
        correctAnswer: 0,
        difficulty: 1
      },
      {
        id: 2,
        question: "Which of these is NOT one of the 4 Ps of Marketing?",
        options: ["Price", "Product", "Promotion", "Passion"],
        correctAnswer: 3,
        difficulty: 1
      },
      {
        id: 3,
        question: "What does CEO stand for?",
        options: ["Chief Executive Officer", "Company Executive Operator", "Chief Efficiency Organizer", "Corporate Executive Overseer"],
        correctAnswer: 0,
        difficulty: 1
      },
      {
        id: 4,
        question: "Which of these is a type of business ownership?",
        options: ["Partnership", "Friendship", "Relationship", "Membership"],
        correctAnswer: 0,
        difficulty: 1
      },
      {
        id: 5,
        question: "What is the main purpose of a business plan?",
        options: ["To outline company goals and strategies", "To list employee salaries", "To design the company logo", "To plan the office layout"],
        correctAnswer: 0,
        difficulty: 1
      }
    ];
    
    const mediumQuestions: Question[] = [
      {
        id: 6,
        question: "What is the difference between B2B and B2C?",
        options: [
          "Business-to-Business vs Business-to-Consumer", 
          "Back-to-Back vs Back-to-Customer", 
          "Business-to-Brand vs Brand-to-Consumer", 
          "Budget-to-Business vs Budget-to-Consumer"
        ],
        correctAnswer: 0,
        difficulty: 2
      },
      {
        id: 7,
        question: "What does SWOT analysis stand for?",
        options: [
          "Strengths, Weaknesses, Opportunities, Threats", 
          "Strategic Work Optimization Tactics", 
          "System Wide Operational Testing", 
          "Sales, Workforce, Operations, Technology"
        ],
        correctAnswer: 0,
        difficulty: 2
      },
      {
        id: 8,
        question: "Which financial statement shows a company's assets, liabilities, and shareholders' equity?",
        options: ["Balance Sheet", "Income Statement", "Cash Flow Statement", "Equity Statement"],
        correctAnswer: 0,
        difficulty: 2
      },
      {
        id: 9,
        question: "What is the purpose of a PESTEL analysis?",
        options: [
          "To analyze external macro-environmental factors", 
          "To evaluate employee performance", 
          "To calculate profit margins", 
          "To determine product pricing"
        ],
        correctAnswer: 0,
        difficulty: 2
      },
      {
        id: 10,
        question: "What does CRM stand for in business?",
        options: [
          "Customer Relationship Management", 
          "Corporate Resource Management", 
          "Critical Response Mechanism", 
          "Company Revenue Model"
        ],
        correctAnswer: 0,
        difficulty: 2
      }
    ];
    
    const hardQuestions: Question[] = [
      {
        id: 11,
        question: "Which of these is NOT one of Porter's Five Forces?",
        options: [
          "Digital Transformation", 
          "Threat of New Entrants", 
          "Bargaining Power of Suppliers", 
          "Rivalry Among Existing Competitors"
        ],
        correctAnswer: 0,
        difficulty: 3
      },
      {
        id: 12,
        question: "What is the difference between horizontal and vertical integration?",
        options: [
          "Horizontal integrates with competitors, vertical with supply chain", 
          "Horizontal affects product line, vertical affects management", 
          "Horizontal is domestic, vertical is international", 
          "Horizontal is short-term, vertical is long-term"
        ],
        correctAnswer: 0,
        difficulty: 3
      },
      {
        id: 13,
        question: "In accounting, what does EBITDA stand for?",
        options: [
          "Earnings Before Interest, Taxes, Depreciation, and Amortization", 
          "Estimated Business Income Tax and Debt Assessment", 
          "Equity-Based Investment in Technology Development Assets", 
          "Executive Board Income Through Direct Allocation"
        ],
        correctAnswer: 0,
        difficulty: 3
      },
      {
        id: 14,
        question: "What is the difference between a merger and an acquisition?",
        options: [
          "Merger combines companies, acquisition is one company buying another", 
          "Merger is domestic, acquisition is international", 
          "Merger is private, acquisition is public", 
          "Merger is temporary, acquisition is permanent"
        ],
        correctAnswer: 0,
        difficulty: 3
      },
      {
        id: 15,
        question: "What does the term 'blue ocean strategy' refer to?",
        options: [
          "Creating uncontested market space", 
          "Focusing on environmental sustainability", 
          "Expanding into international waters shipping", 
          "Implementing water conservation in business"
        ],
        correctAnswer: 0,
        difficulty: 3
      }
    ];
    
    const expertQuestions: Question[] = [
      {
        id: 16,
        question: "What is the difference between operating leverage and financial leverage?",
        options: [
          "Operating leverage relates to fixed costs, financial leverage to debt", 
          "Operating leverage is short-term, financial leverage is long-term", 
          "Operating leverage affects employees, financial leverage affects shareholders", 
          "Operating leverage is domestic, financial leverage is international"
        ],
        correctAnswer: 0,
        difficulty: 4
      },
      {
        id: 17,
        question: "In corporate finance, what is the Capital Asset Pricing Model (CAPM) used for?",
        options: [
          "Determining the expected return on an investment", 
          "Calculating depreciation of capital assets", 
          "Pricing products based on capital costs", 
          "Managing capital expenditure budgets"
        ],
        correctAnswer: 0,
        difficulty: 4
      },
      {
        id: 18,
        question: "What is the difference between explicit and implicit costs?",
        options: [
          "Explicit costs involve direct payment, implicit costs are opportunity costs", 
          "Explicit costs are legal, implicit costs are illegal", 
          "Explicit costs are fixed, implicit costs are variable", 
          "Explicit costs are domestic, implicit costs are international"
        ],
        correctAnswer: 0,
        difficulty: 4
      },
      {
        id: 19,
        question: "What is the Herfindahl-Hirschman Index (HHI) used to measure?",
        options: [
          "Market concentration", 
          "Employee satisfaction", 
          "Product quality", 
          "Financial performance"
        ],
        correctAnswer: 0,
        difficulty: 4
      },
      {
        id: 20,
        question: "What does the term 'disintermediation' refer to in business?",
        options: [
          "Removing intermediaries from the supply chain", 
          "Decreasing interest rates on business loans", 
          "Separating business divisions", 
          "Reducing media presence"
        ],
        correctAnswer: 0,
        difficulty: 4
      }
    ];
    
    // Select questions based on level
    let questionPool: Question[] = [];
    
    if (level <= 3) {
      questionPool = [...easyQuestions];
    } else if (level <= 6) {
      questionPool = [...easyQuestions, ...mediumQuestions];
    } else if (level <= 8) {
      questionPool = [...mediumQuestions, ...hardQuestions];
    } else {
      questionPool = [...mediumQuestions, ...hardQuestions, ...expertQuestions];
    }
    
    // Shuffle and select 10 questions
    const shuffled = [...questionPool].sort(() => 0.5 - Math.random());
    return shuffled.slice(0, 10);
  };

  // Initialize game
  useEffect(() => {
    setQuestions(generateQuestions());
    setCurrentQuestionIndex(0);
    setSelectedOption(null);
    setCorrectAnswers(0);
    setTime(0);
    setGameStarted(false);
    setGameOver(false);
    setScore(0);
    setShowResults(false);
    setShowFeedback(false);
    setIsCorrect(false);
  }, [level]);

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

  // Handle option selection
  const handleOptionSelect = (optionIndex: number) => {
    if (!gameStarted) {
      setGameStarted(true);
    }
    
    if (gameOver || selectedOption !== null) return;
    
    setSelectedOption(optionIndex);
    
    const currentQuestion = questions[currentQuestionIndex];
    const isAnswerCorrect = optionIndex === currentQuestion.correctAnswer;
    
    setIsCorrect(isAnswerCorrect);
    setShowFeedback(true);
    
    if (isAnswerCorrect) {
      setCorrectAnswers(prevCorrect => prevCorrect + 1);
    }
    
    // Show feedback for 1.5 seconds, then move to next question
    setTimeout(() => {
      setShowFeedback(false);
      
      if (currentQuestionIndex < questions.length - 1) {
        setCurrentQuestionIndex(prevIndex => prevIndex + 1);
        setSelectedOption(null);
      } else {
        // Game over
        const timeBonus = Math.max(0, 300 - time) * 2;
        const correctBonus = correctAnswers * 100;
        const levelBonus = level * 50;
        const finalScore = 1000 + timeBonus + correctBonus + levelBonus;
        
        setScore(finalScore);
        setGameOver(true);
        setShowResults(true);
        
        // Delay to show the last question before showing results
        setTimeout(() => {
          onComplete(finalScore, time);
        }, 2000);
      }
    }, 1500);
  };

  // Reset game
  const resetGame = () => {
    setQuestions(generateQuestions());
    setCurrentQuestionIndex(0);
    setSelectedOption(null);
    setCorrectAnswers(0);
    setTime(0);
    setGameStarted(false);
    setGameOver(false);
    setScore(0);
    setShowResults(false);
    setShowFeedback(false);
    setIsCorrect(false);
  };

  // Format time
  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds < 10 ? '0' : ''}${remainingSeconds}`;
  };

  // Current question
  const currentQuestion = questions[currentQuestionIndex];

  return (
    <div className="p-6 max-w-4xl mx-auto">
      {/* Game Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 space-y-4 sm:space-y-0">
        <div>
          <h2 className="text-xl font-bold text-white">Business Quiz</h2>
          <p className="text-sm text-gray-400">Level {level} - Test your business knowledge</p>
        </div>
        
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2 bg-gray-700/50 px-3 py-1 rounded-lg">
            <Clock className="h-4 w-4 text-gray-400" />
            <span className="text-sm font-medium text-white">{formatTime(time)}</span>
          </div>
          
          <div className="flex items-center space-x-2 bg-gray-700/50 px-3 py-1 rounded-lg">
            <Lightbulb className="h-4 w-4 text-gray-400" />
            <span className="text-sm font-medium text-white">{correctAnswers}/{questions.length}</span>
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
      
      {/* Progress Bar */}
      <div className="w-full bg-gray-700 dark:bg-gray-700 rounded-full h-2.5 mb-6">
        <div 
          className="bg-gradient-to-r from-blue-500 to-purple-600 h-2.5 rounded-full transition-all duration-500"
          style={{ width: `${((currentQuestionIndex) / questions.length) * 100}%` }}
        ></div>
      </div>
      
      {/* Question */}
      {currentQuestion && (
        <div className="space-y-6">
          <div className="bg-gray-800 p-6 rounded-xl border border-gray-700 shadow-sm">
            <h3 className="text-xl font-semibold text-white mb-2">
              Question {currentQuestionIndex + 1} of {questions.length}
            </h3>
            <p className="text-lg text-gray-800 dark:text-gray-200">{currentQuestion.question}</p>
          </div>
          
          {/* Options */}
          <div className="grid grid-cols-1 gap-3">
            {currentQuestion.options.map((option, index) => (
              <button
                key={index}
                onClick={() => handleOptionSelect(index)}
                disabled={selectedOption !== null}
                className={`p-4 rounded-xl text-left transition-all duration-200 ${
                  selectedOption === null
                    ? 'bg-gray-800 border border-gray-700 hover:bg-gray-700/50 hover:shadow-md'
                    : selectedOption === index
                      ? showFeedback
                        ? isCorrect
                          ? 'bg-green-900/30 border-2 border-green-300 dark:border-green-700 text-green-300'
                          : 'bg-red-900/30 border-2 border-red-300 dark:border-red-700 text-red-300'
                        : 'bg-blue-900/30 border-2 border-blue-300 dark:border-blue-700'
                      : showFeedback && index === currentQuestion.correctAnswer
                        ? 'bg-green-900/30 border-2 border-green-300 dark:border-green-700 text-green-300'
                        : 'bg-gray-800 border border-gray-700 opacity-70'
                }`}
              >
                <div className="flex items-center">
                  <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center mr-3 ${
                    selectedOption === null
                      ? 'bg-gray-700 text-gray-300'
                      : selectedOption === index
                        ? showFeedback
                          ? isCorrect
                            ? 'bg-green-200 dark:bg-green-800 text-green-300'
                            : 'bg-red-200 dark:bg-red-800 text-red-300'
                          : 'bg-blue-200 dark:bg-blue-800 text-blue-300'
                        : showFeedback && index === currentQuestion.correctAnswer
                          ? 'bg-green-200 dark:bg-green-800 text-green-300'
                          : 'bg-gray-700 text-gray-300'
                  }`}>
                    <span className="text-sm font-semibold">{String.fromCharCode(65 + index)}</span>
                  </div>
                  <span className="text-white">{option}</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
      
      {/* Game Results Modal */}
      {showResults && (
        <div className="monday-modal">
          <div className="bg-gray-800 rounded-2xl shadow-xl max-w-md w-full animate-scale-in">
            <div className="monday-modal-header">
              <h2 className="text-xl font-bold text-white">Quiz Results</h2>
              <button
                onClick={() => setShowResults(false)}
                className="p-2 hover:bg-gray-700 rounded-xl transition-colors duration-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <div className="p-6 space-y-6">
              <div className="text-center">
                <div className="inline-flex items-center justify-center p-4 bg-blue-900/30 rounded-full mb-4">
                  <Lightbulb className="h-10 w-10 text-blue-600 dark:text-blue-400" />
                </div>
                <h3 className="text-2xl font-bold text-white mb-2">Quiz Complete!</h3>
                <p className="text-gray-400">You've completed the level {level} business quiz!</p>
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
                  <span className="text-sm text-gray-400">Correct Answers</span>
                  <span className="text-sm font-medium text-white">{correctAnswers}/{questions.length}</span>
                </div>
                
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-400">Accuracy</span>
                  <span className="text-sm font-medium text-white">
                    {Math.round((correctAnswers / questions.length) * 100)}%
                  </span>
                </div>
                
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-400">Time</span>
                  <span className="text-sm font-medium text-white">{formatTime(time)}</span>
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
                  Try Again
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

export default QuizGame;