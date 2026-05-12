import React, { useState, useEffect } from 'react';
import { Target, Play, Pause, RotateCcw, Volume, VolumeX, X } from 'lucide-react';

interface FocusToolsProps {
  isOpen: boolean;
  onClose: () => void;
}

interface FocusSession {
  id: string;
  name: string;
  description: string;
  duration: number;
  soundUrl?: string;
  icon: string;
}

const FocusTools: React.FC<FocusToolsProps> = ({ isOpen, onClose }) => {
  const [selectedTool, setSelectedTool] = useState<string>('pomodoro');
  const [isActive, setIsActive] = useState(false);
  const [timeRemaining, setTimeRemaining] = useState(1500); // 25 minutes
  const [selectedSound, setSelectedSound] = useState<string>('none');
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [completedSessions, setCompletedSessions] = useState(0);

  const focusSounds = [
    { id: 'none', name: 'No Sound', icon: '🔇' },
    { id: 'rain', name: 'Rain', icon: '🌧️' },
    { id: 'forest', name: 'Forest', icon: '🌲' },
    { id: 'ocean', name: 'Ocean Waves', icon: '🌊' },
    { id: 'cafe', name: 'Coffee Shop', icon: '☕' },
    { id: 'white-noise', name: 'White Noise', icon: '📻' }
  ];

  const focusTools = [
    {
      id: 'pomodoro',
      name: 'Pomodoro Timer',
      description: '25-minute focused work sessions',
      icon: '🍅'
    },
    {
      id: 'deep-work',
      name: 'Deep Work',
      description: '90-minute intensive focus sessions',
      icon: '🧠'
    },
    {
      id: 'task-blocker',
      name: 'Distraction Blocker',
      description: 'Block distracting websites and apps',
      icon: '🚫'
    },
    {
      id: 'breathing',
      name: 'Focus Breathing',
      description: '4-7-8 breathing technique for concentration',
      icon: '🫁'
    }
  ];

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isActive && timeRemaining > 0) {
      interval = setInterval(() => {
        setTimeRemaining(prev => prev - 1);
      }, 1000);
    } else if (timeRemaining === 0 && isActive) {
      setIsActive(false);
      setCompletedSessions(prev => prev + 1);
      // Show completion notification
      if (Notification.permission === 'granted') {
        new Notification('Focus session completed!', {
          body: 'Time for a break. Great job staying focused!',
          icon: '/favicon.ico'
        });
      }
      // Reset timer based on selected tool
      resetTimer();
    }
    return () => clearInterval(interval);
  }, [isActive, timeRemaining, selectedTool]);

  const startTimer = () => {
    setIsActive(true);
    if (Notification.permission !== 'granted') {
      Notification.requestPermission();
    }
  };

  const pauseTimer = () => {
    setIsActive(false);
  };

  const resetTimer = () => {
    setIsActive(false);
    const durations = {
      'pomodoro': 1500, // 25 minutes
      'deep-work': 5400, // 90 minutes
      'task-blocker': 3600, // 60 minutes
      'breathing': 300 // 5 minutes
    };
    setTimeRemaining(durations[selectedTool as keyof typeof durations] || 1500);
  };

  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hours > 0) {
      return `${hours}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-[rgba(44,62,80,0.98)] rounded-2xl p-6 w-full max-w-2xl shadow-2xl">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-semibold text-white">Focus Tools</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-700/50 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-gray-500 dark:text-gray-400" />
          </button>
        </div>

        {/* Tool Selection */}
        <div className="grid grid-cols-2 gap-3 mb-6">
          {focusTools.map((tool) => (
            <button
              key={tool.id}
              onClick={() => {
                setSelectedTool(tool.id);
                resetTimer();
              }}
              className={`p-4 rounded-xl text-left transition-all ${
                selectedTool === tool.id
                  ? 'bg-blue-900/30 border-blue-500 border-2'
                  : 'bg-gray-700/30 border border-gray-600'
              }`}
            >
              <div className="text-2xl mb-2">{tool.icon}</div>
              <div className="font-medium text-white text-sm">{tool.name}</div>
              <div className="text-xs text-gray-400 mt-1">{tool.description}</div>
            </button>
          ))}
        </div>

        {/* Timer Display */}
        <div className="text-center mb-6">
          <div className="text-5xl font-mono font-bold text-white mb-4">
            {formatTime(timeRemaining)}
          </div>
          <div className="w-full bg-gray-700 dark:bg-gray-700 rounded-full h-3">
            <div 
              className="bg-blue-600 h-3 rounded-full transition-all duration-1000"
              style={{ 
                width: `${((getDuration() - timeRemaining) / getDuration()) * 100}%` 
              }}
            />
          </div>
          <p className="text-sm text-gray-400 mt-2">
            {focusTools.find(t => t.id === selectedTool)?.name}
          </p>
        </div>

        {/* Background Sounds */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-gray-300">Background Sounds</h3>
            <button
              onClick={() => setSoundEnabled(!soundEnabled)}
              className={`p-2 rounded-lg transition-colors ${
                soundEnabled
                  ? 'bg-blue-900/30 text-blue-600'
                  : 'bg-gray-700 text-gray-400'
              }`}
            >
              {soundEnabled ? <Volume className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
          </div>
          <div className="flex gap-2 overflow-x-auto">
            {focusSounds.map((sound) => (
              <button
                key={sound.id}
                onClick={() => setSelectedSound(sound.id)}
                className={`px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-all ${
                  selectedSound === sound.id
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-700 text-gray-300'
                }`}
              >
                {sound.icon} {sound.name}
              </button>
            ))}
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center justify-center gap-4 mb-6">
          <button
            onClick={resetTimer}
            className="p-3 bg-gray-700 hover:bg-gray-700 dark:hover:bg-gray-600 rounded-full transition-colors"
          >
            <RotateCcw className="w-5 h-5 text-gray-300" />
          </button>
          
          <button
            onClick={isActive ? pauseTimer : startTimer}
            className="p-4 bg-blue-600 hover:bg-blue-700 text-white rounded-full transition-colors"
          >
            {isActive ? (
              <Pause className="w-6 h-6" />
            ) : (
              <Play className="w-6 h-6 ml-1" />
            )}
          </button>

          <button
            onClick={() => setCompletedSessions(0)}
            className="p-3 bg-gray-700 hover:bg-gray-700 dark:hover:bg-gray-600 rounded-full transition-colors"
          >
            <Target className="w-5 h-5 text-gray-300" />
          </button>
        </div>

        {/* Session Stats */}
        <div className="bg-green-900/20 p-4 rounded-xl">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-medium text-green-900 dark:text-green-300">Today's Focus Sessions</h3>
              <p className="text-sm text-green-700 dark:text-green-400">Keep up the great work!</p>
            </div>
            <div className="text-3xl font-bold text-green-600 dark:text-green-400">
              {completedSessions}
            </div>
          </div>
        </div>

        {selectedTool === 'task-blocker' && (
          <div className="mt-4 p-4 bg-orange-900/20 rounded-xl">
            <h4 className="font-medium text-orange-900 dark:text-orange-300 mb-2">Distraction Blocker</h4>
            <p className="text-sm text-orange-700 dark:text-orange-400">
              This feature would integrate with browser extensions to block distracting websites during focus sessions.
            </p>
          </div>
        )}
      </div>
    </div>
  );

  function getDuration() {
    const durations = {
      'pomodoro': 1500,
      'deep-work': 5400,
      'task-blocker': 3600,
      'breathing': 300
    };
    return durations[selectedTool as keyof typeof durations] || 1500;
  }
};

export default FocusTools;