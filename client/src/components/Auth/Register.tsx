import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import useErrorHandler from '../../hooks/useErrorHandler';
import { User, Mail, Lock, Building, Upload, Image as ImageIcon } from 'lucide-react';
import { ThemeSwitcher } from '../ThemeSwitcher';

const Register = () => {
  const [organizationName, setOrganizationName] = useState('');
  const [companyEmail, setCompanyEmail] = useState('');
  const [userName, setUserName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [organizationLogo, setOrganizationLogo] = useState('');
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const { handleError, handleSuccess } = useErrorHandler();
  const navigate = useNavigate();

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

    setLoading(true);

    try {
      const result = await register(organizationName, companyEmail, password, userName, organizationLogo);
      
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
    <div className="min-h-screen flex items-center justify-center bg-theme">
      {/* Theme Switcher */}
      <ThemeSwitcher />

      {/* Register Card */}
      <div className="card-authentication mx-auto my-5" data-testid="register-card">
        <div className="p-8">
          <div className="p-2">
            {/* Logo */}
            <div className="text-center mb-4">
              <img 
                src="/team-it-icon.png" 
                alt="Al Basel Group Logo" 
                className="auth-logo mx-auto w-16 h-16 object-contain"
                onError={(e) => {
                  e.currentTarget.src = '/team-logo.webp';
                }}
              />
            </div>

            {/* Title */}
            <div className="text-center uppercase py-3 mb-4">
              <h2 className="text-xl font-semibold tracking-wider text-white">Register New Organization</h2>
            </div>

            {/* Register Form */}
            <form onSubmit={handleSubmit}>
              {/* Organization Name */}
              <div className="mb-4">
                <label htmlFor="organizationName" className="sr-only">Organization Name</label>
                <div className="relative">
                  <input
                    type="text"
                    id="organizationName"
                    value={organizationName}
                    onChange={(e) => setOrganizationName(e.target.value)}
                    className="teamit-input w-full pr-10"
                    placeholder="Organization Name"
                    required
                    data-testid="input-organization-name"
                  />
                  <div className="absolute right-3 top-3 text-white/60">
                    <Building size={18} />
                  </div>
                </div>
              </div>

              {/* Company Email */}
              <div className="mb-4">
                <label htmlFor="companyEmail" className="sr-only">Company Email</label>
                <div className="relative">
                  <input
                    type="email"
                    id="companyEmail"
                    value={companyEmail}
                    onChange={(e) => setCompanyEmail(e.target.value)}
                    className="teamit-input w-full pr-10"
                    placeholder="Company Email"
                    required
                    data-testid="input-company-email"
                  />
                  <div className="absolute right-3 top-3 text-white/60">
                    <Mail size={18} />
                  </div>
                </div>
              </div>

              {/* Admin Username */}
              <div className="mb-4">
                <label htmlFor="userName" className="sr-only">Admin Username</label>
                <div className="relative">
                  <input
                    type="text"
                    id="userName"
                    value={userName}
                    onChange={(e) => setUserName(e.target.value)}
                    className="teamit-input w-full pr-10"
                    placeholder="Admin Username"
                    required
                    data-testid="input-username"
                  />
                  <div className="absolute right-3 top-3 text-white/60">
                    <User size={18} />
                  </div>
                </div>
              </div>

              {/* Organization Logo Upload */}
              <div className="mb-4">
                <label className="block text-white/80 text-sm mb-2">Organization Logo (Optional)</label>
                <div className="flex items-center space-x-3">
                  <div className="flex-shrink-0">
                    <div className="h-12 w-12 overflow-hidden bg-white/10 border border-white/20 rounded flex items-center justify-center">
                      {organizationLogo ? (
                        <img src={organizationLogo} alt="Logo" className="h-full w-full object-cover" />
                      ) : (
                        <ImageIcon className="h-6 w-6 text-white/40" />
                      )}
                    </div>
                  </div>
                  <div className="flex-1">
                    <label className="cursor-pointer block">
                      <div className="flex items-center justify-center space-x-2 px-3 py-2 bg-white/10 border border-white/20 hover:bg-white/20 transition-colors rounded">
                        <Upload className="h-4 w-4 text-white/70" />
                        <span className="text-sm text-white/80">
                          Upload Logo
                        </span>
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
                </div>
              </div>

              {/* Password */}
              <div className="mb-4">
                <label htmlFor="password" className="sr-only">Password</label>
                <div className="relative">
                  <input
                    type="password"
                    id="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="teamit-input w-full pr-10"
                    placeholder="Password (minimum 6 characters)"
                    required
                    data-testid="input-password"
                  />
                  <div className="absolute right-3 top-3 text-white/60">
                    <Lock size={18} />
                  </div>
                </div>
              </div>

              {/* Confirm Password */}
              <div className="mb-6">
                <label htmlFor="confirmPassword" className="sr-only">Confirm Password</label>
                <div className="relative">
                  <input
                    type="password"
                    id="confirmPassword"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="teamit-input w-full pr-10"
                    placeholder="Confirm Password"
                    required
                    data-testid="input-confirm-password"
                  />
                  <div className="absolute right-3 top-3 text-white/60">
                    <Lock size={18} />
                  </div>
                </div>
              </div>

              {/* Register Button */}
              <button
                type="submit"
                disabled={loading}
                className="teamit-btn-primary w-full disabled:opacity-50"
                data-testid="button-submit"
              >
                {loading ? 'Creating Organization...' : 'Create Organization'}
              </button>
            </form>
          </div>
        </div>

        {/* Footer */}
        <div className="text-center py-3 border-t border-white/10">
          <p className="mb-0">
            <Link 
              to="/login" 
              className="text-yellow-400 hover:text-yellow-300 transition-colors text-sm"
              data-testid="link-login"
            >
              Already have an account? Sign in here
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Register;
