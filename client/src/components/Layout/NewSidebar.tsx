import { useState, useMemo } from 'react';
import { 
  House, 
  Users, 
  FileText, 
  CalendarBlank, 
  Buildings, 
  CaretRight, 
  CaretDown, 
  Briefcase, 
  Brain,
  List,
  GearSix,
  Package,
  Handshake,
  Target
} from '@phosphor-icons/react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

interface NavItem {
  label: string;
  path: string;
  icon: React.ReactNode;
  subItems?: { label: string; path: string }[];
  roles?: string[];
}

const EMPLOYEE_NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', path: '/dashboard', icon: <House size={20} /> },
  { label: 'Clients', path: '/crm', icon: <Briefcase size={20} /> },
  { label: 'Leads', path: '/leads', icon: <Target size={20} /> },
  { label: 'Calendar', path: '/calendar', icon: <CalendarBlank size={20} /> },
];

const getManagerNavItems = (role: string): NavItem[] => [
  { label: 'Dashboard', path: '/dashboard', icon: <House size={20} /> },
  { label: 'Team', path: '/users', icon: <Users size={20} /> },
  { label: 'Clients', path: '/crm', icon: <Briefcase size={20} /> },
  { label: 'Leads', path: '/leads', icon: <Target size={20} /> },
  { label: 'Deals', path: '/deals', icon: <Handshake size={20} /> },
  { label: 'Reports', path: '/reports', icon: <FileText size={20} /> },
  { label: 'Calendar', path: '/calendar', icon: <CalendarBlank size={20} /> },
  { label: 'Amani Knowledge', path: '/aria-knowledge', icon: <Brain size={20} /> },
  { label: 'Inventory', path: '/aria-knowledge?tab=inventory', icon: <Package size={20} /> },
  { 
    label: 'Organization', 
    path: '/organization', 
    icon: <Buildings size={20} />,
    subItems: (role === 'Admin' || role === 'Organization Owner') 
      ? [
          { label: 'Structure', path: '/organization' },
          { label: 'Settings', path: '/organization-settings' },
        ]
      : [
          { label: 'Structure', path: '/organization' },
        ]
  },
];

const MANAGER_ROLES = ['Admin', 'Organization Owner', 'Branch Manager', 'Coordinator'];

