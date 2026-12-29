import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useQuery, useMutation } from '@tanstack/react-query';
import { apiRequest, queryClient } from '@/lib/queryClient';
import {
  Plus, Search, FileText, Link as LinkIcon,
  BookOpen, Brain, Trash2, ChevronDown, ChevronRight,
  FolderOpen, Globe, File, X, Loader2, CheckCircle,
  Database, Package, Edit2, Play, AlertCircle,
  Home, Building, MapPin, BedDouble, Bath, Maximize,
  DollarSign, ExternalLink, Image as ImageIcon, Filter,
  Car, User, CalendarClock, RefreshCw, ShieldAlert, RotateCcw,
  UserCheck, Phone, ClipboardList, TriangleAlert,
  LayoutGrid, List, MoreVertical, XCircle, Wrench
} from 'lucide-react';
import toast from 'react-hot-toast';
import SearchableSelect from '@/components/SearchableSelect';
import { RentalContractFields, OwnerReportButton, TENANCY_STATUS_LABEL, type RentalContract } from '@/components/RentalContractDetails';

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

interface RentalCheque {
  chequeNumber: string;
  bank: string;
  amount: string;
  dueDate: string;
  depositedDate?: string;
  status: 'pending' | 'cleared' | 'bounced';
}

interface PropertyInventoryItem {
  item: string;
  condition: 'good' | 'fair' | 'poor';
  notes: string;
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
  listingCategory?: string;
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
  assignedUserId?: string;
  clientId?: string;
  clientName?: string;
  clientPhone?: string;
  salesRepName?: string;
  salesRepEmail?: string;
  // Rental management fields
  contractExpiryDate?: string;
  moveInDate?: string;
  moveOutDate?: string;
  securityDepositAmount?: string;
  securityDepositType?: string;
  securityDepositChequeNumber?: string;
  dewaAccountNumber?: string;
  dewaRegistrationDate?: string;
  chillerAccountNumber?: string;
  chillerProvider?: string;
  rentalCheques?: RentalCheque[];
  rentalContract?: RentalContract | null;
  // Shared fields
  propertyInventoryList?: PropertyInventoryItem[];
  serviceFeeAmount?: string;
  serviceFeePeriod?: string;
  serviceFeePortalUrl?: string;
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

type TabType = 'knowledge' | 'sources' | 'inventory' | 'fleet';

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

  const { data: allBranches = [] } = useQuery<any[]>({
    queryKey: ['/api/branches'],
    queryFn: () => apiRequest('/api/branches'),
  });

  const userBranch = user?.branchId ? allBranches.find((b: any) => b.id === user.branchId) : null;
  const branchIndustry: string = userBranch?.industry || '';

  const isAdmin = ['Admin', 'Organization Owner'].includes(user?.role || '');
  const isGroupLevel = !user?.branchId;

  const allTabs: { id: TabType; label: string; icon: any }[] = [
    { id: 'knowledge', label: 'Knowledge', icon: BookOpen },
    { id: 'sources', label: 'Inventory Sources', icon: Database },
    { id: 'inventory', label: 'Real Estate', icon: Package },
    { id: 'fleet', label: 'Car Rental', icon: Car },
  ];

  const tabs = allTabs.filter(tab => {
    // Group-level users (no branchId) see everything — they manage all branches
    if (isGroupLevel) return true;
    // Branch-specific users (including admins assigned to a branch) see only their industry
    if (tab.id === 'inventory' || tab.id === 'sources') return branchIndustry === 'real_estate';
    if (tab.id === 'fleet') return branchIndustry === 'car_rental';
    return true;
  });

  useEffect(() => {
    if (tabs.length > 0 && !tabs.find(t => t.id === activeTab)) {
      setActiveTab('knowledge');
    }
  }, [branchIndustry, tabs.length]);

