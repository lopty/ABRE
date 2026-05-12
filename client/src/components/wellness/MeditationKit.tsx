import React, { useState, useEffect } from 'react';
import { Play, Pause, RotateCcw, Volume2, X } from 'lucide-react';

interface MeditationKitProps {
  isOpen: boolean;
  onClose: () => void;
}

const MeditationKit: React.FC<MeditationKitProps> = ({ isOpen, onClose }) => {
  const [selectedSession, setSelectedSession] = useState<string>('breathing');
  const [isPlaying, setIsPlaying] = useState(false);
  const [timeRemaining, setTimeRemaining] = useState(300); // 5 minutes default
  const [selectedDuration, setSelectedDuration] = useState(5);

  const sessions = [
    { id: 'breathing', name: 'Deep Breathing', description: 'Calm your mind with focused breathing' },
    { id: 'mindfulness', name: 'Mindfulness', description: 'Present moment awareness practice' },
    { id: 'stress-relief', name: 'Stress Relief', description: 'Release tension and anxiety' },
    { id: 'focus', name: 'Focus Boost', description: 'Enhance concentration and clarity' }
  ];

  const durations = [3, 5, 10, 15, 20];

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isPlaying && timeRemaining > 0) {
      interval = setInterval(() => {
        setTimeRemaining(prev => prev - 1);
      }, 1000);
    } else if (timeRemaining === 0) {
      setIsPlaying(false);
      // Session completed
    }
    return () => clearInterval(interval);
  }, [isPlaying, timeRemaining]);

  const startSession = () => {
    setTimeRemaining(selectedDuration * 60);
    setIsPlaying(true);
  };

  const pauseSession = () => {
    setIsPlaying(false);
  };

  const resetSession = () => {
    setIsPlaying(false);
    setTimeRemaining(selectedDuration * 60);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-[rgba(44,62,80,0.98)] rounded-2xl p-6 w-full max-w-lg shadow-2xl">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-semibold text-white">Meditation Kit</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-700/50 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-gray-500 dark:text-gray-400" />
          </button>
        </div>

        {/* Session Selection */}
        <div className="mb-6">
          <h3 className="text-sm font-medium text-gray-300 mb-3">Choose Session</h3>
          <div className="grid grid-cols-2 gap-3">
            {sessions.map((session) => (
              <button
                key={session.id}
                onClick={() => setSelectedSession(session.id)}
                className={`p-3 rounded-xl text-left transition-all ${
                  selectedSession === session.id
                    ? 'bg-blue-900/30 border-blue-500 border-2'
                    : 'bg-gray-700/30 border border-gray-600'
                }`}
              >
                <div className="font-medium text-sm text-white">{session.name}</div>
                <div className="text-xs text-gray-400 mt-1">{session.description}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Duration Selection */}
        <div className="mb-6">
          <h3 className="text-sm font-medium text-gray-300 mb-3">Duration</h3>
          <div className="flex gap-2">
            {durations.map((duration) => (
              <button
                key={duration}
                onClick={() => {
                  setSelectedDuration(duration);
                  setTimeRemaining(duration * 60);
                }}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                  selectedDuration === duration
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-700 text-gray-300'
                }`}
              >
                {duration}m
              </button>
            ))}
          </div>
        </div>

        {/* Timer Display */}
        <div className="text-center mb-6">
          <div className="text-4xl font-mono font-bold text-white mb-4">
            {formatTime(timeRemaining)}
          </div>
          <div className="w-full bg-gray-700 dark:bg-gray-700 rounded-full h-2">
            <div 
              className="bg-blue-600 h-2 rounded-full transition-all duration-1000"
              style={{ 
                width: `${((selectedDuration * 60 - timeRemaining) / (selectedDuration * 60)) * 100}%` 
              }}
            />
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center justify-center gap-4">
          <button
            onClick={resetSession}
            className="p-3 bg-gray-700 hover:bg-gray-700 dark:hover:bg-gray-600 rounded-full transition-colors"
          >
            <RotateCcw className="w-5 h-5 text-gray-300" />
          </button>
          
          <button
            onClick={isPlaying ? pauseSession : startSession}
            className="p-4 bg-blue-600 hover:bg-blue-700 text-white rounded-full transition-colors"
          >
            {isPlaying ? (
              <Pause className="w-6 h-6" />
            ) : (
              <Play className="w-6 h-6 ml-1" />
            )}
          </button>

          <button className="p-3 bg-gray-700 hover:bg-gray-700 dark:hover:bg-gray-600 rounded-full transition-colors">
            <Volume2 className="w-5 h-5 text-gray-300" />
          </button>
        </div>

        {isPlaying && (
          <div className="mt-4 text-center">
            <p className="text-sm text-gray-400">
              {selectedSession === 'breathing' && 'Breathe in... breathe out... focus on your breath'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default MeditationKit;