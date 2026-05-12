import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';
import { 
  Link2, Unlink, ExternalLink, 
  AlertCircle, CheckCircle2, Loader2, Mail, Settings, Eye, EyeOff
} from 'lucide-react';
import { SiGmail, SiGooglecalendar, SiAsana } from 'react-icons/si';
import TelegramSettings from './TelegramSettings';

interface BusinessEmailConfig {
  id: string;
  emailAddress: string;
  displayName: string | null;
  imapHost: string;
  imapPort: number;
  imapSecure: boolean;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  username: string;
  isActive: boolean;
  createdAt: string;
}

interface IntegrationStatus {
  provider: string;
  name: string;
  icon: string;
  description: string;
  isConnected: boolean;
  accountEmail: string | null;
  accountName: string | null;
  connectedAt: string | null;
  lastSyncedAt: string | null;
  isConfigured: boolean;
}

const PROVIDER_ICONS: Record<string, React.ReactNode> = {
  'gmail': <SiGmail className="h-6 w-6" />,
  'google-calendar': <SiGooglecalendar className="h-6 w-6" />,
  'outlook': <Mail className="h-6 w-6" />,
  'asana': <SiAsana className="h-6 w-6" />
};

const PROVIDER_COLORS: Record<string, string> = {
  'gmail': 'text-[#EA4335]',
  'google-calendar': 'text-[#4285F4]',
  'outlook': 'text-[#0078D4]',
  'asana': 'text-[#F06A6A]'
};

