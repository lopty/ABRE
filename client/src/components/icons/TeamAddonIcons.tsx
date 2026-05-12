import React from 'react';
import dailyInspirationIcon from '@assets/daily inspiration-min_1754477337140.png';
import pulseIcon from '@assets/pulse-min_1754477337141.png';
import shoutoutIcon from '@assets/shoutout-min_1754477337142.png';
import journalIcon from '@assets/journal-min_1754477337141.png';
import customizerIcon from '@assets/sustomizer-min_1754477337141.png';
import crmIcon from '@assets/8020943-min_1755357621498.png';

export const DailyInspirationIcon = () => (
  <img src={dailyInspirationIcon} alt="Daily Inspiration" className="w-12 h-12 drop-shadow-lg" />
);

export const PulseTrackerIcon = () => (
  <img src={pulseIcon} alt="Pulse Tracker" className="w-12 h-12 drop-shadow-lg" />
);

export const ShoutoutIcon = () => (
  <img src={shoutoutIcon} alt="Unified Shoutouts" className="w-12 h-12 drop-shadow-lg" />
);

export const JournalIcon = () => (
  <img src={journalIcon} alt="Team Journal" className="w-12 h-12 drop-shadow-lg" />
);

export const CustomizerIcon = () => (
  <img src={customizerIcon} alt="Platform Customizer" className="w-12 h-12 drop-shadow-lg" />
);

// CRM Icon component - Using user's custom uploaded icon
export const CRMIcon = () => (
  <img src={crmIcon} alt="CRM Management Suite" className="w-12 h-12 drop-shadow-lg" />
);

// Legacy exports for backward compatibility
export const TeamPulseTrackerIcon = PulseTrackerIcon;
export const TeamShoutoutsIcon = ShoutoutIcon;
// export const TeamJournalIconWindows = JournalIcon; // Removed - Team Journal addon deleted
export const TeamAnniversariesIcon = ShoutoutIcon;

export default {
  DailyInspirationIcon,
  PulseTrackerIcon,
  ShoutoutIcon,
  JournalIcon,
  CustomizerIcon,
  CRMIcon,
  TeamPulseTrackerIcon,
  TeamShoutoutsIcon,
  // TeamJournalIconWindows, // Removed - Team Journal addon deleted
  TeamAnniversariesIcon
};