import React, { ReactNode } from 'react';
import { usePlanChangeListener } from '../hooks/usePlanChangeListener';
import { useAuth } from '../contexts/AuthContext';
import { useLocation } from 'react-router-dom';


interface AppWrapperProps {
  children: ReactNode;
}

// Wrapper component to run global hooks that need auth context
const AppWrapper: React.FC<AppWrapperProps> = ({ children }) => {
  // Listen for subscription plan changes globally
  usePlanChangeListener();
  
  const { user } = useAuth();
  const location = useLocation();
  

  
  return (
    <>
      {children}
    </>
  );
};

export default AppWrapper;