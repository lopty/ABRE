import React, { createContext, useContext, useState, useEffect } from 'react';
import { AnimationType } from '../components/AnimationSelector';

interface AnimationContextType {
  animationType: AnimationType;
  setAnimationType: (type: AnimationType) => void;
}

const AnimationContext = createContext<AnimationContextType | undefined>(undefined);

export const AnimationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [animationType, setAnimationTypeState] = useState<AnimationType>('none');

  // Load animation preference from localStorage
  useEffect(() => {
    const savedAnimation = localStorage.getItem('preferredAnimation') as AnimationType;
    if (savedAnimation) {
      setAnimationTypeState(savedAnimation);
    }
  }, []);

  const setAnimationType = (type: AnimationType) => {
    setAnimationTypeState(type);
    localStorage.setItem('preferredAnimation', type);
  };

  return (
    <AnimationContext.Provider value={{
      animationType,
      setAnimationType
    }}>
      {children}
    </AnimationContext.Provider>
  );
};

export const useAnimation = () => {
  const context = useContext(AnimationContext);
  if (context === undefined) {
    throw new Error('useAnimation must be used within an AnimationProvider');
  }
  return context;
};