import React, { useState, useEffect } from 'react';
import { X, Heart } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

interface MoodCheckPopupProps {
  onClose: () => void;
}

const MoodCheckPopup: React.FC<MoodCheckPopupProps> = ({ onClose }) => {
  const { user } = useAuth();
  const [selectedMood, setSelectedMood] = useState<string | null>(null);
  const [suggestion, setSuggestion] = useState('');
  const [currentSurvey, setCurrentSurvey] = useState<any>(null);

  const moodOptions = [
    { value: 'frustrated', emoji: '😤', label: 'Frustrated', color: 'text-red-500', description: 'Feeling stressed or overwhelmed' },
    { value: 'stressed', emoji: '😔', label: 'Stressed', color: 'text-orange-500', description: 'Under pressure but managing' },
    { value: 'content', emoji: '😐', label: 'Content', color: 'text-yellow-500', description: 'Stable and focused' },
    { value: 'motivated', emoji: '😊', label: 'Motivated', color: 'text-green-500', description: 'Engaged and productive' },
    { value: 'excited', emoji: '🚀', label: 'Excited', color: 'text-emerald-500', description: 'High energy and enthusiastic' }
  ];

  useEffect(() => {
    // Check for active surveys targeting this user
    const surveys = JSON.parse(localStorage.getItem('pulseSurveys') || '[]');
    const completedSurveys = JSON.parse(localStorage.getItem('completedSurveys') || '{}');
    const today = new Date().toDateString();
    
    // Find active survey for this user that hasn't been completed today
    const activeSurvey = surveys.find((survey: any) => 
      survey.active && 
      survey.targetUsers.includes(user?.id) && 
      completedSurveys[user?.id || ''] !== today
    );
    
    if (activeSurvey) {
      setCurrentSurvey(activeSurvey);
    }
  }, [user?.id]);

  const handleSubmit = () => {
    if (selectedMood) {
      // Save response to localStorage
      const response = {
        surveyId: currentSurvey?.id,
        userId: user?.id,
        userName: user?.name || 'Unknown User',
        mood: selectedMood,
        suggestion,
        timestamp: new Date().toISOString(),
        date: new Date().toDateString()
      };
      
      const existingResponses = JSON.parse(localStorage.getItem('moodResponses') || '[]');
      existingResponses.push(response);
      localStorage.setItem('moodResponses', JSON.stringify(existingResponses));
      
      // Mark survey as completed for today
      const completedSurveys = JSON.parse(localStorage.getItem('completedSurveys') || '{}');
      completedSurveys[user?.id || ''] = new Date().toDateString();
      localStorage.setItem('completedSurveys', JSON.stringify(completedSurveys));
      
      onClose();
      
      // Show success message with animation
      const successDiv = document.createElement('div');
      successDiv.innerHTML = `
        <div style="position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); 
                    background: linear-gradient(135deg, #10B981, #059669); color: white; 
                    padding: 20px 40px; border-radius: 12px; box-shadow: 0 20px 40px rgba(0,0,0,0.2);
                    font-size: 18px; font-weight: 600; z-index: 10000; text-align: center;
                    animation: successPulse 0.6s ease-out;">
          ✨ Thank you for your check-in! ✨<br>
          <span style="font-size: 14px; opacity: 0.9;">Your feedback helps improve our team environment</span>
        </div>
        <style>
          @keyframes successPulse {
            0% { transform: translate(-50%, -50%) scale(0.8); opacity: 0; }
            50% { transform: translate(-50%, -50%) scale(1.05); }
            100% { transform: translate(-50%, -50%) scale(1); opacity: 1; }
          }
        </style>
      `;
      document.body.appendChild(successDiv);
      
      setTimeout(() => {
        document.body.removeChild(successDiv);
      }, 2000);
    }
  };

  // Don't show popup if no active survey or already completed today
  if (!currentSurvey) {
    return null;
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 flex items-center justify-center p-4" style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh' }}>
      <div className="bg-[rgba(44,62,80,0.98)] rounded-2xl w-full max-w-md shadow-2xl border-2 border-green-700">
        {/* Header */}
        <div className="bg-gradient-to-r from-green-500 to-green-600 p-6 rounded-t-2xl text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
                <Heart className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-semibold">Team Mood Check</h3>
                <p className="text-green-100 text-sm">Required daily check-in</p>
              </div>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          <div className="text-center">
            <h4 className="text-lg font-semibold text-white mb-2">
              {currentSurvey.question}
            </h4>
            <p className="text-sm text-gray-400 mb-4">
              This popup will keep appearing until you complete today's check-in
            </p>
          </div>

          <div>
            <div className="grid grid-cols-5 gap-2">
              {moodOptions.map((mood) => (
                <button
                  key={mood.value}
                  onClick={() => setSelectedMood(mood.value)}
                  className={`p-3 rounded-xl border-2 transition-all ${
                    selectedMood === mood.value
                      ? 'border-green-500 bg-green-900/20 scale-105'
                      : 'border-gray-600 hover:border-green-300'
                  }`}
                >
                  <div className="text-2xl mb-1">{mood.emoji}</div>
                  <div className={`text-xs font-medium ${mood.color}`}>{mood.label}</div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Anonymous Suggestion (Optional)
            </label>
            <textarea
              value={suggestion}
              onChange={(e) => setSuggestion(e.target.value)}
              placeholder="Any suggestions to improve team wellness..."
              className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-gray-800 text-white resize-none"
              rows={3}
            />
          </div>

          <div className="flex gap-3">
            <button
              onClick={handleSubmit}
              disabled={!selectedMood}
              className="flex-1 py-3 bg-green-600 hover:bg-green-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white rounded-lg font-medium transition-colors"
            >
              Submit Check-in
            </button>
          </div>
          
          <div className="text-center">
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Complete your daily mood check-in to help your team leaders understand team wellness
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MoodCheckPopup;