import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { User, Lock, Mail, X, Loader2 } from 'lucide-react';
import { useToast } from '../hooks/use-toast';
import useErrorHandler from '../hooks/useErrorHandler';

const NewLogin = () => {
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
    <div className="fixed inset-0 flex items-center justify-center p-4 overflow-auto" style={{ backgroundColor: 'var(--theme-bg-primary)' }}>

      {showForgotPassword && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-md p-6 relative rounded-2xl" style={{ backgroundColor: 'var(--theme-bg-secondary)', border: '1px solid var(--theme-border-strong)' }}>
            <button 
              onClick={() => {
                setShowForgotPassword(false);
                setResetEmailSent(false);
                setResetError('');
              }}
              className="absolute top-4 right-4 transition-colors"
              style={{ color: 'var(--theme-text-muted)' }}
              onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--theme-text-primary)')}
              onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--theme-text-muted)')}
              data-testid="button-close-forgot"
            >
              <X size={20} />
            </button>

            <h3 className="text-lg font-semibold mb-4" style={{ color: 'var(--theme-text-primary)' }}>Reset Password</h3>
            
            {resetEmailSent ? (
              <div className="text-center py-4">
                <div className="w-12 h-12 mx-auto mb-4 rounded-full flex items-center justify-center" style={{ backgroundColor: 'rgba(52,211,153,0.15)' }}>
                  <Mail className="text-emerald-400" size={24} />
                </div>
                <p className="mb-2" style={{ color: 'var(--theme-text-primary)' }}>Check your email</p>
                <p className="text-sm" style={{ color: 'var(--theme-text-muted)' }}>We've sent password reset instructions to your email address.</p>
              </div>
            ) : (
              <form onSubmit={handleForgotPassword}>
                <p className="text-sm mb-4" style={{ color: 'var(--theme-text-muted)' }}>Enter your email address and we'll send you instructions to reset your password.</p>
                
                <div className="relative mb-4">
                  <input
                    type="email"
                    value={forgotPasswordEmail}
                    onChange={(e) => setForgotPasswordEmail(e.target.value)}
                    className="w-full px-4 py-3 text-sm outline-none transition-colors rounded-xl"
                    style={{ backgroundColor: 'var(--theme-bg-tertiary)', border: '1px solid var(--theme-border-strong)', color: 'var(--theme-text-primary)' }}
                    onFocus={(e) => (e.currentTarget.style.borderColor = 'rgba(138,180,248,0.5)')}
                    onBlur={(e) => (e.currentTarget.style.borderColor = 'var(--theme-border-strong)')}
                    placeholder="Enter your email"
                    required
                  />
                  <Mail size={16} className="absolute right-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--theme-text-dim)' }} />
                </div>

                {resetError && (
                  <p className="text-sm mb-4" style={{ color: 'var(--theme-error)' }}>{resetError}</p>
                )}

                <button
                  type="submit"
                  disabled={resetLoading}
                  className="w-full font-medium py-3 rounded-xl transition-all flex items-center justify-center gap-2 text-sm"
                  style={{ backgroundColor: 'var(--theme-accent)', color: 'var(--theme-accent-on)' }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--theme-accent-hover)')}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'var(--theme-accent)')}
                >
                  {resetLoading ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      Sending...
                    </>
                  ) : (
                    'Send Reset Link'
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {showEmailVerification && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-md p-6 relative rounded-2xl" style={{ backgroundColor: 'var(--theme-bg-secondary)', border: '1px solid var(--theme-border-strong)' }}>
            <button 
              onClick={() => setShowEmailVerification(false)}
              className="absolute top-4 right-4 transition-colors"
              style={{ color: 'var(--theme-text-muted)' }}
              onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--theme-text-primary)')}
              onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--theme-text-muted)')}
            >
              <X size={20} />
            </button>

            <h3 className="text-lg font-semibold mb-4" style={{ color: 'var(--theme-text-primary)' }}>Verify Your Email</h3>
            <p className="text-sm mb-4" style={{ color: 'var(--theme-text-muted)' }}>
              Your email address hasn't been verified yet. Please check your inbox for the verification link.
            </p>
            
            <button
              onClick={handleResendVerification}
              disabled={verificationLoading}
              className="w-full font-medium py-3 rounded-xl transition-all flex items-center justify-center gap-2 text-sm"
              style={{ backgroundColor: 'var(--theme-accent)', color: 'var(--theme-accent-on)' }}
              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--theme-accent-hover)')}
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'var(--theme-accent)')}
            >
              {verificationLoading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Sending...
                </>
              ) : (
                'Resend Verification Email'
              )}
            </button>
          </div>
        </div>
      )}

      <div className="w-full max-w-sm relative z-10" data-testid="login-card">
        
        <div className="flex flex-col items-center mb-10">
          <h1 className="text-3xl font-medium tracking-tight mb-2" style={{ color: 'var(--theme-text-primary)' }}>ABRE</h1>
          <p className="text-sm" style={{ color: 'var(--theme-text-muted)' }}>Sign in to continue</p>
        </div>

        <div className="p-8 rounded-2xl" style={{ backgroundColor: 'var(--theme-bg-secondary)', border: '1px solid var(--theme-border-strong)' }}>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="relative">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 text-sm outline-none transition-colors rounded-xl"
                style={{ backgroundColor: 'var(--theme-bg-tertiary)', border: '1px solid var(--theme-border-strong)', color: 'var(--theme-text-primary)' }}
                onFocus={(e) => (e.currentTarget.style.borderColor = 'rgba(138,180,248,0.5)')}
                onBlur={(e) => (e.currentTarget.style.borderColor = 'var(--theme-border-strong)')}
                placeholder="Email"
                required
                data-testid="input-email"
              />
              <User size={16} className="absolute right-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--theme-text-dim)' }} />
            </div>

            <div className="relative">
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 text-sm outline-none transition-colors rounded-xl"
                style={{ backgroundColor: 'var(--theme-bg-tertiary)', border: '1px solid var(--theme-border-strong)', color: 'var(--theme-text-primary)' }}
                onFocus={(e) => (e.currentTarget.style.borderColor = 'rgba(138,180,248,0.5)')}
                onBlur={(e) => (e.currentTarget.style.borderColor = 'var(--theme-border-strong)')}
                placeholder="Password"
                required
                data-testid="input-password"
              />
              <Lock size={16} className="absolute right-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--theme-text-dim)' }} />
            </div>

            <div className="flex justify-between items-center text-xs pt-1">
              <label className="flex items-center gap-2 cursor-pointer transition-colors" style={{ color: 'var(--theme-text-muted)' }}>
                <input 
                  type="checkbox" 
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-gray-600 text-blue-400 focus:ring-0 focus:ring-offset-0"
                  style={{ backgroundColor: 'var(--theme-bg-tertiary)' }}
                  data-testid="checkbox-remember"
                />
                Remember me
              </label>
              <button 
                type="button"
                onClick={() => setShowForgotPassword(true)}
                className="transition-colors"
                style={{ color: 'var(--theme-accent)' }}
                onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--theme-accent-hover)')}
                onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--theme-accent)')}
                data-testid="button-forgot-password"
              >
                Forgot password?
              </button>
            </div>
            
            <button 
              type="submit"
              disabled={loading}
              className="w-full font-medium py-3 rounded-xl transition-all text-sm flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ backgroundColor: 'var(--theme-accent)', color: 'var(--theme-accent-on)' }}
              onMouseEnter={(e) => { if (!loading) e.currentTarget.style.backgroundColor = 'var(--theme-accent-hover)'; }}
              onMouseLeave={(e) => { if (!loading) e.currentTarget.style.backgroundColor = 'var(--theme-accent)'; }}
              data-testid="button-submit"
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Signing in...
                </>
              ) : (
                'Sign in'
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default NewLogin;
