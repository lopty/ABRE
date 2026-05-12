import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { 
  Home, 
  CheckSquare, 
  Users, 
  BarChart3, 
  MessageSquare, 
  Settings,
  Menu,
  X,
  LogOut,
  Building,
  Calendar,
  Gamepad2,
  FileText,
  Activity,
  Target,
  Layers,
  ChevronDown,
  ChevronRight,
  Plus,
  Heart,
  Crown,
  Moon,
  Sun,
  Bot,
  LucideIcon
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useApiOptimized as useApi } from '../../hooks/useApiOptimized';
import { UserAvatar } from '../UserAvatar';
import CurrencySelector from '../CurrencySelector';

// Type definitions for navigation items
interface NavigationItem {
  name: string;
  path: string;
  icon: LucideIcon;
  exact?: boolean;
  badge?: number;
}

interface NavigationSection {
  name: string;
  icon: LucideIcon;
  items: NavigationItem[];
}

interface NavigationStructure {
  main: NavigationItem[];
  sections: Record<string, NavigationSection>;
  afterSections?: NavigationItem[];
}

const CleanNavigation: React.FC = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(() => {
    const saved = localStorage.getItem('sidebarOpen');
    return saved !== null ? saved === 'true' : true;
  });
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({});
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  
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

  const toggleSection = (section: string) => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev[section]
    }));
  };

  useEffect(() => {
    localStorage.setItem('sidebarOpen', isSidebarOpen.toString());
    const root = document.documentElement;
    root.style.setProperty('--sidebar-width', isSidebarOpen ? '256px' : '16px');
  }, [isSidebarOpen]);

  // Navigation structure with role-based access (restored from original)
  const getNavigationStructure = (): NavigationStructure => {
    const structure: NavigationStructure = {
      main: [],
      sections: {}
    };

    // Main items (always visible)
    structure.main = [
      { name: 'Dashboard', path: '/dashboard', icon: Home, exact: true }
    ];

    // Role-based concern/complaint access
    if (['Employee', 'Coordinator'].includes(displayUser?.role || '')) {
      // Only employees and coordinators can raise concerns
      structure.main.push({
        name: 'Raise a Concern',
        path: '/problem-log',
        icon: Bot,
        exact: true
      });
    } else if (['Admin', 'Branch Manager'].includes(displayUser?.role || '')) {
      // Aria section with dropdown for Admins and Branch Managers
      structure.sections.aria = {
        name: 'Aria',
        icon: Bot,
        items: [
          { name: 'Talk to Aria', path: '/problem-log', icon: Bot },
          { name: 'View All Complaints', path: '/all-complaints', icon: MessageSquare }
        ]
      };
    }

    // Create Tasks section with CRM as sub-item
    structure.sections.tasks = {
      name: (['Admin', 'Manager', 'Branch Manager', 'Coordinator'].includes(displayUser?.role || '')) ? 'Tasks' : 'My Tasks',
      icon: CheckSquare,
      items: [
        { name: 'Task Management', path: '/tasks', icon: CheckSquare },
        { name: 'CRM', path: '/crm', icon: Users }
      ]
    };

    // Add additional main items for non-management roles
    if (!['Admin', 'Manager', 'Branch Manager', 'Coordinator'].includes(displayUser?.role || '')) {
      structure.main.push(
        { name: 'Wellness Insights', path: '/wellness-dashboard', icon: Heart },
        { name: 'Performance', path: '/performance', icon: Target }
      );
    }

    // Team Section
    if (['Admin', 'Manager', 'Branch Manager', 'Coordinator'].includes(displayUser?.role || '')) {
      structure.sections.team = {
        name: 'Team',
        icon: Users,
        items: [
          { name: 'Team Directory', path: '/users', icon: Users },
        ]
      };
    }

    // Analytics Section (without Reports)
    structure.sections.analytics = {
      name: 'Analytics',
      icon: BarChart3,
      items: []
    };

    if (['Admin', 'Manager', 'Branch Manager', 'Coordinator'].includes(displayUser?.role || '')) {
      structure.sections.analytics.items.push(
        { name: 'Overview', path: '/analytics', icon: BarChart3 }
      );
      
      // Intelligence features for management
      structure.sections.analytics.items.push(
        { name: 'Behavior Analytics', path: '/behavior-analytics', icon: Activity },
        { name: 'Burnout Prevention Intelligence', path: '/wellness-dashboard', icon: Heart }
      );
    }

    // Reports Section (new standalone section)
    structure.sections.reports = {
      name: 'Reports',
      icon: FileText,
      items: [
        { name: 'Reports', path: '/reports', icon: FileText }
      ]
    };

    // Add Manager Evaluation to Reports section for Admin users
    if (['Admin', 'Administrator', 'Organization Owner'].includes(displayUser?.role || '')) {
      structure.sections.reports.items.push(
        { name: 'Manager Evaluation', path: '/manager-evaluation', icon: Target }
      );
    }

    // Calendar Section
    structure.sections.calendar = {
      name: 'Calendar',
      icon: Calendar,
      items: [
        { name: 'Schedule', path: '/calendar', icon: Calendar }
      ]
    };

    // Common items (not in sections)
    structure.main.push(
      { name: 'Messages', path: '/messages', icon: MessageSquare, badge: totalUnreadChats }
    );

    // Subscription - Only for Admin users who manage the organization
    if (user?.role === 'Admin') {
      structure.main.push(
        { name: 'Subscription', path: '/subscription', icon: Crown }
      );
    }

    // Branch Manager access to manage their branch
    if (user?.role === 'Branch Manager') {
      structure.main.push(
        { name: 'Branch Management', path: '/branch-management', icon: Building }
      );
    }

    // Organization Section - move Organization Settings under Organization
    if (user?.role === 'Admin' || user?.role === 'Manager') {
      structure.sections.organization = {
        name: 'Organization',
        icon: Building,
        items: [
          { name: 'Organization', path: '/organization', icon: Building }
        ]
      };

      // Admin only - Organization Settings under Organization
      if (user?.role === 'Admin') {
        structure.sections.organization.items.push(
          { name: 'Organization Settings', path: '/organization-settings', icon: Settings }
        );
      }
    }

    // Add structure for items that appear after all sections
    structure.afterSections = [
      { name: 'Games', path: '/gamification', icon: Gamepad2 }
    ];

    return structure;
  };

  const navigationStructure = getNavigationStructure();
  
  // Flatten for mobile
  const navigationItems = [
    ...navigationStructure.main,
    ...Object.values(navigationStructure.sections).flatMap((section: any) => section.items),
    ...(navigationStructure.afterSections || [])
  ];

  const isActive = (path: string, exact = false) => {
    if (exact) {
      return location.pathname === path;
    }
    return location.pathname.startsWith(path);
  };

  interface NavigationItem {
    name: string;
    path: string;
    icon: any;
    exact?: boolean;
    adminOnly?: boolean;
    badge?: number;
    premium?: boolean;
    expandable?: boolean;
    section?: string;
  }

  // Asana-style navigation item without icons
  const AsanaNavItem = ({ item, isMainItem, isSection = false }: { 
    item: NavigationItem | any, 
    isMainItem: boolean,
    isSection?: boolean 
  }) => {
    const active = !isSection && isActive(item.path, item.exact);

    if (item.adminOnly && user?.role !== 'Admin') return null;

    // Don't render section headers as clickable
    if (isSection) {
      return (
        <div className="px-3 py-2">
          <span className={`
            text-sm font-semibold text-white
            ${!isSidebarOpen ? 'sr-only' : ''}
          `}>
            {item.name}
          </span>
        </div>
      );
    }

    return (
      <Link
        to={item.path}
        className={`
          group flex items-center px-3 py-2 text-sm rounded-lg transition-all duration-200
          ${isMainItem 
            ? 'font-semibold' 
            : 'font-normal ml-4'
          }
          ${active 
            ? 'bg-blue-900/20 text-blue-700 dark:text-blue-300' 
            : 'text-gray-300 hover:bg-gray-800/50 hover:text-gray-900 dark:hover:text-white'
          }
          ${!isSidebarOpen ? 'justify-center px-2' : ''}
        `}
      >
        {isSidebarOpen && (
          <>
            <span className="truncate">{item.name}</span>
            
            {item.badge && (
              <span className="ml-auto bg-red-500 text-white text-xs px-2 py-1 rounded-full min-w-[18px] text-center">
                {item.badge > 99 ? '99+' : item.badge}
              </span>
            )}
          </>
        )}
        
        {!isSidebarOpen && (
          <span className="sr-only">{item.name}</span>
        )}
      </Link>
    );
  };

  const NavItem = ({ item }: { item: NavigationItem }) => {
    const Icon = item.icon;
    const active = isActive(item.path, item.exact);
    const expanded = item.expandable ? expandedSections[item.section || ''] : false;

    if (item.adminOnly && user?.role !== 'Admin') return null;

    return (
      <div className="relative">
        {item.expandable ? (
          <button
            onClick={() => toggleSection(item.section || '')}
            className={`
              w-full group flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-all duration-200
              ${active 
                ? 'bg-blue-900/20 text-blue-700 dark:text-blue-300' 
                : 'text-gray-300 hover:bg-gray-800/50 hover:text-gray-900 dark:hover:text-white'
              }
            `}
          >
            <Icon className={`h-4 w-4 flex-shrink-0 ${active ? 'text-blue-600 dark:text-blue-400' : 'text-gray-500 dark:text-gray-400'}`} />
            
            {isSidebarOpen && (
              <>
                <span className="truncate">{item.name}</span>
                
                {item.badge && (
                  <span className="ml-auto bg-red-500 text-white text-xs px-2 py-1 rounded-full min-w-[18px] text-center">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
                
                {item.premium && (
                  <span className="ml-auto bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 text-xs px-2 py-1 rounded-full">
                    Free
                  </span>
                )}
                
                {item.expandable && (
                  <ChevronRight className={`h-4 w-4 ml-auto transition-transform ${expanded ? 'rotate-90' : ''}`} />
                )}
              </>
            )}
          </button>
        ) : (
          <button
            onClick={() => {
              // Close mobile menu first
              setIsMobileMenuOpen(false);
              
              // Force navigation - this works in both dev and production
              navigate(item.path);
            }}
            className={`
              group flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-all duration-200 w-full text-left
              ${active 
                ? 'bg-blue-900/20 text-blue-700 dark:text-blue-300' 
                : 'text-gray-300 hover:bg-gray-800/50 hover:text-gray-900 dark:hover:text-white'
              }
            `}
          >
            <Icon className={`h-4 w-4 flex-shrink-0 ${active ? 'text-blue-600 dark:text-blue-400' : 'text-gray-500 dark:text-gray-400'}`} />
            
            {isSidebarOpen && (
              <>
                <span className="truncate">{item.name}</span>
                
                {item.badge && (
                  <span className="ml-auto bg-red-500 text-white text-xs px-2 py-1 rounded-full min-w-[18px] text-center">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
                
                {item.premium && (
                  <span className="ml-auto bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 text-xs px-2 py-1 rounded-full">
                    Free
                  </span>
                )}
              </>
            )}
          </button>
        )}
      </div>
    );
  };

  return (
    <>
      {/* Desktop Sidebar */}
      <div className={`
        hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 lg:z-50 
        transition-all duration-300 ease-in-out
        ${isSidebarOpen ? 'lg:w-64' : 'lg:w-16'}
        bg-gray-900 border-r border-gray-800
      `}>
        {/* Header */}
        <div className="flex items-center gap-3 px-4 py-4 border-b border-gray-800">
          <div className="w-8 h-8 flex items-center justify-center flex-shrink-0">
            <img 
              src="/logo-icon.png" 
              alt="Team-IT" 
              className="w-8 h-8"
            />
          </div>
          
          {isSidebarOpen && (
            <>
              <div className="flex flex-col">
                <span className="text-lg font-semibold text-white">Team-IT</span>
              </div>
              <button
                onClick={() => setIsSidebarOpen(false)}
                className="ml-auto p-1 hover:bg-gray-800 rounded-md text-gray-500 hover:text-gray-400 dark:hover:text-gray-300"
              >
                <X className="h-4 w-4" />
              </button>
            </>
          )}
          
          {!isSidebarOpen && (
            <button
              onClick={() => setIsSidebarOpen(true)}
              className="p-1 hover:bg-gray-800 rounded-md text-gray-500 hover:text-gray-400 dark:hover:text-gray-300 hidden lg:block"
            >
              <Menu className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Search - only when expanded */}
        {isSidebarOpen && (
          <div className="px-4 py-3 border-b border-gray-800">
            <div className="relative">
              <input
                type="text"
                placeholder="Search..."
                className="w-full px-3 py-2 text-sm bg-gray-800 border border-gray-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent placeholder-gray-500 dark:placeholder-gray-400"
              />
            </div>
          </div>
        )}

        {/* Workspace Selector - only when expanded */}
        {isSidebarOpen && displayUser && (
          <div className="px-4 py-3 border-b border-gray-800">
            <div className="flex items-center gap-3 p-2 bg-gray-800 rounded-lg">
              <div className="w-6 h-6 bg-gradient-to-br from-purple-500 to-blue-500 rounded flex-shrink-0"></div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-white truncate">
                  Main Workspace
                </div>
              </div>
              <ChevronDown className="h-4 w-4 text-gray-500 dark:text-gray-400" />
            </div>
          </div>
        )}

        {/* Navigation Items - Asana Style */}
        <nav className="flex-1 px-4 py-4 space-y-1 overflow-y-auto">
          {/* Main navigation items - Bold */}
          {navigationStructure.main.map((item) => (
            <AsanaNavItem key={item.path} item={item} isMainItem={true} />
          ))}
          
          {/* Section items - All visible, no collapsing */}
          {Object.entries(navigationStructure.sections).map(([sectionKey, section]: [string, any]) => {
            if (section.items.length === 0) return null;
            
            return (
              <div key={sectionKey} className="space-y-1">
                {/* Section header - Bold like main items */}
                <AsanaNavItem item={{ name: section.name, path: '#', icon: section.icon }} isMainItem={true} isSection={true} />
                
                {/* Section items - Light weight, indented */}
                <div className="space-y-1">
                  {section.items.map((item: any) => (
                    <AsanaNavItem key={item.path} item={item} isMainItem={false} />
                  ))}
                </div>
              </div>
            );
          })}
          
          {/* After sections items - Bold */}
          {navigationStructure.afterSections?.map((item: any) => (
            <AsanaNavItem key={item.path} item={item} isMainItem={true} />
          ))}
        </nav>

        {/* Footer - Upgrade Button */}
        <div className="px-4 py-4 border-t border-gray-800">
          {isSidebarOpen && (
            <>
              {/* Theme Toggle */}
              <div className="mb-3">
                <button
                  onClick={toggleTheme}
                  className="flex items-center gap-2 w-full p-2 text-sm text-gray-300 hover:bg-gray-800 rounded-lg transition-colors"
                  title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                >
                  {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                  <span>{isDark ? 'Light Mode' : 'Dark Mode'}</span>
                </button>
              </div>

              {/* Upgrade Button */}
              <Link
                to="/subscription-plans"
                className="flex items-center gap-2 w-full p-3 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white rounded-lg transition-all duration-200 shadow-sm hover:shadow-md"
              >
                <Crown className="h-4 w-4" />
                <div className="flex-1 text-left">
                  <div className="text-sm font-medium">Upgrade Plan</div>
                  <div className="text-xs opacity-80">Get more features</div>
                </div>
              </Link>
            </>
          )}
          
          {!isSidebarOpen && (
            <div className="space-y-2">
              {/* Theme toggle when collapsed */}
              <button
                onClick={toggleTheme}
                className="p-2 w-full hover:bg-gray-800 rounded-md text-gray-500 hover:text-gray-400 dark:hover:text-gray-300 transition-colors"
                title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              >
                {isDark ? <Sun className="h-4 w-4 mx-auto" /> : <Moon className="h-4 w-4 mx-auto" />}
              </button>
              
              {/* Upgrade button when collapsed */}
              <Link
                to="/subscription-plans"
                className="p-2 w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white rounded-md transition-all duration-200 flex items-center justify-center"
                title="Upgrade Plan"
              >
                <Crown className="h-4 w-4" />
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Floating Mobile Menu Button */}
      <button
        onClick={() => setIsMobileMenuOpen(true)}
        className="lg:hidden fixed top-4 left-4 z-40 w-10 h-10 bg-gray-900 border border-gray-800 rounded-lg shadow-lg hover:shadow-xl transition-all duration-200 flex items-center justify-center"
      >
        <Menu className="h-5 w-5 text-gray-300" />
      </button>

      {/* Mobile Menu */}
      {isMobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/50" onClick={() => setIsMobileMenuOpen(false)}>
          <div className="fixed inset-y-0 left-0 w-64 bg-gray-900 shadow-xl">
            {/* Header */}
            <div className="flex items-center gap-3 px-4 py-4 border-b border-gray-800">
              <div className="w-8 h-8 flex items-center justify-center">
                <img 
                  src="/logo-icon.png" 
                  alt="Team-IT" 
                  className="w-8 h-8"
                />
              </div>
              <span className="text-lg font-semibold text-white">Team-IT</span>
              <button
                onClick={() => setIsMobileMenuOpen(false)}
                className="ml-auto p-1 hover:bg-gray-800 rounded-md"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Search */}
            <div className="px-4 py-3 border-b border-gray-800">
              <input
                type="text"
                placeholder="Search..."
                className="w-full px-3 py-2 text-sm bg-gray-800 border border-gray-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent placeholder-gray-500 dark:placeholder-gray-400"
              />
            </div>

            {/* Workspace */}
            <div className="px-4 py-3 border-b border-gray-800">
              <div className="flex items-center gap-3 p-2 bg-gray-800 rounded-lg">
                <div className="w-6 h-6 bg-gradient-to-br from-purple-500 to-blue-500 rounded flex-shrink-0"></div>
                <span className="text-sm font-medium text-white">Main Workspace</span>
                <ChevronDown className="h-4 w-4 text-gray-500 dark:text-gray-400 ml-auto" />
              </div>
            </div>

            {/* Navigation */}
            <nav className="flex-1 px-4 py-4 space-y-1 overflow-y-auto">
              {navigationItems.map((item) => {
                const NavItemMobile = ({ item }: { item: any }) => {
                  const Icon = item.icon;
                  const active = isActive(item.path, item.exact);
                  
                  if (item.adminOnly && user?.role !== 'Admin') return null;
                  
                  return (
                    <Link
                      key={item.path}
                      to={item.path}
                      onClick={() => setIsMobileMenuOpen(false)}
                      className={`
                        flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-all duration-200
                        ${active 
                          ? 'bg-blue-900/20 text-blue-700 dark:text-blue-300' 
                          : 'text-gray-300 hover:bg-gray-800/50'
                        }
                      `}
                    >
                      <Icon className={`h-4 w-4 flex-shrink-0 ${active ? 'text-blue-600 dark:text-blue-400' : 'text-gray-500 dark:text-gray-400'}`} />
                      <span className="truncate">{item.name}</span>
                      {item.badge && (
                        <span className="ml-auto bg-red-500 text-white text-xs px-2 py-1 rounded-full min-w-[18px] text-center">
                          {item.badge > 99 ? '99+' : item.badge}
                        </span>
                      )}
                    </Link>
                  );
                };
                
                return <NavItemMobile key={item.path} item={item} />;
              })}
            </nav>

            {/* Footer */}
            <div className="px-4 py-4 border-t border-gray-800">
              <button
                onClick={handleLogout}
                className="flex items-center gap-2 w-full px-3 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default CleanNavigation;