import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Mail, X, Eye, EyeOff, Loader2 } from 'lucide-react';
import { useToast } from '../hooks/use-toast';
import useErrorHandler from '../hooks/useErrorHandler';

const NewLogin = () => {
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading]   = useState(false);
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
        toast({ variant: 'destructive', title: 'Email Verification Required', description: error.response.data.message });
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
        body: JSON.stringify({ email: forgotPasswordEmail, type: 'organization' }),
      });
      const data = await response.json();
      if (!response.ok) { setResetError(data.message); return; }
      setResetEmailSent(true);
    } catch {
      setResetError('Unable to connect. Please try again.');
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
        body: JSON.stringify({ email: verificationEmail }),
      });
      const data = await response.json();
      if (response.ok) {
        toast({ title: 'Verification Email Sent', description: data.message });
        setShowEmailVerification(false);
      } else {
        toast({ variant: 'destructive', title: 'Error', description: data.message });
      }
    } catch {
      toast({ variant: 'destructive', title: 'Error', description: 'Failed to resend verification email' });
    } finally {
      setVerificationLoading(false);
    }
  };

  const inputClass = "w-full px-4 py-2.5 text-sm outline-none transition-all rounded-lg";
  const inputStyle = {
    backgroundColor: 'var(--theme-bg-tertiary)',
    border: '1px solid var(--theme-border-strong)',
    color: 'var(--theme-text-primary)',
  };

  return (
    <div
      className="fixed inset-0 flex"
      style={{ backgroundColor: 'var(--theme-bg-primary)' }}
    >
      {/* ── Left brand panel (desktop only) ── */}
      <div
        className="hidden lg:flex lg:w-5/12 flex-col items-center justify-center p-12 relative"
        style={{
          backgroundColor: 'var(--theme-bg-secondary)',
          borderRight: '1px solid var(--theme-border)',
        }}
      >
        <div className="max-w-xs w-full">
          {/* Wordmark */}
          <div className="mb-12">
            <h1
              className="text-5xl font-semibold tracking-widest mb-3"
              style={{ color: 'var(--theme-text-primary)', letterSpacing: '0.2em' }}
            >
              Al Basel Group
            </h1>
            <div
              className="h-px w-16 mb-4"
              style={{ backgroundColor: 'var(--theme-nav-active-color)' }}
            />
            <p
              className="text-sm font-medium leading-snug"
              style={{ color: 'var(--theme-text-secondary)' }}
            >
              Al Basel Group of Companies
            </p>
            <p
              className="text-xs mt-1"
              style={{ color: 'var(--theme-text-dim)' }}
            >
              Internal Management Platform
            </p>
          </div>

          {/* Subtle feature list */}
          <div className="space-y-3">
            {[
              'CRM & Deal Pipeline',
              'AI-Powered Virtual Manager',
              'Team & HR Management',
              'Property Inventory',
            ].map(feature => (
              <div key={feature} className="flex items-center gap-3">
                <span
                  className="w-1 h-1 rounded-full flex-shrink-0"
                  style={{ backgroundColor: 'var(--theme-nav-active-color)' }}
                />
                <span className="text-xs" style={{ color: 'var(--theme-text-dim)' }}>
                  {feature}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom label */}
        <p
          className="absolute bottom-8 text-xs"
          style={{ color: 'var(--theme-text-dim)' }}
        >
          © 2025 Al Basel Group of Companies
        </p>
      </div>

      {/* ── Right form panel ── */}
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-sm" data-testid="login-card">

          {/* Mobile header */}
          <div className="lg:hidden text-center mb-10">
            <h1
              className="text-3xl font-semibold tracking-widest mb-1"
              style={{ color: 'var(--theme-text-primary)', letterSpacing: '0.2em' }}
            >
              Al Basel Group
            </h1>
            <p className="text-xs" style={{ color: 'var(--theme-text-dim)' }}>
              Al Basel Group of Companies
            </p>
          </div>

          {/* Desktop header */}
          <div className="hidden lg:block mb-8">
            <h2
              className="text-xl font-semibold mb-1"
              style={{ color: 'var(--theme-text-primary)' }}
            >
              Welcome back
            </h2>
            <p className="text-sm" style={{ color: 'var(--theme-text-secondary)' }}>
              Sign in to your account to continue
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Email */}
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--theme-text-secondary)' }}>
                Email address
              </label>
              <div className="relative">
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  className={inputClass}
                  style={inputStyle}
                  onFocus={e => (e.currentTarget.style.borderColor = 'var(--theme-nav-active-color)')}
                  onBlur={e => (e.currentTarget.style.borderColor = 'var(--theme-border-strong)')}
                  placeholder="you@company.com"
                  required
                  data-testid="input-email"
                />
                <Mail size={15} className="absolute right-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--theme-text-dim)' }} />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--theme-text-secondary)' }}>
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className={inputClass}
                  style={{ ...inputStyle, paddingRight: '2.5rem' }}
                  onFocus={e => (e.currentTarget.style.borderColor = 'var(--theme-nav-active-color)')}
                  onBlur={e => (e.currentTarget.style.borderColor = 'var(--theme-border-strong)')}
                  placeholder="••••••••"
                  required
                  data-testid="input-password"
                />
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => setShowPassword(p => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 transition-colors"
                  style={{ color: 'var(--theme-text-dim)' }}
                  onMouseEnter={e => (e.currentTarget.style.color = 'var(--theme-text-secondary)')}
                  onMouseLeave={e => (e.currentTarget.style.color = 'var(--theme-text-dim)')}
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            {/* Remember + Forgot */}
            <div className="flex justify-between items-center pt-0.5">
              <label className="flex items-center gap-2 cursor-pointer" style={{ color: 'var(--theme-text-secondary)' }}>
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={e => setRememberMe(e.target.checked)}
                  className="rounded focus:ring-0 focus:ring-offset-0"
                  style={{ backgroundColor: 'var(--theme-bg-tertiary)', accentColor: 'var(--theme-nav-active-color)' }}
                  data-testid="checkbox-remember"
                />
                <span className="text-xs">Remember me</span>
              </label>
              <button
                type="button"
                onClick={() => setShowForgotPassword(true)}
                className="text-xs transition-colors"
                style={{ color: 'var(--theme-nav-active-color)' }}
                onMouseEnter={e => (e.currentTarget.style.opacity = '0.8')}
                onMouseLeave={e => (e.currentTarget.style.opacity = '1')}
                data-testid="button-forgot-password"
              >
                Forgot password?
              </button>
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="w-full font-medium py-2.5 rounded-lg transition-all text-sm flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed mt-2"
              style={{ backgroundColor: 'var(--theme-nav-active-color)', color: '#fff' }}
              onMouseEnter={e => { if (!loading) e.currentTarget.style.opacity = '0.9'; }}
              onMouseLeave={e => { if (!loading) e.currentTarget.style.opacity = '1'; }}
              data-testid="button-submit"
            >
              {loading ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  Signing in…
                </>
              ) : (
                'Sign in'
              )}
            </button>
          </form>
        </div>
      </div>

      {/* ── Forgot password modal ── */}
      {showForgotPassword && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div
            className="w-full max-w-md p-6 relative rounded-xl"
            style={{ backgroundColor: 'var(--theme-bg-secondary)', border: '1px solid var(--theme-border-strong)' }}
          >
            <button
              onClick={() => { setShowForgotPassword(false); setResetEmailSent(false); setResetError(''); }}
              className="absolute top-4 right-4 p-1 rounded transition-colors"
              style={{ color: 'var(--theme-text-dim)' }}
              onMouseEnter={e => (e.currentTarget.style.color = 'var(--theme-text-primary)')}
              onMouseLeave={e => (e.currentTarget.style.color = 'var(--theme-text-dim)')}
              data-testid="button-close-forgot"
            >
              <X size={18} />
            </button>

            <h3 className="text-base font-semibold mb-1" style={{ color: 'var(--theme-text-primary)' }}>
              Reset password
            </h3>

            {resetEmailSent ? (
              <div className="text-center py-6">
                <div
                  className="w-12 h-12 mx-auto mb-4 rounded-full flex items-center justify-center"
                  style={{ backgroundColor: 'rgba(52,211,153,0.12)' }}
                >
                  <Mail size={22} style={{ color: '#34d399' }} />
                </div>
                <p className="text-sm font-medium mb-1" style={{ color: 'var(--theme-text-primary)' }}>Check your inbox</p>
                <p className="text-xs" style={{ color: 'var(--theme-text-secondary)' }}>
                  We've sent password reset instructions to your email address.
                </p>
              </div>
            ) : (
              <form onSubmit={handleForgotPassword} className="space-y-4 mt-4">
                <p className="text-sm" style={{ color: 'var(--theme-text-secondary)' }}>
                  Enter your email and we'll send you a reset link.
                </p>
                <div className="relative">
                  <input
                    type="email"
                    value={forgotPasswordEmail}
                    onChange={e => setForgotPasswordEmail(e.target.value)}
                    className={inputClass}
                    style={inputStyle}
                    onFocus={e => (e.currentTarget.style.borderColor = 'var(--theme-nav-active-color)')}
                    onBlur={e => (e.currentTarget.style.borderColor = 'var(--theme-border-strong)')}
                    placeholder="Email address"
                    required
                  />
                  <Mail size={15} className="absolute right-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--theme-text-dim)' }} />
                </div>
                {resetError && (
                  <p className="text-xs" style={{ color: 'var(--theme-error)' }}>{resetError}</p>
                )}
                <button
                  type="submit"
                  disabled={resetLoading}
                  className="w-full font-medium py-2.5 rounded-lg transition-all text-sm flex items-center justify-center gap-2 disabled:opacity-50"
                  style={{ backgroundColor: 'var(--theme-nav-active-color)', color: '#fff' }}
                >
                  {resetLoading ? <><Loader2 size={15} className="animate-spin" />Sending…</> : 'Send reset link'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ── Email verification modal ── */}
      {showEmailVerification && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div
            className="w-full max-w-md p-6 relative rounded-xl"
            style={{ backgroundColor: 'var(--theme-bg-secondary)', border: '1px solid var(--theme-border-strong)' }}
          >
            <button
              onClick={() => setShowEmailVerification(false)}
              className="absolute top-4 right-4 p-1 rounded transition-colors"
              style={{ color: 'var(--theme-text-dim)' }}
              onMouseEnter={e => (e.currentTarget.style.color = 'var(--theme-text-primary)')}
              onMouseLeave={e => (e.currentTarget.style.color = 'var(--theme-text-dim)')}
            >
              <X size={18} />
            </button>
            <h3 className="text-base font-semibold mb-1" style={{ color: 'var(--theme-text-primary)' }}>
              Verify your email
            </h3>
            <p className="text-sm mb-5" style={{ color: 'var(--theme-text-secondary)' }}>
              Your email hasn't been verified yet. Check your inbox for the verification link.
            </p>
            <button
              onClick={handleResendVerification}
              disabled={verificationLoading}
              className="w-full font-medium py-2.5 rounded-lg transition-all text-sm flex items-center justify-center gap-2 disabled:opacity-50"
              style={{ backgroundColor: 'var(--theme-nav-active-color)', color: '#fff' }}
            >
              {verificationLoading ? <><Loader2 size={15} className="animate-spin" />Sending…</> : 'Resend verification email'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default NewLogin;
