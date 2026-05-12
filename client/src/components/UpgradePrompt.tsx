import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Crown, ArrowRight, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

interface UpgradePromptProps {
  feature: string;
  description: string;
  onClose?: () => void;
  inline?: boolean;
}

const UpgradePrompt: React.FC<UpgradePromptProps> = ({ 
  feature, 
  description, 
  onClose,
  inline = false 
}) => {
  const navigate = useNavigate();
  const { user } = useAuth();

  const handleUpgrade = () => {
    // Only admins can access subscription page
    if (user?.role === 'Admin') {
      navigate('/subscription');
    } else {
      // For non-admins, show message about contacting admin
      alert('Please contact your organization administrator to upgrade your subscription plan.');
    }
  };

  if (inline) {
    return (
      <div className="bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20 border border-amber-200 dark:border-amber-700 rounded-lg p-4">
        <div className="flex items-start justify-between">
          <div className="flex items-start space-x-3">
            <div className="flex-shrink-0">
              <Crown className="h-6 w-6 text-amber-500" />
            </div>
            <div className="flex-1">
              <h3 className="text-sm font-semibold text-amber-900 dark:text-amber-100">
                {feature} - Pro Feature
              </h3>
              <p className="text-sm text-amber-700 dark:text-amber-200 mt-1">
                {description}
              </p>
              <button
                onClick={handleUpgrade}
                className="mt-3 inline-flex items-center text-sm font-medium text-amber-600 dark:text-amber-400 hover:text-amber-700 dark:hover:text-amber-300"
              >
                {user?.role === 'Admin' ? 'Upgrade Now' : 'Contact Admin'}
                <ArrowRight className="ml-1 h-4 w-4" />
              </button>
            </div>
          </div>
          {onClose && (
            <button
              onClick={onClose}
              className="flex-shrink-0 text-amber-400 hover:text-amber-600 dark:text-amber-500 dark:hover:text-amber-300"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center z-50 py-8 px-4 overflow-y-auto">
      <div className="bg-gray-800 rounded-lg shadow-xl max-w-md w-full h-fit">
        <div className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-3">
              <div className="flex-shrink-0">
                <Crown className="h-8 w-8 text-amber-500" />
              </div>
              <h2 className="text-xl font-bold text-white">
                Pro Feature
              </h2>
            </div>
            {onClose && (
              <button
                onClick={onClose}
                className="text-gray-400 hover:text-gray-500 dark:hover:text-gray-300"
              >
                <X className="h-6 w-6" />
              </button>
            )}
          </div>
          
          <div className="mb-6">
            <h3 className="text-lg font-semibold text-white mb-2">
              {feature}
            </h3>
            <p className="text-gray-300">
              {description}
            </p>
          </div>
          
          <div className="flex space-x-3">
            <button
              onClick={handleUpgrade}
              className="flex-1 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-semibold py-2 px-4 rounded-lg transition-colors flex items-center justify-center"
            >
              <Crown className="h-4 w-4 mr-2" />
              {user?.role === 'Admin' ? 'Upgrade Now' : 'Contact Admin'}
            </button>
            {onClose && (
              <button
                onClick={onClose}
                className="px-4 py-2 text-gray-300 hover:text-gray-100 font-medium"
              >
                Later
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default UpgradePrompt;