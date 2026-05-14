import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sun, Moon, Bell, User, Settings, LogOut, CheckCircle, AlertTriangle, MessageCircle, Calendar, ClipboardList, X, ChevronRight, ExternalLink } from 'lucide-react';
import { useTheme } from '../../contexts/ThemeContext';
import { useAuth } from '../../contexts/AuthContext';
import { UserAvatar } from '../ui/user-avatar';

interface Notification {
  id: string;
  type: 'approval' | 'task' | 'message' | 'meeting' | 'alert' | 'work_update';
  title: string;
  description: string;
  time: string;
  read: boolean;
  actionUrl?: string;
  metadata?: {
    taskId?: string;
    taskTitle?: string;
    colleagueId?: string;
    colleagueName?: string;
    actionType?: string;
    [key: string]: any;
  };
}

export const NewTopBar: React.FC = () => {
  const { isDark, toggleTheme } = useTheme();
  const { user, logout, token } = useAuth();
  const navigate = useNavigate();
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [currentPlan, setCurrentPlan] = useState<string>('Free');
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [expandedNotificationId, setExpandedNotificationId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchOrganization = async () => {
      if (!token || !user?.organizationId) return;
      try {
        const response = await fetch('/api/organization', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (response.ok) {
          const org = await response.json();
          setCurrentPlan(org.plan || 'Free');
        }
      } catch (err) {
        console.error('Failed to fetch organization plan:', err);
      }
    };
    fetchOrganization();
  }, [token, user?.organizationId]);

  useEffect(() => {
    const fetchNotifications = async () => {
      if (!token) return;
      
      try {
        const notifs: Notification[] = [];
        
        const [approvalsRes, alertsRes, tasksRes, userNotifsRes] = await Promise.all([
          fetch('/api/aria360/approvals', { headers: { 'Authorization': `Bearer ${token}` } }),
          fetch('/api/aria360/alerts', { headers: { 'Authorization': `Bearer ${token}` } }),
          fetch('/api/tasks', { headers: { 'Authorization': `Bearer ${token}` } }),
          fetch('/api/notifications/user', { headers: { 'Authorization': `Bearer ${token}` } })
        ]);

        if (userNotifsRes.ok) {
          const userNotifs = await userNotifsRes.json();
          userNotifs.forEach((n: any) => {
            notifs.push({
              id: `user-${n.id}`,
              type: n.category === 'work_assignment' ? 'work_update' : 
                    n.category === 'announcement' ? 'message' : 'alert',
              title: n.title,
              description: n.message,
              time: formatTimeAgo(new Date(n.createdAt)),
              read: !!n.readAt,
              actionUrl: n.actionUrl || '/dashboard',
              metadata: n.metadata
            });
          });
        }

        if (approvalsRes.ok) {
          const approvals = await approvalsRes.json();
          const pendingApprovals = approvals.filter((a: any) => a.status === 'pending').slice(0, 3);
          pendingApprovals.forEach((a: any) => {
            notifs.push({
              id: `approval-${a.id}`,
              type: 'approval',
              title: 'Pending Approval',
              description: a.actionDescription || 'Action requires your approval',
              time: formatTimeAgo(new Date(a.requestedAt)),
              read: false,
              actionUrl: '/dashboard'
            });
          });
        }

        if (alertsRes.ok) {
          const alerts = await alertsRes.json();
          const recentAlerts = alerts.slice(0, 3);
          recentAlerts.forEach((a: any) => {
            notifs.push({
              id: `alert-${a.id}`,
              type: 'alert',
              title: a.alertType === 'burnout_risk' ? 'Burnout Risk Detected' : 
                     a.alertType === 'overdue_tasks' ? 'Overdue Tasks' :
                     a.alertType === 'cold_lead' ? 'Cold Lead Alert' : 'Alert',
              description: a.message || 'New alert from Aria',
              time: formatTimeAgo(new Date(a.detectedAt)),
              read: a.acknowledged,
              actionUrl: '/dashboard'
            });
          });
        }

        if (tasksRes.ok) {
          const tasks = await tasksRes.json();
          const overdueTasks = tasks.filter((t: any) => 
            t.status !== 'Completed' && new Date(t.dueDate) < new Date()
          ).slice(0, 2);
          overdueTasks.forEach((t: any) => {
            notifs.push({
              id: `task-${t.id}`,
              type: 'task',
              title: 'Overdue Task',
              description: t.title,
              time: formatTimeAgo(new Date(t.dueDate)),
              read: false,
              actionUrl: '/tasks'
            });
          });
        }

        setNotifications(notifs);
        setUnreadCount(notifs.filter(n => !n.read).length);
      } catch (err) {
        console.error('Failed to fetch notifications:', err);
      }
    };

    fetchNotifications();
    const interval = setInterval(fetchNotifications, 60000);
    return () => clearInterval(interval);
  }, [token]);

  const formatTimeAgo = (date: Date): string => {
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);
    
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    return `${diffDays}d ago`;
  };

  const getNotificationIcon = (type: Notification['type']) => {
    switch (type) {
      case 'approval':    return <CheckCircle size={15}    style={{ color: 'var(--theme-nav-active-color)' }} />;
      case 'task':        return <ClipboardList size={15}  style={{ color: 'var(--theme-text-secondary)' }} />;
      case 'message':     return <MessageCircle size={15}  style={{ color: 'var(--theme-nav-active-color)' }} />;
      case 'meeting':     return <Calendar size={15}       style={{ color: 'var(--theme-text-secondary)' }} />;
      case 'alert':       return <AlertTriangle size={15}  style={{ color: 'var(--theme-error)' }} />;
      case 'work_update': return <ClipboardList size={15}  style={{ color: 'var(--theme-text-secondary)' }} />;
    }
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowProfileMenu(false);
      }
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
    setShowProfileMenu(false);
  };

  const hasExpandableDetails = (notification: Notification) => {
    return notification.metadata?.taskId || notification.metadata?.colleagueId || notification.metadata?.taskTitle;
  };

  const handleNotificationClick = (notification: Notification, e: React.MouseEvent) => {
    e.stopPropagation();
    
    if (hasExpandableDetails(notification)) {
      if (expandedNotificationId === notification.id) {
        setExpandedNotificationId(null);
      } else {
        setExpandedNotificationId(notification.id);
      }
    } else {
      if (notification.actionUrl) {
        navigate(notification.actionUrl);
        setShowNotifications(false);
      }
    }
  };

  const handleNotificationAction = (notification: Notification, action: 'view_task' | 'message' | 'navigate') => {
    if (action === 'view_task' && notification.metadata?.taskId) {
      navigate(`/tasks`);
    } else if (action === 'message' && notification.metadata?.colleagueId) {
      navigate(`/messaging?userId=${notification.metadata.colleagueId}`);
    } else if (action === 'navigate' && notification.actionUrl) {
      navigate(notification.actionUrl);
    }
    setShowNotifications(false);
    setExpandedNotificationId(null);
  };

  return (
    <header
      className="h-14 flex items-center justify-between px-5 shrink-0"
      style={{ backgroundColor: 'var(--theme-bg-secondary)', borderBottom: '1px solid var(--theme-border-subtle)' }}
    >
      <div className="flex items-center">
        <span className="font-semibold text-lg tracking-tight select-none" style={{ color: 'var(--theme-text-primary)' }}>ABRE</span>
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={toggleTheme}
          className="p-2 rounded-full transition-colors"
          style={{ color: 'var(--theme-text-muted)' }}
          onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'var(--theme-bg-hover)'; e.currentTarget.style.color = 'var(--theme-text-primary)'; }}
          onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = 'var(--theme-text-muted)'; }}
          data-testid="button-theme-toggle"
        >
          {isDark ? <Sun size={20} /> : <Moon size={20} />}
        </button>

        <div className="relative" ref={notifRef}>
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="relative p-2 rounded-full transition-colors"
            style={{ color: 'var(--theme-text-muted)' }}
            onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--theme-text-primary)')}
            onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--theme-text-muted)')}
            data-testid="button-notifications"
          >
            <Bell size={20} />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 bg-red-500 rounded-full text-[10px] font-bold text-white flex items-center justify-center"
                style={{ border: '2px solid var(--theme-notif-badge-border)' }}
              >
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <div
              className="absolute right-0 mt-2 w-80 rounded-xl shadow-2xl z-50 overflow-hidden"
              style={{ backgroundColor: 'var(--theme-bg-secondary)', border: '1px solid var(--theme-border-strong)' }}
            >
              <div className="px-4 py-3 flex items-center justify-between" style={{ borderBottom: '1px solid var(--theme-border-strong)' }}>
                <h3 className="font-semibold text-sm" style={{ color: 'var(--theme-text-primary)' }}>Notifications</h3>
                <button
                  onClick={() => setShowNotifications(false)}
                  className="p-1 rounded-lg transition-colors"
                  onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'var(--theme-bg-active)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}
                >
                  <X size={14} style={{ color: 'var(--theme-text-muted)' }} />
                </button>
              </div>

              <div className="max-h-80 overflow-y-auto">
                {notifications.length === 0 ? (
                  <div className="px-4 py-8 text-center">
                    <Bell size={32} className="mx-auto mb-2" style={{ color: 'var(--theme-text-dim)' }} />
                    <p className="text-sm" style={{ color: 'var(--theme-text-secondary)' }}>No notifications</p>
                    <p className="text-xs" style={{ color: 'var(--theme-text-dim)' }}>You're all caught up!</p>
                  </div>
                ) : (
                  notifications.map((notification) => (
                    <div key={notification.id} style={{ borderBottom: '1px solid var(--theme-border)' }} className="last:border-b-0">
                      <button
                        onClick={(e) => handleNotificationClick(notification, e)}
                        className="w-full px-4 py-3 flex items-start gap-3 transition-colors text-left"
                        style={!notification.read ? { backgroundColor: 'var(--theme-unread-bg)' } : {}}
                        onMouseEnter={(e) => { if (notification.read) e.currentTarget.style.backgroundColor = 'var(--theme-card-hover)'; }}
                        onMouseLeave={(e) => { if (notification.read) e.currentTarget.style.backgroundColor = 'transparent'; }}
                        data-testid={`notification-${notification.id}`}
                      >
                        <div className="mt-0.5 flex-shrink-0">
                          {getNotificationIcon(notification.type)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium" style={{ color: !notification.read ? 'var(--theme-text-primary)' : 'var(--theme-text-secondary)' }}>
                            {notification.title}
                          </p>
                          <p className={`text-xs ${expandedNotificationId === notification.id ? '' : 'truncate'}`} style={{ color: 'var(--theme-text-secondary)' }}>
                            {notification.description}
                          </p>
                          <p className="text-xs mt-1" style={{ color: 'var(--theme-text-dim)' }}>
                            {notification.time}
                          </p>
                        </div>
                        {hasExpandableDetails(notification) ? (
                          <ChevronRight
                            size={14}
                            className={`flex-shrink-0 mt-1.5 transition-transform ${expandedNotificationId === notification.id ? 'rotate-90' : ''}`}
                            style={{ color: 'var(--theme-text-dim)' }}
                          />
                        ) : (
                          notification.actionUrl && (
                            <ExternalLink size={12} className="flex-shrink-0 mt-1.5" style={{ color: 'var(--theme-text-dim)' }} />
                          )
                        )}
                      </button>

                      {expandedNotificationId === notification.id && hasExpandableDetails(notification) && (
                        <div className="px-4 pb-3 pt-2 space-y-2" style={{ backgroundColor: 'rgba(255,255,255,0.03)' }}>
                          {notification.metadata?.colleagueName && (
                            <div className="flex items-center gap-2 text-xs">
                              <span style={{ color: 'var(--theme-text-dim)' }}>Colleague:</span>
                              <span className="font-medium" style={{ color: 'var(--theme-text-primary)' }}>{notification.metadata.colleagueName}</span>
                            </div>
                          )}
                          {notification.metadata?.taskTitle && (
                            <div className="flex items-center gap-2 text-xs">
                              <span style={{ color: 'var(--theme-text-dim)' }}>Task:</span>
                              <span className="font-medium" style={{ color: 'var(--theme-text-primary)' }}>{notification.metadata.taskTitle}</span>
                            </div>
                          )}

                          <div className="flex gap-2 mt-2 pt-2" style={{ borderTop: '1px solid var(--theme-border)' }}>
                            {notification.metadata?.taskId && (
                              <button
                                onClick={() => handleNotificationAction(notification, 'view_task')}
                                className="flex items-center gap-1 px-2 py-1 text-xs font-medium rounded transition-colors"
                                style={{ color: 'var(--theme-accent)', backgroundColor: 'rgba(138,180,248,0.12)' }}
                                data-testid="button-view-task"
                              >
                                <ClipboardList size={12} />
                                View Task
                              </button>
                            )}
                            {notification.metadata?.colleagueId && (
                              <button
                                onClick={() => handleNotificationAction(notification, 'message')}
                                className="flex items-center gap-1 px-2 py-1 text-xs font-medium rounded transition-colors"
                                style={{ color: 'var(--theme-text-secondary)', backgroundColor: 'var(--theme-bg-hover)', border: '1px solid var(--theme-border-strong)' }}
                                data-testid="button-message-colleague"
                              >
                                <MessageCircle size={12} />
                                Message
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              {notifications.length > 0 && (
                <div className="px-4 py-2" style={{ borderTop: '1px solid var(--theme-border-strong)', backgroundColor: 'rgba(255,255,255,0.02)' }}>
                  <button
                    onClick={() => { navigate('/dashboard'); setShowNotifications(false); }}
                    className="w-full text-center text-xs font-medium hover:underline"
                    style={{ color: 'var(--theme-accent)' }}
                  >
                    View all notifications
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="relative" ref={menuRef}>
          <button
            onClick={() => setShowProfileMenu(!showProfileMenu)}
            className="p-1 rounded-full transition-colors"
            onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'var(--theme-bg-active)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}
            data-testid="button-profile-menu"
          >
            <UserAvatar name={user?.name} avatar={user?.avatar} size="sm" />
          </button>

          {showProfileMenu && (
            <div
              className="absolute right-0 mt-2 w-56 rounded-xl shadow-2xl z-50 overflow-hidden"
              style={{ backgroundColor: 'var(--theme-bg-secondary)', border: '1px solid var(--theme-border-strong)' }}
              data-testid="dropdown-profile"
            >
              <div className="px-4 py-3" style={{ borderBottom: '1px solid var(--theme-border-strong)' }}>
                <p className="text-sm font-medium" style={{ color: 'var(--theme-text-primary)' }}>{user?.name || 'User'}</p>
                <p className="text-xs" style={{ color: 'var(--theme-text-secondary)' }}>{user?.email || ''}</p>
              </div>

              <div className="py-1">
                <button
                  onClick={() => { navigate('/profile'); setShowProfileMenu(false); }}
                  className="w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors"
                  style={{ color: 'var(--theme-text-primary)' }}
                  onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'var(--theme-bg-hover)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}
                  data-testid="menu-item-profile"
                >
                  <User size={16} style={{ color: 'var(--theme-text-secondary)' }} />
                  Profile
                </button>
                <button
                  onClick={() => { navigate('/profile'); setShowProfileMenu(false); }}
                  className="w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors"
                  style={{ color: 'var(--theme-text-primary)' }}
                  onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'var(--theme-bg-hover)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}
                  data-testid="menu-item-settings"
                >
                  <Settings size={16} style={{ color: 'var(--theme-text-secondary)' }} />
                  Settings
                </button>
              </div>

              <div className="mx-3" style={{ height: '1px', backgroundColor: 'var(--theme-border-strong)' }} />

              <div className="py-1">
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors"
                  style={{ color: 'var(--theme-error)' }}
                  onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'var(--theme-bg-hover)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}
                  data-testid="menu-item-logout"
                >
                  <LogOut size={16} />
                  Log out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default NewTopBar;
