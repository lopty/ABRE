import { useState, useMemo } from 'react';
import {
  House,
  Users,
  FileText,
  CalendarBlank,
  Buildings,
  CaretRight,
  CaretDown,
  AddressBook,
  Sparkle,
  List,
  GearSix,
  Handshake,
  FunnelSimple,
  CheckSquare,
  ChartLineUp,
  Airplane,
  UsersThree,
  TreeStructure,
  Car,
  FileDashed,
  Megaphone,
} from '@phosphor-icons/react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useApi } from '../../hooks/useApi';
import { UserAvatar } from '../ui/user-avatar';

interface SubItem { label: string; path: string; }
interface NavItem {
  label: string;
  path?: string;
  icon: React.ReactNode;
  group?: boolean;
  subItems?: SubItem[];
}

const ADMIN_NAV: NavItem[] = [
  { label: 'Dashboard',  path: '/dashboard',                    icon: <House size={16} /> },
  {
    label: 'Customers', icon: <UsersThree size={16} />, group: true,
    subItems: [
      { label: 'Clients',   path: '/crm'      },
      { label: 'Deals',     path: '/deals'    },
      { label: 'Outreach',  path: '/outreach' },
    ],
  },
  {
    label: 'Work', icon: <CheckSquare size={16} />, group: true,
    subItems: [
      { label: 'Tasks',    path: '/tasks'    },
      { label: 'Calendar', path: '/calendar' },
    ],
  },
  {
    label: 'People', icon: <Users size={16} />, group: true,
    subItems: [
      { label: 'Team',        path: '/users'          },
      { label: 'Leave',       path: '/leave'          },
      { label: 'Performance', path: '/performance'    },
      { label: 'Complaints',  path: '/all-complaints' },
    ],
  },
  {
    label: 'Finance', icon: <ChartLineUp size={16} />, group: true,
    subItems: [
      { label: 'Finance',   path: '/finance'   },
      { label: 'Documents', path: '/documents' },
      { label: 'Reports',   path: '/reports'   },
      { label: 'Analytics', path: '/analytics' },
    ],
  },
  { label: 'Amani AI', path: '/aria-knowledge', icon: <Sparkle size={16} /> },
  {
    label: 'Organization', icon: <Buildings size={16} />, group: true,
    subItems: [
      { label: 'Structure', path: '/organization'          },
      { label: 'Settings',  path: '/organization-settings' },
    ],
  },
];

const BRANCH_MANAGER_NAV: NavItem[] = [
  { label: 'Dashboard',  path: '/dashboard',                    icon: <House size={16} /> },
  {
    label: 'Customers', icon: <UsersThree size={16} />, group: true,
    subItems: [
      { label: 'Clients',   path: '/crm'      },
      { label: 'Deals',     path: '/deals'    },
      { label: 'Outreach',  path: '/outreach' },
    ],
  },
  {
    label: 'Work', icon: <CheckSquare size={16} />, group: true,
    subItems: [
      { label: 'Tasks',    path: '/tasks'    },
      { label: 'Calendar', path: '/calendar' },
    ],
  },
  {
    label: 'People', icon: <Users size={16} />, group: true,
    subItems: [
      { label: 'Team',        path: '/users'          },
      { label: 'Leave',       path: '/leave'          },
      { label: 'Performance', path: '/performance'    },
      { label: 'Complaints',  path: '/all-complaints' },
    ],
  },
  {
    label: 'Finance', icon: <ChartLineUp size={16} />, group: true,
    subItems: [
      { label: 'Finance',   path: '/finance'   },
      { label: 'Documents', path: '/documents' },
      { label: 'Reports',   path: '/reports'   },
      { label: 'Analytics', path: '/analytics' },
    ],
  },
  { label: 'Amani AI', path: '/aria-knowledge', icon: <Sparkle size={16} /> },
  {
    label: 'Organization', icon: <Buildings size={16} />, group: true,
    subItems: [
      { label: 'Structure',        path: '/organization'     },
      { label: 'Branch Settings',  path: '/branch-settings'  },
    ],
  },
];

