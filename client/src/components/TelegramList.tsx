import React from 'react';

interface TelegramListProps {
  children: React.ReactNode;
  className?: string;
}

interface TelegramListItemProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  delay?: number;
}

export const TelegramList: React.FC<TelegramListProps> = ({
  children,
  className = ''
}) => {
  return (
    <div className={`space-y-2 ${className}`}>
      {React.Children.map(children, (child, index) => {
        if (React.isValidElement(child)) {
          return React.cloneElement(child, { 
            ...child.props, 
            delay: child.props.delay ?? index 
          });
        }
        return child;
      })}
    </div>
  );
};

export const TelegramListItem: React.FC<TelegramListItemProps> = ({
  children,
  className = '',
  onClick,
  delay = 0
}) => {
  return (
    <div
      className={`
        animate-list-item
        ${onClick ? 'telegram-button cursor-pointer' : ''}
        p-4 
        bg-gray-800 
        rounded-xl 
        border border-gray-100 dark:border-gray-700
        transition-all duration-200
        hover:shadow-md
        ${className}
      `}
      style={{ animationDelay: `${delay * 0.05}s` }}
      onClick={onClick}
    >
      {children}
    </div>
  );
};