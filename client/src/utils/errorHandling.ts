// Comprehensive error handling utilities for Al Basel Group Platform
import { toast } from 'react-hot-toast';

export interface UserFriendlyError {
  title: string;
  message: string;
  action?: string;
}

// Convert raw API errors to user-friendly messages
export const getUserFriendlyError = (error: any): UserFriendlyError => {
  // Handle different error types
  if (typeof error === 'string') {
    return {
      title: 'Error',
      message: error
    };
  }
  
  if (error?.response?.status) {
    const status = error.response.status;
    const data = error.response.data;
    
    switch (status) {
      case 400:
        return {
          title: 'Invalid Request',
          message: data?.message || 'The information provided is invalid. Please check and try again.',
          action: 'Please verify your input and try again.'
        };
      case 401:
        return {
          title: 'Authentication Failed',
          message: 'Your session has expired. Please log in again.',
          action: 'You will be redirected to the login page.'
        };
      case 403:
        return {
          title: 'Access Denied',
          message: 'You do not have permission to perform this action.',
          action: 'Contact your administrator if you need access.'
        };
      case 404:
        return {
          title: 'Not Found',
          message: 'The requested resource could not be found.',
          action: 'Please check if the information still exists.'
        };
      case 409:
        return {
          title: 'Conflict',
          message: data?.message || 'This action conflicts with existing data.',
          action: 'Please refresh and try again.'
        };
      case 422:
        return {
          title: 'Validation Error',
          message: data?.message || 'The provided information is not valid.',
          action: 'Please check your input and try again.'
        };
      case 429:
        return {
          title: 'Too Many Requests',
          message: 'You have made too many requests. Please wait before trying again.',
          action: 'Please wait a few minutes and try again.'
        };
      case 500:
      case 502:
      case 503:
      case 504:
        return {
          title: 'Server Error',
          message: 'Our servers are experiencing issues. We\'re working to fix this.',
          action: 'Please try again in a few minutes.'
        };
      default:
        return {
          title: 'Unexpected Error',
          message: data?.message || 'Something unexpected happened.',
          action: 'Please try again or contact support if the issue persists.'
        };
    }
  }
  
  // Handle fetch/network errors
  if (error?.name === 'TypeError' && error?.message?.includes('fetch')) {
    return {
      title: 'Connection Error',
      message: 'Unable to connect to the server. Please check your internet connection.',
      action: 'Please check your internet connection and try again.'
    };
  }
  
  // Handle timeout errors
  if (error?.name === 'AbortError' || error?.message?.includes('timeout')) {
    return {
      title: 'Request Timeout',
      message: 'The request took too long to complete.',
      action: 'Please try again.'
    };
  }
  
  // Handle JSON parsing errors
  if (error?.name === 'SyntaxError' && error?.message?.includes('JSON')) {
    return {
      title: 'Data Error',
      message: 'Received invalid data from the server.',
      action: 'Please try again or contact support.'
    };
  }
  
  // Handle general errors with messages
  if (error?.message) {
    return {
      title: 'Error',
      message: error.message,
      action: 'Please try again.'
    };
  }
  
  // Fallback for unknown errors
  return {
    title: 'Unknown Error',
    message: 'An unexpected error occurred.',
    action: 'Please try again or contact support if the issue persists.'
  };
};

// Display user-friendly error toast
export const showErrorToast = (error: any, customMessage?: string) => {
  const friendlyError = getUserFriendlyError(error);
  
  toast.error(customMessage || friendlyError.message, {
    duration: 5000,
    position: 'top-right',
  });
  
  // Log the original error for debugging (only in development)
  if (process.env.NODE_ENV === 'development') {
    console.error('Original error:', error);
  }
};

// Display user-friendly success message
export const showSuccessToast = (message: string, duration: number = 3000) => {
  toast.success(message, {
    duration,
    position: 'top-right',
  });
};

// Handle API response errors consistently
export const handleApiError = async (response: Response) => {
  if (!response.ok) {
    let errorData;
    try {
      errorData = await response.json();
    } catch {
      // If response is not JSON, create a generic error
      errorData = { message: 'An error occurred while processing your request.' };
    }
    
    const error = new Error(errorData.message || 'Request failed');
    (error as any).response = {
      status: response.status,
      data: errorData
    };
    throw error;
  }
  return response;
};

// Retry mechanism for failed requests
export const retryWithBackoff = async <T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  baseDelay: number = 1000
): Promise<T> => {
  let lastError: any;
  
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      
      // Don't retry on client errors (4xx) except 429
      if (error?.response?.status >= 400 && error?.response?.status < 500 && error?.response?.status !== 429) {
        throw error;
      }
      
      // Don't retry on the last attempt
      if (attempt === maxRetries) {
        throw error;
      }
      
      // Wait before retrying with exponential backoff
      const delay = baseDelay * Math.pow(2, attempt);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  
  throw lastError;
};

// Validate form data and return user-friendly errors
export const validateFormData = (data: Record<string, any>, rules: Record<string, any>) => {
  const errors: Record<string, string> = {};
  
  for (const [field, rule] of Object.entries(rules)) {
    const value = data[field];
    
    if (rule.required && (!value || (typeof value === 'string' && !value.trim()))) {
      errors[field] = `${rule.label || field} is required.`;
      continue;
    }
    
    if (value && rule.minLength && value.length < rule.minLength) {
      errors[field] = `${rule.label || field} must be at least ${rule.minLength} characters.`;
    }
    
    if (value && rule.maxLength && value.length > rule.maxLength) {
      errors[field] = `${rule.label || field} must be no more than ${rule.maxLength} characters.`;
    }
    
    if (value && rule.pattern && !rule.pattern.test(value)) {
      errors[field] = rule.patternMessage || `${rule.label || field} format is invalid.`;
    }
    
    if (value && rule.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      errors[field] = `Please enter a valid email address.`;
    }
  }
  
  return errors;
};