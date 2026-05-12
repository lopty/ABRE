import React from 'react';

interface IconProps {
  className?: string;
}

export const DailyInspirationIcon: React.FC<IconProps> = ({ className = "w-8 h-8" }) => (
  <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="spiritualGradient" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#667eea" />
        <stop offset="50%" stopColor="#764ba2" />
        <stop offset="100%" stopColor="#f093fb" />
      </linearGradient>
      <filter id="glow">
        <feGaussianBlur stdDeviation="2" result="coloredBlur"/>
        <feMerge> 
          <feMergeNode in="coloredBlur"/>
          <feMergeNode in="SourceGraphic"/>
        </feMerge>
      </filter>
    </defs>
    
    {/* Background Circle */}
    <circle cx="32" cy="32" r="28" fill="url(#spiritualGradient)" opacity="0.9"/>
    
    {/* Inner sacred geometry */}
    <circle cx="32" cy="32" r="20" fill="none" stroke="white" strokeWidth="1.5" opacity="0.4"/>
    <circle cx="32" cy="32" r="15" fill="none" stroke="white" strokeWidth="1" opacity="0.3"/>
    
    {/* Central spiritual symbol (lotus/flame hybrid) */}
    <path d="M32 16 C28 20, 20 24, 20 32 C20 36, 24 40, 32 40 C40 40, 44 36, 44 32 C44 24, 36 20, 32 16 Z" 
          fill="white" opacity="0.8" filter="url(#glow)"/>
    
    {/* Inner flame/light */}
    <path d="M32 22 C30 24, 26 26, 26 32 C26 34, 28 36, 32 36 C36 36, 38 34, 38 32 C38 26, 34 24, 32 22 Z" 
          fill="url(#spiritualGradient)" opacity="0.6"/>
    
    {/* Sacred dots around */}
    <circle cx="32" cy="12" r="1.5" fill="white" opacity="0.8"/>
    <circle cx="48" cy="32" r="1.5" fill="white" opacity="0.8"/>
    <circle cx="32" cy="52" r="1.5" fill="white" opacity="0.8"/>
    <circle cx="16" cy="32" r="1.5" fill="white" opacity="0.8"/>
    
    {/* Center light point */}
    <circle cx="32" cy="32" r="2" fill="white" opacity="0.9"/>
  </svg>
);

