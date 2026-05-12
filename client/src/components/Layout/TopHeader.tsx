import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, Settings } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { UserAvatar } from '../UserAvatar';
import CurrencySelector from '../CurrencySelector';

const TopHeader: React.FC = () => {
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="top-header fixed top-0 z-[200] h-14 w-full bg-background border-b border-border transition-all duration-300 overflow-visible" style={{ left: 'var(--sidebar-width, 256px)', width: 'calc(100% - var(--sidebar-width, 256px))', boxSizing: 'border-box' }}>
      <div className="flex items-center justify-between h-full px-4">
        {/* Left side - Empty space */}
        <div className="flex-1"></div>
        
        {/* Right side - Actions and Profile */}
        <div className="flex items-center gap-3">
          {/* Currency Selector */}
          <div className="hidden sm:block relative" style={{zIndex: 10001, minWidth: '180px'}}>
            <CurrencySelector dropdownDirection="down" showLabel={false} />
          </div>

          {/* Settings */}
          <button className="p-2 text-muted-foreground hover:text-foreground hover:bg-accent rounded-md transition-colors">
            <Settings className="h-4 w-4" />
          </button>
          
          {/* Profile */}
          <div className="relative">
            <button
              onClick={() => setShowProfileMenu(!showProfileMenu)}
              className="flex items-center gap-2 p-1 hover:bg-accent rounded-md transition-colors"
            >
              <UserAvatar user={user} size="sm" />
              <div className="hidden sm:block text-left">
                <div className="text-sm font-medium text-foreground">
                  {user?.name}
                </div>
                <div className="text-xs text-muted-foreground">
                  {user?.role}
                </div>
              </div>
            </button>

            {/* Profile Menu */}
            {showProfileMenu && (
              <>
                {/* Backdrop */}
                <div 
                  className="fixed inset-0 z-10" 
                  onClick={() => setShowProfileMenu(false)}
                />
                
                {/* Menu */}
                <div className="absolute top-full right-0 mt-2 bg-background rounded-lg shadow-lg border border-border py-2 min-w-[200px] z-20">
                  <Link
                    to="/profile"
                    className="flex items-center gap-2 px-4 py-2 text-sm text-foreground hover:bg-accent"
                    onClick={() => setShowProfileMenu(false)}
                  >
                    Profile Settings
                  </Link>
                  <hr className="my-1 border-border" />
                  <button
                    onClick={handleLogout}
                    className="flex items-center gap-2 w-full px-4 py-2 text-sm text-red-500 hover:bg-red-500/10 hover:text-red-600"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign out
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

export default TopHeader;