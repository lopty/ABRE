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
  Target,
  CheckSquare,
  CurrencyDollar,
  ChartBar,
  Umbrella,
  Warning,
  Heartbeat,
  UsersFour,
  BarChart
} from '@phosphor-icons/react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

interface SubItem { label: string; path: string; }
interface NavItem {
  label: string;
  path?: string;          // optional — group headers have no direct path
  icon: React.ReactNode;
  group?: boolean;        // true = collapsible group header
  subItems?: SubItem[];
  roles?: string[];
}

// ─── EMPLOYEE NAV ───────────────────────────────────────────────
const EMPLOYEE_NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', path: '/dashboard', icon: <House size={20} /> },
  { label: 'Clients',   path: '/crm',        icon: <Briefcase size={20} /> },
  { label: 'Leads',     path: '/leads',      icon: <Target size={20} /> },
  { label: 'Tasks',     path: '/tasks',      icon: <CheckSquare size={20} /> },
  { label: 'Calendar',  path: '/calendar',   icon: <CalendarBlank size={20} /> },
  { label: 'Leave',     path: '/leave',      icon: <Umbrella size={20} /> },
];

// ─── MANAGER NAV (grouped) ──────────────────────────────────────
const getManagerNavItems = (role: string): NavItem[] => {
  const isAdmin   = role === 'Admin' || role === 'Organization Owner';
  const isFinMgr  = role === 'Finance Manager';
  const isHRMgr   = role === 'HR Manager';

  const items: NavItem[] = [
    { label: 'Dashboard', path: '/dashboard', icon: <House size={20} /> },
  ];

  // ── Customers group ──
  if (!isFinMgr && !isHRMgr) {
    items.push({
      label: 'Customers', icon: <UsersFour size={20} />, group: true,
      subItems: [
        { label: 'Team',    path: '/users'  },
        { label: 'Clients', path: '/crm'    },
        { label: 'Leads',   path: '/leads'  },
        { label: 'Deals',   path: '/deals'  },
      ],
    });
  }

  // ── Work group ──
  if (!isFinMgr && !isHRMgr) {
    items.push({
      label: 'Work', icon: <CheckSquare size={20} />, group: true,
      subItems: [
        { label: 'Tasks',    path: '/tasks'    },
        { label: 'Calendar', path: '/calendar' },
      ],
    });
  }

  // ── People group ──
  if (!isFinMgr) {
    const peopleItems: SubItem[] = [
      { label: 'Leave',       path: '/leave'           },
      { label: 'Performance', path: '/performance'     },
      { label: 'Complaints',  path: '/all-complaints'  },
    ];
    if (!isHRMgr) {
      peopleItems.unshift({ label: 'Team', path: '/users' });
    }
    items.push({ label: 'People', icon: <Users size={20} />, group: true, subItems: peopleItems });
  }

  // ── Finance group ──
  if (!isHRMgr) {
    const financeItems: SubItem[] = [
      { label: 'Finance',   path: '/finance'   },
      { label: 'Reports',   path: '/reports'   },
      { label: 'Analytics', path: '/analytics' },
    ];
    items.push({ label: 'Finance', icon: <CurrencyDollar size={20} />, group: true, subItems: financeItems });
  }

  // ── Knowledge (flat) ──
  if (!isFinMgr && !isHRMgr) {
    items.push(
      { label: 'Amani Knowledge', path: '/aria-knowledge',              icon: <Brain size={20} />   },
      { label: 'Inventory',       path: '/aria-knowledge?tab=inventory', icon: <Package size={20} /> },
    );
  }

  // ── Organization ──
  if (!isFinMgr && !isHRMgr) {
    items.push({
      label: 'Organization', icon: <Buildings size={20} />, group: true,
      subItems: isAdmin
        ? [{ label: 'Structure', path: '/organization' }, { label: 'Settings', path: '/organization-settings' }]
        : [{ label: 'Structure', path: '/organization' }],
    });
  }

  return items;
};