const COORDINATOR_NAV: NavItem[] = [
  { label: 'Dashboard',  path: '/dashboard',                    icon: <House size={16} />    },
  {
    label: 'Customers', icon: <UsersThree size={16} />, group: true,
    subItems: [
      { label: 'Clients',   path: '/crm'      },
      { label: 'Deals',     path: '/deals'    },
      { label: 'Outreach',  path: '/outreach' },
    ],
  },
  {
    label: 'Work', icon: <CheckSquare size={16} />, group: true,
    subItems: [
      { label: 'Tasks',    path: '/tasks'    },
      { label: 'Calendar', path: '/calendar' },
    ],
  },
  {
    label: 'People', icon: <Users size={16} />, group: true,
    subItems: [
      { label: 'Team',  path: '/users' },
      { label: 'Leave', path: '/leave' },
    ],
  },
  { label: 'Documents', path: '/documents',      icon: <FileDashed size={16} /> },
  { label: 'Reports',   path: '/reports',        icon: <FileText size={16} />   },
  { label: 'Amani AI',  path: '/aria-knowledge', icon: <Sparkle size={16} />    },
];

const FINANCE_MANAGER_NAV: NavItem[] = [
  { label: 'Dashboard', path: '/dashboard', icon: <House size={16} />       },
  { label: 'Clients',   path: '/crm',       icon: <AddressBook size={16} /> },
  { label: 'Deals',     path: '/deals',     icon: <Handshake size={16} />   },
  {
    label: 'Work', icon: <CheckSquare size={16} />, group: true,
    subItems: [
      { label: 'Tasks',    path: '/tasks'    },
      { label: 'Calendar', path: '/calendar' },
    ],
  },
  {
    label: 'Finance', icon: <ChartLineUp size={16} />, group: true,
    subItems: [
      { label: 'Finance',   path: '/finance'   },
      { label: 'Documents', path: '/documents' },
      { label: 'Reports',   path: '/reports'   },
      { label: 'Analytics', path: '/analytics' },
    ],
  },
  { label: 'Amani AI', path: '/aria-knowledge', icon: <Sparkle size={16} /> },
];

const HR_MANAGER_NAV: NavItem[] = [
  { label: 'Dashboard',    path: '/dashboard',   icon: <House size={16} />         },
  { label: 'Clients',      path: '/crm',         icon: <AddressBook size={16} />   },
  {
    label: 'Work', icon: <CheckSquare size={16} />, group: true,
    subItems: [
      { label: 'Tasks',    path: '/tasks'    },
      { label: 'Calendar', path: '/calendar' },
    ],
  },
  {
    label: 'People', icon: <Users size={16} />, group: true,
    subItems: [
      { label: 'Team',        path: '/users'          },
      { label: 'Leave',       path: '/leave'          },
      { label: 'Performance', path: '/performance'    },
      { label: 'Complaints',  path: '/all-complaints' },
    ],
  },
  { label: 'Org Structure', path: '/organization',  icon: <TreeStructure size={16} /> },
  { label: 'Amani AI',      path: '/aria-knowledge', icon: <Sparkle size={16} />      },
];

const EMPLOYEE_NAV: NavItem[] = [
  { label: 'Dashboard', path: '/dashboard', icon: <House size={16} />         },
  { label: 'Clients',   path: '/crm',       icon: <AddressBook size={16} />   },
  { label: 'Deals',     path: '/deals',     icon: <Handshake size={16} />     },
  { label: 'Tasks',     path: '/tasks',     icon: <CheckSquare size={16} />   },
  { label: 'Calendar',  path: '/calendar',  icon: <CalendarBlank size={16} /> },
  { label: 'Documents', path: '/documents', icon: <FileDashed size={16} />    },
  { label: 'Leave',     path: '/leave',     icon: <Airplane size={16} />      },
];

