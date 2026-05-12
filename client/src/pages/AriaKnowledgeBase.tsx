import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useQuery, useMutation } from '@tanstack/react-query';
import { apiRequest, queryClient } from '@/lib/queryClient';
import {
  Plus, Search, FileText, Link as LinkIcon,
  BookOpen, Brain, Trash2, ChevronDown, ChevronRight,
  FolderOpen, Globe, File, X, Loader2, CheckCircle,
  Database, Package, Edit2, Play, AlertCircle,
  Home, Building, MapPin, BedDouble, Bath, Maximize,
  DollarSign, ExternalLink, Image as ImageIcon, Filter
} from 'lucide-react';
import toast from 'react-hot-toast';

interface KnowledgeItem {
  id: string;
  title: string;
  content: string;
  summary?: string;
  category: string;
  sourceType: string;
  sourceUrl?: string;
  fileName?: string;
  keywords: string[];
  createdAt: string;
  updatedAt: string;
}

interface InventorySource {
  id: string;
  organizationId: string;
  createdByUserId?: string;
  name: string;
  url: string;
  type: string;
  logoUrl?: string;
  scrapeConfig?: any;
  isActive: boolean;
  lastScrapedAt?: string;
  scrapedCount: number;
  lastError?: string;
  scrapeIntervalHours: number;
  createdAt: string;
  updatedAt: string;
}

interface InventoryItem {
  id: string;
  organizationId: string;
  title: string;
  type: string;
  subType?: string;
  address?: string;
  city?: string;
  area?: string;
  country?: string;
  price?: string;
  currency?: string;
  priceType?: string;
  bedrooms?: number;
  bathrooms?: number;
  sizeSqft?: string;
  plotSizeSqft?: string;
  description?: string;
  features?: string[];
  images?: string[];
  documents?: string[];
  status: string;
  availableFrom?: string;
  developer?: string;
  projectName?: string;
  referenceNumber?: string;
  tags?: string[];
  notes?: string;
  sourceId?: string;
  sourceUrl?: string;
  externalId?: string;
  createdAt: string;
  updatedAt: string;
}

const categories = [
  { id: 'company', label: 'Company Info', icon: BookOpen },
  { id: 'policies', label: 'Policies', icon: FileText },
  { id: 'products', label: 'Products', icon: Brain },
  { id: 'inventory', label: 'Inventory', icon: FolderOpen },
  { id: 'training', label: 'Training', icon: File },
  { id: 'faq', label: 'FAQs', icon: Globe },
  { id: 'other', label: 'Other', icon: File }
];

const formatTimeAgo = (dateString: string) => {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);
  const diffWeeks = Math.floor(diffDays / 7);

  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return `${diffWeeks}w ago`;
};

const formatPrice = (price?: string, currency?: string) => {
  if (!price) return 'N/A';
  const num = parseFloat(price);
  if (isNaN(num)) return price;
  const cur = currency || 'AED';
  if (num >= 1000000) return `${cur} ${(num / 1000000).toFixed(1)}M`;
  if (num >= 1000) return `${cur} ${(num / 1000).toFixed(0)}K`;
  return `${cur} ${num.toLocaleString()}`;
};

type TabType = 'knowledge' | 'sources' | 'inventory';

export default function AriaKnowledgeBase() {
  const { user } = useAuth();
  const location = useLocation();
  const getTabFromUrl = () => {
    const params = new URLSearchParams(location.search);
    return (params.get('tab') as TabType) || 'knowledge';
  };
  const [activeTab, setActiveTab] = useState<TabType>(getTabFromUrl);

  useEffect(() => {
    setActiveTab(getTabFromUrl());
  }, [location.search]);

  const isManager = ['Admin', 'Organization Owner', 'Branch Manager', 'Coordinator'].includes(user?.role || '');

  if (!isManager) {
    return (
      <div className="flex items-center justify-center h-[60vh]" style={{ backgroundColor: 'var(--theme-bg-secondary)' }}>
        <div className="text-center">
          <Brain className="w-12 h-12 mx-auto mb-4 text-[var(--theme-text-dim)]" />
          <h2 className="text-xl font-semibold mb-2 text-[var(--theme-text-primary)]">Manager Access Required</h2>
          <p className="text-[var(--theme-text-muted)]">Only managers can access the Amani Knowledge Base.</p>
        </div>
      </div>
    );
  }

  const tabs: { id: TabType; label: string; icon: any }[] = [
    { id: 'knowledge', label: 'Knowledge', icon: BookOpen },
    { id: 'sources', label: 'Inventory Sources', icon: Database },
    { id: 'inventory', label: 'Inventory', icon: Package },
  ];

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--theme-bg-secondary)' }}>
      <div className="px-6 py-6" style={{ borderBottom: '1px solid var(--theme-border)' }}>
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3 mb-1">
              <Brain className="w-5 h-5 text-[var(--theme-accent)]" />
              <h1 className="text-xl font-semibold text-[var(--theme-text-primary)]">Amani Knowledge</h1>
            </div>
            <div className="flex items-center gap-2">
              {tabs.map(tab => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-full transition-all"
                    style={{
                      backgroundColor: isActive ? 'var(--theme-accent)' : 'transparent',
                      color: isActive ? 'var(--theme-accent-on)' : 'var(--theme-text-muted)',
                      border: isActive ? 'none' : '1px solid var(--theme-border-strong)',
                    }}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {activeTab === 'knowledge' && <KnowledgeTab />}
      {activeTab === 'sources' && <InventorySourcesTab />}
      {activeTab === 'inventory' && <InventoryTab />}
    </div>
  );
}

