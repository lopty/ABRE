import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';

interface UseApiOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: any;
  dependencies?: any[];
  cacheTime?: number; // Cache time in milliseconds
  throttleTime?: number; // Throttle time in milliseconds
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

// In-memory cache for API responses
const apiCache = new Map<string, { data: any; timestamp: number; cacheTime: number }>();

export const useApi = <T = any>(url: string, options: UseApiOptions = {}) => {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { token } = useAuth();
  const lastFetchTime = useRef<number>(0);

  const { 
    method = 'GET', 
    body, 
    dependencies = [], 
    cacheTime = 30000, // Default 30 seconds cache
    throttleTime = 2000 // Default 2 seconds throttle
  } = options;

  useEffect(() => {
    const fetchData = async () => {
      try {
        // Create cache key
        const cacheKey = `${url}_${method}_${JSON.stringify(body)}`;
        
        // Check cache first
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

        // Check if we have data in localStorage for this URL
        if (url.includes('peer-feedback')) {
          const storedData = localStorage.getItem('peerFeedbackVotes');
          if (storedData) {
            try {
              const parsedData = JSON.parse(storedData);
              if (url.includes('my-votes')) {
                setData(parsedData as T);
                setLoading(false);
                return;
              }
            } catch (err) {
              console.error('Error parsing stored peer feedback data:', err);
            }
          }
        }

        // Check for other local storage data
        if (url.includes('growth-notes')) {
          const storedData = localStorage.getItem('growthNotes');
          if (storedData) {
            try {
              const parsedData = JSON.parse(storedData);
              setData(parsedData as T);
              setLoading(false);
              return;
            } catch (err) {
              console.error('Error parsing stored growth notes data:', err);
            }
          }
        }

        if (url.includes('recognitions')) {
          const storedData = localStorage.getItem('recognitions');
          if (storedData) {
            try {
              const parsedData = JSON.parse(storedData);
              setData(parsedData as T);
              setLoading(false);
              return;
            } catch (err) {
              console.error('Error parsing stored recognitions data:', err);
            }
          }
        }

        if (url.includes('mood-checkins')) {
          const storedData = localStorage.getItem('moodCheckins');
          if (storedData) {
            try {
              const parsedData = JSON.parse(storedData);
              setData(parsedData as T);
              setLoading(false);
              return;
            } catch (err) {
              console.error('Error parsing stored mood checkins data:', err);
            }
          }
        }

        if (url.includes('objectives')) {
          const storedData = localStorage.getItem('teamtrackr-objectives');
          if (storedData) {
            try {
              const parsedData = JSON.parse(storedData);
              setData(parsedData as T);
              setLoading(false);
              return;
            } catch (err) {
              console.error('Error parsing stored objectives data:', err);
            }
          }
        }

        // Check for users data in localStorage
        if (url === '/api/users') {
          const storedData = localStorage.getItem('teamtrackr-users');
          if (storedData) {
            try {
              const parsedData = JSON.parse(storedData);
              setData(parsedData as T);
              // Continue with API call to get the latest data
            } catch (err) {
              console.error('Error parsing stored users data:', err);
            }
          }
        }

        const apiBaseUrl = getApiBaseUrl();
        const response = await fetch(`${apiBaseUrl}${url}`, config);
        
        if (!response.ok) {
          // Try to parse error message from response
          let errorMessage = `Request failed with status ${response.status}`;
          try {
            const errorData = await response.json();
            errorMessage = errorData.message || errorData.error || errorMessage;
          } catch (jsonError) {
            // If we can't parse JSON, use the status text
            errorMessage = `${errorMessage}: ${response.statusText}`;
          }
          throw new Error(errorMessage);
        }

        const result = await response.json();
        setData(result);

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
  }, [url, token, method, JSON.stringify(body), ...dependencies]);

  const refetch = async () => {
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
          let errorMessage = `Request failed with status ${response.status}`;
          try {
            const errorData = await response.json();
            errorMessage = errorData.message || errorData.error || errorMessage;
          } catch (jsonError) {
            // If we can't parse JSON, use the status text
            errorMessage = `${errorMessage}: ${response.statusText}`;
          }
          throw new Error(errorMessage);
        }

        const result = await response.json();
        setData(result);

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

export const apiCall = async (url: string, options: UseApiOptions & { token: string }) => {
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

  try {
    const apiBaseUrl = getApiBaseUrl();
    const response = await fetch(`${apiBaseUrl}${url}`, config);
    
    if (!response.ok) {
      // Try to parse error message from response
      let errorMessage = `Request failed with status ${response.status}`;
      try {
        const errorData = await response.json();
        errorMessage = errorData.message || errorData.error || errorMessage;
      } catch (jsonError) {
        // If we can't parse JSON, use the status text
        errorMessage = `${errorMessage}: ${response.statusText}`;
      }
      throw new Error(errorMessage);
    }

    // For specific endpoints, store data in localStorage
    if (url.includes('peer-feedback') && method === 'POST') {
      try {
        const existingData = localStorage.getItem('peerFeedbackVotes') || '[]';
        const parsedData = JSON.parse(existingData);
        const newData = [...parsedData, { ...body, id: Date.now().toString(), createdAt: new Date().toISOString() }];
        localStorage.setItem('peerFeedbackVotes', JSON.stringify(newData));
      } catch (err) {
        console.error('Error saving peer feedback to localStorage:', err);
      }
    }

    if (url.includes('growth-notes') && (method === 'POST' || method === 'PUT')) {
      try {
        const existingData = localStorage.getItem('growthNotes') || '[]';
        const parsedData = JSON.parse(existingData);
        
        if (method === 'POST') {
          const newData = [...parsedData, { ...body, id: Date.now().toString(), createdAt: new Date().toISOString() }];
          localStorage.setItem('growthNotes', JSON.stringify(newData));
        } else if (method === 'PUT' && url.includes('/')) {
          const id = url.split('/').pop();
          const updatedData = parsedData.map((item: any) => 
            item.id === id ? { ...item, ...body } : item
          );
          localStorage.setItem('growthNotes', JSON.stringify(updatedData));
        }
      } catch (err) {
        console.error('Error saving growth notes to localStorage:', err);
      }
    }

    if (url.includes('recognitions') && (method === 'POST' || method === 'PUT')) {
      try {
        const existingData = localStorage.getItem('recognitions') || '[]';
        const parsedData = JSON.parse(existingData);
        
        if (method === 'POST') {
          const newData = [...parsedData, { ...body, id: Date.now().toString(), createdAt: new Date().toISOString() }];
          localStorage.setItem('recognitions', JSON.stringify(newData));
        } else if (method === 'PUT' && url.includes('/')) {
          const id = url.split('/').pop();
          const updatedData = parsedData.map((item: any) => 
            item.id === id ? { ...item, ...body } : item
          );
          localStorage.setItem('recognitions', JSON.stringify(updatedData));
        }
      } catch (err) {
        console.error('Error saving recognitions to localStorage:', err);
      }
    }

    if (url.includes('mood-checkins') && method === 'POST') {
      try {
        const existingData = localStorage.getItem('moodCheckins') || '[]';
        const parsedData = JSON.parse(existingData);
        const newData = [...parsedData, { ...body, id: Date.now().toString(), createdAt: new Date().toISOString() }];
        localStorage.setItem('moodCheckins', JSON.stringify(newData));
      } catch (err) {
        console.error('Error saving mood checkins to localStorage:', err);
      }
    }

    // Update user profile in localStorage
    if (url === '/api/profile' && method === 'PUT') {
      try {
        // Update the user in the users list
        const storedUsers = localStorage.getItem('teamtrackr-users');
        if (storedUsers) {
          const users = JSON.parse(storedUsers);
          const updatedUsers = users.map((u: any) => {
            if (u.id === JSON.parse(config.body as string).id) {
              return { ...u, ...JSON.parse(config.body as string) };
            }
            return u;
          });
          localStorage.setItem('teamtrackr-users', JSON.stringify(updatedUsers));
        }
      } catch (err) {
        console.error('Error updating user in localStorage:', err);
      }
    }

    return response.json();
  } catch (error: any) {
    console.error('API Call Error:', error);
    throw new Error(error.message || 'An unknown error occurred');
  }
};