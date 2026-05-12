import { useState } from 'react';
import { User } from 'lucide-react';

interface UserAvatarProps {
  name?: string;
  avatar?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const sizeClasses = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-12 h-12 text-base',
  xl: 'w-16 h-16 text-lg'
};

const iconSizes = {
  xs: 12,
  sm: 14,
  md: 18,
  lg: 22,
  xl: 28
};

export const getInitials = (name: string): string => {
  return name
    .split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
};

export const UserAvatar = ({ name, avatar, size = 'sm', className = '' }: UserAvatarProps) => {
  const [imageError, setImageError] = useState(false);
  const sizeClass = sizeClasses[size];
  const iconSize = iconSizes[size];
  
  if (avatar && !imageError) {
    return (
      <div className={`${sizeClass} rounded-full overflow-hidden flex-shrink-0 ${className}`}>
        <img 
          src={avatar} 
          alt={name || 'User avatar'} 
          className="w-full h-full object-cover"
          onError={() => setImageError(true)}
        />
      </div>
    );
  }

  return (
    <div className={`${sizeClass} rounded-full bg-[hsl(var(--primary))] flex items-center justify-center text-white font-medium flex-shrink-0 ${className}`}>
      {name ? getInitials(name) : <User size={iconSize} />}
    </div>
  );
};

export default UserAvatar;
