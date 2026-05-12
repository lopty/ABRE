import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Icon } from '@iconify/react';
import { useAuth } from '@/contexts/AuthContext';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { useApi } from '@/hooks/useApi';

const DRAWER_WIDTH = 250;

interface NavItem {
  id: string;
  path: string;
  title: string;
  icon: string;
  subitems?: NavItem[];
}

const NickelfoxSidebar = () => {
  const { user } = useAuth();
  const [open, setOpen] = useState(() => {
    const saved = localStorage.getItem('sidebarOpen');
    return saved !== null ? saved === 'true' : true;
  });
  const location = useLocation();
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const handleSidebarToggle = (event: Event) => {
      const customEvent = event as CustomEvent<{ open: boolean }>;
      setOpen(customEvent.detail.open);
      localStorage.setItem('sidebarOpen', customEvent.detail.open.toString());
    };

    window.addEventListener('sidebarToggle', handleSidebarToggle);
    return () => window.removeEventListener('sidebarToggle', handleSidebarToggle);
  }, []);

  const getNavigationItems = (): NavItem[] => {
    const role = user?.role || 'Employee';
    const items: NavItem[] = [];

    items.push({
      id: 'dashboard',
      path: '/dashboard',
      title: 'Dashboard',
      icon: 'mingcute:home-1-fill',
    });

    if (role === 'Employee' || role === 'Coordinator' || role === 'Intern') {
      items.push({
        id: 'aria',
        path: '/problem-log',
        title: 'Raise a Concern',
        icon: 'mdi:robot-outline',
      });
    } else if (role === 'Admin' || role === 'Branch Manager') {
      items.push({
        id: 'aria',
        path: '/problem-log',
        title: 'Aria',
        icon: 'mdi:robot-outline',
        subitems: [
          { id: 'aria-talk', path: '/problem-log', title: 'Talk to Aria', icon: 'mdi:robot-outline' },
          { id: 'aria-complaints', path: '/all-complaints', title: 'View All Complaints', icon: 'bi:chat' },
        ],
      });
    }

    items.push({
      id: 'tasks',
      path: '/tasks',
      title: role === 'Admin' || role === 'Branch Manager' || role === 'Coordinator' ? 'Tasks' : 'My Tasks',
      icon: 'fluent:task-list-square-24-regular',
      subitems: [
        { id: 'tasks-management', path: '/tasks', title: 'Task Management', icon: 'fluent:task-list-square-24-regular' },
        { id: 'tasks-crm', path: '/crm', title: 'CRM', icon: 'clarity:user-line' },
      ],
    });

    if (role === 'Employee' || role === 'Intern') {
      items.push(
        { id: 'wellness', path: '/wellness-dashboard', title: 'Wellness Insights', icon: 'ph:heart-thin' },
        { id: 'performance', path: '/performance', title: 'Performance', icon: 'lucide:line-chart' }
      );
    }

    if (role === 'Admin' || role === 'Branch Manager' || role === 'Coordinator') {
      items.push({
        id: 'team',
        path: '/users',
        title: 'Team',
        icon: 'clarity:user-line',
        subitems: [
          { id: 'team-directory', path: '/users', title: 'Team Directory', icon: 'clarity:user-line' },
        ],
      });

      items.push({
        id: 'analytics',
        path: '/analytics',
        title: 'Analytics',
        icon: 'material-symbols-light:leaderboard-outline',
        subitems: [
          { id: 'analytics-overview', path: '/analytics', title: 'Overview', icon: 'material-symbols-light:leaderboard-outline' },
          { id: 'analytics-behavior', path: '/behavior-analytics', title: 'Behavior Analytics', icon: 'mdi:brain' },
          { id: 'analytics-wellness', path: '/wellness-dashboard', title: 'Burnout Prevention', icon: 'ph:heart-thin' },
        ],
      });

      items.push({
        id: 'reports',
        path: '/reports',
        title: 'Reports',
        icon: 'mdi:file-document-outline',
        subitems: [
          { id: 'reports-main', path: '/reports', title: 'Reports', icon: 'mdi:file-document-outline' },
          ...(role === 'Admin' || role === 'Branch Manager' ? [{ id: 'reports-manager', path: '/manager-evaluation', title: 'Manager Evaluation', icon: 'mdi:account-star' }] : []),
        ],
      });
    }

    items.push({
      id: 'calendar',
      path: '/calendar',
      title: 'Calendar',
      icon: 'lucide:calendar',
      subitems: [
        { id: 'calendar-schedule', path: '/calendar', title: 'Schedule', icon: 'lucide:calendar' },
      ],
    });

    items.push({
      id: 'messages',
      path: '/messages',
      title: 'Messages',
      icon: 'bi:chat',
    });

    if (role === 'Admin') {
      items.push({
        id: 'organization',
        path: '/organization',
        title: 'Organization',
        icon: 'carbon:building',
        subitems: [
          { id: 'org-main', path: '/organization', title: 'Organization', icon: 'carbon:building' },
          { id: 'org-settings', path: '/organization-settings', title: 'Organization Settings', icon: 'mingcute:settings-3-line' },
        ],
      });
    }

    if (role === 'Branch Manager') {
      items.push({
        id: 'branch-management',
        path: '/branch-management',
        title: 'Branch Management',
        icon: 'tabler:building-community',
        subitems: [
          { id: 'branch-main', path: '/branch-management', title: 'Branch Overview', icon: 'tabler:building-community' },
          { id: 'branch-schedule', path: '/branch-schedule', title: 'Branch Schedule', icon: 'mdi:clock-outline' },
        ],
      });
    }
    
    if (role === 'Admin' || role === 'Organization Owner') {
      items.push({
        id: 'branch-schedule',
        path: '/branch-schedule',
        title: 'Branch Schedule',
        icon: 'mdi:clock-outline',
      });
    }

    items.push({
      id: 'gamification',
      path: '/gamification',
      title: 'Games',
      icon: 'clarity:favorite-line',
    });

    return items;
  };

  const navItems = getNavigationItems();

  const toggleSection = (itemId: string) => {
    setExpandedSections(prev => ({
      ...prev,
      [itemId]: !prev[itemId],
    }));
  };

  const isActiveRoute = (path: string) => {
    return location.pathname === path;
  };

  const hasActiveSubitem = (subitems?: NavItem[]) => {
    if (!subitems) return false;
    return subitems.some(subitem => location.pathname === subitem.path);
  };

  return (
    <div
      className="hidden sm:block fixed left-0 top-0 h-screen transition-all duration-300 ease-in-out elegant-sidebar bg-zinc-950"
      style={{
        width: open ? DRAWER_WIDTH : 60,
        zIndex: 1000,
        overflow: 'hidden',
      }}
      data-testid="sidebar"
    >
      {/* Logo Header */}
      <div
        className="flex items-center border-b border-zinc-800/50"
        style={{
          height: '60px',
          padding: '0 20px',
          justifyContent: open ? 'flex-start' : 'center',
          minWidth: DRAWER_WIDTH,
        }}
      >
        <Link to="/dashboard" className="flex items-center gap-3 no-underline">
          <img 
            src="/assets/images/teamitsuitelogo2.png" 
            alt="Team-IT" 
            className="h-10 flex-shrink-0"
            onError={(e) => {
              e.currentTarget.src = '/team-logo.webp';
            }}
          />
          {open && (
            <span className="text-white text-lg font-semibold whitespace-nowrap font-outfit">TeamITsuite</span>
          )}
        </Link>
      </div>

      {/* Navigation List */}
      <nav className="py-4 px-3 h-[calc(100vh-180px)] overflow-y-auto elegant-scrollbar">
        {navItems.map((navItem) => {
          const isActive = isActiveRoute(navItem.path);
          const hasSubitems = navItem.subitems && navItem.subitems.length > 0;
          const hasActive = hasActiveSubitem(navItem.subitems);
          const isExpanded = expandedSections[navItem.id] !== undefined 
            ? expandedSections[navItem.id] 
            : hasActive;

          return (
            <div key={navItem.id} className="mb-1">
              {hasSubitems ? (
                <>
                  <div
                    onClick={() => toggleSection(navItem.id)}
                    className={`flex items-center cursor-pointer transition-all duration-150 rounded-lg ${
                      hasActive 
                        ? 'text-indigo-600 dark:text-white bg-indigo-50 dark:bg-white/5' 
                        : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/5'
                    }`}
                    style={{ 
                      padding: '10px 12px',
                      marginBottom: '2px'
                    }}
                    data-testid={`nav-item-${navItem.id}`}
                  >
                    <div className="flex items-center gap-3 flex-1">
                      <Icon icon={navItem.icon} width={20} height={20} style={{ flexShrink: 0 }} />
                      {open && (
                        <>
                          <span className="text-[14px] font-medium">{navItem.title}</span>
                          <ChevronDown 
                            size={14} 
                            className={`ml-auto transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}
                          />
                        </>
                      )}
                    </div>
                  </div>
                  {isExpanded && open && (
                    <div className="ml-4 mt-1 space-y-0.5 border-l border-zinc-700/50 pl-3">
                      {navItem.subitems?.map((subitem) => {
                        const isSubActive = isActiveRoute(subitem.path);
                        return (
                          <Link
                            key={subitem.id}
                            to={subitem.path}
                            className={`flex items-center gap-3 no-underline transition-all duration-150 rounded-lg ${
                              isSubActive
                                ? 'text-indigo-600 dark:text-white bg-indigo-50 dark:bg-white/5'
                                : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/5'
                            }`}
                            style={{ 
                              padding: '8px 12px',
                              fontSize: '13px'
                            }}
                            data-testid={`nav-subitem-${subitem.id}`}
                          >
                            <Icon icon={subitem.icon} width={18} height={18} style={{ flexShrink: 0 }} />
                            {open && <span className="font-medium">{subitem.title}</span>}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </>
              ) : (
                <Link
                  to={navItem.path}
                  className={`flex items-center gap-3 no-underline transition-all duration-150 rounded-lg ${
                    isActive
                      ? 'text-indigo-600 dark:text-white bg-indigo-50 dark:bg-white/5'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/5'
                  }`}
                  style={{ 
                    padding: '10px 12px',
                    marginBottom: '2px'
                  }}
                  data-testid={`nav-item-${navItem.id}`}
                >
                  <Icon icon={navItem.icon} width={20} height={20} style={{ flexShrink: 0 }} />
                  {open && <span className="text-[14px] font-medium">{navItem.title}</span>}
                </Link>
              )}
            </div>
          );
        })}
      </nav>

      {/* Subscription Banner at bottom */}
      <SubscriptionBanner />
    </div>
  );
};

const SubscriptionBanner = () => {
  const { user } = useAuth();
  const { data: subscription } = useApi<any>('/api/subscription');
  const [open, setOpen] = useState(() => {
    const saved = localStorage.getItem('sidebarOpen');
    return saved !== null ? saved === 'true' : true;
  });

  useEffect(() => {
    const handleSidebarToggle = (event: Event) => {
      const customEvent = event as CustomEvent<{ open: boolean }>;
      setOpen(customEvent.detail.open);
    };

    window.addEventListener('sidebarToggle', handleSidebarToggle);
    return () => window.removeEventListener('sidebarToggle', handleSidebarToggle);
  }, []);

  if (!subscription) return null;

  const getPlanColor = () => {
    if (subscription.plan === 'enterprise') return '#ffffff';
    if (subscription.plan === 'pro') return '#ffffff';
    return '#ffffff';
  };

  const getPlanIcon = () => {
    if (subscription.plan === 'enterprise') return 'mdi:crown';
    if (subscription.plan === 'pro') return 'mdi:star';
    return 'mdi:account';
  };

  return (
    <div
      className="absolute bottom-0 left-0 border-t border-zinc-800/50 transition-all duration-300 bg-zinc-900/50"
      style={{
        width: '100%',
        padding: open ? '14px' : '8px',
        minHeight: '100px',
      }}
    >
      {open ? (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <Icon icon={getPlanIcon()} width={18} height={18} className="text-indigo-600 dark:text-indigo-400" />
            <span className="text-white text-[13px] font-medium capitalize">
              {subscription.plan} Plan
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <div className="flex justify-between items-center">
              <span className="text-zinc-500 dark:text-zinc-400 text-[11px]">Users</span>
              <span className="text-white text-[11px] font-medium">
                {subscription.usersCount || 0} / {subscription.usersLimit || '∞'}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-zinc-500 dark:text-zinc-400 text-[11px]">Status</span>
              <span className={`text-[11px] font-medium capitalize ${
                subscription.status === 'active' ? 'text-green-600 dark:text-green-400' : 'text-red-500'
              }`}>
                {subscription.status}
              </span>
            </div>
          </div>
          <Link
            to="/subscription"
            className="mt-1 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-medium rounded-lg text-center no-underline transition-all duration-200"
          >
            Manage Plan
          </Link>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-1">
          <Icon icon={getPlanIcon()} width={24} height={24} className="text-indigo-600 dark:text-indigo-400" />
        </div>
      )}
    </div>
  );
};

export default NickelfoxSidebar;