export const NewSidebar: React.FC = () => {
  const { user } = useAuth();
  const [isExpanded, setIsExpanded] = useState(false);
  const [expandedMenus, setExpandedMenus] = useState<Record<string, boolean>>({});
  const navigate = useNavigate();
  const location = useLocation();
  
  const NAV_ITEMS = useMemo(() => {
    if (!user) return EMPLOYEE_NAV_ITEMS;
    const userRole = user.role || 'Employee';
    if (MANAGER_ROLES.includes(userRole)) return getManagerNavItems(userRole);
    return EMPLOYEE_NAV_ITEMS;
  }, [user]);

  const toggleMenu = (label: string) => {
    setExpandedMenus(prev => ({ ...prev, [label]: !prev[label] }));
  };

  const isActive = (path: string) => {
    if (path.includes('?')) {
      const [pathname, search] = path.split('?');
      return location.pathname === pathname && location.search === `?${search}`;
    }
    return location.pathname === path && !location.search;
  };
  
  const isSubItemActive = (subItems?: { label: string; path: string }[]) => {
    return subItems?.some(sub => isActive(sub.path)) || false;
  };

  return (
    <aside 
      className="flex flex-col h-full select-none"
      style={{ 
        width: isExpanded ? 260 : 68,
        minWidth: isExpanded ? 260 : 68,
        backgroundColor: 'var(--theme-bg-primary)', 
        borderRight: '1px solid var(--theme-border)',
        transition: 'width 300ms cubic-bezier(0.4, 0, 0.2, 1), min-width 300ms cubic-bezier(0.4, 0, 0.2, 1)',
      }}
    >
      <div className="flex flex-col pt-3 pb-1">
        <div className={`flex items-center w-full px-3 ${isExpanded ? 'justify-between' : 'justify-center'}`}>
          {isExpanded && (
            <span 
              className="text-sm font-semibold tracking-wide pl-2 overflow-hidden whitespace-nowrap"
              style={{ color: 'var(--theme-text-primary)' }}
            >
              ABRE
            </span>
          )}
          <button 
            onClick={() => setIsExpanded(!isExpanded)}
            className="flex items-center justify-center rounded-full transition-colors"
            style={{ 
              color: 'var(--theme-text-secondary)', 
              width: 40, 
              height: 40,
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = 'var(--theme-bg-active)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'transparent';
            }}
          >
            <List size={22} />
          </button>
        </div>

      </div>

      <nav className="flex-1 overflow-y-auto overflow-x-hidden px-2 mt-2 space-y-0.5" style={{ scrollbarWidth: 'none' }}>
        {NAV_ITEMS.map((item) => {
          const active = isActive(item.path) || isSubItemActive(item.subItems);
          return (
            <div key={item.label} className="relative group">
              <button
                onClick={() => {
                  if (item.subItems) {
                    if (isExpanded) {
                      toggleMenu(item.label);
                    } else {
                      navigate(item.path);
                    }
                  } else {
                    navigate(item.path);
                  }
                }}
                className={`w-full flex items-center rounded-full transition-colors duration-150 ${
                  isExpanded ? 'gap-3 px-3 py-2.5' : 'justify-center py-2.5'
                }`}
                style={{ 
                  backgroundColor: active ? 'var(--theme-bg-active)' : 'transparent',
                  color: active ? 'var(--theme-text-primary)' : 'var(--theme-text-secondary)',
                }}
                onMouseEnter={(e) => {
                  if (!active) {
                    e.currentTarget.style.backgroundColor = 'var(--theme-bg-hover)';
                  }
                }}
                onMouseLeave={(e) => {
                  if (!active) {
                    e.currentTarget.style.backgroundColor = 'transparent';
                  }
                }}
              >
                <span className="shrink-0 flex items-center justify-center" style={{ width: 20 }}>
                  {item.icon}
                </span>
                {isExpanded && (
                  <>
                    <span className="flex-1 text-left text-sm font-medium truncate">{item.label}</span>
                    {item.subItems && (
                      <span style={{ color: 'var(--theme-text-secondary)' }}>
                        {expandedMenus[item.label] ? <CaretDown size={14} /> : <CaretRight size={14} />}
                      </span>
                    )}
                  </>
                )}
              </button>
              
              {isExpanded && item.subItems && expandedMenus[item.label] && (
                <div className="ml-8 mt-0.5 space-y-0.5">
                  {item.subItems.map((sub) => (
                    <button
                      key={sub.path}
                      onClick={() => navigate(sub.path)}
                      className="w-full text-left px-3 py-2 rounded-full text-sm font-medium transition-colors"
                      style={{
                        backgroundColor: isActive(sub.path) ? 'var(--theme-bg-active)' : 'transparent',
                        color: isActive(sub.path) ? 'var(--theme-text-primary)' : 'var(--theme-text-secondary)',
                      }}
                      onMouseEnter={(e) => {
                        if (!isActive(sub.path)) {
                          e.currentTarget.style.backgroundColor = 'var(--theme-bg-hover)';
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (!isActive(sub.path)) {
                          e.currentTarget.style.backgroundColor = 'transparent';
                        }
                      }}
                    >
                      {sub.label}
                    </button>
                  ))}
                </div>
              )}

              {!isExpanded && (
                <div 
                  className="absolute left-full top-1/2 -translate-y-1/2 ml-3 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-200 z-50"
                  style={{ backgroundColor: 'var(--theme-tooltip-bg)', color: 'var(--theme-text-primary)', boxShadow: 'var(--theme-shadow)' }}
                >
                  {item.label}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="px-2 pb-4 pt-2" style={{ borderTop: '1px solid var(--theme-border)' }}>
        <div className="relative group">
          <button
            onClick={() => navigate('/profile')}
            className={`w-full flex items-center rounded-full transition-colors duration-150 ${
              isExpanded ? 'gap-3 px-3 py-2.5' : 'justify-center py-2.5'
            }`}
            style={{ 
              backgroundColor: isActive('/profile') ? 'var(--theme-bg-active)' : 'transparent',
              color: isActive('/profile') ? 'var(--theme-text-primary)' : 'var(--theme-text-secondary)',
            }}
            onMouseEnter={(e) => {
              if (!isActive('/profile')) {
                e.currentTarget.style.backgroundColor = 'var(--theme-bg-hover)';
              }
            }}
            onMouseLeave={(e) => {
              if (!isActive('/profile')) {
                e.currentTarget.style.backgroundColor = 'transparent';
              }
            }}
          >
            <span className="shrink-0 flex items-center justify-center" style={{ width: 20 }}>
              <GearSix size={20} />
            </span>
            {isExpanded && (
              <span className="flex-1 text-left text-sm font-medium truncate">Settings</span>
            )}
          </button>
          {!isExpanded && (
            <div 
              className="absolute left-full top-1/2 -translate-y-1/2 ml-3 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-200 z-50"
              style={{ backgroundColor: 'var(--theme-tooltip-bg)', color: 'var(--theme-text-primary)', boxShadow: 'var(--theme-shadow)' }}
            >
              Settings
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};

export default NewSidebar;
