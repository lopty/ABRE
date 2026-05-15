import { useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';
import useErrorHandler from '../hooks/useErrorHandler';
import { User, Mail, Lock, Building, Upload, Image as ImageIcon, Loader2, Phone, Globe, Search } from 'lucide-react';
import { validatePhoneNumber } from '../utils/phoneValidation';
const LogoIcon = () => (
  <img src="/team-it-icon.png" alt="Al Basel Group" className="w-16 h-16 object-contain" />
);

// Complete list of all countries sorted alphabetically
const countryCodes = [
  { code: '+93', country: 'Afghanistan', flag: '🇦🇫' },
  { code: '+355', country: 'Albania', flag: '🇦🇱' },
  { code: '+213', country: 'Algeria', flag: '🇩🇿' },
  { code: '+376', country: 'Andorra', flag: '🇦🇩' },
  { code: '+244', country: 'Angola', flag: '🇦🇴' },
  { code: '+1268', country: 'Antigua and Barbuda', flag: '🇦🇬' },
  { code: '+54', country: 'Argentina', flag: '🇦🇷' },
  { code: '+374', country: 'Armenia', flag: '🇦🇲' },
  { code: '+61', country: 'Australia', flag: '🇦🇺' },
  { code: '+43', country: 'Austria', flag: '🇦🇹' },
  { code: '+994', country: 'Azerbaijan', flag: '🇦🇿' },
  { code: '+1242', country: 'Bahamas', flag: '🇧🇸' },
  { code: '+973', country: 'Bahrain', flag: '🇧🇭' },
  { code: '+880', country: 'Bangladesh', flag: '🇧🇩' },
  { code: '+1246', country: 'Barbados', flag: '🇧🇧' },
  { code: '+375', country: 'Belarus', flag: '🇧🇾' },
  { code: '+32', country: 'Belgium', flag: '🇧🇪' },
  { code: '+501', country: 'Belize', flag: '🇧🇿' },
  { code: '+229', country: 'Benin', flag: '🇧🇯' },
  { code: '+975', country: 'Bhutan', flag: '🇧🇹' },
  { code: '+591', country: 'Bolivia', flag: '🇧🇴' },
  { code: '+387', country: 'Bosnia and Herzegovina', flag: '🇧🇦' },
  { code: '+267', country: 'Botswana', flag: '🇧🇼' },
  { code: '+55', country: 'Brazil', flag: '🇧🇷' },
  { code: '+673', country: 'Brunei', flag: '🇧🇳' },
  { code: '+359', country: 'Bulgaria', flag: '🇧🇬' },
  { code: '+226', country: 'Burkina Faso', flag: '🇧🇫' },
  { code: '+257', country: 'Burundi', flag: '🇧🇮' },
  { code: '+855', country: 'Cambodia', flag: '🇰🇭' },
  { code: '+237', country: 'Cameroon', flag: '🇨🇲' },
  { code: '+1', country: 'Canada', flag: '🇨🇦' },
  { code: '+238', country: 'Cape Verde', flag: '🇨🇻' },
  { code: '+236', country: 'Central African Republic', flag: '🇨🇫' },
  { code: '+235', country: 'Chad', flag: '🇹🇩' },
  { code: '+56', country: 'Chile', flag: '🇨🇱' },
  { code: '+86', country: 'China', flag: '🇨🇳' },
  { code: '+57', country: 'Colombia', flag: '🇨🇴' },
  { code: '+269', country: 'Comoros', flag: '🇰🇲' },
  { code: '+242', country: 'Congo', flag: '🇨🇬' },
  { code: '+243', country: 'Congo (DRC)', flag: '🇨🇩' },
  { code: '+506', country: 'Costa Rica', flag: '🇨🇷' },
  { code: '+385', country: 'Croatia', flag: '🇭🇷' },
  { code: '+53', country: 'Cuba', flag: '🇨🇺' },
  { code: '+357', country: 'Cyprus', flag: '🇨🇾' },
  { code: '+420', country: 'Czech Republic', flag: '🇨🇿' },
  { code: '+225', country: 'Côte d\'Ivoire', flag: '🇨🇮' },
  { code: '+45', country: 'Denmark', flag: '🇩🇰' },
  { code: '+253', country: 'Djibouti', flag: '🇩🇯' },
  { code: '+1767', country: 'Dominica', flag: '🇩🇲' },
  { code: '+1809', country: 'Dominican Republic', flag: '🇩🇴' },
  { code: '+593', country: 'Ecuador', flag: '🇪🇨' },
  { code: '+20', country: 'Egypt', flag: '🇪🇬' },
  { code: '+503', country: 'El Salvador', flag: '🇸🇻' },
  { code: '+240', country: 'Equatorial Guinea', flag: '🇬🇶' },
  { code: '+291', country: 'Eritrea', flag: '🇪🇷' },
  { code: '+372', country: 'Estonia', flag: '🇪🇪' },
  { code: '+268', country: 'Eswatini', flag: '🇸🇿' },
  { code: '+251', country: 'Ethiopia', flag: '🇪🇹' },
  { code: '+679', country: 'Fiji', flag: '🇫🇯' },
  { code: '+358', country: 'Finland', flag: '🇫🇮' },
  { code: '+33', country: 'France', flag: '🇫🇷' },
  { code: '+241', country: 'Gabon', flag: '🇬🇦' },
  { code: '+220', country: 'Gambia', flag: '🇬🇲' },
  { code: '+995', country: 'Georgia', flag: '🇬🇪' },
  { code: '+49', country: 'Germany', flag: '🇩🇪' },
  { code: '+233', country: 'Ghana', flag: '🇬🇭' },
  { code: '+30', country: 'Greece', flag: '🇬🇷' },
  { code: '+1473', country: 'Grenada', flag: '🇬🇩' },
  { code: '+502', country: 'Guatemala', flag: '🇬🇹' },
  { code: '+224', country: 'Guinea', flag: '🇬🇳' },
  { code: '+245', country: 'Guinea-Bissau', flag: '🇬🇼' },
  { code: '+592', country: 'Guyana', flag: '🇬🇾' },
  { code: '+509', country: 'Haiti', flag: '🇭🇹' },
  { code: '+504', country: 'Honduras', flag: '🇭🇳' },
  { code: '+852', country: 'Hong Kong', flag: '🇭🇰' },
  { code: '+36', country: 'Hungary', flag: '🇭🇺' },
  { code: '+354', country: 'Iceland', flag: '🇮🇸' },
  { code: '+91', country: 'India', flag: '🇮🇳' },
  { code: '+62', country: 'Indonesia', flag: '🇮🇩' },
  { code: '+98', country: 'Iran', flag: '🇮🇷' },
  { code: '+964', country: 'Iraq', flag: '🇮🇶' },
  { code: '+353', country: 'Ireland', flag: '🇮🇪' },
  { code: '+972', country: 'Israel', flag: '🇮🇱' },
  { code: '+39', country: 'Italy', flag: '🇮🇹' },
  { code: '+1876', country: 'Jamaica', flag: '🇯🇲' },
  { code: '+81', country: 'Japan', flag: '🇯🇵' },
  { code: '+962', country: 'Jordan', flag: '🇯🇴' },
  { code: '+7', country: 'Kazakhstan', flag: '🇰🇿' },
  { code: '+254', country: 'Kenya', flag: '🇰🇪' },
  { code: '+686', country: 'Kiribati', flag: '🇰🇮' },
  { code: '+965', country: 'Kuwait', flag: '🇰🇼' },
  { code: '+996', country: 'Kyrgyzstan', flag: '🇰🇬' },
  { code: '+856', country: 'Laos', flag: '🇱🇦' },
  { code: '+371', country: 'Latvia', flag: '🇱🇻' },
  { code: '+961', country: 'Lebanon', flag: '🇱🇧' },
  { code: '+266', country: 'Lesotho', flag: '🇱🇸' },
  { code: '+231', country: 'Liberia', flag: '🇱🇷' },
  { code: '+218', country: 'Libya', flag: '🇱🇾' },
  { code: '+423', country: 'Liechtenstein', flag: '🇱🇮' },
  { code: '+370', country: 'Lithuania', flag: '🇱🇹' },
  { code: '+352', country: 'Luxembourg', flag: '🇱🇺' },
  { code: '+853', country: 'Macau', flag: '🇲🇴' },
  { code: '+261', country: 'Madagascar', flag: '🇲🇬' },
  { code: '+265', country: 'Malawi', flag: '🇲🇼' },
  { code: '+60', country: 'Malaysia', flag: '🇲🇾' },
  { code: '+960', country: 'Maldives', flag: '🇲🇻' },
  { code: '+223', country: 'Mali', flag: '🇲🇱' },
  { code: '+356', country: 'Malta', flag: '🇲🇹' },
  { code: '+692', country: 'Marshall Islands', flag: '🇲🇭' },
  { code: '+222', country: 'Mauritania', flag: '🇲🇷' },
  { code: '+230', country: 'Mauritius', flag: '🇲🇺' },
  { code: '+52', country: 'Mexico', flag: '🇲🇽' },
  { code: '+691', country: 'Micronesia', flag: '🇫🇲' },
  { code: '+373', country: 'Moldova', flag: '🇲🇩' },
  { code: '+377', country: 'Monaco', flag: '🇲🇨' },
  { code: '+976', country: 'Mongolia', flag: '🇲🇳' },
  { code: '+382', country: 'Montenegro', flag: '🇲🇪' },
  { code: '+212', country: 'Morocco', flag: '🇲🇦' },
  { code: '+258', country: 'Mozambique', flag: '🇲🇿' },
  { code: '+95', country: 'Myanmar', flag: '🇲🇲' },
  { code: '+264', country: 'Namibia', flag: '🇳🇦' },
  { code: '+674', country: 'Nauru', flag: '🇳🇷' },
  { code: '+977', country: 'Nepal', flag: '🇳🇵' },
  { code: '+31', country: 'Netherlands', flag: '🇳🇱' },
  { code: '+64', country: 'New Zealand', flag: '🇳🇿' },
  { code: '+505', country: 'Nicaragua', flag: '🇳🇮' },
  { code: '+227', country: 'Niger', flag: '🇳🇪' },
  { code: '+234', country: 'Nigeria', flag: '🇳🇬' },
  { code: '+850', country: 'North Korea', flag: '🇰🇵' },
  { code: '+389', country: 'North Macedonia', flag: '🇲🇰' },
  { code: '+47', country: 'Norway', flag: '🇳🇴' },
  { code: '+968', country: 'Oman', flag: '🇴🇲' },
  { code: '+92', country: 'Pakistan', flag: '🇵🇰' },
  { code: '+680', country: 'Palau', flag: '🇵🇼' },
  { code: '+970', country: 'Palestine', flag: '🇵🇸' },
  { code: '+507', country: 'Panama', flag: '🇵🇦' },
  { code: '+675', country: 'Papua New Guinea', flag: '🇵🇬' },
  { code: '+595', country: 'Paraguay', flag: '🇵🇾' },
  { code: '+51', country: 'Peru', flag: '🇵🇪' },
  { code: '+63', country: 'Philippines', flag: '🇵🇭' },
  { code: '+48', country: 'Poland', flag: '🇵🇱' },
  { code: '+351', country: 'Portugal', flag: '🇵🇹' },
  { code: '+974', country: 'Qatar', flag: '🇶🇦' },
  { code: '+40', country: 'Romania', flag: '🇷🇴' },
  { code: '+7', country: 'Russia', flag: '🇷🇺' },
  { code: '+250', country: 'Rwanda', flag: '🇷🇼' },
  { code: '+1869', country: 'Saint Kitts and Nevis', flag: '🇰🇳' },
  { code: '+1758', country: 'Saint Lucia', flag: '🇱🇨' },
  { code: '+1784', country: 'Saint Vincent', flag: '🇻🇨' },
  { code: '+685', country: 'Samoa', flag: '🇼🇸' },
  { code: '+378', country: 'San Marino', flag: '🇸🇲' },
  { code: '+239', country: 'São Tomé and Príncipe', flag: '🇸🇹' },
  { code: '+966', country: 'Saudi Arabia', flag: '🇸🇦' },
  { code: '+221', country: 'Senegal', flag: '🇸🇳' },
  { code: '+381', country: 'Serbia', flag: '🇷🇸' },
  { code: '+248', country: 'Seychelles', flag: '🇸🇨' },
  { code: '+232', country: 'Sierra Leone', flag: '🇸🇱' },
  { code: '+65', country: 'Singapore', flag: '🇸🇬' },
  { code: '+421', country: 'Slovakia', flag: '🇸🇰' },
  { code: '+386', country: 'Slovenia', flag: '🇸🇮' },
  { code: '+677', country: 'Solomon Islands', flag: '🇸🇧' },
  { code: '+252', country: 'Somalia', flag: '🇸🇴' },
  { code: '+27', country: 'South Africa', flag: '🇿🇦' },
  { code: '+82', country: 'South Korea', flag: '🇰🇷' },
  { code: '+211', country: 'South Sudan', flag: '🇸🇸' },
  { code: '+34', country: 'Spain', flag: '🇪🇸' },
  { code: '+94', country: 'Sri Lanka', flag: '🇱🇰' },
  { code: '+249', country: 'Sudan', flag: '🇸🇩' },
  { code: '+597', country: 'Suriname', flag: '🇸🇷' },
  { code: '+46', country: 'Sweden', flag: '🇸🇪' },
  { code: '+41', country: 'Switzerland', flag: '🇨🇭' },
  { code: '+963', country: 'Syria', flag: '🇸🇾' },
  { code: '+886', country: 'Taiwan', flag: '🇹🇼' },
  { code: '+992', country: 'Tajikistan', flag: '🇹🇯' },
  { code: '+255', country: 'Tanzania', flag: '🇹🇿' },
  { code: '+66', country: 'Thailand', flag: '🇹🇭' },
  { code: '+670', country: 'Timor-Leste', flag: '🇹🇱' },
  { code: '+228', country: 'Togo', flag: '🇹🇬' },
  { code: '+676', country: 'Tonga', flag: '🇹🇴' },
  { code: '+1868', country: 'Trinidad and Tobago', flag: '🇹🇹' },
  { code: '+216', country: 'Tunisia', flag: '🇹🇳' },
  { code: '+90', country: 'Turkey', flag: '🇹🇷' },
  { code: '+993', country: 'Turkmenistan', flag: '🇹🇲' },
  { code: '+688', country: 'Tuvalu', flag: '🇹🇻' },
  { code: '+256', country: 'Uganda', flag: '🇺🇬' },
  { code: '+380', country: 'Ukraine', flag: '🇺🇦' },
  { code: '+971', country: 'United Arab Emirates', flag: '🇦🇪' },
  { code: '+44', country: 'United Kingdom', flag: '🇬🇧' },
  { code: '+1', country: 'United States', flag: '🇺🇸' },
  { code: '+598', country: 'Uruguay', flag: '🇺🇾' },
  { code: '+998', country: 'Uzbekistan', flag: '🇺🇿' },
  { code: '+678', country: 'Vanuatu', flag: '🇻🇺' },
  { code: '+379', country: 'Vatican City', flag: '🇻🇦' },
  { code: '+58', country: 'Venezuela', flag: '🇻🇪' },
  { code: '+84', country: 'Vietnam', flag: '🇻🇳' },
  { code: '+967', country: 'Yemen', flag: '🇾🇪' },
  { code: '+260', country: 'Zambia', flag: '🇿🇲' },
  { code: '+263', country: 'Zimbabwe', flag: '🇿🇼' },
];

const NewRegister = () => {
  const [organizationName, setOrganizationName] = useState('');
  const [companyEmail, setCompanyEmail] = useState('');
  const [userName, setUserName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [organizationLogo, setOrganizationLogo] = useState('');
  const [countryCode, setCountryCode] = useState('+1');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [website, setWebsite] = useState('');
  const [loading, setLoading] = useState(false);
  const [countrySearch, setCountrySearch] = useState('');
  const [showCountryDropdown, setShowCountryDropdown] = useState(false);
  const { register } = useAuth();
  const { handleError, handleSuccess } = useErrorHandler();
  const navigate = useNavigate();

  const getCountryFromCode = (code: string) => {
    const found = countryCodes.find(c => c.code === code);
    return found?.country || 'Unknown';
  };

  const selectedCountry = useMemo(() => {
    return countryCodes.find(c => c.code === countryCode);
  }, [countryCode]);

  const filteredCountries = useMemo(() => {
    if (!countrySearch) return countryCodes;
    const search = countrySearch.toLowerCase();
    return countryCodes.filter(c => 
      c.country.toLowerCase().includes(search) || 
      c.code.includes(search)
    );
  }, [countrySearch]);

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        toast.error('Logo file size must be less than 5MB');
        return;
      }
      
      if (!file.type.startsWith('image/')) {
        toast.error('Please select a valid image file');
        return;
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        setOrganizationLogo(e.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (password !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }

    if (password.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }

    // Validate phone number
    const phoneValidation = validatePhoneNumber(countryCode, phoneNumber);
    if (!phoneValidation.isValid) {
      toast.error(phoneValidation.error || 'Please enter a valid phone number');
      return;
    }

    setLoading(true);

    try {
      const country = getCountryFromCode(countryCode);
      const result = await register(organizationName, companyEmail, password, userName, organizationLogo, countryCode, phoneNumber, country, website);
      
      if (result?.verificationRequired) {
        toast.success('Registration successful! Please check your email to verify your account before logging in.');
        navigate('/login', { 
          state: { 
            message: 'Registration successful! Please check your email to verify your account before logging in.',
            email: companyEmail
          }
        });
      } else {
        handleSuccess('Organization registered successfully!');
        navigate('/dashboard');
      }
    } catch (error: any) {
      handleError(error, 'Registration');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-2 relative bg-[#111013] bg-[url('https://images.unsplash.com/photo-1497366216548-37526070297c?q=80&w=2301&auto=format&fit=crop')] bg-cover bg-center">
      <div className="absolute inset-0 bg-gray-900/70 backdrop-blur-sm"></div>

      {/* Register Card - Compact */}
      <div className="w-full max-w-md bg-white/90 dark:bg-[#25262B]/90 backdrop-blur-md border border-white/5 rounded-lg shadow-2xl relative z-10 p-5 animate-in fade-in slide-in-from-bottom-4 duration-500 max-h-[95vh] overflow-y-auto" data-testid="register-card">
        
        {/* Logo */}
        <div className="flex justify-center mb-3">
          <LogoIcon />
        </div>

        <h2 className="text-lg font-bold text-white mb-4 tracking-wide uppercase text-center">
          Register New Organization
        </h2>

        <form onSubmit={handleSubmit} className="space-y-2.5">
          {/* Organization Name */}
          <div className="relative group">
            <input
              type="text"
              value={organizationName}
              onChange={(e) => setOrganizationName(e.target.value)}
              className="w-full bg-[#2C2E33] border border-gray-700 text-gray-200 px-3 py-2 text-sm focus:border-purple-500 outline-none transition-colors rounded"
              placeholder="Organization Name"
              required
              data-testid="input-organization-name"
            />
            <Building size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500"/>
          </div>

          {/* Company Email */}
          <div className="relative group">
            <input
              type="email"
              value={companyEmail}
              onChange={(e) => setCompanyEmail(e.target.value)}
              className="w-full bg-[#2C2E33] border border-gray-700 text-gray-200 px-3 py-2 text-sm focus:border-purple-500 outline-none transition-colors rounded"
              placeholder="Company Email"
              required
              data-testid="input-company-email"
            />
            <Mail size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500"/>
          </div>

          {/* Admin Username */}
          <div className="relative group">
            <input
              type="text"
              value={userName}
              onChange={(e) => setUserName(e.target.value)}
              className="w-full bg-[#2C2E33] border border-gray-700 text-gray-200 px-3 py-2 text-sm focus:border-purple-500 outline-none transition-colors rounded"
              placeholder="Admin Username"
              required
              data-testid="input-username"
            />
            <User size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500"/>
          </div>

          {/* Phone Number with Searchable Country Code */}
          <div className="flex gap-2">
            <div className="relative">
              <div
                onClick={() => setShowCountryDropdown(!showCountryDropdown)}
                className="w-24 bg-[#2C2E33] border border-gray-700 text-gray-200 px-2 py-2 text-sm focus:border-purple-500 outline-none transition-colors rounded flex items-center justify-between cursor-pointer"
                data-testid="btn-country-code"
              >
                <span>{selectedCountry?.flag} {countryCode}</span>
                <span className="text-gray-500 text-xs">▼</span>
              </div>
              
              {showCountryDropdown && (
                <>
                  <div 
                    className="fixed inset-0" 
                    style={{ zIndex: 99 }}
                    onClick={() => {
                      setShowCountryDropdown(false);
                      setCountrySearch('');
                    }}
                  />
                  <div 
                    className="absolute top-full left-0 mt-1 w-64 bg-[#2C2E33] border border-gray-600 rounded shadow-lg"
                    style={{ zIndex: 100, maxHeight: '280px' }}
                  >
                    <div className="p-2 border-b border-gray-600 bg-[#2C2E33]">
                      <div className="relative">
                        <input
                          type="text"
                          value={countrySearch}
                          onChange={(e) => setCountrySearch(e.target.value)}
                          placeholder="Search country..."
                          className="w-full bg-[#1A1B1E] border border-gray-600 text-gray-200 px-3 py-1.5 text-sm rounded outline-none"
                          autoFocus
                          data-testid="input-country-search"
                        />
                        <Search size={12} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400" />
                      </div>
                    </div>
                    <div style={{ maxHeight: '220px', overflowY: 'scroll' }}>
                      {filteredCountries.map((c, index) => (
                        <div
                          key={`${c.code}-${c.country}-${index}`}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setCountryCode(c.code);
                            setShowCountryDropdown(false);
                            setCountrySearch('');
                          }}
                          className="w-full text-left px-3 py-2 text-sm hover:bg-[#3A3B40] text-gray-200 flex items-center gap-2 cursor-pointer select-none"
                        >
                          <span>{c.flag}</span>
                          <span className="flex-1 truncate">{c.country}</span>
                          <span className="text-gray-500 text-xs">{c.code}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
            <div className="relative flex-1">
              <input
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                className="w-full bg-[#2C2E33] border border-gray-700 text-gray-200 px-3 py-2 text-sm focus:border-purple-500 outline-none transition-colors rounded"
                placeholder="Phone Number"
                required
                data-testid="input-phone-number"
              />
              <Phone size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500"/>
            </div>
          </div>

          {/* Company Website (Optional) */}
          <div className="relative group">
            <input
              type="text"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              className="w-full bg-[#2C2E33] border border-gray-700 text-gray-200 px-3 py-2 text-sm focus:border-purple-500 outline-none transition-colors rounded"
              placeholder="Company Website (Optional)"
              data-testid="input-website"
            />
            <Globe size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500"/>
          </div>

          {/* Organization Logo Upload - Compact */}
          <div className="flex gap-2 items-center">
            <div className="w-10 h-10 bg-[#2C2E33] border border-gray-700 rounded flex items-center justify-center overflow-hidden flex-shrink-0">
              {organizationLogo ? (
                <img src={organizationLogo} alt="Logo" className="w-full h-full object-cover" />
              ) : (
                <ImageIcon size={16} className="text-gray-500" />
              )}
            </div>
            <label className="flex-1 cursor-pointer">
              <div className="flex items-center justify-center gap-2 h-10 bg-gray-700 dark:bg-[#3A3B40] border border-gray-600 text-gray-300 text-xs rounded hover:bg-gray-300 dark:hover:bg-[#45464d] transition-colors">
                <Upload size={12} />
                <span>Upload Logo (Optional)</span>
              </div>
              <input
                type="file"
                accept="image/*"
                onChange={handleLogoChange}
                className="hidden"
                data-testid="input-logo"
              />
            </label>
          </div>

          {/* Password Fields - Side by Side */}
          <div className="grid grid-cols-2 gap-2">
            <div className="relative group">
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-[#2C2E33] border border-gray-700 text-gray-200 px-3 py-2 text-sm focus:border-purple-500 outline-none transition-colors rounded"
                placeholder="Password"
                required
                data-testid="input-password"
              />
              <Lock size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500"/>
            </div>

            <div className="relative group">
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full bg-[#2C2E33] border border-gray-700 text-gray-200 px-3 py-2 text-sm focus:border-purple-500 outline-none transition-colors rounded"
                placeholder="Confirm Password"
                required
                data-testid="input-confirm-password"
              />
              <Lock size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500"/>
            </div>
          </div>
          
          {/* Register Button */}
          <button 
            type="submit"
            disabled={loading}
            className="w-full bg-[#8B5CF6] hover:bg-[#7C3AED] disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold py-2.5 rounded transition-all mt-3 uppercase tracking-wider text-sm flex items-center justify-center gap-2"
            data-testid="button-submit"
          >
            {loading ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                Creating...
              </>
            ) : (
              'Create Organization'
            )}
          </button>
        </form>

        {/* Footer */}
        <div className="mt-4 pt-3 border-t border-gray-700/50 text-center">
          <Link 
            to="/login" 
            className="text-[#FBBF24] hover:text-[#F59E0B] text-sm transition-colors"
            data-testid="link-login"
          >
            Already have an account? Sign in
          </Link>
        </div>
      </div>

    </div>
  );
};

export default NewRegister;
