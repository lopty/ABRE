import React from 'react';

interface TelegramCardProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  delay?: number;
  hover?: boolean;
}

const TelegramCard: React.FC<TelegramCardProps> = ({
  children,
  className = '',
  onClick,
  delay = 0,
  hover = true
}) => {
  return (
    <div
      className={`
        animate-card-in
        ${onClick ? 'telegram-button cursor-pointer' : ''}
        ${hover ? 'hover:border-gray-300 dark:hover:border-gray-600' : ''}
        bg-gray-800 
        transition-all duration-300 
        border border-gray-700
        ${className}
      `}
      style={{ 
        animationDelay: `${delay * 0.1}s`,
        borderRadius: '0px' // Square corners for modern look
      }}

      onClick={onClick}
    >
      {children}
    </div>
  );
};

export default TelegramCard;