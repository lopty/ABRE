import { useState, useEffect, useCallback } from 'react';
import { getAddonSetting, updateAddonSetting } from '@/lib/addonPersistence';

/**
 * React hook for persistent addon settings
 * Ensures settings survive page reloads and user sessions
 */
export const useAddonPersistence = (addonKey: string) => {
  const [settings, setSettings] = useState(() => getAddonSetting(addonKey));

  useEffect(() => {
    const handleSettingsChange = (event: CustomEvent) => {
      if (event.detail.addonKey === addonKey) {
        setSettings({
          enabled: event.detail.enabled,
          settings: event.detail.settings
        });
      }
    };

    window.addEventListener('addonSettingsChanged', handleSettingsChange as EventListener);
    
    // Load initial settings
    const initialSettings = getAddonSetting(addonKey);
    setSettings(initialSettings);
    
    return () => {
      window.removeEventListener('addonSettingsChanged', handleSettingsChange as EventListener);
    };
  }, [addonKey]);

  const updateSettings = useCallback((enabled: boolean, newSettings: Record<string, any> = {}) => {
    updateAddonSetting(addonKey, enabled, newSettings);
  }, [addonKey]);

  return { 
    enabled: settings.enabled,
    settings: settings.settings,
    updateSettings 
  };
};

// Export individual functions for direct usage
export { 
  getAddonSetting, 
  updateAddonSetting, 
  isAddonEnabled,
  loadAddonSettings,
  saveAddonSettings 
} from '@/lib/addonPersistence';