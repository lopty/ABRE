import React, { useState, useEffect } from 'react';
import { Brain, Clock, CheckCircle, XCircle, RefreshCw, Trophy, Star, Target, Zap } from 'lucide-react';

interface KnowledgeQuizProps {
  level: number;
  onComplete: (score: number, timeSpent: number) => void;
}

interface Question {
  id: number;
  question: string;
  options: string[];
  correctAnswer: number;
  category: string;
  difficulty: string;
}

const KnowledgeQuiz: React.FC<KnowledgeQuizProps> = ({ level, onComplete }) => {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(30);
  const [gameStarted, setGameStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [startTime, setStartTime] = useState<number | null>(null);

  // Business and professional knowledge questions organized by difficulty
  const questionBank: Question[] = [
    // Basic Level (1-2)
    {
      id: 1,
      question: "What does ROI stand for in business?",
      options: ["Return on Investment", "Rate of Interest", "Revenue of Income", "Risk of Investment"],
      correctAnswer: 0,
      category: "Business Basics",
      difficulty: "easy"
    },
    {
      id: 2,
      question: "Which of the following is NOT a common project management methodology?",
      options: ["Agile", "Waterfall", "Scrum", "Bootstrap"],
      correctAnswer: 3,
      category: "Project Management",
      difficulty: "easy"
    },
    {
      id: 3,
      question: "What does B2B stand for?",
      options: ["Business to Business", "Buy to Build", "Brand to Brand", "Budget to Budget"],
      correctAnswer: 0,
      category: "Business Basics",
      difficulty: "easy"
    },
    {
      id: 4,
      question: "What is the primary purpose of a SWOT analysis?",
      options: ["Financial planning", "Strategic planning", "Marketing research", "Product development"],
      correctAnswer: 1,
      category: "Strategy",
      difficulty: "easy"
    },
    {
      id: 5,
      question: "What does KPI stand for?",
      options: ["Key Performance Indicator", "Knowledge Process Integration", "Key Process Initiative", "Knowledge Performance Index"],
      correctAnswer: 0,
      category: "Analytics",
      difficulty: "easy"
    },

    // Medium Level (3-5)
    {
      id: 6,
      question: "In project management, what does the 'critical path' refer to?",
      options: ["The most expensive sequence of tasks", "The longest sequence of dependent tasks", "The shortest possible timeline", "The most risky part of the project"],
      correctAnswer: 1,
      category: "Project Management",
      difficulty: "medium"
    },
    {
      id: 7,
      question: "What is the primary goal of A/B testing in business?",
      options: ["Cost reduction", "Compare two versions to determine which performs better", "Employee training", "Risk assessment"],
      correctAnswer: 1,
      category: "Analytics",
      difficulty: "medium"
    },
    {
      id: 8,
      question: "Which financial metric measures a company's ability to pay short-term debts?",
      options: ["Return on Equity", "Debt-to-Equity Ratio", "Current Ratio", "Gross Margin"],
      correctAnswer: 2,
      category: "Finance",
      difficulty: "medium"
    },
    {
      id: 9,
      question: "What does 'MVP' stand for in product development?",
      options: ["Most Valuable Player", "Minimum Viable Product", "Maximum Value Proposition", "Multi-Version Platform"],
      correctAnswer: 1,
      category: "Product Development",
      difficulty: "medium"
    },
    {
      id: 10,
      question: "In marketing, what does 'CTR' measure?",
      options: ["Customer Turnover Rate", "Cost to Revenue", "Click-Through Rate", "Customer Trust Rating"],
      correctAnswer: 2,
      category: "Marketing",
      difficulty: "medium"
    },

    // Hard Level (6-8)
    {
      id: 11,
      question: "What is the difference between 'efficiency' and 'effectiveness' in management?",
      options: ["They mean the same thing", "Efficiency is doing things right, effectiveness is doing the right things", "Efficiency is for operations, effectiveness is for strategy", "Efficiency measures speed, effectiveness measures quality"],
      correctAnswer: 1,
      category: "Management",
      difficulty: "hard"
    },
    {
      id: 12,
      question: "In financial analysis, what does 'EBITDA' stand for?",
      options: ["Earnings Before Interest, Taxes, Depreciation, and Amortization", "Expected Business Income and Total Asset", "Estimated Budget for Investment and Development", "Enterprise Business Intelligence and Data Analytics"],
      correctAnswer: 0,
      category: "Finance",
      difficulty: "hard"
    },
    {
      id: 13,
      question: "What is the primary purpose of a 'blue ocean strategy'?",
      options: ["Dominate existing markets", "Create uncontested market space", "Reduce operational costs", "Improve customer service"],
      correctAnswer: 1,
      category: "Strategy",
      difficulty: "hard"
    },
    {
      id: 14,
      question: "In supply chain management, what does 'JIT' stand for?",
      options: ["Just In Time", "Joint Investment Trust", "Job Integration Tool", "Justice in Trade"],
      correctAnswer: 0,
      category: "Operations",
      difficulty: "hard"
    },
    {
      id: 15,
      question: "What is the primary focus of 'Six Sigma' methodology?",
      options: ["Employee satisfaction", "Process improvement and defect reduction", "Marketing optimization", "Financial planning"],
      correctAnswer: 1,
      category: "Quality Management",
      difficulty: "hard"
    },

    // Expert Level (9-10)
    {
      id: 16,
      question: "What does 'economic value added' (EVA) measure?",
      options: ["Total revenue growth", "The financial performance that exceeds the cost of capital", "Market share increase", "Customer acquisition cost"],
      correctAnswer: 1,
      category: "Finance",
      difficulty: "expert"
    },
    {
      id: 17,
      question: "In organizational behavior, what is 'transformational leadership'?",
      options: ["Leadership focused on transactions", "Leadership that inspires and motivates followers to exceed expectations", "Leadership based on authority", "Leadership that maintains status quo"],
      correctAnswer: 1,
      category: "Leadership",
      difficulty: "expert"
    },
    {
      id: 18,
      question: "What is the primary focus of Design Thinking methodology?",
      options: ["Aesthetic design", "Human-centered problem solving", "Cost optimization", "Process automation"],
      correctAnswer: 1,
      category: "Innovation",
      difficulty: "expert"
    },
    {
      id: 19,
      question: "What does 'omnichannel' strategy aim to achieve?",
      options: ["Multiple product lines", "Seamless customer experience across all touchpoints", "Global expansion", "Cost reduction"],
      correctAnswer: 1,
      category: "Customer Experience",
      difficulty: "expert"
    },
    {
      id: 20,
      question: "In organizational behavior, what does 'psychological safety' enable?",
      options: ["Physical security", "Open communication without fear of negative consequences", "Mental health benefits", "Privacy protection"],
      correctAnswer: 1,
      category: "Leadership",
      difficulty: "expert"
    }
  ];

  // Generate questions based on level
  const generateQuestions = (level: number): Question[] => {
    const numQuestions = 5; // Always 5 questions
    let availableQuestions: Question[] = [];

    // Select questions based on level difficulty
    if (level <= 2) {
      availableQuestions = questionBank.filter(q => q.difficulty === 'easy');
    } else if (level <= 5) {
      availableQuestions = questionBank.filter(q => q.difficulty === 'medium');
    } else if (level <= 8) {
      availableQuestions = questionBank.filter(q => q.difficulty === 'hard');
    } else {
      availableQuestions = questionBank.filter(q => q.difficulty === 'expert');
    }

    // Randomly select questions
    const shuffled = [...availableQuestions].sort(() => 0.5 - Math.random());
    return shuffled.slice(0, numQuestions);
  };

  const startQuiz = () => {
    const quizQuestions = generateQuestions(level);
    setQuestions(quizQuestions);
    setAnswers(new Array(quizQuestions.length).fill(null));
    setGameStarted(true);
    setStartTime(Date.now());
    setTimeLeft(30); // 30 seconds per question
  };

  const handleAnswer = (answerIndex: number) => {
    setSelectedAnswer(answerIndex);
    
    setTimeout(() => {
      const newAnswers = [...answers];
      newAnswers[currentQuestion] = answerIndex;
      setAnswers(newAnswers);

      if (answerIndex === questions[currentQuestion].correctAnswer) {
        setScore(score + 1);
      }

      if (currentQuestion < questions.length - 1) {
        setCurrentQuestion(currentQuestion + 1);
        setSelectedAnswer(null);
        setTimeLeft(30);
      } else {
        finishQuiz();
      }
    }, 1500);
  };

  const finishQuiz = () => {
    setGameOver(true);
    if (startTime) {
      const totalTime = Math.floor((Date.now() - startTime) / 1000);
      const finalScore = score * 20 + (level * 10); // 20 points per correct answer + level bonus
      setTimeout(() => {
        onComplete(finalScore, totalTime);
      }, 2000);
    }
  };

  const resetQuiz = () => {
    setQuestions([]);
    setCurrentQuestion(0);
    setSelectedAnswer(null);
    setScore(0);
    setTimeLeft(30);
    setGameStarted(false);
    setGameOver(false);
    setAnswers([]);
    setStartTime(null);
  };

  // Timer countdown
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (gameStarted && !gameOver && timeLeft > 0) {
      timer = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            // Time's up, move to next question or finish
            if (currentQuestion < questions.length - 1) {
              setCurrentQuestion(currentQuestion + 1);
              setSelectedAnswer(null);
              return 30;
            } else {
              finishQuiz();
              return 0;
            }
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [gameStarted, gameOver, timeLeft, currentQuestion, questions.length]);

  if (!gameStarted) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary/20 via-primary/10 to-primary/5 relative overflow-hidden flex items-center justify-center">
        {/* Animated Background Elements */}
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute top-20 left-10 w-32 h-32 bg-purple-500/10 rounded-full animate-pulse"></div>
          <div className="absolute bottom-20 right-10 w-40 h-40 bg-pink-500/10 rounded-full animate-pulse delay-1000"></div>
          <div className="absolute top-1/2 left-1/4 w-24 h-24 bg-indigo-500/10 rounded-full animate-pulse delay-500"></div>
        </div>

        <div className="relative z-10 text-center">
          <div className="inline-block relative mb-8">
            <div className="bg-gradient-to-r from-yellow-600 to-orange-600 rounded-3xl p-8 border-4 border-yellow-400 shadow-2xl transform rotate-1">
              <div className="bg-gradient-to-b from-purple-800 to-purple-900 rounded-2xl p-8 border-2 border-purple-400 transform -rotate-1">
                <div className="text-8xl mb-4">🧠</div>
                <h1 className="text-5xl font-bold bg-gradient-to-r from-yellow-300 to-orange-300 bg-clip-text text-transparent mb-4">
                  KNOWLEDGE QUIZ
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
                  Test your business knowledge with 5 questions.<br/>
                  You have 30 seconds per question!
                </p>
                <button
                  onClick={startQuiz}
                  className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 px-16 py-6 rounded-3xl font-bold text-2xl transition-all transform hover:scale-105 shadow-2xl border-4 border-purple-300"
                >
                  🎯 START QUIZ
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (gameOver) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
        <div className="bg-gray-800 p-8 rounded-2xl shadow-2xl text-center max-w-md mx-4">
          <div className="w-20 h-20 bg-gradient-to-br from-indigo-400 to-purple-600 rounded-full mx-auto mb-4 flex items-center justify-center">
            <Trophy className="h-10 w-10 text-white animate-bounce" />
          </div>
          <h3 className="text-2xl font-bold text-white mb-2">Quiz Complete!</h3>
          <p className="text-gray-400 mb-6">
            You scored {score} out of {questions.length} questions correctly!
          </p>
          <div className="text-3xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent mb-6">
            Score: {score * 20 + (level * 10)}
          </div>
          <button
            onClick={resetQuiz}
            className="px-6 py-3 bg-gradient-to-r from-indigo-500 to-purple-600 text-white rounded-xl font-medium hover:from-indigo-600 hover:to-purple-700 transform hover:scale-105 transition-all duration-200 shadow-lg"
          >
            Play Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto p-8 bg-gradient-to-br from-indigo-50 to-purple-50 dark:from-gray-800 dark:to-gray-900 rounded-2xl shadow-2xl">
      {/* Header */}
      <div className="text-center mb-8">
        <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full mb-4">
          <Brain className="h-8 w-8 text-white" />
        </div>
        <h2 className="text-3xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent mb-2">
          Knowledge Quiz
        </h2>
        <div className="flex items-center justify-center space-x-4 text-sm text-gray-400">
          <span className="px-3 py-1 bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 rounded-full font-medium">
            Level {level}
          </span>
          <span>•</span>
          <span>Question {currentQuestion + 1} of {questions.length}</span>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        <div className="text-center p-4 bg-gradient-to-br from-indigo-500 to-indigo-600 rounded-xl text-white shadow-lg">
          <div className="flex items-center justify-center mb-2">
            <Clock className="h-5 w-5 mr-2" />
            <span className="text-sm font-medium opacity-90">Time</span>
          </div>
          <div className="text-2xl font-bold">{timeLeft}s</div>
        </div>
        
        <div className="text-center p-4 bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl text-white shadow-lg">
          <div className="flex items-center justify-center mb-2">
            <Target className="h-5 w-5 mr-2" />
            <span className="text-sm font-medium opacity-90">Score</span>
          </div>
          <div className="text-2xl font-bold">{score}</div>
        </div>
        
        <div className="text-center p-4 bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-xl text-white shadow-lg">
          <div className="flex items-center justify-center mb-2">
            <Zap className="h-5 w-5 mr-2" />
            <span className="text-sm font-medium opacity-90">Progress</span>
          </div>
          <div className="text-lg font-bold">{currentQuestion + 1}/{questions.length}</div>
        </div>
      </div>

      {/* Question */}
      <div className="bg-gray-800 p-6 rounded-xl shadow-lg mb-8">
        <div className="mb-4">
          <span className="px-3 py-1 bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 rounded-full text-sm font-medium">
            {questions[currentQuestion]?.category}
          </span>
        </div>
        <h3 className="text-xl font-semibold text-white mb-6">
          {questions[currentQuestion]?.question}
        </h3>

        {/* Options */}
        <div className="space-y-4">
          {questions[currentQuestion]?.options.map((option, index) => (
            <button
              key={index}
              onClick={() => handleAnswer(index)}
              disabled={selectedAnswer !== null}
              className={`w-full p-4 text-left rounded-xl border-2 transition-all duration-300 font-medium ${
                selectedAnswer === null
                  ? 'bg-gray-800 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 border-gray-300 dark:border-gray-600 hover:border-indigo-300 dark:hover:border-indigo-600 transform hover:scale-105'
                  : index === questions[currentQuestion].correctAnswer
                  ? 'bg-emerald-500 text-white border-emerald-500 animate-pulse'
                  : index === selectedAnswer
                  ? 'bg-red-500 text-white border-red-500'
                  : 'bg-gray-700 dark:bg-gray-700 text-gray-500 dark:text-gray-400 border-gray-300 dark:border-gray-600'
              }`}
            >
              <div className="flex items-center">
                <span className="flex items-center justify-center w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 font-semibold mr-4 text-sm">
                  {String.fromCharCode(65 + index)}
                </span>
                {option}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="bg-gray-800 p-4 rounded-xl shadow-lg">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium text-gray-400">Quiz Progress</span>
          <span className="text-sm font-bold text-indigo-600 dark:text-indigo-400">
            {Math.round(((currentQuestion + 1) / questions.length) * 100)}%
          </span>
        </div>
        <div className="w-full bg-gray-700 dark:bg-gray-700 rounded-full h-3 shadow-inner">
          <div 
            className="bg-gradient-to-r from-indigo-500 to-purple-600 h-3 rounded-full transition-all duration-500 shadow-lg"
            style={{ width: `${((currentQuestion + 1) / questions.length) * 100}%` }}
          ></div>
        </div>
      </div>
    </div>
  );
};

export default KnowledgeQuiz;