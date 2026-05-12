import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import { apiRequest, queryClient } from '@/lib/queryClient';
import toast from 'react-hot-toast';
import { Search, Star, ChevronDown, Download, Plus } from 'lucide-react';
import DailyInspiration from '@/components/inspiration/DailyInspiration';
import PulseTracker from '@/components/team-addons/PulseTracker';
import UnifiedShoutouts from '@/components/team-addons/UnifiedShoutouts';
import { PerformanceGPSFixed } from '@/components/addons/PerformanceGPSFixed';

interface Tool {
  id: string;
  name: string;
  description: string;
  category: string;
  type: 'team' | 'individual';
  icon: string;
  rating: number;
  downloads: string;
  price: string;
  featured?: boolean;
  hasComponent?: boolean;
}

interface TeamInstall {
  id: number;
  addonId: string;
}

const TOOLS: Tool[] = [
  { id: 'daily-inspiration', name: 'Daily Inspiration', description: 'Get motivational quotes every day to boost your productivity', category: 'Motivation', type: 'individual', icon: '✨', rating: 4.8, downloads: '12K+', price: 'Free', featured: true, hasComponent: true },
  { id: 'pulse-tracker', name: 'Pulse Tracker', description: 'Track team morale and engagement in real-time', category: 'Wellness', type: 'team', icon: '💓', rating: 4.6, downloads: '8K+', price: 'Free', featured: true, hasComponent: true },
  { id: 'unified-shoutouts', name: 'Shoutouts & Celebrations', description: 'Give and receive shoutouts from team members', category: 'Motivation', type: 'team', icon: '🌟', rating: 4.9, downloads: '15K+', price: 'Free', featured: true, hasComponent: true },
  { id: 'performance-gps', name: 'Performance GPS', description: 'Real-time GPS-style dashboard showing team progress', category: 'Productivity', type: 'team', icon: '🎯', rating: 4.8, downloads: '8K+', price: 'Free', featured: true, hasComponent: true },
];

const CATEGORIES = [
  { id: 'all', name: 'All Tools' },
  { id: 'Productivity', name: 'Productivity' },
  { id: 'Motivation', name: 'Motivation' },
  { id: 'Wellness', name: 'Wellness' },
  { id: 'Accounting', name: 'Accounting' },
  { id: 'Entertainment', name: 'Entertainment' },
];

const TYPES = [
  { id: 'all', name: 'All Types' },
  { id: 'team', name: 'Team Tools' },
  { id: 'individual', name: 'Individual Tools' },
];

const STATUS_FILTERS = [
  { id: 'all', name: 'All Status' },
  { id: 'installed', name: 'Installed' },
  { id: 'available', name: 'Available' },
];

