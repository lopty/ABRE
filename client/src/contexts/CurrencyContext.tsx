import React, { createContext, useContext, useState, useEffect } from 'react';
import { useAuth } from './AuthContext';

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
  { code: 'USD', name: 'US Dollar', symbol: '$' },
  { code: 'EUR', name: 'Euro', symbol: '€' },
  { code: 'GBP', name: 'British Pound', symbol: '£' },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥' },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$' },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$' },
  { code: 'CHF', name: 'Swiss Franc', symbol: 'CHF' },
  { code: 'CNY', name: 'Chinese Yuan', symbol: '¥' },
  { code: 'INR', name: 'Indian Rupee', symbol: '₹' },
  { code: 'KRW', name: 'South Korean Won', symbol: '₩' },
  { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$' },
  { code: 'HKD', name: 'Hong Kong Dollar', symbol: 'HK$' },
  { code: 'NZD', name: 'New Zealand Dollar', symbol: 'NZ$' },
  { code: 'SEK', name: 'Swedish Krona', symbol: 'kr' },
  { code: 'NOK', name: 'Norwegian Krone', symbol: 'kr' },
  { code: 'DKK', name: 'Danish Krone', symbol: 'kr' },
  { code: 'PLN', name: 'Polish Zloty', symbol: 'zł' },
  { code: 'CZK', name: 'Czech Koruna', symbol: 'Kč' },
  { code: 'HUF', name: 'Hungarian Forint', symbol: 'Ft' },
  { code: 'RUB', name: 'Russian Ruble', symbol: '₽' },
  { code: 'BRL', name: 'Brazilian Real', symbol: 'R$' },
  { code: 'MXN', name: 'Mexican Peso', symbol: '$' },
  { code: 'ZAR', name: 'South African Rand', symbol: 'R' },
  { code: 'TRY', name: 'Turkish Lira', symbol: '₺' },
  { code: 'THB', name: 'Thai Baht', symbol: '฿' },
  { code: 'MYR', name: 'Malaysian Ringgit', symbol: 'RM' },
  { code: 'PHP', name: 'Philippine Peso', symbol: '₱' },
  { code: 'IDR', name: 'Indonesian Rupiah', symbol: 'Rp' },
  { code: 'VND', name: 'Vietnamese Dong', symbol: '₫' },
  { code: 'AED', name: 'UAE Dirham', symbol: 'د.إ' },
  { code: 'SAR', name: 'Saudi Riyal', symbol: '﷼' },
  { code: 'QAR', name: 'Qatari Riyal', symbol: '﷼' },
  { code: 'KWD', name: 'Kuwaiti Dinar', symbol: 'د.ك' },
  { code: 'BHD', name: 'Bahraini Dinar', symbol: '.د.ب' },
  { code: 'OMR', name: 'Omani Rial', symbol: '﷼' },
  { code: 'EGP', name: 'Egyptian Pound', symbol: '£' },
  { code: 'ILS', name: 'Israeli Shekel', symbol: '₪' },
  { code: 'NGN', name: 'Nigerian Naira', symbol: '₦' },
  { code: 'GHS', name: 'Ghanaian Cedi', symbol: '₵' },
  { code: 'KES', name: 'Kenyan Shilling', symbol: 'KSh' },
  { code: 'MAD', name: 'Moroccan Dirham', symbol: 'د.م.' },
  { code: 'TND', name: 'Tunisian Dinar', symbol: 'د.ت' },
  { code: 'DZD', name: 'Algerian Dinar', symbol: 'د.ج' },
  { code: 'LYD', name: 'Libyan Dinar', symbol: 'ل.د' },
  { code: 'JOD', name: 'Jordanian Dinar', symbol: 'د.ا' },
  { code: 'LBP', name: 'Lebanese Pound', symbol: 'ل.ل' },
  { code: 'SYP', name: 'Syrian Pound', symbol: '£' },
  { code: 'IRR', name: 'Iranian Rial', symbol: '﷼' },
  { code: 'IQD', name: 'Iraqi Dinar', symbol: 'ع.د' },
  { code: 'AFN', name: 'Afghan Afghani', symbol: '؋' },
  { code: 'PKR', name: 'Pakistani Rupee', symbol: '₨' },
  { code: 'BDT', name: 'Bangladeshi Taka', symbol: '৳' },
  { code: 'LKR', name: 'Sri Lankan Rupee', symbol: '₨' },
  { code: 'NPR', name: 'Nepalese Rupee', symbol: '₨' },
  { code: 'BTN', name: 'Bhutanese Ngultrum', symbol: 'Nu.' },
  { code: 'MVR', name: 'Maldivian Rufiyaa', symbol: '.ރ' },
  { code: 'MMK', name: 'Myanmar Kyat', symbol: 'Ks' },
  { code: 'LAK', name: 'Laotian Kip', symbol: '₭' },
  { code: 'KHR', name: 'Cambodian Riel', symbol: '៛' },
  { code: 'BND', name: 'Brunei Dollar', symbol: 'B$' },
  { code: 'MNT', name: 'Mongolian Tugrik', symbol: '₮' },
  { code: 'KZT', name: 'Kazakhstani Tenge', symbol: '₸' },
  { code: 'UZS', name: 'Uzbekistani Som', symbol: 'so\'m' },
  { code: 'KGS', name: 'Kyrgystani Som', symbol: 'лв' },
  { code: 'TJS', name: 'Tajikistani Somoni', symbol: 'SM' },
  { code: 'TMT', name: 'Turkmenistani Manat', symbol: 'T' },
  { code: 'AZN', name: 'Azerbaijani Manat', symbol: '₼' },
  { code: 'GEL', name: 'Georgian Lari', symbol: '₾' },
  { code: 'AMD', name: 'Armenian Dram', symbol: '֏' },
  { code: 'BYN', name: 'Belarusian Ruble', symbol: 'Br' },
  { code: 'MDL', name: 'Moldovan Leu', symbol: 'L' },
  { code: 'UAH', name: 'Ukrainian Hryvnia', symbol: '₴' },
  { code: 'BGN', name: 'Bulgarian Lev', symbol: 'лв' },
  { code: 'RON', name: 'Romanian Leu', symbol: 'lei' },
  { code: 'HRK', name: 'Croatian Kuna', symbol: 'kn' },
  { code: 'RSD', name: 'Serbian Dinar', symbol: 'дин.' },
  { code: 'BAM', name: 'Bosnia-Herzegovina Convertible Mark', symbol: 'KM' },
  { code: 'MKD', name: 'Macedonian Denar', symbol: 'ден' },
  { code: 'ALL', name: 'Albanian Lek', symbol: 'L' },
];

