import React, { useEffect, useState } from 'react';
import { Trophy, Heart, Gift, Star, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

interface CelebrationPopupProps {
  onClose: () => void;
}

const CelebrationPopup: React.FC<CelebrationPopupProps> = ({ onClose }) => {
  const { user } = useAuth();
  const [celebration, setCelebration] = useState<any>(null);
  const [showConfetti, setShowConfetti] = useState(false);

  useEffect(() => {
    // Check for pending celebrations for this user
    const pendingCelebrations = JSON.parse(localStorage.getItem('pendingCelebrations') || '[]');
    const viewedCelebrations = JSON.parse(localStorage.getItem('viewedCelebrations') || '[]');
    
    const userCelebration = pendingCelebrations.find((c: any) => {
      const isForUser = c.recipientId === user?.id;
      const notAlreadyViewed = !viewedCelebrations.includes(c.messageId || c.id || `${c.type}_${c.recipientId}_${c.createdAt}`);
      return isForUser && notAlreadyViewed;
    });
    
    if (userCelebration) {
      setCelebration(userCelebration);
      setShowConfetti(true);
      
      // Mark this celebration as viewed so it won't show again
      const celebrationId = userCelebration.messageId || userCelebration.id || `${userCelebration.type}_${userCelebration.recipientId}_${userCelebration.createdAt}`;
      const updatedViewedCelebrations = [...viewedCelebrations, celebrationId];
      localStorage.setItem('viewedCelebrations', JSON.stringify(updatedViewedCelebrations));
      
      // Remove this celebration from pending
      const remainingCelebrations = pendingCelebrations.filter((c: any) => c.recipientId !== user?.id);
      localStorage.setItem('pendingCelebrations', JSON.stringify(remainingCelebrations));
    }
  }, [user?.id, onClose]);

  // Don't render if no celebration
  if (!celebration) {
    return null;
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 flex items-center justify-center p-4" style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh' }}>
      {/* Confetti Animation */}
      {showConfetti && (
        <div className="fixed inset-0 pointer-events-none z-39" style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh' }}>
          {[...Array(50)].map((_, i) => (
            <div
              key={i}
              className="absolute animate-bounce"
              style={{
                left: `${Math.random() * 100}%`,
                top: `${Math.random() * 100}%`,
                animationDelay: `${Math.random() * 2}s`,
                animationDuration: `${2 + Math.random() * 2}s`
              }}
            >
              <div
                className={`w-2 h-2 rotate-45 ${
                  ['bg-yellow-400', 'bg-red-400', 'bg-blue-400', 'bg-green-400', 'bg-purple-400', 'bg-pink-400'][
                    Math.floor(Math.random() * 6)
                  ]
                }`}
              />
            </div>
          ))}
        </div>
      )}

      {/* Celebration Card */}
      <div className="bg-[rgba(44,62,80,0.98)] rounded-3xl w-full max-w-lg shadow-2xl border-4 border-yellow-300 relative overflow-hidden">
        {/* Header with gradient */}
        <div className="bg-gradient-to-r from-yellow-400 via-orange-400 to-red-400 p-8 text-center relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 bg-white/20 hover:bg-white/30 rounded-full transition-colors"
          >
            <X className="w-5 h-5 text-white" />
          </button>
          
          {/* Celebration Icon */}
          <div className="w-20 h-20 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-4 animate-pulse">
            <Trophy className="w-10 h-10 text-white" />
          </div>
          
          <h2 className="text-3xl font-bold text-white mb-2 animate-bounce">
            {celebration.messageType === 'team_member' 
              ? '🎉 TEAM CELEBRATION! 🎉'
              : celebration.type === 'birthday' ? '🎂 HAPPY BIRTHDAY! 🎂'
              : celebration.type === 'anniversary' ? '🎉 WORK ANNIVERSARY! 🎉'
              : celebration.type === 'achievement' ? '🏆 CONGRATULATIONS! 🏆'
              : celebration.type === 'milestone' ? '💎 AMAZING MILESTONE! 💎'
              : celebration.type === 'appreciation' ? '❤️ APPRECIATION! ❤️'
              : '🎉 CONGRATULATIONS! 🎉'}
          </h2>
          <p className="text-xl text-white/90 font-semibold">
            {celebration.messageType === 'team_member' 
              ? `Let's celebrate ${celebration.celebrantName || 'our teammate'}!`
              : user?.name || 'Team Member'}
          </p>
        </div>

        {/* Main Message */}
        <div className="p-8 text-center">
          <div className="mb-6">
            <div className="text-6xl mb-4 animate-bounce">
              {celebration.type === 'birthday' ? '🎂' : 
               celebration.type === 'anniversary' ? '🎉' : 
               celebration.type === 'achievement' ? '🏆' : '⭐'}
            </div>
            
            <h3 className="text-2xl font-bold text-white mb-4">
              {celebration.messageType === 'team_member' 
                ? `Team Celebration Time!`
                : celebration.type === 'birthday' ? 'Happy Birthday!' :
                  celebration.type === 'anniversary' ? 'Work Anniversary!' :
                  celebration.type === 'achievement' ? 'Outstanding Achievement!' :
                  celebration.type === 'milestone' ? 'Amazing Milestone!' :
                  celebration.type === 'appreciation' ? 'Special Appreciation!' :
                  'You\'re Amazing!'}
            </h3>
          </div>

          <div className="bg-gradient-to-r from-yellow-50 to-orange-50 dark:from-yellow-900/20 dark:to-orange-900/20 p-6 rounded-2xl border-2 border-yellow-700">
            <p className="text-lg text-gray-800 dark:text-gray-200 leading-relaxed">
              {celebration.messageType === 'team_member' 
                ? celebration.message // This will now contain the tailored team invitation message
                : celebration.message}
            </p>
          </div>

          {/* Sparkle Effects */}
          <div className="flex justify-center gap-4 mt-6">
            <Star className="w-8 h-8 text-yellow-400 animate-spin" style={{ animationDuration: '3s' }} />
            <Heart className="w-8 h-8 text-red-400 animate-pulse" />
            <Star className="w-8 h-8 text-blue-400 animate-spin" style={{ animationDuration: '3s', animationDirection: 'reverse' }} />
          </div>

          <div className="mt-6 text-center">
            <p className="text-sm text-gray-400">
              {celebration.messageType === 'team_member' 
                ? 'Let\'s all show our support and celebrate this amazing team member! 🎉'
                : celebration.type === 'birthday' ? 'Hope your special day is filled with joy and happiness! 🎂' :
                  celebration.type === 'anniversary' ? 'Thank you for your dedication and years of service! 🎉' :
                  celebration.type === 'achievement' ? 'Your hard work and excellence inspire us all! 🏆' :
                  'You\'re making a real difference to our team! 🌟'}
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="bg-gray-800/50 p-4 text-center">
          <button
            onClick={onClose}
            className="px-6 py-3 bg-gradient-to-r from-yellow-400 to-orange-400 hover:from-yellow-500 hover:to-orange-500 text-white font-semibold rounded-xl transition-all transform hover:scale-105"
          >
            Thank You! ✨
          </button>
        </div>
      </div>
    </div>
  );
};

export default CelebrationPopup;