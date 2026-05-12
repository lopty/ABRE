import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';
import { Button } from './ui/button';
import { X, Monitor, Smartphone } from 'lucide-react';

interface PWAInstructionsProps {
  isOpen: boolean;
  onClose: () => void;
}

const PWAInstructions: React.FC<PWAInstructionsProps> = ({ isOpen, onClose }) => {
  const getBrowserInstructions = () => {
    const userAgent = navigator.userAgent.toLowerCase();
    const isChrome = userAgent.includes('chrome') && !userAgent.includes('edge');
    const isEdge = userAgent.includes('edge');
    const isSafari = userAgent.includes('safari') && !userAgent.includes('chrome');
    const isFirefox = userAgent.includes('firefox');
    const isAndroid = userAgent.includes('android');
    const isIOS = /ipad|iphone|ipod/.test(userAgent);

    if (isAndroid && isChrome) {
      return {
        title: "Chrome for Android",
        steps: [
          "Tap the menu button (⋮) in the top-right corner",
          "Select 'Add to Home Screen'",
          "Confirm by tapping 'Add'",
          "Team-IT will appear on your home screen"
        ],
        icon: <Smartphone className="h-6 w-6 text-blue-500" />
      };
    } else if (isIOS && isSafari) {
      return {
        title: "Safari on iOS",
        steps: [
          "Tap the Share button (⬆️) at the bottom",
          "Scroll down and tap 'Add to Home Screen'",
          "Edit the name if desired, then tap 'Add'",
          "Team-IT will appear on your home screen"
        ],
        icon: <Smartphone className="h-6 w-6 text-gray-500" />
      };
    } else if (isChrome) {
      return {
        title: "Chrome Desktop",
        steps: [
          "Look for the install icon (⊕) in your address bar",
          "Or go to Chrome Menu → 'Install Team-IT Dashboard'",
          "Click 'Install' in the popup",
          "Team-IT will open as a desktop app"
        ],
        icon: <Monitor className="h-6 w-6 text-blue-500" />
      };
    } else if (isEdge) {
      return {
        title: "Microsoft Edge",
        steps: [
          "Look for the install icon (⊕) in your address bar",
          "Or go to Menu (⋯) → 'Apps' → 'Install this site as an app'",
          "Click 'Install' in the popup",
          "Team-IT will open as a desktop app"
        ],
        icon: <Monitor className="h-6 w-6 text-blue-600" />
      };
    } else if (isFirefox) {
      return {
        title: "Firefox",
        steps: [
          "Firefox doesn't support PWA installation",
          "Please bookmark this page for quick access",
          "Or use Chrome/Edge for the full PWA experience"
        ],
        icon: <Monitor className="h-6 w-6 text-orange-500" />
      };
    } else {
      return {
        title: "Install Team-IT Dashboard",
        steps: [
          "For PWA installation, please use Chrome, Edge, or Safari",
          "Look for install options in your browser's menu",
          "Check the address bar for an install icon",
          "Or bookmark this page for quick access"
        ],
        icon: <Monitor className="h-6 w-6 text-gray-500" />
      };
    }
  };

  const instructions = getBrowserInstructions();

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {instructions.icon}
            Install Team-IT Dashboard
          </DialogTitle>
          <DialogDescription>
            Follow these steps to install Team-IT as an app on your device:
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-4">
          <h4 className="font-medium text-white">
            {instructions.title}
          </h4>
          
          <ol className="space-y-2">
            {instructions.steps.map((step, index) => (
              <li key={index} className="flex items-start gap-3 text-sm text-gray-400">
                <span className="flex-shrink-0 w-6 h-6 bg-blue-900 text-blue-600 dark:text-blue-400 rounded-full flex items-center justify-center text-xs font-medium">
                  {index + 1}
                </span>
                {step}
              </li>
            ))}
          </ol>

          <div className="bg-gray-800 rounded-lg p-4 mt-6">
            <h5 className="font-medium text-white mb-2">
              Why install the app?
            </h5>
            <ul className="space-y-1 text-sm text-gray-400">
              <li>• Faster loading and better performance</li>
              <li>• Works offline</li>
              <li>• No browser tabs or address bar</li>
              <li>• Desktop notifications</li>
            </ul>
          </div>

          <Button 
            onClick={onClose} 
            className="w-full"
            variant="outline"
          >
            Got it, thanks!
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default PWAInstructions;