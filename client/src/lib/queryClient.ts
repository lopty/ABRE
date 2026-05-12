import { QueryClient } from '@tanstack/react-query';

// Create a query client instance
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 5 * 60 * 1000, // 5 minutes
    },
  },
});

// API request function with proper authentication - supports both signatures
export const apiRequest = async (methodOrUrl: string, urlOrOptions?: string | RequestInit, data?: any): Promise<any> => {
  let url: string;
  let options: RequestInit;

  // Support both signatures: (url, options) and (method, url, data)
  if (typeof urlOrOptions === 'string') {
    // Called as apiRequest(method, url, data)
    const method = methodOrUrl;
    url = urlOrOptions;
    options = {
      method: method.toUpperCase(),
      ...(data && { body: JSON.stringify(data) }),
    };
  } else {
    // Called as apiRequest(url, options)
    url = methodOrUrl;
    options = urlOrOptions || {};
  }

  const token = localStorage.getItem('token');
  
  const headers: any = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const config: RequestInit = {
    method: 'GET',
    ...options,
    headers,
  };

  console.log('Making API request:', { url, method: config.method, headers, hasToken: !!token });

  const response = await fetch(url, config);

  console.log('API response:', { status: response.status, statusText: response.statusText });

  if (!response.ok) {
    let errorMessage = 'Request failed';
    
    try {
      const errorData = await response.json();
      errorMessage = errorData.message || errorData.error || 'Request failed';
    } catch {
      // If response is not JSON, use status-based messages
      switch (response.status) {
        case 400:
          errorMessage = 'Invalid request. Please check your input.';
          break;
        case 401:
          errorMessage = 'Session expired. Please log in again.';
          break;
        case 403:
          errorMessage = 'You do not have permission to perform this action.';
          break;
        case 404:
          errorMessage = 'The requested resource was not found.';
          break;
        case 429:
          errorMessage = 'Too many requests. Please try again later.';
          break;
        case 500:
        case 502:
        case 503:
        case 504:
          errorMessage = 'Server error. Please try again later.';
          break;
        default:
          errorMessage = 'An unexpected error occurred.';
      }
    }
    
    console.error('API error:', { status: response.status, message: errorMessage });
    throw new Error(`${response.status}: ${errorMessage}`);
  }

  const responseData = await response.json();
  console.log('API response data:', responseData);
  return responseData;
};