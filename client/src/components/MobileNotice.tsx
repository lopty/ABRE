import React, { useState, useEffect } from 'react';
import { Monitor, X } from 'lucide-react';

const MobileNotice: React.FC = () => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    // Check if user is on mobile device
    const isMobile = window.innerWidth <= 768 || /Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    
    // Check if notice was previously dismissed
    const wasDismissed = localStorage.getItem('mobileNoticeDismissed') === 'true';
    
    if (isMobile && !wasDismissed) {
      setIsVisible(true);
    }
  }, []);

  const handleDismiss = () => {
    setIsVisible(false);
    localStorage.setItem('mobileNoticeDismissed', 'true');
  };

  if (!isVisible) {
    return null;
  }

  return (
    <>
      {/* Top Banner Notice */}
      <div className="fixed top-0 left-0 right-0 bg-blue-600 text-white px-4 py-3 shadow-lg" style={{ zIndex: 10000 }}>
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3 flex-1">
            <Monitor className="h-5 w-5 flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium">
                💡 Team-IT works on mobile! For best experience, try desktop.
              </p>
            </div>
          </div>
          <button
            onClick={handleDismiss}
            className="ml-3 p-1 hover:bg-white/20 rounded transition-colors"
            aria-label="Dismiss notice"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>
      
      {/* Spacer to push content down */}
      <div className="h-16"></div>
    </>
  );
};

export default MobileNotice;