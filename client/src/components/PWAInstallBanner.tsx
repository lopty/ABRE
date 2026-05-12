import React, { useState, useEffect } from 'react';
import { X, Download, Monitor, Smartphone } from 'lucide-react';
import { Button } from './ui/button';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

const PWAInstallBanner: React.FC = () => {
  const [showBanner, setShowBanner] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    // Check if user has already dismissed the banner
    const bannerDismissed = localStorage.getItem('pwaInstallBannerDismissed') === 'true';
    
    // Check if app is already installed
    const isStandalone = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
    const isIOSInstalled = (navigator as any).standalone === true;
    
    if (isStandalone || isIOSInstalled) {
      setIsInstalled(true);
      return;
    }

    // Don't show on mobile initially - focus on desktop PWA experience
    const isMobile = window.innerWidth <= 768 || /Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      
      // Show banner if not dismissed and not on mobile
      if (!bannerDismissed && !isMobile) {
        setShowBanner(true);
      }
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setShowBanner(false);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    // For browsers that don't support beforeinstallprompt, show after a delay
    if (!bannerDismissed && !isMobile) {
      const timer = setTimeout(() => {
        if (!deferredPrompt && !isStandalone && !isIOSInstalled) {
          // Only show on supported browsers
          const isSupported = /Chrome|Edge/.test(navigator.userAgent) && !isIOSInstalled;
          if (isSupported) {
            setShowBanner(true);
          }
        }
      }, 8000); // Show after 8 seconds

      return () => {
        clearTimeout(timer);
        window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
        window.removeEventListener('appinstalled', handleAppInstalled);
      };
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, [deferredPrompt]);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      
      if (outcome === 'accepted') {
        console.log('User accepted the install prompt');
      }
      
      setDeferredPrompt(null);
      setShowBanner(false);
    } else {
      // Redirect to download page for manual instructions
      window.location.href = '/download-app';
    }
  };

  const handleDismiss = () => {
    setShowBanner(false);
    localStorage.setItem('pwaInstallBannerDismissed', 'true');
  };

  if (!showBanner || isInstalled) {
    return null;
  }

  return (
    <div className="fixed top-0 left-0 right-0 bg-gradient-to-r from-purple-600 to-blue-600 text-white shadow-lg z-50 border-b border-purple-400/20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="bg-white/15 p-2 rounded-lg backdrop-blur-sm">
              <Monitor className="h-5 w-5 text-purple-100" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-semibold text-white mb-1">
                Get the Team-IT Desktop App
              </h3>
              <p className="text-xs text-purple-100 leading-relaxed">
                Install our desktop app for a cleaner interface, faster performance, and offline access. 
                No browser clutter - just pure productivity.
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-2 flex-shrink-0">
            <Button
              onClick={handleInstallClick}
              size="sm"
              className="bg-white text-purple-600 hover:bg-gray-800 font-medium px-4 py-2 text-xs h-8"
            >
              <Download className="h-3 w-3 mr-1.5" />
              Install App
            </Button>
            <button
              onClick={handleDismiss}
              className="p-1.5 hover:bg-white/15 rounded-md transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-white/30"
              aria-label="Dismiss install banner"
            >
              <X className="h-4 w-4 text-purple-100" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PWAInstallBanner;