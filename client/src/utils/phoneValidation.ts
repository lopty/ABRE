// Phone number validation with country codes
export interface Country {
  name: string;
  code: string;
  dialCode: string;
  format: string;
  minLength: number;
  maxLength: number;
}

export const countries: Country[] = [
  { name: 'United States', code: 'US', dialCode: '+1', format: '(XXX) XXX-XXXX', minLength: 10, maxLength: 10 },
  { name: 'United Kingdom', code: 'GB', dialCode: '+44', format: 'XXXX XXX XXXX', minLength: 10, maxLength: 11 },
  { name: 'Canada', code: 'CA', dialCode: '+1', format: '(XXX) XXX-XXXX', minLength: 10, maxLength: 10 },
  { name: 'Australia', code: 'AU', dialCode: '+61', format: 'XXXX XXX XXX', minLength: 9, maxLength: 9 },
  { name: 'Germany', code: 'DE', dialCode: '+49', format: 'XXX XXXXXXX', minLength: 10, maxLength: 12 },
  { name: 'France', code: 'FR', dialCode: '+33', format: 'XX XX XX XX XX', minLength: 9, maxLength: 9 },
  { name: 'Italy', code: 'IT', dialCode: '+39', format: 'XXX XXX XXXX', minLength: 9, maxLength: 11 },
  { name: 'Spain', code: 'ES', dialCode: '+34', format: 'XXX XX XX XX', minLength: 9, maxLength: 9 },
  { name: 'Netherlands', code: 'NL', dialCode: '+31', format: 'X XXXX XXXX', minLength: 9, maxLength: 9 },
  { name: 'Belgium', code: 'BE', dialCode: '+32', format: 'XXX XX XX XX', minLength: 8, maxLength: 9 },
  { name: 'Switzerland', code: 'CH', dialCode: '+41', format: 'XX XXX XX XX', minLength: 9, maxLength: 9 },
  { name: 'Austria', code: 'AT', dialCode: '+43', format: 'XXX XXXXXXX', minLength: 10, maxLength: 13 },
  { name: 'Sweden', code: 'SE', dialCode: '+46', format: 'XX XXX XX XX', minLength: 9, maxLength: 9 },
  { name: 'Norway', code: 'NO', dialCode: '+47', format: 'XXX XX XXX', minLength: 8, maxLength: 8 },
  { name: 'Denmark', code: 'DK', dialCode: '+45', format: 'XX XX XX XX', minLength: 8, maxLength: 8 },
  { name: 'Finland', code: 'FI', dialCode: '+358', format: 'XX XXX XXXX', minLength: 9, maxLength: 10 },
  { name: 'Poland', code: 'PL', dialCode: '+48', format: 'XXX XXX XXX', minLength: 9, maxLength: 9 },
  { name: 'Czech Republic', code: 'CZ', dialCode: '+420', format: 'XXX XXX XXX', minLength: 9, maxLength: 9 },
  { name: 'Hungary', code: 'HU', dialCode: '+36', format: 'XX XXX XXXX', minLength: 9, maxLength: 9 },
  { name: 'Romania', code: 'RO', dialCode: '+40', format: 'XXX XXX XXX', minLength: 9, maxLength: 9 },
  { name: 'Bulgaria', code: 'BG', dialCode: '+359', format: 'XX XXX XXXX', minLength: 8, maxLength: 9 },
  { name: 'Croatia', code: 'HR', dialCode: '+385', format: 'XX XXX XXXX', minLength: 8, maxLength: 9 },
  { name: 'Slovenia', code: 'SI', dialCode: '+386', format: 'XX XXX XXX', minLength: 8, maxLength: 8 },
  { name: 'Slovakia', code: 'SK', dialCode: '+421', format: 'XXX XXX XXX', minLength: 9, maxLength: 9 },
  { name: 'Estonia', code: 'EE', dialCode: '+372', format: 'XXXX XXXX', minLength: 7, maxLength: 8 },
  { name: 'Latvia', code: 'LV', dialCode: '+371', format: 'XXXX XXXX', minLength: 8, maxLength: 8 },
  { name: 'Lithuania', code: 'LT', dialCode: '+370', format: 'XXX XXXXX', minLength: 8, maxLength: 8 },
  { name: 'Portugal', code: 'PT', dialCode: '+351', format: 'XXX XXX XXX', minLength: 9, maxLength: 9 },
  { name: 'Greece', code: 'GR', dialCode: '+30', format: 'XXX XXX XXXX', minLength: 10, maxLength: 10 },
  { name: 'Turkey', code: 'TR', dialCode: '+90', format: 'XXX XXX XX XX', minLength: 10, maxLength: 10 },
  { name: 'Russia', code: 'RU', dialCode: '+7', format: 'XXX XXX-XX-XX', minLength: 10, maxLength: 10 },
  { name: 'Ukraine', code: 'UA', dialCode: '+380', format: 'XX XXX XX XX', minLength: 9, maxLength: 9 },
  { name: 'Belarus', code: 'BY', dialCode: '+375', format: 'XX XXX-XX-XX', minLength: 9, maxLength: 9 },
  { name: 'Moldova', code: 'MD', dialCode: '+373', format: 'XXXX XXXX', minLength: 8, maxLength: 8 },
  { name: 'China', code: 'CN', dialCode: '+86', format: 'XXX XXXX XXXX', minLength: 11, maxLength: 11 },
  { name: 'Japan', code: 'JP', dialCode: '+81', format: 'XX-XXXX-XXXX', minLength: 10, maxLength: 11 },
  { name: 'South Korea', code: 'KR', dialCode: '+82', format: 'XX-XXXX-XXXX', minLength: 10, maxLength: 11 },
  { name: 'India', code: 'IN', dialCode: '+91', format: 'XXXXX XXXXX', minLength: 10, maxLength: 10 },
  { name: 'Pakistan', code: 'PK', dialCode: '+92', format: 'XXX XXXXXXX', minLength: 10, maxLength: 10 },
  { name: 'Bangladesh', code: 'BD', dialCode: '+880', format: 'XXXX-XXXXXX', minLength: 10, maxLength: 10 },
  { name: 'Sri Lanka', code: 'LK', dialCode: '+94', format: 'XX XXX XXXX', minLength: 9, maxLength: 9 },
  { name: 'Thailand', code: 'TH', dialCode: '+66', format: 'XX XXX XXXX', minLength: 9, maxLength: 9 },
  { name: 'Vietnam', code: 'VN', dialCode: '+84', format: 'XXX XXX XXXX', minLength: 9, maxLength: 10 },
  { name: 'Singapore', code: 'SG', dialCode: '+65', format: 'XXXX XXXX', minLength: 8, maxLength: 8 },
  { name: 'Malaysia', code: 'MY', dialCode: '+60', format: 'XX-XXX XXXX', minLength: 9, maxLength: 10 },
  { name: 'Indonesia', code: 'ID', dialCode: '+62', format: 'XXX-XXX-XXXX', minLength: 10, maxLength: 12 },
  { name: 'Philippines', code: 'PH', dialCode: '+63', format: 'XXX XXX XXXX', minLength: 10, maxLength: 10 },
  { name: 'Myanmar', code: 'MM', dialCode: '+95', format: 'XX XXX XXXX', minLength: 8, maxLength: 10 },
  { name: 'Cambodia', code: 'KH', dialCode: '+855', format: 'XX XXX XXXX', minLength: 8, maxLength: 9 },
  { name: 'Laos', code: 'LA', dialCode: '+856', format: 'XX XX XXX XXX', minLength: 8, maxLength: 10 },
  { name: 'Brunei', code: 'BN', dialCode: '+673', format: 'XXX XXXX', minLength: 7, maxLength: 7 },
  { name: 'Hong Kong', code: 'HK', dialCode: '+852', format: 'XXXX XXXX', minLength: 8, maxLength: 8 },
  { name: 'Macau', code: 'MO', dialCode: '+853', format: 'XXXX XXXX', minLength: 8, maxLength: 8 },
  { name: 'Taiwan', code: 'TW', dialCode: '+886', format: 'XXX XXX XXX', minLength: 9, maxLength: 9 },
  { name: 'North Korea', code: 'KP', dialCode: '+850', format: 'XXX XXXX XXXX', minLength: 11, maxLength: 11 },
  { name: 'Mongolia', code: 'MN', dialCode: '+976', format: 'XXXX XXXX', minLength: 8, maxLength: 8 },
  { name: 'Nepal', code: 'NP', dialCode: '+977', format: 'XXX-XXX-XXXX', minLength: 10, maxLength: 10 },
  { name: 'Bhutan', code: 'BT', dialCode: '+975', format: 'XX XX XX XX', minLength: 8, maxLength: 8 },
  { name: 'Maldives', code: 'MV', dialCode: '+960', format: 'XXX-XXXX', minLength: 7, maxLength: 7 },
  { name: 'Afghanistan', code: 'AF', dialCode: '+93', format: 'XX XXX XXXX', minLength: 9, maxLength: 9 },
  { name: 'Iran', code: 'IR', dialCode: '+98', format: 'XXX XXX XXXX', minLength: 10, maxLength: 10 },
  { name: 'Iraq', code: 'IQ', dialCode: '+964', format: 'XXX XXX XXXX', minLength: 10, maxLength: 10 },
  { name: 'Israel', code: 'IL', dialCode: '+972', format: 'XX-XXX-XXXX', minLength: 9, maxLength: 9 },
  { name: 'Jordan', code: 'JO', dialCode: '+962', format: 'X XXXX XXXX', minLength: 9, maxLength: 9 },
  { name: 'Lebanon', code: 'LB', dialCode: '+961', format: 'XX XXX XXX', minLength: 8, maxLength: 8 },
  { name: 'Syria', code: 'SY', dialCode: '+963', format: 'XXX XXX XXX', minLength: 9, maxLength: 9 },
  { name: 'Kuwait', code: 'KW', dialCode: '+965', format: 'XXXX XXXX', minLength: 8, maxLength: 8 },
  { name: 'Saudi Arabia', code: 'SA', dialCode: '+966', format: 'XX XXX XXXX', minLength: 9, maxLength: 9 },
  { name: 'Yemen', code: 'YE', dialCode: '+967', format: 'XXX XXX XXX', minLength: 9, maxLength: 9 },
  { name: 'Oman', code: 'OM', dialCode: '+968', format: 'XXXX XXXX', minLength: 8, maxLength: 8 },
  { name: 'United Arab Emirates', code: 'AE', dialCode: '+971', format: 'XX XXX XXXX', minLength: 9, maxLength: 9 },
  { name: 'Qatar', code: 'QA', dialCode: '+974', format: 'XXXX XXXX', minLength: 8, maxLength: 8 },
  { name: 'Bahrain', code: 'BH', dialCode: '+973', format: 'XXXX XXXX', minLength: 8, maxLength: 8 },
  { name: 'Egypt', code: 'EG', dialCode: '+20', format: 'XXX XXX XXXX', minLength: 10, maxLength: 11 },
  { name: 'Libya', code: 'LY', dialCode: '+218', format: 'XX-XXXXXXX', minLength: 9, maxLength: 9 },
  { name: 'Tunisia', code: 'TN', dialCode: '+216', format: 'XX XXX XXX', minLength: 8, maxLength: 8 },
  { name: 'Algeria', code: 'DZ', dialCode: '+213', format: 'XXX XX XX XX', minLength: 9, maxLength: 9 },
  { name: 'Morocco', code: 'MA', dialCode: '+212', format: 'XXX-XXXXXX', minLength: 9, maxLength: 9 },
  { name: 'Sudan', code: 'SD', dialCode: '+249', format: 'XXX XXX XXX', minLength: 9, maxLength: 9 },
  { name: 'South Sudan', code: 'SS', dialCode: '+211', format: 'XXX XXX XXX', minLength: 9, maxLength: 9 },
  { name: 'Ethiopia', code: 'ET', dialCode: '+251', format: 'XXX XXX XXXX', minLength: 9, maxLength: 9 },
  { name: 'Kenya', code: 'KE', dialCode: '+254', format: 'XXX XXXXXX', minLength: 9, maxLength: 9 },
  { name: 'Tanzania', code: 'TZ', dialCode: '+255', format: 'XXX XXX XXX', minLength: 9, maxLength: 9 },
  { name: 'Uganda', code: 'UG', dialCode: '+256', format: 'XXX XXXXXX', minLength: 9, maxLength: 9 },
  { name: 'Rwanda', code: 'RW', dialCode: '+250', format: 'XXX XXX XXX', minLength: 9, maxLength: 9 },
  { name: 'Burundi', code: 'BI', dialCode: '+257', format: 'XX XX XX XX', minLength: 8, maxLength: 8 },
  { name: 'Djibouti', code: 'DJ', dialCode: '+253', format: 'XX XX XX XX', minLength: 8, maxLength: 8 },
  { name: 'Somalia', code: 'SO', dialCode: '+252', format: 'XX XXX XXXX', minLength: 8, maxLength: 9 },
  { name: 'Eritrea', code: 'ER', dialCode: '+291', format: 'X XXX XXX', minLength: 7, maxLength: 7 },
  { name: 'South Africa', code: 'ZA', dialCode: '+27', format: 'XX XXX XXXX', minLength: 9, maxLength: 9 },
  { name: 'Nigeria', code: 'NG', dialCode: '+234', format: 'XXX XXX XXXX', minLength: 10, maxLength: 10 },
  { name: 'Ghana', code: 'GH', dialCode: '+233', format: 'XXX XXX XXXX', minLength: 9, maxLength: 9 },
  { name: 'Ivory Coast', code: 'CI', dialCode: '+225', format: 'XX XX XX XX XX', minLength: 10, maxLength: 10 },
  { name: 'Senegal', code: 'SN', dialCode: '+221', format: 'XX XXX XX XX', minLength: 9, maxLength: 9 },
  { name: 'Burkina Faso', code: 'BF', dialCode: '+226', format: 'XX XX XX XX', minLength: 8, maxLength: 8 },
  { name: 'Mali', code: 'ML', dialCode: '+223', format: 'XX XX XX XX', minLength: 8, maxLength: 8 },
  { name: 'Niger', code: 'NE', dialCode: '+227', format: 'XX XX XX XX', minLength: 8, maxLength: 8 },
  { name: 'Togo', code: 'TG', dialCode: '+228', format: 'XX XX XX XX', minLength: 8, maxLength: 8 },
  { name: 'Benin', code: 'BJ', dialCode: '+229', format: 'XX XX XX XX', minLength: 8, maxLength: 8 },
  { name: 'Guinea', code: 'GN', dialCode: '+224', format: 'XXX XXX XXX', minLength: 9, maxLength: 9 },
  { name: 'Guinea-Bissau', code: 'GW', dialCode: '+245', format: 'XXX XXXX', minLength: 7, maxLength: 7 },
  { name: 'Liberia', code: 'LR', dialCode: '+231', format: 'XXX XXX XXXX', minLength: 8, maxLength: 10 },
  { name: 'Sierra Leone', code: 'SL', dialCode: '+232', format: 'XX XXXXXX', minLength: 8, maxLength: 8 },
  { name: 'Gambia', code: 'GM', dialCode: '+220', format: 'XXX XXXX', minLength: 7, maxLength: 7 },
  { name: 'Cape Verde', code: 'CV', dialCode: '+238', format: 'XXX XX XX', minLength: 7, maxLength: 7 },
  { name: 'Cameroon', code: 'CM', dialCode: '+237', format: 'XXXX XXXX', minLength: 8, maxLength: 9 },
  { name: 'Central African Republic', code: 'CF', dialCode: '+236', format: 'XX XX XX XX', minLength: 8, maxLength: 8 },
  { name: 'Chad', code: 'TD', dialCode: '+235', format: 'XX XX XX XX', minLength: 8, maxLength: 8 },
  { name: 'Democratic Republic of Congo', code: 'CD', dialCode: '+243', format: 'XXX XXX XXX', minLength: 9, maxLength: 9 },
  { name: 'Republic of Congo', code: 'CG', dialCode: '+242', format: 'XX XXX XXXX', minLength: 9, maxLength: 9 },
  { name: 'Gabon', code: 'GA', dialCode: '+241', format: 'XX XX XX XX', minLength: 8, maxLength: 8 },
  { name: 'Equatorial Guinea', code: 'GQ', dialCode: '+240', format: 'XXX XXX XXX', minLength: 9, maxLength: 9 },
  { name: 'Sao Tome and Principe', code: 'ST', dialCode: '+239', format: 'XXX XXXX', minLength: 7, maxLength: 7 },
  { name: 'Angola', code: 'AO', dialCode: '+244', format: 'XXX XXX XXX', minLength: 9, maxLength: 9 },
  { name: 'Zambia', code: 'ZM', dialCode: '+260', format: 'XXX XXXXXX', minLength: 9, maxLength: 9 },
  { name: 'Zimbabwe', code: 'ZW', dialCode: '+263', format: 'XX XXX XXXX', minLength: 9, maxLength: 10 },
  { name: 'Malawi', code: 'MW', dialCode: '+265', format: 'XXX XX XXXX', minLength: 9, maxLength: 9 },
  { name: 'Mozambique', code: 'MZ', dialCode: '+258', format: 'XX XXX XXXX', minLength: 9, maxLength: 9 },
  { name: 'Madagascar', code: 'MG', dialCode: '+261', format: 'XX XX XXX XX', minLength: 9, maxLength: 9 },
  { name: 'Mauritius', code: 'MU', dialCode: '+230', format: 'XXXX XXXX', minLength: 8, maxLength: 8 },
  { name: 'Seychelles', code: 'SC', dialCode: '+248', format: 'X XX XX XX', minLength: 7, maxLength: 7 },
  { name: 'Comoros', code: 'KM', dialCode: '+269', format: 'XXX XX XX', minLength: 7, maxLength: 7 },
  { name: 'Mayotte', code: 'YT', dialCode: '+262', format: 'XXX XX XX XX', minLength: 9, maxLength: 9 },
  { name: 'Réunion', code: 'RE', dialCode: '+262', format: 'XXX XX XX XX', minLength: 9, maxLength: 9 },
  { name: 'Botswana', code: 'BW', dialCode: '+267', format: 'XX XXX XXX', minLength: 8, maxLength: 8 },
  { name: 'Namibia', code: 'NA', dialCode: '+264', format: 'XX XXX XXXX', minLength: 9, maxLength: 9 },
  { name: 'Lesotho', code: 'LS', dialCode: '+266', format: 'XX XXX XXX', minLength: 8, maxLength: 8 },
  { name: 'Swaziland', code: 'SZ', dialCode: '+268', format: 'XX XX XXXX', minLength: 8, maxLength: 8 },
  { name: 'Brazil', code: 'BR', dialCode: '+55', format: '(XX) XXXXX-XXXX', minLength: 10, maxLength: 11 },
  { name: 'Argentina', code: 'AR', dialCode: '+54', format: 'XXX XXX-XXXX', minLength: 10, maxLength: 11 },
  { name: 'Chile', code: 'CL', dialCode: '+56', format: 'X XXXX XXXX', minLength: 9, maxLength: 9 },
  { name: 'Colombia', code: 'CO', dialCode: '+57', format: 'XXX XXX XXXX', minLength: 10, maxLength: 10 },
  { name: 'Peru', code: 'PE', dialCode: '+51', format: 'XXX XXX XXX', minLength: 9, maxLength: 9 },
  { name: 'Venezuela', code: 'VE', dialCode: '+58', format: 'XXX-XXX-XXXX', minLength: 10, maxLength: 10 },
  { name: 'Ecuador', code: 'EC', dialCode: '+593', format: 'XX XXX XXXX', minLength: 9, maxLength: 9 },
  { name: 'Bolivia', code: 'BO', dialCode: '+591', format: 'XXXX XXXX', minLength: 8, maxLength: 8 },
  { name: 'Paraguay', code: 'PY', dialCode: '+595', format: 'XXX XXX XXX', minLength: 9, maxLength: 9 },
  { name: 'Uruguay', code: 'UY', dialCode: '+598', format: 'XXXX XXXX', minLength: 8, maxLength: 8 },
  { name: 'Guyana', code: 'GY', dialCode: '+592', format: 'XXX XXXX', minLength: 7, maxLength: 7 },
  { name: 'Suriname', code: 'SR', dialCode: '+597', format: 'XXX-XXXX', minLength: 7, maxLength: 7 },
  { name: 'French Guiana', code: 'GF', dialCode: '+594', format: 'XXX XX XX XX', minLength: 9, maxLength: 9 },
  { name: 'Mexico', code: 'MX', dialCode: '+52', format: 'XXX XXX XXXX', minLength: 10, maxLength: 10 },
  { name: 'Guatemala', code: 'GT', dialCode: '+502', format: 'XXXX XXXX', minLength: 8, maxLength: 8 },
  { name: 'Belize', code: 'BZ', dialCode: '+501', format: 'XXX-XXXX', minLength: 7, maxLength: 7 },
  { name: 'El Salvador', code: 'SV', dialCode: '+503', format: 'XXXX-XXXX', minLength: 8, maxLength: 8 },
  { name: 'Honduras', code: 'HN', dialCode: '+504', format: 'XXXX-XXXX', minLength: 8, maxLength: 8 },
  { name: 'Nicaragua', code: 'NI', dialCode: '+505', format: 'XXXX XXXX', minLength: 8, maxLength: 8 },
  { name: 'Costa Rica', code: 'CR', dialCode: '+506', format: 'XXXX XXXX', minLength: 8, maxLength: 8 },
  { name: 'Panama', code: 'PA', dialCode: '+507', format: 'XXXX-XXXX', minLength: 8, maxLength: 8 },
  { name: 'Cuba', code: 'CU', dialCode: '+53', format: 'XXXX XXXX', minLength: 8, maxLength: 8 },
  { name: 'Jamaica', code: 'JM', dialCode: '+1876', format: 'XXX-XXXX', minLength: 7, maxLength: 7 },
  { name: 'Haiti', code: 'HT', dialCode: '+509', format: 'XXXX XXXX', minLength: 8, maxLength: 8 },
  { name: 'Dominican Republic', code: 'DO', dialCode: '+1', format: '(XXX) XXX-XXXX', minLength: 10, maxLength: 10 },
  { name: 'Puerto Rico', code: 'PR', dialCode: '+1', format: '(XXX) XXX-XXXX', minLength: 10, maxLength: 10 },
  { name: 'Trinidad and Tobago', code: 'TT', dialCode: '+1868', format: 'XXX-XXXX', minLength: 7, maxLength: 7 },
  { name: 'Barbados', code: 'BB', dialCode: '+1246', format: 'XXX-XXXX', minLength: 7, maxLength: 7 },
  { name: 'Bahamas', code: 'BS', dialCode: '+1242', format: 'XXX-XXXX', minLength: 7, maxLength: 7 },
];