function KnowledgeTab() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [expandedItem, setExpandedItem] = useState<string | null>(null);

  const { data: knowledge = [], isLoading } = useQuery({
    queryKey: ['/api/aria360/knowledge', searchQuery],
    queryFn: async () => {
      const response = await apiRequest(`/api/aria360/knowledge?q=${encodeURIComponent(searchQuery)}`);
      return response as KnowledgeItem[];
    }
  });

  const deleteKnowledge = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest(`/api/aria360/knowledge/${id}`, {
        method: 'DELETE'
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/aria360/knowledge'] });
      toast.success('Knowledge item deleted');
    },
    onError: () => {
      toast.error('Failed to delete');
    }
  });

  const filteredKnowledge = knowledge.filter(item =>
    !selectedCategory || item.category === selectedCategory
  );

  const getCategoryLabel = (categoryId: string) => {
    const cat = categories.find(c => c.id === categoryId);
    return cat?.label || 'Other';
  };

  const getSourceIcon = (sourceType: string) => {
    if (sourceType === 'url') return <LinkIcon className="w-4 h-4 text-[var(--theme-accent)]" />;
    if (sourceType === 'file') return <File className="w-4 h-4 text-[var(--theme-accent)]" />;
    return <FileText className="w-4 h-4 text-[var(--theme-accent)]" />;
  };

  return (
    <>
      <div className="px-6 py-3" style={{ borderBottom: '1px solid var(--theme-border)' }}>
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <button
                onClick={() => setSelectedCategory(null)}
                className="px-3.5 py-1.5 text-sm font-medium transition-all rounded-full whitespace-nowrap flex items-center gap-1.5"
                style={{
                  backgroundColor: !selectedCategory ? 'var(--theme-accent)' : 'transparent',
                  color: !selectedCategory ? 'var(--theme-accent-on)' : 'var(--theme-text-muted)',
                  border: !selectedCategory ? 'none' : '1px solid var(--theme-border-strong)',
                }}
              >
                <FolderOpen className="w-3.5 h-3.5" />
                All
                <span className="text-xs opacity-70">{knowledge.length}</span>
              </button>
              {categories.map(cat => {
                const count = knowledge.filter(k => k.category === cat.id).length;
                const isActive = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    onClick={() => setSelectedCategory(cat.id)}
                    className="px-3.5 py-1.5 text-sm font-medium transition-all rounded-full whitespace-nowrap flex items-center gap-1.5"
                    style={{
                      backgroundColor: isActive ? 'var(--theme-accent)' : 'transparent',
                      color: isActive ? 'var(--theme-accent-on)' : 'var(--theme-text-muted)',
                      border: isActive ? 'none' : '1px solid var(--theme-border-strong)',
                    }}
                  >
                    {cat.label}
                    {count > 0 && <span className="text-xs opacity-70">{count}</span>}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-3 flex-shrink-0">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--theme-text-muted)]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search knowledge..."
                  className="w-56 py-2 pl-9 pr-3 text-sm rounded-lg bg-[var(--theme-bg-tertiary)] border border-white/[0.08] text-[var(--theme-text-primary)] placeholder-[var(--theme-text-dim)] focus:outline-none focus:border-[#8ab4f8]/50"
                  data-testid="input-search-knowledge"
                />
              </div>
              <button
                onClick={() => setShowAddModal(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-full text-sm font-medium bg-[var(--theme-accent)] text-[var(--theme-accent-on)] hover:bg-[var(--theme-accent-hover)] transition-colors"
                data-testid="button-add-knowledge"
              >
                <Plus className="w-4 h-4" />
                Add Knowledge
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="px-6 py-5">
        <div className="max-w-6xl mx-auto">
          {isLoading ? (
            <div className="flex items-center justify-center h-48">
              <Loader2 className="w-8 h-8 animate-spin text-[var(--theme-accent)]" />
            </div>
          ) : filteredKnowledge.length === 0 ? (
            <div className="text-center py-16">
              <BookOpen className="w-10 h-10 mx-auto mb-4 text-[var(--theme-text-dim)]" />
              <h3 className="text-base font-medium mb-2 text-[var(--theme-text-primary)]">No knowledge found</h3>
              <p className="text-sm text-[var(--theme-text-muted)] mb-5">Add company info, policies, or training materials for Amani to learn from.</p>
              <button
                onClick={() => setShowAddModal(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-full bg-[var(--theme-accent)] text-[var(--theme-accent-on)] hover:bg-[var(--theme-accent-hover)] transition-colors"
              >
                <Plus className="w-4 h-4" />
                Add First Entry
              </button>
            </div>
          ) : (
            <div className="bg-[var(--theme-bg-tertiary)] rounded-xl border border-white/[0.06] overflow-hidden">
              <div className="px-5 py-2.5 border-b border-white/[0.04] bg-[var(--theme-bg-tertiary)]">
                <div className="grid grid-cols-12 gap-3 items-center">
                  <div className="col-span-5 text-xs font-medium text-[var(--theme-text-muted)] uppercase tracking-wider">Title</div>
                  <div className="col-span-2 text-xs font-medium text-[var(--theme-text-muted)] uppercase tracking-wider">Category</div>
                  <div className="col-span-2 text-xs font-medium text-[var(--theme-text-muted)] uppercase tracking-wider">Type</div>
                  <div className="col-span-2 text-xs font-medium text-[var(--theme-text-muted)] uppercase tracking-wider">Updated</div>
                  <div className="col-span-1 text-xs font-medium text-[var(--theme-text-muted)] uppercase tracking-wider text-right">Actions</div>
                </div>
              </div>

              {filteredKnowledge.map((item) => (
                <div key={item.id}>
                  <div
                    className="grid grid-cols-12 gap-3 items-center px-5 py-3.5 border-b border-white/[0.04] hover:bg-white/[0.02] transition-colors cursor-pointer"
                    onClick={() => setExpandedItem(expandedItem === item.id ? null : item.id)}
                  >
                    <div className="col-span-5 flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-[#8ab4f8]/10 flex items-center justify-center flex-shrink-0">
                        {getSourceIcon(item.sourceType)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[var(--theme-text-primary)] truncate">{item.title}</p>
                        <p className="text-xs text-[var(--theme-text-muted)] truncate">
                          {item.summary || item.content.slice(0, 80)}
                        </p>
                      </div>
                    </div>
                    <div className="col-span-2">
                      <span className="text-xs font-medium text-[var(--theme-text-muted)] bg-white/[0.05] px-2 py-0.5 rounded border border-white/[0.06]">
                        {getCategoryLabel(item.category)}
                      </span>
                    </div>
                    <div className="col-span-2">
                      <span className="text-xs text-[var(--theme-text-muted)] capitalize">{item.sourceType}</span>
                    </div>
                    <div className="col-span-2">
                      <span className="text-xs text-[var(--theme-text-muted)]">
                        {formatTimeAgo(item.updatedAt || item.createdAt)}
                      </span>
                    </div>
                    <div className="col-span-1 flex items-center justify-end gap-1">
                      <button
                        onClick={(e) => { e.stopPropagation(); deleteKnowledge.mutate(item.id); }}
                        className="p-1.5 rounded-lg hover:bg-red-500/10 text-[var(--theme-text-muted)] hover:text-red-400 transition-colors"
                        title="Delete"
                        data-testid={`button-delete-knowledge-${item.id}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <ChevronRight
                        className="w-4 h-4 text-[var(--theme-text-dim)] transition-transform"
                        style={{ transform: expandedItem === item.id ? 'rotate(90deg)' : 'rotate(0deg)' }}
                      />
                    </div>
                  </div>

                  {expandedItem === item.id && (
                    <div className="px-5 py-4 bg-[var(--theme-bg-tertiary)] border-b border-white/[0.04]">
                      <div className="ml-11">
                        <p className="text-xs font-medium text-[var(--theme-text-muted)] uppercase tracking-wider mb-2">Content</p>
                        <p className="text-sm text-[#e3e3e3]/80 whitespace-pre-wrap leading-relaxed">{item.content}</p>
                        {item.keywords && item.keywords.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mt-4">
                            {item.keywords.map((keyword, idx) => (
                              <span
                                key={idx}
                                className="text-xs px-2 py-0.5 rounded bg-[#8ab4f8]/10 text-[var(--theme-accent)] border border-[#8ab4f8]/20"
                              >
                                {keyword}
                              </span>
                            ))}
                          </div>
                        )}
                        {item.sourceUrl && (
                          <div className="mt-3 flex items-center gap-2">
                            <LinkIcon className="w-3.5 h-3.5 text-[var(--theme-text-muted)]" />
                            <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-[var(--theme-accent)] hover:underline">
                              {item.sourceUrl}
                            </a>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {showAddModal && <AddKnowledgeModal onClose={() => setShowAddModal(false)} />}
    </>
  );
}

function InventorySourcesTab() {
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingSource, setEditingSource] = useState<InventorySource | null>(null);
  const [scrapingIds, setScrapingIds] = useState<Set<string>>(new Set());

  const { data: sources = [], isLoading } = useQuery({
    queryKey: ['/api/inventory-sources'],
    queryFn: async () => {
      const response = await apiRequest('/api/inventory-sources');
      return response as InventorySource[];
    }
  });

  const deleteSource = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest(`/api/inventory-sources/${id}`, { method: 'DELETE' });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/inventory-sources'] });
      toast.success('Source deleted');
    },
    onError: () => {
      toast.error('Failed to delete source');
    }
  });

  const triggerScrape = async (id: string) => {
    setScrapingIds(prev => new Set(prev).add(id));
    try {
      await apiRequest(`/api/inventory-sources/${id}/scrape`, { method: 'POST' });
      queryClient.invalidateQueries({ queryKey: ['/api/inventory-sources'] });
      queryClient.invalidateQueries({ queryKey: ['/api/inventory'] });
      toast.success('Scrape completed');
    } catch {
      toast.error('Scrape failed');
    } finally {
      setScrapingIds(prev => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case 'portal': return 'Portal';
      case 'own_website': return 'Own Website';
      case 'mls': return 'MLS';
      default: return type;
    }
  };

  return (
    <>
      <div className="px-6 py-3" style={{ borderBottom: '1px solid var(--theme-border)' }}>
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <p className="text-sm text-[var(--theme-text-muted)]">
            Manage portal sources for property listing scraping
          </p>
          <button
            onClick={() => { setEditingSource(null); setShowAddModal(true); }}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-full text-sm font-medium bg-[var(--theme-accent)] text-[var(--theme-accent-on)] hover:bg-[var(--theme-accent-hover)] transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Source
          </button>
        </div>
      </div>

      <div className="px-6 py-5">
        <div className="max-w-6xl mx-auto">
          {isLoading ? (
            <div className="flex items-center justify-center h-48">
              <Loader2 className="w-8 h-8 animate-spin text-[var(--theme-accent)]" />
            </div>
          ) : sources.length === 0 ? (
            <div className="text-center py-16">
              <Database className="w-10 h-10 mx-auto mb-4 text-[var(--theme-text-dim)]" />
              <h3 className="text-base font-medium mb-2 text-[var(--theme-text-primary)]">No sources added</h3>
              <p className="text-sm text-[var(--theme-text-muted)] mb-5">Add portal URLs like Property Finder or Bayut to scrape listings.</p>
              <button
                onClick={() => { setEditingSource(null); setShowAddModal(true); }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-full bg-[var(--theme-accent)] text-[var(--theme-accent-on)] hover:bg-[var(--theme-accent-hover)] transition-colors"
              >
                <Plus className="w-4 h-4" />
                Add First Source
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {sources.map(source => (
                <div
                  key={source.id}
                  className="bg-[var(--theme-bg-tertiary)] rounded-xl border border-white/[0.06] p-5 flex flex-col gap-3"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-lg bg-[#8ab4f8]/10 flex items-center justify-center flex-shrink-0">
                        <Globe className="w-5 h-5 text-[var(--theme-accent)]" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[var(--theme-text-primary)] truncate">{source.name}</p>
                        <p className="text-xs text-[var(--theme-text-muted)] truncate">{source.url}</p>
                      </div>
                    </div>
                    <span
                      className="text-xs font-medium px-2 py-0.5 rounded-full flex-shrink-0"
                      style={{
                        backgroundColor: source.isActive ? 'rgba(52,211,153,0.1)' : 'rgba(239,68,68,0.1)',
                        color: source.isActive ? '#34d399' : '#ef4444',
                        border: `1px solid ${source.isActive ? 'rgba(52,211,153,0.2)' : 'rgba(239,68,68,0.2)'}`,
                      }}
                    >
                      {source.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="bg-[var(--theme-bg-secondary)] rounded-lg px-3 py-2">
                      <p className="text-[10px] text-[var(--theme-text-muted)] uppercase tracking-wider">Type</p>
                      <p className="text-xs text-[var(--theme-text-primary)] font-medium">{getTypeLabel(source.type)}</p>
                    </div>
                    <div className="bg-[var(--theme-bg-secondary)] rounded-lg px-3 py-2">
                      <p className="text-[10px] text-[var(--theme-text-muted)] uppercase tracking-wider">Listings</p>
                      <p className="text-xs text-[var(--theme-text-primary)] font-medium">{source.scrapedCount || 0}</p>
                    </div>
                    <div className="bg-[var(--theme-bg-secondary)] rounded-lg px-3 py-2">
                      <p className="text-[10px] text-[var(--theme-text-muted)] uppercase tracking-wider">Last Scraped</p>
                      <p className="text-xs text-[var(--theme-text-primary)] font-medium">
                        {source.lastScrapedAt ? formatTimeAgo(source.lastScrapedAt) : 'Never'}
                      </p>
                    </div>
                    <div className="bg-[var(--theme-bg-secondary)] rounded-lg px-3 py-2">
                      <p className="text-[10px] text-[var(--theme-text-muted)] uppercase tracking-wider">Interval</p>
                      <p className="text-xs text-[var(--theme-text-primary)] font-medium">{source.scrapeIntervalHours}h</p>
                    </div>
                  </div>

                  {source.lastError && (
                    <div className="flex items-start gap-2 bg-red-500/5 border border-red-500/10 rounded-lg px-3 py-2">
                      <AlertCircle className="w-3.5 h-3.5 text-red-400 flex-shrink-0 mt-0.5" />
                      <p className="text-xs text-red-400 line-clamp-2">{source.lastError}</p>
                    </div>
                  )}

                  <div className="flex items-center gap-2 pt-1 border-t border-white/[0.04]">
                    <button
                      onClick={() => triggerScrape(source.id)}
                      disabled={scrapingIds.has(source.id)}
                      className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#8ab4f8]/10 text-[var(--theme-accent)] hover:bg-[#8ab4f8]/20 transition-colors disabled:opacity-50"
                    >
                      {scrapingIds.has(source.id) ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Play className="w-3.5 h-3.5" />
                      )}
                      {scrapingIds.has(source.id) ? 'Scraping...' : 'Scrape Now'}
                    </button>
                    <button
                      onClick={() => { setEditingSource(source); setShowAddModal(true); }}
                      className="p-1.5 rounded-lg hover:bg-white/[0.05] text-[var(--theme-text-muted)] hover:text-[var(--theme-text-primary)] transition-colors"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => deleteSource.mutate(source.id)}
                      className="p-1.5 rounded-lg hover:bg-red-500/10 text-[var(--theme-text-muted)] hover:text-red-400 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {showAddModal && (
        <AddEditSourceModal
          source={editingSource}
          onClose={() => { setShowAddModal(false); setEditingSource(null); }}
        />
      )}
    </>
  );
}

function InventoryTab() {
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);
  const [filters, setFilters] = useState({
    type: '',
    bedrooms: '',
    area: '',
    priceMin: '',
    priceMax: '',
    sourceId: '',
  });
  const [showFilters, setShowFilters] = useState(false);

  const { data: inventoryItems = [], isLoading } = useQuery({
    queryKey: ['/api/inventory'],
    queryFn: async () => {
      const response = await apiRequest('/api/inventory');
      return response as InventoryItem[];
    }
  });

  const { data: sources = [] } = useQuery({
    queryKey: ['/api/inventory-sources'],
    queryFn: async () => {
      const response = await apiRequest('/api/inventory-sources');
      return response as InventorySource[];
    }
  });

  const filteredItems = inventoryItems.filter(item => {
    if (filters.type && item.type !== filters.type) return false;
    if (filters.bedrooms && item.bedrooms !== parseInt(filters.bedrooms)) return false;
    if (filters.area && item.area !== filters.area) return false;
    if (filters.priceMin && parseFloat(item.price || '0') < parseFloat(filters.priceMin)) return false;
    if (filters.priceMax && parseFloat(item.price || '0') > parseFloat(filters.priceMax)) return false;
    if (filters.sourceId && item.sourceId !== filters.sourceId) return false;
    return true;
  });

  const uniqueTypes = Array.from(new Set(inventoryItems.map(i => i.type).filter(Boolean)));
  const uniqueAreas = Array.from(new Set(inventoryItems.map(i => i.area).filter(Boolean) as string[]));

  return (
    <>
      <div className="px-6 py-3" style={{ borderBottom: '1px solid var(--theme-border)' }}>
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowFilters(!showFilters)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg transition-colors"
              style={{
                backgroundColor: showFilters ? 'var(--theme-accent)' : 'var(--theme-bg-tertiary)',
                color: showFilters ? 'var(--theme-accent-on)' : 'var(--theme-text-muted)',
              }}
            >
              <Filter className="w-3.5 h-3.5" />
              Filters
            </button>
            <span className="text-xs text-[var(--theme-text-muted)]">
              {filteredItems.length} of {inventoryItems.length} properties
            </span>
          </div>
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-full text-sm font-medium bg-[var(--theme-accent)] text-[var(--theme-accent-on)] hover:bg-[var(--theme-accent-hover)] transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Property
          </button>
        </div>
      </div>

      {showFilters && (
        <div className="px-6 py-3" style={{ borderBottom: '1px solid var(--theme-border)', backgroundColor: 'var(--theme-bg-tertiary)' }}>
          <div className="max-w-6xl mx-auto flex flex-wrap items-center gap-3">
            <select
              value={filters.type}
              onChange={e => setFilters(f => ({ ...f, type: e.target.value }))}
              className="appearance-none px-3 py-1.5 text-xs rounded-lg bg-[var(--theme-bg-tertiary)] border border-white/[0.08] text-[var(--theme-text-primary)] focus:outline-none focus:border-[#8ab4f8]/50"
            >
              <option value="">All Types</option>
              {uniqueTypes.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
            <select
              value={filters.bedrooms}
              onChange={e => setFilters(f => ({ ...f, bedrooms: e.target.value }))}
              className="appearance-none px-3 py-1.5 text-xs rounded-lg bg-[var(--theme-bg-tertiary)] border border-white/[0.08] text-[var(--theme-text-primary)] focus:outline-none focus:border-[#8ab4f8]/50"
            >
              <option value="">All Bedrooms</option>
              {[0,1,2,3,4,5,6,7].map(n => <option key={n} value={n}>{n === 0 ? 'Studio' : `${n} BR`}</option>)}
            </select>
            <select
              value={filters.area}
              onChange={e => setFilters(f => ({ ...f, area: e.target.value }))}
              className="appearance-none px-3 py-1.5 text-xs rounded-lg bg-[var(--theme-bg-tertiary)] border border-white/[0.08] text-[var(--theme-text-primary)] focus:outline-none focus:border-[#8ab4f8]/50"
            >
              <option value="">All Areas</option>
              {uniqueAreas.map(a => <option key={a} value={a}>{a}</option>)}
            </select>
            <input
              type="number"
              placeholder="Min Price"
              value={filters.priceMin}
              onChange={e => setFilters(f => ({ ...f, priceMin: e.target.value }))}
              className="w-28 px-3 py-1.5 text-xs rounded-lg bg-[var(--theme-bg-tertiary)] border border-white/[0.08] text-[var(--theme-text-primary)] placeholder-[var(--theme-text-dim)] focus:outline-none focus:border-[#8ab4f8]/50"
            />
            <input
              type="number"
              placeholder="Max Price"
              value={filters.priceMax}
              onChange={e => setFilters(f => ({ ...f, priceMax: e.target.value }))}
              className="w-28 px-3 py-1.5 text-xs rounded-lg bg-[var(--theme-bg-tertiary)] border border-white/[0.08] text-[var(--theme-text-primary)] placeholder-[var(--theme-text-dim)] focus:outline-none focus:border-[#8ab4f8]/50"
            />
            <select
              value={filters.sourceId}
              onChange={e => setFilters(f => ({ ...f, sourceId: e.target.value }))}
              className="appearance-none px-3 py-1.5 text-xs rounded-lg bg-[var(--theme-bg-tertiary)] border border-white/[0.08] text-[var(--theme-text-primary)] focus:outline-none focus:border-[#8ab4f8]/50"
            >
              <option value="">All Sources</option>
              {sources.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <button
              onClick={() => setFilters({ type: '', bedrooms: '', area: '', priceMin: '', priceMax: '', sourceId: '' })}
              className="px-3 py-1.5 text-xs rounded-lg text-[var(--theme-text-muted)] hover:text-[var(--theme-text-primary)] hover:bg-white/[0.05] transition-colors"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      <div className="px-6 py-5">
        <div className="max-w-6xl mx-auto">
          {isLoading ? (
            <div className="flex items-center justify-center h-48">
              <Loader2 className="w-8 h-8 animate-spin text-[var(--theme-accent)]" />
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="text-center py-16">
              <Home className="w-10 h-10 mx-auto mb-4 text-[var(--theme-text-dim)]" />
              <h3 className="text-base font-medium mb-2 text-[var(--theme-text-primary)]">No properties found</h3>
              <p className="text-sm text-[var(--theme-text-muted)] mb-5">Add properties manually or scrape from portal sources.</p>
              <button
                onClick={() => setShowAddModal(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-full bg-[var(--theme-accent)] text-[var(--theme-accent-on)] hover:bg-[var(--theme-accent-hover)] transition-colors"
              >
                <Plus className="w-4 h-4" />
                Add Property
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredItems.map(item => {
                const images = Array.isArray(item.images) ? item.images : [];
                const firstImage = images.length > 0 ? images[0] : null;

                return (
                  <div
                    key={item.id}
                    onClick={() => setSelectedItem(item)}
                    className="bg-[var(--theme-bg-tertiary)] rounded-xl border border-white/[0.06] overflow-hidden cursor-pointer hover:border-[#8ab4f8]/30 transition-all group"
                  >
                    <div className="aspect-[16/10] bg-[var(--theme-bg-tertiary)] relative overflow-hidden">
                      {firstImage ? (
                        <img
                          src={firstImage as string}
                          alt={item.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <ImageIcon className="w-8 h-8 text-[var(--theme-text-dim)]" />
                        </div>
                      )}
                      <div className="absolute top-2 left-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[var(--theme-accent)] text-[var(--theme-accent-on)]">
                          {item.priceType === 'rent' ? 'Rent' : 'Sale'}
                        </span>
                      </div>
                      <div className="absolute top-2 right-2">
                        <span
                          className="text-[10px] font-medium px-2 py-0.5 rounded"
                          style={{
                            backgroundColor: item.status === 'available' ? 'rgba(52,211,153,0.9)' : 'rgba(251,191,36,0.9)',
                            color: 'var(--theme-accent-on)',
                          }}
                        >
                          {item.status}
                        </span>
                      </div>
                    </div>
                    <div className="p-3.5">
                      <p className="text-sm font-semibold text-[var(--theme-text-primary)] truncate mb-1">{item.title}</p>
                      {item.area && (
                        <div className="flex items-center gap-1 mb-2">
                          <MapPin className="w-3 h-3 text-[var(--theme-text-muted)]" />
                          <p className="text-xs text-[var(--theme-text-muted)] truncate">{item.area}{item.city ? `, ${item.city}` : ''}</p>
                        </div>
                      )}
                      <p className="text-base font-bold text-[var(--theme-accent)] mb-2">
                        {formatPrice(item.price, item.currency)}
                        {item.priceType === 'rent' && <span className="text-xs font-normal text-[var(--theme-text-muted)]">/yr</span>}
                      </p>
                      <div className="flex items-center gap-3 text-[var(--theme-text-muted)]">
                        {item.bedrooms !== undefined && item.bedrooms !== null && (
                          <div className="flex items-center gap-1">
                            <BedDouble className="w-3.5 h-3.5" />
                            <span className="text-xs">{item.bedrooms}</span>
                          </div>
                        )}
                        {item.bathrooms !== undefined && item.bathrooms !== null && (
                          <div className="flex items-center gap-1">
                            <Bath className="w-3.5 h-3.5" />
                            <span className="text-xs">{item.bathrooms}</span>
                          </div>
                        )}
                        {item.sizeSqft && (
                          <div className="flex items-center gap-1">
                            <Maximize className="w-3.5 h-3.5" />
                            <span className="text-xs">{parseFloat(item.sizeSqft).toLocaleString()} sqft</span>
                          </div>
                        )}
                      </div>
                      <div className="mt-2 pt-2 border-t border-white/[0.04] flex items-center justify-between">
                        <span className="text-[10px] text-[var(--theme-text-muted)] capitalize">{item.type}</span>
                        <button
                          onClick={(e) => { e.stopPropagation(); setEditingItem(item); }}
                          className="p-1 rounded hover:bg-white/[0.08] text-[var(--theme-text-muted)] hover:text-[var(--theme-accent)] transition-colors"
                          title="Edit property"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {(showAddModal || editingItem) && (
        <AddPropertyModal
          editItem={editingItem}
          onClose={() => { setShowAddModal(false); setEditingItem(null); }}
        />
      )}
      {selectedItem && (
        <PropertyDetailModal
          item={selectedItem}
          onClose={() => setSelectedItem(null)}
          onEdit={(item) => { setSelectedItem(null); setEditingItem(item); }}
        />
      )}
    </>
  );
}

function AddKnowledgeModal({ onClose }: { onClose: () => void }) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!title.trim() || !content.trim() || !category) {
      toast.error('Please fill in all required fields');
      return;
    }

    setIsSubmitting(true);
    try {
      await apiRequest('/api/aria360/knowledge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          content,
          category,
          sourceType: 'text'
        })
      });

      queryClient.invalidateQueries({ queryKey: ['/api/aria360/knowledge'] });
      toast.success('Knowledge added successfully!');
      onClose();
    } catch (error: any) {
      toast.error(error.message || 'Failed to add knowledge');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 flex items-center justify-center z-50 p-4" style={{ backgroundColor: 'var(--theme-overlay)' }}>
      <div className="w-full max-w-xl bg-[var(--theme-bg-tertiary)] rounded-xl border border-white/[0.1] shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.06]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#8ab4f8]/10 flex items-center justify-center">
              <Brain className="w-5 h-5 text-[var(--theme-accent)]" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[var(--theme-text-primary)]">Add Knowledge</h3>
              <p className="text-xs text-[var(--theme-text-muted)]">Teach Amani something new</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/[0.05] text-[var(--theme-text-muted)] hover:text-[var(--theme-text-primary)] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">Title *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Company Values & Mission"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[var(--theme-bg-secondary)] border border-white/[0.08] text-[var(--theme-text-primary)] placeholder-[var(--theme-text-dim)] focus:outline-none focus:border-[#8ab4f8]/50"
              data-testid="input-knowledge-title"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">Category *</label>
            <div className="relative">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full appearance-none px-3.5 py-2.5 text-sm rounded-lg bg-[var(--theme-bg-secondary)] border border-white/[0.08] text-[var(--theme-text-primary)] cursor-pointer focus:outline-none focus:border-[#8ab4f8]/50"
                data-testid="select-knowledge-category"
              >
                <option value="" className="bg-[var(--theme-bg-tertiary)] text-[var(--theme-text-muted)]">Select a category...</option>
                {categories.map(cat => (
                  <option key={cat.id} value={cat.id} className="bg-[var(--theme-bg-tertiary)] text-[var(--theme-text-primary)]">{cat.label}</option>
                ))}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none text-[var(--theme-text-muted)]" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">Content *</label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={8}
              placeholder="Paste or type the knowledge content here..."
              className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[var(--theme-bg-secondary)] border border-white/[0.08] text-[var(--theme-text-primary)] placeholder-[var(--theme-text-dim)] resize-none focus:outline-none focus:border-[#8ab4f8]/50"
              data-testid="textarea-knowledge-content"
            />
            <p className="text-xs text-[var(--theme-text-dim)] mt-1">{content.length} characters</p>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              onClick={onClose}
              className="flex-1 py-2.5 font-medium text-sm rounded-full bg-[var(--theme-bg-secondary)] text-[var(--theme-text-muted)] hover:bg-white/[0.08] transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="flex-1 py-2.5 font-medium text-sm rounded-full flex items-center justify-center gap-2 bg-[var(--theme-accent)] text-[var(--theme-accent-on)] hover:bg-[var(--theme-accent-hover)] transition-colors disabled:opacity-50"
              data-testid="button-save-knowledge"
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle className="w-4 h-4" />
              )}
              Save Knowledge
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function AddEditSourceModal({ source, onClose }: { source: InventorySource | null; onClose: () => void }) {
  const [name, setName] = useState(source?.name || '');
  const [url, setUrl] = useState(source?.url || '');
  const [type, setType] = useState(source?.type || 'portal');
  const [scrapeIntervalHours, setScrapeIntervalHours] = useState(source?.scrapeIntervalHours?.toString() || '24');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!name.trim() || !url.trim()) {
      toast.error('Name and URL are required');
      return;
    }

    setIsSubmitting(true);
    try {
      if (source) {
        await apiRequest(`/api/inventory-sources/${source.id}`, {
          method: 'PUT',
          body: JSON.stringify({ name, url, type, scrapeIntervalHours: parseInt(scrapeIntervalHours) || 24 })
        });
        toast.success('Source updated');
      } else {
        await apiRequest('/api/inventory-sources', {
          method: 'POST',
          body: JSON.stringify({ name, url, type, scrapeIntervalHours: parseInt(scrapeIntervalHours) || 24 })
        });
        toast.success('Source added');
      }
      queryClient.invalidateQueries({ queryKey: ['/api/inventory-sources'] });
      onClose();
    } catch (error: any) {
      toast.error(error.message || 'Failed to save source');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 flex items-center justify-center z-50 p-4" style={{ backgroundColor: 'var(--theme-overlay)' }}>
      <div className="w-full max-w-md bg-[var(--theme-bg-tertiary)] rounded-xl border border-white/[0.1] shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.06]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#8ab4f8]/10 flex items-center justify-center">
              <Database className="w-5 h-5 text-[var(--theme-accent)]" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[var(--theme-text-primary)]">{source ? 'Edit Source' : 'Add Source'}</h3>
              <p className="text-xs text-[var(--theme-text-muted)]">Configure a portal or listing source</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/[0.05] text-[var(--theme-text-muted)] hover:text-[var(--theme-text-primary)] transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">Name *</label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g., Property Finder"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[var(--theme-bg-secondary)] border border-white/[0.08] text-[var(--theme-text-primary)] placeholder-[var(--theme-text-dim)] focus:outline-none focus:border-[#8ab4f8]/50"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">URL *</label>
            <input
              type="url"
              value={url}
              onChange={e => setUrl(e.target.value)}
              placeholder="https://www.propertyfinder.ae/..."
              className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[var(--theme-bg-secondary)] border border-white/[0.08] text-[var(--theme-text-primary)] placeholder-[var(--theme-text-dim)] focus:outline-none focus:border-[#8ab4f8]/50"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">Type</label>
            <div className="relative">
              <select
                value={type}
                onChange={e => setType(e.target.value)}
                className="w-full appearance-none px-3.5 py-2.5 text-sm rounded-lg bg-[var(--theme-bg-secondary)] border border-white/[0.08] text-[var(--theme-text-primary)] cursor-pointer focus:outline-none focus:border-[#8ab4f8]/50"
              >
                <option value="portal" className="bg-[var(--theme-bg-tertiary)]">Portal</option>
                <option value="own_website" className="bg-[var(--theme-bg-tertiary)]">Own Website</option>
                <option value="mls" className="bg-[var(--theme-bg-tertiary)]">MLS</option>
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none text-[var(--theme-text-muted)]" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">Scrape Interval (hours)</label>
            <input
              type="number"
              min="1"
              value={scrapeIntervalHours}
              onChange={e => setScrapeIntervalHours(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[var(--theme-bg-secondary)] border border-white/[0.08] text-[var(--theme-text-primary)] focus:outline-none focus:border-[#8ab4f8]/50"
            />
          </div>

          <div className="flex gap-3 pt-2">
            <button
              onClick={onClose}
              className="flex-1 py-2.5 font-medium text-sm rounded-full bg-[var(--theme-bg-secondary)] text-[var(--theme-text-muted)] hover:bg-white/[0.08] transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="flex-1 py-2.5 font-medium text-sm rounded-full flex items-center justify-center gap-2 bg-[var(--theme-accent)] text-[var(--theme-accent-on)] hover:bg-[var(--theme-accent-hover)] transition-colors disabled:opacity-50"
            >
              {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
              {source ? 'Update Source' : 'Add Source'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function AddPropertyModal({ onClose, editItem }: { onClose: () => void; editItem?: InventoryItem | null }) {
  const isEditing = !!editItem;
  const [form, setForm] = useState({
    title: editItem?.title || '',
    type: editItem?.type || 'residential',
    subType: editItem?.subType || '',
    address: editItem?.address || '',
    city: editItem?.city || '',
    area: editItem?.area || '',
    price: editItem?.price || '',
    currency: editItem?.currency || 'AED',
    priceType: editItem?.priceType || 'sale',
    bedrooms: editItem?.bedrooms !== undefined && editItem?.bedrooms !== null ? String(editItem.bedrooms) : '',
    bathrooms: editItem?.bathrooms !== undefined && editItem?.bathrooms !== null ? String(editItem.bathrooms) : '',
    sizeSqft: editItem?.sizeSqft || '',
    description: editItem?.description || '',
    developer: editItem?.developer || '',
    projectName: editItem?.projectName || '',
    referenceNumber: editItem?.referenceNumber || '',
    status: editItem?.status || 'available',
    notes: editItem?.notes || '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const updateField = (field: string, value: string) => {
    setForm(prev => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async () => {
    if (!form.title.trim()) {
      toast.error('Title is required');
      return;
    }

    setIsSubmitting(true);
    try {
      const body: any = { ...form };
      if (body.bedrooms) body.bedrooms = parseInt(body.bedrooms);
      if (body.bathrooms) body.bathrooms = parseInt(body.bathrooms);
      if (!body.bedrooms && body.bedrooms !== 0) delete body.bedrooms;
      if (!body.bathrooms && body.bathrooms !== 0) delete body.bathrooms;
      Object.keys(body).forEach(k => { if (body[k] === '') delete body[k]; });
      body.title = form.title;
      body.type = form.type || 'residential';

      if (isEditing) {
        await apiRequest(`/api/inventory/${editItem!.id}`, {
          method: 'PUT',
          body: JSON.stringify(body)
        });
        toast.success('Property updated');
      } else {
        await apiRequest('/api/inventory', {
          method: 'POST',
          body: JSON.stringify(body)
        });
        toast.success('Property added');
      }
      queryClient.invalidateQueries({ queryKey: ['/api/inventory'] });
      onClose();
    } catch (error: any) {
      toast.error(error.message || (isEditing ? 'Failed to update property' : 'Failed to add property'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClass = "w-full px-3.5 py-2.5 text-sm rounded-lg bg-[var(--theme-bg-secondary)] border border-white/[0.08] text-[var(--theme-text-primary)] placeholder-[var(--theme-text-dim)] focus:outline-none focus:border-[#8ab4f8]/50";

  return (
    <div className="fixed inset-0 flex items-center justify-center z-50 p-4" style={{ backgroundColor: 'var(--theme-overlay)' }}>
      <div className="w-full max-w-2xl bg-[var(--theme-bg-tertiary)] rounded-xl border border-white/[0.1] shadow-2xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.06]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#8ab4f8]/10 flex items-center justify-center">
              <Home className="w-5 h-5 text-[var(--theme-accent)]" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[var(--theme-text-primary)]">{isEditing ? 'Edit Property' : 'Add Property'}</h3>
              <p className="text-xs text-[var(--theme-text-muted)]">{isEditing ? 'Update inventory listing details' : 'Add a new inventory listing'}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/[0.05] text-[var(--theme-text-muted)] hover:text-[var(--theme-text-primary)] transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4 overflow-y-auto flex-1">
          <div>
            <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">Title *</label>
            <input type="text" value={form.title} onChange={e => updateField('title', e.target.value)} placeholder="Property title" className={inputClass} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">Type</label>
              <div className="relative">
                <select value={form.type} onChange={e => updateField('type', e.target.value)} className={`${inputClass} appearance-none cursor-pointer`}>
                  <option value="residential" className="bg-[var(--theme-bg-tertiary)]">Residential</option>
                  <option value="commercial" className="bg-[var(--theme-bg-tertiary)]">Commercial</option>
                  <option value="land" className="bg-[var(--theme-bg-tertiary)]">Land</option>
                  <option value="off-plan" className="bg-[var(--theme-bg-tertiary)]">Off-Plan</option>
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none text-[var(--theme-text-muted)]" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">Sub Type</label>
              <input type="text" value={form.subType} onChange={e => updateField('subType', e.target.value)} placeholder="e.g., Villa, Apartment" className={inputClass} />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">Price</label>
              <input type="number" value={form.price} onChange={e => updateField('price', e.target.value)} placeholder="0" className={inputClass} />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">Currency</label>
              <input type="text" value={form.currency} onChange={e => updateField('currency', e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">Price Type</label>
              <div className="relative">
                <select value={form.priceType} onChange={e => updateField('priceType', e.target.value)} className={`${inputClass} appearance-none cursor-pointer`}>
                  <option value="sale" className="bg-[var(--theme-bg-tertiary)]">Sale</option>
                  <option value="rent" className="bg-[var(--theme-bg-tertiary)]">Rent</option>
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none text-[var(--theme-text-muted)]" />
              </div>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">Bedrooms</label>
              <input type="number" value={form.bedrooms} onChange={e => updateField('bedrooms', e.target.value)} placeholder="0" className={inputClass} />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">Bathrooms</label>
              <input type="number" value={form.bathrooms} onChange={e => updateField('bathrooms', e.target.value)} placeholder="0" className={inputClass} />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">Size (sqft)</label>
              <input type="number" value={form.sizeSqft} onChange={e => updateField('sizeSqft', e.target.value)} placeholder="0" className={inputClass} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">Area</label>
              <input type="text" value={form.area} onChange={e => updateField('area', e.target.value)} placeholder="e.g., Downtown" className={inputClass} />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">City</label>
              <input type="text" value={form.city} onChange={e => updateField('city', e.target.value)} placeholder="e.g., Dubai" className={inputClass} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">Address</label>
            <input type="text" value={form.address} onChange={e => updateField('address', e.target.value)} placeholder="Full address" className={inputClass} />
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">Developer</label>
              <input type="text" value={form.developer} onChange={e => updateField('developer', e.target.value)} placeholder="Developer name" className={inputClass} />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">Project</label>
              <input type="text" value={form.projectName} onChange={e => updateField('projectName', e.target.value)} placeholder="Project name" className={inputClass} />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">Reference #</label>
              <input type="text" value={form.referenceNumber} onChange={e => updateField('referenceNumber', e.target.value)} placeholder="REF-001" className={inputClass} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">Description</label>
            <textarea
              value={form.description}
              onChange={e => updateField('description', e.target.value)}
              rows={4}
              placeholder="Property description..."
              className={`${inputClass} resize-none`}
            />
          </div>
          {isEditing && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">Status</label>
                <div className="relative">
                  <select value={form.status} onChange={e => updateField('status', e.target.value)} className={`${inputClass} appearance-none cursor-pointer`}>
                    <option value="available" className="bg-[var(--theme-bg-tertiary)]">Available</option>
                    <option value="reserved" className="bg-[var(--theme-bg-tertiary)]">Reserved</option>
                    <option value="sold" className="bg-[var(--theme-bg-tertiary)]">Sold</option>
                    <option value="rented" className="bg-[var(--theme-bg-tertiary)]">Rented</option>
                    <option value="off_market" className="bg-[var(--theme-bg-tertiary)]">Off Market</option>
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none text-[var(--theme-text-muted)]" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">Notes</label>
                <input type="text" value={form.notes} onChange={e => updateField('notes', e.target.value)} placeholder="Internal notes" className={inputClass} />
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-white/[0.06] flex gap-3">
          <button onClick={onClose} className="flex-1 py-2.5 font-medium text-sm rounded-full bg-[var(--theme-bg-secondary)] text-[var(--theme-text-muted)] hover:bg-white/[0.08] transition-colors">
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="flex-1 py-2.5 font-medium text-sm rounded-full flex items-center justify-center gap-2 bg-[var(--theme-accent)] text-[var(--theme-accent-on)] hover:bg-[var(--theme-accent-hover)] transition-colors disabled:opacity-50"
          >
            {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
            {isEditing ? 'Save Changes' : 'Add Property'}
          </button>
        </div>
      </div>
    </div>
  );
}

function PropertyDetailModal({ item, onClose, onEdit }: { item: InventoryItem; onClose: () => void; onEdit: (item: InventoryItem) => void }) {
  const images = Array.isArray(item.images) ? item.images : [];
  const features = Array.isArray(item.features) ? item.features : [];
  const tags = Array.isArray(item.tags) ? item.tags : [];

  return (
    <div className="fixed inset-0 flex items-center justify-center z-50 p-4" style={{ backgroundColor: 'var(--theme-overlay)' }}>
      <div className="w-full max-w-3xl bg-[var(--theme-bg-tertiary)] rounded-xl border border-white/[0.1] shadow-2xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.06]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#8ab4f8]/10 flex items-center justify-center">
              <Building className="w-5 h-5 text-[var(--theme-accent)]" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[var(--theme-text-primary)] truncate max-w-md">{item.title}</h3>
              <p className="text-xs text-[var(--theme-text-muted)] capitalize">{item.type} • {item.status}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => onEdit(item)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg hover:bg-white/[0.05] text-[var(--theme-text-muted)] hover:text-[var(--theme-accent)] transition-colors"
            >
              <Edit2 className="w-4 h-4" />
              Edit
            </button>
            <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/[0.05] text-[var(--theme-text-muted)] hover:text-[var(--theme-text-primary)] transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="px-6 py-5 overflow-y-auto flex-1 space-y-5">
          {images.length > 0 && (
            <div className="flex gap-2 overflow-x-auto pb-2">
              {images.map((img, idx) => (
                <img
                  key={idx}
                  src={img as string}
                  alt={`${item.title} ${idx + 1}`}
                  className="h-40 rounded-lg object-cover flex-shrink-0"
                />
              ))}
            </div>
          )}

          <div className="flex items-center justify-between">
            <p className="text-2xl font-bold text-[var(--theme-accent)]">
              {formatPrice(item.price, item.currency)}
              {item.priceType === 'rent' && <span className="text-sm font-normal text-[var(--theme-text-muted)] ml-1">/year</span>}
            </p>
            <span
              className="text-xs font-bold uppercase px-2.5 py-1 rounded"
              style={{
                backgroundColor: item.priceType === 'rent' ? 'rgba(138,180,248,0.1)' : 'rgba(52,211,153,0.1)',
                color: item.priceType === 'rent' ? 'var(--theme-accent)' : '#34d399',
              }}
            >
              For {item.priceType || 'Sale'}
            </span>
          </div>

          <div className="grid grid-cols-4 gap-3">
            {item.bedrooms !== undefined && item.bedrooms !== null && (
              <div className="bg-[var(--theme-bg-secondary)] rounded-lg px-3 py-2.5 text-center">
                <BedDouble className="w-4 h-4 text-[var(--theme-accent)] mx-auto mb-1" />
                <p className="text-sm font-semibold text-[var(--theme-text-primary)]">{item.bedrooms}</p>
                <p className="text-[10px] text-[var(--theme-text-muted)]">Bedrooms</p>
              </div>
            )}
            {item.bathrooms !== undefined && item.bathrooms !== null && (
              <div className="bg-[var(--theme-bg-secondary)] rounded-lg px-3 py-2.5 text-center">
                <Bath className="w-4 h-4 text-[var(--theme-accent)] mx-auto mb-1" />
                <p className="text-sm font-semibold text-[var(--theme-text-primary)]">{item.bathrooms}</p>
                <p className="text-[10px] text-[var(--theme-text-muted)]">Bathrooms</p>
              </div>
            )}
            {item.sizeSqft && (
              <div className="bg-[var(--theme-bg-secondary)] rounded-lg px-3 py-2.5 text-center">
                <Maximize className="w-4 h-4 text-[var(--theme-accent)] mx-auto mb-1" />
                <p className="text-sm font-semibold text-[var(--theme-text-primary)]">{parseFloat(item.sizeSqft).toLocaleString()}</p>
                <p className="text-[10px] text-[var(--theme-text-muted)]">Sqft</p>
              </div>
            )}
            {item.plotSizeSqft && (
              <div className="bg-[var(--theme-bg-secondary)] rounded-lg px-3 py-2.5 text-center">
                <Maximize className="w-4 h-4 text-[var(--theme-accent)] mx-auto mb-1" />
                <p className="text-sm font-semibold text-[var(--theme-text-primary)]">{parseFloat(item.plotSizeSqft).toLocaleString()}</p>
                <p className="text-[10px] text-[var(--theme-text-muted)]">Plot Sqft</p>
              </div>
            )}
          </div>

          {(item.area || item.city || item.address) && (
            <div className="bg-[var(--theme-bg-secondary)] rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <MapPin className="w-4 h-4 text-[var(--theme-accent)]" />
                <p className="text-xs font-medium text-[var(--theme-text-muted)] uppercase tracking-wider">Location</p>
              </div>
              {item.address && <p className="text-sm text-[var(--theme-text-primary)]">{item.address}</p>}
              <p className="text-sm text-[var(--theme-text-muted)]">
                {[item.area, item.city, item.country].filter(Boolean).join(', ')}
              </p>
            </div>
          )}

          {item.description && (
            <div>
              <p className="text-xs font-medium text-[var(--theme-text-muted)] uppercase tracking-wider mb-2">Description</p>
              <p className="text-sm text-[#e3e3e3]/80 whitespace-pre-wrap leading-relaxed">{item.description}</p>
            </div>
          )}

          {features.length > 0 && (
            <div>
              <p className="text-xs font-medium text-[var(--theme-text-muted)] uppercase tracking-wider mb-2">Features</p>
              <div className="flex flex-wrap gap-1.5">
                {features.map((f, i) => (
                  <span key={i} className="text-xs px-2 py-0.5 rounded bg-[#8ab4f8]/10 text-[var(--theme-accent)] border border-[#8ab4f8]/20">
                    {String(f)}
                  </span>
                ))}
              </div>
            </div>
          )}

          {tags.length > 0 && (
            <div>
              <p className="text-xs font-medium text-[var(--theme-text-muted)] uppercase tracking-wider mb-2">Tags</p>
              <div className="flex flex-wrap gap-1.5">
                {tags.map((t, i) => (
                  <span key={i} className="text-xs px-2 py-0.5 rounded bg-white/[0.05] text-[var(--theme-text-muted)] border border-white/[0.06]">
                    {String(t)}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            {item.developer && (
              <div className="bg-[var(--theme-bg-secondary)] rounded-lg px-3 py-2">
                <p className="text-[10px] text-[var(--theme-text-muted)] uppercase tracking-wider">Developer</p>
                <p className="text-xs text-[var(--theme-text-primary)] font-medium">{item.developer}</p>
              </div>
            )}
            {item.projectName && (
              <div className="bg-[var(--theme-bg-secondary)] rounded-lg px-3 py-2">
                <p className="text-[10px] text-[var(--theme-text-muted)] uppercase tracking-wider">Project</p>
                <p className="text-xs text-[var(--theme-text-primary)] font-medium">{item.projectName}</p>
              </div>
            )}
            {item.referenceNumber && (
              <div className="bg-[var(--theme-bg-secondary)] rounded-lg px-3 py-2">
                <p className="text-[10px] text-[var(--theme-text-muted)] uppercase tracking-wider">Reference</p>
                <p className="text-xs text-[var(--theme-text-primary)] font-medium">{item.referenceNumber}</p>
              </div>
            )}
            {item.availableFrom && (
              <div className="bg-[var(--theme-bg-secondary)] rounded-lg px-3 py-2">
                <p className="text-[10px] text-[var(--theme-text-muted)] uppercase tracking-wider">Available From</p>
                <p className="text-xs text-[var(--theme-text-primary)] font-medium">{new Date(item.availableFrom).toLocaleDateString()}</p>
              </div>
            )}
          </div>

          {item.sourceUrl && (
            <div className="flex items-center gap-2">
              <ExternalLink className="w-3.5 h-3.5 text-[var(--theme-text-muted)]" />
              <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-[var(--theme-accent)] hover:underline truncate">
                {item.sourceUrl}
              </a>
            </div>
          )}

          {item.notes && (
            <div>
              <p className="text-xs font-medium text-[var(--theme-text-muted)] uppercase tracking-wider mb-2">Notes</p>
              <p className="text-sm text-[#e3e3e3]/80 whitespace-pre-wrap">{item.notes}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
