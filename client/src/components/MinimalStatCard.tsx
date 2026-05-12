import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface MinimalStatCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon | React.ComponentType<any>;
  change?: string;
  onClick?: () => void;
  trend?: 'up' | 'down' | 'neutral';
  trendData?: number[];
  position?: 'first' | 'middle' | 'last' | 'single';
}

const MinimalStatCard: React.FC<MinimalStatCardProps> = ({
  title,
  value,
  icon: Icon,
  change,
  onClick,
  trend = 'neutral',
  trendData = [],
  position = 'single'
}) => {
  const isClickable = !!onClick;

  // Get trend color class based on positive/negative change
  const getTrendColorClass = () => {
    if (!change) return '';
    
    const isPositive = change.includes('+') || (!change.includes('-') && trend === 'up');
    return isPositive ? 'positive' : 'negative';
  };

  return (
    <div className="meta-card p-3 relative" style={{ minHeight: '140px' }}>
      {/* Meta-style metric display */}
      <div className="mb-2">
        {/* Large metric number */}
        <div className="meta-main-metric mb-1">
          {value}
        </div>
        
        {/* Percentage change */}
        {change && (
          <div className={`meta-metric-change ${getTrendColorClass()}`}>
            {change}
          </div>
        )}
      </div>
      
      {/* Meta-style trend line - more accurate to their design */}
      <div className="mb-3 h-5">
        <svg 
          width="100%" 
          height="20" 
          viewBox="0 0 240 20" 
          className="text-gray-300"
        >
          {/* Background grid lines (very subtle) */}
          <defs>
            <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M 20 0 L 0 0 0 20" fill="none" stroke="currentColor" strokeWidth="0.5" opacity="0.1"/>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)" />
          
          {/* Trend line - matches Meta's style */}
          <path 
            d="M10,15 L60,12 L120,8 L180,6 L230,4" 
            stroke={getTrendColorClass() === 'positive' ? 'var(--positive-color)' : getTrendColorClass() === 'negative' ? 'var(--negative-color)' : '#9ca3af'}
            strokeWidth="1.5" 
            fill="none"
            opacity="0.8"
          />
          
          {/* End point dot */}
          <circle 
            cx="230" 
            cy="4" 
            r="2" 
            fill={getTrendColorClass() === 'positive' ? 'var(--positive-color)' : getTrendColorClass() === 'negative' ? 'var(--negative-color)' : '#9ca3af'}
            opacity="0.8"
          />
        </svg>
      </div>
      
      {/* Metric label */}
      <div className="meta-metric-label mb-3">
        {title}
      </div>
      
      {/* See more button - exactly like Meta */}
      <button 
        className="meta-btn-secondary w-full text-center text-xs whitespace-nowrap"
        onClick={onClick}
        style={{ minHeight: '28px', fontSize: '11px' }}
      >
        See more
      </button>
    </div>
  );
};

export default MinimalStatCard;