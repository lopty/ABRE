import React from 'react';
import { X, Zap, Users, BarChart3, Settings, Crown } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

interface UpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const UpgradeModal: React.FC<UpgradeModalProps> = ({ isOpen, onClose }) => {
  const { user } = useAuth();
  
  // Don't show upgrade modal to platform admins or users without organization
  const isPlatformAdmin = !user?.organizationId || localStorage.getItem('adminSession') === 'true';
  
  if (!isOpen || isPlatformAdmin) return null;

  const features = [
    {
      icon: <Users className="w-5 h-5" />,
      title: "More Team Members",
      description: "Up to 50 members with Business plan"
    },
    {
      icon: <BarChart3 className="w-5 h-5" />,
      title: "Advanced Analytics",
      description: "Detailed insights and performance metrics"
    },
    {
      icon: <Zap className="w-5 h-5" />,
      title: "Smart Suggestions",
      description: "AI-powered recommendations and insights"
    },
    {
      icon: <Settings className="w-5 h-5" />,
      title: "Custom Integrations",
      description: "Connect with your favorite tools"
    }
  ];

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-gray-900 rounded-2xl max-w-lg w-full shadow-2xl border border-gray-700">
        {/* Header */}
        <div className="relative p-6 text-center border-b border-gray-700">
          <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center mx-auto mb-4">
            <Crown className="w-8 h-8 text-white" />
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">
            Unlock Premium Features
          </h2>
          <p className="text-gray-400">
            Upgrade to access powerful team management tools
          </p>
          <button
            onClick={onClose}
            className="absolute top-4 right-4 text-gray-400 hover:text-gray-300 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Features */}
        <div className="p-6 space-y-4">
          {features.map((feature, index) => (
            <div key={index} className="flex items-start gap-3">
              <div className="w-10 h-10 bg-blue-900/20 rounded-lg flex items-center justify-center text-blue-600 dark:text-blue-400">
                {feature.icon}
              </div>
              <div>
                <h3 className="font-semibold text-white">
                  {feature.title}
                </h3>
                <p className="text-sm text-gray-400">
                  {feature.description}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Actions */}
        <div className="p-6 border-t border-gray-700 space-y-3">
          <button
            onClick={() => {
              onClose();
              window.location.href = '/subscription';
            }}
            className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white py-3 px-4 rounded-xl font-semibold transition-all duration-200 transform hover:scale-[1.02]"
          >
            View Pricing Plans
          </button>
          <button
            onClick={onClose}
            className="w-full text-gray-500 dark:text-gray-400 py-2 text-sm hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
          >
            Maybe later
          </button>
        </div>
      </div>
    </div>
  );
};

export default UpgradeModal;