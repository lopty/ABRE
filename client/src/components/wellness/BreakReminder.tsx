import React, { useState, useEffect } from 'react';
import { Clock, Play, Pause, Coffee, Eye, Move, X } from 'lucide-react';

interface BreakReminderProps {
  isOpen: boolean;
  onClose: () => void;
}

interface BreakActivity {
  id: string;
  name: string;
  duration: number;
  icon: React.ComponentType<any>;
  description: string;
  instructions: string[];
}

const BreakReminder: React.FC<BreakReminderProps> = ({ isOpen, onClose }) => {
  const [isActive, setIsActive] = useState(false);
  const [timeUntilBreak, setTimeUntilBreak] = useState(1500); // 25 minutes default
  const [workInterval, setWorkInterval] = useState(25);
  const [selectedActivity, setSelectedActivity] = useState<BreakActivity | null>(null);
  const [activityTimer, setActivityTimer] = useState(0);

  const breakActivities: BreakActivity[] = [
    {
      id: 'eye-rest',
      name: '20-20-20 Rule',
      duration: 20,
      icon: Eye,
      description: 'Rest your eyes and prevent strain',
      instructions: [
        'Look at something 20 feet away',
        'Keep looking for 20 seconds',
        'Blink slowly and deliberately',
        'Repeat 2-3 times'
      ]
    },
    {
      id: 'desk-stretch',
      name: 'Desk Stretches',
      duration: 120,
      icon: Move,
      description: 'Quick stretches at your desk',
      instructions: [
        'Roll your shoulders backward 10 times',
        'Stretch your neck left and right',
        'Stretch your arms above your head',
        'Twist your torso gently left and right'
      ]
    },
    {
      id: 'coffee-walk',
      name: 'Coffee Walk',
      duration: 300,
      icon: Coffee,
      description: 'Take a short walk and hydrate',
      instructions: [
        'Stand up and walk around',
        'Get a glass of water or coffee',
        'Step outside for fresh air if possible',
        'Take deep breaths'
      ]
    }
  ];

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isActive && timeUntilBreak > 0) {
      interval = setInterval(() => {
        setTimeUntilBreak(prev => prev - 1);
      }, 1000);
    } else if (timeUntilBreak === 0 && isActive) {
      // Show break notification
      showBreakNotification();
      setTimeUntilBreak(workInterval * 60);
    }
    return () => clearInterval(interval);
  }, [isActive, timeUntilBreak, workInterval]);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (selectedActivity && activityTimer > 0) {
      interval = setInterval(() => {
        setActivityTimer(prev => prev - 1);
      }, 1000);
    } else if (activityTimer === 0 && selectedActivity) {
      setSelectedActivity(null);
    }
    return () => clearInterval(interval);
  }, [selectedActivity, activityTimer]);

  const showBreakNotification = () => {
    if (Notification.permission === 'granted') {
      new Notification('Time for a break!', {
        body: 'You\'ve been working for a while. Take a moment to rest.',
        icon: '/favicon.ico'
      });
    }
  };

  const requestNotificationPermission = () => {
    if ('Notification' in window) {
      Notification.requestPermission();
    }
  };

  const startTimer = () => {
    setIsActive(true);
    setTimeUntilBreak(workInterval * 60);
    requestNotificationPermission();
  };

  const pauseTimer = () => {
    setIsActive(false);
  };

  const resetTimer = () => {
    setIsActive(false);
    setTimeUntilBreak(workInterval * 60);
  };

  const startActivity = (activity: BreakActivity) => {
    setSelectedActivity(activity);
    setActivityTimer(activity.duration);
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
          <h2 className="text-xl font-semibold text-white">Break Reminder</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-700/50 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-gray-500 dark:text-gray-400" />
          </button>
        </div>

        {!selectedActivity ? (
          <>
            {/* Work Interval Setting */}
            <div className="mb-6">
              <h3 className="text-sm font-medium text-gray-300 mb-3">Work Interval</h3>
              <div className="flex gap-2">
                {[15, 25, 45, 60].map((minutes) => (
                  <button
                    key={minutes}
                    onClick={() => {
                      setWorkInterval(minutes);
                      setTimeUntilBreak(minutes * 60);
                    }}
                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                      workInterval === minutes
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-700 text-gray-300'
                    }`}
                  >
                    {minutes}m
                  </button>
                ))}
              </div>
            </div>

            {/* Timer Display */}
            <div className="text-center mb-6">
              <div className="text-4xl font-mono font-bold text-white mb-2">
                {formatTime(timeUntilBreak)}
              </div>
              <p className="text-sm text-gray-400">
                {isActive ? 'Until next break' : 'Set your work timer'}
              </p>
              <div className="w-full bg-gray-700 dark:bg-gray-700 rounded-full h-2 mt-4">
                <div 
                  className="bg-blue-600 h-2 rounded-full transition-all duration-1000"
                  style={{ 
                    width: `${((workInterval * 60 - timeUntilBreak) / (workInterval * 60)) * 100}%` 
                  }}
                />
              </div>
            </div>

            {/* Controls */}
            <div className="flex items-center justify-center gap-4 mb-6">
              <button
                onClick={resetTimer}
                className="px-4 py-2 bg-gray-700 hover:bg-gray-700 dark:hover:bg-gray-600 rounded-lg transition-colors text-gray-300"
              >
                Reset
              </button>
              
              <button
                onClick={isActive ? pauseTimer : startTimer}
                className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors flex items-center gap-2"
              >
                {isActive ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {isActive ? 'Pause' : 'Start'}
              </button>
            </div>

            {/* Break Activities */}
            <div>
              <h3 className="text-sm font-medium text-gray-300 mb-3">Quick Break Activities</h3>
              <div className="space-y-3">
                {breakActivities.map((activity) => (
                  <button
                    key={activity.id}
                    onClick={() => startActivity(activity)}
                    className="w-full p-4 bg-gray-700/30 hover:bg-gray-700/50 rounded-xl transition-all text-left"
                  >
                    <div className="flex items-center gap-3">
                      <activity.icon className="w-5 h-5 text-blue-600" />
                      <div className="flex-1">
                        <div className="font-medium text-white">{activity.name}</div>
                        <div className="text-sm text-gray-400">{activity.description}</div>
                      </div>
                      <div className="text-sm text-gray-500 dark:text-gray-400">
                        {Math.floor(activity.duration / 60)}:{(activity.duration % 60).toString().padStart(2, '0')}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </>
        ) : (
          /* Activity Guide */
          <div className="text-center">
            <selectedActivity.icon className="w-16 h-16 text-blue-600 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-white mb-2">
              {selectedActivity.name}
            </h3>
            <div className="text-3xl font-mono font-bold text-blue-600 mb-4">
              {formatTime(activityTimer)}
            </div>
            
            <div className="text-left mb-6">
              <h4 className="font-medium text-white mb-3">Follow these steps:</h4>
              <ol className="space-y-2">
                {selectedActivity.instructions.map((instruction, index) => (
                  <li key={index} className="flex items-start gap-3">
                    <span className="bg-blue-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm font-medium flex-shrink-0 mt-0.5">
                      {index + 1}
                    </span>
                    <span className="text-gray-300">{instruction}</span>
                  </li>
                ))}
              </ol>
            </div>

            <button
              onClick={() => setSelectedActivity(null)}
              className="px-6 py-2 bg-gray-700 hover:bg-gray-700 dark:hover:bg-gray-600 rounded-lg transition-colors text-gray-300"
            >
              Back to Timer
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default BreakReminder;