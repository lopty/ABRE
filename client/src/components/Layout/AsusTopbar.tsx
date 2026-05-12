import { useState, useEffect } from 'react';
import { Search, Sun, Moon, Menu } from 'lucide-react';
import { useLocation, Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';

const DRAWER_OPEN_WIDTH = 240;
const DRAWER_CLOSE_WIDTH = 64;

const AsusTopbar = () => {
  const [open, setOpen] = useState(() => {
    const saved = localStorage.getItem('sidebarOpen');
    return saved !== null ? saved === 'true' : true;
  });
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const location = useLocation();
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();

  useEffect(() => {
    const handleSidebarToggle = (event: Event) => {
      const customEvent = event as CustomEvent<{ open: boolean }>;
      setOpen(customEvent.detail.open);
    };

    window.addEventListener('sidebarToggle', handleSidebarToggle);
    return () => window.removeEventListener('sidebarToggle', handleSidebarToggle);
  }, []);

  const handleToggleSidebar = () => {
    const newState = !open;
    setOpen(newState);
    localStorage.setItem('sidebarOpen', String(newState));
    window.dispatchEvent(new CustomEvent('sidebarToggle', { detail: { open: newState } }));
    document.documentElement.style.setProperty('--sidebar-width', newState ? `${DRAWER_OPEN_WIDTH}px` : `${DRAWER_CLOSE_WIDTH}px`);
  };

  const handleLogout = () => {
    logout();
    window.location.href = '/login';
  };

  const getInitials = (name?: string) => {
    if (!name) return 'U';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  return (
    <div
      className="fixed top-0 z-[900] transition-all duration-300 ease-in-out"
      style={{
        left: 0,
        marginLeft: open ? `${DRAWER_OPEN_WIDTH}px` : `${DRAWER_CLOSE_WIDTH}px`,
        width: open ? `calc(100% - ${DRAWER_OPEN_WIDTH}px)` : `calc(100% - ${DRAWER_CLOSE_WIDTH}px)`,
        height: '64px',
        backgroundColor: '#0F0F0F',
        borderBottom: '1px solid #2E2E2E',
      }}
    >
      <div className="flex items-center justify-between h-full px-6">
        {/* Left section - Toggle + Search */}
        <div className="flex items-center gap-4 flex-1">
          <button
            onClick={handleToggleSidebar}
            className="p-2 hover:bg-[#1A1A1A] rounded transition-colors"
            data-testid="sidebar-toggle"
          >
            <Menu className="w-5 h-5 text-[#A0A0A0]" />
          </button>

          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#707070]" />
            <input
              type="text"
              placeholder="Search..."
              className="w-full bg-[#1A1A1A] text-white text-sm pl-10 pr-4 py-2 rounded border border-[#2E2E2E] focus:outline-none focus:border-purple-400 transition-colors"
              data-testid="search-input"
            />
          </div>
        </div>

        {/* Right section - Actions & Profile */}
        <div className="flex items-center gap-3">
          {/* Theme Toggle */}
          <button
            onClick={toggleTheme}
            className="p-2 hover:bg-[#1A1A1A] rounded transition-colors"
            data-testid="theme-toggle"
          >
            {isDark ? (
              <Sun className="w-5 h-5 text-[#A0A0A0]" />
            ) : (
              <Moon className="w-5 h-5 text-[#A0A0A0]" />
            )}
          </button>

          {/* Quick Settings */}
          <Link
            to="/organization"
            className="p-2 hover:bg-[#1A1A1A] rounded transition-colors"
            data-testid="settings-link"
          >
            <svg className="w-5 h-5 text-[#A0A0A0]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </Link>

          {/* User Profile */}
          <div className="relative">
            <button
              onClick={() => setDropdownOpen(!dropdownOpen)}
              className="flex items-center gap-2 p-1.5 hover:bg-[#1A1A1A] rounded transition-colors"
              data-testid="user-menu-button"
            >
              {user?.avatar ? (
                <img
                  src={user.avatar}
                  alt="Profile"
                  className="w-8 h-8 rounded-full object-cover"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-purple-600 flex items-center justify-center">
                  <span className="text-white text-xs font-semibold">
                    {getInitials(user?.name)}
                  </span>
                </div>
              )}
              <span className="text-sm text-white hidden lg:block">{user?.name}</span>
            </button>

            {/* Dropdown */}
            {dropdownOpen && (
              <div
                className="absolute right-0 mt-2 w-56 bg-[#1A1A1A] border border-[#2E2E2E] rounded shadow-lg overflow-hidden"
                style={{ zIndex: 1000 }}
              >
                <div className="px-4 py-3 border-b border-[#2E2E2E]">
                  <p className="text-sm font-medium text-white">{user?.name}</p>
                  <p className="text-xs text-[#707070]">{user?.email}</p>
                </div>
                <Link
                  to="/profile"
                  onClick={() => setDropdownOpen(false)}
                  className="block px-4 py-2 text-sm text-[#A0A0A0] hover:bg-[#242424] hover:text-white transition-colors"
                  data-testid="profile-link"
                >
                  Profile Settings
                </Link>
                <Link
                  to="/organization"
                  onClick={() => setDropdownOpen(false)}
                  className="block px-4 py-2 text-sm text-[#A0A0A0] hover:bg-[#242424] hover:text-white transition-colors"
                >
                  Organization
                </Link>
                <button
                  onClick={handleLogout}
                  className="w-full text-left px-4 py-2 text-sm text-red-400 hover:bg-[#242424] transition-colors"
                  data-testid="logout-button"
                >
                  Logout
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Click outside to close dropdown */}
      {dropdownOpen && (
        <div
          className="fixed inset-0 z-[-1]"
          onClick={() => setDropdownOpen(false)}
        />
      )}
    </div>
  );
};

export default AsusTopbar;
