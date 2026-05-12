import React from 'react';
import { Alert, AlertDescription } from './ui/alert';
import { Info } from 'lucide-react';

const DevPWANote = () => {
  // Only show in development AND on localhost/replit domains
  const isDev = import.meta.env.DEV;
  const isDevDomain = window.location.hostname.includes('localhost') || 
                      window.location.hostname.includes('replit') ||
                      window.location.hostname.includes('127.0.0.1');
  
  if (!isDev || !isDevDomain) return null;

  return (
    <Alert className="mb-6 border-amber-200 bg-amber-900/20">
      <Info className="h-4 w-4 text-amber-600" />
      <AlertDescription className="text-amber-800 dark:text-amber-200">
        <strong>Development Note:</strong> PWA installation works best on production domains with HTTPS. 
        For full testing, deploy to albaselrealestate.ae first. Chrome may not show install prompts in development environments.
      </AlertDescription>
    </Alert>
  );
};

export default DevPWANote;