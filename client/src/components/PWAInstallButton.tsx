import React, { useState, useEffect } from 'react';
import { Button } from './ui/button';
import { Download, Monitor, CheckCircle, AlertCircle } from 'lucide-react';
import { Alert, AlertDescription } from './ui/alert';
import PWAInstructions from './PWAInstructions';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

interface PWAInstallButtonProps {
  className?: string;
  size?: "sm" | "lg" | "default";
  variant?: "default" | "outline" | "secondary";
}

const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ 
  className, 
  size = "lg", 
  variant = "default" 
}) => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isInstalling, setIsInstalling] = useState(false);
  const [installError, setInstallError] = useState<string | null>(null);
  const [showInstructions, setShowInstructions] = useState(false);

  useEffect(() => {
    // Check if app is already installed
    const checkInstalled = () => {
      const isStandalone = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
      const isIOSStandalone = (navigator as any).standalone === true;
      setIsInstalled(isStandalone || isIOSStandalone);
    };

    checkInstalled();
    window.addEventListener('resize', checkInstalled);

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setInstallError(null);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setIsInstalling(false);
      setInstallError(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    // Force trigger install criteria check
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.ready.then(() => {
        // Service worker is ready, PWA criteria should be met
        console.log('Service Worker ready, PWA installable');
      });
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('resize', checkInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) {
      // Show browser-specific manual installation instructions
      setShowInstructions(true);
      return;
    }

    setIsInstalling(true);
    setInstallError(null);

    try {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      
      if (outcome === 'accepted') {
        console.log('User accepted PWA installation');
        // App will be installed, handleAppInstalled will be called
      } else {
        setInstallError('Installation was cancelled. You can try again or use manual installation.');
        setShowInstructions(true);
      }
      
      setDeferredPrompt(null);
    } catch (error) {
      console.error('PWA installation failed:', error);
      setInstallError('Installation failed. Your browser may not support PWA installation.');
      setShowInstructions(true);
    } finally {
      setIsInstalling(false);
    }
  };



  if (isInstalled) {
    return (
      <div className="flex items-center gap-2 text-green-600 dark:text-green-400">
        <CheckCircle className="h-5 w-5" />
        <span className="text-sm font-medium">App Installed Successfully!</span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Button
        onClick={handleInstall}
        disabled={isInstalling}
        size={size}
        variant={variant}
        className={className}
      >
        {isInstalling ? (
          <>
            <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin mr-2" />
            Installing...
          </>
        ) : (
          <>
            <Monitor className="h-4 w-4 mr-2" />
            Install Desktop App
          </>
        )}
      </Button>

      {installError && (
        <Alert className="border-orange-200 bg-orange-900/20">
          <AlertCircle className="h-4 w-4 text-orange-600" />
          <AlertDescription className="text-orange-200">
            {installError}
          </AlertDescription>
        </Alert>
      )}

      <PWAInstructions 
        isOpen={showInstructions}
        onClose={() => setShowInstructions(false)}
      />
    </div>
  );
};

export default PWAInstallButton;