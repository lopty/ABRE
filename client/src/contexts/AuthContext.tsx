import React, { createContext, useContext, useState, useEffect } from 'react';

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  organizationId: string;
  branchId?: string;
  departmentId?: string;
  avatar?: string;
  isOrganizationAccount?: boolean;
  createdAt?: string;
  lastLogin?: string;
  emailVerified?: boolean;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (organizationName: string, companyEmail: string, password: string, userName: string, organizationLogo?: string) => Promise<any>;
  logout: () => void;
  loading: boolean;
  updateUser: (userData: Partial<User>) => void;
  emailVerificationPending: boolean;
  resendVerificationEmail: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

// Get the API base URL based on environment
const getApiBaseUrl = () => {
  if (typeof window !== 'undefined') {
    // In browser
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      return 'http://localhost:5000';
    }
    // In production, use the same origin
    return window.location.origin;
  }
  // Fallback
  return 'http://localhost:5000';
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [emailVerificationPending, setEmailVerificationPending] = useState(false);

  useEffect(() => {
    const validateToken = async () => {
      const savedToken = localStorage.getItem('token');
      const savedUser = localStorage.getItem('user');
      
      if (savedToken && savedUser) {
        try {
          // Validate token by making a test API call
          const apiBaseUrl = getApiBaseUrl();
          const response = await fetch(`${apiBaseUrl}/api/profile`, {
            headers: {
              'Authorization': `Bearer ${savedToken}`
            }
          });
          
          if (response.ok) {
            // Token is valid
            setToken(savedToken);
            setUser(JSON.parse(savedUser));
            const savedEmailVerificationPending = localStorage.getItem('emailVerificationPending');
            setEmailVerificationPending(savedEmailVerificationPending ? JSON.parse(savedEmailVerificationPending) : false);
          } else {
            // Token is invalid, clear it
            localStorage.removeItem('token');
            localStorage.removeItem('user');
          }
        } catch (error) {
          console.warn('Token validation error (non-critical):', error);
          // Error validating token, clear it
          localStorage.removeItem('token');
          localStorage.removeItem('user');
        }
      }
      setLoading(false);
    };
    
    // Properly handle the async function call to prevent unhandled promise rejections
    validateToken().catch(error => {
      console.error('Unhandled validateToken error:', error);
      setLoading(false);
    });
  }, []);

  const updateUser = (userData: Partial<User>) => {
    if (user) {
      const updatedUser = { ...user, ...userData };
      setUser(updatedUser);
      localStorage.setItem('user', JSON.stringify(updatedUser));
      
      // Trigger a custom event to notify other components about user update
      window.dispatchEvent(new CustomEvent('userUpdated', { 
        detail: updatedUser 
      }));
      
      // If avatar is updated, also update it on the server
      if (userData.avatar !== undefined) {
        const apiBaseUrl = getApiBaseUrl();
        fetch(`${apiBaseUrl}/api/profile`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ avatar: userData.avatar })
        }).catch(err => console.error('Failed to update avatar on server:', err));
      }
    }
  };

  const login = async (email: string, password: string) => {
    try {
      // Clear any existing data
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      localStorage.removeItem('peerFeedbackVotes');
      localStorage.removeItem('growthNotes');
      localStorage.removeItem('recognitions');
      localStorage.removeItem('moodCheckins');
      localStorage.removeItem('teamtrackr-objectives');
      localStorage.removeItem('teamtrackr-users');
      
      const apiBaseUrl = getApiBaseUrl();
      const response = await fetch(`${apiBaseUrl}/api/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });

      if (!response.ok) {
        const error = await response.json();
        
        // Create error object with response data for email verification handling
        const errorWithResponse = new Error(error.message || error.error || 'Login failed. Please try again.');
        (errorWithResponse as any).response = { data: error, status: response.status };
        
        // Provide specific error messages based on status code
        if (response.status === 401) {
          if (error.emailVerificationRequired) {
            throw errorWithResponse; // Preserve the verification flag
          }
          throw new Error('Invalid email or password. Please check your credentials and try again.');
        } else if (response.status === 403) {
          throw new Error('Your account has been disabled. Please contact your administrator.');
        } else if (response.status === 404) {
          throw new Error('Organization not found. Please check your email address.');
        } else if (response.status === 429) {
          throw new Error('Too many login attempts. Please try again in a few minutes.');
        } else if (response.status >= 500) {
          throw new Error('Server is currently unavailable. Please try again later.');
        }
        throw errorWithResponse;
      }

      const data = await response.json();
      
      setToken(data.token);
      setUser(data.user);
      setEmailVerificationPending(data.emailVerificationPending || false);
      
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      localStorage.setItem('emailVerificationPending', JSON.stringify(data.emailVerificationPending || false));
    } catch (error) {
      throw error;
    }
  };

  const register = async (organizationName: string, companyEmail: string, password: string, userName: string, organizationLogo?: string, countryCode?: string, phoneNumber?: string, country?: string, website?: string) => {
    try {
      // Clear any existing data
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      localStorage.removeItem('peerFeedbackVotes');
      localStorage.removeItem('growthNotes');
      localStorage.removeItem('recognitions');
      localStorage.removeItem('moodCheckins');
      localStorage.removeItem('teamtrackr-objectives');
      localStorage.removeItem('teamtrackr-users');
      
      const apiBaseUrl = getApiBaseUrl();
      
      // Ensure we're sending proper JSON content
      const requestBody = JSON.stringify({
        organizationName,
        companyEmail,
        password,
        userName,
        organizationLogo,
        countryCode,
        phoneNumber,
        country,
        website
      });
      
      const response = await fetch(`${apiBaseUrl}/api/auth/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: requestBody
      });

      // Check if response is ok before trying to parse JSON
      if (!response.ok) {
        // Try to get error message from JSON response
        try {
          const errorData = await response.json();
          throw new Error(errorData.error || `Registration failed with status ${response.status}`);
        } catch (jsonError) {
          // If JSON parsing fails, use status text
          throw new Error(`Registration failed with status ${response.status}: ${response.statusText}`);
        }
      }

      const data = await response.json();
      
      // Check if registration requires email verification
      if (data.verificationRequired) {
        // Don't set token/user data for unverified accounts
        return data;
      }
      
      // Only set auth data for verified accounts
      if (data.token && data.user) {
        setToken(data.token);
        setUser(data.user);
        
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
      }
      
      return data;
    } catch (error) {
      throw error;
    }
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    setEmailVerificationPending(false);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('emailVerificationPending');
    localStorage.removeItem('peerFeedbackVotes');
    localStorage.removeItem('growthNotes');
    localStorage.removeItem('recognitions');
    localStorage.removeItem('moodCheckins');
    localStorage.removeItem('teamtrackr-objectives');
    localStorage.removeItem('teamtrackr-users');
  };

  const resendVerificationEmail = async () => {
    if (!user?.email) throw new Error('No user email found');
    
    const apiBaseUrl = getApiBaseUrl();
    const response = await fetch(`${apiBaseUrl}/api/auth/resend-verification`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ email: user.email })
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || 'Failed to resend verification email');
    }
  };

  return (
    <AuthContext.Provider value={{ 
      user, 
      token, 
      login, 
      register, 
      logout, 
      loading, 
      updateUser, 
      emailVerificationPending, 
      resendVerificationEmail 
    }}>
      {children}
    </AuthContext.Provider>
  );
};