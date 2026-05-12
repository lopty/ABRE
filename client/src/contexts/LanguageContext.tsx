import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { getTranslation, detectBrowserLanguage, rtlLanguages } from '../utils/translations';

interface LanguageContextType {
  language: string;
  setLanguage: (lang: string) => void;
  t: (path: string, fallback?: string) => string;
  isRTL: boolean;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

interface LanguageProviderProps {
  children: ReactNode;
}

export function LanguageProvider({ children }: LanguageProviderProps) {
  const [language, setLanguageState] = useState<string>(() => {
    // Check localStorage first, then detect browser language
    const savedLang = localStorage.getItem('teamit-language');
    return savedLang || detectBrowserLanguage();
  });

  const setLanguage = (lang: string) => {
    setLanguageState(lang);
    localStorage.setItem('teamit-language', lang);
    
    // Update document direction for RTL languages
    const isRTL = rtlLanguages.includes(lang);
    document.documentElement.dir = isRTL ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
  };

  const t = (path: string, fallback?: string): string => {
    return getTranslation(language, path, fallback);
  };

  const isRTL = rtlLanguages.includes(language);

  useEffect(() => {
    // Set initial document direction and language
    const isRTL = rtlLanguages.includes(language);
    document.documentElement.dir = isRTL ? 'rtl' : 'ltr';
    document.documentElement.lang = language;
  }, [language]);

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t, isRTL }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextType {
  const context = useContext(LanguageContext);
  if (context === undefined) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}