function navForDeptFunctions(functions: string[]): NavItem[] {
  const hasSales   = functions.includes('sales');
  const hasFinance = functions.includes('finance');
  const hasHr      = functions.includes('hr');

  const items: NavItem[] = [
    { label: 'Dashboard', path: '/dashboard', icon: <House size={16} /> },
  ];

  if (hasSales) {
    items.push({
      label: 'Customers', icon: <UsersThree size={16} />, group: true,
      subItems: [
        { label: 'Clients',   path: '/crm'      },
        { label: 'Deals',     path: '/deals'    },
        { label: 'Outreach',  path: '/outreach' },
      ],
    });
  } else if (hasFinance) {
    items.push({
      label: 'Customers', icon: <UsersThree size={16} />, group: true,
      subItems: [
        { label: 'Clients',   path: '/crm'      },
        { label: 'Deals',     path: '/deals'    },
        { label: 'Outreach',  path: '/outreach' },
      ],
    });
  } else {
    items.push({ label: 'Clients', path: '/crm', icon: <AddressBook size={16} /> });
  }

  items.push({
    label: 'Work', icon: <CheckSquare size={16} />, group: true,
    subItems: [
      { label: 'Tasks',    path: '/tasks'    },
      { label: 'Calendar', path: '/calendar' },
    ],
  });

  if (hasFinance) {
    items.push({
      label: 'Finance', icon: <ChartLineUp size={16} />, group: true,
      subItems: [
        { label: 'Finance',   path: '/finance'   },
        { label: 'Documents', path: '/documents' },
        { label: 'Reports',   path: '/reports'   },
      ],
    });
  } else {
    items.push({ label: 'Documents', path: '/documents', icon: <FileDashed size={16} /> });
  }

  if (hasHr) {
    items.push({
      label: 'People', icon: <Users size={16} />, group: true,
      subItems: [
        { label: 'Team',        path: '/users'          },
        { label: 'Leave',       path: '/leave'          },
        { label: 'Performance', path: '/performance'    },
        { label: 'Complaints',  path: '/all-complaints' },
      ],
    });
    items.push({ label: 'Org Structure', path: '/organization', icon: <TreeStructure size={16} /> });
  }

  items.push({ label: 'Amani AI', path: '/aria-knowledge', icon: <Sparkle size={16} /> });
  return items;
}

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

/* ─── tooltip helper ─────────────────────────────────────── */
const Tooltip = ({ label }: { label: string }) => (
  <div
    className="absolute left-full top-1/2 -translate-y-1/2 ml-2.5 px-2 py-1 rounded-md text-xs font-medium whitespace-nowrap
               opacity-0 group-hover/nav:opacity-100 pointer-events-none transition-opacity duration-150 z-50"
    style={{
      backgroundColor: 'var(--theme-tooltip-bg)',
      color: 'var(--theme-text-primary)',
      boxShadow: 'var(--theme-shadow)',
      border: '1px solid var(--theme-border-strong)',
    }}
  >
    {label}
  </div>
);

