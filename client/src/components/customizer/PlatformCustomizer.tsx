import React, { useState, useEffect } from 'react';
import { X, Palette, Layout, Image, Type, Settings, Monitor, Brush, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface CustomizationSettings {
  // Background Settings
  backgroundType: 'gradient' | 'image' | 'video' | 'solid';
  backgroundValue: string;
  backgroundOpacity: number;
  
  // Navigation Settings
  navigationStyle: string;
  navigationPosition: 'left' | 'right' | 'top';
  
  // Theme Settings
  primaryColor: string;
  accentColor: string;
  cardStyle: 'rounded' | 'square' | 'glass';
  
  // Typography
  fontFamily: 'system' | 'modern' | 'classic';
  
  // Icon Settings
  iconStyle: 'outline' | 'filled' | 'rounded';
  
  // Layout
  layoutDensity: 'compact' | 'comfortable' | 'spacious';
  animationSpeed: 'slow' | 'normal' | 'fast';
  
  // Effects
  particleEffects: boolean;
  colorTemperature: 'warm' | 'neutral' | 'cool';
}

const defaultSettings: CustomizationSettings = {
  backgroundType: 'gradient',
  backgroundValue: 'linear-gradient(135deg, #0e4e6b 0%, #1a7a99 100%)', // Darker cyan-blue gradient as default
  backgroundOpacity: 0.1,
  navigationStyle: 'freepik',
  navigationPosition: 'left',
  primaryColor: '#3b82f6',
  accentColor: '#8b5cf6',
  cardStyle: 'rounded',
  fontFamily: 'system',
  iconStyle: 'outline',
  layoutDensity: 'comfortable',
  animationSpeed: 'normal',
  particleEffects: false,
  colorTemperature: 'neutral'
};

const gradientPresets = [
  { name: 'Dark Navy', value: 'linear-gradient(135deg, #1a2332 0%, #2d3e50 100%)' },
  { name: 'Dark Teal', value: 'linear-gradient(135deg, #0d3d47 0%, #1a5c68 100%)' },
  { name: 'Dark Gray', value: 'linear-gradient(135deg, #2c3539 0%, #3e4a50 100%)' },
  { name: 'Dark Blue', value: 'linear-gradient(135deg, #1e3a5f 0%, #2d5a87 100%)' },
  { name: 'Dark Purple Cyan', value: 'linear-gradient(135deg, #2a1f4d 0%, #1a4a5c 100%)' },
  { name: 'Cyan Blue (Default)', value: 'linear-gradient(135deg, #0e4e6b 0%, #1a7a99 100%)' },
  { name: 'Dark Cyan', value: 'linear-gradient(135deg, #0d4d52 0%, #1a7a7f 100%)' },
  { name: 'Rainbow Dark', value: 'linear-gradient(135deg, #1a4a5f 0%, #2d5f4a 100%)' },
  { name: 'Dark Steel Blue', value: 'linear-gradient(135deg, #2c3e5a 0%, #4a6b87 100%)' },
  { name: 'Dark Bronze', value: 'linear-gradient(135deg, #4a3729 0%, #6b5240 100%)' },
  { name: 'Deep Blue', value: 'linear-gradient(135deg, #1a2f5f 0%, #2d4a87 100%)' },
  { name: 'Deep Purple', value: 'linear-gradient(135deg, #3d1f5c 0%, #5c2d87 100%)' },
  { name: 'Deep Red', value: 'linear-gradient(135deg, #5f1a2d 0%, #872d4a 100%)' },
  { name: 'Deep Green', value: 'linear-gradient(135deg, #1a4a2d 0%, #2d6b4a 100%)' }
];

const textureImages = [
  { name: 'Texture 1', url: '/textures/1.png' },
  { name: 'Texture 2', url: '/textures/2.png' },
  { name: 'Texture 3', url: '/textures/3.png' },
  { name: 'Texture 4', url: '/textures/4.png' },
  { name: 'Texture 5', url: '/textures/5.png' },
  { name: 'Texture 6', url: '/textures/6.png' }
];

const stockImages = [
  { name: 'Abstract Waves', url: 'https://images.unsplash.com/photo-1558591710-4b4a1ae0f04d?w=1920&h=1080&fm=jpg&q=80' },
  { name: 'Geometric Patterns', url: 'https://images.unsplash.com/photo-1557672172-298e090bd0f1?w=1920&h=1080&fm=jpg&q=80' },
  { name: 'Minimalist Landscape', url: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1920&h=1080&fm=jpg&q=80' },
  { name: 'Digital Art', url: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=1920&h=1080&fm=jpg&q=80' },
  { name: 'Nature Abstract', url: 'https://images.unsplash.com/photo-1501594907352-04cda38ebc29?w=1920&h=1080&fm=jpg&q=80' },
  { name: 'Tech Gradient', url: 'https://images.unsplash.com/photo-1518837695005-2083093ee35b?w=1920&h=1080&fm=jpg&q=80' }
];

const animatedBackgrounds = [
  { name: 'Ocean Waves', id: 'ocean-waves', description: 'Flowing wave animation' },
  { name: 'Abstract Particles', id: 'abstract-particles', description: 'Floating particle effects' },
  { name: 'Gradient Flow', id: 'gradient-flow', description: 'Smooth gradient transitions' },
  { name: 'Digital Rain', id: 'digital-rain', description: 'Matrix-style falling code' },
  { name: 'Cosmic Energy', id: 'cosmic-energy', description: 'Pulsing cosmic effects' },
  { name: 'Light Streams', id: 'light-streams', description: 'Moving light beams' }
];

interface PlatformCustomizerProps {
  onClose: () => void;
}

export const PlatformCustomizer: React.FC<PlatformCustomizerProps> = ({ onClose }) => {
  const [settings, setSettings] = useState<CustomizationSettings>(defaultSettings);
  const [activeTab, setActiveTab] = useState<'background' | 'navigation' | 'theme' | 'layout' | 'effects'>('background');

  // Load saved settings on mount and apply them
  useEffect(() => {
    const saved = localStorage.getItem('platformCustomization');
    if (saved) {
      try {
        const savedSettings = { ...defaultSettings, ...JSON.parse(saved) };
        setSettings(savedSettings);
        applySettings(savedSettings);
      } catch (error) {
        console.log('Failed to load customization settings');
        applySettings(defaultSettings);
      }
    } else {
      applySettings(defaultSettings);
    }
  }, []);

  // Apply settings to the platform
  const applySettings = (newSettings: CustomizationSettings) => {
    setSettings(newSettings);
    localStorage.setItem('platformCustomization', JSON.stringify(newSettings));
    
    // Apply CSS custom properties
    const root = document.documentElement;
    
    // Background
    if (newSettings.backgroundType === 'gradient') {
      root.style.setProperty('--custom-background', newSettings.backgroundValue);
      root.style.setProperty('--custom-background-opacity', newSettings.backgroundOpacity.toString());
      // Remove any existing video/animated background
      const existingVideo = document.querySelector('#platform-background-video');
      if (existingVideo) existingVideo.remove();
      const existingAnimated = document.querySelector('#platform-animated-background');
      if (existingAnimated) existingAnimated.remove();
    } else if (newSettings.backgroundType === 'image') {
      root.style.setProperty('--custom-background', `url(${newSettings.backgroundValue})`);
      root.style.setProperty('--custom-background-opacity', newSettings.backgroundOpacity.toString());
      // Remove any existing video/animated background
      const existingVideo = document.querySelector('#platform-background-video');
      if (existingVideo) existingVideo.remove();
      const existingAnimated = document.querySelector('#platform-animated-background');
      if (existingAnimated) existingAnimated.remove();
    } else if (newSettings.backgroundType === 'video') {
      // Remove any existing video background
      const existingVideo = document.querySelector('#platform-background-video');
      if (existingVideo) existingVideo.remove();
      
      // Remove any existing animated background
      const existingAnimated = document.querySelector('#platform-animated-background');
      if (existingAnimated) existingAnimated.remove();
      
      // Create animated background element
      const animatedBg = document.createElement('div');
      animatedBg.id = 'platform-animated-background';
      animatedBg.className = `animated-bg-${newSettings.backgroundValue}`;
      animatedBg.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100vw;
        height: 100vh;
        z-index: -2;
        opacity: ${newSettings.backgroundOpacity};
        pointer-events: none;
      `;
      document.body.appendChild(animatedBg);
      
      // Clear CSS background
      root.style.setProperty('--custom-background', 'none');
    }
    
    // Colors
    root.style.setProperty('--custom-primary', newSettings.primaryColor);
    root.style.setProperty('--custom-accent', newSettings.accentColor);
    
    // Layout
    root.style.setProperty('--custom-density', newSettings.layoutDensity);
    root.style.setProperty('--custom-animation-speed', newSettings.animationSpeed);
    
    // Apply body classes for all customizations
    document.body.className = document.body.className.replace(/nav-style-\w+|layout-\w+|card-style-\w+|font-\w+|icon-style-\w+|animation-\w+/g, '');
    
    document.body.classList.add(`nav-style-${newSettings.navigationStyle}`);
    document.body.classList.add(`layout-${newSettings.layoutDensity}`);
    document.body.classList.add(`card-style-${newSettings.cardStyle}`);
    document.body.classList.add(`font-${newSettings.fontFamily}`);
    document.body.classList.add(`icon-style-${newSettings.iconStyle}`);
    document.body.classList.add(`animation-${newSettings.animationSpeed}`);
    
    // Apply other classes
    document.body.classList.toggle('particles-enabled', newSettings.particleEffects);
    document.body.classList.toggle('color-temp-warm', newSettings.colorTemperature === 'warm');
    document.body.classList.toggle('color-temp-cool', newSettings.colorTemperature === 'cool');
  };

  const handleSettingChange = <K extends keyof CustomizationSettings>(
    key: K,
    value: CustomizationSettings[K]
  ) => {
    const newSettings = { ...settings, [key]: value };
    applySettings(newSettings);
  };

  const resetToDefaults = () => {
    applySettings(defaultSettings);
  };

  const tabs = [
    { id: 'background' as const, label: 'Background', icon: Image },
    { id: 'navigation' as const, label: 'Navigation', icon: Layout },
    { id: 'theme' as const, label: 'Theme', icon: Palette },
    { id: 'layout' as const, label: 'Layout', icon: Monitor },
    { id: 'effects' as const, label: 'Effects', icon: Sparkles }
  ];

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-2 sm:p-4">
      <div className="bg-[#2c3e50] rounded-lg sm:rounded-2xl shadow-2xl w-full max-w-5xl h-[95vh] sm:h-[90vh] flex flex-col sm:flex-row overflow-hidden">
        
        {/* Header */}
        <div className="sm:absolute sm:top-0 sm:left-0 sm:right-0 p-4 sm:p-6 border-b border-gray-700 bg-[#2c3e50] sm:z-10">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="p-1.5 sm:p-2 bg-gradient-to-r from-purple-500 to-blue-500 rounded-lg">
                <Brush className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
              </div>
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-white">Platform Customizer</h2>
                <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 hidden sm:block">Personalize your workspace experience</p>
              </div>
            </div>
            <div className="flex items-center gap-1 sm:gap-2">
              <Button variant="outline" size="sm" onClick={resetToDefaults} className="text-xs sm:text-sm px-2 sm:px-3">
                <span className="hidden sm:inline">Reset to Defaults</span>
                <span className="sm:hidden">Reset</span>
              </Button>
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={onClose}
                className="hover:bg-red-100 dark:hover:bg-red-900/30 group p-1.5 sm:p-2"
                title="Close Platform Customizer"
              >
                <X className="w-4 h-4 text-white group-hover:text-red-600 dark:group-hover:text-red-400" />
              </Button>
            </div>
          </div>
        </div>

        {/* Sidebar Navigation - Mobile: Horizontal tabs, Desktop: Vertical sidebar */}
        <div className="sm:w-64 bg-[#34495e] sm:border-r border-b sm:border-b-0 border-gray-700 sm:pt-24 pb-2 sm:pb-6">
          <nav className="px-2 sm:px-4 space-y-0 sm:space-y-2">
            <div className="flex sm:flex-col gap-1 sm:gap-0 overflow-x-auto sm:overflow-x-visible">
              {tabs.map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex-shrink-0 sm:w-full flex items-center gap-2 sm:gap-3 px-3 sm:px-4 py-2 sm:py-3 rounded-lg text-left transition-colors whitespace-nowrap ${
                    activeTab === tab.id
                      ? 'bg-blue-500 text-white'
                      : 'text-gray-300 hover:bg-gray-700'
                  }`}
                >
                  <tab.icon className="w-4 h-4 sm:w-5 sm:h-5" />
                  <span className="text-xs sm:text-sm">{tab.label}</span>
                </button>
              ))}
            </div>
          </nav>
        </div>

        {/* Main Content */}
        <div className="flex-1 sm:pt-24 pt-2 pb-4 sm:pb-6 px-4 sm:px-6 overflow-y-auto">
          
          {/* Background Tab */}
          {activeTab === 'background' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold text-white mb-4">Background Options</h3>
                
                {/* Background Type Selector */}
                <div className="grid grid-cols-4 gap-4 mb-6">
                  {(['gradient', 'image', 'video', 'solid'] as const).map(type => (
                    <button
                      key={type}
                      onClick={() => handleSettingChange('backgroundType', type)}
                      className={`p-4 rounded-lg border-2 transition-colors capitalize ${
                        settings.backgroundType === type
                          ? 'border-blue-500 bg-blue-900/20'
                          : 'border-gray-700 hover:border-gray-300'
                      }`}
                    >
                      {type === 'video' ? 'Animation' : type}
                    </button>
                  ))}
                </div>

                {/* Gradient Presets */}
                {settings.backgroundType === 'gradient' && (
                  <div>
                    <h4 className="font-medium text-white mb-3">Gradient Presets</h4>
                    <div className="grid grid-cols-4 gap-3">
                      {gradientPresets.map(preset => (
                        <button
                          key={preset.name}
                          onClick={() => handleSettingChange('backgroundValue', preset.value)}
                          className={`h-16 rounded-lg border-2 transition-colors ${
                            settings.backgroundValue === preset.value
                              ? 'border-blue-500'
                              : 'border-gray-700'
                          }`}
                          style={{ background: preset.value }}
                          title={preset.name}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {/* Texture Images & Stock Images */}
                {settings.backgroundType === 'image' && (
                  <div className="space-y-6">
                    {/* Texture Images */}
                    <div>
                      <h4 className="font-medium text-white mb-3">Gaussian Textures</h4>
                      <div className="grid grid-cols-3 gap-3">
                        {textureImages.map(image => (
                          <button
                            key={image.name}
                            onClick={() => handleSettingChange('backgroundValue', image.url)}
                            className={`h-24 rounded-lg border-2 transition-colors bg-cover bg-center ${
                              settings.backgroundValue === image.url
                                ? 'border-blue-500'
                                : 'border-gray-700'
                            }`}
                            style={{ backgroundImage: `url(${image.url})` }}
                            title={image.name}
                          />
                        ))}
                      </div>
                    </div>
                    
                    {/* Stock Images */}
                    <div>
                      <h4 className="font-medium text-white mb-3">Stock Images</h4>
                      <div className="grid grid-cols-3 gap-3">
                        {stockImages.map(image => (
                          <button
                            key={image.name}
                            onClick={() => handleSettingChange('backgroundValue', image.url)}
                            className={`h-24 rounded-lg border-2 transition-colors bg-cover bg-center ${
                              settings.backgroundValue === image.url
                                ? 'border-blue-500'
                                : 'border-gray-700'
                            }`}
                            style={{ backgroundImage: `url(${image.url})` }}
                            title={image.name}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Animated Backgrounds */}
                {settings.backgroundType === 'video' && (
                  <div>
                    <h4 className="font-medium text-white mb-3">Animated Backgrounds</h4>
                    <p className="text-sm text-gray-400 mb-3">Pure CSS animations for dynamic backgrounds</p>
                    <div className="grid grid-cols-2 gap-3">
                      {animatedBackgrounds.map(animation => (
                        <button
                          key={animation.name}
                          onClick={() => handleSettingChange('backgroundValue', animation.id)}
                          className={`h-20 rounded-lg border-2 transition-colors bg-gray-700 flex items-center justify-center ${
                            settings.backgroundValue === animation.id
                              ? 'border-blue-500'
                              : 'border-gray-700'
                          }`}
                          title={animation.name}
                        >
                          <div className="text-center p-2">
                            <div className="w-8 h-8 mx-auto mb-1 bg-blue-500 rounded-full flex items-center justify-center">
                              <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
                              </svg>
                            </div>
                            <span className="text-xs text-gray-400">{animation.name}</span>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Opacity Control */}
                <div>
                  <h4 className="font-medium text-white mb-3">Background Opacity</h4>
                  <div className="flex items-center gap-4">
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.1"
                      value={settings.backgroundOpacity}
                      onChange={(e) => handleSettingChange('backgroundOpacity', parseFloat(e.target.value))}
                      className="flex-1"
                    />
                    <span className="text-sm text-gray-400 w-12">
                      {Math.round(settings.backgroundOpacity * 100)}%
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Navigation Tab */}
          {activeTab === 'navigation' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold text-white mb-4">Navigation Styles</h3>
                <p className="text-sm text-gray-400 mb-6">
                  Choose from different navigation bar designs. More styles coming soon!
                </p>
                
                {/* Navigation Style Previews */}
                <div className="grid grid-cols-2 gap-4">
                  {[
                    { id: 'freepik', name: 'Dark Elegant', desc: 'Clean dark sidebar with subtle sections' },
                    { id: 'hostinger', name: 'Light Classic', desc: 'Traditional light design with expansion' },
                    { id: 'notion-dark', name: 'Notion Dark', desc: 'Modern dark with search and sections' },
                    { id: 'notion-light', name: 'Notion Light', desc: 'Clean light variant with minimal design' },
                    { id: 'robin-dark', name: 'Compact Dark', desc: 'Dense dark layout with icons' },
                    { id: 'robin-light', name: 'Compact Light', desc: 'Minimal light with clean icons' },
                    { id: 'mobile-cards', name: 'Card Style', desc: 'Mobile-inspired card navigation' },
                    { id: 'whatsapp', name: 'Chat Style', desc: 'WhatsApp-inspired sidebar design' },
                    { id: 'wordpress', name: 'WordPress Admin', desc: 'Classic dashboard style with admin bar' }
                  ].map(style => (
                    <button
                      key={style.id}
                      onClick={() => handleSettingChange('navigationStyle', style.id)}
                      className={`p-4 rounded-lg border-2 transition-colors text-left ${
                        settings.navigationStyle === style.id
                          ? 'border-blue-500 bg-blue-900/20'
                          : 'border-gray-700 hover:border-gray-300'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div className="p-2 bg-gray-700 rounded-md">
                          <Layout className="w-4 h-4 text-gray-400" />
                        </div>
                        <div>
                          <span className="text-sm font-medium text-white block">
                            {style.name}
                          </span>
                          <span className="text-xs text-gray-500 dark:text-gray-400">
                            {style.desc}
                          </span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>

                {/* Navigation Position */}
                <div className="mt-6">
                  <h4 className="font-medium text-white mb-3">Navigation Position</h4>
                  <div className="grid grid-cols-3 gap-4">
                    {(['left', 'right', 'top'] as const).map(position => (
                      <button
                        key={position}
                        onClick={() => handleSettingChange('navigationPosition', position)}
                        className={`p-4 rounded-lg border-2 transition-colors capitalize ${
                          settings.navigationPosition === position
                            ? 'border-blue-500 bg-blue-900/20'
                            : 'border-gray-700 hover:border-gray-300'
                        }`}
                      >
                        {position}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Theme Tab */}
          {activeTab === 'theme' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold text-white mb-4">Color Theme</h3>
                
                {/* Color Pickers */}
                <div className="grid grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Primary Color
                    </label>
                    <div className="flex items-center gap-3">
                      <input
                        type="color"
                        value={settings.primaryColor}
                        onChange={(e) => handleSettingChange('primaryColor', e.target.value)}
                        className="w-12 h-12 rounded-lg border-2 border-gray-700"
                      />
                      <input
                        type="text"
                        value={settings.primaryColor}
                        onChange={(e) => handleSettingChange('primaryColor', e.target.value)}
                        className="flex-1 px-3 py-2 border border-gray-700 rounded-lg bg-gray-800"
                      />
                    </div>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Accent Color
                    </label>
                    <div className="flex items-center gap-3">
                      <input
                        type="color"
                        value={settings.accentColor}
                        onChange={(e) => handleSettingChange('accentColor', e.target.value)}
                        className="w-12 h-12 rounded-lg border-2 border-gray-700"
                      />
                      <input
                        type="text"
                        value={settings.accentColor}
                        onChange={(e) => handleSettingChange('accentColor', e.target.value)}
                        className="flex-1 px-3 py-2 border border-gray-700 rounded-lg bg-gray-800"
                      />
                    </div>
                  </div>
                </div>

                {/* Card Styles */}
                <div className="mt-6">
                  <h4 className="font-medium text-white mb-3">Card Style</h4>
                  <div className="grid grid-cols-3 gap-4">
                    {([
                      { id: 'rounded', name: 'Rounded', desc: 'Soft rounded corners' },
                      { id: 'square', name: 'Square', desc: 'Sharp modern edges' },
                      { id: 'glass', name: 'Glass', desc: 'Glassmorphism effect' }
                    ] as const).map(style => (
                      <button
                        key={style.id}
                        onClick={() => handleSettingChange('cardStyle', style.id)}
                        className={`p-4 rounded-lg border-2 transition-colors ${
                          settings.cardStyle === style.id
                            ? 'border-blue-500 bg-blue-900/20'
                            : 'border-gray-700 hover:border-gray-300'
                        }`}
                      >
                        <div className="text-center">
                          <div className={`w-8 h-6 mx-auto mb-2 bg-gradient-to-r from-blue-400 to-purple-500 ${
                            style.id === 'rounded' ? 'rounded-lg' : 
                            style.id === 'square' ? 'rounded-none' : 
                            'rounded-lg backdrop-blur-sm opacity-80'
                          }`} />
                          <span className="text-sm font-medium text-white block">{style.name}</span>
                          <span className="text-xs text-gray-500 dark:text-gray-400">{style.desc}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Typography */}
                <div className="mt-6">
                  <h4 className="font-medium text-white mb-3">Font Family</h4>
                  <div className="grid grid-cols-3 gap-4">
                    {([
                      { id: 'system', name: 'System', family: 'ui-sans-serif, system-ui' },
                      { id: 'modern', name: 'Modern', family: 'Inter, Helvetica' },
                      { id: 'classic', name: 'Classic', family: 'Georgia, serif' }
                    ] as const).map(font => (
                      <button
                        key={font.id}
                        onClick={() => handleSettingChange('fontFamily', font.id)}
                        className={`p-4 rounded-lg border-2 transition-colors ${
                          settings.fontFamily === font.id
                            ? 'border-blue-500 bg-blue-900/20'
                            : 'border-gray-700 hover:border-gray-300'
                        }`}
                        style={{ fontFamily: font.family }}
                      >
                        <div className="text-center">
                          <span className="text-lg font-medium text-white block">Aa</span>
                          <span className="text-sm text-gray-400">{font.name}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Icon Styles */}
                <div className="mt-6">
                  <h4 className="font-medium text-white mb-3">Icon Style</h4>
                  <div className="grid grid-cols-3 gap-4">
                    {([
                      { id: 'outline', name: 'Outline', desc: 'Clean line icons' },
                      { id: 'filled', name: 'Filled', desc: 'Solid filled icons' },
                      { id: 'rounded', name: 'Rounded', desc: 'Soft rounded icons' }
                    ] as const).map(iconStyle => (
                      <button
                        key={iconStyle.id}
                        onClick={() => handleSettingChange('iconStyle', iconStyle.id)}
                        className={`p-4 rounded-lg border-2 transition-colors ${
                          settings.iconStyle === iconStyle.id
                            ? 'border-blue-500 bg-blue-900/20'
                            : 'border-gray-700 hover:border-gray-300'
                        }`}
                      >
                        <div className="text-center">
                          <div className="w-6 h-6 mx-auto mb-2 border-2 border-gray-400 dark:border-gray-500 rounded" />
                          <span className="text-sm font-medium text-white block">{iconStyle.name}</span>
                          <span className="text-xs text-gray-500 dark:text-gray-400">{iconStyle.desc}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Layout Tab */}
          {activeTab === 'layout' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold text-white mb-4">Layout Settings</h3>
                
                {/* Layout Density */}
                <div>
                  <h4 className="font-medium text-white mb-3">Layout Density</h4>
                  <div className="grid grid-cols-3 gap-4">
                    {(['compact', 'comfortable', 'spacious'] as const).map(density => (
                      <button
                        key={density}
                        onClick={() => handleSettingChange('layoutDensity', density)}
                        className={`p-4 rounded-lg border-2 transition-colors capitalize ${
                          settings.layoutDensity === density
                            ? 'border-blue-500 bg-blue-900/20'
                            : 'border-gray-700 hover:border-gray-300'
                        }`}
                      >
                        {density}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Animation Speed */}
                <div className="mt-6">
                  <h4 className="font-medium text-white mb-3">Animation Speed</h4>
                  <div className="grid grid-cols-3 gap-4">
                    {(['slow', 'normal', 'fast'] as const).map(speed => (
                      <button
                        key={speed}
                        onClick={() => handleSettingChange('animationSpeed', speed)}
                        className={`p-4 rounded-lg border-2 transition-colors capitalize ${
                          settings.animationSpeed === speed
                            ? 'border-blue-500 bg-blue-900/20'
                            : 'border-gray-700 hover:border-gray-300'
                        }`}
                      >
                        {speed}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Effects Tab */}
          {activeTab === 'effects' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold text-white mb-4">Visual Effects</h3>
                
                {/* Particle Effects */}
                <div className="flex items-center justify-between p-4 border border-gray-700 rounded-lg">
                  <div>
                    <h4 className="font-medium text-white">Particle Effects</h4>
                    <p className="text-sm text-gray-400">Add subtle animated particles to the background</p>
                  </div>
                  <button
                    onClick={() => handleSettingChange('particleEffects', !settings.particleEffects)}
                    className={`w-12 h-6 rounded-full transition-colors ${
                      settings.particleEffects ? 'bg-blue-500' : 'bg-gray-300 dark:bg-gray-600'
                    }`}
                  >
                    <div className={`w-5 h-5 bg-white rounded-full transition-transform ${
                      settings.particleEffects ? 'translate-x-6' : 'translate-x-0.5'
                    }`} />
                  </button>
                </div>

                {/* Color Temperature */}
                <div className="mt-6">
                  <h4 className="font-medium text-white mb-3">Color Temperature</h4>
                  <div className="grid grid-cols-3 gap-4">
                    {(['warm', 'neutral', 'cool'] as const).map(temp => (
                      <button
                        key={temp}
                        onClick={() => handleSettingChange('colorTemperature', temp)}
                        className={`p-4 rounded-lg border-2 transition-colors capitalize ${
                          settings.colorTemperature === temp
                            ? 'border-blue-500 bg-blue-900/20'
                            : 'border-gray-700 hover:border-gray-300'
                        }`}
                      >
                        {temp}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};