import React, { useState } from 'react';
import { Button } from './ui/button';
import { Download, ExternalLink, Monitor } from 'lucide-react';
import { createDesktopShortcut, downloadShortcut } from '../utils/createDesktopShortcut';

interface DirectDownloadButtonProps {
  className?: string;
  size?: "sm" | "lg" | "default";
}

const DirectDownloadButton: React.FC<DirectDownloadButtonProps> = ({ className, size = "lg" }) => {
  const [isDownloading, setIsDownloading] = useState(false);

  const handleDirectDownload = async () => {
    setIsDownloading(true);
    
    try {
      // Create platform-specific desktop shortcut
      const shortcut = createDesktopShortcut(
        'Team-IT Dashboard',
        `${window.location.origin}/dashboard`,
        `${window.location.origin}/team-it-icon.png`
      );
      
      const instructions = downloadShortcut(shortcut);
      
      // Show success message with platform-specific instructions
      setTimeout(() => {
        alert(`✓ Desktop shortcut downloaded!

${instructions}`);
      }, 500);
      
    } catch (error) {
      console.error('Download failed:', error);
      
      // Fallback: Create generic setup guide
      const fallback = createDesktopShortcut(
        'Team-IT Dashboard',
        `${window.location.origin}/dashboard`,
        `${window.location.origin}/team-it-icon.png`
      );
      
      try {
        const instructions = downloadShortcut(fallback);
        alert(`Download completed!\n\n${instructions}`);
      } catch (secondError) {
        alert(`Unable to download automatically. Please bookmark this URL for easy access:\n\n${window.location.origin}/dashboard`);
      }
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <Button
      onClick={handleDirectDownload}
      disabled={isDownloading}
      size={size}
      className={className}
    >
      {isDownloading ? (
        <>
          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
          Downloading...
        </>
      ) : (
        <>
          <Monitor className="h-5 w-5 mr-2" />
          Download Desktop App
        </>
      )}
    </Button>
  );
};

export default DirectDownloadButton;