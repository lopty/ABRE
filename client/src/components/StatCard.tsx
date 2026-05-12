import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { ArrowUp, ArrowDown, Minus } from 'lucide-react';
import { 
  UserGroupIcon, 
  DocumentCheckIcon, 
  CurrencyDollarIcon, 
  ChartBarIcon
} from '@heroicons/react/24/outline';
import PremiumIcon from './PremiumIcon';

interface StatCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon | React.ComponentType<any>;
  color: string;
  bgColor: string;
  textColor: string;
  change?: string;
  onClick?: () => void;
  premiumVariant?: 'default' | 'teams' | 'teams-outline' | 'teams-filled';
  description?: string;
  trend?: 'up' | 'down' | 'neutral';
  delay?: number;
  trendData?: number[];
}

const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  icon: Icon,
  color,
  bgColor,
  textColor,
  change,
  onClick,
  premiumVariant = 'teams',
  description,
  trend = 'neutral',
  delay = 0,
  trendData = []
}) => {
  const isClickable = !!onClick;

  const getTrendIcon = () => {
    switch (trend) {
      case 'up':
        return <ArrowUp className="h-3 w-3 text-green-600 dark:text-green-400" />;
      case 'down':
        return <ArrowDown className="h-3 w-3 text-red-600 dark:text-red-400" />;
      default:
        return <Minus className="h-3 w-3 text-orange-500 dark:text-orange-400" />;
    }
  };



  const getTrendColor = () => {
    switch (trend) {
      case 'up':
        return 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300';
      case 'down':
        return 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300';
      default:
        return 'bg-gray-800 text-gray-700 dark:bg-gray-700/50 dark:text-gray-300';
    }
  };

  return (
    <div
      className={`card-flat p-4 md:p-6 border-t-4 ${bgColor} animate-card-in ${isClickable ? 'cursor-pointer hover:border-opacity-80' : ''} transition-all duration-300 relative`}
      style={{ 
        animationDelay: `${delay * 0.1}s`,
        borderRadius: 'var(--radius)'
      }}
      onClick={onClick}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2 md:space-x-4 min-w-0 flex-1">
          <div className={`w-10 h-10 md:w-12 md:h-12 ${color} rounded-xl flex items-center justify-center flex-shrink-0`}>
            <Icon className="h-5 w-5 md:h-6 md:w-6 text-white" strokeWidth={1.5} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs md:text-sm font-medium text-gray-400 uppercase tracking-wide truncate">
              {title}
            </p>
            <p className="text-lg md:text-2xl font-bold text-white mt-1">
              {typeof value === 'string' ? value : value.toLocaleString()}
            </p>
            {change && (
              <div className={`inline-flex items-center mt-1 md:mt-2 text-xs md:text-sm font-medium ${trend === 'up' ? 'text-green-600 dark:text-green-400' : trend === 'down' ? 'text-red-600 dark:text-red-400' : 'text-orange-500 dark:text-orange-400'}`}>
                {getTrendIcon()}
                <span className="ml-1">{change}</span>
              </div>
            )}
          </div>
        </div>
      </div>
      
      {description && (
        <div className="mt-3 md:mt-4 pt-3 md:pt-4 border-t border-gray-700">
          <p className="text-xs md:text-sm text-gray-400 truncate">{description}</p>
        </div>
      )}
    </div>
  );
};

export default StatCard;