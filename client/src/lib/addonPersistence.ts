/**
 * Global Addon Settings Persistence System
 * Ensures addon settings persist across sessions and page reloads
 */

export interface AddonSettings {
  [addonKey: string]: {
    enabled: boolean;
    settings: Record<string, any>;
    lastUpdated: string;
  };
}

const ADDON_SETTINGS_KEY = 'team-it-addon-settings';

// Load all addon settings
export const loadAddonSettings = (): AddonSettings => {
  try {
    const stored = localStorage.getItem(ADDON_SETTINGS_KEY);
    return stored ? JSON.parse(stored) : {};
  } catch (error) {
    console.error('Failed to load addon settings:', error);
    return {};
  }
};

// Save addon settings
export const saveAddonSettings = (settings: AddonSettings): void => {
  try {
    localStorage.setItem(ADDON_SETTINGS_KEY, JSON.stringify(settings));
  } catch (error) {
    console.error('Failed to save addon settings:', error);
  }
};

// Update specific addon settings
export const updateAddonSetting = (addonKey: string, enabled: boolean, settings: Record<string, any> = {}): void => {
  const currentSettings = loadAddonSettings();
  
  currentSettings[addonKey] = {
    enabled,
    settings,
    lastUpdated: new Date().toISOString()
  };
  
  saveAddonSettings(currentSettings);
  
  // Dispatch custom event to notify other components
  window.dispatchEvent(new CustomEvent('addonSettingsChanged', {
    detail: { addonKey, enabled, settings }
  }));
};

// Get specific addon settings
export const getAddonSetting = (addonKey: string): { enabled: boolean; settings: Record<string, any> } => {
  const allSettings = loadAddonSettings();
  const addonSettings = allSettings[addonKey];
  
  return {
    enabled: addonSettings?.enabled ?? false,
    settings: addonSettings?.settings ?? {}
  };
};

// Check if addon is enabled
export const isAddonEnabled = (addonKey: string): boolean => {
  return getAddonSetting(addonKey).enabled;
};

// Remove addon settings
export const removeAddonSetting = (addonKey: string): void => {
  const currentSettings = loadAddonSettings();
  delete currentSettings[addonKey];
  saveAddonSettings(currentSettings);
  
  window.dispatchEvent(new CustomEvent('addonSettingsChanged', {
    detail: { addonKey, enabled: false, settings: {} }
  }));
};

// Note: React hook functionality should be implemented in individual addon components
// This file provides the core persistence functions that can be used by React hooks