import React from 'react';
import { Clock, Zap, AlertTriangle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface TrialBannerProps {
  isTrialActive: boolean;
  trialDaysRemaining: number;
  isTrialExpired: boolean;
  hasTrialAccess: boolean;
  plan: string;
}

export const TrialBanner: React.FC<TrialBannerProps> = ({
  isTrialActive,
  trialDaysRemaining,
  isTrialExpired,
  hasTrialAccess,
  plan
}) => {
  const navigate = useNavigate();

  // Don't show banner for non-free plans
  if (plan !== 'free') return null;

  // Don't show banner if no trial data
  if (!isTrialActive) return null;

  const handleUpgrade = () => {
    navigate('/subscription');
  };

  if (isTrialExpired) {
    return (
      <div className="bg-gradient-to-r from-red-50 to-red-100 dark:from-red-900/20 dark:to-red-800/20 border-l-4 border-red-500 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <AlertTriangle className="h-5 w-5 text-red-600 dark:text-red-400" />
              <div>
                <p className="text-sm font-medium text-red-200">
                  Your 3-day trial has expired
                </p>
                <p className="text-xs text-red-700 dark:text-red-300 mt-1">
                  Please upgrade to Pro plan to continue using all features and adding team members.
                </p>
              </div>
            </div>
            <button
              onClick={handleUpgrade}
              className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-md text-sm font-medium transition-colors"
            >
              Upgrade Now
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (hasTrialAccess && trialDaysRemaining > 0) {
    return (
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 border-l-4 border-blue-500 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Zap className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              <div>
                <p className="text-sm font-medium text-blue-200">
                  Free trial: {trialDaysRemaining} day{trialDaysRemaining !== 1 ? 's' : ''} remaining
                </p>
                <p className="text-xs text-blue-700 dark:text-blue-300 mt-1">
                  You're enjoying all Pro features for free! Upgrade to keep them after trial ends.
                </p>
              </div>
            </div>
            <button
              onClick={handleUpgrade}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md text-sm font-medium transition-colors"
            >
              Upgrade to Pro
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
};

export default TrialBanner;