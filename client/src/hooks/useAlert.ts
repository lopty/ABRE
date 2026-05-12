import { useState, useCallback } from 'react';
import { AlertType } from '../components/ui/ModernAlert';

interface Alert {
  id: string;
  type: AlertType;
  title: string;
  message: string;
}

export const useAlert = () => {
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

  return {
    alerts,
    showAlert,
    hideAlert,
    clearAllAlerts,
    showSuccess,
    showError,
    showWarning,
    showInfo
  };
};