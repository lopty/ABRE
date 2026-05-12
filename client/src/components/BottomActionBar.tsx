import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { 
  Zap, 
  HeartHandshake, 
  Clock, 
  GraduationCap,
  Target,
  Sparkles,
  Share2,
  ChevronUp,
  X
} from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import MeditationKit from './wellness/MeditationKit';
import WellnessTracker from './wellness/WellnessTracker';
import BreakReminder from './wellness/BreakReminder';
import MicroLearning from './wellness/MicroLearning';
import FocusTools from './wellness/FocusTools';
import InspirationHub from './wellness/InspirationHub';
import ToolsMarketplace from './marketplace/ToolsMarketplace';

interface QuickAction {
  id: string;
  label: string;
  icon: React.ComponentType<any>;
  href?: string;
  onClick?: () => void;
  roles?: string[];
}

const BottomActionBar: React.FC = () => {
  const location = useLocation();
  const [activeKit, setActiveKit] = useState<string | null>(null);
  const [marketplaceOpen, setMarketplaceOpen] = useState(false);

  return (
    <div className="hidden md:block">
      {/* Direct Marketplace Button */}
      <div className="fixed bottom-4 left-20 lg:left-72 z-50">
        <button
          onClick={() => setMarketplaceOpen(true)}
          className="w-12 h-12 bg-white/95 dark:bg-[rgba(44,62,80,0.98)] backdrop-blur-lg rounded-full border border-gray-200/50 dark:border-gray-600/30 shadow-lg hover:shadow-xl transition-all duration-300 flex items-center justify-center group"
          title="Tools Marketplace"
          data-testid="marketplace-button"
        >
          <ChevronUp className="w-5 h-5 text-gray-300 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors" />
        </button>
      </div>

      {/* Marketplace Modal */}
      <ToolsMarketplace
        isOpen={marketplaceOpen}
        onClose={() => setMarketplaceOpen(false)}
        onToolSelect={() => {}}
      />

      {/* Individual Wellness Tool Modals */}
      <MeditationKit 
        isOpen={activeKit === 'meditation'} 
        onClose={() => setActiveKit(null)} 
      />
      <WellnessTracker 
        isOpen={activeKit === 'wellness'} 
        onClose={() => setActiveKit(null)} 
      />
      <BreakReminder 
        isOpen={activeKit === 'break'} 
        onClose={() => setActiveKit(null)} 
      />
      <MicroLearning 
        isOpen={activeKit === 'learning'} 
        onClose={() => setActiveKit(null)} 
      />
      <FocusTools 
        isOpen={activeKit === 'focus'} 
        onClose={() => setActiveKit(null)} 
      />
      <InspirationHub 
        isOpen={activeKit === 'inspiration'} 
        onClose={() => setActiveKit(null)} 
      />
    </div>
  );
};

export default BottomActionBar;