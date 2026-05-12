import React from 'react';
import { LucideIcon } from 'lucide-react';

interface PremiumIconProps {
  icon: LucideIcon | React.ComponentType<any>;
  variant?: 'default' | 'teams' | 'teams-outline' | 'teams-filled' | 'teams-orange';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  color?: string;
}

export const PremiumIcon: React.FC<PremiumIconProps> = ({ 
  icon: Icon, 
  variant = 'default', 
  size = 'md', 
  className = '',
  color = 'currentColor'
}) => {
  const sizeClasses = {
    sm: 'w-4 h-4',
    md: 'w-5 h-5',
    lg: 'w-6 h-6',
    xl: 'w-8 h-8'
  };

  const getGradientBackground = (variant: string) => {
    switch (variant) {
      case 'teams':
        return 'w-8 h-8 bg-gradient-to-br from-gray-500 to-gray-600'; // Grey for non-dropdown items
      case 'teams-outline':
        return 'w-8 h-8 bg-gradient-to-br from-purple-500 to-purple-600'; // Purple for dropdown items
      case 'teams-filled':
        return 'w-6 h-6 bg-gradient-to-br from-purple-500 to-purple-600'; // Purple for sub-items
      case 'teams-orange':
        return 'w-8 h-8 bg-gradient-to-br from-gray-500 to-gray-600'; // Grey for after-sections
      default:
        return 'w-8 h-8 bg-gradient-to-br from-gray-500 to-gray-600';
    }
  };

  const variantStyles = {
    default: `text-${color}`,
    teams: 'text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors duration-200',
    'teams-outline': 'text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors duration-200',
    'teams-filled': 'text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors duration-200',
    'teams-orange': 'text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors duration-200'
  };

  const combinedClasses = `${sizeClasses[size]} ${variantStyles[variant]} ${className}`;

  if (variant === 'solid') {
    return (
      <div className={`inline-flex items-center justify-center ${variantStyles[variant]} ${className} transform hover:scale-110 transition-all duration-300`}>
        <Icon className={`${sizeClasses[size]} text-white drop-shadow-md`} />
      </div>
    );
  }

  return <Icon 
    className={combinedClasses} 
    strokeWidth={variant === 'teams' || variant === 'teams-outline' || variant === 'teams-filled' || variant === 'teams-orange' ? 2.5 : 3}
  />;
};

export default PremiumIcon;