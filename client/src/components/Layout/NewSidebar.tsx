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
  Umbrella,
  Warning,
  Heartbeat,
  UsersFour,
} from '@phosphor-icons/react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useApi } from '../../hooks/useApi';

interface SubItem { label: string; path: string; }
interface NavItem {
  label: string;
  path?: string;
  icon: React.ReactNode;
  group?: boolean;
  subItems?: SubItem[];
}

// ─────────────────────────────────────────────────────────────────
//  NAV DEFINITIONS BY ROLE
// ─────────────────────────────────────────────────────────────────

/** Admin / Organization Owner — full access */
const ADMIN_NAV: NavItem[] = [
  { label: 'Dashboard', path: '/dashboard', icon: <House size={20} /> },
  {
    label: 'Customers', icon: <UsersFour size={20} />, group: true,
    subItems: [
      { label: 'Clients', path: '/crm'    },
      { label: 'Leads',   path: '/leads'  },
      { label: 'Deals',   path: '/deals'  },
    ],
  },
  {
    label: 'Work', icon: <CheckSquare size={20} />, group: true,
    subItems: [
      { label: 'Tasks',    path: '/tasks'    },
      { label: 'Calendar', path: '/calendar' },
    ],
  },
  {
    label: 'People', icon: <Users size={20} />, group: true,
    subItems: [
      { label: 'Team',        path: '/users'          },
      { label: 'Leave',       path: '/leave'          },
      { label: 'Performance', path: '/performance'    },
      { label: 'Complaints',  path: '/all-complaints' },
    ],
  },
  {
    label: 'Finance', icon: <CurrencyDollar size={20} />, group: true,
    subItems: [
      { label: 'Finance',   path: '/finance'   },
      { label: 'Reports',   path: '/reports'   },
      { label: 'Analytics', path: '/analytics' },
    ],
  },
  { label: 'Amani Knowledge', path: '/aria-knowledge',               icon: <Brain size={20} />   },
  { label: 'Inventory',       path: '/aria-knowledge?tab=inventory',  icon: <Package size={20} /> },
  {
    label: 'Organization', icon: <Buildings size={20} />, group: true,
    subItems: [
      { label: 'Structure', path: '/organization'          },
      { label: 'Settings',  path: '/organization-settings' },
    ],
  },
];

/** Branch Manager — branch-scoped, no org settings */
const BRANCH_MANAGER_NAV: NavItem[] = [
  { label: 'Dashboard', path: '/dashboard', icon: <House size={20} /> },
  {
    label: 'Customers', icon: <UsersFour size={20} />, group: true,
    subItems: [
      { label: 'Clients', path: '/crm'    },
      { label: 'Leads',   path: '/leads'  },
      { label: 'Deals',   path: '/deals'  },
    ],
  },
  {
    label: 'Work', icon: <CheckSquare size={20} />, group: true,
    subItems: [
      { label: 'Tasks',    path: '/tasks'    },
      { label: 'Calendar', path: '/calendar' },
    ],
  },
  {
    label: 'People', icon: <Users size={20} />, group: true,
    subItems: [
      { label: 'Team',        path: '/users'          },
      { label: 'Leave',       path: '/leave'          },
      { label: 'Performance', path: '/performance'    },
      { label: 'Complaints',  path: '/all-complaints' },
    ],
  },
  {
    label: 'Finance', icon: <CurrencyDollar size={20} />, group: true,
    subItems: [
      { label: 'Finance',   path: '/finance'   },
      { label: 'Reports',   path: '/reports'   },
      { label: 'Analytics', path: '/analytics' },
    ],
  },
  { label: 'Amani Knowledge', path: '/aria-knowledge',              icon: <Brain size={20} />   },
  { label: 'Inventory',       path: '/aria-knowledge?tab=inventory', icon: <Package size={20} /> },
  {
    label: 'Organization', icon: <Buildings size={20} />, group: true,
    subItems: [{ label: 'Structure', path: '/organization' }],
  },
];