const MANAGER_ROLES = ['Admin', 'Organization Owner', 'Branch Manager', 'Coordinator', 'Finance Manager', 'HR Manager'];

// ─── COMPONENT ──────────────────────────────────────────────────
export const NewSidebar: React.FC = () => {
  const { user } = useAuth();
  const [isExpanded, setIsExpanded] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    Customers: true, Work: true, People: true, Finance: true, Organization: false,
  });
  const navigate  = useNavigate();
  const location  = useLocation();

  const NAV_ITEMS = useMemo(() => {
    if (!user) return EMPLOYEE_NAV_ITEMS;
    return MANAGER_ROLES.includes(user.role || '') ? getManagerNavItems(user.role!) : EMPLOYEE_NAV_ITEMS;
  }, [user]);

  const toggleGroup = (label: string) =>
    setExpandedGroups(prev => ({ ...prev, [label]: !prev[label] }));

  const isActive = (path: string) => {
    if (path.includes('?')) {
      const [p, q] = path.split('?');
      return location.pathname === p && location.search === `?${q}`;
    }
    return location.pathname === path && !location.search;
  };

  const isGroupActive = (subs?: SubItem[]) => subs?.some(s => isActive(s.path)) || false;

  // nav item button style
  const itemStyle = (active: boolean) => ({
    backgroundColor: active ? 'var(--theme-bg-active)' : 'transparent',
    color: active ? 'var(--theme-text-primary)' : 'var(--theme-text-secondary)',
  });

  const hoverOn  = (e: React.MouseEvent<HTMLButtonElement>, active: boolean) => {
    if (!active) e.currentTarget.style.backgroundColor = 'var(--theme-bg-hover)';
  };
  const hoverOff = (e: React.MouseEvent<HTMLButtonElement>, active: boolean) => {
    if (!active) e.currentTarget.style.backgroundColor = 'transparent';
  };

  return (
    <aside
      className="flex flex-col h-full select-none"
      style={{
        width: isExpanded ? 240 : 68,
        minWidth: isExpanded ? 240 : 68,
        backgroundColor: 'var(--theme-bg-primary)',
        borderRight: '1px solid var(--theme-border)',
        transition: 'width 300ms cubic-bezier(0.4,0,0.2,1), min-width 300ms cubic-bezier(0.4,0,0.2,1)',
      }}
    >
      {/* Header */}
      <div className="flex flex-col pt-3 pb-1">
        <div className={`flex items-center w-full px-3 ${isExpanded ? 'justify-between' : 'justify-center'}`}>
          {isExpanded && (
            <span className="text-sm font-semibold tracking-wide pl-2 overflow-hidden whitespace-nowrap"
              style={{ color: 'var(--theme-text-primary)' }}>ABRE</span>
          )}
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="flex items-center justify-center rounded-full transition-colors"
            style={{ color: 'var(--theme-text-secondary)', width: 40, height: 40 }}
            onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'var(--theme-bg-active)'; }}
            onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; }}
          >
            <List size={22} />
          </button>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto overflow-x-hidden px-2 mt-2 space-y-0.5" style={{ scrollbarWidth: 'none' }}>
        {NAV_ITEMS.map((item) => {
          // ── Group (collapsible) ──────────────────────────────
          if (item.group && item.subItems) {
            const open   = expandedGroups[item.label] ?? true;
            const anyActive = isGroupActive(item.subItems);

            return (
              <div key={item.label}>
                {/* Group header */}
                <button
                  onClick={() => isExpanded ? toggleGroup(item.label) : navigate(item.subItems![0].path)}
                  className={`w-full flex items-center rounded-full transition-colors duration-150 ${
                    isExpanded ? 'gap-3 px-3 py-2.5' : 'justify-center py-2.5'
                  }`}
                  style={itemStyle(!isExpanded && anyActive)}
                  onMouseEnter={e => hoverOn(e, !isExpanded && anyActive)}
                  onMouseLeave={e => hoverOff(e, !isExpanded && anyActive)}
                >
                  <span className="shrink-0 flex items-center justify-center" style={{ width: 20 }}>
                    {item.icon}
                  </span>
                  {isExpanded && (
                    <>
                      <span className="flex-1 text-left text-xs font-semibold uppercase tracking-wider truncate"
                        style={{ color: 'var(--theme-text-secondary)', opacity: 0.7 }}>
                        {item.label}
                      </span>
                      <span style={{ color: 'var(--theme-text-secondary)' }}>
                        {open ? <CaretDown size={12} /> : <CaretRight size={12} />}
                      </span>
                    </>
                  )}
                </button>

                {/* Sub-items */}
                {isExpanded && open && (
                  <div className="ml-4 mt-0.5 space-y-0.5">
                    {item.subItems.map(sub => {
                      const active = isActive(sub.path);
                      return (
                        <div key={sub.path} className="relative group">
                          <button
                            onClick={() => navigate(sub.path)}
                            className="w-full flex items-center gap-2 px-3 py-2 rounded-full text-sm font-medium transition-colors"
                            style={itemStyle(active)}
                            onMouseEnter={e => hoverOn(e, active)}
                            onMouseLeave={e => hoverOff(e, active)}
                          >
                            {active && (
                              <span className="w-1.5 h-1.5 rounded-full bg-current flex-shrink-0" />
                            )}
                            {!active && <span className="w-1.5 h-1.5 flex-shrink-0" />}
                            {sub.label}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Collapsed tooltip */}
                {!isExpanded && (
                  <div className="absolute left-full top-0 ml-3 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none z-50"
                    style={{ backgroundColor: 'var(--theme-tooltip-bg)', color: 'var(--theme-text-primary)', boxShadow: 'var(--theme-shadow)' }}>
                    {item.label}
                  </div>
                )}
              </div>
            );
          }

          // ── Flat item ────────────────────────────────────────
          const active = item.path ? isActive(item.path) : false;
          return (
            <div key={item.label} className="relative group">
              <button
                onClick={() => item.path && navigate(item.path)}
                className={`w-full flex items-center rounded-full transition-colors duration-150 ${
                  isExpanded ? 'gap-3 px-3 py-2.5' : 'justify-center py-2.5'
                }`}
                style={itemStyle(active)}
                onMouseEnter={e => hoverOn(e, active)}
                onMouseLeave={e => hoverOff(e, active)}
              >
                <span className="shrink-0 flex items-center justify-center" style={{ width: 20 }}>
                  {item.icon}
                </span>
                {isExpanded && (
                  <span className="flex-1 text-left text-sm font-medium truncate">{item.label}</span>
                )}
              </button>

              {!isExpanded && (
                <div className="absolute left-full top-1/2 -translate-y-1/2 ml-3 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-200 z-50"
                  style={{ backgroundColor: 'var(--theme-tooltip-bg)', color: 'var(--theme-text-primary)', boxShadow: 'var(--theme-shadow)' }}>
                  {item.label}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="px-2 pb-4 pt-2" style={{ borderTop: '1px solid var(--theme-border)' }}>
        <div className="relative group">
          <button
            onClick={() => navigate('/profile')}
            className={`w-full flex items-center rounded-full transition-colors duration-150 ${
              isExpanded ? 'gap-3 px-3 py-2.5' : 'justify-center py-2.5'
            }`}
            style={itemStyle(isActive('/profile'))}
            onMouseEnter={e => hoverOn(e, isActive('/profile'))}
            onMouseLeave={e => hoverOff(e, isActive('/profile'))}
          >
            <span className="shrink-0 flex items-center justify-center" style={{ width: 20 }}>
              <GearSix size={20} />
            </span>
            {isExpanded && <span className="flex-1 text-left text-sm font-medium truncate">Settings</span>}
          </button>
          {!isExpanded && (
            <div className="absolute left-full top-1/2 -translate-y-1/2 ml-3 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-200 z-50"
              style={{ backgroundColor: 'var(--theme-tooltip-bg)', color: 'var(--theme-text-primary)', boxShadow: 'var(--theme-shadow)' }}>
              Settings
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};

export default NewSidebar;
