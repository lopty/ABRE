import React from 'react';
import { Circle, Sparkles, Waves, Zap, Heart, Star } from 'lucide-react';

export type AnimationType = 'none' | 'bubbles' | 'sparkles' | 'waves' | 'lightning' | 'hearts' | 'stars';

interface AnimationSelectorProps {
  selectedAnimation: AnimationType;
  onAnimationChange: (animation: AnimationType) => void;
}

const animations = [
  { id: 'none' as AnimationType, name: 'None', icon: Circle, description: 'No animations' },
  { id: 'bubbles' as AnimationType, name: 'Bubbles', icon: Circle, description: 'Floating bubbles' },
  { id: 'sparkles' as AnimationType, name: 'Sparkles', icon: Sparkles, description: 'Magical sparkles' },
  { id: 'waves' as AnimationType, name: 'Waves', icon: Waves, description: 'Flowing waves' },
  { id: 'lightning' as AnimationType, name: 'Lightning', icon: Zap, description: 'Electric bolts' },
  { id: 'hearts' as AnimationType, name: 'Hearts', icon: Heart, description: 'Floating hearts' },
  { id: 'stars' as AnimationType, name: 'Stars', icon: Star, description: 'Twinkling stars' }
];

const AnimationSelector: React.FC<AnimationSelectorProps> = ({
  selectedAnimation,
  onAnimationChange
}) => {
  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-white">Background Animations</h3>
      <p className="text-sm text-gray-400">
        Choose your preferred background animation style
      </p>
      
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {animations.map((animation) => {
          const Icon = animation.icon;
          const isSelected = selectedAnimation === animation.id;
          
          return (
            <button
              key={animation.id}
              onClick={() => onAnimationChange(animation.id)}
              className={`
                p-4 rounded-lg border-2 transition-all duration-200 text-left
                ${isSelected 
                  ? 'border-blue-500 bg-blue-900/20' 
                  : 'border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
                }
              `}
            >
              <div className="flex items-center space-x-3">
                <Icon className={`h-5 w-5 ${isSelected ? 'text-blue-500' : 'text-gray-500 dark:text-gray-400'}`} />
                <div>
                  <div className={`font-medium ${isSelected ? 'text-blue-900 dark:text-blue-100' : 'text-white'}`}>
                    {animation.name}
                  </div>
                  <div className={`text-xs ${isSelected ? 'text-blue-700 dark:text-blue-300' : 'text-gray-500 dark:text-gray-400'}`}>
                    {animation.description}
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default AnimationSelector;