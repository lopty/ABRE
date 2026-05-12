import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Eye, EyeOff, CheckCircle, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { ThemeSwitcher } from './ThemeSwitcher';

const PasswordResetForm = () => {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [token, setToken] = useState('');
  const [accountType, setAccountType] = useState<'developer' | 'organization'>('organization');
  
  const [formData, setFormData] = useState({
    newPassword: '',
    confirmPassword: ''
  });

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const resetToken = urlParams.get('token');
    const type = urlParams.get('type') || 'organization';
    
    if (!resetToken) {
      setError('Invalid reset link. Please request a new password reset.');
      return;
    }
    
    setToken(resetToken);
    setAccountType(type as 'developer' | 'organization');
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    if (formData.newPassword !== formData.confirmPassword) {
      setError('Passwords do not match');
      setIsLoading(false);
      return;
    }

    if (formData.newPassword.length < 8) {
      setError('Password must be at least 8 characters long');
      setIsLoading(false);
      return;
    }

    try {
      const apiEndpoint = accountType === 'developer' ? '/api/developers/reset-password' : '/api/auth/reset-password';
      const response = await fetch(apiEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          newPassword: formData.newPassword
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to reset password');
      }

      setSuccess(true);
      toast.success('Password reset successfully! You can now login with your new password.');

      const redirectPath = accountType === 'developer' ? '/developers' : '/login';
      setTimeout(() => {
        navigate(redirectPath);
      }, 3000);
    } catch (error: any) {
      setError(error.message);
      toast.error(error.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-theme">
        <ThemeSwitcher />
        <div className="card-authentication max-w-md w-full">
          <div className="p-8 text-center">
            <div className="w-16 h-16 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-8 h-8 text-green-400" />
            </div>
            <h2 className="text-xl font-semibold text-white mb-2">
              Password Reset Complete
            </h2>
            <p className="text-white/70 mb-4">
              Your password has been successfully updated. You can now login with your new password.
            </p>
            <p className="text-sm text-white/60 mb-4">
              Redirecting to login page in 3 seconds...
            </p>
            <button
              onClick={() => navigate(accountType === 'developer' ? '/developers' : '/login')}
              className="teamit-btn-primary w-full"
              data-testid="button-continue"
            >
              Continue to Login
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-theme">
      <ThemeSwitcher />
      
      <div className="card-authentication max-w-md w-full" data-testid="reset-password-card">
        <div className="p-8">
          <div className="p-2">
            {/* Logo */}
            <div className="text-center mb-4">
              <img 
                src="/assets/images/logo-icon.png" 
                alt="Team-IT Logo" 
                className="w-16 h-16 mx-auto"
                onError={(e) => {
                  e.currentTarget.src = '/team-logo.webp';
                }}
              />
            </div>

            {/* Title */}
            <div className="text-center uppercase py-3 mb-4">
              <h2 className="text-xl font-semibold tracking-wider text-white">Set New Password</h2>
              <p className="text-white/70 text-sm normal-case mt-2">
                Create a new password for your {accountType === 'developer' ? 'developer' : 'organization'} account
              </p>
            </div>

            {error && (
              <div className="bg-red-500/20 border border-red-500/50 rounded p-3 mb-4">
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 text-red-300 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-red-200">{error}</p>
                </div>
              </div>
            )}

            {!token ? (
              <div className="bg-red-500/20 border border-red-500/50 rounded p-3">
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 text-red-300 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-red-200">
                    Invalid reset link. Please request a new password reset from the login page.
                  </p>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit}>
                {/* New Password */}
                <div className="mb-4">
                  <label htmlFor="newPassword" className="block text-white/80 text-sm mb-2">
                    New Password
                  </label>
                  <div className="relative">
                    <input
                      id="newPassword"
                      name="newPassword"
                      type={showPassword ? "text" : "password"}
                      placeholder="Enter new password (min 8 characters)"
                      value={formData.newPassword}
                      onChange={handleInputChange}
                      className="teamit-input w-full pr-20"
                      required
                      minLength={8}
                      data-testid="input-new-password"
                    />
                    <div className="absolute right-3 top-3 flex items-center gap-2">
                      <Lock size={18} className="text-white/60" />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="text-white/60 hover:text-white"
                      >
                        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Confirm Password */}
                <div className="mb-4">
                  <label htmlFor="confirmPassword" className="block text-white/80 text-sm mb-2">
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <input
                      id="confirmPassword"
                      name="confirmPassword"
                      type={showConfirmPassword ? "text" : "password"}
                      placeholder="Confirm new password"
                      value={formData.confirmPassword}
                      onChange={handleInputChange}
                      className="teamit-input w-full pr-20"
                      required
                      minLength={8}
                      data-testid="input-confirm-password"
                    />
                    <div className="absolute right-3 top-3 flex items-center gap-2">
                      <Lock size={18} className="text-white/60" />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="text-white/60 hover:text-white"
                      >
                        {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Password Requirements */}
                <div className="bg-blue-500/20 border border-blue-500/50 rounded p-3 mb-6">
                  <h4 className="font-medium text-sm text-blue-200 mb-1">
                    Password Requirements:
                  </h4>
                  <ul className="text-xs text-blue-300 space-y-1">
                    <li>• At least 8 characters long</li>
                    <li>• Use a combination of letters and numbers</li>
                    <li>• Avoid using common words or personal information</li>
                  </ul>
                </div>

                {/* Update Button */}
                <button
                  type="submit"
                  disabled={isLoading || !formData.newPassword || !formData.confirmPassword}
                  className="teamit-btn-primary w-full disabled:opacity-50 mb-3"
                  data-testid="button-submit"
                >
                  {isLoading ? 'Updating Password...' : 'Update Password'}
                </button>

                {/* Back to Login */}
                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => navigate(accountType === 'developer' ? '/developers' : '/login')}
                    className="text-yellow-400 hover:text-yellow-300 text-sm transition-colors"
                    data-testid="link-back-to-login"
                  >
                    Back to Login
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default PasswordResetForm;
