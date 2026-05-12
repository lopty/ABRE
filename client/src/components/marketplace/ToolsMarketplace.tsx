import React, { useState, useEffect } from 'react';
import { X, ExternalLink, Search, Play, Download, Star, Heart } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import DailyInspiration from '../inspiration/DailyInspiration';
import { DailyInspirationIcon } from '../icons/TeamAddonIcons';
import { TeamPulseTrackerIcon, TeamShoutoutsIcon, TeamAnniversariesIcon } from '../icons/TeamAddonIcons';
import { CustomGPSIcon } from '../icons/CustomGPSIcon';
import PulseTracker from '../team-addons/PulseTracker';
import PeerRecognition from '../team-addons/PeerRecognition';
import UnifiedShoutouts from '../team-addons/UnifiedShoutouts';
import { PerformanceGPSFixed } from '../addons/PerformanceGPSFixed';


interface Tool {
  id: string;
  name: string;
  description: string;
  category: 'productivity' | 'entertainment' | 'accounting' | 'motivation' | 'wellness';
  type: 'personal' | 'team'; // New field to distinguish between personal and team tools
  color: string;
  icon: React.ComponentType<{ className?: string }>;
  embedUrl?: string;
  onClick?: () => void;
  rating?: number;
  downloads?: string;
  featured?: boolean;
  requiresTeamRole?: boolean; // Whether user needs to be a team leader to fully use it
}

interface ToolsMarketplaceProps {
  isOpen: boolean;
  onClose: () => void;
  onToolSelect?: (toolId: string, action: () => void) => void;
}

