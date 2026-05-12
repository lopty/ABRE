import React, { useState, useEffect } from 'react';
import { Search, ChevronDown, Check } from 'lucide-react';
import { countries, searchCountries, type Country } from '../utils/phoneValidation';

interface CountryCodeSelectorProps {
  selectedCountry: Country | null;
  onCountrySelect: (country: Country) => void;
  error?: string;
}

const CountryCodeSelector: React.FC<CountryCodeSelectorProps> = ({
  selectedCountry,
  onCountrySelect,
  error
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredCountries, setFilteredCountries] = useState(countries);

  useEffect(() => {
    if (searchQuery.trim() === '') {
      setFilteredCountries(countries);
    } else {
      setFilteredCountries(searchCountries(searchQuery));
    }
  }, [searchQuery]);

  const handleCountrySelect = (country: Country) => {
    onCountrySelect(country);
    setIsOpen(false);
    setSearchQuery('');
  };

  return (
    <div className="relative">
      <label className="block text-sm font-medium text-gray-300 mb-2">
        Country Code *
      </label>
      
      {/* Selected Country Display */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full flex items-center justify-between px-4 py-3 border rounded-lg bg-gray-800 text-left transition-colors ${
          error
            ? 'border-red-500 focus:ring-red-500'
            : 'border-gray-600 focus:ring-blue-500 hover:border-gray-400'
        }`}
      >
        <div className="flex items-center space-x-3">
          {selectedCountry ? (
            <>
              <span className="font-mono text-blue-600 dark:text-blue-400 font-medium">
                {selectedCountry.dialCode}
              </span>
              <span className="text-gray-100">
                {selectedCountry.name}
              </span>
              <span className="text-xs text-gray-500 dark:text-gray-400 bg-gray-700 px-2 py-1 rounded">
                {selectedCountry.code}
              </span>
            </>
          ) : (
            <span className="text-gray-500 dark:text-gray-400">
              Select your country...
            </span>
          )}
        </div>
        <ChevronDown 
          className={`h-5 w-5 text-gray-400 transition-transform ${
            isOpen ? 'rotate-180' : ''
          }`} 
        />
      </button>

      {error && (
        <p className="mt-1 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}

      {/* Dropdown */}
      {isOpen && (
        <div className="absolute z-50 w-full mt-1 bg-gray-800 border border-gray-600 rounded-lg shadow-lg max-h-80 overflow-hidden">
          {/* Search Input */}
          <div className="p-3 border-b border-gray-700">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search countries..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-600 rounded-md bg-gray-700 text-gray-100 placeholder-gray-500 dark:placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                autoFocus
              />
            </div>
          </div>

          {/* Countries List */}
          <div className="overflow-y-auto max-h-64">
            {filteredCountries.length > 0 ? (
              filteredCountries.map((country) => (
                <button
                  key={country.code}
                  type="button"
                  onClick={() => handleCountrySelect(country)}
                  className={`w-full flex items-center justify-between px-4 py-3 hover:bg-gray-700 transition-colors ${
                    selectedCountry?.code === country.code
                      ? 'bg-blue-900/20 text-blue-600 dark:text-blue-400'
                      : 'text-gray-100'
                  }`}
                >
                  <div className="flex items-center space-x-3">
                    <span className="font-mono text-blue-600 dark:text-blue-400 font-medium min-w-[60px] text-left">
                      {country.dialCode}
                    </span>
                    <span className="text-left">{country.name}</span>
                    <span className="text-xs text-gray-500 dark:text-gray-400 bg-gray-700 px-2 py-1 rounded">
                      {country.code}
                    </span>
                  </div>
                  {selectedCountry?.code === country.code && (
                    <Check className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  )}
                </button>
              ))
            ) : (
              <div className="px-4 py-8 text-center text-gray-500 dark:text-gray-400">
                <Search className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>No countries found</p>
                <p className="text-sm">Try a different search term</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Selected Country Info */}
      {selectedCountry && (
        <div className="mt-2 p-3 bg-blue-900/20 rounded-lg">
          <div className="flex items-center justify-between text-sm">
            <span className="text-blue-200 font-medium">
              Expected format:
            </span>
            <span className="font-mono text-blue-600 dark:text-blue-400">
              {selectedCountry.dialCode} {selectedCountry.format}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs text-blue-600 dark:text-blue-400 mt-1">
            <span>
              Length: {selectedCountry.minLength}-{selectedCountry.maxLength} digits
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export default CountryCodeSelector;