import { useState, useEffect } from 'react';
import { Settings } from 'lucide-react';

const THEMES = [
  { id: '1', name: 'Texture 1', gradient: 'url(/textures/1.png)', isTexture: true },
  { id: '2', name: 'Texture 2 (Default)', gradient: 'url(/textures/2.png)', isTexture: true },
  { id: '3', name: 'Texture 3', gradient: 'url(/textures/3.png)', isTexture: true },
  { id: '4', name: 'Texture 4', gradient: 'url(/textures/4.png)', isTexture: true },
  { id: '5', name: 'Texture 5', gradient: 'url(/textures/5.png)', isTexture: true },
  { id: '6', name: 'Texture 6', gradient: 'url(/textures/6.png)', isTexture: true },
  { id: '7', name: 'Texture 7', gradient: 'url(/textures/7.png)', isTexture: true },
  { id: '8', name: 'Texture 8', gradient: 'url(/textures/8.png)', isTexture: true },
  { id: '9', name: 'Cyan Blue', gradient: 'linear-gradient(135deg, #1e3a5f 0%, #0a4d6c 100%)' },
  { id: '10', name: 'Teal', gradient: 'linear-gradient(45deg, #0a4d52, #0d6b6f)' },
  { id: '11', name: 'Rainbow', gradient: 'linear-gradient(567deg, rgba(82, 21, 2, 0.95), rgba(71, 64, 5, 0.95), rgba(8, 60, 10, 0.97), rgba(2, 50, 55, 0.98), rgba(12, 35, 54, 0.96), rgba(15, 20, 49, 0.98), rgba(63, 5, 72, 0.98))' },
  { id: '12', name: 'Slate', gradient: 'linear-gradient(45deg, #1e2529, #2f3a42)' },
  { id: '13', name: 'Brown', gradient: 'linear-gradient(45deg, #4a3328, #5c3a2e)' },
  { id: '14', name: 'Azure', gradient: 'linear-gradient(45deg, #0d3f78, #155a98)' },
  { id: '15', name: 'Purple', gradient: 'linear-gradient(45deg, #3d1f5c, #5c2d87)' },
  { id: '16', name: 'Pink', gradient: 'linear-gradient(180deg, #b83b32, #a0063d)' },
  { id: '17', name: 'Green', gradient: 'linear-gradient(180deg, #056609, #3f7402)' },
  { id: '18', name: 'Electric Blue', gradient: 'linear-gradient(45deg, #3d0880, #154499)' },
];

export const ThemeSwitcher = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTheme, setActiveTheme] = useState(() => {
    return localStorage.getItem('teamit-theme') || '2'; // Default to light texture
  });

  useEffect(() => {
    // Don't apply theme to landing page
    if (window.location.pathname === '/' || window.location.pathname === '/landing') {
      return;
    }
    
    // Apply theme on mount and when it changes
    const body = document.body;
    // Remove all theme classes
    body.className = body.className.replace(/bg-theme\d+/g, '');
    // Add new theme class
    body.classList.add(`bg-theme${activeTheme}`);
    localStorage.setItem('teamit-theme', activeTheme);
    
    // Force re-render of all elements with bg-theme class
    const themeElements = document.querySelectorAll('.bg-theme');
    themeElements.forEach((el) => {
      el.classList.remove('bg-theme');
      setTimeout(() => el.classList.add('bg-theme'), 0);
    });
  }, [activeTheme]);

  const handleThemeChange = (themeId: string) => {
    setActiveTheme(themeId);
    setIsOpen(false); // Close panel after selection
  };

  return (
    <>
      {/* Theme Switcher Icon */}
      <div
        className={`theme-switcher-icon ${isOpen ? 'open' : ''}`}
        onClick={() => setIsOpen(!isOpen)}
        data-testid="theme-switcher-toggle"
        title="Theme Customizer"
      >
        <Settings size={22} />
      </div>

      {/* Theme Switcher Panel */}
      <div className={`theme-switcher ${isOpen ? 'open' : ''}`} data-testid="theme-switcher-panel">
        <div className="text-center text-white mb-4">
          <h6 className="mb-0 text-sm font-semibold">Theme Customizer</h6>
        </div>

        <p className="text-white text-xs mb-2">Gaussian Texture</p>
        <hr className="border-white/20 mb-3" />

        <div className="flex flex-wrap">
          {THEMES.slice(0, 8).map((theme) => (
            <div
              key={theme.id}
              className={`theme-preview ${activeTheme === theme.id ? 'active' : ''}`}
              style={{ 
                backgroundImage: theme.gradient,
                backgroundSize: 'cover',
                backgroundPosition: 'center'
              }}
              onClick={() => handleThemeChange(theme.id)}
              title={theme.name}
              data-testid={`theme-option-${theme.id}`}
            />
          ))}
        </div>

        <p className="text-white text-xs mb-2 mt-4">Gradient Background</p>
        <hr className="border-white/20 mb-3" />

        <div className="flex flex-wrap">
          {THEMES.slice(8).map((theme) => (
            <div
              key={theme.id}
              className={`theme-preview ${activeTheme === theme.id ? 'active' : ''}`}
              style={{ backgroundImage: theme.gradient }}
              onClick={() => handleThemeChange(theme.id)}
              title={theme.name}
              data-testid={`theme-option-${theme.id}`}
            />
          ))}
        </div>
      </div>
    </>
  );
};
