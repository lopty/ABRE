import React from 'react';
import { AnimationType } from './AnimationSelector';

interface AnimatedBackgroundProps {
  animationType: AnimationType;
  count?: number;
}

const AnimatedBackground: React.FC<AnimatedBackgroundProps> = ({ 
  animationType, 
  count = 6 
}) => {
  if (animationType === 'none') {
    return null;
  }

  const elements = Array.from({ length: count }, (_, i) => i);

  const getAnimationClass = () => {
    switch (animationType) {
      case 'bubbles':
        return 'animate-float-bubble';
      case 'sparkles':
        return 'animate-float-sparkle';
      case 'waves':
        return 'animate-float-wave';
      case 'lightning':
        return 'animate-float-lightning';
      case 'hearts':
        return 'animate-float-heart';
      case 'stars':
        return 'animate-float-star';
      default:
        return 'animate-float-bubble';
    }
  };

  const getElementStyle = (index: number) => {
    const left = Math.random() * 100;
    const animationDelay = Math.random() * 4;
    const size = 20 + Math.random() * 20;
    
    return {
      left: `${left}%`,
      animationDelay: `${animationDelay}s`,
      width: `${size}px`,
      height: `${size}px`,
    };
  };

  const getElementContent = () => {
    switch (animationType) {
      case 'bubbles':
        return '○';
      case 'sparkles':
        return '✨';
      case 'waves':
        return '〜';
      case 'lightning':
        return '⚡';
      case 'hearts':
        return '♥';
      case 'stars':
        return '★';
      default:
        return '○';
    }
  };

  const getElementColor = (index: number) => {
    const colors = {
      bubbles: ['text-blue-300', 'text-cyan-300', 'text-indigo-300', 'text-purple-300'],
      sparkles: ['text-yellow-300', 'text-amber-300', 'text-orange-300', 'text-pink-300'],
      waves: ['text-blue-400', 'text-teal-400', 'text-cyan-400', 'text-sky-400'],
      lightning: ['text-yellow-400', 'text-amber-400', 'text-orange-400', 'text-red-400'],
      hearts: ['text-pink-400', 'text-rose-400', 'text-red-400', 'text-purple-400'],
      stars: ['text-yellow-300', 'text-amber-300', 'text-orange-300', 'text-indigo-300']
    };
    
    const colorSet = colors[animationType] || colors.bubbles;
    return colorSet[index % colorSet.length];
  };

  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
      {elements.map((index) => (
        <div
          key={index}
          className={`
            absolute opacity-70 select-none
            ${getAnimationClass()}
            ${getElementColor(index)}
          `}
          style={getElementStyle(index)}
        >
          {getElementContent()}
        </div>
      ))}
    </div>
  );
};

export default AnimatedBackground;