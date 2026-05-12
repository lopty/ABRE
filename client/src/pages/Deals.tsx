import { useState, useMemo } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { DEAL_STAGES, DEAL_STAGE_LABELS, DEAL_TYPES, DEAL_TYPE_LABELS, DEAL_STAGE_TRANSITIONS, LOST_REASON_LABELS, STAGE_PROBABILITY } from '@shared/schema';
import {
  Plus, X, Loader2, Trash2, ChevronDown,
  DollarSign, Clock, Building2, FileText,
  History, AlertTriangle, ReceiptText, User as UserIcon, Calendar, TrendingUp, Trophy, Scale
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '@/contexts/AuthContext';

type DealType = keyof typeof DEAL_TYPES;

interface Deal {
  id: string;
  title: string;
  dealType: string;
  stage: string;
  clientId: string;
  dealValue?: string;
  currency?: string;
  notes?: string;
  lostReason?: string;
  lostNotes?: string;
  assignedUserId?: string;
  stageChangedAt?: string;
  stageUpdatedByUserId?: string;
  createdAt: string;
  updatedAt: string;
}

interface TeamUser {
  id: string;
  name: string;
  email: string;
  role: string;
}

interface Client {
  id: string;
  name: string;
  company?: string;
  email?: string;
  phone?: string;
}

interface StageHistoryEntry {
  id: string;
  fromStage?: string;
  toStage: string;
  changedByUserId?: string;
  notes?: string;
  createdAt: string;
}

interface Commission {
  id: string;
  dealId: string;
  totalCommission: string;
  companyShare?: string;
  agentShare?: string;
  referralShare?: string;
  vatApplicable?: boolean;
  expectedDate?: string;
  status: string;
  notes?: string;
}

function daysSince(dateStr?: string): number {
  if (!dateStr) return 0;
  const diff = Date.now() - new Date(dateStr).getTime();
  return Math.max(0, Math.floor(diff / 86400000));
}

function formatCurrency(val?: string, cur?: string): string {
  if (!val) return '—';
  const num = parseFloat(val);
  if (isNaN(num)) return val;
  const c = cur || 'AED';
  if (num >= 1000000) return `${c} ${(num / 1000000).toFixed(1)}M`;
  if (num >= 1000) return `${c} ${(num / 1000).toFixed(0)}K`;
  return `${c} ${num.toLocaleString()}`;
}

export default function Deals() {
  const [activeDealType, setActiveDealType] = useState<DealType>('secondary');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedDealId, setSelectedDealId] = useState<string | null>(null);

  const { data: deals = [], isLoading } = useQuery({
    queryKey: ['/api/deals', activeDealType],
    queryFn: () => apiRequest(`/api/deals?dealType=${activeDealType}`),
  });

  const { data: allDeals = [] } = useQuery<Deal[]>({
    queryKey: ['/api/deals'],
    queryFn: () => apiRequest('/api/deals'),
  });

  const { data: clients = [] } = useQuery<Client[]>({
    queryKey: ['/api/crm/clients'],
    queryFn: () => apiRequest('/api/crm/clients'),
  });

  const clientMap = new Map<string, Client>();
  (clients as Client[]).forEach((c) => clientMap.set(c.id, c));

  const WON_STAGES = new Set(['closed_won', 'closed']);
  const LOST_STAGES = new Set(['closed_lost']);

  const pipelineSummary = useMemo(() => {
    let pipelineValue = 0;
    let closedWonValue = 0;
    let weightedPipelineValue = 0;
    let activeMissingPrice = 0;
    let wonMissingPrice = 0;
    let activeCount = 0;
    let wonCount = 0;

    (allDeals as Deal[]).forEach((d) => {
      const val = d.dealValue ? parseFloat(d.dealValue) : 0;
      const hasPrice = d.dealValue && parseFloat(d.dealValue) > 0;

      if (WON_STAGES.has(d.stage)) {
        closedWonValue += val;
        wonCount++;
        if (!hasPrice) wonMissingPrice++;
      } else if (!LOST_STAGES.has(d.stage)) {
        pipelineValue += val;
        activeCount++;
        if (!hasPrice) activeMissingPrice++;
        const prob = STAGE_PROBABILITY[d.dealType]?.[d.stage] ?? 0;
        weightedPipelineValue += val * prob;
      }
    });

    return { pipelineValue, closedWonValue, weightedPipelineValue, activeMissingPrice, wonMissingPrice, activeCount, wonCount };
  }, [allDeals]);

  const stages = DEAL_STAGES[activeDealType] as readonly string[];

  const dealsByStage = new Map<string, Deal[]>();
  stages.forEach((s) => dealsByStage.set(s, []));
  (deals as Deal[]).forEach((d) => {
    const arr = dealsByStage.get(d.stage);
    if (arr) arr.push(d);
  });

  const tabs: { id: DealType; label: string }[] = [
    { id: 'secondary', label: 'Secondary Market' },
    { id: 'offplan', label: 'Off-Plan' },
    { id: 'rental', label: 'Rental' },
  ];

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--theme-bg-secondary)' }}>
      <div className="px-6 py-6" style={{ borderBottom: '1px solid var(--theme-border)' }}>
        <div className="max-w-full mx-auto">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3 mb-1">
              <Building2 className="w-5 h-5 text-[var(--theme-accent)]" />
              <h1 className="text-xl font-semibold text-[var(--theme-text-primary)]">Deals Pipeline</h1>
            </div>
            <div className="flex items-center gap-2">
              {tabs.map((tab) => {
                const isActive = activeDealType === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => { setActiveDealType(tab.id); setSelectedDealId(null); }}
                    className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-full transition-all"
                    style={{
                      backgroundColor: isActive ? 'var(--theme-accent)' : 'transparent',
                      color: isActive ? 'var(--theme-accent-on)' : 'var(--theme-text-muted)',
                      border: isActive ? 'none' : '1px solid var(--theme-border-strong)',
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
              <button
                onClick={() => setShowCreateModal(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-full text-sm font-medium bg-[var(--theme-accent)] text-[var(--theme-accent-on)] hover:bg-[var(--theme-accent-hover)] transition-colors ml-2"
              >
                <Plus className="w-4 h-4" />
                New Deal
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="px-6 pt-4 pb-0">
        <div className="flex gap-4 mb-0">
          <div className="flex-1 rounded-xl p-4" style={{ backgroundColor: 'var(--theme-bg-primary)', border: '1px solid var(--theme-border)' }}>
            <div className="flex items-center gap-2 mb-2">
              <TrendingUp className="w-4 h-4 text-[var(--theme-accent)]" />
              <span className="text-xs font-medium uppercase tracking-wider text-[var(--theme-text-muted)]">Pipeline Value (Active)</span>
            </div>
            <div className="text-2xl font-bold text-[var(--theme-text-primary)]">
              AED {pipelineSummary.pipelineValue >= 1000000 ? `${(pipelineSummary.pipelineValue / 1000000).toFixed(1)}M` : pipelineSummary.pipelineValue >= 1000 ? `${(pipelineSummary.pipelineValue / 1000).toFixed(0)}K` : pipelineSummary.pipelineValue.toLocaleString()}
            </div>
            <div className="flex items-center gap-3 mt-1.5">
              <span className="text-xs text-[var(--theme-text-muted)]">{pipelineSummary.activeCount} active deal{pipelineSummary.activeCount !== 1 ? 's' : ''}</span>
              {pipelineSummary.activeMissingPrice > 0 && (
                <span className="text-xs text-amber-500">{pipelineSummary.activeMissingPrice} missing price</span>
              )}
            </div>
          </div>
          <div className="flex-1 rounded-xl p-4" style={{ backgroundColor: 'var(--theme-bg-primary)', border: '1px solid var(--theme-border)' }}>
            <div className="flex items-center gap-2 mb-2">
              <Trophy className="w-4 h-4 text-emerald-500" />
              <span className="text-xs font-medium uppercase tracking-wider text-[var(--theme-text-muted)]">Closed Won</span>
            </div>
            <div className="text-2xl font-bold text-emerald-500">
              AED {pipelineSummary.closedWonValue >= 1000000 ? `${(pipelineSummary.closedWonValue / 1000000).toFixed(1)}M` : pipelineSummary.closedWonValue >= 1000 ? `${(pipelineSummary.closedWonValue / 1000).toFixed(0)}K` : pipelineSummary.closedWonValue.toLocaleString()}
            </div>
            <div className="flex items-center gap-3 mt-1.5">
              <span className="text-xs text-[var(--theme-text-muted)]">{pipelineSummary.wonCount} won deal{pipelineSummary.wonCount !== 1 ? 's' : ''}</span>
              {pipelineSummary.wonMissingPrice > 0 && (
                <span className="text-xs text-amber-500">{pipelineSummary.wonMissingPrice} missing price</span>
              )}
            </div>
          </div>
          <div className="flex-1 rounded-xl p-4" style={{ backgroundColor: 'var(--theme-bg-primary)', border: '1px solid var(--theme-border)' }}>
            <div className="flex items-center gap-2 mb-2">
              <Scale className="w-4 h-4 text-violet-400" />
              <span className="text-xs font-medium uppercase tracking-wider text-[var(--theme-text-muted)]">Weighted Forecast</span>
            </div>
            <div className="text-2xl font-bold text-violet-400">
              AED {pipelineSummary.weightedPipelineValue >= 1000000 ? `${(pipelineSummary.weightedPipelineValue / 1000000).toFixed(1)}M` : pipelineSummary.weightedPipelineValue >= 1000 ? `${(pipelineSummary.weightedPipelineValue / 1000).toFixed(0)}K` : pipelineSummary.weightedPipelineValue.toLocaleString()}
            </div>
            <div className="mt-1.5">
              <span className="text-xs text-[var(--theme-text-muted)]">probability-weighted active pipeline</span>
            </div>
          </div>
        </div>
      </div>

      <div className="px-6 py-5">
        {isLoading ? (
          <div className="flex items-center justify-center h-48">
            <Loader2 className="w-8 h-8 animate-spin text-[var(--theme-accent)]" />
          </div>
        ) : (
          <div className="overflow-x-auto pb-4">
            <div className="flex gap-4" style={{ minWidth: `${stages.length * 280}px` }}>
              {stages.map((stage) => {
                const stageDeals = dealsByStage.get(stage) || [];
                return (
                  <div
                    key={stage}
                    className="flex-shrink-0 rounded-xl border border-white/[0.06] bg-[var(--theme-bg-tertiary)]"
                    style={{ width: 270 }}
                  >
                    <div className="px-4 py-3 border-b border-white/[0.04] flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wider text-[var(--theme-text-muted)]">
                        {DEAL_STAGE_LABELS[stage] || stage}
                      </span>
                      <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-white/[0.05] text-[var(--theme-text-dim)]">
                        {stageDeals.length}
                      </span>
                    </div>
                    <div className="p-2 space-y-2 max-h-[calc(100vh-260px)] overflow-y-auto">
                      {stageDeals.length === 0 ? (
                        <div className="text-center py-6 text-xs text-[var(--theme-text-dim)]">No deals</div>
                      ) : (
                        stageDeals.map((deal) => {
                          const client = clientMap.get(deal.clientId);
                          const days = daysSince(deal.stageChangedAt);
                          return (
                            <div
                              key={deal.id}
                              onClick={() => setSelectedDealId(deal.id)}
                              className="rounded-lg border border-white/[0.06] bg-[var(--theme-bg-secondary)] p-3 cursor-pointer hover:border-[#8ab4f8]/30 transition-all"
                            >
                              <p className="text-sm font-medium text-[var(--theme-text-primary)] truncate">{deal.title}</p>
                              <p className="text-xs text-[var(--theme-text-muted)] truncate mt-1">
                                {client?.name || 'Unknown client'}
                              </p>
                              <div className="flex items-center justify-between mt-2">
                                <span className="text-xs font-medium text-[var(--theme-accent)]">
                                  {formatCurrency(deal.dealValue, deal.currency)}
                                </span>
                                <span className="text-xs text-[var(--theme-text-dim)] flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  {days}d
                                </span>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {showCreateModal && (
        <CreateDealModal
          dealType={activeDealType}
          clients={clients as Client[]}
          onClose={() => setShowCreateModal(false)}
        />
      )}

      {selectedDealId && (
        <DealDetailPanel
          dealId={selectedDealId}
          dealType={activeDealType}
          clients={clients as Client[]}
          onClose={() => setSelectedDealId(null)}
        />
      )}
    </div>
  );
}

function CreateDealModal({
  dealType,
  clients,
  onClose,
}: {
  dealType: DealType;
  clients: Client[];
  onClose: () => void;
}) {
  const stages = DEAL_STAGES[dealType] as readonly string[];
  const [form, setForm] = useState({
    title: '',
    dealType,
    stage: stages[0],
    clientId: '',
    dealValue: '',
    currency: 'AED',
    notes: '',
  });

  const createDeal = useMutation({
    mutationFn: (data: typeof form) =>
      apiRequest('/api/deals', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/deals'] });
      toast.success('Deal created');
      onClose();
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to create deal'),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title || !form.clientId) {
      toast.error('Title and client are required');
      return;
    }
    createDeal.mutate(form);
  };

  const inputStyle = "w-full py-2 px-3 text-sm rounded-lg bg-[var(--theme-bg-tertiary)] border border-white/[0.08] text-[var(--theme-text-primary)] placeholder-[var(--theme-text-dim)] focus:outline-none focus:border-[#8ab4f8]/50";
  const labelStyle = "block text-xs font-medium text-[var(--theme-text-muted)] uppercase tracking-wider mb-1.5";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ backgroundColor: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border border-white/[0.06] bg-[var(--theme-bg-tertiary)] shadow-2xl max-h-[90vh] overflow-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.04]">
          <h2 className="text-base font-semibold text-[var(--theme-text-primary)]">Create Deal</h2>
          <button onClick={onClose} className="p-1 rounded hover:bg-white/[0.05] text-[var(--theme-text-muted)]">
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className={labelStyle}>Title</label>
            <input className={inputStyle} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </div>
          <div>
            <label className={labelStyle}>Deal Type</label>
            <select className={inputStyle} value={form.dealType} onChange={(e) => {
              const dt = e.target.value as DealType;
              const s = (DEAL_STAGES[dt] as readonly string[])[0];
              setForm({ ...form, dealType: dt, stage: s });
            }}>
              {Object.entries(DEAL_TYPE_LABELS).filter(([k]) => k in DEAL_TYPES).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelStyle}>Client</label>
            <select className={inputStyle} value={form.clientId} onChange={(e) => setForm({ ...form, clientId: e.target.value })} required>
              <option value="">Select a client</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>{c.name}{c.company ? ` — ${c.company}` : ''}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelStyle}>Deal Value</label>
              <input className={inputStyle} type="number" value={form.dealValue} onChange={(e) => setForm({ ...form, dealValue: e.target.value })} />
            </div>
            <div>
              <label className={labelStyle}>Currency</label>
              <select className={inputStyle} value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}>
                <option value="AED">AED</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
              </select>
            </div>
          </div>
          <div>
            <label className={labelStyle}>Notes</label>
            <textarea className={inputStyle} rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium rounded-lg border border-white/[0.08] text-[var(--theme-text-muted)] hover:bg-white/[0.03]">
              Cancel
            </button>
            <button type="submit" disabled={createDeal.isPending} className="px-4 py-2 text-sm font-medium rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-on)] hover:bg-[var(--theme-accent-hover)] disabled:opacity-50">
              {createDeal.isPending ? 'Creating...' : 'Create Deal'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function DealDetailPanel({
  dealId,
  dealType,
  clients,
  onClose,
}: {
  dealId: string;
  dealType: DealType;
  clients: Client[];
  onClose: () => void;
}) {
  const { user: currentUser } = useAuth();
  const [showLostReasonModal, setShowLostReasonModal] = useState(false);
  const [lostReason, setLostReason] = useState('');
  const [lostNotes, setLostNotes] = useState('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showCommissionForm, setShowCommissionForm] = useState(false);

  const { data: deals = [] } = useQuery<Deal[]>({
    queryKey: ['/api/deals', dealType],
    queryFn: () => apiRequest(`/api/deals?dealType=${dealType}`),
  });

  const { data: teamUsers = [] } = useQuery<TeamUser[]>({
    queryKey: ['/api/users'],
    queryFn: () => apiRequest('/api/users'),
  });

  const userMap = new Map<string, TeamUser>();
  (teamUsers as TeamUser[]).forEach((u) => userMap.set(u.id, u));

  const deal = (deals as Deal[]).find((d) => d.id === dealId);

  const { data: history = [] } = useQuery<StageHistoryEntry[]>({
    queryKey: ['/api/deals', dealId, 'history'],
    queryFn: () => apiRequest(`/api/deals/${dealId}/history`),
    enabled: !!dealId,
  });

  const { data: allCommissions = [] } = useQuery<Commission[]>({
    queryKey: ['/api/commissions'],
    queryFn: () => apiRequest('/api/commissions'),
  });

  const dealCommissions = (allCommissions as Commission[]).filter((c) => c.dealId === dealId);

  const stages = DEAL_STAGES[dealType] as readonly string[];
  const client = deal ? clients.find((c) => c.id === deal.clientId) : null;

  const updateDeal = useMutation({
    mutationFn: (data: Record<string, any>) =>
      apiRequest(`/api/deals/${dealId}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/deals'] });
      queryClient.invalidateQueries({ queryKey: ['/api/deals', dealId, 'history'] });
      toast.success('Deal updated');
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to update deal'),
  });

  const deleteDeal = useMutation({
    mutationFn: () =>
      apiRequest(`/api/deals/${dealId}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/deals'] });
      toast.success('Deal deleted');
      onClose();
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to delete deal'),
  });

  const handleStageChange = (newStage: string) => {
    if (newStage === 'closed_lost') {
      setShowLostReasonModal(true);
      return;
    }
    updateDeal.mutate({ stage: newStage });
  };

  const isAdmin = currentUser?.role === 'admin' || currentUser?.role === 'organization_owner';

  const getAllowedStages = (): string[] => {
    if (!deal) return [];
    if (isAdmin) return [...stages];
    const transitions = DEAL_STAGE_TRANSITIONS[dealType];
    if (!transitions) return [...stages];
    const allowed = transitions[deal.stage] || [];
    const result = [deal.stage, ...allowed];
    return Array.from(new Set(result));
  };

  const allowedStages = getAllowedStages();

  const confirmLostReason = () => {
    if (!lostReason) {
      toast.error('Please select a lost reason');
      return;
    }
    updateDeal.mutate({ stage: 'closed_lost', lostReason, lostNotes: lostNotes || undefined });
    setShowLostReasonModal(false);
    setLostReason('');
    setLostNotes('');
  };

  const inputStyle = "w-full py-2 px-3 text-sm rounded-lg bg-[var(--theme-bg-tertiary)] border border-white/[0.08] text-[var(--theme-text-primary)] placeholder-[var(--theme-text-dim)] focus:outline-none focus:border-[#8ab4f8]/50";
  const labelStyle = "block text-xs font-medium text-[var(--theme-text-muted)] uppercase tracking-wider mb-1.5";

  if (!deal) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }} onClick={onClose}>
        <div className="bg-[var(--theme-bg-tertiary)] rounded-xl p-6" onClick={(e) => e.stopPropagation()}>
          <Loader2 className="w-6 h-6 animate-spin text-[var(--theme-accent)]" />
        </div>
      </div>
    );
  }

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex justify-end"
        style={{ backgroundColor: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(2px)' }}
        onClick={onClose}
      >
        <div
          className="w-full max-w-lg bg-[var(--theme-bg-tertiary)] border-l border-white/[0.06] h-full overflow-y-auto"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.04] sticky top-0 bg-[var(--theme-bg-tertiary)] z-10">
            <h2 className="text-base font-semibold text-[var(--theme-text-primary)] truncate pr-4">{deal.title}</h2>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowDeleteConfirm(true)}
                className="p-1.5 rounded-lg hover:bg-red-500/10 text-[var(--theme-text-muted)] hover:text-red-400 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button onClick={onClose} className="p-1 rounded hover:bg-white/[0.05] text-[var(--theme-text-muted)]">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="p-5 space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className={labelStyle}>Client</span>
                <p className="text-sm text-[var(--theme-text-primary)]">{client?.name || '—'}</p>
                {client?.company && <p className="text-xs text-[var(--theme-text-muted)]">{client.company}</p>}
              </div>
              <div>
                <span className={labelStyle}>Deal Value</span>
                <p className="text-sm font-medium text-[var(--theme-accent)]">
                  {formatCurrency(deal.dealValue, deal.currency)}
                </p>
              </div>
              <div>
                <span className={labelStyle}>Deal Type</span>
                <p className="text-sm text-[var(--theme-text-primary)]">{DEAL_TYPE_LABELS[deal.dealType] || deal.dealType}</p>
              </div>
              <div>
                <span className={labelStyle}>Days in Stage</span>
                <p className="text-sm text-[var(--theme-text-primary)] flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-[var(--theme-text-dim)]" />
                  {daysSince(deal.stageChangedAt)} days
                </p>
              </div>
            </div>

            <div>
              <span className={labelStyle}>Stage</span>
              <div className="relative">
                <select
                  className={inputStyle}
                  value={deal.stage}
                  onChange={(e) => handleStageChange(e.target.value)}
                >
                  {allowedStages.map((s) => (
                    <option key={s} value={s}>{DEAL_STAGE_LABELS[s] || s}</option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--theme-text-dim)] pointer-events-none" />
              </div>
              <div className="flex items-center gap-3 mt-2 text-xs text-[var(--theme-text-dim)]">
                {deal.stageChangedAt && (
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    Changed: {new Date(deal.stageChangedAt).toLocaleDateString()}
                  </span>
                )}
                {deal.stageUpdatedByUserId && userMap.get(deal.stageUpdatedByUserId) && (
                  <span className="flex items-center gap-1">
                    <UserIcon className="w-3 h-3" />
                    By: {userMap.get(deal.stageUpdatedByUserId)!.name}
                  </span>
                )}
              </div>
            </div>

            {deal.notes && (
              <div>
                <span className={labelStyle}>Notes</span>
                <p className="text-sm text-[var(--theme-text-muted)] whitespace-pre-wrap">{deal.notes}</p>
              </div>
            )}

            {deal.lostReason && (
              <div className="rounded-lg border border-red-500/20 bg-red-500/5 p-3">
                <span className="text-xs font-medium text-red-400 uppercase tracking-wider flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" /> Lost Reason
                </span>
                <p className="text-sm text-[var(--theme-text-primary)] mt-1">{LOST_REASON_LABELS[deal.lostReason] || deal.lostReason}</p>
                {deal.lostNotes && (
                  <p className="text-xs text-[var(--theme-text-muted)] mt-1.5 whitespace-pre-wrap">{deal.lostNotes}</p>
                )}
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-[var(--theme-text-muted)] uppercase tracking-wider flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5" /> Stage History
                </span>
              </div>
              {(history as StageHistoryEntry[]).length === 0 ? (
                <p className="text-xs text-[var(--theme-text-dim)]">No stage changes yet</p>
              ) : (
                <div className="space-y-2">
                  {(history as StageHistoryEntry[]).map((h) => {
                    const changedBy = h.changedByUserId ? userMap.get(h.changedByUserId) : null;
                    return (
                      <div key={h.id} className="flex items-start gap-3 text-xs">
                        <div className="w-1.5 h-1.5 rounded-full bg-[#8ab4f8] mt-1.5 flex-shrink-0" />
                        <div>
                          <span className="text-[var(--theme-text-primary)]">
                            {h.fromStage ? `${DEAL_STAGE_LABELS[h.fromStage] || h.fromStage} → ` : ''}
                            {DEAL_STAGE_LABELS[h.toStage] || h.toStage}
                          </span>
                          <span className="text-[var(--theme-text-dim)] ml-2">
                            {new Date(h.createdAt).toLocaleDateString()}
                          </span>
                          {changedBy && (
                            <span className="text-[var(--theme-text-dim)] ml-2 inline-flex items-center gap-0.5">
                              <UserIcon className="w-3 h-3" /> {changedBy.name}
                            </span>
                          )}
                          {h.notes && <p className="text-[var(--theme-text-muted)] mt-0.5">{h.notes}</p>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-[var(--theme-text-muted)] uppercase tracking-wider flex items-center gap-1.5">
                  <ReceiptText className="w-3.5 h-3.5" /> Commission
                </span>
                <button
                  onClick={() => setShowCommissionForm(!showCommissionForm)}
                  className="text-xs text-[var(--theme-accent)] hover:underline"
                >
                  {showCommissionForm ? 'Cancel' : '+ Add'}
                </button>
              </div>

              {dealCommissions.length > 0 && (
                <div className="space-y-2 mb-3">
                  {dealCommissions.map((c) => (
                    <div key={c.id} className="rounded-lg border border-white/[0.06] bg-[var(--theme-bg-secondary)] p-3 text-xs">
                      <div className="flex justify-between">
                        <span className="text-[var(--theme-text-primary)] font-medium">
                          {formatCurrency(c.totalCommission, deal.currency)}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full font-medium ${
                          c.status === 'paid' ? 'bg-green-500/10 text-green-400' :
                          c.status === 'invoiced' ? 'bg-yellow-500/10 text-yellow-400' :
                          'bg-blue-500/10 text-blue-400'
                        }`}>
                          {c.status}
                        </span>
                      </div>
                      <div className="flex gap-3 mt-1 text-[var(--theme-text-dim)]">
                        {c.companyShare && <span>Company: {c.companyShare}%</span>}
                        {c.agentShare && <span>Agent: {c.agentShare}%</span>}
                        {c.referralShare && <span>Referral: {c.referralShare}%</span>}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {showCommissionForm && (
                <CommissionForm dealId={dealId} onDone={() => setShowCommissionForm(false)} />
              )}
            </div>
          </div>
        </div>
      </div>

      {showLostReasonModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center" style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}>
          <div className="w-full max-w-sm rounded-xl border border-white/[0.06] bg-[var(--theme-bg-tertiary)] p-5">
            <h3 className="text-sm font-semibold text-[var(--theme-text-primary)] mb-3 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400" /> Reason for Lost Deal
            </h3>
            <div className="space-y-3">
              <div>
                <label className={labelStyle}>Lost Reason *</label>
                <select
                  className={inputStyle}
                  value={lostReason}
                  onChange={(e) => setLostReason(e.target.value)}
                >
                  <option value="">Select a reason</option>
                  {Object.entries(LOST_REASON_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>{label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelStyle}>Additional Notes</label>
                <textarea
                  className={inputStyle}
                  rows={3}
                  placeholder="Any additional context..."
                  value={lostNotes}
                  onChange={(e) => setLostNotes(e.target.value)}
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-4">
              <button onClick={() => { setShowLostReasonModal(false); setLostReason(''); setLostNotes(''); }} className="px-3 py-1.5 text-sm rounded-lg border border-white/[0.08] text-[var(--theme-text-muted)]">
                Cancel
              </button>
              <button onClick={confirmLostReason} className="px-3 py-1.5 text-sm rounded-lg bg-red-500/80 text-white hover:bg-red-500">
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      {showDeleteConfirm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center" style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}>
          <div className="w-full max-w-sm rounded-xl border border-white/[0.06] bg-[var(--theme-bg-tertiary)] p-5">
            <h3 className="text-sm font-semibold text-[var(--theme-text-primary)] mb-2">Delete Deal</h3>
            <p className="text-sm text-[var(--theme-text-muted)] mb-4">Are you sure you want to delete "{deal.title}"? This cannot be undone.</p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setShowDeleteConfirm(false)} className="px-3 py-1.5 text-sm rounded-lg border border-white/[0.08] text-[var(--theme-text-muted)]">
                Cancel
              </button>
              <button
                onClick={() => deleteDeal.mutate()}
                disabled={deleteDeal.isPending}
                className="px-3 py-1.5 text-sm rounded-lg bg-red-500/80 text-white hover:bg-red-500 disabled:opacity-50"
              >
                {deleteDeal.isPending ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function CommissionForm({ dealId, onDone }: { dealId: string; onDone: () => void }) {
  const [form, setForm] = useState({
    dealId,
    totalCommission: '',
    companyShare: '',
    agentShare: '',
    referralShare: '',
    vatApplicable: false,
    expectedDate: '',
    status: 'expected',
  });

  const createCommission = useMutation({
    mutationFn: (data: typeof form) =>
      apiRequest('/api/commissions', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/commissions'] });
      toast.success('Commission added');
      onDone();
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to add commission'),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.totalCommission) {
      toast.error('Total commission is required');
      return;
    }
    createCommission.mutate(form);
  };

  const inputStyle = "w-full py-2 px-3 text-sm rounded-lg bg-[var(--theme-bg-secondary)] border border-white/[0.08] text-[var(--theme-text-primary)] placeholder-[var(--theme-text-dim)] focus:outline-none focus:border-[#8ab4f8]/50";
  const labelStyle = "block text-xs font-medium text-[var(--theme-text-muted)] mb-1";

  return (
    <form onSubmit={handleSubmit} className="rounded-lg border border-white/[0.06] bg-[var(--theme-bg-secondary)] p-3 space-y-3">
      <div>
        <label className={labelStyle}>Total Commission</label>
        <input className={inputStyle} type="number" step="0.01" value={form.totalCommission} onChange={(e) => setForm({ ...form, totalCommission: e.target.value })} required />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <div>
          <label className={labelStyle}>Company %</label>
          <input className={inputStyle} type="number" step="0.01" value={form.companyShare} onChange={(e) => setForm({ ...form, companyShare: e.target.value })} />
        </div>
        <div>
          <label className={labelStyle}>Agent %</label>
          <input className={inputStyle} type="number" step="0.01" value={form.agentShare} onChange={(e) => setForm({ ...form, agentShare: e.target.value })} />
        </div>
        <div>
          <label className={labelStyle}>Referral %</label>
          <input className={inputStyle} type="number" step="0.01" value={form.referralShare} onChange={(e) => setForm({ ...form, referralShare: e.target.value })} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className={labelStyle}>Expected Date</label>
          <input className={inputStyle} type="date" value={form.expectedDate} onChange={(e) => setForm({ ...form, expectedDate: e.target.value })} />
        </div>
        <div>
          <label className={labelStyle}>Status</label>
          <select className={inputStyle} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
            <option value="expected">Expected</option>
            <option value="invoiced">Invoiced</option>
            <option value="paid">Paid</option>
          </select>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <input
          type="checkbox"
          id="vat-toggle"
          checked={form.vatApplicable}
          onChange={(e) => setForm({ ...form, vatApplicable: e.target.checked })}
          className="rounded"
        />
        <label htmlFor="vat-toggle" className="text-xs text-[var(--theme-text-muted)]">VAT Applicable</label>
      </div>
      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={onDone} className="px-3 py-1.5 text-xs rounded-lg border border-white/[0.08] text-[var(--theme-text-muted)]">
          Cancel
        </button>
        <button type="submit" disabled={createCommission.isPending} className="px-3 py-1.5 text-xs rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-on)] disabled:opacity-50">
          {createCommission.isPending ? 'Saving...' : 'Save'}
        </button>
      </div>
    </form>
  );
}