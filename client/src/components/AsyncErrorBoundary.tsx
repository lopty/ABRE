import React, { useState, useEffect, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from './ui/button';

interface AsyncErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
}

const AsyncErrorBoundary: React.FC<AsyncErrorBoundaryProps> = ({ children, fallback }) => {
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason;
      
      // Ignore benign development/environment errors that shouldn't break the UI
      const isBenignError = 
        // Vite HMR WebSocket errors (normal in Replit environment)
        reason?.message?.includes('WebSocket') ||
        reason?.message?.includes('wss://localhost') ||
        reason?.stack?.includes('@vite/client') ||
        // Module loading errors (can happen during HMR)
        reason?.message?.includes('does not provide an export') ||
        reason?.message?.includes('Failed to resolve module') ||
        reason?.message?.includes('dynamically imported module') ||
        // Third-party script loading failures
        reason?.message?.includes('Failed to load Stripe') ||
        reason?.message?.includes('Script error') ||
        // Network/fetch errors
        reason?.message?.includes('fetch') || 
        reason?.message?.includes('Network') ||
        reason?.message?.includes('Failed to fetch') ||
        reason?.name === 'TypeError' ||
        (typeof reason === 'string' && reason.includes('NetworkError')) ||
        reason?.message?.includes('Request failed with status') ||
        // Authentication errors (handled by auth context)
        reason?.message?.includes('Authentication expired');
      
      if (isBenignError) {
        console.warn('Global error handled to prevent navigation breaking:', reason?.message || reason);
        event.preventDefault();
        return;
      }
      
      console.error('Unhandled promise rejection:', event.reason);
      
      // Only set error for critical application errors that actually break functionality
      const friendlyError = new Error(
        'A critical error occurred. Please try refreshing the page.'
      );
      
      setError(friendlyError);
      
      // Prevent the browser's default handling
      event.preventDefault();
    };

    const handleError = (event: ErrorEvent) => {
      const error = event.error;
      
      // Ignore benign development/environment errors
      const isBenignError = 
        // Vite HMR errors
        error?.message?.includes('WebSocket') ||
        error?.stack?.includes('@vite/client') ||
        // Module loading errors (can happen during HMR)
        error?.message?.includes('does not provide an export') ||
        error?.message?.includes('Failed to resolve module') ||
        error?.message?.includes('dynamically imported module') ||
        // Third-party script failures
        error?.message?.includes('Failed to load Stripe') ||
        error?.message?.includes('Script error') ||
        // Network errors
        error?.message?.includes('fetch') || 
        error?.message?.includes('Network') ||
        error?.message?.includes('Failed to fetch') ||
        error?.message?.includes('Request failed with status');
      
      if (isBenignError) {
        console.warn('Global error handled to prevent navigation breaking:', error?.message || error);
        return;
      }
      
      console.error('Global error:', event.error);
      
      // Only set error for critical application errors
      const friendlyError = new Error(
        'An unexpected error occurred. Please try refreshing the page.'
      );
      
      setError(friendlyError);
    };

    // Listen for unhandled promise rejections and errors
    window.addEventListener('unhandledrejection', handleUnhandledRejection);
    window.addEventListener('error', handleError);

    return () => {
      window.removeEventListener('unhandledrejection', handleUnhandledRejection);
      window.removeEventListener('error', handleError);
    };
  }, []);

  const handleRetry = () => {
    setError(null);
    // Force a reload if necessary
    window.location.reload();
  };

  if (error) {
    if (fallback) {
      return <>{fallback}</>;
    }

    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center p-4">
        <div className="max-w-md w-full">
          <div className="bg-gray-800 rounded-lg shadow-lg p-8 text-center">
            <div className="flex justify-center mb-6">
              <div className="h-16 w-16 bg-red-900/20 rounded-full flex items-center justify-center">
                <AlertTriangle className="h-8 w-8 text-red-600 dark:text-red-400" />
              </div>
            </div>
            
            <h1 className="text-xl font-semibold text-white mb-3">
              Something went wrong
            </h1>
            
            <p className="text-gray-300 mb-6">
              {error.message}
            </p>
            
            <Button onClick={handleRetry} className="w-full">
              <RefreshCw className="w-4 h-4 mr-2" />
              Refresh Page
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};

export default AsyncErrorBoundary;