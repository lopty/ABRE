import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Icon } from '@iconify/react';
import { useAuth } from '@/contexts/AuthContext';
import { ChevronDown, ChevronRight } from 'lucide-react';

const DRAWER_OPEN_WIDTH = 240;
const DRAWER_CLOSE_WIDTH = 64;

interface NavItem {
  id: string;
  path: string;
  title: string;
  icon: string;
  subitems?: NavItem[];
}

const AsusSidebar = () => {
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
    };

    window.addEventListener('sidebarToggle', handleSidebarToggle);
    return () => window.removeEventListener('sidebarToggle', handleSidebarToggle);
  }, []);

  const toggleSection = (id: string) => {
    setExpandedSections(prev => ({ ...prev, [id]: !prev[id] }));
  };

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
        { id: 'tasks-leads', path: '/leads', title: 'Leads', icon: 'mdi:target' },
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
        icon: 'lucide:line-chart',
        subitems: [
          { id: 'analytics-overview', path: '/analytics', title: 'Overview', icon: 'lucide:line-chart' },
          { id: 'analytics-reports', path: '/reports', title: 'Reports', icon: 'bi:file-earmark-text' },
        ],
      });
    }

    if (role === 'Admin') {
      items.push(
        { id: 'messaging', path: '/messages', title: 'Messaging', icon: 'mingcute:inbox-fill' },
        { id: 'organization', path: '/organization', title: 'Organization', icon: 'mingcute:building-2-fill' }
      );
    }

    return items;
  };

  const navItems = getNavigationItems();
  const isActive = (path: string) => location.pathname === path || location.pathname.startsWith(path + '/');

  return (
    <div
      className="fixed top-0 left-0 h-screen transition-all duration-300 ease-in-out z-[1000]"
      style={{
        width: open ? `${DRAWER_OPEN_WIDTH}px` : `${DRAWER_CLOSE_WIDTH}px`,
        backgroundColor: '#0F0F0F',
        borderRight: '1px solid #2E2E2E',
      }}
    >
      {/* Logo */}
      <div className="h-16 flex items-center justify-center border-b border-[#2E2E2E]">
        <Link to="/dashboard" className="flex items-center gap-2">
          {open ? (
            <span className="text-white font-semibold text-lg">Team-IT</span>
          ) : (
            <span className="text-purple-400 font-bold text-xl">T</span>
          )}
        </Link>
      </div>

      {/* Navigation */}
      <div className="flex flex-col py-4 overflow-y-auto h-[calc(100vh-64px)] custom-scrollbar">
        {navItems.map((item) => {
          const active = isActive(item.path);
          const expanded = expandedSections[item.id];
          const hasSubitems = item.subitems && item.subitems.length > 0;

          return (
            <div key={item.id}>
              {/* Main item */}
              {hasSubitems ? (
                <button
                  onClick={() => toggleSection(item.id)}
                  className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-[#1A1A1A] transition-colors group"
                  style={{
                    backgroundColor: active ? '#1A1A1A' : 'transparent',
                    borderLeft: active ? '3px solid #A855F7' : '3px solid transparent',
                  }}
                  data-testid={`nav-item-${item.id}`}
                >
                  <div className="flex items-center gap-3">
                    <Icon 
                      icon={item.icon} 
                      className={`text-lg ${active ? 'text-purple-400' : 'text-[#A0A0A0]'} group-hover:text-purple-400`}
                    />
                    {open && (
                      <span className={`text-sm font-medium ${active ? 'text-white' : 'text-[#A0A0A0]'} group-hover:text-white`}>
                        {item.title}
                      </span>
                    )}
                  </div>
                  {open && (
                    expanded ? (
                      <ChevronDown className="w-4 h-4 text-[#A0A0A0]" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-[#A0A0A0]" />
                    )
                  )}
                </button>
              ) : (
                <Link
                  to={item.path}
                  className="flex items-center gap-3 px-4 py-2.5 hover:bg-[#1A1A1A] transition-colors group"
                  style={{
                    backgroundColor: active ? '#1A1A1A' : 'transparent',
                    borderLeft: active ? '3px solid #A855F7' : '3px solid transparent',
                  }}
                  data-testid={`nav-item-${item.id}`}
                >
                  <Icon 
                    icon={item.icon} 
                    className={`text-lg ${active ? 'text-purple-400' : 'text-[#A0A0A0]'} group-hover:text-purple-400`}
                  />
                  {open && (
                    <span className={`text-sm font-medium ${active ? 'text-white' : 'text-[#A0A0A0]'} group-hover:text-white`}>
                      {item.title}
                    </span>
                  )}
                </Link>
              )}

              {/* Subitems */}
              {hasSubitems && expanded && open && (
                <div className="pl-4 bg-[#0A0A0A]">
                  {item.subitems!.map((subitem) => {
                    const subActive = isActive(subitem.path);
                    return (
                      <Link
                        key={subitem.id}
                        to={subitem.path}
                        className="flex items-center gap-3 px-4 py-2 hover:bg-[#1A1A1A] transition-colors group"
                        style={{
                          backgroundColor: subActive ? '#1A1A1A' : 'transparent',
                        }}
                        data-testid={`nav-item-${subitem.id}`}
                      >
                        <Icon 
                          icon={subitem.icon} 
                          className={`text-base ${subActive ? 'text-purple-400' : 'text-[#707070]'} group-hover:text-purple-400`}
                        />
                        <span className={`text-xs ${subActive ? 'text-white' : 'text-[#707070]'} group-hover:text-white`}>
                          {subitem.title}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: #0F0F0F;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #2E2E2E;
          border-radius: 2px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #3E3E3E;
        }
      `}</style>
    </div>
  );
};

export default AsusSidebar;
