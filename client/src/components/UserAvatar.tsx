import React from 'react';
import { Crown, BadgeCheck, Bot } from 'lucide-react';

interface UserAvatarProps {
  user?: {
    id: string;
    name: string;
    avatar?: string;
    role?: string;
    isAI?: boolean;
  } | null;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  showBadge?: boolean;
}

export const UserAvatar: React.FC<UserAvatarProps> = ({ 
  user, 
  size = 'md', 
  className = '',
  showBadge = true
}) => {
  const sizeClasses = {
    sm: 'h-8 w-8 text-xs',
    md: 'h-10 w-10 text-sm',
    lg: 'h-14 w-14 text-base',
    xl: 'h-16 w-16 text-lg'
  };

  const badgeClasses = {
    sm: 'h-3 w-3 -top-0.5 -right-0.5',
    md: 'h-3.5 w-3.5 -top-0.5 -right-0.5',
    lg: 'h-4 w-4 -top-1 -right-1',
    xl: 'h-5 w-5 -top-1 -right-1'
  };

  const baseClasses = `${sizeClasses[size]} rounded-full overflow-hidden flex-shrink-0 ${className}`;
  const isAdmin = user?.role === 'Admin';
  const isAI = user?.isAI === true;
  const userName = user?.name || 'Unknown User';
  const userInitial = userName.charAt(0).toUpperCase();

  // Render avatar content
  const renderAvatarContent = () => {
    // AI Assistant gets special purple robot icon
    if (isAI) {
      return (
        <div className="h-full w-full bg-gradient-to-br from-purple-600 to-purple-800 flex items-center justify-center shadow-md">
          <Bot className={`text-white ${
            size === 'sm' ? 'h-4 w-4' : 
            size === 'md' ? 'h-5 w-5' :
            size === 'lg' ? 'h-7 w-7' :
            'h-8 w-8'
          }`} />
        </div>
      );
    }

    if (user?.avatar && user.avatar.trim() !== '') {
      return (
        <img
          src={user.avatar}
          alt={`${userName}'s avatar`}
          className="h-full w-full object-cover"
          onError={(e) => {
            // Fallback to initial if image fails to load
            const target = e.target as HTMLImageElement;
            target.style.display = 'none';
            const parent = target.parentElement;
            if (parent) {
              parent.innerHTML = `
                <div class="h-full w-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center shadow-md">
                  <span class="text-white font-semibold ${size === 'sm' ? 'text-xs' : size === 'lg' ? 'text-sm' : size === 'xl' ? 'text-lg' : 'text-xs'}">
                    ${userInitial}
                  </span>
                </div>
              `;
            }
          }}
        />
      );
    }

    // Fallback to gradient with initials
    return (
      <div className="h-full w-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center shadow-md">
        <span className="text-white font-semibold">
          {userInitial}
        </span>
      </div>
    );
  };

  return (
    <div className="relative">
      <div className={baseClasses}>
        {renderAvatarContent()}
      </div>
      
      {/* Admin verification badge */}
      {showBadge && isAdmin && (
        <div className={`absolute ${badgeClasses[size]} bg-gradient-to-br from-yellow-400 to-yellow-600 rounded-full flex items-center justify-center shadow-lg border-2 border-white dark:border-gray-900 z-10`}>
          <Crown className="h-2 w-2 text-white" />
        </div>
      )}
      
      {/* AI Assistant badge */}
      {showBadge && isAI && (
        <div className={`absolute ${badgeClasses[size]} bg-gradient-to-br from-purple-500 to-purple-700 rounded-full flex items-center justify-center shadow-lg border-2 border-white dark:border-gray-900 z-10`}>
          <Bot className="h-2 w-2 text-white" />
        </div>
      )}
    </div>
  );
};