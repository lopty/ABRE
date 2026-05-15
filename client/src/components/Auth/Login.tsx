import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { User, Lock, Mail, X } from 'lucide-react';
import { useToast } from '../../hooks/use-toast';
import useErrorHandler from '../../hooks/useErrorHandler';
import { ThemeSwitcher } from '../ThemeSwitcher';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [forgotPasswordEmail, setForgotPasswordEmail] = useState('');
  const [resetLoading, setResetLoading] = useState(false);
  const [resetEmailSent, setResetEmailSent] = useState(false);
  const [resetError, setResetError] = useState('');
  const [showEmailVerification, setShowEmailVerification] = useState(false);
  const [verificationEmail, setVerificationEmail] = useState('');
  const [verificationLoading, setVerificationLoading] = useState(false);
  const { login } = useAuth();
  const { toast } = useToast();
  const { handleError } = useErrorHandler();
  const navigate = useNavigate();

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const resetToken = urlParams.get('token');
    
    if (resetToken) {
      navigate(`/reset-password?token=${resetToken}&type=organization`);
    }
  }, [navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login(email, password);
      window.location.href = '/dashboard';
    } catch (error: any) {
      if (error.response?.data?.emailVerificationRequired) {
        setVerificationEmail(email);
        setShowEmailVerification(true);
        toast({
          variant: "destructive",
          title: "Email Verification Required",
          description: error.response.data.message
        });
      } else {
        handleError(error, 'Login');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetLoading(true);
    setResetError('');

    try {
      const response = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          email: forgotPasswordEmail,
          type: 'organization'
        })
      });

      const data = await response.json();

      if (!response.ok) {
        setResetError(data.message);
        return;
      }

      setResetEmailSent(true);
      setResetError('');
    } catch (error) {
      console.error('Forgot password error:', error);
      setResetError("Unable to connect to the server. Please try again later.");
    } finally {
      setResetLoading(false);
    }
  };

  const handleResendVerification = async () => {
    setVerificationLoading(true);
    try {
      const response = await fetch('/api/auth/resend-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: verificationEmail })
      });

      const data = await response.json();

      if (response.ok) {
        toast({
          title: "Verification Email Sent",
          description: data.message
        });
        setShowEmailVerification(false);
      } else {
        toast({
          variant: "destructive",
          title: "Error",
          description: data.message
        });
      }
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to resend verification email"
      });
    } finally {
      setVerificationLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-theme">
      {/* Theme Switcher */}
      <ThemeSwitcher />

      {/* Login Card */}
      <div className="card-authentication mx-auto my-5" data-testid="login-card">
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
              <h2 className="text-xl font-semibold tracking-wider text-white">Sign In</h2>
            </div>

            {/* Login Form */}
            <form onSubmit={handleSubmit}>
              {/* Email Input */}
              <div className="mb-4">
                <label htmlFor="email" className="sr-only">Username or Email</label>
                <div className="relative">
                  <input
                    type="email"
                    id="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="teamit-input w-full pr-10"
                    placeholder="User name or Email"
                    required
                    data-testid="input-email"
                  />
                  <div className="absolute right-3 top-3 text-white/60">
                    <User size={18} />
                  </div>
                </div>
              </div>

              {/* Password Input */}
              <div className="mb-4">
                <label htmlFor="password" className="sr-only">Password</label>
                <div className="relative">
                  <input
                    type="password"
                    id="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="teamit-input w-full pr-10"
                    placeholder="Enter Password"
                    required
                    data-testid="input-password"
                  />
                  <div className="absolute right-3 top-3 text-white/60">
                    <Lock size={18} />
                  </div>
                </div>
              </div>

              {/* Remember Me & Forgot Password */}
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="remember-me"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 border-2 border-white/30 bg-transparent"
                    data-testid="checkbox-remember"
                  />
                  <label htmlFor="remember-me" className="ml-2 text-white/80 text-sm">
                    Remember me
                  </label>
                </div>
                <button
                  type="button"
                  onClick={() => setShowForgotPassword(true)}
                  className="text-white/80 hover:text-white text-sm transition-colors"
                  data-testid="button-forgot-password"
                >
                  Reset Password
                </button>
              </div>

              {/* Sign In Button */}
              <button
                type="submit"
                disabled={loading}
                className="teamit-btn-primary w-full disabled:opacity-50"
                data-testid="button-submit"
              >
                {loading ? 'Signing In...' : 'Sign In'}
              </button>
            </form>
          </div>
        </div>

        {/* Footer */}
        <div className="text-center py-3 border-t border-white/10">
          <p className="mb-0">
            <Link 
              to="/register" 
              className="text-yellow-400 hover:text-yellow-300 transition-colors text-sm"
              data-testid="link-register"
            >
              Register New User?
            </Link>
          </p>
        </div>
      </div>

      {/* Forgot Password Modal */}
      {showForgotPassword && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[9999] px-4">
          <div className="card-authentication max-w-md w-full">
            <button
              onClick={() => {
                setShowForgotPassword(false);
                setResetEmailSent(false);
                setForgotPasswordEmail('');
                setResetError('');
              }}
              className="absolute top-4 right-4 text-white/60 hover:text-white"
              data-testid="button-close-forgot"
            >
              <X size={24} />
            </button>

            <div className="p-8">
              <div className="text-center mb-6">
                <h3 className="text-xl font-semibold text-white mb-2">Reset Password</h3>
                <p className="text-white/70 text-sm">
                  {resetEmailSent 
                    ? "Check your email for reset instructions"
                    : "Enter your email address and we'll send you a link to reset your password"
                  }
                </p>
              </div>

              {!resetEmailSent ? (
                <form onSubmit={handleForgotPassword}>
                  <div className="mb-4">
                    <label htmlFor="resetEmail" className="block text-sm text-white/80 mb-2">
                      Email Address
                    </label>
                    <div className="relative">
                      <input
                        id="resetEmail"
                        type="email"
                        placeholder="Enter your email"
                        value={forgotPasswordEmail}
                        onChange={(e) => setForgotPasswordEmail(e.target.value)}
                        className="teamit-input w-full pr-10"
                        required
                        data-testid="input-reset-email"
                      />
                      <div className="absolute right-3 top-3 text-white/60">
                        <Mail size={18} />
                      </div>
                    </div>
                  </div>

                  {resetError && (
                    <div className="bg-red-500/20 border border-red-500/50 rounded p-3 mb-4">
                      <p className="text-sm text-red-200">{resetError}</p>
                    </div>
                  )}

                  <div className="bg-yellow-500/20 border border-yellow-500/50 rounded p-3 mb-4">
                    <p className="text-sm text-yellow-200">
                      <strong>Note:</strong> Only organization administrators can reset passwords via email.
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={resetLoading}
                    className="teamit-btn-primary w-full disabled:opacity-50"
                    data-testid="button-send-reset"
                  >
                    {resetLoading ? 'Sending...' : 'Send Reset Email'}
                  </button>
                </form>
              ) : (
                <div className="text-center">
                  <div className="w-16 h-16 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Mail className="h-8 w-8 text-green-400" />
                  </div>
                  <p className="text-white/70 mb-4">
                    If your email is associated with an organization admin account, 
                    you'll receive reset instructions shortly.
                  </p>
                  <button
                    onClick={() => {
                      setShowForgotPassword(false);
                      setResetEmailSent(false);
                      setForgotPasswordEmail('');
                      setResetError('');
                    }}
                    className="teamit-btn-primary w-full"
                    data-testid="button-close-success"
                  >
                    Close
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Email Verification Modal */}
      {showEmailVerification && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[9999] px-4">
          <div className="card-authentication max-w-md w-full">
            <button
              onClick={() => setShowEmailVerification(false)}
              className="absolute top-4 right-4 text-white/60 hover:text-white"
              data-testid="button-close-verification"
            >
              <X size={24} />
            </button>

            <div className="p-8">
              <div className="text-center mb-6">
                <div className="w-16 h-16 bg-yellow-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Mail className="h-8 w-8 text-yellow-400" />
                </div>
                <h3 className="text-xl font-semibold text-white mb-2">
                  Email Verification Required
                </h3>
                <p className="text-white/70 text-sm">
                  Please verify your email address before logging in. Check your inbox for a verification link.
                </p>
              </div>

              <div className="space-y-4">
                <div className="bg-blue-500/20 border border-blue-500/50 rounded p-3">
                  <p className="text-sm text-blue-200">
                    <strong>Email:</strong> {verificationEmail}
                  </p>
                </div>

                <button
                  onClick={handleResendVerification}
                  disabled={verificationLoading}
                  className="teamit-btn-primary w-full disabled:opacity-50"
                  data-testid="button-resend-verification"
                >
                  {verificationLoading ? 'Sending...' : 'Resend Verification Email'}
                </button>

                <button
                  onClick={() => setShowEmailVerification(false)}
                  className="w-full py-3 px-4 bg-white/10 hover:bg-white/20 text-white font-medium rounded transition-colors"
                  data-testid="button-cancel-verification"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Login;
