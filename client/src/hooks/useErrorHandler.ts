import { useCallback } from 'react';
import { useToast } from './use-toast';

export const useErrorHandler = () => {
  const { toast } = useToast();

  const handleError = useCallback((error: any, context?: string) => {
    console.error(`Error${context ? ` in ${context}` : ''}:`, error);

    let title = 'Error';
    let message = 'An unexpected error occurred';

    // Handle different error types
    if (typeof error === 'string') {
      message = error;
    } else if (error?.message) {
      const errorMessage = error.message;
      
      // Check for specific error patterns
      if (errorMessage.includes('401') || errorMessage.includes('Unauthorized')) {
        title = 'Authentication Failed';
        message = 'Your session has expired. Please log in again.';
      } else if (errorMessage.includes('403') || errorMessage.includes('Forbidden')) {
        title = 'Access Denied';
        message = 'You do not have permission to perform this action.';
      } else if (errorMessage.includes('404') || errorMessage.includes('Not Found')) {
        title = 'Not Found';
        message = 'The requested resource could not be found.';
      } else if (errorMessage.includes('409') || errorMessage.includes('Conflict')) {
        title = 'Conflict';
        message = errorMessage.includes('email') 
          ? 'An account with this email already exists.' 
          : 'This action conflicts with existing data.';
      } else if (errorMessage.includes('422') || errorMessage.includes('Validation')) {
        title = 'Validation Error';
        message = 'Please check your input and try again.';
      } else if (errorMessage.includes('429') || errorMessage.includes('Too Many')) {
        title = 'Too Many Requests';
        message = 'Please wait a moment before trying again.';
      } else if (errorMessage.includes('500') || errorMessage.includes('Server Error')) {
        title = 'Server Error';
        message = 'The server is experiencing issues. Please try again later.';
      } else if (errorMessage.includes('Network') || errorMessage.includes('fetch')) {
        title = 'Connection Error';
        message = 'Please check your internet connection and try again.';
      } else {
        // Extract clean message without status codes
        message = errorMessage.replace(/^\d+:\s*/, '');
      }
    }

    // Show toast notification
    toast({
      title,
      description: message,
      variant: "destructive",
    });

    return { title, message };
  }, [toast]);

  const handleSuccess = useCallback((message: string) => {
    toast({
      title: "Success",
      description: message,
    });
  }, [toast]);

  return {
    handleError,
    handleSuccess
  };
};

export default useErrorHandler;