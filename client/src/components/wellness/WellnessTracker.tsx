import React, { useState, useEffect } from 'react';
import { Heart, Droplets, Moon, Utensils, X, Plus } from 'lucide-react';

interface WellnessTrackerProps {
  isOpen: boolean;
  onClose: () => void;
}

interface WellnessData {
  mood: number;
  energy: number;
  stress: number;
  sleep: number;
  water: number;
  exercise: boolean;
  meals: number;
  notes: string;
}

const WellnessTracker: React.FC<WellnessTrackerProps> = ({ isOpen, onClose }) => {
  const [todayData, setTodayData] = useState<WellnessData>({
    mood: 5,
    energy: 5,
    stress: 5,
    sleep: 8,
    water: 0,
    exercise: false,
    meals: 0,
    notes: ''
  });

  const [weeklyData, setWeeklyData] = useState<WellnessData[]>([]);

  useEffect(() => {
    // Load data from localStorage
    const savedData = localStorage.getItem('wellness-tracker');
    if (savedData) {
      const parsed = JSON.parse(savedData);
      setTodayData(parsed.today || todayData);
      setWeeklyData(parsed.weekly || []);
    }
  }, []);

  const saveData = (data: WellnessData) => {
    setTodayData(data);
    const saveObject = {
      today: data,
      weekly: weeklyData,
      lastUpdated: new Date().toISOString()
    };
    localStorage.setItem('wellness-tracker', JSON.stringify(saveObject));
  };

  const updateField = (field: keyof WellnessData, value: any) => {
    const newData = { ...todayData, [field]: value };
    saveData(newData);
  };

  const ScaleInput = ({ 
    label, 
    value, 
    onChange, 
    icon: Icon, 
    color = 'blue',
    min = 1,
    max = 10 
  }: {
    label: string;
    value: number;
    onChange: (value: number) => void;
    icon: React.ComponentType<any>;
    color?: string;
    min?: number;
    max?: number;
  }) => (
    <div className="mb-4">
      <div className="flex items-center gap-2 mb-2">
        <Icon className={`w-5 h-5 text-${color}-600`} />
        <span className="text-sm font-medium text-gray-300">{label}</span>
        <span className="ml-auto text-lg font-bold text-white">{value}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className={`w-full h-2 bg-gray-700 dark:bg-gray-700 rounded-lg appearance-none cursor-pointer slider-${color}`}
      />
      <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400 mt-1">
        <span>Low</span>
        <span>High</span>
      </div>
    </div>
  );

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-[rgba(44,62,80,0.98)] rounded-2xl p-6 w-full max-w-md shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-semibold text-white">Daily Wellness</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-700/50 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-gray-500 dark:text-gray-400" />
          </button>
        </div>

        <div className="space-y-6">
          {/* Mood */}
          <ScaleInput
            label="Mood"
            value={todayData.mood}
            onChange={(value) => updateField('mood', value)}
            icon={Heart}
            color="pink"
          />

          {/* Energy */}
          <ScaleInput
            label="Energy Level"
            value={todayData.energy}
            onChange={(value) => updateField('energy', value)}
            icon={Droplets}
            color="yellow"
          />

          {/* Stress */}
          <ScaleInput
            label="Stress Level"
            value={todayData.stress}
            onChange={(value) => updateField('stress', value)}
            icon={Heart}
            color="red"
          />

          {/* Sleep */}
          <div className="mb-4">
            <div className="flex items-center gap-2 mb-2">
              <Moon className="w-5 h-5 text-indigo-600" />
              <span className="text-sm font-medium text-gray-300">Sleep Hours</span>
              <span className="ml-auto text-lg font-bold text-white">{todayData.sleep}h</span>
            </div>
            <input
              type="range"
              min={0}
              max={12}
              step={0.5}
              value={todayData.sleep}
              onChange={(e) => updateField('sleep', Number(e.target.value))}
              className="w-full h-2 bg-gray-700 dark:bg-gray-700 rounded-lg appearance-none cursor-pointer"
            />
          </div>

          {/* Water Intake */}
          <div className="mb-4">
            <div className="flex items-center gap-2 mb-2">
              <Droplets className="w-5 h-5 text-blue-600" />
              <span className="text-sm font-medium text-gray-300">Water Glasses</span>
              <span className="ml-auto text-lg font-bold text-white">{todayData.water}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => updateField('water', Math.max(0, todayData.water - 1))}
                className="p-2 bg-gray-700 hover:bg-gray-700 dark:hover:bg-gray-600 rounded-lg transition-colors"
              >
                -
              </button>
              <div className="flex-1 flex gap-1">
                {Array.from({ length: 8 }, (_, i) => (
                  <div
                    key={i}
                    className={`h-6 flex-1 rounded ${
                      i < todayData.water ? 'bg-blue-500' : 'bg-gray-700 dark:bg-gray-700'
                    }`}
                  />
                ))}
              </div>
              <button
                onClick={() => updateField('water', Math.min(8, todayData.water + 1))}
                className="p-2 bg-gray-700 hover:bg-gray-700 dark:hover:bg-gray-600 rounded-lg transition-colors"
              >
                +
              </button>
            </div>
          </div>

          {/* Exercise */}
          <div className="mb-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Heart className="w-5 h-5 text-red-600" />
                <span className="text-sm font-medium text-gray-300">Exercise Today</span>
              </div>
              <button
                onClick={() => updateField('exercise', !todayData.exercise)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                  todayData.exercise
                    ? 'bg-green-600 text-white'
                    : 'bg-gray-700 text-gray-300'
                }`}
              >
                {todayData.exercise ? 'Done!' : 'Mark Done'}
              </button>
            </div>
          </div>

          {/* Meals */}
          <div className="mb-4">
            <div className="flex items-center gap-2 mb-2">
              <Utensils className="w-5 h-5 text-orange-600" />
              <span className="text-sm font-medium text-gray-300">Meals Today</span>
              <span className="ml-auto text-lg font-bold text-white">{todayData.meals}/3</span>
            </div>
            <div className="flex gap-2">
              {Array.from({ length: 3 }, (_, i) => (
                <button
                  key={i}
                  onClick={() => updateField('meals', i + 1)}
                  className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-all ${
                    i < todayData.meals
                      ? 'bg-orange-600 text-white'
                      : 'bg-gray-700 text-gray-300'
                  }`}
                >
                  {['Breakfast', 'Lunch', 'Dinner'][i]}
                </button>
              ))}
            </div>
          </div>

          {/* Notes */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Daily Notes
            </label>
            <textarea
              value={todayData.notes}
              onChange={(e) => updateField('notes', e.target.value)}
              placeholder="How are you feeling today? Any thoughts or reflections..."
              className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-gray-700 text-white resize-none"
              rows={3}
            />
          </div>

          {/* Summary */}
          <div className="bg-blue-900/20 p-4 rounded-xl">
            <h3 className="text-sm font-medium text-blue-900 dark:text-blue-300 mb-2">Today's Wellness Score</h3>
            <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
              {Math.round((todayData.mood + todayData.energy + (10 - todayData.stress)) / 3 * 10)}%
            </div>
            <p className="text-xs text-blue-700 dark:text-blue-300 mt-1">
              Based on mood, energy, and stress levels
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default WellnessTracker;