export default function ConnectedApps() {
  const { token, user } = useAuth();
  const queryClient = useQueryClient();
  const [connectingProvider, setConnectingProvider] = useState<string | null>(null);
  const [showEmailConfig, setShowEmailConfig] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [emailConfig, setEmailConfig] = useState({
    emailAddress: '',
    displayName: '',
    imapHost: '',
    imapPort: '993',
    imapSecure: true,
    smtpHost: '',
    smtpPort: '587',
    smtpSecure: false,
    username: '',
    password: ''
  });
  const [isSavingEmail, setIsSavingEmail] = useState(false);
  const [isTestingEmail, setIsTestingEmail] = useState(false);

  const { data: integrations, isLoading } = useQuery<IntegrationStatus[]>({
    queryKey: ['/api/integrations/status'],
    queryFn: () => apiRequest('/api/integrations/status'),
    enabled: !!token
  });

  // Each user can configure their own email - not admin-only
  const { data: businessEmailConfig } = useQuery<BusinessEmailConfig>({
    queryKey: ['/api/business-email/config'],
    queryFn: () => apiRequest('/api/business-email/config'),
    enabled: !!token
  });

  // Prefill email config form when existing configuration is loaded
  useEffect(() => {
    if (businessEmailConfig && showEmailConfig) {
      setEmailConfig({
        emailAddress: businessEmailConfig.emailAddress || '',
        displayName: businessEmailConfig.displayName || '',
        imapHost: businessEmailConfig.imapHost || '',
        imapPort: String(businessEmailConfig.imapPort || '993'),
        imapSecure: businessEmailConfig.imapSecure ?? true,
        smtpHost: businessEmailConfig.smtpHost || '',
        smtpPort: String(businessEmailConfig.smtpPort || '587'),
        smtpSecure: businessEmailConfig.smtpSecure ?? false,
        username: businessEmailConfig.username || '',
        password: '' // Never prefill password for security
      });
    }
  }, [businessEmailConfig, showEmailConfig]);

  const handleSaveEmailConfig = async () => {
    if (!emailConfig.emailAddress || !emailConfig.imapHost || !emailConfig.smtpHost || !emailConfig.username || !emailConfig.password) {
      toast.error('Please fill in all required fields');
      return;
    }
    
    setIsSavingEmail(true);
    try {
      const response = await fetch('/api/business-email/config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          ...emailConfig,
          imapPort: parseInt(emailConfig.imapPort),
          smtpPort: parseInt(emailConfig.smtpPort)
        })
      });
      
      const result = await response.json();
      if (response.ok) {
        toast.success('Business email configured successfully!');
        queryClient.invalidateQueries({ queryKey: ['/api/business-email/config'] });
        setShowEmailConfig(false);
      } else {
        toast.error(result.message || 'Failed to save configuration');
      }
    } catch (error) {
      toast.error('Failed to save email configuration');
    } finally {
      setIsSavingEmail(false);
    }
  };

  const handleTestEmailConfig = async () => {
    if (!emailConfig.emailAddress || !emailConfig.imapHost || !emailConfig.smtpHost || !emailConfig.username || !emailConfig.password) {
      toast.error('Please fill in all fields before testing');
      return;
    }
    
    setIsTestingEmail(true);
    try {
      const response = await fetch('/api/business-email/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          ...emailConfig,
          imapPort: parseInt(emailConfig.imapPort),
          smtpPort: parseInt(emailConfig.smtpPort)
        })
      });
      
      const result = await response.json();
      if (response.ok && result.success) {
        toast.success('Connection test successful! IMAP and SMTP are working.');
      } else {
        let errorMessage = result.error || 'Connection test failed';
        if (errorMessage.includes('Authentication failed') || errorMessage.includes('535') || errorMessage.includes('Invalid login')) {
          errorMessage += '. Check your username and password. For Gmail, use an App Password instead of your regular password.';
        } else if (errorMessage.includes('ECONNREFUSED') || errorMessage.includes('ETIMEDOUT')) {
          errorMessage += '. Check your host addresses and ports.';
        } else if (errorMessage.includes('certificate')) {
          errorMessage += '. Server security certificate issue.';
        }
        toast.error(errorMessage, { duration: 8000 });
      }
    } catch (error) {
      toast.error('Connection test failed - check your internet connection');
    } finally {
      setIsTestingEmail(false);
    }
  };

  const disconnectMutation = useMutation({
    mutationFn: async (provider: string) => {
      return apiRequest(`/api/integrations/disconnect/${provider}`, { method: 'POST' });
    },
    onSuccess: (_, provider) => {
      queryClient.invalidateQueries({ queryKey: ['/api/integrations/status'] });
      toast.success(`Disconnected successfully`);
    },
    onError: () => {
      toast.error('Failed to disconnect');
    }
  });

  const handleConnect = async (provider: string) => {
    setConnectingProvider(provider);
    try {
      const response = await fetch(`/api/integrations/connect/${provider}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      
      if (data.authUrl) {
        window.location.href = data.authUrl;
      } else {
        toast.error(data.message || 'Failed to initiate connection');
        setConnectingProvider(null);
      }
    } catch (error) {
      toast.error('Failed to connect');
      setConnectingProvider(null);
    }
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return null;
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  if (isLoading) {
    return (
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
        <h3 className="text-lg font-semibold text-white mb-4">Connected Apps</h3>
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-8 w-8 animate-spin text-purple-600" />
        </div>
      </div>
    );
  }

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
      <div className="flex items-center gap-3 mb-6">
        <Link2 className="h-5 w-5 text-purple-600" />
        <div>
          <h3 className="text-lg font-semibold text-white">Connected Apps</h3>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Connect your accounts to let Aria access your emails, calendar, and tasks
          </p>
        </div>
      </div>

      <div className="space-y-4">
        {integrations?.map((integration) => (
          <div
            key={integration.provider}
            className="flex items-center justify-between p-4 bg-gray-800 rounded-lg border border-gray-700"
            data-testid={`integration-${integration.provider}`}
          >
            <div className="flex items-center gap-4">
              <div className={`p-2 rounded-lg bg-gray-900 ${PROVIDER_COLORS[integration.provider]}`}>
                {PROVIDER_ICONS[integration.provider]}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="font-medium text-white">
                    {integration.name}
                  </h4>
                  {integration.isConnected && (
                    <CheckCircle2 className="h-4 w-4 text-green-500" />
                  )}
                </div>
                {integration.isConnected ? (
                  <div className="text-sm text-gray-500 dark:text-gray-400">
                    {integration.accountEmail && (
                      <span className="block">{integration.accountEmail}</span>
                    )}
                    {integration.connectedAt && (
                      <span className="text-xs">
                        Connected {formatDate(integration.connectedAt)}
                      </span>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {integration.description}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              {integration.isConnected ? (
                <button
                  onClick={() => disconnectMutation.mutate(integration.provider)}
                  disabled={disconnectMutation.isPending}
                  className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-red-600 dark:text-red-400 bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/40 rounded-lg transition-colors disabled:opacity-50"
                  data-testid={`button-disconnect-${integration.provider}`}
                >
                  {disconnectMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Unlink className="h-4 w-4" />
                  )}
                  Disconnect
                </button>
              ) : (
                <button
                  onClick={() => handleConnect(integration.provider)}
                  disabled={connectingProvider === integration.provider}
                  className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-purple-600 hover:bg-purple-700 rounded-lg transition-colors disabled:opacity-50"
                  data-testid={`button-connect-${integration.provider}`}
                >
                  {connectingProvider === integration.provider ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ExternalLink className="h-4 w-4" />
                  )}
                  Connect
                </button>
              )}
            </div>
          </div>
        ))}

        {(!integrations || integrations.length === 0) && (
          <div className="text-center py-8 text-gray-500 dark:text-gray-400">
            <AlertCircle className="h-8 w-8 mx-auto mb-2 opacity-50" />
            <p>No integrations available</p>
          </div>
        )}
      </div>

      <div className="mt-4 p-3 bg-purple-900/20 rounded-lg border border-purple-200 dark:border-purple-800">
        <p className="text-sm text-purple-700 dark:text-purple-300">
          <strong>How it works:</strong> When you connect an app, Aria can read your emails, events, and tasks to provide smarter suggestions and help you stay organized. Your data stays private and secure.
        </p>
      </div>

      {/* Business Email (IMAP/SMTP) Configuration - Per User */}
      <div id="business-email" className="mt-6 pt-6 border-t border-gray-700 scroll-mt-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-gray-800">
              <Mail className="h-5 w-5 text-purple-600" />
            </div>
            <div>
              <h4 className="font-medium text-white">Your Work Email (IMAP/SMTP)</h4>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {businessEmailConfig 
                  ? `Connected: ${businessEmailConfig.emailAddress}`
                  : 'Connect your work email to send CRM emails to clients'}
              </p>
            </div>
            </div>
            <button
              onClick={() => setShowEmailConfig(!showEmailConfig)}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-purple-400 bg-purple-900/20 hover:bg-purple-900/40 rounded-lg transition-colors"
            >
              <Settings className="h-4 w-4" />
              {businessEmailConfig ? 'Edit' : 'Configure'}
            </button>
          </div>

          {showEmailConfig && (
            <div className="bg-gray-800 rounded-lg p-4 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    value={emailConfig.emailAddress}
                    onChange={(e) => setEmailConfig({ ...emailConfig, emailAddress: e.target.value })}
                    placeholder="sales@yourcompany.com"
                    className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-purple-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">
                    Display Name
                  </label>
                  <input
                    type="text"
                    value={emailConfig.displayName}
                    onChange={(e) => setEmailConfig({ ...emailConfig, displayName: e.target.value })}
                    placeholder="Sales Team"
                    className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-purple-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">
                    IMAP Host *
                  </label>
                  <input
                    type="text"
                    value={emailConfig.imapHost}
                    onChange={(e) => setEmailConfig({ ...emailConfig, imapHost: e.target.value })}
                    placeholder="imap.gmail.com"
                    className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-purple-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">
                    IMAP Port
                  </label>
                  <input
                    type="text"
                    value={emailConfig.imapPort}
                    onChange={(e) => setEmailConfig({ ...emailConfig, imapPort: e.target.value })}
                    placeholder="993"
                    className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-purple-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">
                    SMTP Host *
                  </label>
                  <input
                    type="text"
                    value={emailConfig.smtpHost}
                    onChange={(e) => setEmailConfig({ ...emailConfig, smtpHost: e.target.value })}
                    placeholder="smtp.gmail.com"
                    className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-purple-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">
                    SMTP Port
                  </label>
                  <input
                    type="text"
                    value={emailConfig.smtpPort}
                    onChange={(e) => setEmailConfig({ ...emailConfig, smtpPort: e.target.value })}
                    placeholder="587"
                    className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-purple-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">
                    Username *
                  </label>
                  <input
                    type="text"
                    value={emailConfig.username}
                    onChange={(e) => setEmailConfig({ ...emailConfig, username: e.target.value })}
                    placeholder="your-email@gmail.com"
                    className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-purple-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">
                    Password / App Password *
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={emailConfig.password}
                      onChange={(e) => setEmailConfig({ ...emailConfig, password: e.target.value })}
                      placeholder="App password or email password"
                      className="w-full px-3 py-2 pr-10 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-purple-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  onClick={handleTestEmailConfig}
                  disabled={isTestingEmail}
                  className="px-4 py-2 text-sm font-medium text-gray-300 bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors disabled:opacity-50"
                >
                  {isTestingEmail ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin inline mr-2" />
                      Testing...
                    </>
                  ) : (
                    'Test Connection'
                  )}
                </button>
                <button
                  onClick={handleSaveEmailConfig}
                  disabled={isSavingEmail}
                  className="px-4 py-2 text-sm font-medium text-white bg-purple-600 hover:bg-purple-700 rounded-lg transition-colors disabled:opacity-50"
                >
                  {isSavingEmail ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin inline mr-2" />
                      Saving...
                    </>
                  ) : (
                    'Save Configuration'
                  )}
                </button>
              </div>

              <p className="text-xs text-gray-500 dark:text-gray-400">
                For Gmail, use an App Password instead of your regular password. Go to Google Account &gt; Security &gt; 2-Step Verification &gt; App passwords.
              </p>
            </div>
          )}
        </div>

      <div id="telegram" className="mt-6 pt-6 border-t border-gray-700 scroll-mt-4">
        <TelegramSettings />
      </div>
    </div>
  );
}
