import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
  Bell, CheckCircle, AlertTriangle, MessageCircle, Calendar, ClipboardList,
  DollarSign, Wrench, Users, TrendingUp, Home, Settings, Trash2, Check,
  ChevronRight, Mail, Smartphone, Filter
} from 'lucide-react';
import toast from 'react-hot-toast';

interface NotifItem {
  id: string;
  title: string;
  message: string;
  category: string;
  actionUrl?: string;
  readAt: string | null;
  createdAt: string;
  metadata?: Record<string, any>;
}

interface Pref {
  category: string;
  inApp: boolean;
  email: boolean;
  telegram: boolean;
}

const CATEGORIES = [
  { key: 'all',               label: 'All',           color: 'var(--theme-accent)',  bg: 'var(--theme-accent)/15' },
  { key: 'hr_alert',          label: 'HR',            color: '#f472b6', bg: 'rgba(244,114,182,0.12)' },
  { key: 'finance_alert',     label: 'Finance',       color: '#10b981', bg: 'rgba(16,185,129,0.12)' },
  { key: 'maintenance_alert', label: 'Maintenance',   color: '#f59e0b', bg: 'rgba(245,158,11,0.12)' },
  { key: 'lead_alert',        label: 'Leads',         color: '#06b6d4', bg: 'rgba(6,182,212,0.12)' },
  { key: 'deal_alert',        label: 'Deals',         color: '#818cf8', bg: 'rgba(129,140,248,0.12)' },
  { key: 'property_alert',    label: 'Properties',    color: '#34d399', bg: 'rgba(52,211,153,0.12)' },
  { key: 'work_assignment',   label: 'Work',          color: '#60a5fa', bg: 'rgba(96,165,250,0.12)' },
  { key: 'task_update',       label: 'Tasks',         color: '#fb923c', bg: 'rgba(251,146,60,0.12)' },
  { key: 'announcement',      label: 'Announcements', color: '#a78bfa', bg: 'rgba(167,139,250,0.12)' },
  { key: 'system',            label: 'System',        color: '#94a3b8', bg: 'rgba(148,163,184,0.12)' },
];

const CATEGORY_LABELS: Record<string, string> = {
  work_assignment: 'Work Assignments',
  task_update: 'Task Updates',
  announcement: 'Announcements',
  system: 'System',
  hr_alert: 'HR Alerts',
  finance_alert: 'Finance',
  maintenance_alert: 'Maintenance',
  lead_alert: 'Leads',
  deal_alert: 'Deals',
  property_alert: 'Property Alerts',
};

function getCategoryMeta(key: string) {
  return CATEGORIES.find(c => c.key === key) || CATEGORIES[CATEGORIES.length - 1];
}

function getCategoryIcon(category: string) {
  const size = 14;
  switch (category) {
    case 'hr_alert':          return <Users size={size} />;
    case 'finance_alert':     return <DollarSign size={size} />;
    case 'maintenance_alert': return <Wrench size={size} />;
    case 'lead_alert':        return <TrendingUp size={size} />;
    case 'deal_alert':        return <TrendingUp size={size} />;
    case 'property_alert':    return <Home size={size} />;
    case 'work_assignment':   return <ClipboardList size={size} />;
    case 'task_update':       return <CheckCircle size={size} />;
    case 'announcement':      return <MessageCircle size={size} />;
    case 'system':            return <AlertTriangle size={size} />;
    default:                  return <Bell size={size} />;
  }
}

function formatTimeAgo(dateStr: string): string {
  const d = new Date(dateStr);
  const diff = Date.now() - d.getTime();
  const mins = Math.floor(diff / 60000);
  const hrs = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  if (hrs < 24) return `${hrs}h ago`;
  if (days < 7) return `${days}d ago`;
  return d.toLocaleDateString('en-GB');
}

