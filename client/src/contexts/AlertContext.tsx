import React, { createContext, useContext, useState, useCallback } from 'react';
import { ModernAlert, AlertType } from '../components/ui/ModernAlert';

interface Alert {
  id: string;
  type: AlertType;
  title: string;
  message: string;
}

interface AlertContextType {
  showAlert: (type: AlertType, title: string, message: string) => string;
  hideAlert: (id: string) => void;
  clearAllAlerts: () => void;
  showSuccess: (title: string, message: string) => string;
  showError: (title: string, message: string) => string;
  showWarning: (title: string, message: string) => string;
  showInfo: (title: string, message: string) => string;
}

const AlertContext = createContext<AlertContextType | undefined>(undefined);

export const AlertProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [alerts, setAlerts] = useState<Alert[]>([]);

  const showAlert = useCallback((type: AlertType, title: string, message: string) => {
    const id = Math.random().toString(36).substr(2, 9);
    const newAlert = { id, type, title, message };
    
    setAlerts(prev => [...prev, newAlert]);
    
    return id;
  }, []);

  const hideAlert = useCallback((id: string) => {
    setAlerts(prev => prev.filter(alert => alert.id !== id));
  }, []);

  const clearAllAlerts = useCallback(() => {
    setAlerts([]);
  }, []);

  // Convenience methods
  const showSuccess = useCallback((title: string, message: string) => 
    showAlert('success', title, message), [showAlert]);
  
  const showError = useCallback((title: string, message: string) => 
    showAlert('error', title, message), [showAlert]);
  
  const showWarning = useCallback((title: string, message: string) => 
    showAlert('warning', title, message), [showAlert]);
  
  const showInfo = useCallback((title: string, message: string) => 
    showAlert('info', title, message), [showAlert]);

  return (
    <AlertContext.Provider value={{
      showAlert,
      hideAlert,
      clearAllAlerts,
      showSuccess,
      showError,
      showWarning,
      showInfo
    }}>
      {children}
      
      {/* Render alerts */}
      {alerts.map((alert) => (
        <ModernAlert
          key={alert.id}
          type={alert.type}
          title={alert.title}
          message={alert.message}
          isVisible={true}
          onClose={() => hideAlert(alert.id)}
        />
      ))}
    </AlertContext.Provider>
  );
};

export const useAlert = () => {
  const context = useContext(AlertContext);
  if (context === undefined) {
    throw new Error('useAlert must be used within an AlertProvider');
  }
  return context;
};