export function validatePhoneNumber(dialCode: string, phoneNumber: string): { isValid: boolean; error?: string; formattedNumber?: string } {
  // Generic error message to prevent gaming the system
  const genericError = 'Please enter a valid phone number';
  
  // Remove all non-numeric characters from phone number
  const cleanNumber = phoneNumber.replace(/\D/g, '');
  
  // Find the country by dial code
  const country = countries.find(c => c.dialCode === dialCode);
  
  if (!country) {
    return { isValid: false, error: genericError };
  }
  
  // Check if the number length is within the valid range
  if (cleanNumber.length < country.minLength || cleanNumber.length > country.maxLength) {
    return { isValid: false, error: genericError };
  }
  
  // Reject obvious fake numbers (all same digit like 1111111111, 2222222222)
  if (/^(\d)\1+$/.test(cleanNumber)) {
    return { isValid: false, error: genericError };
  }
  
  // Reject sequential numbers (1234567890, 0987654321)
  const sequential = '01234567890';
  const reverseSequential = '09876543210';
  if (sequential.includes(cleanNumber) || reverseSequential.includes(cleanNumber)) {
    return { isValid: false, error: genericError };
  }
  
  // Reject numbers with too many repeated digits (like 1112223333)
  const digitCounts: { [key: string]: number } = {};
  for (const digit of cleanNumber) {
    digitCounts[digit] = (digitCounts[digit] || 0) + 1;
  }
  const maxRepeats = Math.max(...Object.values(digitCounts));
  if (maxRepeats > cleanNumber.length * 0.6) {
    return { isValid: false, error: genericError };
  }
  
  // Country-specific validation (silent - just returns generic error)
  if (country.code === 'NG' && cleanNumber.length === 10) {
    if (!['7', '8', '9'].includes(cleanNumber[0])) {
      return { isValid: false, error: genericError };
    }
  }
  
  if (country.code === 'AE' && cleanNumber.length === 9) {
    if (!['5'].includes(cleanNumber[0])) {
      return { isValid: false, error: genericError };
    }
  }
  
  if ((country.code === 'US' || country.code === 'CA') && cleanNumber.length === 10) {
    if (['0', '1'].includes(cleanNumber[0])) {
      return { isValid: false, error: genericError };
    }
  }
  
  if (country.code === 'IN' && cleanNumber.length === 10) {
    if (!['6', '7', '8', '9'].includes(cleanNumber[0])) {
      return { isValid: false, error: genericError };
    }
  }
  
  // Format the number for display
  const formattedNumber = `${dialCode} ${cleanNumber}`;
  
  return { 
    isValid: true, 
    formattedNumber 
  };
}

export function formatPhoneNumber(dialCode: string, phoneNumber: string): string {
  const country = countries.find(c => c.dialCode === dialCode);
  if (!country) return phoneNumber;
  
  const cleanNumber = phoneNumber.replace(/\D/g, '');
  
  // Apply country-specific formatting
  let formatted = cleanNumber;
  let formatPattern = country.format;
  
  // Replace X's in format pattern with actual digits
  for (let i = 0; i < cleanNumber.length && formatPattern.includes('X'); i++) {
    formatPattern = formatPattern.replace('X', cleanNumber[i]);
  }
  
  // Remove remaining X's
  formatted = formatPattern.replace(/X/g, '');
  
  return formatted;
}

export function searchCountries(query: string): Country[] {
  const lowercaseQuery = query.toLowerCase();
  return countries.filter(country => 
    country.name.toLowerCase().includes(lowercaseQuery) ||
    country.code.toLowerCase().includes(lowercaseQuery) ||
    country.dialCode.includes(query)
  );
}