const getCurrencySymbol = (currencyCode: string): string => {
  const currency = SUPPORTED_CURRENCIES.find(c => c.code === currencyCode);
  return currency?.symbol || currencyCode;
};

export const CurrencyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { token } = useAuth();
  const [currentCurrency, setCurrentCurrency] = useState<string>('USD');
  const [exchangeRates, setExchangeRates] = useState<{ [key: string]: number }>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSwitching, setIsSwitching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchExchangeRates = async () => {
    try {
      const cached = localStorage.getItem('exchangeRates');
      if (cached) {
        try {
          const cachedData = JSON.parse(cached);
          if (cachedData.rates && cachedData.expires > Date.now()) {
            setExchangeRates(cachedData.rates);
            return;
          }
        } catch (err) {
          console.error('Error parsing cached rates:', err);
        }
      }
      
      const response = await fetch('https://api.exchangerate-api.com/v4/latest/USD');
      
      if (!response.ok) {
        throw new Error('Failed to fetch exchange rates');
      }
      
      const data = await response.json();
      
      if (data.rates) {
        const rates = { USD: 1, ...data.rates };
        setExchangeRates(rates);
        
        localStorage.setItem('exchangeRates', JSON.stringify({
          rates,
          timestamp: Date.now(),
          expires: Date.now() + (60 * 60 * 1000)
        }));
      }
    } catch (err) {
      console.error('Error fetching exchange rates:', err);
      const cached = localStorage.getItem('exchangeRates');
      if (cached) {
        try {
          const cachedData = JSON.parse(cached);
          if (cachedData.rates) {
            setExchangeRates(cachedData.rates);
          }
        } catch (parseErr) {
          console.error('Error parsing cached rates:', parseErr);
        }
      }
    }
  };

  const fetchOrganizationCurrency = async () => {
    if (!token) {
      setIsLoading(false);
      return;
    }

    try {
      const response = await fetch('/api/organization/currency', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (response.ok) {
        const data = await response.json();
        setCurrentCurrency(data.preferredCurrency || 'USD');
      } else {
        console.warn('Failed to fetch organization currency, using USD as default');
        setCurrentCurrency('USD');
      }
    } catch (err) {
      console.error('Error fetching organization currency:', err);
      setCurrentCurrency('USD');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchExchangeRates();
  }, []);

  useEffect(() => {
    if (token) {
      fetchOrganizationCurrency();
    } else {
      setIsLoading(false);
    }
  }, [token]);

  const setCurrency = async (currency: string) => {
    if (!token) {
      console.error('Cannot switch currency: user not authenticated');
      return;
    }

    if (currency === currentCurrency) {
      return;
    }

    setIsSwitching(true);
    setError(null);

    try {
      const response = await fetch('/api/organization/currency', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          currency
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to update currency');
      }

      const data = await response.json();
      setCurrentCurrency(currency);
      setError(null);
      
      console.log(`Currency switched to ${currency} - UI will update instantly`);
      
    } catch (err: any) {
      console.error('Error switching currency:', err);
      setError(err.message || 'Failed to switch currency');
    } finally {
      setIsSwitching(false);
    }
  };

  const formatCurrency = (amount: number, fromCurrency: string = 'USD'): string => {
    if (typeof amount !== 'number' || isNaN(amount) || amount === null || amount === undefined) {
      return `${getCurrencySymbol(currentCurrency)}0.00`;
    }

    // Convert amount to current currency
    let convertedAmount = amount;
    
    if (fromCurrency !== currentCurrency && Object.keys(exchangeRates).length > 0) {
      const fromRate = exchangeRates[fromCurrency] || 1;
      const toRate = exchangeRates[currentCurrency] || 1;
      
      // Convert to USD first, then to target currency
      const amountInUSD = fromCurrency === 'USD' ? amount : amount / fromRate;
      convertedAmount = currentCurrency === 'USD' ? amountInUSD : amountInUSD * toRate;
    }

    const symbol = getCurrencySymbol(currentCurrency);
    
    if (currentCurrency === 'JPY' || currentCurrency === 'KRW') {
      return `${symbol}${Math.round(convertedAmount).toLocaleString()}`;
    } else {
      return `${symbol}${convertedAmount.toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      })}`;
    }
  };

  const value = {
    currentCurrency,
    exchangeRates,
    setCurrency,
    formatCurrency,
    isLoading,
    isSwitching,
    error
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
