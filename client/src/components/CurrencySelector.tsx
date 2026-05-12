import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useCurrency, SUPPORTED_CURRENCIES } from '../contexts/CurrencyContext';
import { DollarSign, ChevronDown, Search, Check } from 'lucide-react';

interface CurrencySelectorProps {
  showLabel?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  dropdownDirection?: 'up' | 'down';
}

const CurrencySelector: React.FC<CurrencySelectorProps> = ({ 
  showLabel = true, 
  size = 'md',
  className = '',
  dropdownDirection = 'down'
}) => {
  const { currentCurrency, setCurrency, isLoading } = useCurrency();
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [dropdownPosition, setDropdownPosition] = useState({ top: 0, left: 0, width: 0 });
  const buttonRef = useRef<HTMLButtonElement>(null);

  const filteredCurrencies = SUPPORTED_CURRENCIES.filter(currency =>
    currency.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    currency.code.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const selectedCurrency = SUPPORTED_CURRENCIES.find(c => c.code === currentCurrency);

  const handleCurrencySelect = (currencyCode: string) => {
    setCurrency(currencyCode);
    setIsOpen(false);
    setSearchTerm('');
  };

  const updateDropdownPosition = () => {
    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      setDropdownPosition({
        top: dropdownDirection === 'up' ? rect.top - 8 : rect.bottom + 8,
        left: rect.left,
        width: rect.width
      });
    }
  };

  useEffect(() => {
    if (isOpen) {
      updateDropdownPosition();
      const handleResize = () => updateDropdownPosition();
      const handleScroll = () => updateDropdownPosition();
      window.addEventListener('resize', handleResize);
      window.addEventListener('scroll', handleScroll);
      return () => {
        window.removeEventListener('resize', handleResize);
        window.removeEventListener('scroll', handleScroll);
      };
    }
  }, [isOpen, dropdownDirection]);

  const sizeClasses = {
    sm: 'text-sm px-2 py-1',
    md: 'text-sm px-3 py-2', 
    lg: 'text-base px-4 py-3'
  };

  return (
    <div className={`relative ${className}`}>
      {showLabel && (
        <label className="block text-xs font-light text-muted-foreground mb-2 tracking-wider uppercase">
          Display Currency
        </label>
      )}
      
      <div className="relative">
        <button
          ref={buttonRef}
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          disabled={isLoading}
          className={`
            ${sizeClasses[size]}
            w-full bg-background border border-border 
            rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-primary 
            focus:border-primary transition-colors duration-200
            ${isLoading ? 'opacity-50 cursor-not-allowed' : 'hover:border-accent'}
            flex items-center justify-between
          `}
        >
          <div className="flex items-center space-x-2">
            <span className="text-foreground font-medium">
              {selectedCurrency ? `${selectedCurrency.symbol} ${selectedCurrency.code}` : 'Select Currency'}
            </span>
          </div>
          <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
        </button>

      </div>
      
      {/* Portal-based dropdown */}
      {isOpen && createPortal(
        <>
          {/* Backdrop */}
          <div 
            className="fixed inset-0" 
            onClick={() => setIsOpen(false)}
            style={{zIndex: 99998}}
          />
          
          {/* Dropdown */}
          <div 
            className={`fixed bg-background border border-border rounded-lg shadow-lg max-h-60 overflow-hidden ${
              dropdownDirection === 'up' ? '' : ''
            }`} 
            style={{
              zIndex: 99999,
              top: dropdownDirection === 'up' ? dropdownPosition.top - 240 : dropdownPosition.top,
              left: dropdownPosition.left,
              width: dropdownPosition.width,
              maxHeight: dropdownDirection === 'up' ? 
                (dropdownPosition.top - 240 > 0 ? '240px' : `${dropdownPosition.top - 16}px`) : 
                (window.innerHeight - dropdownPosition.top - 16 > 240 ? '240px' : `${window.innerHeight - dropdownPosition.top - 16}px`)
            }}
          >
            <div className="p-2 border-b border-border">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Search currencies..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 text-sm bg-muted border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary text-foreground"
                  autoFocus
                />
              </div>
            </div>
            
            <div className="max-h-48 overflow-y-auto">
              {filteredCurrencies.length === 0 ? (
                <div className="p-3 text-sm text-muted-foreground text-center">
                  No currencies found
                </div>
              ) : (
                filteredCurrencies.map((currency) => (
                  <button
                    key={currency.code}
                    onClick={() => handleCurrencySelect(currency.code)}
                    className={`
                      w-full px-3 py-2 text-left hover:bg-accent 
                      focus:outline-none focus:bg-accent
                      flex items-center justify-between transition-colors duration-200
                      ${currentCurrency === currency.code ? 'bg-primary/10' : ''}
                    `}
                  >
                    <div className="flex items-center space-x-3">
                      <span className="text-lg font-bold text-foreground">
                        {currency.symbol}
                      </span>
                      <div>
                        <div className="text-sm font-bold text-foreground">
                          {currency.code}
                        </div>
                        <div className="text-xs text-muted-foreground font-light">
                          {currency.name}
                        </div>
                      </div>
                    </div>
                    {currentCurrency === currency.code && (
                      <Check className="h-4 w-4 text-primary" />
                    )}
                  </button>
                ))
              )}
            </div>
          </div>
        </>,
        document.body
      )}
    </div>
  );
};

export default CurrencySelector;