  const isManager = ['Admin', 'Organization Owner', 'Branch Manager', 'Coordinator', 'HR Manager', 'Finance Manager'].includes(user?.role || '');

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
      {activeTab === 'fleet' && <FleetTab />}
      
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

const RE_STATUS_STYLE: Record<string, { bg: string; color: string }> = {
  available:   { bg: 'rgba(16,185,129,0.15)', color: '#10b981' },
  reserved:    { bg: 'rgba(59,130,246,0.15)', color: '#3b82f6' },
  sold:        { bg: 'rgba(139,92,246,0.15)', color: '#8b5cf6' },
  rented:      { bg: 'rgba(236,72,153,0.15)', color: '#ec4899' },
  maintenance: { bg: 'rgba(245,158,11,0.15)', color: '#f59e0b' },
  off_market:  { bg: 'rgba(107,114,128,0.15)', color: '#6b7280' },
};

function InventoryTab() {
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [openREDropdown, setOpenREDropdown] = useState<string | null>(null);
  const [showMaintenanceLog, setShowMaintenanceLog] = useState(false);
  const [pendingPropertyId, setPendingPropertyId] = useState<string | undefined>(undefined);
  const [filters, setFilters] = useState({
    type: '',
    listingCategory: '',
    bedrooms: '',
    area: '',
    priceMin: '',
    priceMax: '',
    sourceId: '',
    status: '',
  });
  const [showFilters, setShowFilters] = useState(false);
  const { user } = useAuth();
  const isAdmin = ['Admin', 'Organization Owner', 'Branch Manager', 'Coordinator'].includes(user?.role || '');

  const deleteInvMut = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest(`/api/inventory/${id}`, { method: 'DELETE' });
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['/api/inventory'] }); toast.success('Property deleted'); },
    onError: () => toast.error('Failed to delete property'),
  });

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
    if (filters.listingCategory && (item.listingCategory || 'secondary') !== filters.listingCategory) return false;
    if (filters.bedrooms && item.bedrooms !== parseInt(filters.bedrooms)) return false;
    if (filters.area && item.area !== filters.area) return false;
    if (filters.priceMin && parseFloat(item.price || '0') < parseFloat(filters.priceMin)) return false;
    if (filters.priceMax && parseFloat(item.price || '0') > parseFloat(filters.priceMax)) return false;
    if (filters.sourceId && item.sourceId !== filters.sourceId) return false;
    if (filters.status && item.status !== filters.status) return false;
    return true;
  });

  const uniqueTypes = Array.from(new Set(inventoryItems.map(i => i.type).filter(Boolean)));
  const uniqueAreas = Array.from(new Set(inventoryItems.map(i => i.area).filter(Boolean) as string[]));

  return (
    <>
      {/* Toolbar */}
      <div className="px-6 py-3" style={{ borderBottom: '1px solid var(--theme-border)' }}>
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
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
          <div className="flex items-center gap-2">
            <button
              onClick={() => { setShowMaintenanceLog(!showMaintenanceLog); setPendingPropertyId(undefined); }}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg transition-colors"
              style={{
                backgroundColor: showMaintenanceLog ? 'var(--theme-accent)' : 'var(--theme-bg-tertiary)',
                color: showMaintenanceLog ? 'var(--theme-accent-on)' : 'var(--theme-text-muted)',
              }}
            >
              <Wrench className="w-3.5 h-3.5" />
              Maintenance Log
            </button>
            {/* View toggle */}
            {!showMaintenanceLog && (
              <div className="flex rounded-lg overflow-hidden border border-white/[0.08]">
                <button
                  onClick={() => setViewMode('grid')}
                  className="px-2.5 py-1.5 transition-colors"
                  style={{ backgroundColor: viewMode === 'grid' ? 'var(--theme-accent)' : 'var(--theme-bg-tertiary)', color: viewMode === 'grid' ? 'var(--theme-accent-on)' : 'var(--theme-text-muted)' }}
                  title="Grid view"
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setViewMode('table')}
                  className="px-2.5 py-1.5 transition-colors"
                  style={{ backgroundColor: viewMode === 'table' ? 'var(--theme-accent)' : 'var(--theme-bg-tertiary)', color: viewMode === 'table' ? 'var(--theme-accent-on)' : 'var(--theme-text-muted)' }}
                  title="Table view"
                >
                  <List className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
            {!showMaintenanceLog && (
              <button
                onClick={() => setShowAddModal(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-full text-sm font-medium bg-[var(--theme-accent)] text-[var(--theme-accent-on)] hover:bg-[var(--theme-accent-hover)] transition-colors"
              >
                <Plus className="w-4 h-4" />
                Add Property
              </button>
            )}
          </div>
        </div>
      </div>

      {showMaintenanceLog && (
        <div className="px-6 py-5">
          <div className="max-w-6xl mx-auto">
            <MaintenanceTab defaultType="property" preselectedPropertyId={pendingPropertyId} onConsumePropertyId={() => setPendingPropertyId(undefined)} />
          </div>
        </div>
      )}

      {!showMaintenanceLog && showFilters && (
        <div className="px-6 py-3" style={{ borderBottom: '1px solid var(--theme-border)', backgroundColor: 'var(--theme-bg-tertiary)' }}>
          <div className="max-w-6xl mx-auto flex flex-wrap items-center gap-3">
            <select
              value={filters.listingCategory}
              onChange={e => setFilters(f => ({ ...f, listingCategory: e.target.value }))}
              className="appearance-none px-3 py-1.5 text-xs rounded-lg bg-[var(--theme-bg-tertiary)] border border-white/[0.08] text-[var(--theme-text-primary)] focus:outline-none focus:border-[#8ab4f8]/50"
            >
              <option value="">All Categories</option>
              <option value="secondary">Secondary Market</option>
              <option value="offplan">Off-Plan</option>
              <option value="rental">Rental</option>
            </select>
            <select
              value={filters.type}
              onChange={e => setFilters(f => ({ ...f, type: e.target.value }))}
              className="appearance-none px-3 py-1.5 text-xs rounded-lg bg-[var(--theme-bg-tertiary)] border border-white/[0.08] text-[var(--theme-text-primary)] focus:outline-none focus:border-[#8ab4f8]/50"
            >
              <option value="">All Types</option>
              {uniqueTypes.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
            <select
              value={filters.status}
              onChange={e => setFilters(f => ({ ...f, status: e.target.value }))}
              className="appearance-none px-3 py-1.5 text-xs rounded-lg bg-[var(--theme-bg-tertiary)] border border-white/[0.08] text-[var(--theme-text-primary)] focus:outline-none focus:border-[#8ab4f8]/50"
            >
              <option value="">All Statuses</option>
              {Object.entries(RE_STATUS_STYLE).map(([k]) => (
                <option key={k} value={k}>{k.replace('_', ' ').replace(/\b\w/g, c => c.toUpperCase())}</option>
              ))}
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
              onClick={() => setFilters({ type: '', listingCategory: '', bedrooms: '', area: '', priceMin: '', priceMax: '', sourceId: '', status: '' })}
              className="px-3 py-1.5 text-xs rounded-lg text-[var(--theme-text-muted)] hover:text-[var(--theme-text-primary)] hover:bg-white/[0.05] transition-colors"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {!showMaintenanceLog && (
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
          ) : viewMode === 'grid' ? (
            /* ─── GRID VIEW ─── */
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredItems.map(item => {
                const imgs = Array.isArray(item.images) ? item.images : [];
                const firstImage = imgs.length > 0 ? imgs[0] : null;
                const st = RE_STATUS_STYLE[item.status] || { bg: 'rgba(107,114,128,0.15)', color: '#6b7280' };

                return (
                  <div
                    key={item.id}
                    onClick={() => setSelectedItem(item)}
                    className="bg-[var(--theme-bg-tertiary)] rounded-xl border border-white/[0.06] overflow-hidden cursor-pointer hover:border-[#8ab4f8]/30 transition-all group"
                  >
                    <div className="aspect-[16/10] bg-[var(--theme-bg-tertiary)] relative overflow-hidden">
                      {firstImage ? (
                        <img src={firstImage as string} alt={item.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <ImageIcon className="w-8 h-8 text-[var(--theme-text-dim)]" />
                        </div>
                      )}
                      <div className="absolute top-2 left-2">
                        {(() => {
                          const cat = item.listingCategory || (item.priceType === 'rent' ? 'rental' : 'secondary');
                          const catStyle = cat === 'rental'
                            ? { bg: 'rgba(59,130,246,0.85)', label: 'RENTAL' }
                            : cat === 'offplan'
                            ? { bg: 'rgba(139,92,246,0.85)', label: 'OFF-PLAN' }
                            : { bg: 'rgba(16,185,129,0.85)', label: 'SECONDARY' };
                          return (
                            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded text-white"
                              style={{ backgroundColor: catStyle.bg }}>
                              {catStyle.label}
                            </span>
                          );
                        })()}
                      </div>
                      <div className="absolute top-2 right-2">
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded-full" style={{ backgroundColor: st.bg, color: st.color }}>
                          {item.status.replace('_', ' ')}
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
                          <div className="flex items-center gap-1"><BedDouble className="w-3.5 h-3.5" /><span className="text-xs">{item.bedrooms}</span></div>
                        )}
                        {item.bathrooms !== undefined && item.bathrooms !== null && (
                          <div className="flex items-center gap-1"><Bath className="w-3.5 h-3.5" /><span className="text-xs">{item.bathrooms}</span></div>
                        )}
                        {item.sizeSqft && (
                          <div className="flex items-center gap-1"><Maximize className="w-3.5 h-3.5" /><span className="text-xs">{parseFloat(item.sizeSqft).toLocaleString()} sqft</span></div>
                        )}
                      </div>
                      {item.clientName && (
                        <div className="flex items-center gap-1 mt-2">
                          <UserCheck className="w-3 h-3 text-[#3b82f6] flex-shrink-0" />
                          <span className="text-[10px] text-[var(--theme-text-muted)] truncate">{item.clientName}</span>
                        </div>
                      )}
                      <div className="mt-2 pt-2 border-t border-white/[0.04] flex items-center justify-between">
                        <span className="text-[10px] text-[var(--theme-text-muted)] capitalize">{item.salesRepName || item.type}</span>
                        {isAdmin && (
                          <div className="relative">
                            <button
                              onClick={(e) => { e.stopPropagation(); setOpenREDropdown(openREDropdown === item.id ? null : item.id); }}
                              className="p-1 rounded hover:bg-white/[0.08] text-[var(--theme-text-muted)] hover:text-[var(--theme-text-primary)] transition-colors"
                            >
                              <MoreVertical className="w-3.5 h-3.5" />
                            </button>
                            {openREDropdown === item.id && (
                              <div className="absolute right-0 bottom-7 z-30 w-44 rounded-xl shadow-2xl py-1 overflow-hidden"
                                style={{ backgroundColor: 'var(--theme-bg-tertiary)', border: '1px solid var(--theme-border-subtle)' }}
                                onClick={e => e.stopPropagation()}>
                                <button onClick={() => { setEditingItem(item); setOpenREDropdown(null); }}
                                  className="w-full flex items-center gap-2 px-3 py-2 text-xs text-[var(--theme-text-primary)] hover:bg-white/[0.06] transition-colors">
                                  <Edit2 className="w-3.5 h-3.5 text-[var(--theme-text-muted)]" /> Edit
                                </button>
                                <button onClick={() => { setPendingPropertyId(item.id); setShowMaintenanceLog(true); setOpenREDropdown(null); }}
                                  className="w-full flex items-center gap-2 px-3 py-2 text-xs text-[var(--theme-text-primary)] hover:bg-white/[0.06] transition-colors">
                                  <Wrench className="w-3.5 h-3.5 text-orange-400" /> Log Maintenance
                                </button>
                                <button onClick={() => { if (confirm('Delete this property? This cannot be undone.')) { deleteInvMut.mutate(item.id); setOpenREDropdown(null); } }}
                                  className="w-full flex items-center gap-2 px-3 py-2 text-xs text-red-400 hover:bg-red-400/10 transition-colors">
                                  <Trash2 className="w-3.5 h-3.5" /> Delete
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* ─── TABLE VIEW ─── */
            <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--theme-border-subtle)' }}>
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ backgroundColor: 'var(--theme-bg-tertiary)', borderBottom: '1px solid var(--theme-border-subtle)' }}>
                    {['Photo', 'Property', 'Location', 'Price', 'Specs', 'Status', 'Client', 'Agent', ''].map(h => (
                      <th key={h} className="px-4 py-3 text-left text-xs font-medium text-[var(--theme-text-muted)] uppercase tracking-wider whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map((item, i) => {
                    const imgs = Array.isArray(item.images) ? item.images : [];
                    const st = RE_STATUS_STYLE[item.status] || { bg: 'rgba(107,114,128,0.15)', color: '#6b7280' };
                    return (
                      <tr
                        key={item.id}
                        onClick={() => setSelectedItem(item)}
                        className="cursor-pointer hover:bg-[var(--theme-bg-tertiary)] transition-colors"
                        style={{ backgroundColor: i % 2 === 0 ? 'var(--theme-bg-secondary)' : 'var(--theme-bg-primary)', borderBottom: '1px solid var(--theme-border-subtle)' }}
                      >
                        <td className="px-3 py-2.5">
                          {imgs[0] ? (
                            <img src={imgs[0] as string} alt="" className="w-14 h-10 object-cover rounded-lg flex-shrink-0" onError={e => { (e.target as HTMLImageElement).style.display='none'; }} />
                          ) : (
                            <div className="w-14 h-10 rounded-lg bg-[var(--theme-bg-tertiary)] flex items-center justify-center flex-shrink-0">
                              <ImageIcon className="w-4 h-4 text-[var(--theme-text-dim)]" />
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-2.5 max-w-[180px]">
                          <p className="font-medium text-[var(--theme-text-primary)] truncate text-xs">{item.title}</p>
                          <p className="text-[10px] text-[var(--theme-text-muted)] capitalize">{item.type}{item.subType ? ` · ${item.subType}` : ''}</p>
                        </td>
                        <td className="px-4 py-2.5">
                          <p className="text-xs text-[var(--theme-text-primary)] whitespace-nowrap">{item.area || '—'}</p>
                          {item.city && <p className="text-[10px] text-[var(--theme-text-muted)]">{item.city}</p>}
                        </td>
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <p className="text-sm font-semibold text-[var(--theme-accent)]">{formatPrice(item.price, item.currency)}</p>
                          <p className="text-[10px] text-[var(--theme-text-muted)] capitalize">{item.priceType || 'sale'}</p>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2 text-[var(--theme-text-muted)]">
                            {item.bedrooms !== undefined && item.bedrooms !== null && (
                              <span className="flex items-center gap-0.5 text-xs"><BedDouble className="w-3 h-3" />{item.bedrooms}</span>
                            )}
                            {item.bathrooms !== undefined && item.bathrooms !== null && (
                              <span className="flex items-center gap-0.5 text-xs"><Bath className="w-3 h-3" />{item.bathrooms}</span>
                            )}
                            {item.sizeSqft && (
                              <span className="text-xs">{parseFloat(item.sizeSqft).toLocaleString()} sqft</span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="text-xs px-2 py-0.5 rounded-full font-medium capitalize whitespace-nowrap"
                            style={{ backgroundColor: st.bg, color: st.color }}>
                            {item.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          {item.clientName ? (
                            <div>
                              <p className="text-xs text-[var(--theme-text-primary)] flex items-center gap-1 whitespace-nowrap">
                                <UserCheck className="w-3 h-3 text-[#3b82f6] flex-shrink-0" />{item.clientName}
                              </p>
                              {item.clientPhone && <p className="text-[10px] text-[var(--theme-text-muted)]">{item.clientPhone}</p>}
                            </div>
                          ) : <span className="text-xs text-[var(--theme-text-dim)]">—</span>}
                        </td>
                        <td className="px-4 py-2.5">
                          {item.salesRepName ? (
                            <p className="text-xs text-[var(--theme-text-primary)] flex items-center gap-1 whitespace-nowrap">
                              <User className="w-3 h-3 text-[var(--theme-accent)] flex-shrink-0" />{item.salesRepName}
                            </p>
                          ) : <span className="text-xs text-[var(--theme-text-dim)]">—</span>}
                        </td>
                        <td className="px-4 py-2.5">
                          {isAdmin && (
                            <div className="relative flex justify-end">
                              <button
                                onClick={(e) => { e.stopPropagation(); setOpenREDropdown(openREDropdown === item.id ? null : item.id); }}
                                className="p-1.5 rounded hover:bg-white/[0.08] text-[var(--theme-text-muted)] hover:text-[var(--theme-text-primary)] transition-colors"
                              >
                                <MoreVertical className="w-3.5 h-3.5" />
                              </button>
                              {openREDropdown === item.id && (
                                <div className="absolute right-0 top-7 z-30 w-44 rounded-xl shadow-2xl py-1 overflow-hidden"
                                  style={{ backgroundColor: 'var(--theme-bg-tertiary)', border: '1px solid var(--theme-border-subtle)' }}
                                  onClick={e => e.stopPropagation()}>
                                  <button onClick={() => { setEditingItem(item); setOpenREDropdown(null); }}
                                    className="w-full flex items-center gap-2 px-3 py-2 text-xs text-[var(--theme-text-primary)] hover:bg-white/[0.06] transition-colors">
                                    <Edit2 className="w-3.5 h-3.5 text-[var(--theme-text-muted)]" /> Edit
                                  </button>
                                  <button onClick={() => { setPendingPropertyId(item.id); setShowMaintenanceLog(true); setOpenREDropdown(null); }}
                                    className="w-full flex items-center gap-2 px-3 py-2 text-xs text-[var(--theme-text-primary)] hover:bg-white/[0.06] transition-colors">
                                    <Wrench className="w-3.5 h-3.5 text-orange-400" /> Log Maintenance
                                  </button>
                                  <button onClick={() => { if (confirm('Delete this property? This cannot be undone.')) { deleteInvMut.mutate(item.id); setOpenREDropdown(null); } }}
                                    className="w-full flex items-center gap-2 px-3 py-2 text-xs text-red-400 hover:bg-red-400/10 transition-colors">
                                    <Trash2 className="w-3.5 h-3.5" /> Delete
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
      )}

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
  const toDateInput = (v?: string) => v ? v.substring(0, 10) : '';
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
    listingCategory: editItem?.listingCategory || 'secondary',
    bedrooms: editItem?.bedrooms !== undefined && editItem?.bedrooms !== null ? String(editItem.bedrooms) : '',
    bathrooms: editItem?.bathrooms !== undefined && editItem?.bathrooms !== null ? String(editItem.bathrooms) : '',
    sizeSqft: editItem?.sizeSqft || '',
    description: editItem?.description || '',
    developer: editItem?.developer || '',
    projectName: editItem?.projectName || '',
    referenceNumber: editItem?.referenceNumber || '',
    status: editItem?.status || 'available',
    notes: editItem?.notes || '',
    clientId: editItem?.clientId || '',
    assignedUserId: editItem?.assignedUserId || '',
    // Rental fields
    contractExpiryDate: toDateInput(editItem?.contractExpiryDate),
    moveInDate: toDateInput(editItem?.moveInDate),
    moveOutDate: toDateInput(editItem?.moveOutDate),
    securityDepositAmount: editItem?.securityDepositAmount || '',
    securityDepositType: editItem?.securityDepositType || 'cash',
    securityDepositChequeNumber: editItem?.securityDepositChequeNumber || '',
    dewaAccountNumber: editItem?.dewaAccountNumber || '',
    dewaRegistrationDate: toDateInput(editItem?.dewaRegistrationDate),
    chillerAccountNumber: editItem?.chillerAccountNumber || '',
    chillerProvider: editItem?.chillerProvider || '',
    // Shared fields
    serviceFeeAmount: editItem?.serviceFeeAmount || '',
    serviceFeePeriod: editItem?.serviceFeePeriod || 'annually',
    serviceFeePortalUrl: editItem?.serviceFeePortalUrl || '',
  });
  const [images, setImages] = useState<string[]>(editItem?.images?.filter(Boolean) || []);
  const [imgInput, setImgInput] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [rentalCheques, setRentalCheques] = useState<RentalCheque[]>(editItem?.rentalCheques || []);
  const [rentalContract, setRentalContract] = useState<RentalContract>(editItem?.rentalContract || {});
  const [propInventory, setPropInventory] = useState<PropertyInventoryItem[]>(editItem?.propertyInventoryList || []);
  const [clientTagFilter, setClientTagFilter] = useState<'all' | 'landlord' | 'developer'>('all');
  const [clientSearch, setClientSearch] = useState('');
  const [clientDropdownOpen, setClientDropdownOpen] = useState(false);
  const [showQuickAddClient, setShowQuickAddClient] = useState(false);
  const [quickAddClient, setQuickAddClient] = useState({ name: '', phone: '', email: '', contactType: 'client' });
  const [quickAddSaving, setQuickAddSaving] = useState(false);

  const { data: clientsList = [] } = useQuery({
    queryKey: ['/api/crm/clients'],
    queryFn: async () => {
      const r = await apiRequest('/api/crm/clients');
      return r as any[];
    },
  });

  const filteredClientsList = (clientsList as any[]).filter((c: any) => {
    if (clientTagFilter !== 'all') {
      const tags: string[] = (c.tags || []).map((t: string) => t.toLowerCase());
      const contactType: string = (c.contactType || '').toLowerCase();
      if (!tags.includes(clientTagFilter) && contactType !== clientTagFilter) return false;
    }
    if (clientSearch.trim()) {
      const q = clientSearch.toLowerCase();
      return (c.name || '').toLowerCase().includes(q) || (c.phone || '').toLowerCase().includes(q) || (c.company || '').toLowerCase().includes(q);
    }
    return true;
  });

  const selectedClient = (clientsList as any[]).find((c: any) => c.id === form.clientId);

  const { data: teamMembers = [] } = useQuery({
    queryKey: ['/api/users/team-members'],
    queryFn: async () => {
      const r = await apiRequest('/api/users/team-members');
      return r as any[];
    },
  });

  const updateField = (field: string, value: string) => {
    setForm(prev => ({ ...prev, [field]: value }));
  };

  const handleQuickAddClient = async () => {
    if (!quickAddClient.name.trim()) { toast.error('Name is required'); return; }
    setQuickAddSaving(true);
    try {
      const created = await apiRequest('/api/crm/clients', {
        method: 'POST',
        body: JSON.stringify({
          name: quickAddClient.name.trim(),
          phone: quickAddClient.phone.trim() || null,
          email: quickAddClient.email.trim() || null,
          contactType: quickAddClient.contactType,
          company: '',
          status: 'active',
          source: 'manual',
        }),
      });
      await queryClient.invalidateQueries({ queryKey: ['/api/crm/clients'] });
      updateField('clientId', created.id);
      setClientSearch(created.name);
      setShowQuickAddClient(false);
      setQuickAddClient({ name: '', phone: '', email: '', contactType: 'client' });
      toast.success(`${created.name} added to CRM and selected`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to create contact');
    } finally {
      setQuickAddSaving(false);
    }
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
      // Keep clientId/assignedUserId as null when cleared so the server can unlink
      if (body.clientId === '') body.clientId = null;
      if (body.assignedUserId === '') body.assignedUserId = null;
      Object.keys(body).forEach(k => { if (body[k] === '') delete body[k]; });
      body.title = form.title;
      body.type = form.type || 'residential';
      body.images = images.filter(Boolean);
      body.rentalCheques = rentalCheques;
      body.rentalContract = rentalContract;
      body.propertyInventoryList = propInventory;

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
          <div>
            <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">Listing Category</label>
            <div className="relative">
              <select value={form.listingCategory} onChange={e => updateField('listingCategory', e.target.value)} className={`${inputClass} appearance-none cursor-pointer`}>
                <option value="secondary" className="bg-[var(--theme-bg-tertiary)]">Secondary Market</option>
                <option value="offplan" className="bg-[var(--theme-bg-tertiary)]">Off-Plan</option>
                <option value="rental" className="bg-[var(--theme-bg-tertiary)]">Rental</option>
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none text-[var(--theme-text-muted)]" />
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
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">Status</label>
              <div className="relative">
                <select value={form.status} onChange={e => updateField('status', e.target.value)} className={`${inputClass} appearance-none cursor-pointer`}>
                  <option value="available" className="bg-[var(--theme-bg-tertiary)]">Available</option>
                  <option value="reserved" className="bg-[var(--theme-bg-tertiary)]">Reserved</option>
                  <option value="sold" className="bg-[var(--theme-bg-tertiary)]">Sold</option>
                  <option value="rented" className="bg-[var(--theme-bg-tertiary)]">Rented</option>
                  <option value="maintenance" className="bg-[var(--theme-bg-tertiary)]">Under Maintenance</option>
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
          {/* Client + Agent */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-medium text-[var(--theme-text-muted)] uppercase tracking-wider">Landlord / Owner</label>
                <div className="flex items-center gap-1.5">
                  {(['all', 'landlord', 'developer'] as const).map(f => (
                    <button key={f} type="button" onClick={() => { setClientTagFilter(f); setClientSearch(''); }}
                      className="text-[10px] px-2 py-0.5 rounded-full transition-colors"
                      style={{
                        background: clientTagFilter === f ? 'rgba(138,180,248,0.2)' : 'rgba(255,255,255,0.05)',
                        color: clientTagFilter === f ? '#8ab4f8' : 'var(--theme-text-dim)',
                      }}>
                      {f === 'all' ? 'All' : f.charAt(0).toUpperCase() + f.slice(1)}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => { setShowQuickAddClient(v => !v); setClientDropdownOpen(false); setQuickAddClient(q => ({ ...q, name: clientSearch })); }}
                    className="flex items-center gap-0.5 text-[10px] px-2 py-0.5 rounded-full transition-colors"
                    style={{ background: showQuickAddClient ? 'rgba(74,222,128,0.2)' : 'rgba(255,255,255,0.05)', color: showQuickAddClient ? '#4ade80' : 'var(--theme-text-dim)' }}
                  >
                    <Plus className="w-2.5 h-2.5" />New
                  </button>
                </div>
              </div>
              {/* Searchable combobox */}
              <div className="relative">
                <input
                  type="text"
                  value={clientSearch}
                  onChange={e => {
                    setClientSearch(e.target.value);
                    setClientDropdownOpen(true);
                    if (form.clientId) updateField('clientId', '');
                  }}
                  onFocus={() => setClientDropdownOpen(true)}
                  onBlur={() => setTimeout(() => setClientDropdownOpen(false), 160)}
                  placeholder="Type to search by name or phone…"
                  className={inputClass}
                  autoComplete="off"
                />
                {form.clientId && (
                  <button
                    type="button"
                    onMouseDown={e => { e.preventDefault(); updateField('clientId', ''); setClientSearch(''); setClientDropdownOpen(false); }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--theme-text-dim)] hover:text-red-400 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
                {clientDropdownOpen && (
                  <div className="absolute z-50 mt-1 w-full max-h-56 overflow-y-auto rounded-lg border border-white/[0.1] shadow-xl"
                    style={{ background: 'var(--theme-bg-tertiary)' }}>
                    <div
                      className="px-3 py-2 text-xs text-[var(--theme-text-dim)] cursor-pointer hover:bg-white/[0.05]"
                      onMouseDown={() => { updateField('clientId', ''); setClientSearch(''); setClientDropdownOpen(false); }}
                    >
                      — None —
                    </div>
                    {filteredClientsList.length === 0 ? (
                      <div className="px-3 py-3 text-xs text-[var(--theme-text-dim)] text-center">
                        {clientSearch.trim() ? `No results for "${clientSearch}"` : clientTagFilter !== 'all' ? `No ${clientTagFilter}s found — tag contacts in CRM first` : 'No contacts found'}
                      </div>
                    ) : (
                      filteredClientsList.map((c: any) => (
                        <div
                          key={c.id}
                          onMouseDown={() => { updateField('clientId', c.id); setClientSearch(c.name); setClientDropdownOpen(false); }}
                          className="px-3 py-2 cursor-pointer hover:bg-white/[0.05] flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-sm text-[var(--theme-text-primary)] truncate">{c.name}</p>
                            {c.phone && <p className="text-[11px] text-[var(--theme-text-dim)] truncate">{c.phone}</p>}
                          </div>
                          {c.contactType && c.contactType !== 'client' && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-full flex-shrink-0"
                              style={{ background: 'rgba(138,180,248,0.1)', color: '#8ab4f8' }}>
                              {c.contactType}
                            </span>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
              {filteredClientsList.length === 0 && clientTagFilter !== 'all' && !clientDropdownOpen && !showQuickAddClient && (
                <p className="text-[10px] text-[var(--theme-text-dim)] mt-1">
                  No {clientTagFilter}s found. Tag contacts in CRM or set Contact Type to "{clientTagFilter}".
                </p>
              )}

              {/* Quick-add new contact inline */}
              {showQuickAddClient && (
                <div className="mt-2 rounded-lg p-3 space-y-2" style={{ border: '1px solid rgba(74,222,128,0.2)', background: 'rgba(74,222,128,0.04)' }}>
                  <p className="text-[10px] font-semibold text-green-400 uppercase tracking-wider">New Contact — saves to CRM</p>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Full name *"
                      value={quickAddClient.name}
                      onChange={e => setQuickAddClient(q => ({ ...q, name: e.target.value }))}
                      className={inputClass}
                    />
                    <input
                      type="text"
                      placeholder="Phone"
                      value={quickAddClient.phone}
                      onChange={e => setQuickAddClient(q => ({ ...q, phone: e.target.value }))}
                      className={inputClass}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="email"
                      placeholder="Email"
                      value={quickAddClient.email}
                      onChange={e => setQuickAddClient(q => ({ ...q, email: e.target.value }))}
                      className={inputClass}
                    />
                    <div className="relative">
                      <select
                        value={quickAddClient.contactType}
                        onChange={e => setQuickAddClient(q => ({ ...q, contactType: e.target.value }))}
                        className={`${inputClass} appearance-none cursor-pointer`}
                      >
                        <option value="client">Client</option>
                        <option value="landlord">Landlord</option>
                        <option value="developer">Developer</option>
                        <option value="agent">Agent</option>
                      </select>
                      <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 pointer-events-none text-[var(--theme-text-muted)]" />
                    </div>
                  </div>
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleQuickAddClient}
                      disabled={quickAddSaving || !quickAddClient.name.trim()}
                      className="flex-1 py-1.5 rounded-lg text-xs font-medium transition-colors disabled:opacity-50"
                      style={{ background: 'rgba(74,222,128,0.15)', color: '#4ade80', border: '1px solid rgba(74,222,128,0.3)' }}
                    >
                      {quickAddSaving ? 'Saving…' : 'Create & Select'}
                    </button>
                    <button
                      type="button"
                      onClick={() => { setShowQuickAddClient(false); setQuickAddClient({ name: '', phone: '', email: '', contactType: 'client' }); }}
                      className="px-3 py-1.5 rounded-lg text-xs text-[var(--theme-text-dim)] hover:text-[var(--theme-text-primary)] transition-colors"
                      style={{ border: '1px solid rgba(255,255,255,0.08)' }}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">Assigned Agent</label>
              <div className="relative">
                <select value={form.assignedUserId} onChange={e => updateField('assignedUserId', e.target.value)} className={`${inputClass} appearance-none cursor-pointer`}>
                  <option value="">— None —</option>
                  {teamMembers.map((u: any) => (
                    <option key={u.id} value={u.id}>{u.name}{u.role ? ` (${u.role})` : ''}</option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none text-[var(--theme-text-muted)]" />
              </div>
            </div>
          </div>
          {/* Photos */}
          <div>
            <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">Photos (URLs)</label>
            <div className="space-y-2">
              {images.map((url, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <img src={url} alt="" className="w-10 h-10 rounded object-cover flex-shrink-0 bg-white/5"
                    onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                  <input value={url} onChange={e => setImages(imgs => imgs.map((v, i) => i === idx ? e.target.value : v))}
                    placeholder="https://..." className={`${inputClass} flex-1`} />
                  <button onClick={() => setImages(imgs => imgs.filter((_, i) => i !== idx))}
                    className="p-1.5 rounded text-[var(--theme-text-dim)] hover:text-red-400 hover:bg-red-400/10 transition-colors flex-shrink-0">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
              <div className="flex gap-2">
                <input value={imgInput} onChange={e => setImgInput(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter' && imgInput.trim()) { setImages(i => [...i, imgInput.trim()]); setImgInput(''); } }}
                  placeholder="Paste photo URL and press Enter…" className={`${inputClass} flex-1`} />
                <button onClick={() => { if (imgInput.trim()) { setImages(i => [...i, imgInput.trim()]); setImgInput(''); } }}
                  className="px-3 py-2 rounded-lg bg-[var(--theme-accent)]/15 text-[var(--theme-accent)] hover:bg-[var(--theme-accent)]/25 transition-colors text-sm font-medium whitespace-nowrap">
                  + Add
                </button>
              </div>
            </div>
          </div>

          {/* ── RENTAL DETAILS ── (shown only for rental category) */}
          {form.listingCategory === 'rental' && (
            <div className="rounded-xl overflow-hidden" style={{ border: '1px solid rgba(59,130,246,0.25)', backgroundColor: 'rgba(59,130,246,0.05)' }}>
              <div className="px-4 py-2.5 flex items-center gap-2" style={{ borderBottom: '1px solid rgba(59,130,246,0.15)', backgroundColor: 'rgba(59,130,246,0.08)' }}>
                <ClipboardList className="w-3.5 h-3.5 text-blue-400" />
                <span className="text-xs font-semibold text-blue-400 uppercase tracking-wider">Rental Details</span>
              </div>
              <div className="p-4 space-y-4">
                {/* Dates */}
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">Lease End / Expiry</label>
                    <input type="date" value={form.contractExpiryDate} onChange={e => updateField('contractExpiryDate', e.target.value)} className={inputClass} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">Move In Date</label>
                    <input type="date" value={form.moveInDate} onChange={e => updateField('moveInDate', e.target.value)} className={inputClass} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">Move Out Date</label>
                    <input type="date" value={form.moveOutDate} onChange={e => updateField('moveOutDate', e.target.value)} className={inputClass} />
                  </div>
                </div>

                {/* Security Deposit */}
                <div>
                  <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">Security Deposit</label>
                  <div className="grid grid-cols-3 gap-3">
                    <input type="number" value={form.securityDepositAmount} onChange={e => updateField('securityDepositAmount', e.target.value)} placeholder="Amount (AED)" className={inputClass} />
                    <div className="relative">
                      <select value={form.securityDepositType} onChange={e => updateField('securityDepositType', e.target.value)} className={`${inputClass} appearance-none cursor-pointer`}>
                        <option value="cash">Cash</option>
                        <option value="cheque">Cheque</option>
                      </select>
                      <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none text-[var(--theme-text-muted)]" />
                    </div>
                    {form.securityDepositType === 'cheque' && (
                      <input type="text" value={form.securityDepositChequeNumber} onChange={e => updateField('securityDepositChequeNumber', e.target.value)} placeholder="Cheque number" className={inputClass} />
                    )}
                  </div>
                </div>

                {/* DEWA */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">DEWA Account #</label>
                    <input type="text" value={form.dewaAccountNumber} onChange={e => updateField('dewaAccountNumber', e.target.value)} placeholder="DEWA account number" className={inputClass} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">DEWA Registration Date</label>
                    <input type="date" value={form.dewaRegistrationDate} onChange={e => updateField('dewaRegistrationDate', e.target.value)} className={inputClass} />
                  </div>
                </div>

                {/* Chiller */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">Chiller Account #</label>
                    <input type="text" value={form.chillerAccountNumber} onChange={e => updateField('chillerAccountNumber', e.target.value)} placeholder="Chiller account number" className={inputClass} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">Chiller Provider</label>
                    <input type="text" value={form.chillerProvider} onChange={e => updateField('chillerProvider', e.target.value)} placeholder="e.g., Emicool, Empower" className={inputClass} />
                  </div>
                </div>

                {/* Rental Cheques */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-xs font-medium text-[var(--theme-text-muted)] uppercase tracking-wider">Rental Cheques</label>
                    <button type="button"
                      onClick={() => setRentalCheques(c => [...c, { chequeNumber: '', bank: '', amount: '', dueDate: '', depositedDate: '', status: 'pending' }])}
                      className="text-xs text-blue-400 hover:text-blue-300 transition-colors">
                      + Add Cheque
                    </button>
                  </div>
                  {rentalCheques.length === 0 && (
                    <p className="text-xs text-[var(--theme-text-dim)] italic">No cheques added yet</p>
                  )}
                  <div className="space-y-2">
                    {rentalCheques.map((ch, idx) => (
                      <div key={idx} className="grid grid-cols-6 gap-2 items-center">
                        <input value={ch.chequeNumber} onChange={e => setRentalCheques(c => c.map((v,i) => i===idx ? {...v, chequeNumber: e.target.value} : v))}
                          placeholder="Cheque #" className={`${inputClass} text-xs`} />
                        <input value={ch.bank} onChange={e => setRentalCheques(c => c.map((v,i) => i===idx ? {...v, bank: e.target.value} : v))}
                          placeholder="Bank" className={`${inputClass} text-xs`} />
                        <input type="number" value={ch.amount} onChange={e => setRentalCheques(c => c.map((v,i) => i===idx ? {...v, amount: e.target.value} : v))}
                          placeholder="Amount" className={`${inputClass} text-xs`} />
                        <input type="date" value={ch.dueDate} title="Due date" onChange={e => setRentalCheques(c => c.map((v,i) => i===idx ? {...v, dueDate: e.target.value} : v))}
                          className={`${inputClass} text-xs`} />
                        <input type="date" value={ch.depositedDate || ''} title="Deposited on" onChange={e => setRentalCheques(c => c.map((v,i) => i===idx ? {...v, depositedDate: e.target.value} : v))}
                          className={`${inputClass} text-xs`} />
                        <div className="flex gap-1">
                          <select value={ch.status} onChange={e => setRentalCheques(c => c.map((v,i) => i===idx ? {...v, status: e.target.value as any} : v))}
                            className={`${inputClass} text-xs appearance-none cursor-pointer flex-1`}>
                            <option value="pending">Pending</option>
                            <option value="cleared">Cleared</option>
                            <option value="bounced">Bounced</option>
                          </select>
                          <button onClick={() => setRentalCheques(c => c.filter((_,i) => i!==idx))}
                            className="p-1.5 rounded text-[var(--theme-text-dim)] hover:text-red-400 hover:bg-red-400/10 transition-colors flex-shrink-0">
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                  {rentalCheques.length > 0 && <p className="text-[10px] text-[var(--theme-text-dim)] mt-1">Columns: cheque #, bank, amount, due date, deposited on, status</p>}
                </div>

                <RentalContractFields value={rentalContract} onChange={setRentalContract} inputClass={inputClass} />
              </div>
            </div>
          )}

          {/* ── SERVICE FEES ── (both rental & sale) */}
          <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--theme-border-subtle)' }}>
            <div className="px-4 py-2.5 flex items-center gap-2" style={{ borderBottom: '1px solid var(--theme-border-subtle)', backgroundColor: 'var(--theme-bg-tertiary)' }}>
              <DollarSign className="w-3.5 h-3.5 text-[var(--theme-text-muted)]" />
              <span className="text-xs font-semibold text-[var(--theme-text-muted)] uppercase tracking-wider">Service Fees</span>
            </div>
            <div className="p-4">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">Amount (AED)</label>
                  <input type="number" value={form.serviceFeeAmount} onChange={e => updateField('serviceFeeAmount', e.target.value)} placeholder="0" className={inputClass} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">Period</label>
                  <div className="relative">
                    <select value={form.serviceFeePeriod} onChange={e => updateField('serviceFeePeriod', e.target.value)} className={`${inputClass} appearance-none cursor-pointer`}>
                      <option value="monthly">Monthly</option>
                      <option value="quarterly">Quarterly</option>
                      <option value="annually">Annually</option>
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none text-[var(--theme-text-muted)]" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">Developer Portal URL</label>
                  <input type="text" value={form.serviceFeePortalUrl} onChange={e => updateField('serviceFeePortalUrl', e.target.value)} placeholder="https://..." className={inputClass} />
                </div>
              </div>
            </div>
          </div>

          {/* ── PROPERTY INVENTORY LIST ── (both rental & sale) */}
          <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--theme-border-subtle)' }}>
            <div className="px-4 py-2.5 flex items-center justify-between" style={{ borderBottom: '1px solid var(--theme-border-subtle)', backgroundColor: 'var(--theme-bg-tertiary)' }}>
              <div className="flex items-center gap-2">
                <ClipboardList className="w-3.5 h-3.5 text-[var(--theme-text-muted)]" />
                <span className="text-xs font-semibold text-[var(--theme-text-muted)] uppercase tracking-wider">In-House Inventory List</span>
              </div>
              <button type="button"
                onClick={() => setPropInventory(p => [...p, { item: '', condition: 'good', notes: '' }])}
                className="text-xs text-[var(--theme-accent)] hover:text-[var(--theme-accent-hover)] transition-colors">
                + Add Item
              </button>
            </div>
            <div className="p-4">
              {propInventory.length === 0 && (
                <p className="text-xs text-[var(--theme-text-dim)] italic">No items added. Click "+ Add Item" to list furniture, appliances, etc.</p>
              )}
              <div className="space-y-2">
                {propInventory.map((pi, idx) => (
                  <div key={idx} className="grid grid-cols-4 gap-2 items-center">
                    <input value={pi.item} onChange={e => setPropInventory(p => p.map((v,i) => i===idx ? {...v, item: e.target.value} : v))}
                      placeholder="Item name" className={`${inputClass} text-xs col-span-2`} />
                    <div className="relative">
                      <select value={pi.condition} onChange={e => setPropInventory(p => p.map((v,i) => i===idx ? {...v, condition: e.target.value as any} : v))}
                        className={`${inputClass} text-xs appearance-none cursor-pointer`}>
                        <option value="good">Good</option>
                        <option value="fair">Fair</option>
                        <option value="poor">Poor</option>
                      </select>
                    </div>
                    <div className="flex gap-1">
                      <input value={pi.notes} onChange={e => setPropInventory(p => p.map((v,i) => i===idx ? {...v, notes: e.target.value} : v))}
                        placeholder="Notes" className={`${inputClass} text-xs flex-1`} />
                      <button onClick={() => setPropInventory(p => p.filter((_,i) => i!==idx))}
                        className="p-1.5 rounded text-[var(--theme-text-dim)] hover:text-red-400 hover:bg-red-400/10 transition-colors flex-shrink-0">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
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
  const { user } = useAuth();
  const rc = item.rentalContract || {};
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
            {item.listingCategory === 'rental' && <OwnerReportButton property={item as any} signer={user?.name || 'Property Management Team'} />}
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

          {/* ── SERVICE FEES ── */}
          {(item.serviceFeeAmount || item.serviceFeePortalUrl) && (
            <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--theme-border-subtle)' }}>
              <div className="px-4 py-2.5 flex items-center gap-2" style={{ borderBottom: '1px solid var(--theme-border-subtle)', backgroundColor: 'var(--theme-bg-secondary)' }}>
                <DollarSign className="w-3.5 h-3.5 text-[var(--theme-text-muted)]" />
                <p className="text-xs font-semibold text-[var(--theme-text-muted)] uppercase tracking-wider">Service Fees</p>
              </div>
              <div className="p-4 grid grid-cols-3 gap-3">
                {item.serviceFeeAmount && (
                  <div>
                    <p className="text-[10px] text-[var(--theme-text-muted)] uppercase tracking-wider mb-0.5">Amount</p>
                    <p className="text-sm font-semibold text-[var(--theme-text-primary)]">AED {parseFloat(item.serviceFeeAmount).toLocaleString()}</p>
                  </div>
                )}
                {item.serviceFeePeriod && (
                  <div>
                    <p className="text-[10px] text-[var(--theme-text-muted)] uppercase tracking-wider mb-0.5">Period</p>
                    <p className="text-sm text-[var(--theme-text-primary)] capitalize">{item.serviceFeePeriod}</p>
                  </div>
                )}
                {item.serviceFeePortalUrl && (
                  <div>
                    <p className="text-[10px] text-[var(--theme-text-muted)] uppercase tracking-wider mb-0.5">Developer Portal</p>
                    <a href={item.serviceFeePortalUrl} target="_blank" rel="noopener noreferrer"
                      className="text-xs text-[var(--theme-accent)] hover:underline truncate block">{item.serviceFeePortalUrl}</a>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── RENTAL DETAILS ── */}
          {item.listingCategory === 'rental' && (item.contractExpiryDate || item.moveInDate || item.moveOutDate || item.securityDepositAmount || item.dewaAccountNumber || item.chillerAccountNumber || rc.tenancyStatus || rc.tenantName || rc.ejariNumber || rc.annualRent) && (
            <div className="rounded-xl overflow-hidden" style={{ border: '1px solid rgba(59,130,246,0.2)' }}>
              <div className="px-4 py-2.5 flex items-center gap-2" style={{ borderBottom: '1px solid rgba(59,130,246,0.15)', backgroundColor: 'rgba(59,130,246,0.06)' }}>
                <ClipboardList className="w-3.5 h-3.5 text-blue-400" />
                <p className="text-xs font-semibold text-blue-400 uppercase tracking-wider">Rental Details</p>
              </div>
              <div className="p-4 space-y-4">
                {(rc.tenancyStatus || rc.tenantName || rc.ejariNumber || rc.annualRent || rc.leaseStartDate) && (
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      ['Tenancy Status', rc.tenancyStatus ? TENANCY_STATUS_LABEL[rc.tenancyStatus] : ''],
                      ['Tenant', [rc.tenantName, rc.tenantPhone].filter(Boolean).join(' · ')],
                      ['Ejari', rc.ejariNumber || ''],
                      ['Lease Start', rc.leaseStartDate ? new Date(rc.leaseStartDate).toLocaleDateString('en-GB') : ''],
                      ['Annual Rent', rc.annualRent ? `AED ${parseFloat(rc.annualRent).toLocaleString()}` : ''],
                      ['Utilities', rc.utilitiesNote || ''],
                    ].filter(([, v]) => v).map(([k, v]) => (
                      <div key={k} className="bg-[var(--theme-bg-secondary)] rounded-lg px-3 py-2">
                        <p className="text-[10px] text-[var(--theme-text-muted)] uppercase tracking-wider mb-0.5">{k}</p>
                        <p className="text-xs font-semibold text-[var(--theme-text-primary)]">{v}</p>
                      </div>
                    ))}
                  </div>
                )}
                {/* Dates */}
                {(item.contractExpiryDate || item.moveInDate || item.moveOutDate) && (
                  <div className="grid grid-cols-3 gap-3">
                    {item.contractExpiryDate && (
                      <div className="bg-[var(--theme-bg-secondary)] rounded-lg px-3 py-2">
                        <p className="text-[10px] text-[var(--theme-text-muted)] uppercase tracking-wider mb-0.5">Contract Expiry</p>
                        <p className="text-xs font-semibold text-[var(--theme-text-primary)]">{new Date(item.contractExpiryDate).toLocaleDateString('en-GB')}</p>
                      </div>
                    )}
                    {item.moveInDate && (
                      <div className="bg-[var(--theme-bg-secondary)] rounded-lg px-3 py-2">
                        <p className="text-[10px] text-[var(--theme-text-muted)] uppercase tracking-wider mb-0.5">Move In</p>
                        <p className="text-xs font-semibold text-[var(--theme-text-primary)]">{new Date(item.moveInDate).toLocaleDateString('en-GB')}</p>
                      </div>
                    )}
                    {item.moveOutDate && (
                      <div className="bg-[var(--theme-bg-secondary)] rounded-lg px-3 py-2">
                        <p className="text-[10px] text-[var(--theme-text-muted)] uppercase tracking-wider mb-0.5">Move Out</p>
                        <p className="text-xs font-semibold text-[var(--theme-text-primary)]">{new Date(item.moveOutDate).toLocaleDateString('en-GB')}</p>
                      </div>
                    )}
                  </div>
                )}
                {/* Security Deposit */}
                {item.securityDepositAmount && (
                  <div className="bg-[var(--theme-bg-secondary)] rounded-lg px-3 py-2">
                    <p className="text-[10px] text-[var(--theme-text-muted)] uppercase tracking-wider mb-0.5">Security Deposit</p>
                    <p className="text-xs font-semibold text-[var(--theme-text-primary)]">
                      AED {parseFloat(item.securityDepositAmount).toLocaleString()}
                      <span className="font-normal text-[var(--theme-text-muted)] ml-2 capitalize">({item.securityDepositType || 'cash'}
                      {item.securityDepositType === 'cheque' && item.securityDepositChequeNumber ? ` · ${item.securityDepositChequeNumber}` : ''})</span>
                    </p>
                  </div>
                )}
                {/* DEWA + Chiller */}
                {(item.dewaAccountNumber || item.chillerAccountNumber) && (
                  <div className="grid grid-cols-2 gap-3">
                    {item.dewaAccountNumber && (
                      <div className="bg-[var(--theme-bg-secondary)] rounded-lg px-3 py-2">
                        <p className="text-[10px] text-[var(--theme-text-muted)] uppercase tracking-wider mb-0.5">DEWA Account</p>
                        <p className="text-xs font-semibold text-[var(--theme-text-primary)]">{item.dewaAccountNumber}</p>
                        {item.dewaRegistrationDate && <p className="text-[10px] text-[var(--theme-text-muted)]">Registered {new Date(item.dewaRegistrationDate).toLocaleDateString('en-GB')}</p>}
                      </div>
                    )}
                    {item.chillerAccountNumber && (
                      <div className="bg-[var(--theme-bg-secondary)] rounded-lg px-3 py-2">
                        <p className="text-[10px] text-[var(--theme-text-muted)] uppercase tracking-wider mb-0.5">Chiller</p>
                        <p className="text-xs font-semibold text-[var(--theme-text-primary)]">{item.chillerAccountNumber}</p>
                        {item.chillerProvider && <p className="text-[10px] text-[var(--theme-text-muted)]">{item.chillerProvider}</p>}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── RENTAL CHEQUES ── */}
          {item.rentalCheques && item.rentalCheques.length > 0 && (
            <div className="rounded-xl overflow-hidden" style={{ border: '1px solid rgba(59,130,246,0.2)' }}>
              <div className="px-4 py-2.5 flex items-center gap-2" style={{ borderBottom: '1px solid rgba(59,130,246,0.15)', backgroundColor: 'rgba(59,130,246,0.06)' }}>
                <ClipboardList className="w-3.5 h-3.5 text-blue-400" />
                <p className="text-xs font-semibold text-blue-400 uppercase tracking-wider">Rental Cheques ({item.rentalCheques.length})</p>
              </div>
              <div className="p-3">
                <table className="w-full text-xs">
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--theme-border-subtle)' }}>
                      {['Cheque #', 'Bank', 'Amount', 'Due Date', 'Deposited', 'Status'].map(h => (
                        <th key={h} className="px-2 py-1.5 text-left text-[10px] font-medium text-[var(--theme-text-muted)] uppercase tracking-wider">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {item.rentalCheques.map((ch, i) => {
                      const stColor = ch.status === 'cleared' ? '#10b981' : ch.status === 'bounced' ? '#ef4444' : '#eab308';
                      const stBg = ch.status === 'cleared' ? 'rgba(16,185,129,0.1)' : ch.status === 'bounced' ? 'rgba(239,68,68,0.1)' : 'rgba(234,179,8,0.1)';
                      return (
                        <tr key={i} style={{ borderBottom: '1px solid var(--theme-border-subtle)' }}>
                          <td className="px-2 py-2 text-[var(--theme-text-primary)] font-medium">{ch.chequeNumber || '—'}</td>
                          <td className="px-2 py-2 text-[var(--theme-text-muted)]">{ch.bank || '—'}</td>
                          <td className="px-2 py-2 text-[var(--theme-text-primary)] font-medium">{ch.amount ? `AED ${parseFloat(ch.amount).toLocaleString()}` : '—'}</td>
                          <td className="px-2 py-2 text-[var(--theme-text-muted)]">{ch.dueDate ? new Date(ch.dueDate).toLocaleDateString('en-GB') : '—'}</td>
                          <td className="px-2 py-2 text-[var(--theme-text-muted)]">{ch.depositedDate ? new Date(ch.depositedDate).toLocaleDateString('en-GB') : '—'}</td>
                          <td className="px-2 py-2">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-medium capitalize" style={{ color: stColor, backgroundColor: stBg }}>{ch.status}</span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ── IN-HOUSE INVENTORY LIST ── */}
          {item.propertyInventoryList && item.propertyInventoryList.length > 0 && (
            <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--theme-border-subtle)' }}>
              <div className="px-4 py-2.5 flex items-center gap-2" style={{ borderBottom: '1px solid var(--theme-border-subtle)', backgroundColor: 'var(--theme-bg-secondary)' }}>
                <ClipboardList className="w-3.5 h-3.5 text-[var(--theme-text-muted)]" />
                <p className="text-xs font-semibold text-[var(--theme-text-muted)] uppercase tracking-wider">In-House Inventory ({item.propertyInventoryList.length} items)</p>
              </div>
              <div className="p-3">
                <table className="w-full text-xs">
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--theme-border-subtle)' }}>
                      {['Item', 'Condition', 'Notes'].map(h => (
                        <th key={h} className="px-2 py-1.5 text-left text-[10px] font-medium text-[var(--theme-text-muted)] uppercase tracking-wider">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {item.propertyInventoryList.map((pi, i) => {
                      const cColor = pi.condition === 'good' ? '#10b981' : pi.condition === 'poor' ? '#ef4444' : '#eab308';
                      const cBg = pi.condition === 'good' ? 'rgba(16,185,129,0.1)' : pi.condition === 'poor' ? 'rgba(239,68,68,0.1)' : 'rgba(234,179,8,0.1)';
                      return (
                        <tr key={i} style={{ borderBottom: '1px solid var(--theme-border-subtle)' }}>
                          <td className="px-2 py-2 text-[var(--theme-text-primary)] font-medium">{pi.item}</td>
                          <td className="px-2 py-2">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-medium capitalize" style={{ color: cColor, backgroundColor: cBg }}>{pi.condition}</span>
                          </td>
                          <td className="px-2 py-2 text-[var(--theme-text-muted)]">{pi.notes || '—'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── FLEET / CAR RENTAL TAB ──────────────────────────────────────────────────

interface VehicleItem {
  id: string;
  make: string;
  model: string;
  year: number | null;
  color: string | null;
  plateNumber: string;
  chassisNumber: string | null;
  category: string;
  status: string;
  dailyRate: string | null;
  weeklyRate: string | null;
  monthlyRate: string | null;
  mileage: number | null;
  fuelType: string | null;
  transmission: string | null;
  seats: number | null;
  mulkiyaExpiry: string | null;
  insuranceExpiry: string | null;
  insuranceCompany: string | null;
  salikTag: string | null;
  notes: string | null;
  currentRenterName: string | null;
  currentRenterPhone: string | null;
  rentalStartDate: string | null;
  rentalEndDate: string | null;
  securityDeposit: string | null;
  rentalAmount: string | null;
  rentalType: string | null;
  mileageLimit: number | null;
  mileageStart: number | null;
  mileageReturn: number | null;
  clientId: string | null;
  assignedUserId: string | null;
  clientName: string | null;
  clientPhone: string | null;
  salesRepName: string | null;
  salesRepEmail: string | null;
  images: string[] | null;
  createdAt: string;
}

// ── MAINTENANCE TICKET TYPES ─────────────────────────────────────────────────
interface TicketItem {
  id: string;
  organizationId: string;
  branchId?: string;
  type: string;
  vehicleId?: string;
  propertyId?: string;
  dealId?: string;
  clientId?: string;
  title: string;
  description?: string;
  category?: string;
  priority?: string;
  status?: string;
  responsibility?: string;
  assignedUserId?: string;
  scheduledDate?: string;
  completedDate?: string;
  estimatedCost?: string;
  actualCost?: string;
  billTo?: string;
  invoiceUrl?: string;
  notes?: string;
  source?: string;
  createdByUserId?: string;
  createdAt: string;
  updatedAt?: string;
  clientName?: string;
  clientPhone?: string;
  assignedUserName?: string;
  vehicleMake?: string;
  vehicleModel?: string;
  vehiclePlate?: string;
  propertyTitle?: string;
  propertyArea?: string;
}

const TICKET_CATEGORIES_VEHICLE = [
  { value: 'service', label: 'Service / Oil Change' },
  { value: 'engine', label: 'Engine' },
  { value: 'tires', label: 'Tires / Wheels' },
  { value: 'bodywork', label: 'Bodywork / Paint' },
  { value: 'electrical', label: 'Electrical' },
  { value: 'ac', label: 'A/C' },
  { value: 'brakes', label: 'Brakes' },
  { value: 'accident', label: 'Accident / Damage' },
  { value: 'other', label: 'Other' },
];

const TICKET_CATEGORIES_PROPERTY = [
  { value: 'ac', label: 'A/C' },
  { value: 'plumbing', label: 'Plumbing' },
  { value: 'electrical', label: 'Electrical' },
  { value: 'appliance', label: 'Appliance' },
  { value: 'structural', label: 'Structural' },
  { value: 'pest', label: 'Pest Control' },
  { value: 'cleaning', label: 'Cleaning' },
  { value: 'painting', label: 'Painting' },
  { value: 'other', label: 'Other' },
];

const PRIORITY_META: Record<string, { label: string; color: string; bg: string }> = {
  urgent: { label: 'Urgent', color: '#ef4444', bg: 'rgba(239,68,68,0.15)' },
  high:   { label: 'High',   color: '#f97316', bg: 'rgba(249,115,22,0.15)' },
  normal: { label: 'Normal', color: '#3b82f6', bg: 'rgba(59,130,246,0.15)' },
  low:    { label: 'Low',    color: '#6b7280', bg: 'rgba(107,114,128,0.15)' },
};

const STATUS_META: Record<string, { label: string; color: string; bg: string }> = {
  open:        { label: 'Open',        color: '#eab308', bg: 'rgba(234,179,8,0.15)' },
  in_progress: { label: 'In Progress', color: '#3b82f6', bg: 'rgba(59,130,246,0.15)' },
  scheduled:   { label: 'Scheduled',   color: '#8b5cf6', bg: 'rgba(139,92,246,0.15)' },
  resolved:    { label: 'Resolved',    color: '#10b981', bg: 'rgba(16,185,129,0.15)' },
  cancelled:   { label: 'Cancelled',   color: '#6b7280', bg: 'rgba(107,114,128,0.15)' },
};

const defaultTicketForm = {
  type: 'vehicle', vehicleId: '', propertyId: '', clientId: '', title: '',
  description: '', category: 'other', priority: 'normal', status: 'open',
  responsibility: 'company', assignedUserId: '', scheduledDate: '',
  completedDate: '', estimatedCost: '', actualCost: '', billTo: 'company',
  invoiceUrl: '', notes: '',
};

const VSTATUS: Record<string, { bg: string; color: string; label: string }> = {
  available:   { bg: 'rgba(16,185,129,0.15)', color: '#10b981', label: 'Available' },
  rented:      { bg: 'rgba(59,130,246,0.15)', color: '#3b82f6', label: 'Rented Out' },
  maintenance: { bg: 'rgba(245,158,11,0.15)', color: '#f59e0b', label: 'Maintenance' },
  inactive:    { bg: 'rgba(107,114,128,0.15)', color: '#6b7280', label: 'Inactive' },
};

const CAT_LABEL: Record<string, string> = {
  economy: 'Economy', standard: 'Standard', suv: 'SUV', luxury: 'Luxury', van: 'Van',
};

function FleetTab() {
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [assignModal, setAssignModal] = useState<VehicleItem | null>(null);
  const [addModal, setAddModal] = useState(false);
  const [assignForm, setAssignForm] = useState<{
    clientId: string; clientName: string; clientPhone: string;
    periodType: 'days' | 'weeks' | 'months' | 'year';
    duration: string; rate: string; startDate: string;
    depositPaid: boolean; securityDeposit: string; notes: string;
    mileageLimit: string; mileageStart: string; mileageReturn: string;
  }>({
    clientId: '', clientName: '', clientPhone: '',
    periodType: 'days', duration: '1', rate: '',
    startDate: new Date().toISOString().substring(0, 10),
    depositPaid: false, securityDeposit: '', notes: '',
    mileageLimit: '', mileageStart: '', mileageReturn: '',
  });
  const [showMaintenanceLog, setShowMaintenanceLog] = useState(false);

  const PERIOD_DAYS: Record<string, number> = { days: 1, weeks: 7, months: 30, year: 365 };
  const PERIOD_LABEL: Record<string, string> = { days: 'Day', weeks: 'Week', months: 'Month', year: 'Year' };
  const RENTAL_TYPE_MAP: Record<string, string> = { days: 'daily_rental', weeks: 'daily_rental', months: 'monthly_rental', year: 'long_term_lease' };

  const calcEndDate = (start: string, period: string, dur: string) => {
    if (!start || !dur) return '';
    const d = new Date(start);
    d.setDate(d.getDate() + Math.round(parseFloat(dur) * (PERIOD_DAYS[period] || 1)));
    return d.toISOString().substring(0, 10);
  };
  const rentalSubtotal = parseFloat(assignForm.rate || '0') * parseFloat(assignForm.duration || '0');
  const rentalVat = rentalSubtotal * 0.05;
  const rentalTotal = rentalSubtotal + rentalVat;
  const rentalEndDate = calcEndDate(assignForm.startDate, assignForm.periodType, assignForm.duration);
  const [addForm, setAddForm] = useState({
    make: '', model: '', year: '', color: '', plateNumber: '', chassisNumber: '',
    category: 'economy', status: 'available', dailyRate: '', weeklyRate: '', monthlyRate: '',
    mulkiyaExpiry: '', insuranceExpiry: '', insuranceCompany: 'Gulf Insurance Group',
    salikTag: '', notes: '', fuelType: 'petrol', transmission: 'automatic', seats: '5',
  });
  const [addVehicleImages, setAddVehicleImages] = useState<string[]>([]);
  const [addVehicleImgInput, setAddVehicleImgInput] = useState('');
  const [openVehicleDropdown, setOpenVehicleDropdown] = useState<string | null>(null);
  const [pendingMaintVehicle, setPendingMaintVehicle] = useState<VehicleItem | null>(null);
  const [pendingMaintTitle, setPendingMaintTitle] = useState('');
  const [pendingMaintCat, setPendingMaintCat] = useState('other');
  const [pendingMaintDesc, setPendingMaintDesc] = useState('');
  const [savingMaint, setSavingMaint] = useState(false);

  const openMaintenancePrompt = (v: VehicleItem) => {
    setPendingMaintVehicle(v);
    setPendingMaintTitle('');
    setPendingMaintCat('other');
    setPendingMaintDesc('');
  };

  const isAdmin = ['Admin', 'Organization Owner', 'Branch Manager', 'Coordinator'].includes(user?.role || '');
  const today = new Date();

  const { data: vehicleList = [], isLoading } = useQuery({
    queryKey: ['/api/vehicles'],
    queryFn: async () => {
      const r = await apiRequest('/api/vehicles');
      return r as VehicleItem[];
    },
  });

  const { data: clientsList = [] } = useQuery({
    queryKey: ['/api/crm/clients'],
    queryFn: async () => {
      const r = await apiRequest('/api/crm/clients');
      return r as any[];
    },
    enabled: !!assignModal,
  });

  const navigate = useNavigate();
  const updateMut = useMutation({
    mutationFn: async ({ id, ...body }: any) => apiRequest('PUT', `/api/vehicles/${id}`, body),
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ['/api/vehicles'] });
      queryClient.invalidateQueries({ queryKey: ['/api/deals'] });
      if (data?.autoDealId) {
        toast.success(
          (t) => (
            <span>
              Vehicle rented ✓ — a deal was created.{' '}
              <button
                onClick={() => { toast.dismiss(t.id); navigate('/deals', { state: { industry: 'car_rental' } }); }}
                style={{ textDecoration: 'underline', fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', padding: 0 }}>
                View in Deals →
              </button>
            </span>
          ) as any,
          { duration: 6000 }
        );
      } else {
        toast.success('Vehicle updated');
      }
      setAssignModal(null);
    },
    onError: () => toast.error('Failed to update vehicle'),
  });

  const createMut = useMutation({
    mutationFn: async (body: any) => apiRequest('POST', '/api/vehicles', body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/vehicles'] });
      toast.success('Vehicle added');
      setAddModal(false);
    },
    onError: () => toast.error('Failed to add vehicle'),
  });

  const deleteMut = useMutation({
    mutationFn: async (id: string) => apiRequest('DELETE', `/api/vehicles/${id}`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/vehicles'] });
      toast.success('Vehicle removed');
    },
    onError: () => toast.error('Failed to remove vehicle'),
  });

  // Stats
  const total       = vehicleList.length;
  const availableCt = vehicleList.filter(v => v.status === 'available').length;
  const rentedCt    = vehicleList.filter(v => v.status === 'rented').length;
  const maintenanceCt = vehicleList.filter(v => v.status === 'maintenance').length;
  const expiringSoon = vehicleList.filter(v => {
    if (!v.mulkiyaExpiry) return false;
    const days = Math.floor((new Date(v.mulkiyaExpiry).getTime() - today.getTime()) / 86400000);
    return days >= 0 && days <= 30;
  }).length;

  const filtered = vehicleList.filter(v => {
    const q = search.toLowerCase();
    if (q && !`${v.make} ${v.model} ${v.plateNumber} ${v.color || ''}`.toLowerCase().includes(q)) return false;
    if (statusFilter && v.status !== statusFilter) return false;
    if (categoryFilter && v.category !== categoryFilter) return false;
    return true;
  });

  const openAssign = (v: VehicleItem) => {
    const periodType: 'days' | 'weeks' | 'months' | 'year' =
      v.rentalType === 'monthly_rental' ? 'months' :
      v.rentalType === 'long_term_lease' ? 'year' : 'days';
    setAssignForm({
      clientId: v.clientId || '',
      clientName: v.currentRenterName || '',
      clientPhone: v.currentRenterPhone || '',
      periodType,
      duration: '1',
      rate: (periodType === 'months' ? v.monthlyRate : v.dailyRate) || '',
      startDate: v.rentalStartDate ? v.rentalStartDate.substring(0, 10) : new Date().toISOString().substring(0, 10),
      depositPaid: false,
      securityDeposit: v.securityDeposit || '',
      notes: v.notes || '',
      mileageLimit: v.mileageLimit ? String(v.mileageLimit) : '',
      mileageStart: v.mileageStart ? String(v.mileageStart) : v.mileage ? String(v.mileage) : '',
      mileageReturn: v.mileageReturn ? String(v.mileageReturn) : '',
    });
    setAssignModal(v);
  };

  const handleAssignSave = () => {
    if (!assignModal) return;
    const selClient = clientsList.find((c: any) => c.id === assignForm.clientId);
    const sub = parseFloat(assignForm.rate || '0') * parseFloat(assignForm.duration || '0');
    const totalWithVat = sub + sub * 0.05;
    const endDate = calcEndDate(assignForm.startDate, assignForm.periodType, assignForm.duration);
    const rentalType = RENTAL_TYPE_MAP[assignForm.periodType] || 'daily_rental';
    updateMut.mutate({
      id: assignModal.id,
      status: 'rented',
      clientId:           assignForm.clientId || null,
      assignedUserId:     selClient?.assignedUserId || null,
      currentRenterName:  assignForm.clientName || selClient?.name || null,
      currentRenterPhone: assignForm.clientPhone || selClient?.phone || null,
      rentalStartDate:    assignForm.startDate || null,
      rentalEndDate:      endDate || null,
      dailyRate:          assignForm.periodType === 'days' || assignForm.periodType === 'weeks' ? assignForm.rate || null : null,
      monthlyRate:        assignForm.periodType === 'months' ? assignForm.rate || null : null,
      securityDeposit:    assignForm.securityDeposit || null,
      rentalAmount:       totalWithVat > 0 ? String(totalWithVat.toFixed(2)) : null,
      rentalType,
      notes:              assignForm.notes || null,
      mileageLimit:       (assignForm as any).mileageLimit ? parseInt((assignForm as any).mileageLimit) : null,
      mileageStart:       (assignForm as any).mileageStart ? parseInt((assignForm as any).mileageStart) : null,
      mileageReturn:      (assignForm as any).mileageReturn ? parseInt((assignForm as any).mileageReturn) : null,
    });
  };

  const handleRelease = (v: VehicleItem) => {
    if (!confirm(`Release ${v.make} ${v.model} [${v.plateNumber}] back to available?`)) return;
    updateMut.mutate({
      id: v.id, status: 'available',
      clientId: null, assignedUserId: null,
      currentRenterName: null, currentRenterPhone: null,
      rentalStartDate: null, rentalEndDate: null,
    });
  };

  const isOverdue = (v: VehicleItem) =>
    v.status === 'rented' && !!v.rentalEndDate && new Date(v.rentalEndDate) < today;

  const daysLeft = (ds: string | null) =>
    ds ? Math.floor((new Date(ds).getTime() - today.getTime()) / 86400000) : null;

  const inp = "w-full px-3 py-2 text-sm rounded-lg bg-[var(--theme-bg-tertiary)] border border-white/[0.08] text-[var(--theme-text-primary)] placeholder-[var(--theme-text-dim)] focus:outline-none focus:border-[#8ab4f8]/50";
  const lbl = "block text-xs font-medium text-[var(--theme-text-muted)] mb-1";

  return (
    <>
      {/* ── Stats row ── */}
      <div className="px-6 py-4" style={{ borderBottom: '1px solid var(--theme-border)' }}>
        <div className="max-w-6xl mx-auto grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { label: 'Total Fleet',   val: total,         icon: Car,           color: '#8ab4f8' },
            { label: 'Available',     val: availableCt,   icon: CheckCircle,   color: '#10b981' },
            { label: 'Rented Out',    val: rentedCt,      icon: CalendarClock, color: '#3b82f6' },
            { label: 'Maintenance',   val: maintenanceCt, icon: RefreshCw,     color: '#f59e0b' },
            { label: 'Expiring ≤30d', val: expiringSoon,  icon: ShieldAlert,   color: '#ef4444' },
          ].map(({ label, val, icon: Icon, color }) => (
            <div key={label} className="rounded-xl p-3 flex items-center gap-3"
              style={{ backgroundColor: 'var(--theme-bg-tertiary)', border: '1px solid var(--theme-border-subtle)' }}>
              <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                style={{ backgroundColor: `${color}20` }}>
                <Icon className="w-4 h-4" style={{ color }} />
              </div>
              <div>
                <p className="text-xl font-semibold leading-tight" style={{ color }}>{val}</p>
                <p className="text-xs text-[var(--theme-text-muted)]">{label}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Filters + Add ── */}
      <div className="px-6 py-3" style={{ borderBottom: '1px solid var(--theme-border)' }}>
        <div className="max-w-6xl mx-auto flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-44">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--theme-text-dim)]" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search plate, make, model…"
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-[var(--theme-bg-tertiary)] border border-white/[0.08] text-[var(--theme-text-primary)] placeholder-[var(--theme-text-dim)] focus:outline-none focus:border-[#8ab4f8]/50" />
          </div>
          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
            className="appearance-none px-3 py-1.5 text-xs rounded-lg bg-[var(--theme-bg-tertiary)] border border-white/[0.08] text-[var(--theme-text-primary)] focus:outline-none">
            <option value="">All Statuses</option>
            {Object.entries(VSTATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
          <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}
            className="appearance-none px-3 py-1.5 text-xs rounded-lg bg-[var(--theme-bg-tertiary)] border border-white/[0.08] text-[var(--theme-text-primary)] focus:outline-none">
            <option value="">All Categories</option>
            {Object.entries(CAT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <span className="text-xs text-[var(--theme-text-muted)]">{filtered.length} of {total}</span>
          <div className="flex-1" />
          {/* Maintenance log toggle */}
          <button
            onClick={() => setShowMaintenanceLog(v => !v)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors"
            style={{
              backgroundColor: showMaintenanceLog ? 'rgba(234,179,8,0.15)' : 'rgba(255,255,255,0.06)',
              color: showMaintenanceLog ? '#eab308' : 'var(--theme-text-muted)',
              border: `1px solid ${showMaintenanceLog ? 'rgba(234,179,8,0.3)' : 'rgba(255,255,255,0.08)'}`,
            }}>
            <Wrench className="w-3.5 h-3.5" />
            Maintenance Log
          </button>
          {/* View toggle */}
          {!showMaintenanceLog && (
            <div className="flex rounded-lg overflow-hidden border border-white/[0.08]">
              <button
                onClick={() => setViewMode('table')}
                className="px-2.5 py-1.5 transition-colors"
                style={{ backgroundColor: viewMode === 'table' ? 'var(--theme-accent)' : 'var(--theme-bg-tertiary)', color: viewMode === 'table' ? 'var(--theme-accent-on)' : 'var(--theme-text-muted)' }}
                title="Table view"
              >
                <List className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setViewMode('grid')}
                className="px-2.5 py-1.5 transition-colors"
                style={{ backgroundColor: viewMode === 'grid' ? 'var(--theme-accent)' : 'var(--theme-bg-tertiary)', color: viewMode === 'grid' ? 'var(--theme-accent-on)' : 'var(--theme-text-muted)' }}
                title="Grid view"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          {isAdmin && !showMaintenanceLog && (
            <button onClick={() => setAddModal(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-full text-sm font-medium bg-[var(--theme-accent)] text-[var(--theme-accent-on)] hover:bg-[var(--theme-accent-hover)] transition-colors">
              <Plus className="w-4 h-4" />Add Vehicle
            </button>
          )}
        </div>
      </div>

      {/* ── Maintenance Log (inline toggle) ── */}
      {showMaintenanceLog && (
        <div className="px-6 py-5">
          <div className="max-w-6xl mx-auto">
            <MaintenanceTab />
          </div>
        </div>
      )}

      {/* ── Table / Grid ── */}
      {!showMaintenanceLog && <div className="px-6 py-5">
        <div className="max-w-6xl mx-auto">
          {isLoading ? (
            <div className="flex items-center justify-center h-48">
              <Loader2 className="w-8 h-8 animate-spin text-[var(--theme-accent)]" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-16">
              <Car className="w-10 h-10 mx-auto mb-4 text-[var(--theme-text-dim)]" />
              <h3 className="text-base font-medium mb-2 text-[var(--theme-text-primary)]">No vehicles found</h3>
              <p className="text-sm text-[var(--theme-text-muted)] mb-5">Add vehicles to track your car rental fleet.</p>
              {isAdmin && (
                <button onClick={() => setAddModal(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-full bg-[var(--theme-accent)] text-[var(--theme-accent-on)]">
                  <Plus className="w-4 h-4" />Add Vehicle
                </button>
              )}
            </div>
          ) : viewMode === 'grid' ? (
            /* ─── GRID / CARD VIEW ─── */
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filtered.map(v => {
                const st = VSTATUS[v.status] || VSTATUS.inactive;
                const overdue = isOverdue(v);
                const imgs = Array.isArray(v.images) ? v.images : [];
                const firstImg = imgs[0] || null;
                return (
                  <div key={v.id}
                    className="bg-[var(--theme-bg-tertiary)] rounded-xl border border-white/[0.06] overflow-hidden hover:border-[#8ab4f8]/30 transition-all group">
                    {/* Photo */}
                    <div className="aspect-[16/10] bg-[var(--theme-bg-secondary)] relative overflow-hidden">
                      {firstImg ? (
                        <img src={firstImg} alt={`${v.make} ${v.model}`} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" onError={e => { (e.target as HTMLImageElement).style.display='none'; }} />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Car className="w-10 h-10 text-[var(--theme-text-dim)]" />
                        </div>
                      )}
                      <div className="absolute top-2 left-2">
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full"
                          style={{ backgroundColor: st.bg, color: st.color }}>
                          {overdue ? '⚠ Overdue' : st.label}
                        </span>
                      </div>
                      <div className="absolute top-2 right-2">
                        <span className="text-[10px] text-[var(--theme-text-muted)] bg-black/40 px-1.5 py-0.5 rounded">
                          {CAT_LABEL[v.category] || v.category}
                        </span>
                      </div>
                    </div>
                    {/* Info */}
                    <div className="p-3.5">
                      <p className="text-sm font-semibold text-[var(--theme-text-primary)] truncate">{v.year} {v.make} {v.model}</p>
                      <div className="flex items-center justify-between mt-1 mb-2">
                        <span className="font-mono text-xs text-[var(--theme-text-muted)]">{v.plateNumber}</span>
                        {v.color && <span className="text-xs text-[var(--theme-text-dim)]">{v.color}</span>}
                      </div>
                      {v.dailyRate && (
                        <p className="text-base font-bold text-[var(--theme-accent)] mb-2">
                          AED {parseFloat(v.dailyRate).toLocaleString()}<span className="text-xs font-normal text-[var(--theme-text-muted)]">/day</span>
                        </p>
                      )}
                      {v.status === 'rented' && (v.clientName || v.currentRenterName) && (
                        <div className="flex items-center gap-1 mb-1">
                          <UserCheck className="w-3 h-3 text-[#3b82f6] flex-shrink-0" />
                          <span className="text-xs text-[var(--theme-text-muted)] truncate">{v.clientName || v.currentRenterName}</span>
                        </div>
                      )}
                      {v.rentalEndDate && (
                        <p className={`text-xs ${overdue ? 'text-red-400' : 'text-[var(--theme-text-muted)]'}`}>
                          Return: {new Date(v.rentalEndDate).toLocaleDateString('en-GB', { day:'2-digit', month:'short' })}
                        </p>
                      )}
                      {isAdmin && (
                        <div className="mt-3 pt-2 border-t border-white/[0.04] flex items-center justify-between">
                          {/* Primary action label */}
                          <span className="text-[10px] text-[var(--theme-text-dim)] truncate">
                            {v.status === 'available' ? 'Available' : v.status === 'rented' ? 'Rented' : v.status === 'maintenance' ? 'Maintenance' : 'Inactive'}
                          </span>
                          {/* 3-dot menu */}
                          <div className="relative">
                            <button
                              onClick={() => setOpenVehicleDropdown(openVehicleDropdown === v.id ? null : v.id)}
                              className="p-1.5 rounded-lg text-[var(--theme-text-muted)] hover:text-[var(--theme-text-primary)] hover:bg-white/[0.08] transition-colors"
                            >
                              <MoreVertical className="w-4 h-4" />
                            </button>
                            {openVehicleDropdown === v.id && (
                              <div className="absolute right-0 bottom-8 z-30 w-44 rounded-xl shadow-2xl py-1 overflow-hidden"
                                style={{ backgroundColor: 'var(--theme-bg-tertiary)', border: '1px solid var(--theme-border-subtle)' }}>
                                {v.status === 'available' && (
                                  <button onClick={() => { openAssign(v); setOpenVehicleDropdown(null); }}
                                    className="w-full flex items-center gap-2 px-3 py-2 text-xs text-[#3b82f6] hover:bg-[#3b82f6]/10 transition-colors">
                                    <Car className="w-3.5 h-3.5" /> Rent Out
                                  </button>
                                )}
                                {v.status === 'rented' && (
                                  <>
                                    <button onClick={() => { openAssign(v); setOpenVehicleDropdown(null); }}
                                      className="w-full flex items-center gap-2 px-3 py-2 text-xs text-[var(--theme-text-primary)] hover:bg-white/[0.06] transition-colors">
                                      <Edit2 className="w-3.5 h-3.5 text-[var(--theme-text-muted)]" /> Edit Rental
                                    </button>
                                    <button onClick={() => { handleRelease(v); setOpenVehicleDropdown(null); }}
                                      className="w-full flex items-center gap-2 px-3 py-2 text-xs text-[#10b981] hover:bg-[#10b981]/10 transition-colors">
                                      <CheckCircle className="w-3.5 h-3.5" /> Release
                                    </button>
                                  </>
                                )}
                                {v.status !== 'available' && (
                                  <button onClick={() => { updateMut.mutate({ id: v.id, status: 'available' }); setOpenVehicleDropdown(null); }}
                                    className="w-full flex items-center gap-2 px-3 py-2 text-xs text-[var(--theme-text-primary)] hover:bg-white/[0.06] transition-colors">
                                    <CheckCircle className="w-3.5 h-3.5 text-[#10b981]" /> → Available
                                  </button>
                                )}
                                {v.status !== 'maintenance' && (
                                  <button onClick={() => { updateMut.mutate({ id: v.id, status: 'maintenance' }); openMaintenancePrompt(v); setOpenVehicleDropdown(null); }}
                                    className="w-full flex items-center gap-2 px-3 py-2 text-xs text-[var(--theme-text-primary)] hover:bg-white/[0.06] transition-colors">
                                    <Wrench className="w-3.5 h-3.5 text-orange-400" /> → Maintenance
                                  </button>
                                )}
                                {v.status !== 'inactive' && (
                                  <button onClick={() => { updateMut.mutate({ id: v.id, status: 'inactive' }); setOpenVehicleDropdown(null); }}
                                    className="w-full flex items-center gap-2 px-3 py-2 text-xs text-[var(--theme-text-primary)] hover:bg-white/[0.06] transition-colors">
                                    <XCircle className="w-3.5 h-3.5 text-[var(--theme-text-dim)]" /> → Inactive
                                  </button>
                                )}
                                <div className="my-1 border-t border-white/[0.06]" />
                                <button onClick={() => { if (confirm('Delete this vehicle?')) { deleteMut.mutate(v.id); setOpenVehicleDropdown(null); } }}
                                  className="w-full flex items-center gap-2 px-3 py-2 text-xs text-red-400 hover:bg-red-400/10 transition-colors">
                                  <Trash2 className="w-3.5 h-3.5" /> Delete
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* ─── TABLE VIEW ─── */
            <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--theme-border-subtle)' }}>
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ backgroundColor: 'var(--theme-bg-tertiary)', borderBottom: '1px solid var(--theme-border-subtle)' }}>
                    {['Vehicle', 'Plate', 'Category', 'Status', 'Client / Renter', 'Sales Rep', 'Return Date', 'Mulkiya', ''].map(h => (
                      <th key={h} className="px-4 py-3 text-left text-xs font-medium text-[var(--theme-text-muted)] uppercase tracking-wider whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((v, i) => {
                    const st = VSTATUS[v.status] || VSTATUS.inactive;
                    const overdue = isOverdue(v);
                    const mulkDays = daysLeft(v.mulkiyaExpiry);
                    const mulkExpiring = mulkDays !== null && mulkDays >= 0 && mulkDays <= 30;
                    return (
                      <tr key={v.id}
                        style={{ backgroundColor: i % 2 === 0 ? 'var(--theme-bg-secondary)' : 'var(--theme-bg-primary)', borderBottom: '1px solid var(--theme-border-subtle)' }}
                        className="hover:bg-[var(--theme-bg-tertiary)] transition-colors">
                        <td className="px-4 py-3">
                          <p className="font-medium text-[var(--theme-text-primary)] whitespace-nowrap">{v.year} {v.make} {v.model}</p>
                          {v.color && <p className="text-xs text-[var(--theme-text-muted)]">{v.color}</p>}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-[var(--theme-text-primary)] whitespace-nowrap">{v.plateNumber}</td>
                        <td className="px-4 py-3">
                          <span className="text-xs px-2 py-0.5 rounded-full"
                            style={{ backgroundColor: 'var(--theme-bg-tertiary)', color: 'var(--theme-text-muted)' }}>
                            {CAT_LABEL[v.category] || v.category}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="text-xs px-2 py-1 rounded-full font-medium"
                            style={{ backgroundColor: st.bg, color: st.color }}>
                            {overdue ? '⚠ Overdue' : st.label}
                          </span>
                        </td>
                        {/* Client */}
                        <td className="px-4 py-3">
                          {v.status === 'rented' ? (
                            <div>
                              <p className="text-sm font-medium text-[var(--theme-text-primary)] flex items-center gap-1">
                                <UserCheck className="w-3.5 h-3.5 text-[#3b82f6] flex-shrink-0" />
                                {v.clientName || v.currentRenterName || '—'}
                              </p>
                              {(v.clientPhone || v.currentRenterPhone) && (
                                <p className="text-xs text-[var(--theme-text-muted)] flex items-center gap-1 mt-0.5">
                                  <Phone className="w-3 h-3" />{v.clientPhone || v.currentRenterPhone}
                                </p>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-[var(--theme-text-dim)]">—</span>
                          )}
                        </td>
                        {/* Sales Rep */}
                        <td className="px-4 py-3">
                          {v.salesRepName ? (
                            <div>
                              <p className="text-sm text-[var(--theme-text-primary)] flex items-center gap-1">
                                <User className="w-3.5 h-3.5 text-[var(--theme-accent)] flex-shrink-0" />{v.salesRepName}
                              </p>
                              {v.salesRepEmail && <p className="text-xs text-[var(--theme-text-muted)]">{v.salesRepEmail}</p>}
                            </div>
                          ) : (
                            <span className="text-xs text-[var(--theme-text-dim)]">—</span>
                          )}
                        </td>
                        {/* Return Date */}
                        <td className="px-4 py-3">
                          {v.rentalEndDate ? (
                            <p className={`text-xs font-medium ${overdue ? 'text-red-400' : 'text-[var(--theme-text-primary)]'}`}>
                              {overdue && <TriangleAlert className="inline w-3 h-3 mr-1" />}
                              {new Date(v.rentalEndDate).toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' })}
                            </p>
                          ) : <span className="text-xs text-[var(--theme-text-dim)]">—</span>}
                        </td>
                        {/* Mulkiya */}
                        <td className="px-4 py-3">
                          {v.mulkiyaExpiry ? (
                            <p className={`text-xs ${mulkExpiring ? 'text-orange-400 font-medium' : 'text-[var(--theme-text-muted)]'}`}>
                              {mulkExpiring && <TriangleAlert className="inline w-3 h-3 mr-1" />}
                              {new Date(v.mulkiyaExpiry).toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' })}
                              {mulkExpiring && mulkDays !== null && <span className="ml-1">({mulkDays}d)</span>}
                            </p>
                          ) : <span className="text-xs text-[var(--theme-text-dim)]">—</span>}
                        </td>
                        {/* Actions */}
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1 justify-end">
                            {isAdmin && v.status === 'available' && (
                              <>
                                <button onClick={() => openAssign(v)}
                                  className="px-2.5 py-1 rounded-lg text-xs font-medium bg-[#3b82f6]/15 text-[#3b82f6] hover:bg-[#3b82f6]/25 transition-colors whitespace-nowrap">
                                  Rent Out
                                </button>
                                <select
                                  value=""
                                  onChange={e => {
                                    const st = e.target.value;
                                    if (!st) return;
                                    updateMut.mutate({ id: v.id, status: st });
                                    if (st === 'maintenance') openMaintenancePrompt(v);
                                  }}
                                  className="appearance-none px-2 py-1 rounded-lg text-xs bg-[var(--theme-bg-tertiary)] border border-white/[0.08] text-[var(--theme-text-muted)] cursor-pointer focus:outline-none"
                                  title="Change status">
                                  <option value="">⋮</option>
                                  <option value="maintenance">→ Maintenance</option>
                                  <option value="inactive">→ Inactive</option>
                                </select>
                              </>
                            )}
                            {isAdmin && v.status === 'rented' && (
                              <>
                                <button onClick={() => openAssign(v)}
                                  className="px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap"
                                  style={{ background: 'rgba(251,191,36,0.12)', color: '#fbbf24' }}>
                                  <span className="flex items-center gap-1"><Edit2 className="w-3 h-3" />Edit Rental</span>
                                </button>
                                <button onClick={() => handleRelease(v)}
                                  className="px-2.5 py-1 rounded-lg text-xs font-medium bg-[#10b981]/15 text-[#10b981] hover:bg-[#10b981]/25 transition-colors whitespace-nowrap">
                                  Release
                                </button>
                              </>
                            )}
                            {isAdmin && (v.status === 'maintenance' || v.status === 'inactive') && (
                              <div className="flex items-center gap-1">
                                <span className="text-xs text-[var(--theme-text-dim)] px-1">
                                  {v.status === 'maintenance' ? 'In maintenance' : 'Inactive'}
                                </span>
                                <select
                                  value=""
                                  onChange={e => {
                                    const st = e.target.value;
                                    if (!st) return;
                                    updateMut.mutate({ id: v.id, status: st });
                                    if (st === 'maintenance') openMaintenancePrompt(v);
                                  }}
                                  className="appearance-none px-2 py-1 rounded-lg text-xs bg-[var(--theme-bg-tertiary)] border border-white/[0.08] text-[var(--theme-text-muted)] cursor-pointer focus:outline-none"
                                  title="Change status">
                                  <option value="">⋮</option>
                                  <option value="available">→ Available</option>
                                  {v.status !== 'maintenance' && <option value="maintenance">→ Maintenance</option>}
                                  {v.status !== 'inactive' && <option value="inactive">→ Inactive</option>}
                                </select>
                              </div>
                            )}
                            {isAdmin && (
                              <button onClick={() => { if (confirm('Delete this vehicle?')) deleteMut.mutate(v.id); }}
                                className="p-1.5 rounded-lg text-[var(--theme-text-dim)] hover:text-red-400 hover:bg-red-400/10 transition-colors">
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>}

      {/* ── Rent Out / Edit Rental Modal ── */}
      {assignModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}>
          <div className="w-full max-w-md rounded-2xl shadow-2xl" style={{ backgroundColor: 'var(--theme-bg-primary)', border: '1px solid var(--theme-border)' }}>
            <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: '1px solid var(--theme-border)' }}>
              <div>
                <h3 className="font-semibold text-[var(--theme-text-primary)]">
                  {assignModal.status === 'rented' ? 'Edit Rental' : 'Rent Out Vehicle'}
                </h3>
                <p className="text-xs text-[var(--theme-text-muted)] mt-0.5">
                  {assignModal.year} {assignModal.make} {assignModal.model} · {assignModal.plateNumber}
                </p>
              </div>
              <button onClick={() => setAssignModal(null)} className="p-1.5 rounded-lg hover:bg-white/[0.06] transition-colors">
                <X className="w-4 h-4 text-[var(--theme-text-muted)]" />
              </button>
            </div>
            <div className="px-5 py-4 space-y-3 max-h-[70vh] overflow-y-auto">
              {/* CRM client */}
              <div>
                <label className={lbl}>Link to CRM Client</label>
                <SearchableSelect
                  inputClass={inp}
                  placeholder="— Select CRM client (optional) —"
                  value={assignForm.clientId}
                  onChange={val => {
                    const c = clientsList.find((x: any) => x.id === val);
                    setAssignForm(f => ({ ...f, clientId: val, clientName: c?.name || f.clientName, clientPhone: c?.phone || f.clientPhone }));
                  }}
                  options={clientsList.map((c: any) => ({ value: c.id, label: `${c.name}${c.phone ? ` · ${c.phone}` : ''}` }))}
                />
                {assignForm.clientId && (() => {
                  const c = clientsList.find((x: any) => x.id === assignForm.clientId);
                  return c?.assignedUserName ? (
                    <p className="text-xs text-[#8ab4f8] mt-1 flex items-center gap-1">
                      <User className="w-3 h-3" />Sales Rep: {c.assignedUserName}
                    </p>
                  ) : null;
                })()}
              </div>

              {/* Renter name + phone */}
              <div className="grid grid-cols-2 gap-3">
                <div><label className={lbl}>Renter Name</label>
                  <input value={assignForm.clientName} onChange={e => setAssignForm(f => ({ ...f, clientName: e.target.value }))} placeholder="Name" className={inp} /></div>
                <div><label className={lbl}>Renter Phone</label>
                  <input value={assignForm.clientPhone} onChange={e => setAssignForm(f => ({ ...f, clientPhone: e.target.value }))} placeholder="+971…" className={inp} /></div>
              </div>

              {/* Period type selector */}
              <div>
                <label className={lbl}>Rental Period</label>
                <div className="flex gap-1.5 mb-3">
                  {(['days', 'weeks', 'months', 'year'] as const).map(p => (
                    <button key={p} type="button"
                      onClick={() => setAssignForm(f => ({ ...f, periodType: p }))}
                      className="flex-1 py-1.5 text-xs font-medium rounded-lg capitalize transition-colors"
                      style={{
                        backgroundColor: assignForm.periodType === p ? 'var(--theme-accent)' : 'rgba(255,255,255,0.06)',
                        color: assignForm.periodType === p ? 'var(--theme-accent-on)' : 'var(--theme-text-muted)',
                        border: assignForm.periodType === p ? 'none' : '1px solid rgba(255,255,255,0.08)',
                      }}>
                      {p.charAt(0).toUpperCase() + p.slice(1)}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={lbl}>Number of {PERIOD_LABEL[assignForm.periodType]}s</label>
                    <input type="number" min="1" value={assignForm.duration}
                      onChange={e => setAssignForm(f => ({ ...f, duration: e.target.value }))}
                      placeholder="1" className={inp} />
                  </div>
                  <div>
                    <label className={lbl}>Rate per {PERIOD_LABEL[assignForm.periodType]} (AED)</label>
                    <input type="number" value={assignForm.rate}
                      onChange={e => setAssignForm(f => ({ ...f, rate: e.target.value }))}
                      placeholder="0" className={inp} />
                  </div>
                </div>
              </div>

              {/* Start date + auto end date */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={lbl}>Start Date</label>
                  <input type="date" value={assignForm.startDate}
                    onChange={e => setAssignForm(f => ({ ...f, startDate: e.target.value }))}
                    className={inp} />
                </div>
                <div>
                  <label className={lbl}>Return Date (auto)</label>
                  <input type="text" value={rentalEndDate} readOnly
                    className={`${inp} opacity-60 cursor-not-allowed`} placeholder="—" />
                </div>
              </div>

              {/* Auto-calculated summary */}
              {rentalSubtotal > 0 && (
                <div className="rounded-lg p-3 space-y-1.5" style={{ background: 'rgba(59,130,246,0.08)', border: '1px solid rgba(59,130,246,0.2)' }}>
                  <div className="flex justify-between text-xs text-[var(--theme-text-muted)]">
                    <span>{assignForm.duration} {assignForm.periodType} × AED {parseFloat(assignForm.rate || '0').toLocaleString()}</span>
                    <span>AED {rentalSubtotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-xs text-[var(--theme-text-muted)]">
                    <span>VAT (5%)</span>
                    <span>AED {rentalVat.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-sm font-semibold text-[var(--theme-text-primary)] pt-1.5" style={{ borderTop: '1px solid rgba(59,130,246,0.25)' }}>
                    <span>Total incl. VAT</span>
                    <span className="text-[#8ab4f8]">AED {rentalTotal.toFixed(2)}</span>
                  </div>
                </div>
              )}

              {/* Security deposit + paid toggle */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={lbl}>Security Deposit (AED)</label>
                  <input type="number" value={assignForm.securityDeposit}
                    onChange={e => setAssignForm(f => ({ ...f, securityDeposit: e.target.value }))}
                    placeholder="0" className={inp} />
                </div>
                <div className="flex flex-col justify-end pb-0.5">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <div
                      onClick={() => setAssignForm(f => ({ ...f, depositPaid: !f.depositPaid }))}
                      className="relative w-9 h-5 rounded-full transition-colors cursor-pointer flex-shrink-0"
                      style={{ backgroundColor: assignForm.depositPaid ? '#10b981' : 'rgba(255,255,255,0.12)' }}>
                      <div className="absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all"
                        style={{ left: assignForm.depositPaid ? '1.25rem' : '0.125rem' }} />
                    </div>
                    <span className="text-sm" style={{ color: assignForm.depositPaid ? '#10b981' : 'var(--theme-text-muted)' }}>
                      {assignForm.depositPaid ? 'Deposit Paid' : 'Not Paid'}
                    </span>
                  </label>
                </div>
              </div>

              {/* Mileage tracking */}
              <div>
                <label className={lbl} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <span>Mileage Tracking</span>
                  {assignForm.periodType === 'months' || assignForm.periodType === 'year' ? (
                    <span className="text-[10px] px-1.5 py-0.5 rounded font-medium" style={{ background: 'rgba(59,130,246,0.15)', color: '#8ab4f8' }}>for reports</span>
                  ) : null}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className={lbl}>Km Limit / Period</label>
                    <input type="number" value={(assignForm as any).mileageLimit}
                      onChange={e => setAssignForm(f => ({ ...f, mileageLimit: e.target.value } as any))}
                      placeholder="e.g. 3000" className={inp} />
                  </div>
                  <div>
                    <label className={lbl}>Starting Km</label>
                    <input type="number" value={(assignForm as any).mileageStart}
                      onChange={e => setAssignForm(f => ({ ...f, mileageStart: e.target.value } as any))}
                      placeholder="Odometer" className={inp} />
                  </div>
                  <div>
                    <label className={lbl}>Return Km</label>
                    <input type="number" value={(assignForm as any).mileageReturn}
                      onChange={e => setAssignForm(f => ({ ...f, mileageReturn: e.target.value } as any))}
                      placeholder="On return" className={inp} />
                  </div>
                </div>
                {/* Live overage warning */}
                {(assignForm as any).mileageLimit && (assignForm as any).mileageStart && (assignForm as any).mileageReturn && (() => {
                  const driven = parseInt((assignForm as any).mileageReturn) - parseInt((assignForm as any).mileageStart);
                  const limit = parseInt((assignForm as any).mileageLimit);
                  const overage = driven - limit;
                  return overage > 0 ? (
                    <p className="text-xs mt-1 font-medium" style={{ color: '#f87171' }}>
                      ⚠ Mileage exceeded by {overage.toLocaleString()} km ({driven.toLocaleString()} driven / {limit.toLocaleString()} allowed)
                    </p>
                  ) : driven > 0 ? (
                    <p className="text-xs mt-1" style={{ color: '#4ade80' }}>
                      ✓ {driven.toLocaleString()} km driven — {(limit - driven).toLocaleString()} km remaining
                    </p>
                  ) : null;
                })()}
              </div>

              <div><label className={lbl}>Notes</label>
                <textarea value={assignForm.notes} onChange={e => setAssignForm(f => ({ ...f, notes: e.target.value }))} rows={2} className={`${inp} resize-none`} /></div>
            </div>
            <div className="flex items-center justify-end gap-2 px-5 py-4" style={{ borderTop: '1px solid var(--theme-border)' }}>
              <button onClick={() => setAssignModal(null)} className="px-4 py-2 text-sm rounded-lg text-[var(--theme-text-muted)] hover:bg-white/[0.05] transition-colors">Cancel</button>
              <button onClick={handleAssignSave} disabled={updateMut.isPending}
                className="px-4 py-2 text-sm font-medium rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-on)] hover:bg-[var(--theme-accent-hover)] disabled:opacity-50 transition-colors">
                {updateMut.isPending ? 'Saving…' : 'Confirm Rental'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Add Vehicle Modal ── */}
      {addModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}>
          <div className="w-full max-w-lg rounded-2xl shadow-2xl overflow-y-auto max-h-[90vh]"
            style={{ backgroundColor: 'var(--theme-bg-primary)', border: '1px solid var(--theme-border)' }}>
            <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: '1px solid var(--theme-border)' }}>
              <h3 className="font-semibold text-[var(--theme-text-primary)]">Add Vehicle</h3>
              <button onClick={() => setAddModal(false)} className="p-1.5 rounded-lg hover:bg-white/[0.06] transition-colors">
                <X className="w-4 h-4 text-[var(--theme-text-muted)]" />
              </button>
            </div>
            <div className="px-5 py-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div><label className={lbl}>Make *</label>
                  <input value={addForm.make} onChange={e => setAddForm(f => ({ ...f, make: e.target.value }))} placeholder="e.g. Mitsubishi" className={inp} /></div>
                <div><label className={lbl}>Model *</label>
                  <input value={addForm.model} onChange={e => setAddForm(f => ({ ...f, model: e.target.value }))} placeholder="e.g. Attrage" className={inp} /></div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div><label className={lbl}>Year</label>
                  <input type="number" value={addForm.year} onChange={e => setAddForm(f => ({ ...f, year: e.target.value }))} placeholder="2024" className={inp} /></div>
                <div><label className={lbl}>Color</label>
                  <input value={addForm.color} onChange={e => setAddForm(f => ({ ...f, color: e.target.value }))} placeholder="White" className={inp} /></div>
                <div><label className={lbl}>Plate No. *</label>
                  <input value={addForm.plateNumber} onChange={e => setAddForm(f => ({ ...f, plateNumber: e.target.value }))} placeholder="12345 AB" className={inp} /></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className={lbl}>Category</label>
                  <select value={addForm.category} onChange={e => setAddForm(f => ({ ...f, category: e.target.value }))} className={inp}>
                    {Object.entries(CAT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select></div>
                <div><label className={lbl}>Status</label>
                  <select value={addForm.status} onChange={e => setAddForm(f => ({ ...f, status: e.target.value }))} className={inp}>
                    {Object.entries(VSTATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                  </select></div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div><label className={lbl}>Daily (AED)</label>
                  <input type="number" value={addForm.dailyRate} onChange={e => setAddForm(f => ({ ...f, dailyRate: e.target.value }))} placeholder="0" className={inp} /></div>
                <div><label className={lbl}>Weekly (AED)</label>
                  <input type="number" value={addForm.weeklyRate} onChange={e => setAddForm(f => ({ ...f, weeklyRate: e.target.value }))} placeholder="0" className={inp} /></div>
                <div><label className={lbl}>Monthly (AED)</label>
                  <input type="number" value={addForm.monthlyRate} onChange={e => setAddForm(f => ({ ...f, monthlyRate: e.target.value }))} placeholder="0" className={inp} /></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className={lbl}>Mulkiya Expiry</label>
                  <input type="date" value={addForm.mulkiyaExpiry} onChange={e => setAddForm(f => ({ ...f, mulkiyaExpiry: e.target.value }))} className={inp} /></div>
                <div><label className={lbl}>Insurance Expiry</label>
                  <input type="date" value={addForm.insuranceExpiry} onChange={e => setAddForm(f => ({ ...f, insuranceExpiry: e.target.value }))} className={inp} /></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className={lbl}>Insurance Co.</label>
                  <input value={addForm.insuranceCompany} onChange={e => setAddForm(f => ({ ...f, insuranceCompany: e.target.value }))} className={inp} /></div>
                <div><label className={lbl}>Chassis No.</label>
                  <input value={addForm.chassisNumber} onChange={e => setAddForm(f => ({ ...f, chassisNumber: e.target.value }))} className={inp} /></div>
              </div>
              <div><label className={lbl}>Notes</label>
                <textarea value={addForm.notes} onChange={e => setAddForm(f => ({ ...f, notes: e.target.value }))} rows={2} className={`${inp} resize-none`} /></div>
              {/* Photos */}
              <div>
                <label className={lbl}>Photos (URLs)</label>
                <div className="space-y-2">
                  {addVehicleImages.map((url, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <img src={url} alt="" className="w-10 h-10 rounded object-cover flex-shrink-0 bg-white/5"
                        onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                      <input value={url} onChange={e => setAddVehicleImages(imgs => imgs.map((v2, i) => i === idx ? e.target.value : v2))}
                        placeholder="https://…" className={`${inp} flex-1`} />
                      <button onClick={() => setAddVehicleImages(imgs => imgs.filter((_, i) => i !== idx))}
                        className="p-1.5 rounded text-[var(--theme-text-dim)] hover:text-red-400 hover:bg-red-400/10 transition-colors flex-shrink-0">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  <div className="flex gap-2">
                    <input value={addVehicleImgInput} onChange={e => setAddVehicleImgInput(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter' && addVehicleImgInput.trim()) { setAddVehicleImages(i => [...i, addVehicleImgInput.trim()]); setAddVehicleImgInput(''); } }}
                      placeholder="Paste photo URL and press Enter…" className={`${inp} flex-1`} />
                    <button onClick={() => { if (addVehicleImgInput.trim()) { setAddVehicleImages(i => [...i, addVehicleImgInput.trim()]); setAddVehicleImgInput(''); } }}
                      className="px-3 py-2 rounded-lg bg-[var(--theme-accent)]/15 text-[var(--theme-accent)] hover:bg-[var(--theme-accent)]/25 transition-colors text-sm font-medium whitespace-nowrap">
                      + Add
                    </button>
                  </div>
                </div>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 px-5 py-4" style={{ borderTop: '1px solid var(--theme-border)' }}>
              <button onClick={() => { setAddModal(false); setAddVehicleImages([]); setAddVehicleImgInput(''); }} className="px-4 py-2 text-sm rounded-lg text-[var(--theme-text-muted)] hover:bg-white/[0.05] transition-colors">Cancel</button>
              <button
                onClick={() => {
                  if (!addForm.make || !addForm.model || !addForm.plateNumber) { toast.error('Make, model and plate are required'); return; }
                  createMut.mutate({ ...addForm, year: addForm.year ? parseInt(addForm.year) : null, seats: addForm.seats ? parseInt(addForm.seats) : 5, images: addVehicleImages.filter(Boolean) });
                }}
                disabled={createMut.isPending}
                className="px-4 py-2 text-sm font-medium rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-on)] hover:bg-[var(--theme-accent-hover)] disabled:opacity-50 transition-colors">
                {createMut.isPending ? 'Adding…' : 'Add Vehicle'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Maintenance Ticket Quick-Create Prompt */}
      {pendingMaintVehicle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}>
          <div className="w-full max-w-md rounded-2xl shadow-2xl" style={{ backgroundColor: 'var(--theme-bg-primary)', border: '1px solid var(--theme-border)' }}>
            <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: '1px solid var(--theme-border)' }}>
              <div className="flex items-center gap-2">
                <Wrench className="w-4 h-4 text-orange-400" />
                <div>
                  <p className="font-semibold text-sm text-[var(--theme-text-primary)]">Create Maintenance Ticket</p>
                  <p className="text-xs text-[var(--theme-text-muted)]">{pendingMaintVehicle.year} {pendingMaintVehicle.make} {pendingMaintVehicle.model} · {pendingMaintVehicle.plateNumber}</p>
                </div>
              </div>
              <button onClick={() => setPendingMaintVehicle(null)} className="p-1.5 rounded-lg hover:bg-white/[0.06] transition-colors">
                <X className="w-4 h-4 text-[var(--theme-text-muted)]" />
              </button>
            </div>
            <div className="px-5 py-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1">Ticket Title *</label>
                <input value={pendingMaintTitle} onChange={e => setPendingMaintTitle(e.target.value)}
                  placeholder="e.g. Oil change, Brake inspection…"
                  className="w-full px-3 py-2 rounded-lg text-sm border focus:outline-none"
                  style={{ backgroundColor: 'var(--theme-bg-secondary)', borderColor: 'rgba(255,255,255,0.08)', color: 'var(--theme-text-primary)' }} />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1">Category</label>
                <select value={pendingMaintCat} onChange={e => setPendingMaintCat(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg text-sm border focus:outline-none cursor-pointer"
                  style={{ backgroundColor: 'var(--theme-bg-secondary)', borderColor: 'rgba(255,255,255,0.08)', color: 'var(--theme-text-primary)' }}>
                  {['routine_service','repair','inspection','cleaning','tires','battery','bodywork','ac','electrical','other'].map(c => (
                    <option key={c} value={c}>{c.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1">Description</label>
                <textarea value={pendingMaintDesc} onChange={e => setPendingMaintDesc(e.target.value)}
                  rows={3} placeholder="Optional details…"
                  className="w-full px-3 py-2 rounded-lg text-sm border focus:outline-none resize-none"
                  style={{ backgroundColor: 'var(--theme-bg-secondary)', borderColor: 'rgba(255,255,255,0.08)', color: 'var(--theme-text-primary)' }} />
              </div>
            </div>
            <div className="flex items-center justify-between gap-2 px-5 py-4" style={{ borderTop: '1px solid var(--theme-border)' }}>
              <button onClick={() => setPendingMaintVehicle(null)}
                className="px-4 py-2 text-sm rounded-lg text-[var(--theme-text-muted)] hover:bg-white/[0.05] transition-colors">
                Skip
              </button>
              <button
                disabled={!pendingMaintTitle.trim() || savingMaint}
                onClick={async () => {
                  if (!pendingMaintTitle.trim()) return;
                  setSavingMaint(true);
                  try {
                    await apiRequest('POST', '/api/maintenance-tickets', {
                      type: 'vehicle',
                      vehicleId: pendingMaintVehicle.id,
                      title: pendingMaintTitle.trim(),
                      category: pendingMaintCat,
                      description: pendingMaintDesc.trim(),
                      priority: 'normal',
                      status: 'open',
                    });
                    queryClient.invalidateQueries({ queryKey: ['/api/maintenance-tickets'] });
                    toast.success('Maintenance ticket created');
                    setPendingMaintVehicle(null);
                  } catch {
                    toast.error('Failed to create ticket');
                  } finally {
                    setSavingMaint(false);
                  }
                }}
                className="px-4 py-2 text-sm font-medium rounded-lg disabled:opacity-50 transition-colors"
                style={{ backgroundColor: 'var(--theme-accent)', color: 'var(--theme-accent-on)' }}>
                {savingMaint ? 'Creating…' : 'Create Ticket'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// ─── MAINTENANCE TAB ──────────────────────────────────────────────────────────
function MaintenanceTab({ defaultType, preselectedPropertyId, onConsumePropertyId }: { defaultType?: 'property' | 'vehicle'; preselectedPropertyId?: string; onConsumePropertyId?: () => void } = {}) {
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState(defaultType === 'property' ? 'property' : 'all');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterPriority, setFilterPriority] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [editingTicket, setEditingTicket] = useState<TicketItem | null>(null);
  const [form, setForm] = useState({ ...defaultTicketForm, type: defaultType || 'vehicle' });
  const [createExpense, setCreateExpense] = useState(false);
  const [invoiceMode, setInvoiceMode] = useState<'url' | 'upload'>('url');

  useEffect(() => {
    if (preselectedPropertyId) {
      setForm(f => ({ ...defaultTicketForm, type: 'property', propertyId: preselectedPropertyId }));
      setShowCreate(true);
      if (onConsumePropertyId) onConsumePropertyId();
    }
  }, [preselectedPropertyId]);

  const isAdmin = ['Admin', 'Organization Owner', 'Branch Manager', 'Coordinator'].includes(user?.role || '');

  const { data: tickets = [], isLoading } = useQuery({
    queryKey: ['/api/maintenance-tickets'],
    queryFn: async () => (await apiRequest('/api/maintenance-tickets')) as TicketItem[],
  });

  const { data: vehicleList = [] } = useQuery({
    queryKey: ['/api/vehicles'],
    queryFn: async () => (await apiRequest('/api/vehicles')) as any[],
  });

  const { data: inventoryList = [] } = useQuery({
    queryKey: ['/api/inventory'],
    queryFn: async () => (await apiRequest('/api/inventory')) as any[],
  });

  const { data: clientsList = [] } = useQuery({
    queryKey: ['/api/crm/clients'],
    queryFn: async () => (await apiRequest('/api/crm/clients')) as any[],
  });

  const { data: teamMembers = [] } = useQuery({
    queryKey: ['/api/users'],
    queryFn: async () => (await apiRequest('/api/users')) as any[],
  });

  const createMut = useMutation({
    mutationFn: async (body: any) => {
      const ticket: any = await apiRequest('POST', '/api/maintenance-tickets', body);
      if (createExpense && body.actualCost) {
        await apiRequest('POST', '/api/expenses', {
          title: body.title,
          amount: body.actualCost,
          category: 'maintenance',
          status: 'paid',
          date: new Date().toISOString(),
          notes: body.notes || '',
          maintenanceTicketId: ticket.id,
        });
      }
      return ticket;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/maintenance-tickets'] });
      queryClient.invalidateQueries({ queryKey: ['/api/expenses'] });
      toast.success('Ticket created');
      setShowCreate(false);
      setForm({ ...defaultTicketForm });
      setCreateExpense(false);
    },
    onError: () => toast.error('Failed to create ticket'),
  });

  const updateMut = useMutation({
    mutationFn: async ({ id, body }: any) => {
      const ticket = await apiRequest('PUT', `/api/maintenance-tickets/${id}`, body);
      if (createExpense && body.actualCost) {
        await apiRequest('POST', '/api/expenses', {
          title: body.title,
          amount: body.actualCost,
          category: 'maintenance',
          status: 'paid',
          date: new Date().toISOString(),
          notes: body.notes || '',
          maintenanceTicketId: id,
        });
      }
      return ticket;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/maintenance-tickets'] });
      queryClient.invalidateQueries({ queryKey: ['/api/expenses'] });
      toast.success('Ticket updated');
      setEditingTicket(null);
      setCreateExpense(false);
    },
    onError: () => toast.error('Failed to update ticket'),
  });

  const deleteMut = useMutation({
    mutationFn: async (id: string) => apiRequest('DELETE', `/api/maintenance-tickets/${id}`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/maintenance-tickets'] });
      toast.success('Ticket deleted');
    },
    onError: () => toast.error('Failed to delete ticket'),
  });

  const openCt      = tickets.filter(t => t.status === 'open').length;
  const inProgCt    = tickets.filter(t => t.status === 'in_progress').length;
  const scheduledCt = tickets.filter(t => t.status === 'scheduled').length;
  const resolvedCt  = tickets.filter(t => t.status === 'resolved').length;

  const filtered = tickets.filter(t => {
    if (filterType !== 'all' && t.type !== filterType) return false;
    if (filterStatus && t.status !== filterStatus) return false;
    if (filterPriority && t.priority !== filterPriority) return false;
    if (search) {
      const q = search.toLowerCase();
      if (!`${t.title} ${t.clientName || ''} ${t.vehiclePlate || ''} ${t.propertyTitle || ''}`.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const openModal = (ticket?: TicketItem) => {
    if (ticket) {
      setForm({
        type: ticket.type || 'vehicle',
        vehicleId: ticket.vehicleId || '',
        propertyId: ticket.propertyId || '',
        clientId: ticket.clientId || '',
        title: ticket.title,
        description: ticket.description || '',
        category: ticket.category || 'other',
        priority: ticket.priority || 'normal',
        status: ticket.status || 'open',
        responsibility: ticket.responsibility || 'company',
        assignedUserId: ticket.assignedUserId || '',
        scheduledDate: ticket.scheduledDate ? ticket.scheduledDate.substring(0, 10) : '',
        completedDate: ticket.completedDate ? ticket.completedDate.substring(0, 10) : '',
        estimatedCost: ticket.estimatedCost || '',
        actualCost: ticket.actualCost || '',
        billTo: ticket.billTo || 'company',
        invoiceUrl: ticket.invoiceUrl || '',
        notes: ticket.notes || '',
      });
      setEditingTicket(ticket);
    } else {
      setForm({ ...defaultTicketForm });
      setShowCreate(true);
    }
    setCreateExpense(false);
  };

  const handleSave = () => {
    if (!form.title.trim()) { toast.error('Title is required'); return; }
    const body = {
      ...form,
      vehicleId:      form.vehicleId      || null,
      propertyId:     form.propertyId     || null,
      clientId:       form.clientId       || null,
      assignedUserId: form.assignedUserId || null,
      scheduledDate:  form.scheduledDate  || null,
      completedDate:  form.completedDate  || null,
      estimatedCost:  form.estimatedCost  || null,
      actualCost:     form.actualCost     || null,
    };
    if (editingTicket) {
      updateMut.mutate({ id: editingTicket.id, body });
    } else {
      createMut.mutate(body);
    }
  };

  const categories = form.type === 'vehicle' ? TICKET_CATEGORIES_VEHICLE : TICKET_CATEGORIES_PROPERTY;
  const showModal = showCreate || !!editingTicket;

  const inp = `w-full px-3 py-2 rounded-lg text-sm text-[var(--theme-text-primary)] bg-[var(--theme-bg-tertiary)] border border-[var(--theme-border-subtle)] focus:outline-none focus:border-[var(--theme-accent)] transition-colors`;
  const lbl = `block text-xs font-medium text-[var(--theme-text-muted)] mb-1`;

  return (
    <div className="max-w-6xl mx-auto px-6 py-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
        {([
          { label: 'Open',        count: openCt,      color: '#eab308', icon: AlertCircle },
          { label: 'In Progress', count: inProgCt,    color: '#3b82f6', icon: Loader2 },
          { label: 'Scheduled',   count: scheduledCt, color: '#8b5cf6', icon: CalendarClock },
          { label: 'Resolved',    count: resolvedCt,  color: '#10b981', icon: CheckCircle },
        ] as const).map(({ label, count, color, icon: Icon }) => (
          <div key={label} className="rounded-xl px-4 py-3 flex items-center gap-3"
            style={{ backgroundColor: 'var(--theme-bg-primary)', border: '1px solid var(--theme-border)' }}>
            <Icon className="w-5 h-5 shrink-0" style={{ color }} />
            <div>
              <div className="text-2xl font-bold" style={{ color }}>{count}</div>
              <div className="text-xs text-[var(--theme-text-muted)]">{label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--theme-text-dim)]" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search tickets…"
            className="w-full pl-9 pr-3 py-2 rounded-lg text-sm bg-[var(--theme-bg-primary)] border border-[var(--theme-border)] text-[var(--theme-text-primary)] focus:outline-none" />
        </div>
        <select value={filterType} onChange={e => setFilterType(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg bg-[var(--theme-bg-primary)] border border-[var(--theme-border)] text-[var(--theme-text-primary)] focus:outline-none cursor-pointer">
          <option value="all">All Types</option>
          <option value="vehicle">Vehicle</option>
          <option value="property">Property</option>
        </select>
        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg bg-[var(--theme-bg-primary)] border border-[var(--theme-border)] text-[var(--theme-text-primary)] focus:outline-none cursor-pointer">
          <option value="">All Statuses</option>
          {Object.entries(STATUS_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <select value={filterPriority} onChange={e => setFilterPriority(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg bg-[var(--theme-bg-primary)] border border-[var(--theme-border)] text-[var(--theme-text-primary)] focus:outline-none cursor-pointer">
          <option value="">All Priorities</option>
          {Object.entries(PRIORITY_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        {isAdmin && (
          <button onClick={() => openModal()}
            className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg ml-auto"
            style={{ backgroundColor: 'var(--theme-accent)', color: 'var(--theme-accent-on)' }}>
            <Plus className="w-4 h-4" />New Ticket
          </button>
        )}
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-[var(--theme-accent)]" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16">
          <Wrench className="w-10 h-10 mx-auto mb-3 text-[var(--theme-text-dim)]" />
          <p className="text-[var(--theme-text-muted)]">No maintenance tickets found</p>
          {isAdmin && (
            <button onClick={() => openModal()} className="mt-3 text-sm text-[var(--theme-accent)] hover:underline">
              Create the first ticket
            </button>
          )}
        </div>
      ) : (
        <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--theme-border)' }}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ backgroundColor: 'var(--theme-bg-tertiary)', borderBottom: '1px solid var(--theme-border)' }}>
                  <th className="text-left px-4 py-3 text-[var(--theme-text-muted)] font-medium">Title / Asset</th>
                  <th className="text-left px-4 py-3 text-[var(--theme-text-muted)] font-medium">Category</th>
                  <th className="text-left px-4 py-3 text-[var(--theme-text-muted)] font-medium">Priority</th>
                  <th className="text-left px-4 py-3 text-[var(--theme-text-muted)] font-medium">Status</th>
                  <th className="text-left px-4 py-3 text-[var(--theme-text-muted)] font-medium">Client</th>
                  <th className="text-left px-4 py-3 text-[var(--theme-text-muted)] font-medium">Assigned To</th>
                  <th className="text-left px-4 py-3 text-[var(--theme-text-muted)] font-medium">Scheduled</th>
                  <th className="text-left px-4 py-3 text-[var(--theme-text-muted)] font-medium">Est. Cost</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((ticket, i) => {
                  const pMeta = PRIORITY_META[ticket.priority || 'normal'] || PRIORITY_META.normal;
                  const sMeta = STATUS_META[ticket.status || 'open'] || STATUS_META.open;
                  const assetLabel = ticket.type === 'vehicle'
                    ? (ticket.vehicleMake ? `${ticket.vehicleMake} ${ticket.vehicleModel} · ${ticket.vehiclePlate}` : '—')
                    : (ticket.propertyTitle || '—');
                  return (
                    <tr key={ticket.id} style={{ backgroundColor: i % 2 === 0 ? 'var(--theme-bg-primary)' : 'var(--theme-bg-secondary)', borderBottom: '1px solid var(--theme-border)' }}>
                      <td className="px-4 py-3">
                        <div className="font-medium text-[var(--theme-text-primary)] truncate max-w-[200px]">{ticket.title}</div>
                        <div className="text-xs text-[var(--theme-text-muted)] flex items-center gap-1 mt-0.5">
                          {ticket.type === 'vehicle' ? <Car className="w-3 h-3 shrink-0" /> : <Home className="w-3 h-3 shrink-0" />}
                          <span className="truncate max-w-[180px]">{assetLabel}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[var(--theme-text-muted)] capitalize text-xs">
                        {(ticket.category || 'other').replace(/_/g, ' ')}
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded-full text-xs font-medium"
                          style={{ color: pMeta.color, backgroundColor: pMeta.bg }}>
                          {pMeta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded-full text-xs font-medium"
                          style={{ color: sMeta.color, backgroundColor: sMeta.bg }}>
                          {sMeta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[var(--theme-text-muted)] text-xs">{ticket.clientName || '—'}</td>
                      <td className="px-4 py-3 text-[var(--theme-text-muted)] text-xs">{ticket.assignedUserName || '—'}</td>
                      <td className="px-4 py-3 text-[var(--theme-text-muted)] text-xs">
                        {ticket.scheduledDate ? new Date(ticket.scheduledDate).toLocaleDateString('en-GB') : '—'}
                      </td>
                      <td className="px-4 py-3 text-[var(--theme-text-muted)] text-xs">
                        {ticket.estimatedCost ? `AED ${parseFloat(ticket.estimatedCost).toLocaleString()}` : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          <button onClick={() => openModal(ticket)}
                            className="p-1.5 rounded-lg hover:bg-white/[0.06] text-[var(--theme-text-muted)] transition-colors" title="Edit">
                            <Edit2 className="w-4 h-4" />
                          </button>
                          {isAdmin && (
                            <button onClick={() => { if (confirm('Delete this ticket?')) deleteMut.mutate(ticket.id); }}
                              className="p-1.5 rounded-lg hover:bg-red-500/10 text-[var(--theme-text-dim)] hover:text-red-400 transition-colors" title="Delete">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}>
          <div className="w-full max-w-2xl rounded-2xl shadow-2xl flex flex-col max-h-[92vh]"
            style={{ backgroundColor: 'var(--theme-bg-primary)', border: '1px solid var(--theme-border)' }}>
            <div className="flex items-center justify-between px-5 py-4 flex-shrink-0"
              style={{ borderBottom: '1px solid var(--theme-border)' }}>
              <div className="flex items-center gap-2">
                <Wrench className="w-4 h-4 text-[var(--theme-accent)]" />
                <h3 className="font-semibold text-[var(--theme-text-primary)]">
                  {editingTicket ? 'Edit Maintenance Ticket' : 'New Maintenance Ticket'}
                </h3>
              </div>
              <button onClick={() => { setShowCreate(false); setEditingTicket(null); }}
                className="p-1.5 rounded-lg hover:bg-white/[0.06] transition-colors">
                <X className="w-4 h-4 text-[var(--theme-text-muted)]" />
              </button>
            </div>

            <div className="px-5 py-4 space-y-4 overflow-y-auto flex-1">
              {/* Type selector */}
              <div className="flex gap-2">
                {[
                  { v: 'vehicle', icon: Car, label: 'Vehicle' },
                  { v: 'property', icon: Home, label: 'Property' },
                ].map(({ v, icon: Icon, label }) => (
                  <button key={v} type="button"
                    onClick={() => setForm(f => ({ ...f, type: v, vehicleId: '', propertyId: '' }))}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all"
                    style={{
                      backgroundColor: form.type === v ? 'var(--theme-accent)' : 'var(--theme-bg-tertiary)',
                      color: form.type === v ? 'var(--theme-accent-on)' : 'var(--theme-text-muted)',
                      border: '1px solid',
                      borderColor: form.type === v ? 'var(--theme-accent)' : 'var(--theme-border-subtle)',
                    }}>
                    <Icon className="w-4 h-4" />{label}
                  </button>
                ))}
              </div>

              {/* Asset + Client */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={lbl}>{form.type === 'vehicle' ? 'Vehicle' : 'Property'}</label>
                  {form.type === 'vehicle' ? (
                    <SearchableSelect
                      inputClass={`${inp} cursor-pointer`}
                      placeholder="— Select vehicle —"
                      value={form.vehicleId}
                      onChange={val => setForm(f => ({ ...f, vehicleId: val }))}
                      options={vehicleList.map((v: any) => ({ value: v.id, label: `${v.year || ''} ${v.make} ${v.model} · ${v.plateNumber}`.trim() }))}
                    />
                  ) : (
                    <SearchableSelect
                      inputClass={`${inp} cursor-pointer`}
                      placeholder="— Select property —"
                      value={form.propertyId}
                      onChange={val => setForm(f => ({ ...f, propertyId: val }))}
                      options={inventoryList.map((p: any) => ({ value: p.id, label: `${p.title}${p.area ? ` · ${p.area}` : ''}` }))}
                    />
                  )}
                </div>
                <div>
                  <label className={lbl}>CRM Client</label>
                  <SearchableSelect
                    inputClass={`${inp} cursor-pointer`}
                    placeholder="— Optional —"
                    value={form.clientId}
                    onChange={val => setForm(f => ({ ...f, clientId: val }))}
                    options={clientsList.map((c: any) => ({ value: c.id, label: `${c.name}${c.phone ? ` · ${c.phone}` : ''}` }))}
                  />
                </div>
              </div>

              {/* Title + Category */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={lbl}>Title *</label>
                  <input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                    placeholder="Brief issue description" className={inp} />
                </div>
                <div>
                  <label className={lbl}>Category</label>
                  <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
                    className={`${inp} cursor-pointer`}>
                    {categories.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                  </select>
                </div>
              </div>

              {/* Priority + Status + Responsibility */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className={lbl}>Priority</label>
                  <select value={form.priority} onChange={e => setForm(f => ({ ...f, priority: e.target.value }))}
                    className={`${inp} cursor-pointer`}>
                    {Object.entries(PRIORITY_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className={lbl}>Status</label>
                  <select value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}
                    className={`${inp} cursor-pointer`}>
                    {Object.entries(STATUS_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className={lbl}>Responsibility</label>
                  <select value={form.responsibility} onChange={e => setForm(f => ({ ...f, responsibility: e.target.value }))}
                    className={`${inp} cursor-pointer`}>
                    <option value="company">Company</option>
                    <option value="tenant">Tenant</option>
                    <option value="landlord">Landlord</option>
                    <option value="insurance">Insurance</option>
                  </select>
                </div>
              </div>

              {/* Assigned + Scheduled */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={lbl}>Assigned Agent</label>
                  <SearchableSelect
                    inputClass={`${inp} cursor-pointer`}
                    placeholder="— Unassigned —"
                    value={form.assignedUserId}
                    onChange={val => setForm(f => ({ ...f, assignedUserId: val }))}
                    options={teamMembers.map((m: any) => ({ value: m.id, label: `${m.name} (${m.role})` }))}
                  />
                </div>
                <div>
                  <label className={lbl}>Scheduled Date</label>
                  <input type="date" value={form.scheduledDate} onChange={e => setForm(f => ({ ...f, scheduledDate: e.target.value }))} className={inp} />
                </div>
              </div>

              {/* Costs + Bill To */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className={lbl}>Est. Cost (AED)</label>
                  <input type="number" value={form.estimatedCost} onChange={e => setForm(f => ({ ...f, estimatedCost: e.target.value }))} placeholder="0" className={inp} />
                </div>
                <div>
                  <label className={lbl}>Actual Cost (AED)</label>
                  <input type="number" value={form.actualCost} onChange={e => setForm(f => ({ ...f, actualCost: e.target.value }))} placeholder="0" className={inp} />
                </div>
                <div>
                  <label className={lbl}>Bill To</label>
                  <select value={form.billTo} onChange={e => setForm(f => ({ ...f, billTo: e.target.value }))}
                    className={`${inp} cursor-pointer`}>
                    <option value="company">Company</option>
                    <option value="tenant">Tenant</option>
                    <option value="landlord">Landlord</option>
                    <option value="insurance">Insurance</option>
                  </select>
                </div>
              </div>

              {/* Invoice + Completed Date */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className={lbl} style={{ marginBottom: 0 }}>Vendor Invoice</label>
                    <div className="flex gap-1">
                      {(['url', 'upload'] as const).map(m => (
                        <button key={m} type="button" onClick={() => setInvoiceMode(m)}
                          className="px-2 py-0.5 text-[10px] font-medium rounded capitalize transition-colors"
                          style={{
                            backgroundColor: invoiceMode === m ? 'var(--theme-accent)' : 'rgba(255,255,255,0.06)',
                            color: invoiceMode === m ? 'var(--theme-accent-on)' : 'var(--theme-text-muted)',
                            border: invoiceMode === m ? 'none' : '1px solid rgba(255,255,255,0.08)',
                          }}>
                          {m === 'url' ? '🔗 Link' : '📎 File'}
                        </button>
                      ))}
                    </div>
                  </div>
                  {invoiceMode === 'url' ? (
                    <input value={form.invoiceUrl} onChange={e => setForm(f => ({ ...f, invoiceUrl: e.target.value }))}
                      placeholder="https://…" className={inp} />
                  ) : (
                    <div>
                      <input
                        type="file"
                        accept="image/*,.pdf,.doc,.docx"
                        id="invoice-file-upload"
                        style={{ display: 'none' }}
                        onChange={e => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = () => setForm(f => ({ ...f, invoiceUrl: reader.result as string }));
                          reader.readAsDataURL(file);
                          e.target.value = '';
                        }}
                      />
                      <label htmlFor="invoice-file-upload"
                        className="flex items-center justify-center gap-2 w-full px-3 py-2 rounded-lg text-xs cursor-pointer transition-colors"
                        style={{ border: '1px dashed rgba(255,255,255,0.15)', color: 'var(--theme-text-muted)', backgroundColor: 'var(--theme-bg-secondary)' }}>
                        {form.invoiceUrl?.startsWith('data:')
                          ? '✓ File attached — click to replace'
                          : '📎 Click to upload PDF or image'}
                      </label>
                      {form.invoiceUrl?.startsWith('data:') && (
                        <div className="flex items-center justify-between mt-1">
                          <span className="text-[10px] text-green-400">File attached</span>
                          <button type="button" onClick={() => setForm(f => ({ ...f, invoiceUrl: '' }))}
                            className="text-[10px] text-red-400 hover:text-red-300 transition-colors">
                            × Remove
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <div>
                  <label className={lbl}>Completed Date</label>
                  <input type="date" value={form.completedDate} onChange={e => setForm(f => ({ ...f, completedDate: e.target.value }))} className={inp} />
                </div>
              </div>

              {/* Description */}
              <div>
                <label className={lbl}>Description</label>
                <textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                  rows={2} placeholder="Detailed description of the issue…" className={`${inp} resize-none`} />
              </div>

              {/* Notes */}
              <div>
                <label className={lbl}>Internal Notes</label>
                <textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                  rows={2} className={`${inp} resize-none`} />
              </div>

              {/* Auto-create expense */}
              {form.actualCost && parseFloat(form.actualCost) > 0 && (
                <label className="flex items-center gap-2 text-sm text-[var(--theme-text-muted)] cursor-pointer p-3 rounded-lg"
                  style={{ backgroundColor: 'var(--theme-bg-tertiary)', border: '1px solid var(--theme-border-subtle)' }}>
                  <input type="checkbox" checked={createExpense} onChange={e => setCreateExpense(e.target.checked)}
                    className="rounded accent-[var(--theme-accent)]" />
                  <DollarSign className="w-4 h-4 text-[var(--theme-accent)]" />
                  Auto-create an expense of AED {parseFloat(form.actualCost).toLocaleString()} linked to this ticket
                </label>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 px-5 py-4 flex-shrink-0"
              style={{ borderTop: '1px solid var(--theme-border)' }}>
              <button onClick={() => { setShowCreate(false); setEditingTicket(null); }}
                className="px-4 py-2 text-sm rounded-lg text-[var(--theme-text-muted)] hover:bg-white/[0.05] transition-colors">
                Cancel
              </button>
              <button onClick={handleSave} disabled={createMut.isPending || updateMut.isPending}
                className="px-4 py-2 text-sm font-medium rounded-lg disabled:opacity-50 transition-colors"
                style={{ backgroundColor: 'var(--theme-accent)', color: 'var(--theme-accent-on)' }}>
                {(createMut.isPending || updateMut.isPending) ? 'Saving…' : editingTicket ? 'Save Changes' : 'Create Ticket'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
