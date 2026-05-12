import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';
import { Shield, Eye, EyeOff, Lock, User, AlertTriangle } from 'lucide-react';

const AdminLogin: React.FC = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { user } = useAuth();

  // Default admin credentials
  const ADMIN_CREDENTIALS = {
    username: 'admin',
    password: 'admin123',
    superUsername: 'superadmin',
    superPassword: 'super123'
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Check admin credentials
      if (
        (username === ADMIN_CREDENTIALS.username && password === ADMIN_CREDENTIALS.password) ||
        (username === ADMIN_CREDENTIALS.superUsername && password === ADMIN_CREDENTIALS.superPassword)
      ) {
        // Store admin session
        localStorage.setItem('adminSession', 'true');
        localStorage.setItem('adminUser', username);
        
        toast.success('Admin login successful!');
        navigate('/19041999/platform');
      } else {
        toast.error('Invalid admin credentials');
      }
    } catch (error: any) {
      toast.error('Login failed');
    } finally {
      setLoading(false);
    }
  };

  // If already logged in as admin, redirect
  React.useEffect(() => {
    const adminSession = localStorage.getItem('adminSession');
    if (adminSession === 'true') {
      navigate('/19041999/platform');
    }
  }, [navigate]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-red-900 via-red-800 to-red-900 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <div className="flex justify-center">
            <div className="h-20 w-20 bg-gradient-to-br from-red-600 to-red-700 rounded-3xl flex items-center justify-center shadow-2xl">
              <Shield className="h-10 w-10 text-white" />
            </div>
          </div>
          <h2 className="mt-6 text-4xl font-bold text-white">Admin Portal</h2>
          <p className="mt-2 text-sm text-red-200">
            Secure system administration access
          </p>
        </div>

        {/* Security Warning Card */}
        <div className="bg-red-800/50 backdrop-blur-sm border border-red-600/30 rounded-2xl p-6 shadow-xl">
          <div className="flex items-center space-x-3 mb-4">
            <AlertTriangle className="h-5 w-5 text-yellow-400" />
            <h3 className="text-lg font-semibold text-white">Security Notice</h3>
          </div>
          <div className="space-y-3 text-sm">
            <div className="bg-red-700/50 rounded-lg p-3">
              <p className="text-red-200 font-medium">Restricted Access:</p>
              <p className="text-white">This portal is for authorized system administrators only.</p>
              <p className="text-white">Contact your system administrator for access credentials.</p>
            </div>
            <div className="bg-red-700/50 rounded-lg p-3">
              <p className="text-red-200 font-medium">Security Monitoring:</p>
              <p className="text-white">All access attempts are logged and monitored.</p>
              <p className="text-white">Unauthorized access is strictly prohibited.</p>
            </div>
          </div>
        </div>

        <div className="bg-white/10 backdrop-blur-xl rounded-3xl shadow-2xl border border-white/20 px-8 py-8">
          <form className="space-y-6" onSubmit={handleSubmit}>
            <div>
              <label htmlFor="username" className="monday-form-label">
                Admin Username
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <User className="h-5 w-5 text-red-300" />
                </div>
                <input
                  id="username"
                  name="username"
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="block w-full pl-10 pr-3 py-3 bg-white/20 border border-white/30 rounded-xl focus:outline-none focus:ring-2 focus:ring-white/50 focus:border-transparent transition-all duration-200 text-white placeholder-red-200"
                  placeholder="Enter admin username"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="monday-form-label">
                Admin Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-red-300" />
                </div>
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full pl-10 pr-10 py-3 bg-white/20 border border-white/30 rounded-xl focus:outline-none focus:ring-2 focus:ring-white/50 focus:border-transparent transition-all duration-200 text-white placeholder-red-200"
                  placeholder="Enter admin password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center"
                >
                  {showPassword ? (
                    <EyeOff className="h-5 w-5 text-red-300 hover:text-white transition-colors" />
                  ) : (
                    <Eye className="h-5 w-5 text-red-300 hover:text-white transition-colors" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex justify-center py-3 px-4 border border-transparent rounded-xl shadow-sm text-sm font-medium text-red-900 bg-white hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-white transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed transform hover:scale-105"
            >
              {loading ? (
                <div className="flex items-center">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-red-900 mr-2"></div>
                  Authenticating...
                </div>
              ) : (
                'Access Admin Panel'
              )}
            </button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-xs text-red-200">
              Authorized personnel only. All access is logged and monitored.
            </p>
          </div>
        </div>

        <div className="text-center">
          <button
            onClick={() => navigate('/')}
            className="text-red-200 hover:text-white transition-colors text-sm font-medium"
          >
            ← Back to Main Site
          </button>
        </div>
      </div>
    </div>
  );
};

export default AdminLogin;