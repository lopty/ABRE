import React from 'react';
import { X, AlertTriangle, CheckCircle, Info, AlertCircle } from 'lucide-react';

export type AlertType = 'success' | 'error' | 'warning' | 'info';

interface ModernAlertProps {
  type: AlertType;
  title: string;
  message: string;
  isVisible: boolean;
  onClose: () => void;
  autoClose?: boolean;
  autoCloseDelay?: number;
}

const alertConfig = {
  success: {
    icon: CheckCircle,
    bgColor: 'bg-green-900/20',
    borderColor: 'border-green-800',
    iconColor: 'text-green-500 dark:text-green-400',
    titleColor: 'text-green-200',
    messageColor: 'text-green-700 dark:text-green-300'
  },
  error: {
    icon: AlertTriangle,
    bgColor: 'bg-red-900/20',
    borderColor: 'border-red-800',
    iconColor: 'text-red-500 dark:text-red-400',
    titleColor: 'text-red-200',
    messageColor: 'text-red-700 dark:text-red-300'
  },
  warning: {
    icon: AlertCircle,
    bgColor: 'bg-amber-900/20',
    borderColor: 'border-amber-200 dark:border-amber-800',
    iconColor: 'text-amber-500 dark:text-amber-400',
    titleColor: 'text-amber-800 dark:text-amber-200',
    messageColor: 'text-amber-700 dark:text-amber-300'
  },
  info: {
    icon: Info,
    bgColor: 'bg-blue-900/20',
    borderColor: 'border-blue-800',
    iconColor: 'text-blue-500 dark:text-blue-400',
    titleColor: 'text-blue-200',
    messageColor: 'text-blue-700 dark:text-blue-300'
  }
};

export const ModernAlert: React.FC<ModernAlertProps> = ({
  type,
  title,
  message,
  isVisible,
  onClose,
  autoClose = true,
  autoCloseDelay = 5000
}) => {
  const config = alertConfig[type];
  const Icon = config.icon;

  React.useEffect(() => {
    if (autoClose && isVisible) {
      const timer = setTimeout(onClose, autoCloseDelay);
      return () => clearTimeout(timer);
    }
  }, [isVisible, autoClose, autoCloseDelay, onClose]);

  if (!isVisible) return null;

  return (
    <div className="fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-[9998] max-w-md w-full mx-4">
      <div className={`${config.bgColor} ${config.borderColor} border rounded-xl shadow-lg backdrop-blur-sm transform transition-all duration-300 ease-out`}>
        <div className="p-4">
          <div className="flex items-start gap-3">
            <div className={`${config.iconColor} mt-0.5`}>
              <Icon className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className={`${config.titleColor} font-semibold text-sm mb-1`}>
                {title}
              </h3>
              <p className={`${config.messageColor} text-sm`}>
                {message}
              </p>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-300 transition-colors ml-2"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        
        {/* Progress bar for auto-close */}
        {autoClose && (
          <div className="h-1 bg-gray-700 dark:bg-gray-700 overflow-hidden rounded-b-xl">
            <div 
              className="h-full bg-current opacity-30 animate-pulse"
              style={{
                animation: `shrink ${autoCloseDelay}ms linear forwards`
              }}
            />
          </div>
        )}
      </div>
      

    </div>
  );
};