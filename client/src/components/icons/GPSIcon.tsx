import React from 'react';

export function GPSIcon({ className = "w-6 h-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="gpsGradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#3B82F6" />
          <stop offset="50%" stopColor="#1D4ED8" />
          <stop offset="100%" stopColor="#1E40AF" />
        </linearGradient>
      </defs>
      
      <rect x="8" y="8" width="48" height="48" rx="12" fill="url(#gpsGradient)"/>
      
      {/* GPS Signal waves */}
      <circle cx="32" cy="32" r="4" fill="white" opacity="0.9"/>
      <circle cx="32" cy="32" r="8" fill="none" stroke="white" strokeWidth="1.5" opacity="0.6"/>
      <circle cx="32" cy="32" r="12" fill="none" stroke="white" strokeWidth="1.5" opacity="0.4"/>
      <circle cx="32" cy="32" r="16" fill="none" stroke="white" strokeWidth="1.5" opacity="0.2"/>
      
      {/* Target marker */}
      <path d="M32 24 L32 16 M40 32 L48 32 M32 40 L32 48 M24 32 L16 32" 
            stroke="white" strokeWidth="2" strokeLinecap="round" opacity="0.8"/>
      
      {/* Progress indicator */}
      <path d="M20 44 L28 36 L36 40 L44 20" 
            stroke="#10B981" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}