const ToolsMarketplace: React.FC<ToolsMarketplaceProps> = ({ isOpen, onClose, onToolSelect }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedToolType, setSelectedToolType] = useState<string>('all'); // New filter for tool type
  const [selectedTool, setSelectedTool] = useState<string | null>(null);
  const [dailyInspirationActive, setDailyInspirationActive] = useState(() => {
    try {
      return localStorage.getItem('dailyInspiration_active') === 'true';
    } catch {
      return false;
    }
  });
  const queryClient = useQueryClient();
  
  // Get current user info
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const isTeamLeader = ['Admin', 'Branch Manager', 'Coordinator'].includes(user?.role);

  // Fetch team add-on installations
  const { data: installations = [] } = useQuery({
    queryKey: ['/api/team-addons/installations'],
    enabled: isOpen
  });

  // Get list of installed tool IDs (both personal and team)
  const installedTeamTools = (installations as any[]).map((inst: any) => inst.addonId);
  
  // Get personal tools from localStorage 
  const getInstalledPersonalTools = (): string[] => {
    try {
      const installed = localStorage.getItem('installedPersonalTools');
      const tools = installed ? JSON.parse(installed) : [];
      
      // Auto-install Daily Inspiration for all users by default
      if (!tools.includes('daily-inspiration')) {
        tools.push('daily-inspiration');
        localStorage.setItem('installedPersonalTools', JSON.stringify(tools));
      }
      
      return tools;
    } catch {
      // If localStorage fails, still return Daily Inspiration as installed
      const defaultTools = ['daily-inspiration'];
      try {
        localStorage.setItem('installedPersonalTools', JSON.stringify(defaultTools));
      } catch {}
      return defaultTools;
    }
  };
  
  const [installedPersonalTools, setInstalledPersonalTools] = useState<string[]>(() => getInstalledPersonalTools());
  
  // Update installed personal tools when component mounts or localStorage changes
  useEffect(() => {
    const handleStorageChange = () => {
      setInstalledPersonalTools(getInstalledPersonalTools());
      // Also update Daily Inspiration active state
      try {
        setDailyInspirationActive(localStorage.getItem('dailyInspiration_active') === 'true');
      } catch {}
    };
    
    // Listen for localStorage changes and custom events
    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('dailyInspirationSettingsChanged', handleStorageChange);
    
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('dailyInspirationSettingsChanged', handleStorageChange);
    };
  }, []);
  
  // Combined list of all installed tools
  const allInstalledTools = [...installedTeamTools, ...installedPersonalTools];

  // Install team add-on mutation
  const installMutation = useMutation({
    mutationFn: async (data: { addonId: string }) => {
      return await apiRequest('POST', '/api/team-addons/install', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/team-addons/installations'] });
    },
    onError: (error: any) => {
      alert(error.message || 'Failed to install add-on');
    }
  });

  // Uninstall team add-on mutation
  const uninstallMutation = useMutation({
    mutationFn: async (installationId: string) => {
      return await apiRequest('DELETE', `/api/team-addons/${installationId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/team-addons/installations'] });
    },
    onError: (error: any) => {
      alert(error.message || 'Failed to uninstall add-on');
    }
  });

  const tools: Tool[] = [
    // Personal Tools
    {
      id: 'daily-inspiration',
      name: 'Daily Inspiration',
      description: 'Motivational quotes & religious verses from 5 major faiths during inactivity',
      category: 'motivation',
      type: 'personal',
      color: '#F97316',
      icon: () => <DailyInspirationIcon />,
      rating: 4.9,
      downloads: '1K+',
      featured: false, // Personal tools not in active section
      onClick: () => setSelectedTool('daily-inspiration')
    },

    // Team Add-ons
    {
      id: 'pulse-tracker',
      name: 'Team Mood Tracker',
      description: 'Daily check-ins to monitor team emotional health and morale with anonymous suggestions',
      category: 'wellness',
      type: 'team',
      requiresTeamRole: true,
      color: '#10B981',
      icon: () => <TeamPulseTrackerIcon />,
      rating: 4.7,
      downloads: '500+',
      featured: false, // Will be determined by installation status
      onClick: () => setSelectedTool('pulse-tracker')
    },
    {
      id: 'unified-shoutouts',
      name: 'Unified Shoutouts & Celebrations',
      description: 'Automated performance shoutouts, birthday celebrations, and manual recognition with confetti animations',
      category: 'motivation',
      type: 'team',
      requiresTeamRole: true,
      color: '#F59E0B',
      icon: () => <TeamShoutoutsIcon />,
      rating: 4.9,
      downloads: '850+',
      featured: false, // Will be determined by installation status
      onClick: () => setSelectedTool('unified-shoutouts')
    },
    {
      id: 'performance-gps',
      name: 'Performance GPS',
      description: 'Live GPS-style dashboard showing real-time team progress toward goals with animated routes and signals',
      category: 'productivity',
      type: 'team',
      requiresTeamRole: true,
      color: '#3B82F6',
      icon: () => <CustomGPSIcon size={32} />,
      rating: 4.8,
      downloads: '300+',
      featured: false,
      onClick: () => setSelectedTool('performance-gps')
    },

  ];

  const categories = [
    { id: 'all', name: 'All Tools', count: tools.length },
    { id: 'productivity', name: 'Productivity', count: tools.filter(t => t.category === 'productivity').length },
    { id: 'entertainment', name: 'Entertainment', count: tools.filter(t => t.category === 'entertainment').length },
    { id: 'accounting', name: 'Accounting', count: tools.filter(t => t.category === 'accounting').length },
    { id: 'motivation', name: 'Motivation', count: tools.filter(t => t.category === 'motivation').length },
    { id: 'wellness', name: 'Wellness', count: tools.filter(t => t.category === 'wellness').length }
  ];

  const toolTypes = [
    { id: 'all', name: 'All Types', count: tools.length },
    { id: 'personal', name: 'Personal Tools', count: tools.filter(t => t.type === 'personal').length },
    { id: 'team', name: 'Team Add-ons', count: tools.filter(t => t.type === 'team').length }
  ];

  const filteredTools = tools.filter(tool => {
    const matchesCategory = selectedCategory === 'all' || tool.category === selectedCategory;
    const matchesType = selectedToolType === 'all' || tool.type === selectedToolType;
    const matchesSearch = tool.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         tool.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesType && matchesSearch;
  });

  // Active tools include both installed personal and team tools
  const activeTools = tools.filter(tool => 
    (tool.type === 'team' && installedTeamTools.includes(tool.id)) ||
    (tool.type === 'personal' && installedPersonalTools.includes(tool.id))
  );

  // Install/uninstall functionality for both personal and team tools
  const handleInstallTool = (toolId: string) => {
    const tool = tools.find(t => t.id === toolId);
    
    if (tool?.type === 'personal') {
      // Install personal tool - save to localStorage
      const newInstalledPersonal = [...installedPersonalTools, toolId];
      setInstalledPersonalTools(newInstalledPersonal);
      localStorage.setItem('installedPersonalTools', JSON.stringify(newInstalledPersonal));
      
      // Show success message
      console.log(`Personal tool "${tool.name}" installed successfully`);
    } else if (tool?.type === 'team') {
      // Install team add-on via API - user-based installation
      installMutation.mutate({ addonId: toolId });
    }
  };

  const handleUninstallTool = (toolId: string) => {
    const tool = tools.find(t => t.id === toolId);
    
    if (tool?.type === 'personal') {
      // Uninstall personal tool - remove from localStorage
      const newInstalledPersonal = installedPersonalTools.filter(id => id !== toolId);
      setInstalledPersonalTools(newInstalledPersonal);
      localStorage.setItem('installedPersonalTools', JSON.stringify(newInstalledPersonal));
      
      console.log(`Personal tool "${tool.name}" uninstalled successfully`);
    } else if (tool?.type === 'team') {
      // Uninstall team add-on via API
      const installation = (installations as any[]).find((inst: any) => inst.addonId === toolId);
      if (installation) {
        uninstallMutation.mutate(installation.id);
      }
    }
  };

  const isToolInstalled = (toolId: string) => allInstalledTools.includes(toolId);

  const openTool = (tool: Tool) => {
    console.log('Opening tool:', tool.name, 'Type:', tool.type, 'Installed:', isToolInstalled(tool.id));
    console.log('All installed tools:', allInstalledTools);
    console.log('Team tools:', installedTeamTools);
    console.log('Personal tools:', installedPersonalTools);
    
    // Only open installed tools from active section
    if (!isToolInstalled(tool.id)) {
      console.log('Tool not installed, cannot open');
      return;
    }
    
    // For team add-ons, open their dedicated interface
    if (tool.type === 'team') {
      console.log('Opening installed team add-on interface:', tool.id);
      setSelectedTool(tool.id);
      return;
    }
    
    // For personal tools, use their onClick function
    if (tool.type === 'personal' && tool.onClick) {
      console.log('Calling personal tool onClick');
      tool.onClick();
      return;
    }
    
    // Fallback for other tools
    if (tool.embedUrl) {
      window.open(tool.embedUrl, '_blank', 'width=1200,height=800');
    } else if (onToolSelect) {
      const action = () => {
        console.log(`Opening ${tool.name}`);
      };
      onToolSelect(tool.id, action);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-2 sm:p-4">
      <div className="bg-[rgba(44,62,80,0.98)] rounded-lg sm:rounded-2xl w-full max-w-7xl h-[95vh] sm:h-[90vh] shadow-2xl flex flex-col relative">
        
        {/* Close Button - Positioned absolutely over the modal */}
        <button
          onClick={onClose}
          className="absolute top-2 right-2 sm:top-4 sm:right-4 p-2 bg-gray-800 hover:bg-red-100 dark:hover:bg-red-900/30 rounded-full shadow-lg transition-colors group z-20 border border-gray-600"
          title="Close Marketplace"
        >
          <X className="w-4 h-4 sm:w-5 sm:h-5 text-white group-hover:text-red-600 dark:group-hover:text-red-400" />
        </button>

        {/* Header */}
        <div className="flex items-start p-4 sm:p-6 border-b border-gray-600">
          <div className="flex-1 pr-12 sm:pr-16">
            <h2 className="text-lg sm:text-2xl font-semibold text-white">Tools Marketplace</h2>
            <p className="text-xs sm:text-sm text-gray-400 mt-1">
              Discover personal and team productivity, entertainment, accounting, motivation, and wellness tools
            </p>
          </div>
        </div>

        {/* Search and Filters */}
        <div className="p-4 sm:p-6 border-b border-gray-600">
          <div className="flex flex-col gap-3 sm:gap-4">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search tools..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 sm:py-3 bg-gray-700 border border-gray-600 rounded-lg sm:rounded-xl text-sm sm:text-base text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Type Filter */}
            <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
              {toolTypes.map((type) => (
                <button
                  key={type.id}
                  onClick={() => setSelectedToolType(type.id)}
                  className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap transition-all ${
                    selectedToolType === type.id
                      ? 'bg-purple-600 text-white'
                      : 'bg-gray-700 text-gray-300 hover:bg-gray-700 dark:hover:bg-gray-600'
                  }`}
                >
                  {type.name} ({type.count})
                </button>
              ))}
            </div>

            {/* Category Filter */}
            <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
              {categories.map((category) => (
                <button
                  key={category.id}
                  onClick={() => setSelectedCategory(category.id)}
                  className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap transition-all ${
                    selectedCategory === category.id
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-700 text-gray-300 hover:bg-gray-700 dark:hover:bg-gray-600'
                  }`}
                >
                  {category.name} ({category.count})
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 p-4 sm:p-6 overflow-y-auto">
          {/* Active Add-ons */}
          {selectedCategory === 'all' && activeTools.length > 0 && (
            <div className="mb-8">
              <h3 className="text-lg font-semibold text-white mb-4">
                Active Tools ({activeTools.length})
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4 mb-6">
                {activeTools.map((tool) => (
                  <div
                    key={`active-${tool.id}`}
                    className="group relative"
                  >
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        console.log('Active tool clicked:', tool.name);
                        openTool(tool);
                      }}
                      className="w-full p-4 transition-all duration-200 hover:scale-105 flex flex-col items-center text-center"
                    >
                      <tool.icon className="w-16 h-16 mb-3" />
                      <h3 className="font-medium text-white text-sm mb-1">
                        {tool.name}
                      </h3>
                      <div className="flex items-center gap-1 mb-2">
                        <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                        <span className="text-xs text-green-600 dark:text-green-400">Active</span>
                      </div>
                    </button>
                    {/* Launch Button */}
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        console.log('Launch button clicked:', tool.name);
                        openTool(tool);
                      }}
                      className="absolute top-2 right-2 w-6 h-6 bg-blue-500 hover:bg-blue-600 text-white rounded-full flex items-center justify-center text-xs transition-colors opacity-0 group-hover:opacity-100"
                    >
                      ↗
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* No Active Add-ons Message */}
          {selectedCategory === 'all' && activeTools.length === 0 && (
            <div className="mb-8 p-6 bg-gray-800/30 rounded-lg border-2 border-dashed border-gray-300 dark:border-gray-600">
              <div className="text-center">
                <div className="w-8 h-8 bg-gray-300 dark:bg-gray-600 rounded-full mx-auto mb-3"></div>
                <h3 className="text-lg font-medium text-white mb-2">No Active Tools</h3>
                <p className="text-gray-400 mb-4">
                  Install personal tools and team add-ons to enhance productivity and collaboration
                </p>
                <div className="flex gap-2 justify-center">
                  <button
                    onClick={() => setSelectedToolType('personal')}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm transition-colors"
                  >
                    Browse Personal Tools
                  </button>
                  <button
                    onClick={() => setSelectedToolType('team')}
                    className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-sm transition-colors"
                  >
                    Browse Team Add-ons
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Divider between Active Tools and All Tools */}
          {selectedCategory === 'all' && (activeTools.length > 0 || activeTools.length === 0) && (
            <div className="mb-8">
              <div className="border-t-2 border-red-500 w-full"></div>
            </div>
          )}

          {/* All Tools Grid - Clean Icon Style */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {filteredTools.map((tool) => (
              <div
                key={tool.id}
                className="group p-4 transition-all duration-200 hover:scale-105 flex flex-col items-center text-center border rounded-lg bg-gray-800/50 hover:bg-gray-800/80 border-gray-700"
              >
                <tool.icon className="w-16 h-16 mb-3" />
                
                <h3 className="font-medium text-white text-sm mb-1 leading-tight">
                  {tool.name}
                  {tool.type === 'team' && (
                    <span className="ml-1 text-xs px-2 py-0.5 bg-purple-100 dark:bg-purple-900/30 text-purple-400 rounded-full">
                      Team
                    </span>
                  )}
                </h3>
                
                <p className="text-xs text-gray-400 line-clamp-2 mb-3 leading-relaxed">
                  {tool.description}
                  {tool.requiresTeamRole && (
                    <span className="block text-xs mt-1 text-amber-600 dark:text-amber-400">
                      ⚠️ Requires team leadership role
                    </span>
                  )}
                </p>
                
                {/* Rating and Downloads */}
                <div className="flex items-center justify-center gap-2 text-xs mb-3">
                  {tool.rating && (
                    <div className="flex items-center gap-1 text-gray-500 dark:text-gray-400">
                      <Star className="w-3 h-3 text-yellow-500 fill-current" />
                      <span>{tool.rating}</span>
                    </div>
                  )}
                  {tool.downloads && (
                    <span className="text-gray-500 dark:text-gray-400">{tool.downloads}</span>
                  )}
                </div>
                
                {/* Installation Button */}
                {isToolInstalled(tool.id) ? (
                  <div className="flex flex-col gap-2 w-full">
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        openTool(tool);
                      }}
                      className="w-full px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white text-xs rounded-lg transition-colors font-medium"
                    >
                      Open
                    </button>
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        handleUninstallTool(tool.id);
                      }}
                      className="w-full px-3 py-1 text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 text-xs transition-colors"
                    >
                      Uninstall
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      handleInstallTool(tool.id);
                    }}
                    className="w-full px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs rounded-lg transition-colors font-medium"
                  >
                    Install
                  </button>
                )}
              </div>
            ))}
          </div>

          {filteredTools.length === 0 && (
            <div className="text-center py-12">
              <div className="text-4xl mb-4">🔍</div>
              <h3 className="text-lg font-medium text-white mb-2">No tools found</h3>
              <p className="text-gray-400">
                Try adjusting your search or filter criteria
              </p>
            </div>
          )}


        </div>

        {/* Footer Stats */}
        <div className="px-6 py-4 border-t border-gray-600 bg-gray-800/30">
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-400">
              Showing {filteredTools.length} of {tools.length} tools
            </span>
            <span className="text-gray-400">
              {categories.find(c => c.id === selectedCategory)?.name || 'All'} category
            </span>
          </div>
        </div>
      </div>

      {/* Tool Detail Modals */}
      {selectedTool === 'daily-inspiration' && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[rgba(44,62,80,0.98)] rounded-2xl w-full max-w-2xl shadow-2xl">
            <div className="flex items-center justify-between p-6 border-b border-gray-600">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16"><DailyInspirationIcon /></div>
                <div>
                  <h3 className="text-xl font-semibold text-white">Daily Inspiration</h3>
                  <p className="text-sm text-gray-400">Motivation Tool</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedTool(null)}
                className="p-2 hover:bg-gray-700/50 rounded-lg transition-colors"
              >
                <X className="w-6 h-6 text-gray-500 dark:text-gray-400" />
              </button>
            </div>
            
            <div className="p-6">
              <DailyInspiration 
                isActive={dailyInspirationActive}
                onToggle={setDailyInspirationActive}
              />
            </div>
          </div>
        </div>
      )}

      {/* Team Add-on Working Interfaces */}
      {selectedTool === 'pulse-tracker' && !isToolInstalled('pulse-tracker') && (
        <TeamAddOnModal
          title="Pulse: Team Mood & Wellness Tracker"
          description="Lightweight daily check-in system to monitor emotional health and team morale"
          features={[
            "Simple daily prompts: 'How do you feel today?'",
            "Emoji or slider-based responses",
            "Team-wide mood trends and analytics",
            "Anonymous suggestions box",
            "Builds empathy and boosts team communication",
            "HR visibility into team wellness"
          ]}
          onClose={() => setSelectedTool(null)}
          onInstall={() => handleInstallTool('pulse-tracker')}
          onUninstall={() => handleUninstallTool('pulse-tracker')}
          isInstalled={isToolInstalled('pulse-tracker')}
          isTeamLeader={isTeamLeader}
        />
      )}

      {selectedTool === 'pulse-tracker' && isToolInstalled('pulse-tracker') && (
        <PulseTracker
          isOpen={true}
          onClose={() => setSelectedTool(null)}
        />
      )}

      {selectedTool === 'unified-shoutouts' && !isToolInstalled('unified-shoutouts') && (
        <TeamAddOnModal
          title="Unified Shoutouts & Celebrations"
          description="Comprehensive celebration platform with automated performance recognition and confetti animations"
          features={[
            "Automated daily/weekly/monthly/quarterly/yearly performance shoutouts",
            "Manual birthday and anniversary celebrations",
            "Confetti animations for recipients",
            "Team-wide hero announcements",
            "Performance monitoring and auto-detection",
            "Consolidated celebration management",
            "Analytics and recognition insights"
          ]}
          onClose={() => setSelectedTool(null)}
          onInstall={() => handleInstallTool('unified-shoutouts')}
          onUninstall={() => handleUninstallTool('unified-shoutouts')}
          isInstalled={isToolInstalled('unified-shoutouts')}
          isTeamLeader={isTeamLeader}
        />
      )}

      {selectedTool === 'unified-shoutouts' && isToolInstalled('unified-shoutouts') && (
        <UnifiedShoutouts
          isOpen={true}
          onClose={() => setSelectedTool(null)}
        />
      )}

      {selectedTool === 'peer-recognition' && !isToolInstalled('peer-recognition') && (
        <TeamAddOnModal
          title="Shoutouts / Peer Recognition"
          description="Let team members send public kudos and build appreciation culture"
          features={[
            "Give shoutouts to teammates",
            "Praise visible in team dashboard",
            "Badges for top helpers and contributors",
            "Export recognition data to HR reviews",
            "Promotes appreciation culture",
            "Boosts peer motivation and engagement"
          ]}
          onClose={() => setSelectedTool(null)}
          onInstall={() => handleInstallTool('peer-recognition')}
          onUninstall={() => handleUninstallTool('peer-recognition')}
          isInstalled={isToolInstalled('peer-recognition')}
          isTeamLeader={isTeamLeader}
        />
      )}

      {selectedTool === 'peer-recognition' && isToolInstalled('peer-recognition') && (
        <PeerRecognition
          isOpen={true}
          onClose={() => setSelectedTool(null)}
        />
      )}

      {selectedTool === 'celebrations' && (
        <TeamAddOnModal
          title="Work Anniversaries & Birthdays Add-on"
          description="Auto-celebrate key dates across the team and build community"
          features={[
            "Sync with team member profiles",
            "Sends in-app shoutouts and celebration banners",
            "Optional gift points reward system",
            "Automated reminders for upcoming celebrations",
            "Builds sense of community and belonging",
            "Strengthens team bonds and morale"
          ]}
          onClose={() => setSelectedTool(null)}
          onInstall={() => handleInstallTool('celebrations')}
          onUninstall={() => handleUninstallTool('celebrations')}
          isInstalled={isToolInstalled('celebrations')}
          isTeamLeader={isTeamLeader}
        />
      )}

      {selectedTool === 'performance-gps' && isToolInstalled('performance-gps') && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[rgba(44,62,80,0.98)] rounded-2xl w-full max-w-4xl shadow-2xl max-h-[90vh] overflow-y-auto flex flex-col">
            <div className="flex items-center justify-between p-6 border-b border-gray-600">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 bg-gradient-to-br from-blue-400 to-blue-600 rounded-2xl flex items-center justify-center">
                  <CustomGPSIcon className="w-8 h-8" size={32} />
                </div>
                <div>
                  <h3 className="text-xl font-semibold text-white">Performance GPS</h3>
                  <p className="text-sm text-gray-400">Live GPS-style team progress tracking</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedTool(null)}
                className="p-2 hover:bg-gray-700 rounded-lg transition-colors"
              >
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>
            <div className="p-6">
              <PerformanceGPSFixed 
                userRole={user?.role as 'Admin' | 'Branch Manager' | 'Coordinator'}
              />
            </div>
          </div>
        </div>
      )}

      {selectedTool === 'performance-gps' && !isToolInstalled('performance-gps') && (
        <TeamAddOnModal
          title="Performance GPS"
          description="Live GPS-style dashboard showing real-time team progress toward goals with animated routes and signals"
          features={[
            "Set team goals with target values and timelines",
            "Live GPS-style visualization with animated routes",
            "Real-time signal tracking from team activities",
            "Progress indicators with ETA calculations",
            "Role-based data sources (branches, departments)",
            "Clean, mobile-optimized interface without clutter"
          ]}
          onClose={() => setSelectedTool(null)}
          onInstall={() => handleInstallTool('performance-gps')}
          onUninstall={() => handleUninstallTool('performance-gps')}
          isInstalled={isToolInstalled('performance-gps')}
          isTeamLeader={isTeamLeader}
        />
      )}
    </div>
  );
};

// Team Add-on Modal Component
interface TeamAddOnModalProps {
  title: string;
  description: string;
  features: string[];
  onClose: () => void;
  onInstall: () => void;
  onUninstall: () => void;
  isInstalled: boolean;
  isTeamLeader: boolean;
}

const TeamAddOnModal: React.FC<TeamAddOnModalProps> = ({ 
  title, 
  description, 
  features, 
  onClose, 
  onInstall,
  onUninstall,
  isInstalled,
  isTeamLeader
}) => {
  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-[rgba(44,62,80,0.98)] rounded-2xl w-full max-w-2xl shadow-2xl max-h-[90vh] overflow-y-auto flex flex-col">
        <div className="flex items-center justify-between p-6 border-b border-gray-600">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 bg-gradient-to-br from-purple-400 to-purple-600 rounded-2xl flex items-center justify-center">
              <Star className="w-8 h-8 text-white" />
            </div>
            <div>
              <h3 className="text-xl font-semibold text-white">{title}</h3>
              <div className="flex items-center gap-2">
                <span className="text-xs px-2 py-0.5 bg-purple-100 dark:bg-purple-900/30 text-purple-400 rounded-full">
                  Team Add-on
                </span>
                <span className="text-xs px-2 py-0.5 bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 rounded-full">
                  Requires Leadership Role
                </span>
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-700/50 rounded-lg transition-colors"
          >
            <X className="w-6 h-6 text-gray-500 dark:text-gray-400" />
          </button>
        </div>
        
        <div className="p-6">
          <p className="text-gray-400 mb-6">
            {description}
          </p>

          <div className="mb-8">
            <h4 className="text-lg font-semibold text-white mb-4">Features & Benefits</h4>
            <ul className="space-y-3">
              {features.map((feature, index) => (
                <li key={index} className="flex items-start gap-3">
                  <div className="w-5 h-5 bg-green-900/30 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                    <div className="w-2 h-2 bg-green-600 rounded-full"></div>
                  </div>
                  <span className="text-sm text-gray-300">{feature}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-4 mb-6">
            <div className="flex items-start gap-3">
              <div className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0">
                ⚠️
              </div>
              <div>
                <h5 className="font-medium text-amber-800 dark:text-amber-400 mb-1">Smart Team Add-on</h5>
                <p className="text-sm text-amber-700 dark:text-amber-300">
                  Anyone can install this add-on, but the scope depends on your role:
                  <br />• <strong>Admin</strong>: Affects entire organization (all employees see content)
                  <br />• <strong>Branch Manager</strong>: Affects their branch (branch members see content)
                  <br />• <strong>Coordinator</strong>: Affects their department (department members see content)
                  <br />• <strong>Employee</strong>: Personal use only
                  <br />Team members automatically see content from all relevant levels with source attribution.
                </p>
              </div>
            </div>
          </div>

          <div className="flex gap-3">
            {!isInstalled ? (
              <button
                onClick={() => {
                  onInstall();
                  onClose();
                }}
                className="flex-1 bg-purple-600 hover:bg-purple-700 text-white px-6 py-3 rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
              >
                <Download className="w-5 h-5" />
                Install Add-on
              </button>
            ) : (
              <>
                <button
                  onClick={onClose}
                  className="flex-1 bg-green-600 hover:bg-green-700 text-white px-6 py-3 rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
                >
                  <Play className="w-5 h-5" />
                  Launch Add-on
                </button>
                <button
                  onClick={() => {
                    onUninstall();
                    onClose();
                  }}
                  className="px-6 py-3 bg-red-900/30 text-red-600 dark:text-red-400 rounded-lg font-medium hover:bg-red-200 dark:hover:bg-red-900/50 transition-colors"
                >
                  Uninstall
                </button>
              </>
            )}
            <button
              onClick={onClose}
              className="px-6 py-3 bg-gray-700 text-gray-300 rounded-lg font-medium hover:bg-gray-700 dark:hover:bg-gray-600 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ToolsMarketplace;