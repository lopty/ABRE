import React from 'react';

interface IconProps {
  className?: string;
}

// Pulse Tracker Icon - Heart with pulse waves
export const PulseTrackerIcon: React.FC<IconProps> = ({ className }) => (
  <svg className={`${className} text-green-500`} fill="currentColor" viewBox="0 0 24 24">
    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
    {/* Pulse effect */}
    <circle cx="12" cy="10" r="2" fill="currentColor" opacity="0.6">
      <animate attributeName="r" values="2;6;2" dur="2s" repeatCount="indefinite"/>
      <animate attributeName="opacity" values="0.6;0;0.6" dur="2s" repeatCount="indefinite"/>
    </circle>
  </svg>
);

// Shoutouts Icon - Trophy with sparkles
export const ShoutoutsIcon: React.FC<IconProps> = ({ className }) => (
  <svg className={`${className} text-amber-500`} fill="currentColor" viewBox="0 0 24 24">
    <path d="M7 4V2C7 1.45 7.45 1 8 1H16C16.55 1 17 1.45 17 2V4H20C20.55 4 21 4.45 21 5S20.55 6 20 6H19V11C19 13.76 16.76 16 14 16H13V19H15C15.55 19 16 19.45 16 20S15.55 21 15 21H9C8.45 21 8 20.55 8 20S8.45 19 9 19H11V16H10C7.24 16 5 13.76 5 11V6H4C3.45 6 3 5.55 3 5S3.45 4 4 4H7ZM9 3V4H15V3H9ZM7 6V11C7 12.66 8.34 14 10 14H14C15.66 14 17 12.66 17 11V6H7Z"/>
    {/* Sparkle animations */}
    <circle cx="19" cy="8" r="1" fill="currentColor" opacity="0.8">
      <animate attributeName="opacity" values="0.8;0.2;0.8" dur="1.5s" repeatCount="indefinite"/>
    </circle>
    <circle cx="5" cy="9" r="0.8" fill="currentColor" opacity="0.6">
      <animate attributeName="opacity" values="0.6;0.1;0.6" dur="2s" repeatCount="indefinite"/>
    </circle>
  </svg>
);

// Team Journal Icon - Document with pen
export const TeamJournalIcon: React.FC<IconProps> = ({ className }) => (
  <svg className={`${className} text-blue-500`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
    {/* Writing indicator */}
    <circle cx="16" cy="8" r="1" fill="currentColor">
      <animate attributeName="r" values="1;1.5;1" dur="2s" repeatCount="indefinite"/>
    </circle>
  </svg>
);

// Celebrations Icon
export const CelebrationsIcon: React.FC<IconProps> = ({ className }) => (
  <div className={`${className} bg-gradient-to-br from-pink-400 to-pink-600 rounded-2xl flex items-center justify-center relative overflow-hidden`}>
    {/* Confetti */}
    <div className="absolute inset-0">
      <div className="absolute top-1 left-1 w-1 h-2 bg-yellow-300 rounded transform rotate-12"></div>
      <div className="absolute top-2 right-2 w-2 h-1 bg-blue-300 rounded transform -rotate-12"></div>
      <div className="absolute bottom-2 left-2 w-1 h-2 bg-green-300 rounded transform rotate-45"></div>
      <div className="absolute bottom-1 right-1 w-2 h-1 bg-purple-300 rounded transform -rotate-45"></div>
    </div>
    {/* Cake/Gift */}
    <svg className="w-8 h-8 text-white" fill="currentColor" viewBox="0 0 24 24">
      <path d="M12 6c1.11 0 2-.9 2-2 0-.38-.1-.73-.29-1.03L12 1l-1.71 1.97c-.19.3-.29.65-.29 1.03 0 1.1.89 2 2 2zm4.5 3.5c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5.67 1.5 1.5 1.5 1.5-.67 1.5-1.5zm-9 0C7.5 8.67 6.83 8 6 8s-1.5.67-1.5 1.5S5.17 11 6 11s1.5-.67 1.5-1.5zM12 2C9.24 2 7 4.24 7 7h10c0-2.76-2.24-5-5-5z"/>
      <path d="M5 15.5c0 .83.67 1.5 1.5 1.5h11c.83 0 1.5-.67 1.5-1.5V11H5v4.5z"/>
    </svg>
  </div>
);

// Daily Inspiration Icon - Lightbulb with rays
export const DailyInspirationIcon: React.FC<IconProps> = ({ className }) => (
  <svg className={`${className} text-orange-500`} fill="currentColor" viewBox="0 0 24 24">
    <path d="M9 21c0 .5.4 1 1 1h4c.6 0 1-.5 1-1v-1H9v1zm3-19C8.1 2 5 5.1 5 9c0 2.4 1.2 4.5 3 5.7V17c0 .5.4 1 1 1h6c.6 0 1-.5 1-1v-2.3c1.8-1.3 3-3.4 3-5.7 0-3.9-3.1-7-7-7z"/>
    {/* Inspiration rays */}
    <g opacity="0.6">
      <line x1="12" y1="1" x2="12" y2="3" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <animate attributeName="opacity" values="0.6;1;0.6" dur="2s" repeatCount="indefinite"/>
      </line>
      <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <animate attributeName="opacity" values="0.6;1;0.6" dur="2s" begin="0.3s" repeatCount="indefinite"/>
      </line>
      <line x1="1" y1="12" x2="3" y2="12" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <animate attributeName="opacity" values="0.6;1;0.6" dur="2s" begin="0.6s" repeatCount="indefinite"/>
      </line>
      <line x1="19.78" y1="4.22" x2="18.36" y2="5.64" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <animate attributeName="opacity" values="0.6;1;0.6" dur="2s" begin="0.9s" repeatCount="indefinite"/>
      </line>
      <line x1="21" y1="12" x2="23" y2="12" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <animate attributeName="opacity" values="0.6;1;0.6" dur="2s" begin="1.2s" repeatCount="indefinite"/>
      </line>
    </g>
  </svg>
);

// Platform Customizer Icon - Palette with brush
export const PlatformCustomizerIcon: React.FC<IconProps> = ({ className }) => (
  <svg className={`${className} text-purple-500`} fill="currentColor" viewBox="0 0 24 24">
    <path d="M12 3c-4.97 0-9 4.03-9 9 0 4.97 4.03 9 9 9a1.5 1.5 0 001.5-1.5c0-.39-.15-.74-.39-1.01-.23-.26-.38-.61-.38-.99a1.5 1.5 0 011.5-1.5H16c2.76 0 5-2.24 5-5 0-4.42-4.03-8-9-8z"/>
    <circle cx="6.5" cy="11.5" r="1.5" fill="#ef4444"/>
    <circle cx="9.5" cy="7.5" r="1.5" fill="#22c55e"/>
    <circle cx="14.5" cy="7.5" r="1.5" fill="#3b82f6"/>
    <circle cx="17.5" cy="11.5" r="1.5" fill="#eab308"/>
    {/* Brush stroke animation */}
    <path d="M18 14l2 2-4 4-2-2z" fill="currentColor" opacity="0.7">
      <animateTransform attributeName="transform" type="rotate" values="0 18 16;15 18 16;0 18 16" dur="3s" repeatCount="indefinite"/>
    </path>
  </svg>
);