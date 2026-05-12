import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { HelmetProvider } from 'react-helmet-async';
import App from './App.tsx';
import './index.css';
import './styles/redesign.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 5 * 60 * 1000, // 5 minutes
      queryFn: async ({ queryKey }) => {
        const url = queryKey[0] as string;
        
        // Get authentication token from localStorage
        const token = localStorage.getItem('token');
        
        const headers: any = {
          'Content-Type': 'application/json',
        };

        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }

        const response = await fetch(url, {
          headers,
        });

        if (!response.ok) {
          // Handle authentication errors
          if (response.status === 401 || response.status === 403) {
            // Token expired or invalid - clear it but don't redirect
            // Let the AuthContext and routing handle the redirect appropriately
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            throw new Error('Authentication expired');
          }
          
          const errorData = await response.json().catch(() => ({}));
          throw new Error(`${response.status}: ${errorData.message || response.statusText}`);
        }

        return response.json();
      },
    },
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HelmetProvider>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </QueryClientProvider>
    </HelmetProvider>
  </StrictMode>
);
