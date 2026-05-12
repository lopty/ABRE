import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { 
  Plus, 
  MessageSquare, 
  Calendar, 
  Users, 
  FileText, 
  Settings,
  X,
  ChevronUp,
  Zap,
  Target,
  UserPlus
} from 'lucide-react';
import { Link } from 'react-router-dom';

interface QuickAction {
  id: string;
  label: string;
  icon: React.ComponentType<any>;
  href?: string;
  onClick?: () => void;
  color: string;
  description: string;
  roles?: string[];
}

const QuickActionMenu: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const { user } = useAuth();
  const menuRef = useRef<HTMLDivElement>(null);

  const quickActions: QuickAction[] = [
    {
      id: 'create-task',
      label: 'New Task',
      icon: Target,
      href: '/tasks',
      color: 'from-blue-500 to-blue-600',
      description: 'Create a new task',
      roles: ['Admin', 'Branch Manager', 'Coordinator']
    },
    {
      id: 'send-message',
      label: 'Send Message',
      icon: MessageSquare,
      href: '/messages',
      color: 'from-green-500 to-green-600',
      description: 'Start a conversation'
    },
    {
      id: 'schedule-meeting',
      label: 'Schedule Meeting',
      icon: Calendar,
      href: '/calendar',
      color: 'from-purple-500 to-purple-600',
      description: 'Schedule a team meeting',
      roles: ['Admin', 'Branch Manager', 'Coordinator']
    },
    {
      id: 'invite-user',
      label: 'Invite User',
      icon: UserPlus,
      href: '/users',
      color: 'from-orange-500 to-orange-600',
      description: 'Invite a new team member',
      roles: ['Admin', 'Branch Manager']
    },
    {
      id: 'view-analytics',
      label: 'Analytics',
      icon: FileText,
      href: '/analytics',
      color: 'from-indigo-500 to-indigo-600',
      description: 'View performance analytics',
      roles: ['Admin', 'Branch Manager', 'Coordinator']
    },
    {
      id: 'organization-settings',
      label: 'Settings',
      icon: Settings,
      href: '/organization-settings',
      color: 'from-gray-500 to-gray-600',
      description: 'Organization settings',
      roles: ['Admin']
    }
  ];

  // Filter actions based on user role
  const availableActions = quickActions.filter(action => {
    if (!action.roles) return true;
    return action.roles.includes(user?.role || '');
  });

  const toggleMenu = () => {
    if (isOpen) {
      setIsAnimating(true);
      setTimeout(() => {
        setIsOpen(false);
        setIsAnimating(false);
      }, 200);
    } else {
      setIsOpen(true);
    }
  };

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        if (isOpen) {
          toggleMenu();
        }
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  // Close menu on escape key
  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isOpen) {
        toggleMenu();
      }
    };

    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isOpen]);

  return (
    <div 
      ref={menuRef}
      className="hidden md:block fixed bottom-6 right-6 z-50"
    >
      {/* Action Items */}
      {(isOpen || isAnimating) && (
        <div className="mb-4 space-y-3">
          {availableActions.map((action, index) => (
            <div
              key={action.id}
              className={`transform transition-all duration-300 ${
                isOpen 
                  ? 'translate-y-0 opacity-100 scale-100' 
                  : 'translate-y-4 opacity-0 scale-95'
              }`}
              style={{ 
                transitionDelay: isOpen ? `${index * 50}ms` : `${(availableActions.length - index - 1) * 50}ms` 
              }}
            >
              {action.href ? (
                <Link to={action.href}>
                  <button
                    onClick={() => toggleMenu()}
                    className={`group flex items-center gap-3 bg-gradient-to-r ${action.color} hover:shadow-lg text-white px-4 py-3 rounded-full transition-all duration-200 hover:scale-105 card-flat border-0`}
                  >
                    <action.icon className="w-5 h-5" />
                    <span className="font-medium whitespace-nowrap">{action.label}</span>
                  </button>
                </Link>
              ) : (
                <button
                  onClick={() => {
                    action.onClick?.();
                    toggleMenu();
                  }}
                  className={`group flex items-center gap-3 bg-gradient-to-r ${action.color} hover:shadow-lg text-white px-4 py-3 rounded-full transition-all duration-200 hover:scale-105 card-flat border-0`}
                >
                  <action.icon className="w-5 h-5" />
                  <span className="font-medium whitespace-nowrap">{action.label}</span>
                </button>
              )}
              

            </div>
          ))}
        </div>
      )}

      {/* Main FAB Button */}
      <button
        onClick={toggleMenu}
        className={`group w-14 h-14 bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white rounded-full shadow-lg hover:shadow-xl transition-all duration-300 flex items-center justify-center transform hover:scale-110 ${
          isOpen ? 'rotate-45' : 'rotate-0'
        }`}
        title="Quick Actions"
        aria-label="Quick Actions Menu"
      >
        {isOpen ? (
          <X className="w-6 h-6" />
        ) : (
          <Plus className="w-6 h-6" />
        )}
      </button>

      {/* Background Overlay */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-20 backdrop-blur-sm -z-10 transition-opacity duration-300"
          onClick={toggleMenu}
        />
      )}
    </div>
  );
};

export default QuickActionMenu;