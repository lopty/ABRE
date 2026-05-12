import React, { useState, useEffect } from 'react';
import { BookOpen, Clock, Trophy, X, ChevronRight, Play } from 'lucide-react';

interface MicroLearningProps {
  isOpen: boolean;
  onClose: () => void;
}

interface LearningModule {
  id: string;
  title: string;
  description: string;
  duration: number;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  category: string;
  completed: boolean;
  progress: number;
  icon: string;
}

const MicroLearning: React.FC<MicroLearningProps> = ({ isOpen, onClose }) => {
  const [selectedModule, setSelectedModule] = useState<LearningModule | null>(null);
  const [completedModules, setCompletedModules] = useState<string[]>([]);

  const modules: LearningModule[] = [
    {
      id: 'time-management',
      title: 'Time Management Basics',
      description: 'Learn effective techniques to manage your time better',
      duration: 5,
      difficulty: 'beginner',
      category: 'Productivity',
      completed: false,
      progress: 0,
      icon: '⏰'
    },
    {
      id: 'communication-skills',
      title: 'Effective Communication',
      description: 'Master the art of clear and impactful communication',
      duration: 8,
      difficulty: 'intermediate',
      category: 'Soft Skills',
      completed: false,
      progress: 0,
      icon: '💬'
    },
    {
      id: 'stress-management',
      title: 'Stress Management',
      description: 'Techniques to handle workplace stress effectively',
      duration: 6,
      difficulty: 'beginner',
      category: 'Wellness',
      completed: false,
      progress: 0,
      icon: '🧘'
    },
    {
      id: 'leadership-fundamentals',
      title: 'Leadership Fundamentals',
      description: 'Core principles of effective leadership',
      duration: 10,
      difficulty: 'intermediate',
      category: 'Leadership',
      completed: false,
      progress: 0,
      icon: '👑'
    },
    {
      id: 'digital-literacy',
      title: 'Digital Literacy',
      description: 'Essential digital skills for the modern workplace',
      duration: 7,
      difficulty: 'beginner',
      category: 'Technology',
      completed: false,
      progress: 0,
      icon: '💻'
    },
    {
      id: 'problem-solving',
      title: 'Creative Problem Solving',
      description: 'Develop innovative solutions to complex problems',
      duration: 9,
      difficulty: 'advanced',
      category: 'Critical Thinking',
      completed: false,
      progress: 0,
      icon: '🧩'
    }
  ];

  useEffect(() => {
    const saved = localStorage.getItem('micro-learning-progress');
    if (saved) {
      setCompletedModules(JSON.parse(saved));
    }
  }, []);

  const startModule = (module: LearningModule) => {
    setSelectedModule(module);
  };

  const completeModule = (moduleId: string) => {
    const newCompleted = [...completedModules, moduleId];
    setCompletedModules(newCompleted);
    localStorage.setItem('micro-learning-progress', JSON.stringify(newCompleted));
    setSelectedModule(null);
  };

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case 'beginner': return 'text-green-600 bg-green-900/30';
      case 'intermediate': return 'text-yellow-600 bg-yellow-900/30';
      case 'advanced': return 'text-red-600 bg-red-900/30';
      default: return 'text-gray-600 bg-gray-900/30';
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-[rgba(44,62,80,0.98)] rounded-2xl p-6 w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-xl font-semibold text-white">Micro-Learning Hub</h2>
            <p className="text-sm text-gray-400 mt-1">
              Quick learning modules to boost your skills
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-700/50 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-gray-500 dark:text-gray-400" />
          </button>
        </div>

        {!selectedModule ? (
          <>
            {/* Progress Overview */}
            <div className="bg-blue-900/20 p-4 rounded-xl mb-6">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-medium text-blue-900 dark:text-blue-300">Learning Progress</h3>
                <Trophy className="w-5 h-5 text-yellow-500" />
              </div>
              <div className="flex items-center gap-4">
                <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                  {completedModules.length}/{modules.length}
                </div>
                <div className="text-sm text-blue-700 dark:text-blue-300">
                  modules completed
                </div>
              </div>
              <div className="w-full bg-blue-200 dark:bg-blue-800 rounded-full h-2 mt-2">
                <div 
                  className="bg-blue-600 h-2 rounded-full transition-all duration-500"
                  style={{ width: `${(completedModules.length / modules.length) * 100}%` }}
                />
              </div>
            </div>

            {/* Module Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {modules.map((module) => {
                const isCompleted = completedModules.includes(module.id);
                return (
                  <div
                    key={module.id}
                    className={`p-4 rounded-xl border transition-all ${
                      isCompleted 
                        ? 'bg-green-900/20 border-green-800'
                        : 'bg-gray-700/30 border-gray-600 hover:shadow-md'
                    }`}
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="text-2xl">{module.icon}</div>
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${getDifficultyColor(module.difficulty)}`}>
                          {module.difficulty}
                        </span>
                        {isCompleted && (
                          <div className="w-6 h-6 bg-green-500 rounded-full flex items-center justify-center">
                            <div className="w-3 h-3 bg-white rounded-full" />
                          </div>
                        )}
                      </div>
                    </div>
                    
                    <h3 className="font-semibold text-white mb-2">
                      {module.title}
                    </h3>
                    <p className="text-sm text-gray-400 mb-3">
                      {module.description}
                    </p>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4 text-sm text-gray-500 dark:text-gray-400">
                        <div className="flex items-center gap-1">
                          <Clock className="w-4 h-4" />
                          {module.duration} min
                        </div>
                        <div className="flex items-center gap-1">
                          <BookOpen className="w-4 h-4" />
                          {module.category}
                        </div>
                      </div>

                      <button
                        onClick={() => startModule(module)}
                        disabled={isCompleted}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${
                          isCompleted
                            ? 'bg-gray-700 dark:bg-gray-600 text-gray-500 dark:text-gray-400 cursor-not-allowed'
                            : 'bg-blue-600 hover:bg-blue-700 text-white'
                        }`}
                      >
                        {isCompleted ? 'Completed' : (
                          <>
                            <Play className="w-4 h-4" />
                            Start
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          /* Module Content */
          <div className="text-center">
            <div className="text-6xl mb-4">{selectedModule.icon}</div>
            <h3 className="text-2xl font-semibold text-white mb-2">
              {selectedModule.title}
            </h3>
            <p className="text-gray-400 mb-6">
              {selectedModule.description}
            </p>

            <div className="bg-gray-700/30 p-6 rounded-xl mb-6">
              <h4 className="font-semibold text-white mb-4">Module Content</h4>
              <div className="space-y-3 text-left">
                <div className="flex items-center gap-3">
                  <div className="w-6 h-6 bg-blue-600 text-white rounded-full flex items-center justify-center text-sm font-medium">1</div>
                  <span className="text-gray-300">Introduction and key concepts</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-6 h-6 bg-blue-600 text-white rounded-full flex items-center justify-center text-sm font-medium">2</div>
                  <span className="text-gray-300">Practical techniques and methods</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-6 h-6 bg-blue-600 text-white rounded-full flex items-center justify-center text-sm font-medium">3</div>
                  <span className="text-gray-300">Real-world examples and case studies</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-6 h-6 bg-blue-600 text-white rounded-full flex items-center justify-center text-sm font-medium">4</div>
                  <span className="text-gray-300">Action items and next steps</span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-center gap-4">
              <button
                onClick={() => setSelectedModule(null)}
                className="px-6 py-2 bg-gray-700 hover:bg-gray-700 dark:hover:bg-gray-600 rounded-lg transition-colors text-gray-300"
              >
                Back to Modules
              </button>
              
              <button
                onClick={() => completeModule(selectedModule.id)}
                className="px-6 py-3 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors flex items-center gap-2"
              >
                <Trophy className="w-4 h-4" />
                Complete Module
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default MicroLearning;