export const ProductivityIcon: React.FC<IconProps> = ({ className = "w-8 h-8" }) => (
  <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="productivityGradient" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#4F46E5" />
        <stop offset="50%" stopColor="#3B82F6" />
        <stop offset="100%" stopColor="#06B6D4" />
      </linearGradient>
    </defs>
    
    <rect x="8" y="8" width="48" height="48" rx="8" fill="url(#productivityGradient)"/>
    <rect x="12" y="16" width="40" height="3" rx="1.5" fill="white" opacity="0.9"/>
    <rect x="12" y="24" width="32" height="3" rx="1.5" fill="white" opacity="0.7"/>
    <rect x="12" y="32" width="36" height="3" rx="1.5" fill="white" opacity="0.7"/>
    <rect x="12" y="40" width="28" height="3" rx="1.5" fill="white" opacity="0.7"/>
    <circle cx="48" cy="48" r="8" fill="#10B981"/>
    <path d="M44 48 L46.5 50.5 L52 45" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

export const EntertainmentIcon: React.FC<IconProps> = ({ className = "w-8 h-8" }) => (
  <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="entertainmentGradient" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#EC4899" />
        <stop offset="50%" stopColor="#F97316" />
        <stop offset="100%" stopColor="#EF4444" />
      </linearGradient>
    </defs>
    
    <circle cx="32" cy="32" r="28" fill="url(#entertainmentGradient)"/>
    <path d="M24 20 L24 44 L44 32 Z" fill="white" opacity="0.95"/>
    <circle cx="32" cy="32" r="20" fill="none" stroke="white" strokeWidth="2" opacity="0.3"/>
  </svg>
);

export const AccountingIcon: React.FC<IconProps> = ({ className = "w-8 h-8" }) => (
  <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="accountingGradient" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#059669" />
        <stop offset="50%" stopColor="#10B981" />
        <stop offset="100%" stopColor="#34D399" />
      </linearGradient>
    </defs>
    
    <rect x="8" y="12" width="48" height="40" rx="4" fill="url(#accountingGradient)"/>
    <rect x="12" y="20" width="40" height="2" fill="white" opacity="0.8"/>
    <rect x="12" y="28" width="16" height="2" fill="white" opacity="0.6"/>
    <rect x="32" y="28" width="12" height="2" fill="white" opacity="0.6"/>
    <rect x="12" y="36" width="20" height="2" fill="white" opacity="0.6"/>
    <rect x="36" y="36" width="16" height="2" fill="white" opacity="0.6"/>
    <text x="32" y="16" textAnchor="middle" fill="white" fontSize="8" fontWeight="bold">$</text>
  </svg>
);

export const WellnessIcon: React.FC<IconProps> = ({ className = "w-8 h-8" }) => (
  <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="wellnessGradient" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#22C55E" />
        <stop offset="50%" stopColor="#16A34A" />
        <stop offset="100%" stopColor="#15803D" />
      </linearGradient>
    </defs>
    
    <circle cx="32" cy="32" r="28" fill="url(#wellnessGradient)"/>
    <path d="M32 20 C28 16, 20 16, 20 26 C20 36, 32 48, 32 48 S44 36, 44 26 C44 16, 36 16, 32 20 Z" 
          fill="white" opacity="0.95"/>
    <circle cx="26" cy="24" r="2" fill="url(#wellnessGradient)" opacity="0.5"/>
    <circle cx="38" cy="24" r="2" fill="url(#wellnessGradient)" opacity="0.5"/>
  </svg>
);

export const MotivationIcon: React.FC<IconProps> = ({ className = "w-8 h-8" }) => (
  <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="motivationGradient" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#8B5CF6" />
        <stop offset="50%" stopColor="#A855F7" />
        <stop offset="100%" stopColor="#C084FC" />
      </linearGradient>
    </defs>
    
    <rect x="8" y="8" width="48" height="48" rx="12" fill="url(#motivationGradient)"/>
    <path d="M20 32 L28 24 L36 32 L44 24" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" opacity="0.9"/>
    <circle cx="20" cy="32" r="2" fill="white"/>
    <circle cx="28" cy="24" r="2" fill="white"/>
    <circle cx="36" cy="32" r="2" fill="white"/>
    <circle cx="44" cy="24" r="2" fill="white"/>
    <path d="M16 44 L48 44" stroke="white" strokeWidth="2" strokeLinecap="round" opacity="0.6"/>
    <path d="M16 40 L48 40" stroke="white" strokeWidth="1" strokeLinecap="round" opacity="0.4"/>
  </svg>
);

export const PlatformCustomizerIcon: React.FC<IconProps> = ({ className = "w-8 h-8" }) => (
  <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="customizerGradient" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#8B5CF6" />
        <stop offset="50%" stopColor="#A855F7" />
        <stop offset="100%" stopColor="#C084FC" />
      </linearGradient>
    </defs>
    
    <rect x="8" y="8" width="48" height="48" rx="12" fill="url(#customizerGradient)"/>
    
    {/* Palette shape */}
    <path d="M18 24 C18 20, 20 18, 24 18 L40 18 C44 18, 46 20, 46 24 L46 30 C46 34, 44 36, 40 36 L34 36 L30 40 L26 36 L24 36 C20 36, 18 34, 18 30 Z" 
          fill="white" opacity="0.9" />
    
    {/* Color dots */}
    <circle cx="26" cy="26" r="2" fill="#EF4444"/>
    <circle cx="32" cy="22" r="2" fill="#3B82F6"/>
    <circle cx="38" cy="26" r="2" fill="#10B981"/>
    <circle cx="30" cy="30" r="2" fill="#F59E0B"/>
    
    {/* Brush */}
    <g transform="translate(42, 12) rotate(45)">
      <rect x="0" y="0" width="1.5" height="12" fill="white" opacity="0.8" />
      <circle cx="0.75" cy="-1" r="1.5" fill="#FFD93D" opacity="0.9" />
    </g>
    
    {/* Magic sparkles */}
    <circle cx="50" cy="18" r="0.5" fill="white" opacity="0.8" />
    <circle cx="46" cy="14" r="0.5" fill="white" opacity="0.6" />
    <circle cx="52" cy="22" r="0.5" fill="white" opacity="0.7" />
  </svg>
);