/** Coordinator — dept-scoped, no org, limited finance */
const COORDINATOR_NAV: NavItem[] = [
  { label: 'Dashboard', path: '/dashboard', icon: <House size={20} /> },
  {
    label: 'Customers', icon: <UsersFour size={20} />, group: true,
    subItems: [
      { label: 'Clients', path: '/crm'    },
      { label: 'Leads',   path: '/leads'  },
      { label: 'Deals',   path: '/deals'  },
    ],
  },
  {
    label: 'Work', icon: <CheckSquare size={20} />, group: true,
    subItems: [
      { label: 'Tasks',    path: '/tasks'    },
      { label: 'Calendar', path: '/calendar' },
    ],
  },
  {
    label: 'People', icon: <Users size={20} />, group: true,
    subItems: [
      { label: 'Team',       path: '/users' },
      { label: 'Leave',      path: '/leave' },
    ],
  },
  { label: 'Reports',   path: '/reports',   icon: <FileText size={20} />      },
  { label: 'Inventory', path: '/aria-knowledge?tab=inventory', icon: <Package size={20} /> },
];

/** Finance Manager — deal customers + full finance pillar */
const FINANCE_MANAGER_NAV: NavItem[] = [
  { label: 'Dashboard', path: '/dashboard', icon: <House size={20} /> },
  { label: 'Clients',   path: '/crm',       icon: <Briefcase size={20} /> },
  { label: 'Deals',     path: '/deals',     icon: <Handshake size={20} /> },
  {
    label: 'Work', icon: <CheckSquare size={20} />, group: true,
    subItems: [
      { label: 'Tasks',    path: '/tasks'    },
      { label: 'Calendar', path: '/calendar' },
    ],
  },
  { label: 'Inventory', path: '/aria-knowledge?tab=inventory', icon: <Package size={20} /> },
  {
    label: 'Finance', icon: <CurrencyDollar size={20} />, group: true,
    subItems: [
      { label: 'Finance',   path: '/finance'   },
      { label: 'Reports',   path: '/reports'   },
      { label: 'Analytics', path: '/analytics' },
    ],
  },
];

/** HR Manager — full people pillar + CRM for hiring pipeline */
const HR_MANAGER_NAV: NavItem[] = [
  { label: 'Dashboard', path: '/dashboard', icon: <House size={20} /> },
  { label: 'Clients',   path: '/crm',       icon: <Briefcase size={20} /> },
  {
    label: 'Work', icon: <CheckSquare size={20} />, group: true,
    subItems: [
      { label: 'Tasks',    path: '/tasks'    },
      { label: 'Calendar', path: '/calendar' },
    ],
  },
  { label: 'Inventory', path: '/aria-knowledge?tab=inventory', icon: <Package size={20} /> },
  {
    label: 'People', icon: <Users size={20} />, group: true,
    subItems: [
      { label: 'Team',        path: '/users'          },
      { label: 'Leave',       path: '/leave'          },
      { label: 'Performance', path: '/performance'    },
      { label: 'Complaints',  path: '/all-complaints' },
    ],
  },
];

/** Employee / Intern — personal scope, view inventory */
const EMPLOYEE_NAV: NavItem[] = [
  { label: 'Dashboard', path: '/dashboard', icon: <House size={20} /> },
  { label: 'Clients',   path: '/crm',       icon: <Briefcase size={20} /> },
  { label: 'Leads',     path: '/leads',     icon: <Target size={20} />    },
  { label: 'Tasks',     path: '/tasks',     icon: <CheckSquare size={20} /> },
  { label: 'Calendar',  path: '/calendar',  icon: <CalendarBlank size={20} /> },
  { label: 'Inventory', path: '/aria-knowledge?tab=inventory', icon: <Package size={20} /> },
  { label: 'Leave',     path: '/leave',     icon: <Umbrella size={20} />  },
];

// ─────────────────────────────────────────────────────────────────
//  DEPARTMENT-FUNCTION → NAV
// ─────────────────────────────────────────────────────────────────

/**
 * Universal baseline every department member gets regardless of function:
 *   Dashboard · Clients (CRM for emails) · Work (Tasks + Calendar)
 *
 * Additional items layered on top per function:
 *   sales    → Leads, Deals, Inventory
 *   finance  → Deals, Finance group (Finance, Reports, Analytics)
 *   hr       → People group, Org Structure
 *   operations → already covered by baseline Work group
 */