export default function NotificationCenter() {
  const { token, user } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<NotifItem[]>([]);
  const [preferences, setPreferences] = useState<Pref[]>([]);
  const [activeTab, setActiveTab] = useState('all');
  const [showPrefs, setShowPrefs] = useState(false);
  const [loading, setLoading] = useState(true);
  const [savingPrefs, setSavingPrefs] = useState<string | null>(null);

  const headers = { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' };

  const fetchNotifications = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/notifications/user?limit=100', { headers: { 'Authorization': `Bearer ${token}` } });
      if (res.ok) setNotifications(await res.json());
    } catch {}
    setLoading(false);
  }, [token]);

  const fetchPreferences = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/notifications/preferences', { headers: { 'Authorization': `Bearer ${token}` } });
      if (res.ok) setPreferences(await res.json());
    } catch {}
  }, [token]);

  useEffect(() => {
    fetchNotifications();
    fetchPreferences();
  }, [fetchNotifications, fetchPreferences]);

  const markAllRead = async () => {
    await fetch('/api/notifications/read-all', { method: 'POST', headers });
    setNotifications(prev => prev.map(n => ({ ...n, readAt: new Date().toISOString() })));
    toast.success('All notifications marked as read');
  };

  const deleteNotif = async (id: string) => {
    await fetch(`/api/notifications/${id}`, { method: 'DELETE', headers });
    setNotifications(prev => prev.filter(n => n.id !== id));
  };

  const markRead = async (id: string) => {
    await fetch(`/api/notifications/${id}/read`, { method: 'POST', headers });
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, readAt: new Date().toISOString() } : n));
  };

  const updatePref = async (category: string, field: 'inApp' | 'email' | 'telegram', value: boolean) => {
    setPreferences(prev => prev.map(p => p.category === category ? { ...p, [field]: value } : p));
    setSavingPrefs(category);
    try {
      const pref = preferences.find(p => p.category === category) || { inApp: true, email: true, telegram: false };
      await fetch('/api/notifications/preferences', {
        method: 'PUT',
        headers,
        body: JSON.stringify({ category, inApp: pref.inApp, email: pref.email, telegram: pref.telegram, [field]: value }),
      });
    } catch { toast.error('Failed to save preference'); }
    setSavingPrefs(null);
  };

  const filtered = activeTab === 'all' ? notifications : notifications.filter(n => n.category === activeTab);
  const unread = notifications.filter(n => !n.readAt).length;

  const counts = CATEGORIES.reduce((acc, c) => {
    acc[c.key] = c.key === 'all' ? notifications.length : notifications.filter(n => n.category === c.key).length;
    return acc;
  }, {} as Record<string, number>);

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold" style={{ color: 'var(--theme-text-primary)' }}>Notification Center</h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--theme-text-muted)' }}>
            {unread > 0 ? `${unread} unread notification${unread > 1 ? 's' : ''}` : 'All caught up'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowPrefs(!showPrefs)}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors"
            style={{
              backgroundColor: showPrefs ? 'var(--theme-accent)/15' : 'var(--theme-bg-secondary)',
              color: showPrefs ? 'var(--theme-accent)' : 'var(--theme-text-muted)',
              border: '1px solid var(--theme-border-subtle)',
            }}
          >
            <Settings size={14} />
            Preferences
          </button>
          {unread > 0 && (
            <button
              onClick={markAllRead}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors"
              style={{ backgroundColor: 'var(--theme-bg-secondary)', color: 'var(--theme-text-muted)', border: '1px solid var(--theme-border-subtle)' }}
            >
              <Check size={14} />
              Mark all read
            </button>
          )}
        </div>
      </div>

      {/* Preferences Panel */}
      {showPrefs && (
        <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--theme-border-subtle)' }}>
          <div className="px-5 py-3 flex items-center gap-2" style={{ backgroundColor: 'var(--theme-bg-secondary)', borderBottom: '1px solid var(--theme-border-subtle)' }}>
            <Settings size={14} style={{ color: 'var(--theme-text-muted)' }} />
            <span className="text-sm font-semibold" style={{ color: 'var(--theme-text-primary)' }}>Notification Preferences</span>
            <span className="ml-1 text-xs" style={{ color: 'var(--theme-text-muted)' }}>— choose how you receive each type</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom: '1px solid var(--theme-border-subtle)', backgroundColor: 'var(--theme-bg-tertiary)' }}>
                  <th className="px-5 py-2.5 text-left text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--theme-text-muted)' }}>Category</th>
                  <th className="px-4 py-2.5 text-center text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--theme-text-muted)' }}>
                    <div className="flex items-center justify-center gap-1.5"><Bell size={12} />In-App</div>
                  </th>
                  <th className="px-4 py-2.5 text-center text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--theme-text-muted)' }}>
                    <div className="flex items-center justify-center gap-1.5"><Mail size={12} />Email</div>
                  </th>
                  <th className="px-4 py-2.5 text-center text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--theme-text-muted)' }}>
                    <div className="flex items-center justify-center gap-1.5"><Smartphone size={12} />Telegram</div>
                  </th>
                </tr>
              </thead>
              <tbody>
                {preferences.map((pref, i) => {
                  const meta = getCategoryMeta(pref.category);
                  const saving = savingPrefs === pref.category;
                  return (
                    <tr key={pref.category} style={{ borderBottom: i < preferences.length - 1 ? '1px solid var(--theme-border-subtle)' : 'none' }}>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2.5">
                          <span className="flex items-center justify-center w-6 h-6 rounded-md" style={{ backgroundColor: meta.bg, color: meta.color }}>
                            {getCategoryIcon(pref.category)}
                          </span>
                          <span className="text-sm font-medium" style={{ color: 'var(--theme-text-primary)' }}>{CATEGORY_LABELS[pref.category] || pref.category}</span>
                          {saving && <span className="text-[10px]" style={{ color: 'var(--theme-text-dim)' }}>saving…</span>}
                        </div>
                      </td>
                      {(['inApp', 'email', 'telegram'] as const).map(field => (
                        <td key={field} className="px-4 py-3 text-center">
                          <button
                            onClick={() => updatePref(pref.category, field, !pref[field])}
                            className="relative inline-flex h-5 w-9 items-center rounded-full transition-colors"
                            style={{ backgroundColor: pref[field] ? 'var(--theme-accent)' : 'var(--theme-bg-active)' }}
                          >
                            <span className="inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform"
                              style={{ transform: `translateX(${pref[field] ? '18px' : '2px'})` }} />
                          </button>
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-5 py-3" style={{ borderTop: '1px solid var(--theme-border-subtle)', backgroundColor: 'var(--theme-bg-secondary)' }}>
            <p className="text-xs" style={{ color: 'var(--theme-text-dim)' }}>
              Telegram requires linking your Telegram account in Profile settings. Email uses your account email.
            </p>
          </div>
        </div>
      )}

      {/* Category Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {CATEGORIES.filter(c => c.key === 'all' || counts[c.key] > 0).map(cat => (
          <button
            key={cat.key}
            onClick={() => setActiveTab(cat.key)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all"
            style={{
              backgroundColor: activeTab === cat.key ? cat.color + '22' : 'var(--theme-bg-secondary)',
              color: activeTab === cat.key ? cat.color : 'var(--theme-text-muted)',
              border: activeTab === cat.key ? `1px solid ${cat.color}44` : '1px solid var(--theme-border-subtle)',
            }}
          >
            {getCategoryIcon(cat.key === 'all' ? 'system' : cat.key)}
            {cat.label}
            {counts[cat.key] > 0 && (
              <span className="ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold"
                style={{ backgroundColor: activeTab === cat.key ? cat.color + '33' : 'var(--theme-bg-active)', color: activeTab === cat.key ? cat.color : 'var(--theme-text-dim)' }}>
                {counts[cat.key]}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Notification List */}
      <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--theme-border-subtle)' }}>
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--theme-border-subtle)', borderTopColor: 'var(--theme-accent)' }} />
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center">
            <Bell size={36} className="mx-auto mb-3" style={{ color: 'var(--theme-text-dim)' }} />
            <p className="text-sm font-medium" style={{ color: 'var(--theme-text-secondary)' }}>No notifications</p>
            <p className="text-xs mt-1" style={{ color: 'var(--theme-text-dim)' }}>
              {activeTab === 'all' ? "You're all caught up!" : `No ${CATEGORY_LABELS[activeTab] || activeTab} notifications yet.`}
            </p>
          </div>
        ) : (
          filtered.map((n, i) => {
            const meta = getCategoryMeta(n.category);
            const isUnread = !n.readAt;
            return (
              <div
                key={n.id}
                className="group flex items-start gap-3 px-5 py-4 transition-colors"
                style={{
                  borderBottom: i < filtered.length - 1 ? '1px solid var(--theme-border-subtle)' : 'none',
                  backgroundColor: isUnread ? 'var(--theme-unread-bg)' : 'transparent',
                }}
                onMouseEnter={e => { if (!isUnread) (e.currentTarget as HTMLDivElement).style.backgroundColor = 'var(--theme-card-hover)'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.backgroundColor = isUnread ? 'var(--theme-unread-bg)' : 'transparent'; }}
              >
                {/* Icon */}
                <div className="flex-shrink-0 mt-0.5 flex items-center justify-center w-8 h-8 rounded-lg"
                  style={{ backgroundColor: meta.bg, color: meta.color }}>
                  {getCategoryIcon(n.category)}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        {isUnread && <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: 'var(--theme-accent)' }} />}
                        <p className="text-sm font-medium truncate" style={{ color: isUnread ? 'var(--theme-text-primary)' : 'var(--theme-text-secondary)' }}>
                          {n.title}
                        </p>
                      </div>
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--theme-text-muted)' }}>{n.message}</p>
                      <div className="flex items-center gap-2 mt-1.5">
                        <span className="text-[10px] px-1.5 py-0.5 rounded-md font-medium"
                          style={{ color: meta.color, backgroundColor: meta.bg }}>
                          {CATEGORY_LABELS[n.category] || n.category}
                        </span>
                        <span className="text-[10px]" style={{ color: 'var(--theme-text-dim)' }}>{formatTimeAgo(n.createdAt)}</span>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                      {isUnread && (
                        <button onClick={() => markRead(n.id)}
                          className="p-1.5 rounded-md transition-colors"
                          style={{ color: 'var(--theme-text-dim)' }}
                          onMouseEnter={e => (e.currentTarget.style.backgroundColor = 'var(--theme-bg-hover)')}
                          onMouseLeave={e => (e.currentTarget.style.backgroundColor = 'transparent')}
                          title="Mark as read">
                          <Check size={13} />
                        </button>
                      )}
                      {n.actionUrl && (
                        <button onClick={() => navigate(n.actionUrl!)}
                          className="p-1.5 rounded-md transition-colors"
                          style={{ color: 'var(--theme-text-dim)' }}
                          onMouseEnter={e => (e.currentTarget.style.backgroundColor = 'var(--theme-bg-hover)')}
                          onMouseLeave={e => (e.currentTarget.style.backgroundColor = 'transparent')}
                          title="Go to">
                          <ChevronRight size={13} />
                        </button>
                      )}
                      <button onClick={() => deleteNotif(n.id)}
                        className="p-1.5 rounded-md transition-colors"
                        style={{ color: 'var(--theme-text-dim)' }}
                        onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.backgroundColor = 'rgba(239,68,68,0.1)'; (e.currentTarget as HTMLButtonElement).style.color = '#ef4444'; }}
                        onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.backgroundColor = 'transparent'; (e.currentTarget as HTMLButtonElement).style.color = 'var(--theme-text-dim)'; }}
                        title="Dismiss">
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {filtered.length > 0 && (
        <p className="text-center text-xs" style={{ color: 'var(--theme-text-dim)' }}>
          Showing {filtered.length} notification{filtered.length > 1 ? 's' : ''} · Notifications are kept for 30 days
        </p>
      )}
    </div>
  );
}
