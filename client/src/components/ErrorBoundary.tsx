import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';
import { Button } from './ui/button';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      error,
      errorInfo: null
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    this.setState({
      error,
      errorInfo
    });

    // Log error to console in development
    if (process.env.NODE_ENV === 'development') {
      console.error('Error caught by boundary:', error, errorInfo);
    }

    // In production, you might want to send this to an error reporting service
    // Example: sendErrorToService(error, errorInfo);
  }

  private handleRetry = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null
    });
  };

  private handleGoHome = () => {
    window.location.href = '/dashboard';
  };

  private getErrorMessage(error: Error | null): string {
    if (!error) return 'An unexpected error occurred';

    // Check for common error patterns
    if (error.message.includes('ChunkLoadError') || error.message.includes('Loading chunk')) {
      return 'Failed to load application resources. This usually happens after an update.';
    }

    if (error.message.includes('NetworkError') || error.message.includes('fetch')) {
      return 'Network connection error. Please check your internet connection.';
    }

    if (error.message.includes('401') || error.message.includes('Unauthorized')) {
      return 'Your session has expired. Please log in again.';
    }

    if (error.message.includes('403') || error.message.includes('Forbidden')) {
      return 'You do not have permission to access this resource.';
    }

    if (error.message.includes('404') || error.message.includes('Not Found')) {
      return 'The requested page or resource could not be found.';
    }

    if (error.message.includes('500') || error.message.includes('Server Error')) {
      return 'The server is experiencing issues. Please try again later.';
    }

    // For other errors, show a generic message (don't expose technical details)
    return 'Something went wrong. Please try again or contact support if the issue persists.';
  }

  private getErrorSuggestion(error: Error | null): string {
    if (!error) return '';

    if (error.message.includes('ChunkLoadError') || error.message.includes('Loading chunk')) {
      return 'Try refreshing the page or clearing your browser cache.';
    }

    if (error.message.includes('NetworkError') || error.message.includes('fetch')) {
      return 'Check your internet connection and try again.';
    }

    if (error.message.includes('401') || error.message.includes('Unauthorized')) {
      return 'Click "Go to Login" to sign in again.';
    }

    return 'Try refreshing the page or go back to the dashboard.';
  }

  public render() {
    if (this.state.hasError) {
      // Custom fallback if provided
      if (this.props.fallback) {
        return this.props.fallback;
      }

      const errorMessage = this.getErrorMessage(this.state.error);
      const errorSuggestion = this.getErrorSuggestion(this.state.error);
      const isAuthError = this.state.error?.message.includes('401') || this.state.error?.message.includes('Unauthorized');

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
                Oops! Something went wrong
              </h1>
              
              <p className="text-gray-300 mb-2">
                {errorMessage}
              </p>
              
              {errorSuggestion && (
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
                  {errorSuggestion}
                </p>
              )}
              
              <div className="space-y-3">
                {isAuthError ? (
                  <Button 
                    onClick={() => window.location.href = '/'}
                    className="w-full"
                  >
                    <Home className="w-4 h-4 mr-2" />
                    Go to Login
                  </Button>
                ) : (
                  <>
                    <Button 
                      onClick={this.handleRetry}
                      className="w-full"
                    >
                      <RefreshCw className="w-4 h-4 mr-2" />
                      Try Again
                    </Button>
                    
                    <Button 
                      variant="outline"
                      onClick={this.handleGoHome}
                      className="w-full"
                    >
                      <Home className="w-4 h-4 mr-2" />
                      Go to Dashboard
                    </Button>
                  </>
                )}
              </div>

              {process.env.NODE_ENV === 'development' && this.state.error && (
                <details className="mt-6 text-left">
                  <summary className="text-sm text-gray-500 dark:text-gray-400 cursor-pointer">
                    Technical Details (Development Only)
                  </summary>
                  <div className="mt-2 p-3 bg-gray-700 rounded text-xs font-mono text-gray-300 overflow-auto max-h-40">
                    <div className="mb-2">
                      <strong>Error:</strong> {this.state.error.message}
                    </div>
                    {this.state.errorInfo && (
                      <div>
                        <strong>Component Stack:</strong>
                        <pre className="whitespace-pre-wrap">
                          {this.state.errorInfo.componentStack}
                        </pre>
                      </div>
                    )}
                  </div>
                </details>
              )}
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;