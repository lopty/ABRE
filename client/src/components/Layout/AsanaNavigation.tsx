import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { 
  Menu,
  X,
  LogOut,
  Crown,
  Moon,
  Sun,
  LayoutGrid,
  Bot,
  Users,
  Trophy,
  Building,
  GitBranch,
  Package,
  CheckSquare,
  MessageSquare,
  Calendar,
  Star,
  AlertTriangle,
  Heart,
  TrendingUp,
  BarChart3,
  FileText
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useApiOptimized as useApi } from '../../hooks/useApiOptimized';

const AsanaNavigation: React.FC = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [activeSubmenu, setActiveSubmenu] = useState<string | null>(null);
  
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();

  const { data: currentUser } = useApi(`/api/users/${user?.id}`);
  const displayUser = currentUser || user;
  const { data: unreadCounts } = useApi('/api/messages/unread-counts');
  const totalUnreadChats = unreadCounts?.totalUnreadChats || 0;
  const { data: subscriptionData } = useApi(`/api/subscriptions/status/${user?.organizationId}`);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  // Get Meta Business-style bold stroke icons for main items
  const getMainItemIcon = (key: string) => {
    const iconProps = { className: "h-5 w-5", strokeWidth: 2.5 };
    
    switch (key) {
      case 'dashboard':
        return <LayoutGrid {...iconProps} />;
      case 'messages':
        return <MessageSquare {...iconProps} />;
      case 'subscription':
        return <Star {...iconProps} />;
      case 'branch_management':
        return <GitBranch {...iconProps} />;
      case 'raise_concern':
        return <AlertTriangle {...iconProps} />;
      case 'wellness_insights':
        return <Heart {...iconProps} />;
      case 'surveys':
        return <FileText {...iconProps} />;
      case 'performance':
        return <TrendingUp {...iconProps} />;
      case 'my_tasks':
      case 'task_management':
        return <CheckSquare {...iconProps} />;
      case 'crm':
        return <Users {...iconProps} />;
      case 'games':
        return <Trophy {...iconProps} />;
      case 'ARIA':
        return <Bot {...iconProps} />;
      case 'TASKS':
        return <CheckSquare {...iconProps} />;
      case 'TEAM':
        return <Users {...iconProps} />;
      case 'ANALYTICS':
        return <BarChart3 {...iconProps} />;
      case 'BURNOUT_PREVENTION':
        return <Heart {...iconProps} />;
      case 'REPORTS':
        return <FileText {...iconProps} />;
      case 'CALENDAR':
        return <Calendar {...iconProps} />;
      case 'ORGANIZATION':
        return <Building {...iconProps} />;
      case 'BRANCH':
        return <GitBranch {...iconProps} />;
      case 'DEPARTMENT':
        return <Package {...iconProps} />;
      default:
        return <LayoutGrid {...iconProps} />;
    }
  };

  // Check if a path is active
  const isActive = (path: string, exact = false) => {
    if (exact) {
      return location.pathname === path;
    }
    return location.pathname.startsWith(path);
  };

  // Meta Business-style navigation structure based on role
  const getMainNavigationItems = () => {
    const items = [];
    const userRole = displayUser?.role || '';

    // Admin/Manager Navigation
    if (['Admin', 'Manager'].includes(userRole)) {
      // Standalone items
      items.push(
        { key: 'dashboard', name: 'Dashboard', path: '/dashboard', exact: true, type: 'standalone' },
        { key: 'messages', name: 'Messages', path: '/messages', badge: totalUnreadChats > 0 ? totalUnreadChats : undefined, type: 'standalone' },
        { key: 'subscription', name: 'Subscription', path: '/subscription', type: 'standalone' }
      );

      // Aria category
      items.push({
        key: 'ARIA',
        name: 'Aria',
        type: 'category',
        items: [
          { name: 'talk to aria', path: '/problem-log' },
          { name: 'view all complaints', path: '/all-complaints' }
        ]
      });

      // Tasks category
      items.push({
        key: 'TASKS',
        name: 'Tasks',
        type: 'category',
        items: [
          { name: 'task management', path: '/tasks' },
          { name: 'crm', path: '/crm' }
        ]
      });

      // Team category
      items.push({
        key: 'TEAM',
        name: 'Team',
        type: 'category',
        items: [
          { name: 'team directory', path: '/users' },

        ]
      });

      // Analytics category
      items.push({
        key: 'ANALYTICS',
        name: 'Analytics',
        type: 'category',
        items: [
          { name: 'overview', path: '/analytics' },
          { name: 'behavioral analytics', path: '/behavior-analytics' },
          { name: 'burnout prevention', path: '/burnout-prevention' },

        ]
      });

      // Reports category
      items.push({
        key: 'REPORTS',
        name: 'Reports',
        type: 'category',
        items: [
          { name: 'performance reports', path: '/performance-reports' },
          { name: 'manager evaluation', path: '/manager-evaluation' }
        ]
      });

      // Calendar category
      items.push({
        key: 'CALENDAR',
        name: 'Calendar',
        type: 'category',
        items: [
          { name: 'schedule', path: '/calendar' }
        ]
      });

      // Organization category
      items.push({
        key: 'ORGANIZATION',
        name: 'Organization',
        type: 'category',
        items: [
          { name: 'organization', path: '/organization' },
          ...(userRole === 'Admin' ? [{ name: 'organization settings', path: '/organization-settings' }] : [])
        ]
      });

      // Games standalone
      items.push({ key: 'games', name: 'Games', path: '/gamification', type: 'standalone' });
    }

    // Branch Manager Navigation
    else if (userRole === 'Branch Manager') {
      // Standalone items
      items.push(
        { key: 'dashboard', name: 'Dashboard', path: '/dashboard', exact: true, type: 'standalone' },
        { key: 'messages', name: 'Messages', path: '/messages', badge: totalUnreadChats > 0 ? totalUnreadChats : undefined, type: 'standalone' },
        { key: 'branch_management', name: 'Branch Management', path: '/branch-management', type: 'standalone' }
      );

      // Aria category
      items.push({
        key: 'ARIA',
        name: 'Aria',
        type: 'category',
        items: [
          { name: 'talk to aria', path: '/problem-log' },
          { name: 'view all complaints', path: '/all-complaints' }
        ]
      });

      // Tasks category
      items.push({
        key: 'TASKS',
        name: 'Tasks',
        type: 'category',
        items: [
          { name: 'task management', path: '/tasks' },
          { name: 'crm', path: '/crm' }
        ]
      });

      // Team category
      items.push({
        key: 'TEAM',
        name: 'Team',
        type: 'category',
        items: [
          { name: 'team directory', path: '/users' },

        ]
      });

      // Analytics category
      items.push({
        key: 'ANALYTICS',
        name: 'Analytics',
        type: 'category',
        items: [
          { name: 'overview', path: '/analytics' },
          { name: 'behavioral analytics', path: '/behavior-analytics' },
          { name: 'burnout prevention', path: '/burnout-prevention' },

        ]
      });

      // Reports category
      items.push({
        key: 'REPORTS',
        name: 'Reports',
        type: 'category',
        items: [
          { name: 'performance reports', path: '/performance-reports' },
          { name: 'manager evaluation', path: '/manager-evaluation' }
        ]
      });

      // Calendar category
      items.push({
        key: 'CALENDAR',
        name: 'Calendar',
        type: 'category',
        items: [
          { name: 'schedule', path: '/calendar' }
        ]
      });

      // Games standalone
      items.push({ key: 'games', name: 'Games', path: '/gamification', type: 'standalone' });
    }

    // Coordinator/Intern Navigation
    else if (['Coordinator', 'Intern'].includes(userRole)) {
      // Standalone items
      items.push(
        { key: 'dashboard', name: 'Dashboard', path: '/dashboard', exact: true, type: 'standalone' },
        { key: 'raise_concern', name: 'Raise a Concern', path: '/problem-log', type: 'standalone' },
        { key: 'wellness_insights', name: 'Wellness Insights', path: '/wellness-insights', type: 'standalone' },
        { key: 'messages', name: 'Messages', path: '/messages', badge: totalUnreadChats > 0 ? totalUnreadChats : undefined, type: 'standalone' },
        { key: 'my_tasks', name: 'My Tasks', path: '/my-tasks', type: 'standalone' },
        { key: 'task_management', name: 'Task Management', path: '/tasks', type: 'standalone' },
        { key: 'crm', name: 'CRM', path: '/crm', type: 'standalone' }
      );

      // Analytics category
      items.push({
        key: 'ANALYTICS',
        name: 'Analytics',
        type: 'category',
        items: [
          { name: 'burnout prevention', path: '/burnout-prevention' },

        ]
      });

      // Reports category
      items.push({
        key: 'REPORTS',
        name: 'Reports',
        type: 'category',
        items: [
          { name: 'performance reports', path: '/performance-reports' },
          { name: 'reports', path: '/reports' }
        ]
      });

      // Calendar category
      items.push({
        key: 'CALENDAR',
        name: 'Calendar',
        type: 'category',
        items: [
          { name: 'schedule', path: '/calendar' }
        ]
      });

      // Games standalone
      items.push({ key: 'games', name: 'Games', path: '/gamification', type: 'standalone' });
    }

    // Employee Navigation (expanded)
    else {
      // Standalone items
      items.push(
        { key: 'dashboard', name: 'Dashboard', path: '/dashboard', exact: true, type: 'standalone' },
        { key: 'raise_concern', name: 'Raise a Concern', path: '/problem-log', type: 'standalone' },
        { key: 'wellness_insights', name: 'Wellness Insights', path: '/wellness-insights', type: 'standalone' },
        { key: 'messages', name: 'Messages', path: '/messages', badge: totalUnreadChats > 0 ? totalUnreadChats : undefined, type: 'standalone' },
        { key: 'my_tasks', name: 'My Tasks', path: '/my-tasks', type: 'standalone' },
        { key: 'crm', name: 'CRM', path: '/crm', type: 'standalone' },
        { key: 'games', name: 'Games', path: '/gamification', type: 'standalone' }
      );

      // Analytics category
      items.push({
        key: 'ANALYTICS',
        name: 'Analytics',
        type: 'category',
        items: [
          { name: 'burnout prevention', path: '/burnout-prevention' },

        ]
      });

      // Calendar category
      items.push({
        key: 'CALENDAR',
        name: 'Calendar',
        type: 'category',
        items: [
          { name: 'schedule', path: '/calendar' }
        ]
      });
    }

    return items;
  };

  // Handle main item click
  const handleMainItemClick = (item: any) => {
    if (item.type === 'standalone') {
      // Navigate directly for standalone items
      navigate(item.path);
    } else if (item.type === 'category') {
      // Toggle submenu for category items
      if (activeSubmenu === item.key) {
        setActiveSubmenu(null);
      } else {
        setActiveSubmenu(item.key);
      }
    }
  };

  useEffect(() => {
    const root = document.documentElement;
    const width = isSidebarOpen ? '256px' : '60px';
    root.style.setProperty('--sidebar-width', width);
    localStorage.setItem('sidebarOpen', JSON.stringify(isSidebarOpen));
    window.dispatchEvent(new CustomEvent('sidebar:toggle', { detail: { width } }));
  }, [isSidebarOpen]);

  if (!isSidebarOpen) {
    return (
      <div className="fixed top-0 left-0 bottom-0 w-[60px] app-sidebar bg-background border-r border-border z-[100] flex flex-col shrink-0" style={{ width: '60px', minWidth: '60px', maxWidth: '60px' }}>
        {/* Header with menu button */}
        <div className="flex items-center justify-center p-3 pt-6 border-b border-border">
          <button
            onClick={() => setIsSidebarOpen(true)}
            className="p-1 hover:bg-accent rounded-md text-muted-foreground dark:hover:bg-gray-700 dark:text-gray-400"
            data-testid="button-expand-sidebar"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
        
        {/* Main Navigation Icons */}
        <div className="flex-1 overflow-y-auto py-4 sidebar-nav-scroll">
          {getMainNavigationItems().map((item) => (
            <div key={item.key} className="mb-4">
              <button
                onClick={() => handleMainItemClick(item)}
                className={`w-full flex justify-center px-3 py-3 hover:bg-accent rounded-md mx-2 transition-colors cursor-pointer group relative ${
                  (item.type === 'standalone' && item.path && isActive(item.path, item.exact)) || 
                  (item.type === 'category' && activeSubmenu === item.key)
                    ? 'bg-primary/10 text-primary' 
                    : 'text-muted-foreground'
                }`}
              >
                <div className="group-hover:text-foreground">
                  {getMainItemIcon(item.key)}
                </div>
                {item.badge && (
                  <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center">
                    {item.badge}
                  </span>
                )}
              </button>
              
              {/* Submenu for category items when active */}
              {item.type === 'category' && activeSubmenu === item.key && item.items && (
                <div className="fixed left-[60px] top-0 bottom-0 w-64 app-sidebar bg-background border-r border-border z-[99] flex flex-col">
                  <div className="flex items-center justify-between p-4 pt-6 border-b border-border">
                    <span className="font-semibold text-foreground">{item.name}</span>
                    <button
                      onClick={() => setActiveSubmenu(null)}
                      className="p-1 hover:bg-accent rounded-md text-muted-foreground"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="flex-1 overflow-y-auto py-4">
                    {item.items.map((subItem, index) => (
                      <Link
                        key={index}
                        to={subItem.path}
                        className={`block px-4 py-3 text-sm transition-colors ${
                          isActive(subItem.path)
                            ? 'text-primary bg-primary/10 font-bold'
                            : 'text-foreground hover:text-primary hover:bg-accent font-medium'
                        }`}
                        onClick={() => setActiveSubmenu(null)}
                      >
                        {subItem.name}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
        
        {/* Footer - Theme and Logout */}
        <div className="border-t border-border p-3">
          <div className="flex flex-col gap-2 items-center">
            <button
              onClick={toggleTheme}
              className="p-2 hover:bg-accent rounded-md text-muted-foreground dark:hover:bg-gray-700 dark:text-gray-400"
              data-testid="button-toggle-theme"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              onClick={handleLogout}
              className="p-2 hover:bg-accent rounded-md text-muted-foreground dark:hover:bg-gray-700 dark:text-gray-400"
              data-testid="button-logout"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed top-0 left-0 bottom-0 w-64 app-sidebar bg-background border-r border-border z-[100] flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between p-4 pt-6 border-b border-border">
        <div className="flex items-center gap-3">
          <img 
            src="/logo-icon.png" 
            alt="Team-IT" 
            className="w-8 h-8 rounded-md"
          />
          <span className="font-semibold text-lg text-foreground">Team-IT</span>
        </div>
        <button
          onClick={() => setIsSidebarOpen(false)}
          className="p-1 hover:bg-accent rounded-md text-muted-foreground dark:hover:bg-gray-700 dark:text-gray-400"
          data-testid="button-collapse-sidebar"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Check if submenu is active */}
      {activeSubmenu ? (
        <div className="flex flex-col h-full">
          {/* Submenu Header */}
          <div className="flex items-center justify-between p-4 border-b border-border">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setActiveSubmenu(null)}
                className="p-1 hover:bg-accent rounded-md text-muted-foreground"
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <span className="font-semibold text-foreground">
                {getMainNavigationItems().find(item => item.key === activeSubmenu)?.name}
              </span>
            </div>
          </div>
          
          {/* Submenu Items */}
          <div className="flex-1 overflow-y-auto py-4">
            {getMainNavigationItems()
              .find(item => item.key === activeSubmenu)
              ?.items?.map((subItem, index) => (
                <Link
                  key={index}
                  to={subItem.path}
                  className={`block px-4 py-3 text-sm transition-colors ${
                    isActive(subItem.path)
                      ? 'text-primary bg-primary/10 font-bold'
                      : 'text-foreground hover:text-primary hover:bg-accent font-medium'
                  }`}
                  data-testid={`link-${subItem.name.replace(/\s+/g, '-').toLowerCase()}`}
                >
                  {subItem.name}
                </Link>
              ))}
          </div>
        </div>
      ) : (
        /* Main Navigation */
        <div className="flex-1 overflow-y-auto py-4 sidebar-nav-scroll">
          <div className="space-y-1">
            {getMainNavigationItems().map((item) => (
              <button
                key={item.key}
                onClick={() => handleMainItemClick(item)}
                className={`w-full flex items-center gap-3 px-4 py-3 text-sm transition-colors text-left ${
                  (item.type === 'standalone' && item.path && isActive(item.path, item.exact)) || 
                  (item.type === 'category' && activeSubmenu === item.key)
                    ? 'text-primary bg-primary/10 font-bold'
                    : 'text-foreground hover:text-primary hover:bg-accent font-medium'
                }`}
                data-testid={`button-${item.name.replace(/\s+/g, '-').toLowerCase()}`}
              >
                <div className="flex items-center gap-3 flex-1">
                  {getMainItemIcon(item.key)}
                  <span>{item.name}</span>
                </div>
                {item.badge && (
                  <span className="bg-red-500 text-white text-xs px-2 py-1 rounded-full">
                    {item.badge}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="border-t border-gray-700 p-4">
        <div className="space-y-1">
          <Link
            to="/subscription"
            className="flex items-center gap-3 px-3 py-2 text-sm text-foreground hover:text-white hover:bg-accent rounded-md transition-colors dark:text-gray-300 dark:hover:text-white dark:hover:bg-gray-700"
            data-testid="link-subscription"
          >
            <Crown className="h-4 w-4 text-yellow-500" />
            <span className="font-medium">Subscription</span>
            {subscriptionData?.plan && (
              <span className="ml-auto text-xs bg-primary text-primary-foreground px-2 py-1 rounded-md">
                {subscriptionData.plan.toUpperCase()}
              </span>
            )}
          </Link>
          
          <button
            onClick={toggleTheme}
            className="flex w-full items-center gap-3 px-3 py-2 text-sm text-foreground hover:text-white hover:bg-accent rounded-md transition-colors dark:text-gray-300 dark:hover:text-white dark:hover:bg-gray-700"
            data-testid="button-toggle-theme"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            <span className="font-medium">
              {isDark ? 'Light Mode' : 'Dark Mode'}
            </span>
          </button>

          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 px-3 py-2 text-sm text-foreground hover:text-white hover:bg-accent rounded-md transition-colors dark:text-gray-300 dark:hover:text-white dark:hover:bg-gray-700"
            data-testid="button-logout"
          >
            <LogOut className="h-4 w-4" />
            <span className="font-medium">Logout</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default AsanaNavigation;