/* ─── component ──────────────────────────────────────────── */
export const NewSidebar: React.FC = () => {
  const { user } = useAuth();
  const [isExpanded, setIsExpanded] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    Customers: false, Work: false, People: false, Finance: false, Organization: false,
  });
  const navigate  = useNavigate();
  const location  = useLocation();

  const { data: allDepartments } = useApi<any[]>('/api/departments');
  const { data: allBranchesRaw } = useApi<any[]>('/api/branches');
  // useApi initializes data as null (not undefined), so we must use || not = [] default
  const allBranches: any[] = allBranchesRaw || [];

  // Compute branch industry for the logged-in user
  const branchIndustry = useMemo(() => {
    if (!user?.branchId || allBranches.length === 0) return '';
    const branch = allBranches.find((b: any) => b.id === user.branchId);
    return branch?.industry || '';
  }, [user?.branchId, allBranches]);

  // Group-level = no branchId → manages all companies, sees everything
  const isGroupLevel = !user?.branchId;

  const NAV_ITEMS = useMemo(() => {
    const role = user?.role || 'Employee';
    let items: NavItem[];

    if (['Admin', 'Organization Owner', 'Branch Manager', 'Finance Manager', 'HR Manager'].includes(role)) {
      items = navForRole(role);
    } else if (Array.isArray(allDepartments) && user?.id) {
      if (user?.departmentId) {
        const d = allDepartments.find((d: any) => d.id === user.departmentId);
        if (d) {
          const fns: string[] = Array.isArray(d.functions) ? d.functions : [];
          if (fns.length > 0) { items = navForDeptFunctions(fns); }
          else items = navForRole(role);
        } else items = navForRole(role);
      } else {
        const coord = allDepartments.find((d: any) =>
          Array.isArray(d.coordinatorIds) && d.coordinatorIds.includes(user.id)
        );
        if (coord) {
          const fns: string[] = Array.isArray(coord.functions) ? coord.functions : [];
          items = fns.length > 0 ? navForDeptFunctions(fns) : navForRole(role);
        } else {
          items = navForRole(role);
        }
      }
    } else {
      items = navForRole(role);
    }

    // Add Fleet nav item for car_rental branches (and group-level admins who oversee all)
    const showFleet = branchIndustry === 'car_rental' || (isGroupLevel && ['Admin', 'Organization Owner'].includes(role));
    if (showFleet) {
      const alreadyHasFleet = items.some(i => i.path === '/fleet' || i.subItems?.some(s => s.path === '/fleet'));
      if (!alreadyHasFleet) {
        items = [...items, { label: 'Fleet', path: '/fleet', icon: <Car size={16} /> }];
      }
    }

    // For branch-specific (non-group) real_estate users, strip any fleet item that might appear
    if (!isGroupLevel && branchIndustry === 'real_estate') {
      items = items.filter(i => i.path !== '/fleet' && !i.subItems?.some(s => s.path === '/fleet'));
    }

    return items;
  }, [user, allDepartments, branchIndustry, isGroupLevel]);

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

  /* active: accent-coloured text + very subtle tinted bg */
  const itemCls = (active: boolean) =>
    `w-full flex items-center rounded-md transition-all duration-150 select-none ${
      isExpanded ? 'gap-2.5 px-2 py-1.5' : 'justify-center py-2'
    }`;

  const itemStyle = (active: boolean) => ({
    backgroundColor: active ? 'var(--theme-nav-active-bg)' : 'transparent',
    color: active ? 'var(--theme-nav-active-color)' : 'var(--theme-text-secondary)',
  });

  const onEnter = (e: React.MouseEvent<HTMLButtonElement>, active: boolean) => {
    if (!active) e.currentTarget.style.backgroundColor = 'var(--theme-bg-hover)';
  };
  const onLeave = (e: React.MouseEvent<HTMLButtonElement>, active: boolean) => {
    if (!active) e.currentTarget.style.backgroundColor = 'transparent';
  };

  return (
    <aside
      className="flex flex-col h-full"
      style={{
        width:    isExpanded ? 220 : 52,
        minWidth: isExpanded ? 220 : 52,
        backgroundColor: 'var(--theme-bg-primary)',
        borderRight: '1px solid var(--theme-border)',
        transition: 'width 260ms cubic-bezier(0.4,0,0.2,1), min-width 260ms cubic-bezier(0.4,0,0.2,1)',
      }}
    >
      {/* ── Logo / toggle ─────────────────────────────── */}
      <div className={`flex items-center h-14 px-2 shrink-0 ${isExpanded ? 'justify-between' : 'justify-center'}`}
        style={{ borderBottom: '1px solid var(--theme-border)' }}
      >
        {isExpanded && (
          <span
            className="text-xs font-bold tracking-widest pl-1.5 whitespace-nowrap"
            style={{ color: 'var(--theme-text-primary)', letterSpacing: '0.18em' }}
          >
            Al Basel Group
          </span>
        )}
        <button
          onClick={() => setIsExpanded(p => !p)}
          className="flex items-center justify-center rounded-md transition-colors"
          style={{ color: 'var(--theme-text-secondary)', width: 32, height: 32 }}
          onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'var(--theme-bg-hover)'; e.currentTarget.style.color = 'var(--theme-text-primary)'; }}
          onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = 'var(--theme-text-secondary)'; }}
        >
          <List size={16} />
        </button>
      </div>

      {/* ── Nav ──────────────────────────────────────── */}
      <nav
        className="flex-1 overflow-y-auto overflow-x-hidden py-2 px-2 space-y-0.5"
        style={{ scrollbarWidth: 'none' }}
      >
        {NAV_ITEMS.map(item => {

          /* ── GROUP ── */
          if (item.group && item.subItems) {
            const open      = expandedGroups[item.label] ?? true;
            const grpActive = isGroupActive(item.subItems);

            return (
              <div key={item.label}>
                {/* section label / toggle */}
                <div className="relative group/nav">
                  <button
                    onClick={() => isExpanded ? toggleGroup(item.label) : navigate(item.subItems![0].path)}
                    className={itemCls(!isExpanded && grpActive)}
                    style={
                      isExpanded
                        ? { color: 'var(--theme-text-dim)', backgroundColor: 'transparent' }
                        : itemStyle(!isExpanded && grpActive)
                    }
                    onMouseEnter={e => { if (!(!isExpanded && grpActive)) e.currentTarget.style.backgroundColor = 'var(--theme-bg-hover)'; }}
                    onMouseLeave={e => { if (!(!isExpanded && grpActive)) e.currentTarget.style.backgroundColor = 'transparent'; }}
                  >
                    <span className="shrink-0 flex items-center" style={{ width: 16 }}>
                      {item.icon}
                    </span>
                    {isExpanded && (
                      <>
                        <span
                          className="flex-1 text-left truncate"
                          style={{ fontSize: '11px', fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase' }}
                        >
                          {item.label}
                        </span>
                        <span style={{ opacity: 0.5 }}>
                          {open ? <CaretDown size={10} /> : <CaretRight size={10} />}
                        </span>
                      </>
                    )}
                  </button>
                  {!isExpanded && <Tooltip label={item.label} />}
                </div>

                {/* sub-items */}
                {isExpanded && open && (
                  <div className="mt-0.5 mb-1 space-y-0.5">
                    {item.subItems.map(sub => {
                      const active = isActive(sub.path);
                      return (
                        <button
                          key={sub.path}
                          onClick={() => navigate(sub.path)}
                          className="w-full flex items-center gap-2 pl-7 pr-2 py-1.5 rounded-md text-sm transition-all duration-150"
                          style={itemStyle(active)}
                          onMouseEnter={e => onEnter(e, active)}
                          onMouseLeave={e => onLeave(e, active)}
                        >
                          {sub.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          }

          /* ── FLAT ITEM ── */
          const active = item.path ? isActive(item.path) : false;
          return (
            <div key={item.label} className="relative group/nav">
              <button
                onClick={() => item.path && navigate(item.path)}
                className={itemCls(active)}
                style={itemStyle(active)}
                onMouseEnter={e => onEnter(e, active)}
                onMouseLeave={e => onLeave(e, active)}
              >
                <span className="shrink-0 flex items-center" style={{ width: 16 }}>
                  {item.icon}
                </span>
                {isExpanded && (
                  <span className="flex-1 text-left text-sm font-medium truncate">{item.label}</span>
                )}
              </button>
              {!isExpanded && <Tooltip label={item.label} />}
            </div>
          );
        })}
      </nav>

      {/* ── Footer ───────────────────────────────────── */}
      <div className="px-2 pt-2 pb-3 shrink-0" style={{ borderTop: '1px solid var(--theme-border)' }}>

        {/* User info (expanded only) */}
        {isExpanded && user && (
          <div className="flex items-center gap-2 px-2 py-2 mb-1">
            <UserAvatar name={user.name} avatar={(user as any).avatar} size="sm" />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium truncate" style={{ color: 'var(--theme-text-primary)' }}>
                {user.name}
              </p>
              <p className="text-xs truncate" style={{ color: 'var(--theme-text-dim)', fontSize: '11px' }}>
                {user.role}
              </p>
            </div>
          </div>
        )}

        {/* Settings */}
        <div className="relative group/nav">
          <button
            onClick={() => navigate('/profile')}
            className={itemCls(isActive('/profile'))}
            style={itemStyle(isActive('/profile'))}
            onMouseEnter={e => onEnter(e, isActive('/profile'))}
            onMouseLeave={e => onLeave(e, isActive('/profile'))}
          >
            <span className="shrink-0 flex items-center" style={{ width: 16 }}>
              <GearSix size={16} />
            </span>
            {isExpanded && <span className="flex-1 text-left text-sm font-medium truncate">Settings</span>}
          </button>
          {!isExpanded && <Tooltip label="Settings" />}
        </div>
      </div>
    </aside>
  );
};

export default NewSidebar;
