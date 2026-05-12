import React, { useState, useEffect } from 'react';
import { Monitor, X, Smartphone } from 'lucide-react';

const MobileAlert: React.FC = () => {
  const [isVisible, setIsVisible] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  useEffect(() => {
    // Check if user is on mobile device
    const isMobile = window.innerWidth <= 768 || /Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    
    // Check if alert was previously dismissed (stored in localStorage)
    const wasAlertDismissed = localStorage.getItem('mobileAlertDismissed') === 'true';
    
    console.log('Mobile Alert Check:', { isMobile, wasAlertDismissed, userAgent: navigator.userAgent });
    
    if (isMobile && !wasAlertDismissed) {
      setIsVisible(true);
      // Add padding to body to prevent content overlap
      document.body.style.paddingTop = '80px';
      console.log('Mobile Alert: Showing banner');
    }
  }, []);

  useEffect(() => {
    // Remove padding when component unmounts or alert is dismissed
    return () => {
      document.body.style.paddingTop = '0px';
    };
  }, []);

  const handleDismiss = () => {
    setIsVisible(false);
    setIsDismissed(true);
    localStorage.setItem('mobileAlertDismissed', 'true');
    // Remove body padding when dismissed
    document.body.style.paddingTop = '0px';
  };

  if (!isVisible || isDismissed) {
    return null;
  }

  return (
    <div 
      className="fixed top-0 left-0 right-0 bg-gradient-to-r from-blue-600 to-purple-600 text-white p-3 shadow-lg"
      style={{ zIndex: 9999 }}
    >
      <div className="flex items-center justify-between px-4 max-w-full">
        <div className="flex items-center space-x-2 flex-1 min-w-0">
          <div className="bg-white/20 p-1.5 rounded-lg flex-shrink-0">
            <Monitor className="h-4 w-4" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium">
              💡 Team-IT works great on mobile! For best experience, try desktop.
            </p>
            <p className="text-xs opacity-90">
              Tap ✕ to continue on mobile
            </p>
          </div>
        </div>
        
        <button
          onClick={handleDismiss}
          className="ml-2 p-1.5 hover:bg-white/20 rounded-lg transition-colors flex-shrink-0 border border-white/30"
          aria-label="Continue on mobile"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

export default MobileAlert;