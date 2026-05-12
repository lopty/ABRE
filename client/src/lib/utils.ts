import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

const errorMessageMap: { [key: string]: string } = {
  'network error': 'Unable to connect. Please check your internet connection.',
  'failed to fetch': 'Unable to connect to the server. Please try again.',
  'unauthorized': 'Your session has expired. Please log in again.',
  '401': 'Your session has expired. Please log in again.',
  '403': 'You don\'t have permission to perform this action.',
  '404': 'The requested resource was not found.',
  '429': 'Too many requests. Please wait a moment and try again.',
  '500': 'Something went wrong on our end. Please try again later.',
  '502': 'The server is temporarily unavailable. Please try again.',
  '503': 'The service is temporarily unavailable. Please try again later.',
  'validation error': 'Please check your input and try again.',
  'invalid email': 'Please enter a valid email address.',
  'invalid password': 'Password must be at least 8 characters long.',
  'email already exists': 'An account with this email already exists.',
  'user not found': 'No account found with these credentials.',
  'incorrect password': 'The password you entered is incorrect.',
  'token expired': 'Your session has expired. Please log in again.',
  'connection refused': 'Unable to connect to the server.',
  'timeout': 'The request took too long. Please try again.',
};

export function getFriendlyErrorMessage(error: unknown): string {
  let errorMessage = '';
  
  if (error instanceof Error) {
    errorMessage = error.message.toLowerCase();
  } else if (typeof error === 'string') {
    errorMessage = error.toLowerCase();
  } else if (error && typeof error === 'object' && 'message' in error) {
    errorMessage = String((error as any).message).toLowerCase();
  }

  for (const [key, friendlyMessage] of Object.entries(errorMessageMap)) {
    if (errorMessage.includes(key.toLowerCase())) {
      return friendlyMessage;
    }
  }

  if (errorMessage.includes('sql') || errorMessage.includes('database') || 
      errorMessage.includes('syntax') || errorMessage.includes('undefined') ||
      errorMessage.includes('null') || errorMessage.includes('typeerror')) {
    return 'Something went wrong. Please try again or contact support.';
  }

  if (errorMessage.length > 100 || errorMessage.includes('at ') || errorMessage.includes('error:')) {
    return 'An unexpected error occurred. Please try again.';
  }

  return errorMessage.charAt(0).toUpperCase() + errorMessage.slice(1) || 'An error occurred. Please try again.';
}

export function getFriendlySuccessMessage(action: string): string {
  const successMessages: { [key: string]: string } = {
    'create': 'Successfully created!',
    'update': 'Changes saved successfully.',
    'delete': 'Successfully removed.',
    'save': 'Saved successfully.',
    'submit': 'Submitted successfully.',
    'send': 'Sent successfully.',
    'login': 'Welcome back!',
    'register': 'Account created successfully!',
    'logout': 'See you soon!',
    'upload': 'Uploaded successfully.',
    'download': 'Download started.',
    'approve': 'Approved successfully.',
    'reject': 'Rejected.',
    'complete': 'Completed successfully.',
    'assign': 'Assigned successfully.',
  };

  const lowerAction = action.toLowerCase();
  for (const [key, message] of Object.entries(successMessages)) {
    if (lowerAction.includes(key)) {
      return message;
    }
  }

  return 'Operation completed successfully.';
}