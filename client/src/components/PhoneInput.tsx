import React, { useState, useEffect } from 'react';
import { Phone, AlertCircle, CheckCircle } from 'lucide-react';
import { validatePhoneNumber, formatPhoneNumber, type Country } from '../utils/phoneValidation';

interface PhoneInputProps {
  selectedCountry: Country | null;
  phoneNumber: string;
  onPhoneNumberChange: (phoneNumber: string, isValid: boolean, formattedNumber?: string) => void;
  error?: string;
}

const PhoneInput: React.FC<PhoneInputProps> = ({
  selectedCountry,
  phoneNumber,
  onPhoneNumberChange,
  error: externalError
}) => {
  const [localError, setLocalError] = useState<string>('');
  const [isValid, setIsValid] = useState(false);
  const [formattedNumber, setFormattedNumber] = useState<string>('');

  useEffect(() => {
    if (selectedCountry && phoneNumber) {
      const validation = validatePhoneNumber(selectedCountry.dialCode, phoneNumber);
      setIsValid(validation.isValid);
      setLocalError(validation.error || '');
      setFormattedNumber(validation.formattedNumber || '');
      
      // Notify parent component
      onPhoneNumberChange(phoneNumber, validation.isValid, validation.formattedNumber);
    } else {
      setIsValid(false);
      setLocalError('');
      setFormattedNumber('');
      onPhoneNumberChange(phoneNumber, false);
    }
  }, [selectedCountry, phoneNumber]); // Removed onPhoneNumberChange to prevent infinite loop

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    // Allow only numbers, spaces, hyphens, parentheses, and plus signs
    const cleanedValue = value.replace(/[^\d\s\-\(\)\+]/g, '');
    onPhoneNumberChange(cleanedValue, false);
  };

  const displayError = externalError || localError;

  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-gray-300">
        Phone Number *
      </label>
      
      <div className="relative">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
          <Phone className="h-5 w-5 text-gray-400" />
        </div>
        
        <input
          type="tel"
          value={phoneNumber}
          onChange={handleInputChange}
          placeholder={selectedCountry ? `Enter your ${selectedCountry.name} phone number` : "Select country first"}
          disabled={!selectedCountry}
          className={`w-full pl-10 pr-12 py-3 border rounded-lg bg-gray-800 text-gray-100 placeholder-gray-500 dark:placeholder-gray-400 transition-colors ${
            displayError
              ? 'border-red-500 focus:ring-red-500'
              : isValid && phoneNumber
              ? 'border-green-500 focus:ring-green-500'
              : 'border-gray-600 focus:ring-blue-500'
          } ${!selectedCountry ? 'opacity-50 cursor-not-allowed' : ''}`}
        />
        
        {/* Validation Icon */}
        <div className="absolute inset-y-0 right-0 pr-3 flex items-center">
          {phoneNumber && selectedCountry && (
            <>
              {displayError && (
                <AlertCircle className="h-5 w-5 text-red-500" />
              )}
              {isValid && !displayError && (
                <CheckCircle className="h-5 w-5 text-green-500" />
              )}
            </>
          )}
        </div>
      </div>

      {/* Error Message */}
      {displayError && (
        <div className="flex items-center space-x-1 text-sm text-red-600 dark:text-red-400">
          <AlertCircle className="h-4 w-4" />
          <span>{displayError}</span>
        </div>
      )}

      {/* Success Message with Formatted Number */}
      {isValid && formattedNumber && !displayError && (
        <div className="flex items-center space-x-1 text-sm text-green-600 dark:text-green-400">
          <CheckCircle className="h-4 w-4" />
          <span>Valid number: </span>
          <span className="font-mono font-medium">{formattedNumber}</span>
        </div>
      )}

      {/* Formatting Help */}
      {selectedCountry && !phoneNumber && (
        <div className="text-sm text-gray-500 dark:text-gray-400">
          <span>Example: </span>
          <span className="font-mono">
            {selectedCountry.dialCode} {selectedCountry.format.replace(/X/g, '0')}
          </span>
        </div>
      )}
    </div>
  );
};

export default PhoneInput;