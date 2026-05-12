import React, { useEffect, useState } from 'react';
import { CheckCircle, Target, Zap, Award, TrendingUp } from 'lucide-react';
import PremiumIcon from './PremiumIcon';

interface AnimatedProgressBarProps {
  value: number;
  max: number;
  label: string;
  type?: 'tasks' | 'performance' | 'revenue' | 'growth' | 'achievement';
  showMicroCopy?: boolean;
  size?: 'sm' | 'md' | 'lg';
  animated?: boolean;
}

const AnimatedProgressBar: React.FC<AnimatedProgressBarProps> = ({
  value,
  max,
  label,
  type = 'tasks',
  showMicroCopy = true,
  size = 'md',
  animated = true
}) => {
  const [animatedValue, setAnimatedValue] = useState(0);
  const [showMotivation, setShowMotivation] = useState(false);

  const percentage = Math.min((value / max) * 100, 100);

  // Motivational micro-copy based on progress and type
  const getMotivationalCopy = () => {
    const progress = percentage;
    
    const motivationalMessages = {
      tasks: {
        low: ["Keep going! Every task matters", "You've got this!", "One step at a time"],
        medium: ["Great momentum building!", "You're on fire!", "Halfway there, keep pushing!"],
        high: ["Almost there, champion!", "Incredible progress!", "You're crushing it!"],
        complete: ["Perfect! Outstanding work!", "Mission accomplished!", "You're a superstar!"]
      },
      performance: {
        low: ["Room to grow - you can do it!", "Building excellence!", "Every improvement counts"],
        medium: ["Solid performance!", "You're getting stronger!", "Great trajectory!"],
        high: ["Exceptional work!", "Top performer!", "Excellence in action!"],
        complete: ["Perfect score! Remarkable!", "Outstanding achievement!", "Peak performance!"]
      },
      revenue: {
        low: ["Growing steadily!", "Building success!", "Every dollar counts"],
        medium: ["Strong revenue growth!", "Hitting your stride!", "Financial momentum!"],
        high: ["Excellent revenue gains!", "Profit powerhouse!", "Money-making machine!"],
        complete: ["Revenue target smashed!", "Financial excellence!", "Profit champion!"]
      },
      growth: {
        low: ["Growth journey begins!", "Building foundations!", "Steady progress ahead"],
        medium: ["Accelerating growth!", "Scaling up nicely!", "Expansion mode activated!"],
        high: ["Exponential growth!", "Scaling rapidly!", "Growth champion!"],
        complete: ["Maximum growth achieved!", "Scale-up success!", "Growth mastery!"]
      },
      achievement: {
        low: ["Unlocking potential!", "Achievement mode on!", "Progress is progress"],
        medium: ["Achievement unlocked!", "Leveling up!", "Success building!"],
        high: ["Elite achievement!", "Master level!", "Achievement hunter!"],
        complete: ["Legendary status!", "Ultimate achievement!", "Hall of fame!"]
      }
    } as const;

    type LevelType = 'low' | 'medium' | 'high' | 'complete';
    let level: LevelType = 'low';
    if (progress >= 100) level = 'complete';
    else if (progress >= 75) level = 'high';
    else if (progress >= 40) level = 'medium';

    const messages = motivationalMessages[type][level];
    return messages[Math.floor(Math.random() * messages.length)];
  };

  // Get icon and colors based on type
  const getTypeConfig = () => {
    const configs = {
      tasks: {
        icon: CheckCircle,
        gradient: 'from-blue-500 to-blue-600',
        bgGradient: 'from-blue-50 to-blue-100',
        textColor: 'text-blue-600'
      },
      performance: {
        icon: Target,
        gradient: 'from-purple-500 to-purple-600',
        bgGradient: 'from-purple-50 to-purple-100',
        textColor: 'text-purple-600'
      },
      revenue: {
        icon: TrendingUp,
        gradient: 'from-green-500 to-green-600',
        bgGradient: 'from-green-50 to-green-100',
        textColor: 'text-green-600'
      },
      growth: {
        icon: Zap,
        gradient: 'from-orange-500 to-orange-600',
        bgGradient: 'from-orange-50 to-orange-100',
        textColor: 'text-orange-600'
      },
      achievement: {
        icon: Award,
        gradient: 'from-yellow-500 to-yellow-600',
        bgGradient: 'from-yellow-50 to-yellow-100',
        textColor: 'text-yellow-600'
      }
    };

    return configs[type];
  };

  // Size configurations
  const getSizeConfig = () => {
    const configs = {
      sm: {
        height: 'h-2',
        containerPadding: 'p-4',
        fontSize: 'text-sm',
        iconSize: 'h-4 w-4'
      },
      md: {
        height: 'h-3',
        containerPadding: 'p-6',
        fontSize: 'text-base',
        iconSize: 'h-5 w-5'
      },
      lg: {
        height: 'h-4',
        containerPadding: 'p-8',
        fontSize: 'text-lg',
        iconSize: 'h-6 w-6'
      }
    };

    return configs[size];
  };

  const typeConfig = getTypeConfig();
  const sizeConfig = getSizeConfig();
  const Icon = typeConfig.icon;

  // Animate progress bar
  useEffect(() => {
    if (animated) {
      const timer = setTimeout(() => {
        const step = percentage / 50; // 50 steps for smooth animation
        let current = 0;
        
        const interval = setInterval(() => {
          current += step;
          if (current >= percentage) {
            setAnimatedValue(percentage);
            setShowMotivation(true);
            clearInterval(interval);
          } else {
            setAnimatedValue(current);
          }
        }, 20); // 20ms intervals for smooth animation
        
        return () => clearInterval(interval);
      }, 100); // Small delay before starting animation
      
      return () => clearTimeout(timer);
    } else {
      setAnimatedValue(percentage);
      setShowMotivation(true);
    }
  }, [percentage, animated]);

  return (
    <div className={`monday-card ${sizeConfig.containerPadding} hover-lift group`}>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center space-x-3">
          <div className={`w-10 h-10 rounded-full flex items-center justify-center bg-gradient-to-br ${typeConfig.gradient} shadow-lg`}>
            <Icon className={`${sizeConfig.iconSize} text-white`} strokeWidth={1.5} />
          </div>
          <div>
            <h3 className={`font-bold text-white ${sizeConfig.fontSize}`}>
              {label}
            </h3>
            <p className="text-sm text-gray-400">
              {value} of {max}
            </p>
          </div>
        </div>
        <div className="text-right">
          <div className={`font-bold ${typeConfig.textColor} ${sizeConfig.fontSize}`}>
            {Math.round(animatedValue)}%
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="relative mb-4">
        <div className={`w-full ${sizeConfig.height} bg-gray-700 dark:bg-gray-700 rounded-full overflow-hidden`}>
          <div
            className={`${sizeConfig.height} bg-gradient-to-r ${typeConfig.gradient} rounded-full transition-all duration-1000 ease-out relative overflow-hidden`}
            style={{ width: `${animatedValue}%` }}
          >
            {/* Shimmer effect */}
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-pulse" />
            {/* Completion glow effect */}
            {animatedValue >= 100 && (
              <div className="absolute inset-0 bg-gradient-to-r from-white/30 via-white/50 to-white/30 animate-pulse" />
            )}
          </div>
        </div>
        
        {/* Progress indicator dot */}
        {animatedValue > 0 && (
          <div
            className={`absolute top-1/2 -translate-y-1/2 w-3 h-3 bg-white rounded-full shadow-lg border-2 border-gray-300 transition-all duration-1000 ease-out ${
              animatedValue >= 100 ? 'animate-bounce' : ''
            }`}
            style={{ 
              left: `calc(${Math.min(animatedValue, 95)}% - 6px)`,
              borderColor: animatedValue >= 100 ? '#10B981' : '#6B7280'
            }}
          />
        )}
      </div>

      {/* Motivational Micro-copy */}
      {showMicroCopy && showMotivation && (
        <div className={`bg-gradient-to-r ${typeConfig.bgGradient} dark:from-gray-800 dark:to-gray-700 rounded-xl p-4 transition-all duration-500 ease-out transform ${
          showMotivation ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
        }`}>
          <div className="flex items-center space-x-2">
            <div className={`w-2 h-2 rounded-full bg-gradient-to-r ${typeConfig.gradient} animate-pulse`} />
            <p className={`font-medium ${typeConfig.textColor} dark:text-gray-300 text-sm`}>
              {getMotivationalCopy()}
            </p>
            {animatedValue >= 100 && (
              <div className="ml-auto">
                <div className="w-5 h-5 rounded-full flex items-center justify-center bg-gradient-to-br from-green-500 to-green-600 shadow-sm animate-bounce">
                  <CheckCircle className="h-3 w-3 text-white" strokeWidth={1.5} />
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Completion celebration */}
      {animatedValue >= 100 && (
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
            {[...Array(6)].map((_, i) => (
              <div
                key={i}
                className={`absolute w-2 h-2 bg-gradient-to-r ${typeConfig.gradient} rounded-full animate-ping`}
                style={{
                  animationDelay: `${i * 100}ms`,
                  animationDuration: '1s',
                  transform: `rotate(${i * 60}deg) translateY(-20px)`
                }}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default AnimatedProgressBar;