export default function Marketplace() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedType, setSelectedType] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [activeTool, setActiveTool] = useState<string | null>(null);
  const [personalInstalls, setPersonalInstalls] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('installedPersonalTools') || '[]');
    } catch {
      return [];
    }
  });

  const { data: teamInstalls = [], refetch: refetchTeamInstalls } = useQuery<TeamInstall[]>({
    queryKey: ['/api/team-addons/installations'],
    retry: false,
    refetchOnWindowFocus: false
  });

  const uninstallMutation = useMutation({
    mutationFn: async (installId: number) => {
      await apiRequest(`/api/team-addons/${installId}`, { method: 'DELETE' });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/team-addons/installations'] });
      toast.success('Tool uninstalled');
    },
    onError: () => {
      toast.error('Failed to uninstall');
    }
  });

  const teamToolIds = teamInstalls.map((t) => t.addonId);
  const installedTools = Array.from(new Set([...personalInstalls, ...teamToolIds]));
  const WORKING_TOOL_IDS = ['daily-inspiration', 'pulse-tracker', 'unified-shoutouts', 'performance-gps'];

  useEffect(() => {
    const openParam = searchParams.get('open');
    if (openParam && WORKING_TOOL_IDS.includes(openParam)) {
      setActiveTool(openParam);
      searchParams.delete('open');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams]);

  const filteredTools = TOOLS.filter(tool => {
    const matchesSearch = tool.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         tool.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'all' || tool.category === selectedCategory;
    const matchesType = selectedType === 'all' || tool.type === selectedType;
    const isInstalled = installedTools.includes(tool.id);
    const matchesStatus = selectedStatus === 'all' || 
                         (selectedStatus === 'installed' && isInstalled) ||
                         (selectedStatus === 'available' && !isInstalled);
    return matchesSearch && matchesCategory && matchesType && matchesStatus;
  });

  const installTool = async (toolId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await apiRequest('/api/team-addons/install', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ addonId: toolId })
      });
      queryClient.invalidateQueries({ queryKey: ['/api/team-addons/installations'] });
      toast.success('Tool installed successfully!');
    } catch {
      const updated = [...personalInstalls, toolId];
      setPersonalInstalls(updated);
      localStorage.setItem('installedPersonalTools', JSON.stringify(updated));
      toast.success('Tool installed successfully!');
    }
  };

  const uninstallTool = (toolId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    
    const teamInstall = teamInstalls.find(t => t.addonId === toolId);
    if (teamInstall) {
      uninstallMutation.mutate(teamInstall.id);
    } else {
      const updated = personalInstalls.filter(id => id !== toolId);
      setPersonalInstalls(updated);
      localStorage.setItem('installedPersonalTools', JSON.stringify(updated));
      toast.success('Tool uninstalled');
    }
  };

  const openTool = (tool: Tool) => {
    if (tool.hasComponent) {
      setActiveTool(tool.id);
    } else {
      toast.success(`Opening ${tool.name}...`);
    }
  };

  const closeTool = () => {
    setActiveTool(null);
  };

  const renderToolComponent = () => {
    if (!activeTool) return null;
    const tool = TOOLS.find(t => t.id === activeTool);
    if (!tool) return null;

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ backgroundColor: 'rgba(0,0,0,0.8)' }}>
        <div className="max-w-4xl w-full max-h-[90vh] overflow-hidden" style={{ backgroundColor: '#0a0a0a', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }}>
          <div className="flex items-center justify-between p-4" style={{ borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 flex items-center justify-center text-2xl" style={{ backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: '8px' }}>
                {tool.icon}
              </div>
              <h3 className="text-lg font-semibold" style={{ color: '#ffffff' }}>{tool.name}</h3>
            </div>
            <button
              onClick={closeTool}
              className="w-8 h-8 flex items-center justify-center transition-colors"
              style={{ color: '#71717a', borderRadius: '4px' }}
            >
              ✕
            </button>
          </div>
          <div className="p-4 overflow-auto max-h-[calc(90vh-80px)]">
            {activeTool === 'daily-inspiration' && <DailyInspiration isActive={true} onToggle={() => {}} />}
            {activeTool === 'pulse-tracker' && <PulseTracker isOpen={true} onClose={closeTool} />}
            {activeTool === 'unified-shoutouts' && <UnifiedShoutouts isOpen={true} onClose={closeTool} />}
            {activeTool === 'performance-gps' && <PerformanceGPSFixed userRole="Coordinator" />}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-full" style={{ backgroundColor: '#000000' }}>
      {/* Header Section */}
      <div className="px-8 py-5" style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-semibold" style={{ color: '#ffffff' }}>
              Marketplace
            </h1>
            <span 
              className="px-2 py-0.5 text-xs font-medium"
              style={{ 
                backgroundColor: 'rgba(129, 140, 248, 0.2)', 
                color: '#818cf8', 
                border: '1px solid rgba(129, 140, 248, 0.3)',
                borderRadius: '4px'
              }}
            >
              {TOOLS.length} PROTOCOLS
            </span>
            <span className="text-sm" style={{ color: '#71717a' }}>
              Secure application and protocol repository.
            </span>
          </div>
          <div className="flex items-center gap-3">
            <button 
              className="flex items-center gap-2 px-4 py-2 text-xs font-medium transition-colors"
              style={{ 
                backgroundColor: 'transparent', 
                color: '#a1a1aa', 
                border: '1px solid rgba(255,255,255,0.15)',
                borderRadius: '4px'
              }}
            >
              <Download className="w-3.5 h-3.5" />
              SYNCHRONIZE
            </button>
            <button 
              className="flex items-center gap-2 px-4 py-2 text-xs font-medium transition-colors"
              style={{ 
                backgroundColor: 'transparent', 
                color: '#ffffff', 
                border: '1px solid rgba(255,255,255,0.25)',
                borderRadius: '4px'
              }}
            >
              <Plus className="w-3.5 h-3.5" />
              REQUEST APP
            </button>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="px-8 py-4" style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
        <div className="flex items-center gap-4">
          {/* Search */}
          <div className="relative" style={{ width: '200px' }}>
            <Search className="absolute left-0 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: '#52525b' }} />
            <input
              type="text"
              placeholder="Query marketplace..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full py-1 pl-6 pr-2 text-sm focus:outline-none"
              style={{ 
                backgroundColor: 'transparent', 
                color: '#a1a1aa',
                border: 'none'
              }}
              data-testid="input-search-tools"
            />
          </div>

          {/* Category Filter */}
          <div className="relative">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="appearance-none px-3 py-1.5 pr-8 text-xs cursor-pointer focus:outline-none"
              style={{ 
                backgroundColor: '#111111', 
                color: '#a1a1aa',
                border: '1px solid rgba(255,255,255,0.2)',
                borderRadius: '4px'
              }}
            >
              {CATEGORIES.map(cat => (
                <option key={cat.id} value={cat.id} style={{ backgroundColor: '#111111', color: '#a1a1aa' }}>
                  {cat.name}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 pointer-events-none" style={{ color: '#52525b' }} />
          </div>

          {/* Type Filter */}
          <div className="relative">
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="appearance-none px-3 py-1.5 pr-8 text-xs cursor-pointer focus:outline-none"
              style={{ 
                backgroundColor: '#111111', 
                color: '#a1a1aa',
                border: '1px solid rgba(255,255,255,0.2)',
                borderRadius: '4px'
              }}
            >
              {TYPES.map(t => (
                <option key={t.id} value={t.id} style={{ backgroundColor: '#111111', color: '#a1a1aa' }}>
                  {t.name}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 pointer-events-none" style={{ color: '#52525b' }} />
          </div>

          {/* Status Filter */}
          <div className="relative">
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="appearance-none px-3 py-1.5 pr-8 text-xs cursor-pointer focus:outline-none"
              style={{ 
                backgroundColor: '#111111', 
                color: '#a1a1aa',
                border: '1px solid rgba(255,255,255,0.2)',
                borderRadius: '4px'
              }}
            >
              {STATUS_FILTERS.map(s => (
                <option key={s.id} value={s.id} style={{ backgroundColor: '#111111', color: '#a1a1aa' }}>
                  {s.name}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 pointer-events-none" style={{ color: '#52525b' }} />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="px-8">
        {/* Table Header */}
        <div 
          className="py-3"
          style={{ 
            display: 'grid', 
            gridTemplateColumns: '1fr 150px 100px 180px',
            gap: '16px',
            borderBottom: '1px solid rgba(255,255,255,0.08)' 
          }}
        >
          <div className="text-xs font-medium uppercase tracking-wider" style={{ color: '#52525b' }}>
            Tool
          </div>
          <div className="text-xs font-medium uppercase tracking-wider" style={{ color: '#52525b' }}>
            Category
          </div>
          <div className="text-xs font-medium uppercase tracking-wider" style={{ color: '#52525b' }}>
            Rating
          </div>
          <div className="text-xs font-medium uppercase tracking-wider text-right" style={{ color: '#52525b' }}>
            Status
          </div>
        </div>

        {/* Table Body */}
        <div>
          {filteredTools.map((tool, index) => {
            const isInstalled = installedTools.includes(tool.id);
            
            return (
              <div 
                key={tool.id}
                onClick={() => isInstalled ? openTool(tool) : null}
                style={{ 
                  display: 'grid',
                  gridTemplateColumns: '1fr 150px 100px 180px',
                  gap: '16px',
                  alignItems: 'center',
                  borderBottom: index < filteredTools.length - 1 ? '1px solid rgba(255,255,255,0.05)' : 'none'
                }}
                className={`py-4 transition-colors ${isInstalled ? 'cursor-pointer' : ''}`}
                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.02)'}
                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                data-testid={`card-tool-${tool.id}`}
              >
                {/* Tool */}
                <div className="flex items-center gap-3 overflow-hidden">
                  <div 
                    className="w-8 h-8 flex items-center justify-center text-lg flex-shrink-0"
                    style={{ 
                      backgroundColor: 'rgba(129, 140, 248, 0.1)', 
                      borderRadius: '4px'
                    }}
                  >
                    {tool.icon}
                  </div>
                  <div className="min-w-0 overflow-hidden">
                    <p className="text-sm font-medium truncate" style={{ color: '#ffffff' }}>{tool.name}</p>
                    <p className="text-xs truncate" style={{ color: '#52525b' }}>{tool.description}</p>
                  </div>
                </div>

                {/* Category */}
                <div>
                  <span className="text-sm" style={{ color: '#71717a' }}>{tool.category}</span>
                </div>

                {/* Rating */}
                <div className="flex items-center gap-1">
                  <Star className="w-3 h-3" style={{ color: '#52525b', fill: '#52525b' }} />
                  <span className="text-sm" style={{ color: '#71717a' }}>{tool.rating}</span>
                </div>

                {/* Status */}
                <div className="flex items-center justify-end gap-2">
                  {isInstalled ? (
                    <>
                      <span className="text-xs font-medium" style={{ color: '#818cf8' }}>
                        INSTALLED
                      </span>
                      <button
                        onClick={(e) => uninstallTool(tool.id, e)}
                        disabled={uninstallMutation.isPending}
                        className="text-xs transition-colors disabled:opacity-50"
                        style={{ color: '#52525b' }}
                        onMouseEnter={(e) => e.currentTarget.style.color = '#ef4444'}
                        onMouseLeave={(e) => e.currentTarget.style.color = '#52525b'}
                        data-testid={`button-uninstall-${tool.id}`}
                      >
                        Uninstall
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="text-xs" style={{ color: '#3f3f46' }}>
                        AVAILABLE
                      </span>
                      <button
                        onClick={(e) => installTool(tool.id, e)}
                        className="px-3 py-1 text-xs font-medium transition-colors"
                        style={{ 
                          backgroundColor: 'transparent', 
                          color: '#ffffff', 
                          border: '1px solid rgba(255,255,255,0.25)',
                          borderRadius: '4px'
                        }}
                        data-testid={`button-install-${tool.id}`}
                      >
                        INSTALL
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}

          {filteredTools.length === 0 && (
            <div className="text-center py-16">
              <p className="text-sm" style={{ color: '#52525b' }}>No tools found matching your criteria.</p>
            </div>
          )}
        </div>
      </div>

      {/* Tool Modal */}
      {renderToolComponent()}
    </div>
  );
}
