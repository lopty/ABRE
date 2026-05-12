import React from 'react';
import { CheckCircle, Users, Calendar, FileText, Settings, Bell, Search, Home, Mail, Phone } from 'lucide-react';
import PremiumIcon from '../components/PremiumIcon';

const IconDemo = () => {
  const icons = [
    { icon: CheckCircle, label: 'Tasks' },
    { icon: Users, label: 'Team' },
    { icon: Calendar, label: 'Calendar' },
    { icon: FileText, label: 'Reports' },
    { icon: Settings, label: 'Settings' },
    { icon: Bell, label: 'Notifications' },
    { icon: Search, label: 'Search' },
    { icon: Home, label: 'Dashboard' },
    { icon: Mail, label: 'Messages' },
    { icon: Phone, label: 'Calls' }
  ];

  const variants = [
    { variant: 'teams', label: 'Microsoft Teams (Blue)' },
    { variant: 'teams-outline', label: 'Teams Green' },
    { variant: 'teams-filled', label: 'Teams Purple' },
    { variant: 'teams-orange', label: 'Teams Orange' }
  ];

  return (
    <div className="min-h-screen bg-gray-900 p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-white mb-4">
            Microsoft Teams Icon System
          </h1>
          <p className="text-xl text-gray-400">
            Thin, consistent, professional icons inspired by Microsoft Teams
          </p>
        </div>

        {/* Icon Variants Demo */}
        {variants.map((variantInfo, variantIndex) => (
          <div key={variantIndex} className="mb-12">
            <h2 className="text-2xl font-semibold text-white mb-6">
              {variantInfo.label}
            </h2>
            
            <div className="grid grid-cols-5 md:grid-cols-10 gap-6">
              {icons.map((iconInfo, iconIndex) => (
                <div 
                  key={iconIndex}
                  className="flex flex-col items-center p-4 bg-gray-800 rounded-lg hover:bg-gray-700 transition-colors"
                >
                  <PremiumIcon
                    icon={iconInfo.icon}
                    variant={variantInfo.variant as any}
                    size="lg"
                    className="mb-2"
                  />
                  <span className="text-xs text-gray-400 text-center">
                    {iconInfo.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}

        {/* Design Principles */}
        <div className="mt-16 p-6 bg-blue-900/20 rounded-xl">
          <h3 className="text-xl font-semibold text-white mb-4">
            Microsoft Teams Design Principles
          </h3>
          <ul className="space-y-2 text-gray-300">
            <li>• <strong>Thin stroke width:</strong> 1.5px for subtle, professional appearance</li>
            <li>• <strong>Consistent sizing:</strong> All icons maintain uniform dimensions</li>
            <li>• <strong>Subtle interactions:</strong> Gentle hover effects without distracting animations</li>
            <li>• <strong>Color consistency:</strong> Harmonious color palette that doesn't overpower content</li>
            <li>• <strong>Accessibility:</strong> High contrast and clear visibility in both light and dark modes</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default IconDemo;