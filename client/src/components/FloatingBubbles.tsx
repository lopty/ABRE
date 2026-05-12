import React from 'react';

interface FloatingBubblesProps {
  count?: number;
  className?: string;
}

const FloatingBubbles: React.FC<FloatingBubblesProps> = ({ count = 8, className = '' }) => {
  return (
    <div className={`fixed inset-0 pointer-events-none overflow-hidden ${className}`} style={{ zIndex: 1 }}>
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="absolute rounded-full opacity-20 animate-float-bubble"
          style={{
            left: `${Math.random() * 100}%`,
            width: `${Math.random() * 60 + 20}px`,
            height: `${Math.random() * 60 + 20}px`,
            backgroundColor: `hsl(${Math.random() * 360}, 70%, 60%)`,
            animationDelay: `${Math.random() * 20}s`,
            animationDuration: `${Math.random() * 10 + 15}s`,
          }}
        />
      ))}
    </div>
  );
};

export default FloatingBubbles;