import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';

interface UseApiOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: any;
  dependencies?: any[];
  cacheTime?: number; // Cache time in milliseconds
  throttleTime?: number; // Throttle time in milliseconds
}

// In-memory cache for API responses
const apiCache = new Map<string, { data: any; timestamp: number; cacheTime: number }>();

// ---------------------------------------------------------------------------
// Global mutation event bus
// When apiCallOptimized fires a non-GET request it notifies every live
// useApiOptimized instance so they all refetch without a browser refresh.
// ---------------------------------------------------------------------------
let mutationListeners = new Set<() => void>();

export function notifyMutation() {
  apiCache.clear(); // wipe all cached data so every refetch is fresh
  mutationListeners.forEach(fn => fn());
}

// Get the API base URL based on environment
const getApiBaseUrl = () => {
  if (typeof window !== 'undefined') {
    // In browser - always use same origin for Replit
    return window.location.origin;
  }
  // Fallback for server-side
  return 'http://localhost:5000';
};

export const useApiOptimized = <T = any>(url: string, options: UseApiOptions = {}) => {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Each state change increments this to re-run the fetch effect
  const [mutationSignal, setMutationSignal] = useState(0);
  const { token } = useAuth();
  const lastFetchTime = useRef<number>(0);

  const { 
    method = 'GET', 
    body, 
    dependencies = [], 
    cacheTime = 30000, // Default 30 seconds cache
    throttleTime = 2000 // Default 2 seconds throttle
  } = options;

  // Register this hook instance on the global mutation bus
  useEffect(() => {
    const listener = () => setMutationSignal(s => s + 1);
    mutationListeners.add(listener);
    return () => { mutationListeners.delete(listener); };
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      try {
        // Create cache key
        const cacheKey = `${url}_${method}_${JSON.stringify(body)}`;
        
        // Check cache first (skip when triggered by mutation signal)
        const cached = apiCache.get(cacheKey);
        if (cached && Date.now() - cached.timestamp < cached.cacheTime) {
          setData(cached.data);
          setLoading(false);
          return;
        }

        // Throttle API calls
        const now = Date.now();
        if (now - lastFetchTime.current < throttleTime) {
          return;
        }
        lastFetchTime.current = now;

        setLoading(true);
        setError(null);

        const headers: any = {
          'Content-Type': 'application/json',
        };

        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }

        const config: RequestInit = {
          method,
          headers,
        };

        if (body && method !== 'GET') {
          config.body = JSON.stringify(body);
        }

        const apiBaseUrl = getApiBaseUrl();
        
        // Add timeout to prevent hanging requests that cause unhandled rejections
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 second timeout
        
        const response = await fetch(`${apiBaseUrl}${url}`, {
          ...config,
          signal: controller.signal
        });
        
        clearTimeout(timeoutId);
        
        if (!response.ok) {
          // Try to parse error message from response
          try {
            const errorData = await response.json();
            throw new Error(errorData.error || `Request failed with status ${response.status}`);
          } catch (jsonError) {
            // If we can't parse JSON, use the status text
            throw new Error(`Request failed with status ${response.status}: ${response.statusText}`);
          }
        }

        const result = await response.json();
        setData(result);

        // Store in cache
        apiCache.set(cacheKey, {
          data: result,
          timestamp: Date.now(),
          cacheTime
        });

        // Store users data in localStorage for profile updates
        if (url === '/api/users') {
          localStorage.setItem('teamtrackr-users', JSON.stringify(result));
        }
      } catch (err: any) {
        console.error('API Error:', err);
        setError(err.message || 'An unknown error occurred');
        // Don't set data to null here to preserve previous data on error
      } finally {
        setLoading(false);
      }
    };

    if (token || url === '/api/organization') {
      fetchData();
    } else {
      setLoading(false);
    }
  // mutationSignal added so every global mutation triggers a re-fetch
  }, [url, token, method, JSON.stringify(body), mutationSignal, ...dependencies]);

  const refetch = async () => {
    const cacheKey = `${url}_${method}_${JSON.stringify(body)}`;
    // Clear cache for this specific request
    apiCache.delete(cacheKey);
    
    const fetchData = async () => {
      try {
        setLoading(true);
        setError(null);

        const headers: any = {
          'Content-Type': 'application/json',
        };

        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }

        const config: RequestInit = {
          method,
          headers,
        };

        if (body && method !== 'GET') {
          config.body = JSON.stringify(body);
        }

        const apiBaseUrl = getApiBaseUrl();
        const response = await fetch(`${apiBaseUrl}${url}`, config);
        
        if (!response.ok) {
          // Try to parse error message from response
          try {
            const errorData = await response.json();
            throw new Error(errorData.error || `Request failed with status ${response.status}`);
          } catch (jsonError) {
            // If we can't parse JSON, use the status text
            throw new Error(`Request failed with status ${response.status}: ${response.statusText}`);
          }
        }

        const result = await response.json();
        setData(result);

        // Store in cache
        apiCache.set(cacheKey, {
          data: result,
          timestamp: Date.now(),
          cacheTime
        });

        // Store users data in localStorage for profile updates
        if (url === '/api/users') {
          localStorage.setItem('teamtrackr-users', JSON.stringify(result));
        }
      } catch (err: any) {
        console.error('API Error:', err);
        setError(err.message || 'An unknown error occurred');
        // Don't set data to null here to preserve previous data on error
      } finally {
        setLoading(false);
      }
    };

    await fetchData();
  };

  return { data, loading, error, refetch };
};

// Export useApi as an alias for backwards compatibility
export const useApi = useApiOptimized;

export const apiCallOptimized = async (url: string, options: UseApiOptions & { token: string }) => {
  const { method = 'GET', body, token } = options;

  const headers: any = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  const config: RequestInit = {
    method,
    headers,
  };

  if (body && method !== 'GET') {
    config.body = JSON.stringify(body);
  }

  // Show a "Saving…" toast while any mutation is in-flight
  const isMutation = method !== 'GET';
  const toastId = isMutation ? toast.loading('Saving…') : undefined;

  try {
    const apiBaseUrl = getApiBaseUrl();
    const response = await fetch(`${apiBaseUrl}${url}`, config);
    
    if (!response.ok) {
      // Try to parse error message from response
      try {
        const errorData = await response.json();
        throw new Error(errorData.error || `Request failed with status ${response.status}`);
      } catch (jsonError) {
        // If we can't parse JSON, use the status text
        throw new Error(`Request failed with status ${response.status}: ${response.statusText}`);
      }
    }

    const result = await response.json();

    if (isMutation) {
      // Dismiss the "Saving…" toast — the page's own success toast will appear
      toast.dismiss(toastId);
      // Notify every live useApiOptimized hook to re-fetch (clears cache too)
      notifyMutation();
      // Also invalidate TanStack Query's cache for Deals / AriaKnowledgeBase etc.
      try {
        const { queryClient } = await import('../lib/queryClient');
        queryClient.invalidateQueries({ refetchType: 'active' });
      } catch (_) {}
    }

    return result;
  } catch (error: any) {
    if (toastId !== undefined) {
      toast.dismiss(toastId);
    }
    console.error('API Call Error:', error);
    throw new Error(error.message || 'An unknown error occurred');
  }
};