function navForDeptFunctions(functions: string[]): NavItem[] {
  const hasSales   = functions.includes('sales');
  const hasFinance = functions.includes('finance');
  const hasHr      = functions.includes('hr');

  const items: NavItem[] = [
    { label: 'Dashboard', path: '/dashboard', icon: <House size={20} /> },
  ];

  // ── Customers block ──────────────────────────────────────────────
  if (hasSales) {
    // Sales sees full customers: Clients + Leads + Deals
    items.push({
      label: 'Customers', icon: <UsersFour size={20} />, group: true,
      subItems: [
        { label: 'Clients', path: '/crm'   },
        { label: 'Leads',   path: '/leads' },
        { label: 'Deals',   path: '/deals' },
      ],
    });
  } else if (hasFinance) {
    // Finance sees Clients + Deals (they work with paying clients)
    items.push({
      label: 'Customers', icon: <UsersFour size={20} />, group: true,
      subItems: [
        { label: 'Clients', path: '/crm'   },
        { label: 'Deals',   path: '/deals' },
      ],
    });
  } else {
    // Everyone else: Clients only (for email comms)
    items.push({ label: 'Clients', path: '/crm', icon: <Briefcase size={20} /> });
  }

  // ── Work (universal baseline — Tasks + Calendar) ─────────────────
  items.push({
    label: 'Work', icon: <CheckSquare size={20} />, group: true,
    subItems: [
      { label: 'Tasks',    path: '/tasks'    },
      { label: 'Calendar', path: '/calendar' },
    ],
  });

  // ── Finance pillar ───────────────────────────────────────────────
  if (hasFinance) {
    items.push({
      label: 'Finance', icon: <CurrencyDollar size={20} />, group: true,
      subItems: [
        { label: 'Finance',   path: '/finance'   },
        { label: 'Reports',   path: '/reports'   },
        { label: 'Analytics', path: '/analytics' },
      ],
    });
  }

  // ── HR pillar ────────────────────────────────────────────────────
  if (hasHr) {
    items.push({
      label: 'People', icon: <Users size={20} />, group: true,
      subItems: [
        { label: 'Team',        path: '/users'          },
        { label: 'Leave',       path: '/leave'          },
        { label: 'Performance', path: '/performance'    },
        { label: 'Complaints',  path: '/all-complaints' },
      ],
    });
    items.push({ label: 'Org Structure', path: '/organization', icon: <Buildings size={20} /> });
  }

  // ── Inventory for sales ──────────────────────────────────────────
  if (hasSales) {
    items.push({ label: 'Inventory', path: '/aria-knowledge?tab=inventory', icon: <Package size={20} /> });
  }

  return items;
}

// ─────────────────────────────────────────────────────────────────
//  ROLE → NAV MAP
// ─────────────────────────────────────────────────────────────────
function navForRole(role: string): NavItem[] {
  switch (role) {
    case 'Admin':
    case 'Organization Owner': return ADMIN_NAV;
    case 'Branch Manager':     return BRANCH_MANAGER_NAV;
    case 'Coordinator':        return COORDINATOR_NAV;
    case 'Finance Manager':    return FINANCE_MANAGER_NAV;
    case 'HR Manager':         return HR_MANAGER_NAV;
    default:                   return EMPLOYEE_NAV;
  }
}

