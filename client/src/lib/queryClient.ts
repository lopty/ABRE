import { QueryClient, MutationCache } from '@tanstack/react-query';

// Global mutation cache that automatically refetches ALL active queries
// whenever ANY mutation succeeds anywhere in the app.
// This means every page updates instantly after any save/update/delete —
// no manual refresh needed, no need to add invalidateQueries to every mutation.
const mutationCache = new MutationCache({
  onSuccess: () => {
    // Refetch every query that is currently mounted/active on screen
    queryClient.invalidateQueries({ refetchType: 'active' });
  },
});

export const queryClient = new QueryClient({
  mutationCache,
  defaultOptions: {
    queries: {
      retry: 1,
      // staleTime: 0 — data is always considered stale so invalidation always triggers a refetch
      staleTime: 0,
      // Keep unused data in memory for 5 min so tab-switching feels instant
      gcTime: 5 * 60 * 1000,
      // Refetch when user switches back to the tab
      refetchOnWindowFocus: true,
      refetchOnMount: true,
    },
    mutations: {
      retry: 1,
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

  const response = await fetch(url, config);

  if (!response.ok) {
    let errorMessage = 'Request failed';

    try {
      const errorData = await response.json();
      errorMessage = errorData.message || errorData.error || 'Request failed';
    } catch {
      switch (response.status) {
        case 400: errorMessage = 'Invalid request. Please check your input.'; break;
        case 401: errorMessage = 'Session expired. Please log in again.'; break;
        case 403: errorMessage = 'You do not have permission to perform this action.'; break;
        case 404: errorMessage = 'The requested resource was not found.'; break;
        case 429: errorMessage = 'Too many requests. Please try again later.'; break;
        case 500:
        case 502:
        case 503:
        case 504: errorMessage = 'Server error. Please try again later.'; break;
        default: errorMessage = 'An unexpected error occurred.';
      }
    }

    throw new Error(`${response.status}: ${errorMessage}`);
  }

  return response.json();
};
