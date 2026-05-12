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
  Building2,
  GitBranch,
  Users2,
  User,
  Bell,
  Award,
  Calendar,
  Clock,
  Gamepad2,
  FileText,
  Beaker,
  Activity,
  Shield,
  Target,
  Layers,
  Zap,
  Repeat,
  BarChart,
  ThumbsUp,
  BookOpen,
  Search,
  ChevronDown,
  ChevronRight,
  Plus,
  Brain,
  Heart,
  Video,
  Crown,
  Megaphone
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useApiOptimized as useApi } from '../../hooks/useApiOptimized';
import { UserAvatar } from '../UserAvatar';
import CurrencySelector from '../CurrencySelector';
import PremiumIcon from '../PremiumIcon';

const Navigation: React.FC = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(() => {
    const saved = localStorage.getItem('sidebarOpen');
    return saved !== null ? saved === 'true' : true;
  });
  const [navigationStyle, setNavigationStyle] = useState('freepik');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  
  // Listen for mobile menu toggle from floating button
  useEffect(() => {
    const handleMobileMenuToggle = () => {
      setIsMobileMenuOpen(true);
    };
    
    window.addEventListener('openMobileMenu', handleMobileMenuToggle);
    return () => window.removeEventListener('openMobileMenu', handleMobileMenuToggle);
  }, []);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({});
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  // Get fresh user data to ensure avatar updates are reflected
  const { data: currentUser } = useApi(`/api/users/${user?.id}`);
  const displayUser = currentUser || user; // Use fresh data if available, fallback to auth user

  // Get optimized badge counts without heavy data fetching
  const { data: unreadCounts } = useApi('/api/messages/unread-counts');
  const totalUnreadChats = unreadCounts?.totalUnreadChats || 0;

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

  // Sync sidebar state with localStorage and CSS variables
  useEffect(() => {
    localStorage.setItem('sidebarOpen', isSidebarOpen.toString());
    const root = document.documentElement;
    root.style.setProperty('--sidebar-width', isSidebarOpen ? '220px' : '64px');
  }, [isSidebarOpen]);
  
  // Check if we're on desktop to properly hide mobile header
  useEffect(() => {
    const checkScreenSize = () => {
      setIsDesktop(window.innerWidth >= 1024);
    };
    
    checkScreenSize();
    window.addEventListener('resize', checkScreenSize);
    
    return () => window.removeEventListener('resize', checkScreenSize);
  }, []);

  // Load navigation style from customization settings
  useEffect(() => {
    const loadCustomization = () => {
      try {
        const saved = localStorage.getItem('platformCustomization');
        if (saved) {
          const settings = JSON.parse(saved);
          if (settings.navigationStyle) {
            setNavigationStyle(settings.navigationStyle);
          }
        }
      } catch (error) {
        console.log('Failed to load navigation style');
      }
    };

    loadCustomization();
    window.addEventListener('storage', loadCustomization);
    
    return () => window.removeEventListener('storage', loadCustomization);
  }, []);

  // Navigation items organized by sections
  const getNavigationStructure = () => {
    const structure: any = {
      main: [],
      sections: {}
    };

    // Main items (always visible)
    structure.main = [
      { id: 'dashboard', label: 'Dashboard', href: '/dashboard', icon: Home, color: 'vibrant-blue' }
    ];

    // Create Tasks section with CRM as sub-item
    structure.sections.tasks = {
      label: (['Admin', 'Manager', 'Branch Manager', 'Coordinator'].includes(displayUser?.role || '')) ? 'Tasks' : 'My Tasks',
      icon: CheckSquare,
      color: 'vibrant-green',
      items: [
        { id: 'tasks', label: 'Task Management', href: '/tasks', icon: CheckSquare, color: 'light-blue' },
        { id: 'crm', label: 'CRM', href: '/crm', icon: Users2, color: 'light-blue' }
      ]
    };

    // Add additional main items for non-management roles
    if (!['Admin', 'Manager', 'Branch Manager', 'Coordinator'].includes(displayUser?.role || '')) {
      structure.main.push(
        { id: 'wellness-dashboard', label: 'Wellness Insights', href: '/wellness-dashboard', icon: Heart, color: 'vibrant-pink' },
        { id: 'performance', label: 'Performance', href: '/performance', icon: Target, color: 'vibrant-blue' }
      );
    }

    // Team Section - Simplified to only show Team Directory
    if (['Admin', 'Manager', 'Branch Manager', 'Coordinator'].includes(displayUser?.role || '')) {
      structure.main.push(
        { id: 'users', label: 'Team Directory', href: '/users', icon: Users, color: 'vibrant-purple' }
      );
    }

    // Analytics Section (without Reports)
    structure.sections.analytics = {
      label: 'Analytics',
      icon: BarChart3,
      color: 'vibrant-orange',
      items: []
    };

    if (['Admin', 'Manager', 'Branch Manager', 'Coordinator'].includes(displayUser?.role || '')) {
      structure.sections.analytics.items.push(
        { id: 'analytics', label: 'Overview', href: '/analytics', icon: BarChart3, color: 'light-blue' }
      );
      
      // Intelligence features for management
      structure.sections.analytics.items.push(
        { id: 'behavior-analytics', label: 'Behavior Analytics', href: '/behavior-analytics', icon: Brain, color: 'light-blue' },
        { id: 'wellness-dashboard', label: 'Burnout Prevention Intelligence', href: '/wellness-dashboard', icon: Heart, color: 'light-blue' }
      );
    }

    
    // Reports Section (new standalone section)
    structure.sections.reports = {
      label: 'Reports',
      icon: FileText,
      color: 'vibrant-gray',
      items: [
        { id: 'reports', label: 'Reports', href: '/reports', icon: FileText, color: 'light-blue' }
      ]
    };

    // Add Manager Evaluation to Reports section for Admin users
    if (['Admin', 'Administrator', 'Organization Owner'].includes(displayUser?.role || '')) {
      structure.sections.reports.items.push(
        { id: 'manager-evaluation', label: 'Manager Evaluation', href: '/manager-evaluation', icon: Award, color: 'light-blue' }
      );
    }

    // Calendar Section
    structure.sections.calendar = {
      label: 'Calendar',
      icon: Calendar,
      color: 'vibrant-gray',
      items: [
        { id: 'calendar', label: 'Schedule', href: '/calendar', icon: Calendar, color: 'light-blue' }
      ]
    };

    // Common items (not in sections)
    structure.main.push(
      { id: 'messages', label: 'Messages', href: '/messages', icon: MessageSquare, color: 'vibrant-purple', badge: totalUnreadChats }
    );

    // Subscription - Only for Admin users who manage the organization
    if (user?.role === 'Admin') {
      structure.main.push(
        { id: 'subscription', label: 'Subscription', href: '/subscription', icon: Crown, color: 'vibrant-red' }
      );
    }

    // Branch Manager access to manage their branch
    if (user?.role === 'Branch Manager') {
      structure.main.push(
        { id: 'branch-management', label: 'Branch Management', href: '/branch-management', icon: GitBranch, color: 'vibrant-blue' }
      );
    }

    // Organization Section - move Organization Settings under Organization
    if (user?.role === 'Admin' || user?.role === 'Manager') {
      structure.sections.organization = {
        label: 'Organization',
        icon: Building,
        color: 'vibrant-gray',
        items: [
          { id: 'organization', label: 'Organization', href: '/organization', icon: Building, color: 'light-blue' }
        ]
      };

      // Admin only - Organization Settings under Organization
      if (user?.role === 'Admin') {
        structure.sections.organization.items.push(
          { id: 'organization-settings', label: 'Organization Settings', href: '/organization-settings', icon: Settings, color: 'light-blue' }
        );
      }
    }

    // Add structure for items that appear after all sections
    structure.afterSections = [
      { id: 'gamification', label: 'Games', href: '/gamification', icon: Gamepad2, color: 'vibrant-cyan' }
    ];

    return structure;
  };

  const navigationStructure = getNavigationStructure();

  // Flatten navigation structure for mobile
  const navigationItems = [
    ...navigationStructure.main,
    ...Object.values(navigationStructure.sections).flatMap((section: any) => section.items),
    ...(navigationStructure.afterSections || [])
  ];

  const isActiveRoute = (href: string) => {
    // Exact match for dashboard and root routes
    if (href === '/dashboard' || href === '/') {
      return location.pathname === href;
    }
    // For other routes, check if current path starts with the href
    return location.pathname === href || location.pathname.startsWith(href + '/');
  };

  return (
    <>
      {/* WordPress Admin Bar - REMOVED to fix sidebar menu coverage */}

      {/* Mobile Overlay Sidebar - triggered by floating menu */}
      {isMobileMenuOpen && (
        <>
          {/* Backdrop */}
          <div 
            className="lg:hidden fixed inset-0 z-40 bg-black bg-opacity-50"
            onClick={() => setIsMobileMenuOpen(false)}
          />
          
          {/* Mobile Sidebar */}
          <div className="lg:hidden fixed inset-y-0 left-0 z-50 w-80 bg-gray-900 border-r border-gray-700 transform transition-transform duration-300">
            {/* Mobile sidebar content - same as desktop */}
            <div className="flex flex-col h-full">
              {/* Sidebar header */}
              <div className="monday-modal-header">
                <div className="flex items-center gap-2">
                  <div className="w-10 h-10 rounded-lg flex items-center justify-center">
                    <img 
                      src="/team-it-icon.png" 
                      alt="Team-IT" 
                      className="w-10 h-10 object-contain"
                    />
                  </div>
                  <div>
                    <h1 className="text-base font-semibold text-white">Team-IT</h1>
                  </div>
                </div>
                
                <button
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="p-2 hover:bg-gray-700 rounded-lg transition-colors"
                >
                  <PremiumIcon icon={X} variant="teams" className="h-4 w-4" />
                </button>
              </div>

              {/* Search bar */}
              <div className="p-3 border-b border-gray-700">
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Search..."
                    className="monday-input w-full"
                  />
                  <PremiumIcon 
                    icon={Search} 
                    variant="teams" 
                    className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" 
                  />
                </div>
              </div>

              {/* Workspace selector */}
              <div className="p-3 border-b border-gray-700">
                <div className="flex items-center gap-3 p-3 monday-bg-primary rounded-lg cursor-pointer">
                  <div className="w-8 h-8 rounded-md overflow-hidden bg-white bg-opacity-20 flex items-center justify-center">
                    {user?.avatar ? (
                      <img 
                        src={user.avatar} 
                        alt={user.name || 'User'} 
                        className="w-full h-full object-cover rounded-md"
                      />
                    ) : (
                      user?.name?.charAt(0) || 'M'
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-white truncate">Main Workspace</p>
                  </div>
                  <PremiumIcon icon={ChevronDown} variant="teams" className="h-4 w-4 text-gray-400" />
                </div>
              </div>

              {/* Navigation menu */}
              <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
                {/* Main navigation items */}
                {navigationStructure.main.map((item: any) => {
                  const isActive = isActiveRoute(item.href);
                  const Icon = item.icon;
                  
                  return (
                    <Link
                      key={item.id}
                      to={item.href}
                      onClick={() => setIsMobileMenuOpen(false)}
                      className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors group ${
                        isActive 
                          ? 'bg-blue-600 dark:bg-blue-500 text-white' 
                          : 'text-gray-300 hover:bg-gray-800'
                      }`}
                    >
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center nav-circle-${item.color} shadow-sm`}>
                        <PremiumIcon 
                          icon={Icon} 
                          variant="teams"
                          size="sm"
                          className="text-white"
                        />
                      </div>
                      <span>{item.label}</span>
                      {item.badge && item.badge > 0 && (
                        <span className="ml-auto px-1.5 py-0.5 text-xs font-medium bg-red-500 text-white rounded-full min-w-[18px] text-center">
                          {item.badge > 99 ? '99+' : item.badge}
                        </span>
                      )}
                    </Link>
                  );
                })}

                {/* Expandable sections */}
                {Object.entries(navigationStructure.sections).map(([sectionKey, section]: [string, any]) => {
                  if (section.items.length === 0) return null;
                  
                  const SectionIcon = section.icon;
                  const isExpanded = expandedSections[sectionKey];
                  
                  return (
                    <div key={sectionKey} className="space-y-1">
                      {/* Section header */}
                      <button
                        onClick={() => toggleSection(sectionKey)}
                        className="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors group text-gray-300 hover:bg-gray-800"
                      >
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center nav-circle-${section.color} shadow-sm`}>
                          <PremiumIcon 
                            icon={SectionIcon} 
                            variant="teams"
                            size="sm"
                            className="text-white"
                          />
                        </div>
                        <span className="flex-1 text-left flex items-center gap-1.5">
                          {section.label}
                          <Plus className="h-3 w-3 text-gray-500 dark:text-gray-400" />
                        </span>
                        <PremiumIcon 
                          icon={ChevronDown}
                          variant="teams"
                          className={`h-4 w-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                        />
                      </button>
                      
                      {/* Section items */}
                      {isExpanded && (
                        <div className="space-y-1 ml-6">
                          {section.items.map((item: any) => {
                            const isActive = isActiveRoute(item.href);
                            const Icon = item.icon;
                            
                            return (
                              <Link
                                key={item.id}
                                to={item.href}
                                onClick={() => setIsMobileMenuOpen(false)}
                                className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                                  isActive 
                                    ? 'bg-blue-600 dark:bg-blue-500 text-white' 
                                    : 'text-gray-400 hover:bg-gray-800'
                                }`}
                              >
                                <PremiumIcon 
                                  icon={Icon} 
                                  variant="teams"
                                  size="sm"
                                  className="text-current"
                                />
                                <span>{item.label}</span>
                                {item.badge && item.badge > 0 && (
                                  <span className="ml-auto px-1.5 py-0.5 text-xs font-medium bg-red-500 text-white rounded-full min-w-[18px] text-center">
                                    {item.badge > 99 ? '99+' : item.badge}
                                  </span>
                                )}
                              </Link>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </nav>

              {/* Footer with user info */}
              <div className="p-3 border-t border-gray-700">
                <div className="flex items-center gap-3 p-3 rounded-lg">
                  <div className="w-10 h-10 bg-blue-600 rounded-full flex items-center justify-center">
                    <span className="text-white font-semibold text-sm">
                      {displayUser?.name?.charAt(0).toUpperCase() || 'U'}
                    </span>
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-white">{displayUser?.name || 'User'}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{displayUser?.role || 'Admin'}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={handleLogout}
                      className="p-2 text-gray-500 dark:text-gray-400 hover:bg-gray-800 rounded-lg"
                    >
                      <PremiumIcon icon={LogOut} variant="teams" className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Desktop sidebar - Monday.com Style */}
      <div className={`hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 lg:z-50 transition-all duration-300 ${isSidebarOpen ? 'lg:w-64' : 'lg:w-16'}`}>
        <div className={`flex flex-col h-full ${
          isSidebarOpen 
            ? 'bg-gray-900' 
            : 'bg-gradient-to-b dark:from-gray-700 dark:to-gray-800'
        } border-r border-gray-700`}>
          {/* Sidebar header - Monday.com style */}
          <div className="monday-modal-header">
            <div className="flex items-center gap-2">
              <div 
                className="w-10 h-10 rounded-lg flex items-center justify-center cursor-pointer hover:scale-105 transition-transform"
                onClick={() => !isSidebarOpen && setIsSidebarOpen(true)}
              >
                <img 
                  src="/team-it-icon.png" 
                  alt="Team-IT" 
                  className="w-10 h-10 object-contain"
                />
              </div>
              {isSidebarOpen && (
                <div>
                  <h1 className="text-base font-semibold text-white">Team-IT</h1>
                </div>
              )}
            </div>
            
            {isSidebarOpen && (
              <button
                onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                className="monday-btn-secondary p-1.5"
              >
                <PremiumIcon icon={X} variant="teams" className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Quick search - Monday.com style */}
          {isSidebarOpen && (
            <div className="p-3 border-b border-gray-700">
              <div className="relative">
                <input
                  type="text"
                  placeholder="Search..."
                  className="monday-input py-2 text-sm"
                />
              </div>
            </div>
          )}

          {/* Workspace selector - Monday.com style */}
          {isSidebarOpen && (
            <div className="p-3 border-b border-gray-700">
              <div className="flex items-center gap-2 p-2 rounded-md bg-gray-800 hover:bg-gray-700 transition-colors cursor-pointer">
                <div className="w-6 h-6 rounded-md monday-bg-primary flex items-center justify-center text-white font-medium text-xs overflow-hidden">
                  {user?.avatar ? (
                    <img 
                      src={user.avatar} 
                      alt={user.name || 'User'} 
                      className="w-full h-full object-cover rounded-md"
                    />
                  ) : (
                    user?.name?.charAt(0) || 'M'
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-white truncate">Main Workspace</p>
                </div>
                <PremiumIcon icon={ChevronDown} variant="teams" className="h-4 w-4 text-gray-400" />
              </div>
            </div>
          )}

          {/* Navigation menu with sections - Monday.com style */}
          <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
            {/* Main navigation items */}
            {navigationStructure.main.map((item: any) => {
              const isActive = isActiveRoute(item.href);
              const Icon = item.icon;
              
              return (
                <Link
                  key={item.id}
                  to={item.href}
                  className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors group ${
                    isActive 
                      ? 'bg-blue-600 dark:bg-blue-500 text-white' 
                      : 'text-gray-300 hover:bg-gray-800'
                  } ${!isSidebarOpen ? 'justify-center' : ''}`}
                  title={!isSidebarOpen ? item.label : undefined}
                >
                  {isSidebarOpen ? (
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center nav-circle-${item.color} shadow-sm`}>
                      <PremiumIcon 
                        icon={Icon} 
                        variant="teams"
                        size="sm"
                        className="text-white"
                      />
                    </div>
                  ) : (
                    <PremiumIcon 
                      icon={Icon} 
                      variant="teams"
                      size="sm"
                      className="text-white"
                    />
                  )}
                  {isSidebarOpen && (
                    <>
                      <span>{item.label}</span>
                      {item.badge && item.badge > 0 && (
                        <span className="ml-auto px-1.5 py-0.5 text-xs font-medium bg-red-500 text-white rounded-full min-w-[18px] text-center">
                          {item.badge > 99 ? '99+' : item.badge}
                        </span>
                      )}
                    </>
                  )}
                </Link>
              );
            })}

            {/* Expandable sections */}
            {Object.entries(navigationStructure.sections).map(([sectionKey, section]: [string, any]) => {
              if (section.items.length === 0) return null;
              
              const SectionIcon = section.icon;
              const isExpanded = expandedSections[sectionKey];
              
              return (
                <div key={sectionKey} className="space-y-1">
                  {/* Section header */}
                  <button
                    onClick={() => toggleSection(sectionKey)}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors group text-gray-300 hover:bg-gray-800 ${!isSidebarOpen ? 'justify-center' : ''}`}
                    title={!isSidebarOpen ? section.label : undefined}
                  >
                    {isSidebarOpen ? (
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center nav-circle-${section.color} shadow-sm`}>
                        <PremiumIcon 
                          icon={SectionIcon} 
                          variant="teams"
                          size="sm"
                          className="text-white"
                        />
                      </div>
                    ) : (
                      <PremiumIcon 
                        icon={SectionIcon} 
                        variant="teams"
                        size="sm"
                        className="text-white"
                      />
                    )}
                    {isSidebarOpen && (
                      <>
                        <span className="flex items-center gap-1.5">
                          {section.label}
                          <Plus className="h-3 w-3 text-gray-500 dark:text-gray-400" />
                        </span>
                        <div className="ml-auto">
                          {isExpanded ? (
                            <ChevronDown className="h-4 w-4 text-gray-400" />
                          ) : (
                            <ChevronRight className="h-4 w-4 text-gray-400" />
                          )}
                        </div>
                      </>
                    )}
                  </button>

                  {/* Section items - collapsible */}
                  {isExpanded && isSidebarOpen && (
                    <div className="pl-6 space-y-1">
                      {section.items.map((item: any) => {
                        const isActive = isActiveRoute(item.href);
                        
                        return (
                          <Link
                            key={item.id}
                            to={item.href}
                            className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors group ${
                              isActive 
                                ? 'bg-blue-600 dark:bg-blue-500 text-white' 
                                : 'text-gray-400 hover:bg-gray-800'
                            }`}
                          >
                            <span>{item.label}</span>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}

            {/* Items that appear after all sections */}
            {navigationStructure.afterSections?.map((item: any) => {
              const isActive = isActiveRoute(item.href);
              const Icon = item.icon;
              
              return (
                <Link
                  key={item.id}
                  to={item.href}
                  className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors group ${
                    isActive 
                      ? 'bg-blue-600 dark:bg-blue-500 text-white' 
                      : 'text-gray-300 hover:bg-gray-800'
                  } ${!isSidebarOpen ? 'justify-center' : ''}`}
                  title={!isSidebarOpen ? item.label : undefined}
                >
                  {isSidebarOpen ? (
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center nav-circle-${item.color} shadow-sm`}>
                      <PremiumIcon 
                        icon={Icon} 
                        variant="teams"
                        size="sm"
                        className="text-white"
                      />
                    </div>
                  ) : (
                    <PremiumIcon 
                      icon={Icon} 
                      variant="teams"
                      size="sm"
                      className="text-white"
                    />
                  )}
                  {isSidebarOpen && (
                    <span>{item.label}</span>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Currency Selector Section */}
          {isSidebarOpen && (
            <div className="p-3 border-t border-gray-700">
              <CurrencySelector size="sm" dropdownDirection="up" />
            </div>
          )}

          {/* User profile section - Monday.com style */}
          <div className="p-3 border-t border-gray-700">
            {isSidebarOpen ? (
              <div className="flex items-center gap-3 p-2 rounded-md hover:bg-gray-800 transition-colors">
                <Link to="/profile" className="flex items-center gap-3 flex-1">
                  <UserAvatar 
                    user={displayUser || { id: '', name: 'User' }} 
                    size="md" 
                    className="rounded-lg"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-white truncate">{displayUser?.name}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{displayUser?.role}</p>
                  </div>
                </Link>
                <div className="flex items-center gap-1">
                  <button
                    onClick={handleLogout}
                    className="monday-btn-secondary p-1.5 text-red-600 dark:text-red-400"
                    title="Sign out"
                  >
                    <LogOut className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <button
                  onClick={handleLogout}
                  className="w-full flex justify-center p-2 rounded-md text-red-600 dark:text-red-400 hover:bg-gray-800 transition-colors"
                  title="Sign out"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile sidebar overlay - Monday.com Style */}
      {isMobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div 
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setIsMobileMenuOpen(false)}
          />
          <div className="relative flex flex-col w-80 h-full bg-gray-900 border-r border-gray-700">
            {/* Mobile header - Monday.com style */}
            <div className="monday-modal-header">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg monday-bg-primary flex items-center justify-center">
                  <span className="text-white font-bold text-sm">T</span>
                </div>
                <div>
                  <h1 className="text-base font-semibold text-white">Team-IT</h1>
                </div>
              </div>
              
              <button
                onClick={() => setIsMobileMenuOpen(false)}
                className="monday-btn-secondary p-1.5"
              >
                <PremiumIcon icon={X} variant="teams" className="h-4 w-4" />
              </button>
            </div>

            {/* Mobile search */}
            <div className="p-3 border-b border-gray-700">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search..."
                  className="monday-input pl-9 py-2 text-sm"
                />
              </div>
            </div>

            {/* Mobile workspace selector */}
            <div className="p-3 border-b border-gray-700">
              <div className="flex items-center gap-2 p-2 rounded-md bg-gray-800">
                <UserAvatar 
                  user={user || { id: '', name: 'User' }} 
                  size="sm" 
                  className="rounded-md"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-white truncate">Main Workspace</p>
                </div>
              </div>
            </div>

            {/* Mobile navigation menu - Monday.com style */}
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {navigationItems.map((item) => {
                const isActive = isActiveRoute(item.href);
                const Icon = item.icon;
                
                return (
                  <Link
                    key={item.id}
                    to={item.href}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors group ${
                      isActive 
                        ? 'bg-blue-600 dark:bg-blue-500 text-white' 
                        : 'text-gray-300 hover:bg-gray-800'
                    }`}
                  >
                    <Icon className={`h-4 w-4 ${isActive ? 'text-white' : 'text-gray-500 dark:text-gray-400 group-hover:text-gray-700 dark:group-hover:text-gray-300'}`} />
                    <span>{item.label}</span>
                    {item.badge && item.badge > 0 && (
                      <span className="ml-auto px-1.5 py-0.5 text-xs font-medium bg-red-500 text-white rounded-full min-w-[18px] text-center">
                        {item.badge > 99 ? '99+' : item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>

            {/* Mobile user profile section - Monday.com style */}
            <div className="p-3 border-t border-gray-700">
              <div className="flex items-center gap-3 p-2 rounded-md bg-gray-800">
                <UserAvatar 
                  user={user || { id: '', name: 'User' }} 
                  size="md" 
                  className="rounded-lg"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-white truncate">{displayUser?.name}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{displayUser?.role}</p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => {
                      handleLogout();
                      setIsMobileMenuOpen(false);
                    }}
                    className="monday-btn-secondary p-1.5 text-red-600 dark:text-red-400"
                    title="Sign out"
                  >
                    <LogOut className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}


    </>
  );
};

export default Navigation;