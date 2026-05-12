import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { 
  Link2, 
  Unlink, 
  Bell, 
  Send,
  CheckCircle,
  AlertCircle,
  Copy,
  ExternalLink,
  Loader2,
  Mail,
  Smartphone
} from 'lucide-react';
import { SiTelegram } from 'react-icons/si';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import toast from 'react-hot-toast';
import { apiRequest } from '@/lib/queryClient';

interface TelegramStatus {
  connected: boolean;
  telegramUsername?: string;
  telegramFirstName?: string;
  linkedAt?: string;
  notificationPrefs?: {
    tasks: boolean;
    meetings: boolean;
    announcements: boolean;
    burnout: boolean;
    approvals: boolean;
  };
}

interface LinkTokenResponse {
  token: string;
  expiresIn: number;
  botUsername: string;
}

interface NotificationPreferences {
  deliveryChannel: 'email' | 'telegram' | 'both';
  emailEnabled: boolean;
  telegramEnabled: boolean;
}

export default function TelegramSettings() {
  const queryClient = useQueryClient();
  const [linkToken, setLinkToken] = useState<string | null>(null);
  const [tokenExpiry, setTokenExpiry] = useState<number>(0);

  const { data: status, isLoading } = useQuery<TelegramStatus>({
    queryKey: ['/api/telegram/status'],
  });

  const { data: notifPrefs } = useQuery<NotificationPreferences>({
    queryKey: ['/api/notification-preferences'],
  });

  const generateTokenMutation = useMutation({
    mutationFn: async () => {
      const data = await apiRequest('POST', '/api/telegram/generate-link-token');
      return data as LinkTokenResponse;
    },
    onSuccess: (data) => {
      setLinkToken(data.token);
      setTokenExpiry(data.expiresIn);
    },
    onError: () => {
      toast.error('Failed to generate link code');
    },
  });

  const disconnectMutation = useMutation({
    mutationFn: async () => {
      await apiRequest('DELETE', '/api/telegram/disconnect');
    },
    onSuccess: () => {
      toast.success('Telegram disconnected');
      queryClient.invalidateQueries({ queryKey: ['/api/telegram/status'] });
    },
    onError: () => {
      toast.error('Failed to disconnect');
    },
  });

  const updatePrefsMutation = useMutation({
    mutationFn: async (prefs: TelegramStatus['notificationPrefs']) => {
      await apiRequest('PUT', '/api/telegram/preferences', { notificationPrefs: prefs });
    },
    onSuccess: () => {
      toast.success('Preferences updated');
      queryClient.invalidateQueries({ queryKey: ['/api/telegram/status'] });
    },
    onError: () => {
      toast.error('Failed to update preferences');
    },
  });

  const testNotificationMutation = useMutation({
    mutationFn: async () => {
      const data = await apiRequest('POST', '/api/telegram/test');
      return data;
    },
    onSuccess: () => {
      toast.success('Test notification sent! Check your Telegram.');
    },
    onError: () => {
      toast.error('Failed to send test notification');
    },
  });

  const updateDeliveryChannelMutation = useMutation({
    mutationFn: async (channel: 'email' | 'telegram' | 'both') => {
      await apiRequest('PUT', '/api/notification-preferences', { deliveryChannel: channel });
    },
    onSuccess: () => {
      toast.success('Delivery preference updated');
      queryClient.invalidateQueries({ queryKey: ['/api/notification-preferences'] });
    },
    onError: () => {
      toast.error('Failed to update preference');
    },
  });

  useEffect(() => {
    if (tokenExpiry > 0) {
      const timer = setInterval(() => {
        setTokenExpiry((prev) => {
          if (prev <= 1) {
            setLinkToken(null);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [tokenExpiry]);

  const copyToken = () => {
    if (linkToken) {
      navigator.clipboard.writeText(linkToken);
      toast.success('Code copied to clipboard');
    }
  };

  const handlePrefChange = (key: keyof NonNullable<TelegramStatus['notificationPrefs']>, value: boolean) => {
    const currentPrefs = status?.notificationPrefs || {
      tasks: true,
      meetings: true,
      announcements: true,
      burnout: true,
      approvals: true,
    };
    updatePrefsMutation.mutate({ ...currentPrefs, [key]: value });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-purple-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg bg-[#26A5E4] flex items-center justify-center">
          <SiTelegram className="w-6 h-6 text-white" />
        </div>
        <div>
          <h3 className="text-lg font-semibold text-[hsl(var(--text-main))]">Telegram</h3>
          <p className="text-sm text-[hsl(var(--text-sub))]">
            Connect ARIA to Telegram for notifications and commands
          </p>
        </div>
      </div>

      {/* Notification Delivery Preference - Always visible */}
      <div className="p-4 bg-[hsl(var(--surface-highlight))] border border-[hsl(var(--border))] rounded-lg mb-6">
        <h4 className="text-sm font-semibold text-[hsl(var(--text-main))] mb-3 flex items-center gap-2">
          <Bell className="w-4 h-4" />
          Notification Delivery
        </h4>
        <p className="text-xs text-[hsl(var(--text-sub))] mb-4">
          Choose how you want to receive notifications from ARIA
        </p>
        <div className="grid grid-cols-3 gap-2">
          {[
            { value: 'email' as const, label: 'Email Only', icon: Mail },
            { value: 'telegram' as const, label: 'Telegram Only', icon: Smartphone, disabled: !status?.connected },
            { value: 'both' as const, label: 'Both', icon: Bell, disabled: !status?.connected },
          ].map(({ value, label, icon: Icon, disabled }) => (
            <button
              key={value}
              onClick={() => !disabled && updateDeliveryChannelMutation.mutate(value)}
              disabled={disabled || updateDeliveryChannelMutation.isPending}
              className={`
                p-3 rounded-lg border text-center transition-all
                ${notifPrefs?.deliveryChannel === value
                  ? 'border-purple-500 bg-purple-500/10 text-purple-400'
                  : 'border-[hsl(var(--border))] hover:border-purple-300 text-[hsl(var(--text-sub))]'
                }
                ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
              `}
              data-testid={`button-delivery-${value}`}
            >
              <Icon className="w-5 h-5 mx-auto mb-1" />
              <span className="text-xs font-medium">{label}</span>
            </button>
          ))}
        </div>
        {!status?.connected && (
          <p className="text-xs text-amber-600 dark:text-amber-400 mt-3">
            Connect Telegram below to enable Telegram notifications
          </p>
        )}
      </div>

      {status?.connected ? (
        <div className="space-y-6">
          <div className="flex items-center gap-3 p-4 bg-green-500/10 border border-green-500/20 rounded-lg">
            <CheckCircle className="w-5 h-5 text-green-500" />
            <div className="flex-1">
              <p className="text-sm font-medium text-green-700 dark:text-green-400">
                Connected as @{status.telegramUsername || status.telegramFirstName}
              </p>
              {status.linkedAt && (
                <p className="text-xs text-green-600 dark:text-green-500">
                  Linked on {new Date(status.linkedAt).toLocaleDateString()}
                </p>
              )}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => disconnectMutation.mutate()}
              disabled={disconnectMutation.isPending}
              className="text-red-500 border-red-200 hover:bg-red-50 dark:hover:bg-red-500/10"
              data-testid="button-disconnect-telegram"
            >
              <Unlink className="w-4 h-4 mr-1" />
              Disconnect
            </Button>
          </div>

          <div className="space-y-4">
            <h4 className="text-sm font-semibold text-[hsl(var(--text-main))]">Telegram Notification Types</h4>
            
            <div className="space-y-3">
              {[
                { key: 'tasks' as const, label: 'Task Notifications', desc: 'New assignments, due dates, status changes' },
                { key: 'meetings' as const, label: 'Meeting Reminders', desc: 'Upcoming meetings and schedule changes' },
                { key: 'announcements' as const, label: 'Team Announcements', desc: 'Broadcasts from managers and ARIA' },
                { key: 'burnout' as const, label: 'Wellness Alerts', desc: 'Burnout warnings and work-life balance tips' },
                { key: 'approvals' as const, label: 'Approval Requests', desc: 'Pending actions that need your attention' },
              ].map(({ key, label, desc }) => (
                <div
                  key={key}
                  className="flex items-center justify-between p-3 bg-[hsl(var(--surface-highlight))] rounded-lg"
                >
                  <div>
                    <p className="text-sm font-medium text-[hsl(var(--text-main))]">{label}</p>
                    <p className="text-xs text-[hsl(var(--text-sub))]">{desc}</p>
                  </div>
                  <Switch
                    checked={status?.notificationPrefs?.[key] !== false}
                    onCheckedChange={(checked) => handlePrefChange(key, checked)}
                    disabled={updatePrefsMutation.isPending}
                    data-testid={`switch-telegram-${key}`}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-[hsl(var(--border))]">
            <Button
              onClick={() => testNotificationMutation.mutate()}
              disabled={testNotificationMutation.isPending}
              variant="outline"
              data-testid="button-test-telegram"
            >
              {testNotificationMutation.isPending ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Send className="w-4 h-4 mr-2" />
              )}
              Send Test Notification
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center gap-3 p-4 bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 rounded-lg">
            <AlertCircle className="w-5 h-5 text-amber-500" />
            <p className="text-sm text-amber-700 dark:text-amber-400">
              Telegram is not connected. Link your account to receive notifications.
            </p>
          </div>

          {linkToken ? (
            <div className="space-y-4">
              <div className="p-4 bg-[hsl(var(--surface-highlight))] border border-[hsl(var(--border))] rounded-lg">
                <p className="text-sm text-[hsl(var(--text-sub))] mb-2">Your verification code:</p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 p-3 bg-[hsl(var(--surface))] border border-[hsl(var(--border))] rounded-lg font-mono text-lg text-center text-[hsl(var(--text-main))]">
                    {linkToken}
                  </code>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={copyToken}
                    data-testid="button-copy-token"
                  >
                    <Copy className="w-4 h-4" />
                  </Button>
                </div>
                <p className="text-xs text-[hsl(var(--text-sub))] mt-2">
                  Expires in {Math.floor(tokenExpiry / 60)}:{String(tokenExpiry % 60).padStart(2, '0')}
                </p>
              </div>

              <div className="space-y-3">
                <p className="text-sm font-medium text-[hsl(var(--text-main))]">How to connect:</p>
                <ol className="list-decimal list-inside space-y-2 text-sm text-[hsl(var(--text-sub))]">
                  <li>Open Telegram and search for <span className="font-mono text-purple-500">@TeamITAriaBot</span></li>
                  <li>Start a chat with the bot</li>
                  <li>Send <code className="px-1 py-0.5 bg-[hsl(var(--surface-highlight))] rounded">/link {linkToken}</code></li>
                </ol>
              </div>

              <a
                href="https://t.me/TeamITAriaBot"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-sm text-[#0088cc] hover:underline"
              >
                <ExternalLink className="w-4 h-4" />
                Open Telegram Bot
              </a>
            </div>
          ) : (
            <Button
              onClick={() => generateTokenMutation.mutate()}
              disabled={generateTokenMutation.isPending}
              className="bg-[#0088cc] hover:bg-[#0077b5] text-white"
              data-testid="button-connect-telegram"
            >
              {generateTokenMutation.isPending ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Link2 className="w-4 h-4 mr-2" />
              )}
              Connect Telegram
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
