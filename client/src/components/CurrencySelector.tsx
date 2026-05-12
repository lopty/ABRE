import React from 'react';

interface CurrencySelectorProps {
  showLabel?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  dropdownDirection?: 'up' | 'down';
}

const CurrencySelector: React.FC<CurrencySelectorProps> = ({
  showLabel = true,
  size = 'md',
  className = '',
}) => {
  const sizeClasses = {
    sm: 'text-xs px-2 py-1',
    md: 'text-sm px-3 py-2',
    lg: 'text-base px-4 py-3',
  };

  return (
    <div className={`relative ${className}`}>
      {showLabel && (
        <label className="block text-xs font-light text-muted-foreground mb-2 tracking-wider uppercase">
          Currency
        </label>
      )}
      <div
        className={`${sizeClasses[size]} bg-background border border-border rounded-lg flex items-center space-x-2 text-foreground font-medium`}
      >
        <span>AED</span>
        <span className="text-muted-foreground text-xs">UAE Dirham</span>
      </div>
    </div>
  );
};

export default CurrencySelector;
