import React, { createContext, useContext } from 'react';

interface CurrencyContextType {
  currentCurrency: string;
  exchangeRates: { [key: string]: number };
  setCurrency: (currency: string) => Promise<void>;
  formatCurrency: (amount: number, fromCurrency?: string) => string;
  isLoading: boolean;
  isSwitching: boolean;
  error: string | null;
}

const CurrencyContext = createContext<CurrencyContextType | undefined>(undefined);

const SUPPORTED_CURRENCIES = [
  { code: 'AED', name: 'UAE Dirham', symbol: 'AED' },
];

export const CurrencyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const formatCurrency = (amount: number, _fromCurrency?: string): string => {
    if (typeof amount !== 'number' || isNaN(amount) || amount === null || amount === undefined) {
      return 'AED 0.00';
    }
    return `AED ${amount.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  const setCurrency = async (_currency: string): Promise<void> => {};

  const value: CurrencyContextType = {
    currentCurrency: 'AED',
    exchangeRates: { AED: 1 },
    setCurrency,
    formatCurrency,
    isLoading: false,
    isSwitching: false,
    error: null,
  };

  return (
    <CurrencyContext.Provider value={value}>
      {children}
    </CurrencyContext.Provider>
  );
};

export const useCurrency = () => {
  const context = useContext(CurrencyContext);
  if (context === undefined) {
    throw new Error('useCurrency must be used within a CurrencyProvider');
  }
  return context;
};

export { SUPPORTED_CURRENCIES };
