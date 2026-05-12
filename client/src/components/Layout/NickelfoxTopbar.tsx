import { useState, useEffect } from 'react';
import { Search, ChevronDown, Sun, Moon, Calendar } from 'lucide-react';
import { useLocation, Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useCurrency, SUPPORTED_CURRENCIES } from '@/contexts/CurrencyContext';
import { Icon } from '@iconify/react';

const DRAWER_WIDTH = 250;

const TIME_FILTERS = [
  { label: 'Today', value: 'today' },
  { label: 'Yesterday', value: 'yesterday' },
  { label: 'This Week', value: 'thisWeek' },
  { label: 'Last Week', value: 'lastWeek' },
  { label: 'This Month', value: 'thisMonth' },
  { label: 'Last Month', value: 'lastMonth' },
  { label: 'This Year', value: 'thisYear' },
  { label: 'Last Year', value: 'lastYear' },
  { label: 'Last 30 Days', value: '30' },
  { label: 'Last 90 Days', value: '90' },
  { label: 'All Time', value: 'all' },
  { label: 'Custom Range', value: 'custom' },
];

const NickelfoxTopbar = () => {
  const [open, setOpen] = useState(() => {
    const saved = localStorage.getItem('sidebarOpen');
    return saved !== null ? saved === 'true' : true;
  });
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [currencyDropdownOpen, setCurrencyDropdownOpen] = useState(false);
  const [timeFilterOpen, setTimeFilterOpen] = useState(false);
  const [customRangeOpen, setCustomRangeOpen] = useState(false);
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [timeFilter, setTimeFilter] = useState(() => {
    return localStorage.getItem('timeFilter') || 'all';
  });
  const location = useLocation();
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { currentCurrency, setCurrency } = useCurrency();

  useEffect(() => {
    const handleSidebarToggle = (event: Event) => {
      const customEvent = event as CustomEvent<{ open: boolean }>;
      setOpen(customEvent.detail.open);
    };

    window.addEventListener('sidebarToggle', handleSidebarToggle);
    return () => window.removeEventListener('sidebarToggle', handleSidebarToggle);
  }, []);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent('timeFilterChange', { 
      detail: { 
        timeFilter,
        customStartDate: timeFilter === 'custom' ? customStartDate : null,
        customEndDate: timeFilter === 'custom' ? customEndDate : null
      } 
    }));
  }, [timeFilter, customStartDate, customEndDate]);

  const handleCustomRangeApply = () => {
    if (customStartDate && customEndDate) {
      setTimeFilter('custom');
      localStorage.setItem('timeFilter', 'custom');
      localStorage.setItem('customStartDate', customStartDate);
      localStorage.setItem('customEndDate', customEndDate);
      setCustomRangeOpen(false);
      setTimeFilterOpen(false);
    }
  };

  useEffect(() => {
    const handleUserUpdate = () => {
      setDropdownOpen(false);
    };

    window.addEventListener('userUpdated', handleUserUpdate);
    return () => window.removeEventListener('userUpdated', handleUserUpdate);
  }, []);

  const handleLogout = () => {
    logout();
    window.location.href = '/login';
  };

  const getInitials = (name?: string) => {
    if (!name) return 'U';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  const selectedCurrency = SUPPORTED_CURRENCIES.find(c => c.code === currentCurrency);
  const selectedTimeFilter = TIME_FILTERS.find(t => t.value === timeFilter);

  return (
    <div
      className="hidden sm:block fixed top-0 transition-all duration-300 ease-in-out elegant-topbar bg-zinc-950 border-b border-zinc-800/50"
      style={{
        left: open ? DRAWER_WIDTH : 60,
        width: open ? `calc(100% - ${DRAWER_WIDTH}px)` : 'calc(100% - 60px)',
        height: '60px',
        zIndex: 1100,
      }}
      data-testid="topbar"
    >
      <div className="flex items-center justify-between h-full px-6">
        {/* Left section - Toggle only */}
        <div className="flex items-center gap-4">
          <button
            onClick={() => {
              const newOpen = !open;
              setOpen(newOpen);
              localStorage.setItem('sidebarOpen', newOpen.toString());
              window.dispatchEvent(new CustomEvent('sidebarToggle', { detail: { open: newOpen } }));
            }}
            className="p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition-colors"
            data-testid="sidebar-toggle"
          >
            <Icon 
              icon={open ? 'ri:menu-fold-line' : 'ri:menu-unfold-line'} 
              width={22} 
              height={22}
              className="text-zinc-600 dark:text-zinc-400"
            />
          </button>
        </div>

        {/* Right section - Time Filter + Currency + Theme Toggle + User */}
        <div className="flex items-center gap-3">
          {/* Time Filter */}
          <div className="relative">
            <button
              onClick={() => setTimeFilterOpen(!timeFilterOpen)}
              className="flex items-center gap-2 px-3 py-2 bg-zinc-800/50 border border-zinc-700/50 rounded-lg text-zinc-700 dark:text-zinc-300 text-sm font-medium hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors"
              data-testid="time-filter-selector"
            >
              <Calendar size={16} className="text-indigo-600 dark:text-indigo-400" />
              <span className="text-xs">{selectedTimeFilter?.label}</span>
              <ChevronDown size={14} className="text-zinc-500" />
            </button>

            {timeFilterOpen && (
              <>
                <div 
                  className="fixed inset-0 z-[9998]"
                  onClick={() => setTimeFilterOpen(false)}
                />
                <div className="absolute top-full right-0 mt-2 w-44 bg-zinc-900 border border-zinc-700/50 rounded-lg shadow-lg z-[9999] overflow-hidden">
                  {TIME_FILTERS.map((filter) => (
                    <button
                      key={filter.value}
                      onClick={() => {
                        if (filter.value === 'custom') {
                          setCustomRangeOpen(true);
                        } else {
                          setTimeFilter(filter.value);
                          localStorage.setItem('timeFilter', filter.value);
                          setTimeFilterOpen(false);
                        }
                      }}
                      className={`w-full px-4 py-2.5 text-left text-sm text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors ${
                        timeFilter === filter.value ? 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400' : ''
                      }`}
                    >
                      {filter.label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Custom Date Range Modal */}
          {customRangeOpen && (
            <>
              <div 
                className="fixed inset-0 z-[9998] bg-black/50"
                onClick={() => setCustomRangeOpen(false)}
              />
              <div className="fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-[9999] bg-zinc-900 border border-zinc-700/50 rounded-2xl shadow-lg p-6 w-96">
                <h3 className="text-white text-lg font-semibold mb-4 font-outfit">Select Custom Date Range</h3>
                <div className="space-y-4">
                  <div>
                    <label className="block text-zinc-600 dark:text-zinc-400 text-sm mb-2">Start Date</label>
                    <input
                      type="date"
                      value={customStartDate}
                      onChange={(e) => setCustomStartDate(e.target.value)}
                      className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-600 dark:text-zinc-400 text-sm mb-2">End Date</label>
                    <input
                      type="date"
                      value={customEndDate}
                      onChange={(e) => setCustomEndDate(e.target.value)}
                      className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-white"
                    />
                  </div>
                  <div className="flex gap-3">
                    <button
                      onClick={handleCustomRangeApply}
                      disabled={!customStartDate || !customEndDate}
                      className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Apply
                    </button>
                    <button
                      onClick={() => setCustomRangeOpen(false)}
                      className="flex-1 px-4 py-2 bg-zinc-800 text-zinc-700 dark:text-zinc-300 rounded-lg hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Currency Selector */}
          <div className="relative">
            <button
              onClick={() => setCurrencyDropdownOpen(!currencyDropdownOpen)}
              className="flex items-center gap-2 px-3 py-2 bg-zinc-800/50 border border-zinc-700/50 rounded-lg text-zinc-700 dark:text-zinc-300 text-sm font-medium hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors"
              data-testid="currency-selector"
            >
              <span>{SUPPORTED_CURRENCIES.find(c => c.code === currentCurrency)?.symbol || '$'}</span>
              <span className="text-xs">{currentCurrency}</span>
              <ChevronDown size={14} className="text-zinc-500" />
            </button>

            {currencyDropdownOpen && (
              <>
                <div 
                  className="fixed inset-0 z-[9998]"
                  onClick={() => setCurrencyDropdownOpen(false)}
                />
                <div className="absolute top-full right-0 mt-2 w-60 max-h-80 bg-zinc-900 border border-zinc-700/50 rounded-lg shadow-lg z-[9999] overflow-hidden">
                  <div className="max-h-80 overflow-y-auto elegant-scrollbar">
                    {SUPPORTED_CURRENCIES.map((currency) => (
                      <button
                        key={currency.code}
                        onClick={async () => {
                          setCurrencyDropdownOpen(false);
                          await setCurrency(currency.code);
                        }}
                        className={`w-full px-4 py-3 text-left text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors flex items-center gap-3 ${
                          currentCurrency === currency.code ? 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400' : ''
                        }`}
                      >
                        <span className="text-base w-6">{currency.symbol}</span>
                        <div>
                          <div className="font-semibold text-sm">{currency.code}</div>
                          <div className="text-xs text-zinc-500 dark:text-zinc-400">{currency.name}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Theme Toggle */}
          <button
            onClick={toggleTheme}
            className="w-10 h-10 flex items-center justify-center hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition-colors"
            data-testid="theme-toggle"
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {isDark ? <Sun size={20} className="text-indigo-400" /> : <Moon size={20} className="text-indigo-600 dark:text-indigo-400" />}
          </button>

          {/* User Dropdown */}
          <div className="relative">
            <button
              onClick={() => setDropdownOpen(!dropdownOpen)}
              className="flex items-center gap-3 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg px-2 py-1 transition-colors"
              data-testid="user-menu"
            >
              <div className="w-9 h-9 rounded-full bg-indigo-600 flex items-center justify-center text-white text-sm font-semibold overflow-hidden">
                {user?.avatar ? (
                  <img
                    src={user.avatar}
                    alt={user.name || 'User'}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      const target = e.target as HTMLImageElement;
                      target.style.display = 'none';
                      if (target.parentElement) {
                        target.parentElement.style.backgroundColor = '#4f46e5';
                        target.parentElement.innerHTML = getInitials(user?.name);
                      }
                    }}
                  />
                ) : (
                  getInitials(user?.name)
                )}
              </div>
              <div className="text-left">
                <div className="text-white text-sm font-semibold leading-tight">
                  {user?.name || 'User'}
                </div>
                <div className="text-zinc-500 dark:text-zinc-400 text-xs leading-tight">
                  {user?.role || 'Admin'}
                </div>
              </div>
              <ChevronDown size={16} className="text-zinc-500" />
            </button>

            {dropdownOpen && (
              <div className="absolute top-full right-0 mt-2 w-48 bg-zinc-900 border border-zinc-700/50 rounded-lg shadow-lg z-50 py-2">
                <Link
                  to="/profile"
                  onClick={() => setDropdownOpen(false)}
                  className="block px-4 py-2.5 text-zinc-700 dark:text-zinc-300 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors no-underline"
                >
                  Profile
                </Link>
                <Link
                  to="/settings"
                  onClick={() => setDropdownOpen(false)}
                  className="block px-4 py-2.5 text-zinc-700 dark:text-zinc-300 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors no-underline"
                >
                  Settings
                </Link>
                <div className="h-px bg-zinc-200 dark:bg-zinc-700/50 my-2" />
                <button
                  onClick={() => { setDropdownOpen(false); handleLogout(); }}
                  className="w-full px-4 py-2.5 text-left text-red-600 dark:text-red-400 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                >
                  Logout
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default NickelfoxTopbar;