// ─────────────────────────────────────────────────────────────────
//  COMPONENT
// ─────────────────────────────────────────────────────────────────
export const NewSidebar: React.FC = () => {
  const { user } = useAuth();
  const [isExpanded, setIsExpanded] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    Customers: true, Work: true, People: true, Finance: true, Organization: false,
  });
  const navigate = useNavigate();
  const location = useLocation();

  // Fetch departments to resolve the current user's department functions
  const { data: allDepartments } = useApi<any[]>('/api/departments');

  const NAV_ITEMS = useMemo(() => {
    const role = user?.role || 'Employee';
    // Admin / Branch Manager / etc. always get role-based nav
    if (['Admin', 'Organization Owner', 'Branch Manager', 'Finance Manager', 'HR Manager'].includes(role)) {
      return navForRole(role);
    }
    if (Array.isArray(allDepartments) && user?.id) {
      // Method 1: user has a departmentId assigned on their profile → use that dept's functions
      if (user?.departmentId) {
        const assignedDept = allDepartments.find((d: any) => d.id === user.departmentId);
        if (assignedDept) {
          const fns: string[] = Array.isArray(assignedDept.functions) ? assignedDept.functions : [];
          if (fns.length > 0) return navForDeptFunctions(fns);
        }
      }
      // Method 2: user appears in any department's coordinatorIds (explicit designation)
      const coordDept = allDepartments.find((d: any) =>
        Array.isArray(d.coordinatorIds) && d.coordinatorIds.includes(user.id)
      );
      if (coordDept) {
        const fns: string[] = Array.isArray(coordDept.functions) ? coordDept.functions : [];
        if (fns.length > 0) return navForDeptFunctions(fns);
      }
    }
    return navForRole(role);
  }, [user, allDepartments]);

  const toggleGroup = (label: string) =>
    setExpandedGroups(prev => ({ ...prev, [label]: !prev[label] }));

  const isActive = (path: string) => {
    if (path.includes('?')) {
      const [p, q] = path.split('?');
      return location.pathname === p && location.search === `?${q}`;
    }
    return location.pathname === path && !location.search;
  };

  const isGroupActive = (subs?: SubItem[]) => subs?.some(s => isActive(s.path)) ?? false;

  const btnStyle = (active: boolean) => ({
    backgroundColor: active ? 'var(--theme-bg-active)' : 'transparent',
    color:           active ? 'var(--theme-text-primary)' : 'var(--theme-text-secondary)',
  });
  const onEnter = (e: React.MouseEvent<HTMLButtonElement>, active: boolean) => {
    if (!active) e.currentTarget.style.backgroundColor = 'var(--theme-bg-hover)';
  };
  const onLeave = (e: React.MouseEvent<HTMLButtonElement>, active: boolean) => {
    if (!active) e.currentTarget.style.backgroundColor = 'transparent';
  };

  return (
    <aside
      className="flex flex-col h-full select-none"
      style={{
        width:    isExpanded ? 240 : 68,
        minWidth: isExpanded ? 240 : 68,
        backgroundColor: 'var(--theme-bg-primary)',
        borderRight: '1px solid var(--theme-border)',
        transition: 'width 300ms cubic-bezier(0.4,0,0.2,1), min-width 300ms cubic-bezier(0.4,0,0.2,1)',
      }}
    >
      {/* ── Logo / toggle ── */}
      <div className="flex flex-col pt-3 pb-1">
        <div className={`flex items-center w-full px-3 ${isExpanded ? 'justify-between' : 'justify-center'}`}>
          {isExpanded && (
            <span className="text-sm font-semibold tracking-wide pl-2 whitespace-nowrap"
              style={{ color: 'var(--theme-text-primary)' }}>ABRE</span>
          )}
          <button
            onClick={() => setIsExpanded(p => !p)}
            className="flex items-center justify-center rounded-full transition-colors"
            style={{ color: 'var(--theme-text-secondary)', width: 40, height: 40 }}
            onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'var(--theme-bg-active)'; }}
            onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; }}
          >
            <List size={22} />
          </button>
        </div>
      </div>

      {/* ── Nav items ── */}
      <nav className="flex-1 overflow-y-auto overflow-x-hidden px-2 mt-2 space-y-0.5" style={{ scrollbarWidth: 'none' }}>
        {NAV_ITEMS.map(item => {

          /* ── GROUP ── */
          if (item.group && item.subItems) {
            const open      = expandedGroups[item.label] ?? true;
            const grpActive = isGroupActive(item.subItems);

            return (
              <div key={item.label} className="relative group">
                {/* Group header button */}
                <button
                  onClick={() => isExpanded ? toggleGroup(item.label) : navigate(item.subItems![0].path)}
                  className={`w-full flex items-center rounded-full transition-colors duration-150 ${
                    isExpanded ? 'gap-3 px-3 py-2.5' : 'justify-center py-2.5'
                  }`}
                  style={btnStyle(!isExpanded && grpActive)}
                  onMouseEnter={e => onEnter(e, !isExpanded && grpActive)}
                  onMouseLeave={e => onLeave(e, !isExpanded && grpActive)}
                >
                  <span className="shrink-0 flex items-center justify-center" style={{ width: 20 }}>
                    {item.icon}
                  </span>
                  {isExpanded && (
                    <>
                      <span className="flex-1 text-left text-xs font-semibold uppercase tracking-wider truncate"
                        style={{ color: 'var(--theme-text-secondary)', opacity: 0.6 }}>
                        {item.label}
                      </span>
                      <span style={{ color: 'var(--theme-text-secondary)' }}>
                        {open ? <CaretDown size={12} /> : <CaretRight size={12} />}
                      </span>
                    </>
                  )}
                </button>

                {/* Sub-items (expanded sidebar only) */}
                {isExpanded && open && (
                  <div className="ml-4 mt-0.5 space-y-0.5">
                    {item.subItems.map(sub => {
                      const active = isActive(sub.path);
                      return (
                        <button
                          key={sub.path}
                          onClick={() => navigate(sub.path)}
                          className="w-full flex items-center gap-2 px-3 py-2 rounded-full text-sm font-medium transition-colors"
                          style={btnStyle(active)}
                          onMouseEnter={e => onEnter(e, active)}
                          onMouseLeave={e => onLeave(e, active)}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${active ? 'bg-current' : 'opacity-0'}`} />
                          {sub.label}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Collapsed tooltip */}
                {!isExpanded && (
                  <div className="absolute left-full top-1/2 -translate-y-1/2 ml-3 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-50"
                    style={{ backgroundColor: 'var(--theme-tooltip-bg)', color: 'var(--theme-text-primary)', boxShadow: 'var(--theme-shadow)' }}>
                    {item.label}
                  </div>
                )}
              </div>
            );
          }

          /* ── FLAT ITEM ── */
          const active = item.path ? isActive(item.path) : false;
          return (
            <div key={item.label} className="relative group">
              <button
                onClick={() => item.path && navigate(item.path)}
                className={`w-full flex items-center rounded-full transition-colors duration-150 ${
                  isExpanded ? 'gap-3 px-3 py-2.5' : 'justify-center py-2.5'
                }`}
                style={btnStyle(active)}
                onMouseEnter={e => onEnter(e, active)}
                onMouseLeave={e => onLeave(e, active)}
              >
                <span className="shrink-0 flex items-center justify-center" style={{ width: 20 }}>
                  {item.icon}
                </span>
                {isExpanded && (
                  <span className="flex-1 text-left text-sm font-medium truncate">{item.label}</span>
                )}
              </button>
              {!isExpanded && (
                <div className="absolute left-full top-1/2 -translate-y-1/2 ml-3 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-50"
                  style={{ backgroundColor: 'var(--theme-tooltip-bg)', color: 'var(--theme-text-primary)', boxShadow: 'var(--theme-shadow)' }}>
                  {item.label}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* ── Settings footer ── */}
      <div className="px-2 pb-4 pt-2" style={{ borderTop: '1px solid var(--theme-border)' }}>
        <div className="relative group">
          <button
            onClick={() => navigate('/profile')}
            className={`w-full flex items-center rounded-full transition-colors duration-150 ${
              isExpanded ? 'gap-3 px-3 py-2.5' : 'justify-center py-2.5'
            }`}
            style={btnStyle(isActive('/profile'))}
            onMouseEnter={e => onEnter(e, isActive('/profile'))}
            onMouseLeave={e => onLeave(e, isActive('/profile'))}
          >
            <span className="shrink-0 flex items-center justify-center" style={{ width: 20 }}>
              <GearSix size={20} />
            </span>
            {isExpanded && <span className="flex-1 text-left text-sm font-medium truncate">Settings</span>}
          </button>
          {!isExpanded && (
            <div className="absolute left-full top-1/2 -translate-y-1/2 ml-3 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-50"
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
