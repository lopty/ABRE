import React from 'react';
import { X, Zap, Crown, Users, BarChart3, Settings } from 'lucide-react';

interface SmartSuggestionsUpgradeAlertProps {
  isOpen: boolean;
  onClose: () => void;
  isAdmin: boolean;
}

export default function SmartSuggestionsUpgradeAlert({ 
  isOpen, 
  onClose, 
  isAdmin 
}: SmartSuggestionsUpgradeAlertProps) {
  if (!isOpen) return null;

  const features = [
    {
      icon: <Zap className="w-5 h-5" />,
      title: "AI-Powered Insights",
      description: "Smart recommendations based on team performance"
    },
    {
      icon: <BarChart3 className="w-5 h-5" />,
      title: "Advanced Analytics",
      description: "Detailed insights and performance metrics"
    },
    {
      icon: <Users className="w-5 h-5" />,
      title: "Team Optimization",
      description: "Workload balancing and collaboration insights"
    },
    {
      icon: <Settings className="w-5 h-5" />,
      title: "Custom Recommendations",
      description: "Personalized suggestions for your organization"
    }
  ];

  const handleUpgrade = () => {
    window.location.href = '/subscription';
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-40">
      <div className="bg-gray-900 rounded-2xl max-w-lg w-full shadow-2xl border border-gray-700 animate-in fade-in-0 zoom-in-95 duration-300">
        {/* Header */}
        <div className="relative p-6 text-center border-b border-gray-700">
          <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center mx-auto mb-4">
            <Zap className="w-8 h-8 text-white" />
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">
            Smart Suggestions
          </h2>
          <p className="text-gray-400">
            {isAdmin 
              ? "Unlock AI-powered insights for your organization" 
              : "This feature is available with premium plans"
            }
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

        {/* Action Buttons */}
        <div className="p-6 pt-0 space-y-3">
          {isAdmin ? (
            <>
              <button
                onClick={handleUpgrade}
                className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-semibold py-3 px-6 rounded-xl transition-all duration-200 shadow-lg hover:shadow-xl transform hover:-translate-y-0.5"
              >
                <div className="flex items-center justify-center gap-2">
                  <Crown className="w-5 h-5" />
                  Upgrade to Unlock
                </div>
              </button>
              <button
                onClick={onClose}
                className="w-full bg-gray-800 hover:bg-gray-700 text-gray-300 font-medium py-3 px-6 rounded-xl transition-colors"
              >
                Maybe Later
              </button>
            </>
          ) : (
            <>
              <div className="bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl p-4 text-center">
                <p className="text-amber-800 dark:text-amber-200 font-medium">
                  Contact your organization admin to upgrade your plan
                </p>
              </div>
              <button
                onClick={onClose}
                className="w-full bg-gray-800 hover:bg-gray-700 text-gray-300 font-medium py-3 px-6 rounded-xl transition-colors"
              >
                Got it
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}