import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import { TrendingUp, TrendingDown, Clock, Plus, Edit, Trash2, X, DollarSign, Trophy, Users, Wallet, AlertCircle, CheckCircle2, Loader2, UserPlus, Building2, Phone, Mail } from 'lucide-react';
import toast from 'react-hot-toast';
import { INDUSTRY_CONFIG, INDUSTRY_ORDER, type IndustryKey } from '@shared/schema';

const EXPENSE_CATEGORIES = [
  { value: 'rent',        label: 'Rent / Office',      color: '#3b82f6' },
  { value: 'utilities',   label: 'Utilities',           color: '#eab308' },
  { value: 'salaries',    label: 'Salaries',            color: '#a855f7' },
  { value: 'marketing',   label: 'Marketing',           color: '#ec4899' },
  { value: 'maintenance', label: 'Maintenance',         color: '#f97316' },
  { value: 'travel',      label: 'Travel',              color: '#06b6d4' },
  { value: 'software',    label: 'Software / IT',       color: '#6366f1' },
  { value: 'legal',       label: 'Legal / Compliance',  color: '#ef4444' },
  { value: 'general',     label: 'General',             color: '#6b7280' },
];

const EXPENSE_STATUSES = [
  { value: 'pending',   label: 'Pending',   color: 'text-yellow-400 bg-yellow-400/10' },
  { value: 'approved',  label: 'Approved',  color: 'text-blue-400 bg-blue-400/10' },
  { value: 'paid',      label: 'Paid',      color: 'text-green-400 bg-green-400/10' },
  { value: 'cancelled', label: 'Cancelled', color: 'text-red-400 bg-red-400/10' },
];

const WON_STAGES = new Set([
  'closed_won', 'closed', 'commission_received', 'commission_paid',
  'payment_received', 'tickets_issued', 'voucher_issued', 'visa_approved',
]);
const LOST_STAGES = new Set(['closed_lost']);

const fmt = (n: number) =>
  `AED ${n.toLocaleString('en-AE', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

function dealVal(d: any): number {
  return parseFloat(d.finalPrice ?? d.dealValue ?? d.offerPrice ?? '0') || 0;
}

function dealProbability(d: any): number {
  const cfg = INDUSTRY_CONFIG[(d.industry as IndustryKey) ?? 'real_estate'] ?? INDUSTRY_CONFIG.real_estate;
  const probs = (cfg.probabilities as any)[d.dealType] ?? {};
  return probs[d.stage] ?? 0;
}

interface IndustrySummary {
  key: IndustryKey;
  label: string;
  color: string;
  wonValue: number;
  pipelineValue: number;
  totalDeals: number;
  wonDeals: number;
  lostDeals: number;
  byType: Record<string, { wonValue: number; pipelineValue: number; count: number }>;
}

function buildIndustrySummary(allDeals: any[]): Record<IndustryKey, IndustrySummary> {
  const result = {} as Record<IndustryKey, IndustrySummary>;
  for (const key of INDUSTRY_ORDER) {
    const cfg = INDUSTRY_CONFIG[key];
    result[key] = {
      key, label: cfg.label, color: cfg.color,
      wonValue: 0, pipelineValue: 0, totalDeals: 0, wonDeals: 0, lostDeals: 0,
      byType: {},
    };
  }
  for (const d of allDeals) {
    const ind = (d.industry ?? 'real_estate') as IndustryKey;
    const summary = result[ind] ?? result.general;
    const isWon  = WON_STAGES.has(d.stage);
    const isLost = LOST_STAGES.has(d.stage);
    const val    = dealVal(d);
    const prob   = dealProbability(d);
    summary.totalDeals++;
    if (isWon)  { summary.wonValue += val; summary.wonDeals++; }
    if (isLost) { summary.lostDeals++; }
    if (!isLost) { summary.pipelineValue += val * prob; }
    if (!summary.byType[d.dealType]) summary.byType[d.dealType] = { wonValue: 0, pipelineValue: 0, count: 0 };
    summary.byType[d.dealType].count++;
    if (isWon)  summary.byType[d.dealType].wonValue += val;
    if (!isLost) summary.byType[d.dealType].pipelineValue += val * prob;
  }
  return result;
}

const INDUSTRY_DISPLAY: { key: IndustryKey; icon: string }[] = [
  { key: 'real_estate',  icon: '🏢' },
  { key: 'car_rental',   icon: '🚗' },
  { key: 'travel_tour',  icon: '✈️' },
  { key: 'holding',      icon: '🤝' },
  { key: 'general',      icon: '📋' },
];

type MainTab = IndustryKey | 'overview' | 'expenses' | 'external_agents';

const blankExpense = {
  title: '', description: '', amount: '', category: 'general',
  status: 'pending', date: new Date().toISOString().slice(0, 10), notes: '',
};

const Finance: React.FC = () => {
  const { token, user } = useAuth();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<MainTab>('overview');
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [editingExpense, setEditingExpense] = useState<any>(null);
  const [form, setForm] = useState(blankExpense);

  const canManage = ['Admin', 'Finance Manager', 'Branch Manager'].includes(user?.role || '');
  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

  // Branch industry scoping
  const { data: allBranchesData } = useQuery<any[]>({
    queryKey: ['/api/branches'],
    queryFn: () => fetch('/api/branches', { headers }).then(r => r.json()),
    staleTime: 60000,
  });
  const allBranches = allBranchesData || [];
  const isGroupLevel = !user?.branchId;
  const branchIndustry: string = useMemo(() => {
    if (!user?.branchId || allBranches.length === 0) return '';
    const b = allBranches.find((x: any) => x.id === user.branchId);
    return b?.industry || '';
  }, [user?.branchId, allBranches]);

  const { data: allDeals = [] } = useQuery<any[]>({
    queryKey: ['/api/deals/all-finance'],
    queryFn: () => fetch('/api/deals', { headers }).then(r => r.json()),
  });

  const { data: commissionsList = [] } = useQuery<any[]>({
    queryKey: ['/api/commissions'],
    queryFn: () => fetch('/api/commissions', { headers }).then(r => r.json()),
  });

  const { data: expensesList = [], isLoading: expensesLoading } = useQuery<any[]>({
    queryKey: ['/api/expenses'],
    queryFn: () => fetch('/api/expenses', { headers }).then(r => r.json()),
  });

  const { data: usersList = [] } = useQuery<any[]>({
    queryKey: ['/api/users'],
    queryFn: () => fetch('/api/users', { headers }).then(r => r.json()),
  });

  const { data: clientsList = [] } = useQuery<any[]>({
    queryKey: ['/api/crm/clients'],
    queryFn: () => fetch('/api/crm/clients', { headers }).then(r => r.json()),
  });

  const { data: externalAgentsList = [] } = useQuery<any[]>({
    queryKey: ['/api/external-agents'],
    queryFn: () => fetch('/api/external-agents', { headers }).then(r => r.json()),
  });

  const industryData = useMemo(() => buildIndustrySummary(allDeals), [allDeals]);

  const totalWon       = Object.values(industryData).reduce((s, v) => s + v.wonValue, 0);
  const totalPipeline  = Object.values(industryData).reduce((s, v) => s + v.pipelineValue, 0);
  const totalExpPaid   = expensesList.filter(e => e.status === 'paid').reduce((s, e) => s + parseFloat(e.amount || '0'), 0);
  const totalExpPending = expensesList.filter(e => ['pending','approved'].includes(e.status)).reduce((s, e) => s + parseFloat(e.amount || '0'), 0);
  const netProfit      = totalWon - totalExpPaid;
  const totalDeals     = allDeals.length;
  const wonDeals       = allDeals.filter(d => WON_STAGES.has(d.stage)).length;

  const commPaid        = commissionsList.filter(c => c.status === 'paid').reduce((s, c) => s + parseFloat(c.totalCommission || '0'), 0);
  const commOutstanding = commissionsList.filter(c => ['expected','processing'].includes(c.status)).reduce((s, c) => s + parseFloat(c.totalCommission || '0'), 0);

  const userMap          = useMemo(() => Object.fromEntries(usersList.map((u: any) => [u.id, u])),           [usersList]);
  const clientMap        = useMemo(() => Object.fromEntries(clientsList.map((c: any) => [c.id, c])),         [clientsList]);
  const externalAgentMap = useMemo(() => Object.fromEntries(externalAgentsList.map((a: any) => [a.id, a])), [externalAgentsList]);

  const recentWonDeals = useMemo(() =>
    allDeals
      .filter(d => WON_STAGES.has(d.stage))
      .sort((a, b) => new Date(b.updatedAt ?? b.createdAt).getTime() - new Date(a.updatedAt ?? a.createdAt).getTime())
      .slice(0, 12),
    [allDeals]
  );

  const agentLeaderboard = useMemo(() => {
    const map: Record<string, { userId: string; dealsWon: number; totalValue: number; totalDeals: number; commEarned: number; commPaidAmt: number }> = {};
    for (const d of allDeals) {
      const uid = d.assignedUserId ?? '__unassigned__';
      if (!map[uid]) map[uid] = { userId: uid, dealsWon: 0, totalValue: 0, totalDeals: 0, commEarned: 0, commPaidAmt: 0 };
      map[uid].totalDeals++;
      if (WON_STAGES.has(d.stage)) {
        map[uid].dealsWon++;
        map[uid].totalValue += dealVal(d);
        const dealComms = commissionsList.filter((c: any) => c.dealId === d.id);
        for (const c of dealComms) {
          const total = parseFloat(c.totalCommission || '0');
          const agentPct = parseFloat(c.agentShare || '0') / 100;
          map[uid].commEarned += total * agentPct;
          if (c.status === 'paid') map[uid].commPaidAmt += total * agentPct;
        }
      }
    }
    return Object.values(map)
      .filter(a => a.totalDeals > 0)
      .sort((a, b) => b.dealsWon - a.dealsWon || b.totalValue - a.totalValue);
  }, [allDeals, commissionsList]);

  const createMutation = useMutation({
    mutationFn: (data: any) => fetch('/api/expenses', { method: 'POST', headers, body: JSON.stringify(data) }).then(r => r.json()),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['/api/expenses'] }); toast.success('Expense added'); setShowExpenseModal(false); },
    onError: () => toast.error('Failed to add expense'),
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, data }: any) => fetch(`/api/expenses/${id}`, { method: 'PUT', headers, body: JSON.stringify(data) }).then(r => r.json()),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['/api/expenses'] }); toast.success('Expense updated'); setShowExpenseModal(false); },
    onError: () => toast.error('Failed to update expense'),
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => fetch(`/api/expenses/${id}`, { method: 'DELETE', headers }).then(r => r.json()),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['/api/expenses'] }); toast.success('Expense deleted'); },
    onError: () => toast.error('Failed to delete expense'),
  });

  const updateCommStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => {
      const body: any = { status };
      if (status === 'paid') body.paymentDate = new Date().toISOString();
      return fetch(`/api/commissions/${id}`, { method: 'PUT', headers, body: JSON.stringify(body) }).then(async r => {
        if (!r.ok) { const e = await r.json(); throw new Error(e.message); }
        return r.json();
      });
    },
    onSuccess: (_d, vars) => {
      queryClient.invalidateQueries({ queryKey: ['/api/commissions'] });
      toast.success(vars.status === 'paid' ? 'Commission marked as Paid ✓' : 'Commission moved to Processing');
    },
    onError: (e: Error) => toast.error(e.message || 'Failed to update commission'),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingExpense) updateMutation.mutate({ id: editingExpense.id, data: form });
    else createMutation.mutate(form);
  };

  const summaryCards = [
    { label: 'Won Revenue',    value: fmt(totalWon),      sub: `${wonDeals} deals closed`,       icon: TrendingUp,   accent: '#22c55e' },
    { label: 'Pipeline Value', value: fmt(totalPipeline), sub: `weighted · ${totalDeals} deals`, icon: Clock,        accent: '#f59e0b' },
    { label: 'Expenses Paid',  value: fmt(totalExpPaid),  sub: `${fmt(totalExpPending)} pending`, icon: TrendingDown, accent: '#ef4444' },
    { label: 'Net Profit',     value: fmt(netProfit),     sub: 'Won revenue minus paid expenses', icon: DollarSign,   accent: netProfit >= 0 ? '#22c55e' : '#ef4444' },
  ];

  // ── External Agents state & mutations ─────────────────────────────────────
  const blankEA = { name: '', email: '', phone: '', company: '', notes: '' };
  const [showEAModal, setShowEAModal]     = useState(false);
  const [editingEA, setEditingEA]         = useState<any>(null);
  const [eaForm, setEaForm]               = useState(blankEA);

  const createEA = useMutation({
    mutationFn: (data: any) => fetch('/api/external-agents', { method: 'POST', headers, body: JSON.stringify(data) }).then(async r => { if (!r.ok) { const e = await r.json(); throw new Error(e.message); } return r.json(); }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['/api/external-agents'] }); toast.success('External agent added'); setShowEAModal(false); setEaForm(blankEA); },
    onError: (e: Error) => toast.error(e.message || 'Failed to add external agent'),
  });
  const updateEA = useMutation({
    mutationFn: ({ id, data }: any) => fetch(`/api/external-agents/${id}`, { method: 'PUT', headers, body: JSON.stringify(data) }).then(async r => { if (!r.ok) { const e = await r.json(); throw new Error(e.message); } return r.json(); }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['/api/external-agents'] }); toast.success('External agent updated'); setShowEAModal(false); setEditingEA(null); setEaForm(blankEA); },
    onError: (e: Error) => toast.error(e.message || 'Failed to update external agent'),
  });
  const deleteEA = useMutation({
    mutationFn: (id: string) => fetch(`/api/external-agents/${id}`, { method: 'DELETE', headers }).then(r => r.json()),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['/api/external-agents'] }); toast.success('External agent removed'); },
    onError: () => toast.error('Failed to delete external agent'),
  });
  const handleEASubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingEA) updateEA.mutate({ id: editingEA.id, data: eaForm });
    else createEA.mutate(eaForm);
  };

  // Industry keys that are branch-specific tabs
  const INDUSTRY_TAB_KEYS: IndustryKey[] = ['real_estate', 'car_rental', 'travel_tour', 'holding', 'general'];

  const ALL_TABS: { key: MainTab; label: string; icon: string }[] = [
    { key: 'overview',        label: 'Overview',           icon: '📊' },
    { key: 'real_estate',     label: 'Real Estate',        icon: '🏢' },
    { key: 'car_rental',      label: 'Car Rental',         icon: '🚗' },
    { key: 'travel_tour',     label: 'Travel & Tourism',   icon: '✈️' },
    { key: 'holding',         label: 'Holding',            icon: '🤝' },
    { key: 'general',         label: 'General',            icon: '📋' },
    { key: 'expenses',        label: 'Expenses',           icon: '💸' },
    { key: 'external_agents', label: 'External Agents',    icon: '🤝' },
  ];

  // Group-level users see all tabs; branch-specific users see only their industry tab
  const TABS = isGroupLevel || !branchIndustry
    ? ALL_TABS
    : ALL_TABS.filter(t =>
        !INDUSTRY_TAB_KEYS.includes(t.key as IndustryKey) || t.key === branchIndustry
      );

  // Reset to overview if the active tab isn't visible for this user
  React.useEffect(() => {
    if (TABS.length > 0 && !TABS.find(t => t.key === activeTab)) {
      setActiveTab('overview');
    }
  }, [branchIndustry, TABS.length]);

  const activeSummary = INDUSTRY_ORDER.includes(activeTab as IndustryKey)
    ? industryData[activeTab as IndustryKey]
    : null;

  const industryDeals = activeSummary
    ? allDeals.filter(d => (d.industry ?? 'real_estate') === activeTab)
    : [];

  const industryCommissions = activeSummary
    ? commissionsList.filter(c => {
        const d = allDeals.find(x => x.id === c.dealId);
        return d && (d.industry ?? 'real_estate') === activeTab;
      })
    : [];

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--theme-bg-primary)' }}>

      {/* Header */}
      <header style={{ padding: '24px 32px 16px', borderBottom: '1px solid var(--theme-border-subtle)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <h1 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--theme-text-primary)', margin: 0 }}>Finance</h1>
            <p style={{ fontSize: '10px', color: 'var(--theme-text-dim)', fontWeight: 500 }}>
              Live deal revenue, pipeline & expenses across all business units.
            </p>
          </div>
          {canManage && activeTab === 'expenses' && (
            <button
              onClick={() => { setForm(blankExpense); setEditingExpense(null); setShowExpenseModal(true); }}
              style={{ padding: '8px 16px', backgroundColor: 'var(--theme-accent)', color: '#fff', border: 'none', borderRadius: '6px', fontSize: '12px', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <Plus size={12} /> Add Expense
            </button>
          )}
        </div>
      </header>

      {/* Global summary strip */}
      <div style={{ display: 'flex', borderBottom: '1px solid var(--theme-border-subtle)' }}>
        {summaryCards.map((c, i) => (
          <div key={c.label} style={{ flex: 1, padding: '16px 24px', borderRight: i < summaryCards.length - 1 ? '1px solid var(--theme-border-subtle)' : 'none' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
              <c.icon size={14} color={c.accent} />
              <span style={{ fontSize: '9px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--theme-text-dim)' }}>{c.label}</span>
            </div>
            <div style={{ fontSize: '18px', fontWeight: 700, color: 'var(--theme-text-primary)' }}>{c.value}</div>
            <div style={{ fontSize: '11px', color: 'var(--theme-text-muted)', marginTop: '2px' }}>{c.sub}</div>
          </div>
        ))}
      </div>

      <div style={{ maxWidth: '1600px', margin: '0 auto', padding: '24px 32px' }}>

        {/* Tab bar */}
        <div style={{ display: 'flex', gap: '2px', borderBottom: '1px solid var(--theme-border)', marginBottom: '24px', overflowX: 'auto' }}>
          {TABS.map(tab => (
            <button key={tab.key} onClick={() => setActiveTab(tab.key)}
              style={{
                padding: '10px 16px', fontSize: '13px', fontWeight: 500, whiteSpace: 'nowrap',
                background: 'none', border: 'none', borderBottom: activeTab === tab.key ? '2px solid var(--theme-accent)' : '2px solid transparent',
                marginBottom: '-1px', cursor: 'pointer', transition: 'color 0.15s', display: 'flex', alignItems: 'center', gap: '6px',
                color: activeTab === tab.key ? 'var(--theme-accent)' : 'var(--theme-text-muted)',
              }}>
              <span>{tab.icon}</span>{tab.label}
            </button>
          ))}
        </div>

        {/* ── OVERVIEW TAB ── */}
        {activeTab === 'overview' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>

            {/* ── Money Flow Tracker ── */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px' }}>
              {[
                { label: 'Commission Collected',  value: fmt(commPaid),        sub: `${commissionsList.filter(c=>c.status==='paid').length} records paid`,     icon: Wallet,       accent: '#22c55e', bg: '#22c55e12' },
                { label: 'Outstanding Balance',   value: fmt(commOutstanding), sub: `${commissionsList.filter(c=>['expected','invoiced'].includes(c.status)).length} pending`,         icon: AlertCircle,  accent: '#f59e0b', bg: '#f59e0b12' },
                { label: 'Pending Expenses',      value: fmt(totalExpPending), sub: `${expensesList.filter(e=>['pending','approved'].includes(e.status)).length} awaiting approval`,   icon: TrendingDown, accent: '#ef4444', bg: '#ef444412' },
                { label: 'Total Revenue Won',     value: fmt(totalWon),        sub: `across ${wonDeals} closed deals`,                                           icon: TrendingUp,   accent: '#3b82f6', bg: '#3b82f612' },
              ].map(c => (
                <div key={c.label} style={{ borderRadius: '10px', border: '1px solid var(--theme-border)', padding: '18px 20px', backgroundColor: c.bg }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                    <c.icon size={14} color={c.accent} />
                    <span style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', color: c.accent }}>{c.label}</span>
                  </div>
                  <div style={{ fontSize: '20px', fontWeight: 700, color: 'var(--theme-text-primary)' }}>{c.value}</div>
                  <div style={{ fontSize: '11px', color: 'var(--theme-text-muted)', marginTop: '4px' }}>{c.sub}</div>
                </div>
              ))}
            </div>

            {/* ── Recently Won Deals ── */}
            <div style={{ borderRadius: '10px', border: '1px solid var(--theme-border)', overflow: 'hidden' }}>
              <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--theme-border)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Trophy size={14} color="#22c55e" />
                <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--theme-text-primary)' }}>Recently Won Deals</span>
                <span style={{ fontSize: '11px', color: 'var(--theme-text-dim)', marginLeft: 'auto' }}>{recentWonDeals.length} closed</span>
              </div>
              {recentWonDeals.length === 0 ? (
                <div style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--theme-text-muted)', fontSize: '13px' }}>No won deals yet. Close a deal to see it here.</div>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--theme-border)' }}>
                      {['Deal', 'Client', 'Industry', 'Agent / Rep', 'Deal Value', 'Commission', 'Comm. Status', 'Closed'].map(h => (
                        <th key={h} style={{ padding: '10px 16px', textAlign: 'left', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--theme-text-dim)', whiteSpace: 'nowrap' }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {recentWonDeals.map(d => {
                      const agent    = d.assignedUserId ? userMap[d.assignedUserId] : null;
                      const client   = d.clientId ? clientMap[d.clientId] : null;
                      const indCfg   = INDUSTRY_CONFIG[(d.industry ?? 'real_estate') as IndustryKey] ?? INDUSTRY_CONFIG.real_estate;
                      const dealComm = commissionsList.find((c: any) => c.dealId === d.id);
                      const commAmt  = dealComm ? parseFloat(dealComm.totalCommission || '0') : null;
                      const commSt   = dealComm?.status;
                      const stColor  = commSt === 'paid' ? '#22c55e' : commSt === 'invoiced' ? '#3b82f6' : commSt === 'expected' ? '#f59e0b' : '#6b7280';
                      const agentName = agent ? `${agent.firstName ?? ''} ${agent.lastName ?? ''}`.trim() || agent.email : '—';
                      const clientName = client ? `${client.firstName ?? ''} ${client.lastName ?? ''}`.trim() || client.email : '—';
                      const closedDate = d.updatedAt ? new Date(d.updatedAt).toLocaleDateString('en-AE', { day:'2-digit', month:'short', year:'2-digit' }) : '—';
                      return (
                        <tr key={d.id} style={{ borderBottom: '1px solid var(--theme-border-subtle)' }}
                          onMouseEnter={e => (e.currentTarget.style.backgroundColor = 'var(--theme-bg-hover)')}
                          onMouseLeave={e => (e.currentTarget.style.backgroundColor = 'transparent')}>
                          <td style={{ padding: '12px 16px' }}>
                            <div style={{ fontWeight: 500, color: 'var(--theme-text-primary)', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.title}</div>
                            <div style={{ fontSize: '11px', color: 'var(--theme-text-dim)' }}>{indCfg.dealTypes[d.dealType] ?? d.dealType}</div>
                          </td>
                          <td style={{ padding: '12px 16px', color: 'var(--theme-text-muted)', maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{clientName}</td>
                          <td style={{ padding: '12px 16px' }}>
                            <span style={{ fontSize: '11px', fontWeight: 600, padding: '2px 8px', borderRadius: '10px', backgroundColor: `${indCfg.color}20`, color: indCfg.color }}>{indCfg.label}</span>
                          </td>
                          <td style={{ padding: '12px 16px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <div style={{ width: '24px', height: '24px', borderRadius: '50%', backgroundColor: 'var(--theme-accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', fontWeight: 700, color: '#fff', flexShrink: 0 }}>
                                {agentName !== '—' ? agentName.charAt(0).toUpperCase() : '?'}
                              </div>
                              <span style={{ color: 'var(--theme-text-primary)', fontWeight: 500 }}>{agentName}</span>
                            </div>
                          </td>
                          <td style={{ padding: '12px 16px', fontWeight: 700, color: '#22c55e' }}>{fmt(dealVal(d))}</td>
                          <td style={{ padding: '12px 16px', color: commAmt !== null ? 'var(--theme-text-primary)' : 'var(--theme-text-dim)', fontWeight: commAmt !== null ? 600 : 400 }}>
                            {commAmt !== null ? fmt(commAmt) : '—'}
                          </td>
                          <td style={{ padding: '12px 16px' }}>
                            {commSt ? (
                              <span style={{ fontSize: '11px', fontWeight: 600, padding: '2px 8px', borderRadius: '12px', backgroundColor: `${stColor}18`, color: stColor }}>
                                {commSt.charAt(0).toUpperCase() + commSt.slice(1)}
                              </span>
                            ) : <span style={{ color: 'var(--theme-text-dim)', fontSize: '12px' }}>No record</span>}
                          </td>
                          <td style={{ padding: '12px 16px', color: 'var(--theme-text-dim)', fontSize: '12px', whiteSpace: 'nowrap' }}>{closedDate}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            {/* ── Agent Leaderboard + Commission Pipeline side by side ── */}
            <div style={{ display: 'grid', gridTemplateColumns: '3fr 2fr', gap: '20px' }}>

              {/* Agent Leaderboard */}
              <div style={{ borderRadius: '10px', border: '1px solid var(--theme-border)', overflow: 'hidden' }}>
                <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--theme-border)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Users size={14} color="var(--theme-accent)" />
                  <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--theme-text-primary)' }}>Agent Leaderboard</span>
                </div>
                {agentLeaderboard.length === 0 ? (
                  <div style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--theme-text-muted)', fontSize: '13px' }}>No agent data yet.</div>
                ) : (
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--theme-border)' }}>
                        {['#', 'Agent', 'Deals Won', 'Total Value', 'Comm. Earned', 'Comm. Paid', 'Win Rate'].map(h => (
                          <th key={h} style={{ padding: '10px 16px', textAlign: 'left', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--theme-text-dim)', whiteSpace: 'nowrap' }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {agentLeaderboard.map((a, idx) => {
                        const u = userMap[a.userId];
                        const name = u ? `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim() || u.email : 'Unassigned';
                        const winRate = a.totalDeals > 0 ? Math.round((a.dealsWon / a.totalDeals) * 100) : 0;
                        const rankColors = ['#f59e0b', '#9ca3af', '#cd7c39'];
                        const rankColor = rankColors[idx] ?? 'var(--theme-text-dim)';
                        const rankEmoji = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}`;
                        return (
                          <tr key={a.userId} style={{ borderBottom: '1px solid var(--theme-border-subtle)' }}
                            onMouseEnter={e => (e.currentTarget.style.backgroundColor = 'var(--theme-bg-hover)')}
                            onMouseLeave={e => (e.currentTarget.style.backgroundColor = 'transparent')}>
                            <td style={{ padding: '12px 16px', fontWeight: 700, color: rankColor, fontSize: '14px' }}>{rankEmoji}</td>
                            <td style={{ padding: '12px 16px' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <div style={{ width: '28px', height: '28px', borderRadius: '50%', backgroundColor: 'var(--theme-accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: 700, color: '#fff', flexShrink: 0 }}>
                                  {name.charAt(0).toUpperCase()}
                                </div>
                                <div>
                                  <div style={{ fontWeight: 600, color: 'var(--theme-text-primary)' }}>{name}</div>
                                  {u?.role && <div style={{ fontSize: '10px', color: 'var(--theme-text-dim)' }}>{u.role}</div>}
                                </div>
                              </div>
                            </td>
                            <td style={{ padding: '12px 16px', fontWeight: 700, color: '#22c55e' }}>{a.dealsWon}</td>
                            <td style={{ padding: '12px 16px', fontWeight: 600, color: 'var(--theme-text-primary)' }}>{fmt(a.totalValue)}</td>
                            <td style={{ padding: '12px 16px', color: 'var(--theme-text-primary)' }}>{a.commEarned > 0 ? fmt(a.commEarned) : '—'}</td>
                            <td style={{ padding: '12px 16px', color: '#22c55e' }}>{a.commPaidAmt > 0 ? fmt(a.commPaidAmt) : '—'}</td>
                            <td style={{ padding: '12px 16px' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <div style={{ flex: 1, height: '5px', borderRadius: '3px', backgroundColor: 'var(--theme-border)', overflow: 'hidden', minWidth: '40px' }}>
                                  <div style={{ height: '100%', backgroundColor: winRate >= 60 ? '#22c55e' : winRate >= 30 ? '#f59e0b' : '#ef4444', borderRadius: '3px', width: `${winRate}%` }} />
                                </div>
                                <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--theme-text-primary)', minWidth: '30px' }}>{winRate}%</span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>

              {/* Expenses by Category (right column) */}
              <div style={{ borderRadius: '10px', border: '1px solid var(--theme-border)', padding: '20px' }}>
                <h3 style={{ fontSize: '13px', fontWeight: 600, color: 'var(--theme-text-primary)', marginBottom: '16px' }}>Expenses by Category</h3>
                {EXPENSE_CATEGORIES.map(cat => {
                  const total = expensesList.filter(e=>e.category===cat.value).reduce((s,e)=>s+parseFloat(e.amount||'0'),0);
                  if (total === 0) return null;
                  const allTotal = expensesList.reduce((s,e)=>s+parseFloat(e.amount||'0'),0);
                  return (
                    <div key={cat.value} style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
                      <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: cat.color, flexShrink: 0 }} />
                      <span style={{ fontSize: '12px', color: 'var(--theme-text-muted)', width: '100px' }}>{cat.label}</span>
                      <div style={{ flex: 1, height: '6px', borderRadius: '3px', backgroundColor: 'var(--theme-border)', overflow: 'hidden' }}>
                        <div style={{ height: '100%', backgroundColor: cat.color, borderRadius: '3px', width: `${allTotal > 0 ? (total/allTotal)*100 : 0}%` }} />
                      </div>
                      <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--theme-text-primary)', width: '110px', textAlign: 'right' }}>{fmt(total)}</span>
                    </div>
                  );
                })}
                {expensesList.length === 0 && <p style={{ fontSize: '12px', color: 'var(--theme-text-muted)', textAlign: 'center', padding: '8px 0' }}>No expenses recorded yet.</p>}
              </div>
            </div>

            {/* ── Commission Management ── */}
            {(() => {
              const expectedComms   = commissionsList.filter((c: any) => c.status === 'expected');
              const processingComms = commissionsList.filter((c: any) => c.status === 'processing');
              const paidComms       = commissionsList.filter((c: any) => c.status === 'paid');
              const COMM_TABS = [
                { key: 'expected',   label: 'Expected',   count: expectedComms.length,   color: '#f59e0b', bg: '#f59e0b15' },
                { key: 'processing', label: 'Processing', count: processingComms.length, color: '#3b82f6', bg: '#3b82f615' },
                { key: 'paid',       label: 'Paid',       count: paidComms.length,       color: '#22c55e', bg: '#22c55e15' },
              ];
              return (
                <CommissionManagement
                  commissionsList={commissionsList}
                  allDeals={allDeals}
                  userMap={userMap}
                  clientMap={clientMap}
                  externalAgentMap={externalAgentMap}
                  canManage={canManage}
                  expectedComms={expectedComms}
                  processingComms={processingComms}
                  paidComms={paidComms}
                  commTabs={COMM_TABS}
                  updateCommStatus={updateCommStatus}
                  fmt={fmt}
                />
              );
            })()}

            {/* ── Revenue by Business Unit ── */}
            <div style={{ borderRadius: '10px', border: '1px solid var(--theme-border)', overflow: 'hidden' }}>
              <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--theme-border)' }}>
                <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--theme-text-primary)' }}>Revenue by Business Unit</span>
              </div>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--theme-border)' }}>
                    {['Business Unit','Won Revenue','Pipeline (Weighted)','Deals','Won','Lost'].map(h => (
                      <th key={h} style={{ padding: '10px 16px', textAlign: 'left', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--theme-text-dim)' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {INDUSTRY_DISPLAY.map(({ key, icon }) => {
                    const s = industryData[key];
                    if (!s || s.totalDeals === 0) return null;
                    return (
                      <tr key={key} style={{ borderBottom: '1px solid var(--theme-border-subtle)' }}
                        onMouseEnter={e => (e.currentTarget.style.backgroundColor = 'var(--theme-bg-hover)')}
                        onMouseLeave={e => (e.currentTarget.style.backgroundColor = 'transparent')}>
                        <td style={{ padding: '12px 16px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: s.color, flexShrink: 0, display: 'inline-block' }} />
                            <span style={{ fontWeight: 600, color: 'var(--theme-text-primary)' }}>{icon} {s.label}</span>
                          </div>
                        </td>
                        <td style={{ padding: '12px 16px', color: '#22c55e', fontWeight: 600 }}>{fmt(s.wonValue)}</td>
                        <td style={{ padding: '12px 16px', color: '#f59e0b', fontWeight: 600 }}>{fmt(s.pipelineValue)}</td>
                        <td style={{ padding: '12px 16px', color: 'var(--theme-text-primary)' }}>{s.totalDeals}</td>
                        <td style={{ padding: '12px 16px', color: '#22c55e' }}>{s.wonDeals}</td>
                        <td style={{ padding: '12px 16px', color: '#ef4444' }}>{s.lostDeals}</td>
                      </tr>
                    );
                  })}
                  {INDUSTRY_DISPLAY.every(({ key }) => industryData[key]?.totalDeals === 0) && (
                    <tr><td colSpan={6} style={{ padding: '40px 16px', textAlign: 'center', color: 'var(--theme-text-muted)' }}>No deal data yet. Create deals to see revenue.</td></tr>
                  )}
                </tbody>
              </table>
            </div>

          </div>
        )}

        {/* ── INDUSTRY TABS ── */}
        {activeSummary && (() => {
          const cfg = INDUSTRY_CONFIG[activeTab as IndustryKey];
          const wonD    = industryDeals.filter(d => WON_STAGES.has(d.stage));
          const activeD = industryDeals.filter(d => !WON_STAGES.has(d.stage) && !LOST_STAGES.has(d.stage));
          const lostD   = industryDeals.filter(d => LOST_STAGES.has(d.stage));

          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>

              {/* Industry summary cards */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px' }}>
                {[
                  { label: 'Won Revenue',         value: fmt(activeSummary.wonValue),      sub: `${activeSummary.wonDeals} deals won`, accent: '#22c55e' },
                  { label: 'Pipeline (Weighted)',  value: fmt(activeSummary.pipelineValue), sub: `${activeD.length} active deals`,     accent: '#f59e0b' },
                  { label: 'Total Deals',          value: String(activeSummary.totalDeals), sub: `${activeSummary.lostDeals} lost`,    accent: 'var(--theme-accent)' },
                  { label: 'Win Rate',             value: activeSummary.totalDeals > 0 ? `${Math.round((activeSummary.wonDeals/(activeSummary.wonDeals+activeSummary.lostDeals||1))*100)}%` : '—', sub: `${activeSummary.wonDeals} won / ${activeSummary.lostDeals} lost`, accent: '#a78bfa' },
                ].map(c => (
                  <div key={c.label} style={{ borderRadius: '10px', border: '1px solid var(--theme-border)', padding: '16px 20px' }}>
                    <div style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--theme-text-dim)', marginBottom: '8px' }}>{c.label}</div>
                    <div style={{ fontSize: '20px', fontWeight: 700, color: c.accent }}>{c.value}</div>
                    <div style={{ fontSize: '11px', color: 'var(--theme-text-muted)', marginTop: '4px' }}>{c.sub}</div>
                  </div>
                ))}
              </div>

              {/* Deal types breakdown */}
              <div style={{ borderRadius: '10px', border: '1px solid var(--theme-border)', overflow: 'hidden' }}>
                <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--theme-border)' }}>
                  <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--theme-text-primary)' }}>Deal Types — {activeSummary.label}</span>
                </div>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--theme-border)' }}>
                      {['Deal Type','Won Revenue','Pipeline','Deals'].map(h => (
                        <th key={h} style={{ padding: '10px 16px', textAlign: 'left', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--theme-text-dim)' }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(cfg.dealTypes).map(([typeKey, typeLabel]) => {
                      const row = activeSummary.byType[typeKey];
                      return (
                        <tr key={typeKey} style={{ borderBottom: '1px solid var(--theme-border-subtle)' }}
                          onMouseEnter={e => (e.currentTarget.style.backgroundColor = 'var(--theme-bg-hover)')}
                          onMouseLeave={e => (e.currentTarget.style.backgroundColor = 'transparent')}>
                          <td style={{ padding: '12px 16px', fontWeight: 500, color: 'var(--theme-text-primary)' }}>{typeLabel as string}</td>
                          <td style={{ padding: '12px 16px', color: '#22c55e', fontWeight: 600 }}>{fmt(row?.wonValue ?? 0)}</td>
                          <td style={{ padding: '12px 16px', color: '#f59e0b', fontWeight: 600 }}>{fmt(row?.pipelineValue ?? 0)}</td>
                          <td style={{ padding: '12px 16px', color: 'var(--theme-text-primary)' }}>{row?.count ?? 0}</td>
                        </tr>
                      );
                    })}
                    {Object.keys(cfg.dealTypes).length === 0 && (
                      <tr><td colSpan={4} style={{ padding: '30px 16px', textAlign: 'center', color: 'var(--theme-text-muted)' }}>No deal types configured.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pipeline stage breakdown */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>

                {/* Stage value bars */}
                <div style={{ borderRadius: '10px', border: '1px solid var(--theme-border)', padding: '20px' }}>
                  <h3 style={{ fontSize: '13px', fontWeight: 600, color: 'var(--theme-text-primary)', marginBottom: '16px' }}>Active Deals by Stage</h3>
                  {activeD.length === 0
                    ? <p style={{ fontSize: '12px', color: 'var(--theme-text-muted)', textAlign: 'center', padding: '16px 0' }}>No active deals in this industry.</p>
                    : (() => {
                        const stageGroups: Record<string, number> = {};
                        for (const d of activeD) {
                          stageGroups[d.stage] = (stageGroups[d.stage] ?? 0) + 1;
                        }
                        const maxCount = Math.max(...Object.values(stageGroups), 1);
                        return Object.entries(stageGroups)
                          .sort(([,a],[,b]) => b - a)
                          .map(([stage, count]) => (
                            <div key={stage} style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
                              <span style={{ fontSize: '11px', color: 'var(--theme-text-muted)', width: '150px', flexShrink: 0 }}>
                                {cfg.stageLabels[stage] ?? stage}
                              </span>
                              <div style={{ flex: 1, height: '6px', borderRadius: '3px', backgroundColor: 'var(--theme-border)', overflow: 'hidden' }}>
                                <div style={{ height: '100%', backgroundColor: activeSummary.color, borderRadius: '3px', width: `${(count/maxCount)*100}%`, opacity: 0.8 }} />
                              </div>
                              <span style={{ fontSize: '12px', color: 'var(--theme-text-primary)', fontWeight: 600, width: '20px', textAlign: 'right' }}>{count}</span>
                            </div>
                          ));
                      })()
                  }
                </div>

                {/* Recent won deals */}
                <div style={{ borderRadius: '10px', border: '1px solid var(--theme-border)', padding: '20px' }}>
                  <h3 style={{ fontSize: '13px', fontWeight: 600, color: 'var(--theme-text-primary)', marginBottom: '16px' }}>Recently Won Deals</h3>
                  {wonD.length === 0
                    ? <p style={{ fontSize: '12px', color: 'var(--theme-text-muted)', textAlign: 'center', padding: '16px 0' }}>No won deals in this industry yet.</p>
                    : wonD.slice(0, 8).map(d => (
                        <div key={d.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--theme-border-subtle)' }}>
                          <div>
                            <div style={{ fontSize: '12px', fontWeight: 500, color: 'var(--theme-text-primary)' }}>{d.title}</div>
                            <div style={{ fontSize: '11px', color: 'var(--theme-text-dim)' }}>{cfg.dealTypes[d.dealType] ?? d.dealType}</div>
                          </div>
                          <div style={{ fontSize: '13px', fontWeight: 700, color: '#22c55e' }}>{fmt(dealVal(d))}</div>
                        </div>
                      ))
                  }
                </div>
              </div>

              {/* Commissions for this industry */}
              {industryCommissions.length > 0 && (
                <div style={{ borderRadius: '10px', border: '1px solid var(--theme-border)', overflow: 'hidden' }}>
                  <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--theme-border)' }}>
                    <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--theme-text-primary)' }}>Commission Records</span>
                  </div>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--theme-border)' }}>
                        {['Deal','Total Commission','Company %','Agent %','VAT','Status'].map(h => (
                          <th key={h} style={{ padding: '10px 16px', textAlign: 'left', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--theme-text-dim)' }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {industryCommissions.map(c => {
                        const deal = allDeals.find(d => d.id === c.dealId);
                        const st = c.status === 'paid' ? '#22c55e' : c.status === 'processing' ? '#3b82f6' : '#f59e0b';
                        return (
                          <tr key={c.id} style={{ borderBottom: '1px solid var(--theme-border-subtle)' }}
                            onMouseEnter={e => (e.currentTarget.style.backgroundColor = 'var(--theme-bg-hover)')}
                            onMouseLeave={e => (e.currentTarget.style.backgroundColor = 'transparent')}>
                            <td style={{ padding: '12px 16px', color: 'var(--theme-text-primary)', fontWeight: 500 }}>{deal?.title ?? '—'}</td>
                            <td style={{ padding: '12px 16px', color: 'var(--theme-text-primary)', fontWeight: 600 }}>{fmt(parseFloat(c.totalCommission||'0'))}</td>
                            <td style={{ padding: '12px 16px', color: 'var(--theme-text-muted)' }}>{c.companyShare ? `${c.companyShare}%` : '—'}</td>
                            <td style={{ padding: '12px 16px', color: 'var(--theme-text-muted)' }}>{c.agentShare ? `${c.agentShare}%` : '—'}</td>
                            <td style={{ padding: '12px 16px', color: 'var(--theme-text-muted)' }}>{c.vatApplicable ? `${c.vatRate??5}%` : 'N/A'}</td>
                            <td style={{ padding: '12px 16px' }}>
                              <span style={{ fontSize: '11px', fontWeight: 600, padding: '2px 8px', borderRadius: '12px', backgroundColor: `${st}18`, color: st }}>
                                {c.status.charAt(0).toUpperCase() + c.status.slice(1)}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })()}

        {/* ── EXTERNAL AGENTS TAB ── */}
        {activeTab === 'external_agents' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Header card */}
            <div style={{ borderRadius: '10px', border: '1px solid var(--theme-border)', overflow: 'hidden' }}>
              <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--theme-border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Users size={14} color="var(--theme-accent)" />
                  <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--theme-text-primary)' }}>External Agents & Brokers</span>
                  <span style={{ fontSize: '11px', color: 'var(--theme-text-dim)' }}>Off-system referrers — commission tracking only</span>
                </div>
                {canManage && (
                  <button onClick={() => { setEditingEA(null); setEaForm(blankEA); setShowEAModal(true); }}
                    style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 14px', fontSize: '12px', fontWeight: 600, backgroundColor: 'var(--theme-accent)', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer' }}>
                    <UserPlus size={13} /> Add External Agent
                  </button>
                )}
              </div>
              {externalAgentsList.length === 0 ? (
                <div style={{ padding: '60px 20px', textAlign: 'center' }}>
                  <Users size={32} color="var(--theme-text-dim)" style={{ margin: '0 auto 12px' }} />
                  <p style={{ fontSize: '13px', fontWeight: 600, color: 'var(--theme-text-primary)', marginBottom: '4px' }}>No external agents yet</p>
                  <p style={{ fontSize: '12px', color: 'var(--theme-text-muted)' }}>Add brokers, referrers, or off-system agents here. You can then link them to deals when recording commissions.</p>
                </div>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--theme-border)' }}>
                      {['Name', 'Company', 'Phone', 'Email', 'Commissions', ...(canManage ? ['Actions'] : [])].map(h => (
                        <th key={h} style={{ padding: '10px 16px', textAlign: 'left', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--theme-text-dim)' }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {externalAgentsList.map((a: any) => {
                      const agentComms = commissionsList.filter((c: any) => c.externalAgentId === a.id);
                      const totalComm  = agentComms.reduce((s: number, c: any) => s + parseFloat(c.totalCommission || '0'), 0);
                      const paidComm   = agentComms.filter((c: any) => c.status === 'paid').reduce((s: number, c: any) => s + parseFloat(c.totalCommission || '0'), 0);
                      return (
                        <tr key={a.id} style={{ borderBottom: '1px solid var(--theme-border-subtle)' }}
                          onMouseEnter={e => (e.currentTarget.style.backgroundColor = 'var(--theme-bg-hover)')}
                          onMouseLeave={e => (e.currentTarget.style.backgroundColor = 'transparent')}>
                          <td style={{ padding: '12px 16px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <div style={{ width: '28px', height: '28px', borderRadius: '50%', backgroundColor: 'var(--theme-accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: 700, color: '#fff', flexShrink: 0 }}>
                                {a.name.charAt(0).toUpperCase()}
                              </div>
                              <div>
                                <div style={{ fontWeight: 600, color: 'var(--theme-text-primary)' }}>{a.name}</div>
                                {a.notes && <div style={{ fontSize: '11px', color: 'var(--theme-text-dim)', marginTop: '1px' }}>{a.notes}</div>}
                              </div>
                            </div>
                          </td>
                          <td style={{ padding: '12px 16px', color: 'var(--theme-text-muted)' }}>
                            {a.company ? <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><Building2 size={11} />{a.company}</div> : '—'}
                          </td>
                          <td style={{ padding: '12px 16px', color: 'var(--theme-text-muted)' }}>
                            {a.phone ? <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><Phone size={11} />{a.phone}</div> : '—'}
                          </td>
                          <td style={{ padding: '12px 16px', color: 'var(--theme-text-muted)' }}>
                            {a.email ? <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><Mail size={11} />{a.email}</div> : '—'}
                          </td>
                          <td style={{ padding: '12px 16px' }}>
                            {agentComms.length === 0 ? <span style={{ color: 'var(--theme-text-dim)', fontSize: '12px' }}>None yet</span> : (
                              <div>
                                <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--theme-text-primary)' }}>{fmt(totalComm)}</div>
                                <div style={{ fontSize: '11px', color: '#22c55e' }}>{fmt(paidComm)} paid · {agentComms.length} deal{agentComms.length !== 1 ? 's' : ''}</div>
                              </div>
                            )}
                          </td>
                          {canManage && (
                            <td style={{ padding: '12px 16px' }}>
                              <div style={{ display: 'flex', gap: '6px' }}>
                                <button onClick={() => { setEditingEA(a); setEaForm({ name: a.name, email: a.email||'', phone: a.phone||'', company: a.company||'', notes: a.notes||'' }); setShowEAModal(true); }}
                                  style={{ padding: '4px 10px', fontSize: '11px', fontWeight: 600, borderRadius: '5px', border: '1px solid var(--theme-border)', backgroundColor: 'transparent', color: 'var(--theme-text-muted)', cursor: 'pointer' }}>
                                  <Edit size={11} />
                                </button>
                                <button onClick={() => { if (confirm(`Remove ${a.name}? Their commission records will be unlinked but not deleted.`)) deleteEA.mutate(a.id); }}
                                  style={{ padding: '4px 10px', fontSize: '11px', fontWeight: 600, borderRadius: '5px', border: '1px solid #ef444430', backgroundColor: '#ef444410', color: '#ef4444', cursor: 'pointer' }}>
                                  <Trash2 size={11} />
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {/* ── EXPENSES TAB ── */}
        {activeTab === 'expenses' && (
          <div style={{ borderRadius: '10px', border: '1px solid var(--theme-border)', overflow: 'hidden' }}>
            {expensesLoading ? (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '160px' }}>
                <div className="loading-spinner h-8 w-8" />
              </div>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--theme-border)' }}>
                    {['Title','Category','Amount','Status','Date', ...(canManage ? ['Actions'] : [])].map(h => (
                      <th key={h} style={{ padding: '10px 16px', textAlign: 'left', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--theme-text-dim)' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {expensesList.length === 0 ? (
                    <tr><td colSpan={canManage ? 6 : 5} style={{ padding: '40px 16px', textAlign: 'center', color: 'var(--theme-text-muted)' }}>No expenses yet. Click "Add Expense" to get started.</td></tr>
                  ) : expensesList.map(e => {
                    const cat  = EXPENSE_CATEGORIES.find(c => c.value === e.category) ?? EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length-1];
                    const stat = EXPENSE_STATUSES.find(s => s.value === e.status) ?? EXPENSE_STATUSES[0];
                    return (
                      <tr key={e.id} style={{ borderBottom: '1px solid var(--theme-border-subtle)' }}
                        onMouseEnter={ev => (ev.currentTarget.style.backgroundColor = 'var(--theme-bg-hover)')}
                        onMouseLeave={ev => (ev.currentTarget.style.backgroundColor = 'transparent')}>
                        <td style={{ padding: '12px 16px' }}>
                          <div style={{ fontWeight: 500, color: 'var(--theme-text-primary)' }}>{e.title}</div>
                          {e.notes && <div style={{ fontSize: '11px', color: 'var(--theme-text-dim)', marginTop: '2px' }}>{e.notes}</div>}
                        </td>
                        <td style={{ padding: '12px 16px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <div style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: cat.color }} />
                            <span style={{ color: 'var(--theme-text-muted)' }}>{cat.label}</span>
                          </div>
                        </td>
                        <td style={{ padding: '12px 16px', fontWeight: 600, color: 'var(--theme-text-primary)' }}>{fmt(parseFloat(e.amount||'0'))}</td>
                        <td style={{ padding: '12px 16px' }}>
                          <span className={`text-xs px-2 py-1 rounded-full font-medium ${stat.color}`}>{stat.label}</span>
                        </td>
                        <td style={{ padding: '12px 16px', color: 'var(--theme-text-muted)' }}>{new Date(e.date).toLocaleDateString()}</td>
                        {canManage && (
                          <td style={{ padding: '12px 16px' }}>
                            <div style={{ display: 'flex', gap: '4px' }}>
                              <button onClick={() => { setEditingExpense(e); setForm({ title: e.title, description: e.description||'', amount: e.amount, category: e.category, status: e.status, date: e.date.slice(0,10), notes: e.notes||'' }); setShowExpenseModal(true); }}
                                style={{ padding: '4px 6px', borderRadius: '4px', border: 'none', background: 'none', cursor: 'pointer', color: 'var(--theme-text-dim)' }}
                                onMouseEnter={ev => (ev.currentTarget.style.backgroundColor = 'var(--theme-bg-hover)')}
                                onMouseLeave={ev => (ev.currentTarget.style.backgroundColor = 'transparent')}>
                                <Edit size={13} />
                              </button>
                              <button onClick={() => { if (confirm('Delete this expense?')) deleteMutation.mutate(e.id); }}
                                style={{ padding: '4px 6px', borderRadius: '4px', border: 'none', background: 'none', cursor: 'pointer', color: 'var(--theme-text-dim)' }}
                                onMouseEnter={ev => { ev.currentTarget.style.color = '#ef4444'; ev.currentTarget.style.backgroundColor = '#ef444415'; }}
                                onMouseLeave={ev => { ev.currentTarget.style.color = 'var(--theme-text-dim)'; ev.currentTarget.style.backgroundColor = 'transparent'; }}>
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      {/* Expense Modal */}
      {showExpenseModal && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50, padding: '16px' }}>
          <div style={{ width: '100%', maxWidth: '440px', borderRadius: '12px', border: '1px solid var(--theme-border)', backgroundColor: 'var(--theme-bg-secondary)', boxShadow: 'var(--theme-shadow-lg)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', borderBottom: '1px solid var(--theme-border)' }}>
              <h2 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--theme-text-primary)', margin: 0 }}>{editingExpense ? 'Edit Expense' : 'Add Expense'}</h2>
              <button onClick={() => setShowExpenseModal(false)} style={{ padding: '4px', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--theme-text-muted)' }}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSubmit} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: 'var(--theme-text-dim)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Title *</label>
                <input value={form.title} onChange={e => setForm({...form, title: e.target.value})} required
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--theme-border)', backgroundColor: 'var(--theme-bg-input)', color: 'var(--theme-text-primary)', fontSize: '13px', boxSizing: 'border-box' }}
                  placeholder="e.g. Office Rent - May 2026" />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: 'var(--theme-text-dim)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Amount (AED) *</label>
                  <input type="number" value={form.amount} onChange={e => setForm({...form, amount: e.target.value})} required min="0" step="0.01"
                    style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--theme-border)', backgroundColor: 'var(--theme-bg-input)', color: 'var(--theme-text-primary)', fontSize: '13px', boxSizing: 'border-box' }}
                    placeholder="0.00" />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: 'var(--theme-text-dim)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Date *</label>
                  <input type="date" value={form.date} onChange={e => setForm({...form, date: e.target.value})} required
                    style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--theme-border)', backgroundColor: 'var(--theme-bg-input)', color: 'var(--theme-text-primary)', fontSize: '13px', boxSizing: 'border-box' }} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: 'var(--theme-text-dim)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Category</label>
                  <select value={form.category} onChange={e => setForm({...form, category: e.target.value})}
                    style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--theme-border)', backgroundColor: 'var(--theme-bg-input)', color: 'var(--theme-text-primary)', fontSize: '13px', boxSizing: 'border-box' }}>
                    {EXPENSE_CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: 'var(--theme-text-dim)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Status</label>
                  <select value={form.status} onChange={e => setForm({...form, status: e.target.value})}
                    style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--theme-border)', backgroundColor: 'var(--theme-bg-input)', color: 'var(--theme-text-primary)', fontSize: '13px', boxSizing: 'border-box' }}>
                    {EXPENSE_STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: 'var(--theme-text-dim)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Notes</label>
                <textarea value={form.notes} onChange={e => setForm({...form, notes: e.target.value})} rows={2}
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--theme-border)', backgroundColor: 'var(--theme-bg-input)', color: 'var(--theme-text-primary)', fontSize: '13px', resize: 'none', boxSizing: 'border-box' }}
                  placeholder="Optional notes..." />
              </div>
              <div style={{ display: 'flex', gap: '8px', paddingTop: '4px' }}>
                <button type="submit" disabled={createMutation.isPending || updateMutation.isPending}
                  style={{ flex: 1, padding: '9px', backgroundColor: 'var(--theme-accent)', color: '#fff', border: 'none', borderRadius: '6px', fontSize: '13px', fontWeight: 600, cursor: 'pointer', opacity: (createMutation.isPending || updateMutation.isPending) ? 0.6 : 1 }}>
                  {(createMutation.isPending || updateMutation.isPending) ? 'Saving…' : editingExpense ? 'Update' : 'Add Expense'}
                </button>
                <button type="button" onClick={() => setShowExpenseModal(false)}
                  style={{ padding: '9px 16px', border: '1px solid var(--theme-border)', backgroundColor: 'transparent', color: 'var(--theme-text-muted)', borderRadius: '6px', fontSize: '13px', cursor: 'pointer' }}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── External Agent Add/Edit Modal ── */}
      {showEAModal && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '20px' }}>
          <div style={{ backgroundColor: 'var(--theme-bg-card)', borderRadius: '12px', width: '100%', maxWidth: '440px', boxShadow: '0 20px 60px rgba(0,0,0,0.4)', border: '1px solid var(--theme-border)' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--theme-border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h2 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--theme-text-primary)', margin: 0 }}>{editingEA ? 'Edit External Agent' : 'Add External Agent'}</h2>
              <button onClick={() => { setShowEAModal(false); setEditingEA(null); setEaForm(blankEA); }} style={{ padding: '4px', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--theme-text-muted)' }}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleEASubmit} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: 'var(--theme-text-dim)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Full Name *</label>
                <input value={eaForm.name} onChange={e => setEaForm({...eaForm, name: e.target.value})} required placeholder="e.g. Ahmed Al Mansoori"
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--theme-border)', backgroundColor: 'var(--theme-bg-input)', color: 'var(--theme-text-primary)', fontSize: '13px', boxSizing: 'border-box' }} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: 'var(--theme-text-dim)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Phone</label>
                  <input value={eaForm.phone} onChange={e => setEaForm({...eaForm, phone: e.target.value})} placeholder="+971 50 000 0000"
                    style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--theme-border)', backgroundColor: 'var(--theme-bg-input)', color: 'var(--theme-text-primary)', fontSize: '13px', boxSizing: 'border-box' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: 'var(--theme-text-dim)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Email</label>
                  <input type="email" value={eaForm.email} onChange={e => setEaForm({...eaForm, email: e.target.value})} placeholder="agent@company.ae"
                    style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--theme-border)', backgroundColor: 'var(--theme-bg-input)', color: 'var(--theme-text-primary)', fontSize: '13px', boxSizing: 'border-box' }} />
                </div>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: 'var(--theme-text-dim)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Company / Agency</label>
                <input value={eaForm.company} onChange={e => setEaForm({...eaForm, company: e.target.value})} placeholder="e.g. XYZ Realty LLC"
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--theme-border)', backgroundColor: 'var(--theme-bg-input)', color: 'var(--theme-text-primary)', fontSize: '13px', boxSizing: 'border-box' }} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: 'var(--theme-text-dim)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Notes</label>
                <textarea value={eaForm.notes} onChange={e => setEaForm({...eaForm, notes: e.target.value})} rows={2} placeholder="Optional — relationship context, referral terms, etc."
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--theme-border)', backgroundColor: 'var(--theme-bg-input)', color: 'var(--theme-text-primary)', fontSize: '13px', resize: 'none', boxSizing: 'border-box' }} />
              </div>
              <div style={{ display: 'flex', gap: '8px', paddingTop: '4px' }}>
                <button type="submit" disabled={createEA.isPending || updateEA.isPending}
                  style={{ flex: 1, padding: '9px', backgroundColor: 'var(--theme-accent)', color: '#fff', border: 'none', borderRadius: '6px', fontSize: '13px', fontWeight: 600, cursor: 'pointer', opacity: (createEA.isPending || updateEA.isPending) ? 0.6 : 1 }}>
                  {(createEA.isPending || updateEA.isPending) ? 'Saving…' : editingEA ? 'Update Agent' : 'Add Agent'}
                </button>
                <button type="button" onClick={() => { setShowEAModal(false); setEditingEA(null); setEaForm(blankEA); }}
                  style={{ padding: '9px 16px', border: '1px solid var(--theme-border)', backgroundColor: 'transparent', color: 'var(--theme-text-muted)', borderRadius: '6px', fontSize: '13px', cursor: 'pointer' }}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

// ─── Commission Management Panel ─────────────────────────────────────────────
function CommissionManagement({ commissionsList, allDeals, userMap, clientMap, externalAgentMap, canManage, expectedComms, processingComms, paidComms, commTabs, updateCommStatus, fmt }: any) {
  const [activeCommTab, setActiveCommTab] = useState<'expected' | 'processing' | 'paid'>('expected');

  const displayList = activeCommTab === 'expected' ? expectedComms : activeCommTab === 'processing' ? processingComms : paidComms;

  const tabStyle = (key: string) => ({
    padding: '6px 14px', fontSize: '12px', fontWeight: 600, borderRadius: '6px',
    border: 'none', cursor: 'pointer', transition: 'all 0.15s',
    background: activeCommTab === key ? (commTabs.find((t: any) => t.key === key)?.bg ?? 'var(--theme-bg-hover)') : 'transparent',
    color: activeCommTab === key ? (commTabs.find((t: any) => t.key === key)?.color ?? 'var(--theme-text-primary)') : 'var(--theme-text-muted)',
  });

  return (
    <div style={{ borderRadius: '10px', border: '1px solid var(--theme-border)', overflow: 'hidden' }}>
      {/* Header */}
      <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--theme-border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Wallet size={14} color="var(--theme-accent)" />
          <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--theme-text-primary)' }}>Commission Management</span>
          {!canManage && <span style={{ fontSize: '11px', color: 'var(--theme-text-dim)', marginLeft: '8px' }}>Read-only — Finance Manager or Admin can update statuses</span>}
        </div>
        {/* Status tabs */}
        <div style={{ display: 'flex', gap: '4px', padding: '3px', borderRadius: '8px', backgroundColor: 'var(--theme-bg-secondary)', border: '1px solid var(--theme-border)' }}>
          {commTabs.map((tab: any) => (
            <button key={tab.key} onClick={() => setActiveCommTab(tab.key)} style={tabStyle(tab.key)}>
              {tab.label}
              <span style={{ marginLeft: '5px', fontSize: '10px', fontWeight: 700, padding: '1px 5px', borderRadius: '8px', backgroundColor: activeCommTab === tab.key ? `${tab.color}30` : 'var(--theme-border)', color: activeCommTab === tab.key ? tab.color : 'var(--theme-text-dim)' }}>
                {tab.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Summary strip */}
      <div style={{ display: 'flex', borderBottom: '1px solid var(--theme-border)' }}>
        {commTabs.map((tab: any, i: number) => {
          const list = tab.key === 'expected' ? expectedComms : tab.key === 'processing' ? processingComms : paidComms;
          const total = list.reduce((s: number, c: any) => s + parseFloat(c.totalCommission || '0'), 0);
          return (
            <div key={tab.key} style={{ flex: 1, padding: '10px 20px', borderRight: i < commTabs.length - 1 ? '1px solid var(--theme-border)' : 'none', backgroundColor: `${tab.color}06` }}>
              <div style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: tab.color, marginBottom: '4px' }}>{tab.label}</div>
              <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--theme-text-primary)' }}>{fmt(total)}</div>
              <div style={{ fontSize: '11px', color: 'var(--theme-text-muted)' }}>{list.length} record{list.length !== 1 ? 's' : ''}</div>
            </div>
          );
        })}
      </div>

      {/* Commission rows */}
      {displayList.length === 0 ? (
        <div style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--theme-text-muted)', fontSize: '13px' }}>
          No {activeCommTab} commissions.
        </div>
      ) : (
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--theme-border)' }}>
              {['Deal', 'Client', 'Agent / Rep', 'Total Commission', 'Company %', 'Agent %', 'Notes', ...(canManage && activeCommTab !== 'paid' ? ['Action'] : [])].map(h => (
                <th key={h} style={{ padding: '10px 16px', textAlign: 'left', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--theme-text-dim)', whiteSpace: 'nowrap' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {displayList.map((c: any) => {
              const deal   = allDeals.find((d: any) => d.id === c.dealId);
              const client = deal?.clientId ? clientMap[deal.clientId] : null;
              const clientName = client ? `${client.firstName ?? ''} ${client.lastName ?? ''}`.trim() || client.email : '—';
              const isPending = updateCommStatus.isPending && updateCommStatus.variables?.id === c.id;

              // Resolve agent: prefer external agent if linked, else internal team member via deal
              const extAgent   = c.externalAgentId ? externalAgentMap?.[c.externalAgentId] : null;
              const intAgent   = deal?.assignedUserId ? userMap[deal.assignedUserId] : null;
              const agentName  = extAgent ? extAgent.name : intAgent ? `${intAgent.firstName ?? ''} ${intAgent.lastName ?? ''}`.trim() || intAgent.email : '—';
              const isExternal = !!extAgent;

              return (
                <tr key={c.id} style={{ borderBottom: '1px solid var(--theme-border-subtle)' }}
                  onMouseEnter={e => (e.currentTarget.style.backgroundColor = 'var(--theme-bg-hover)')}
                  onMouseLeave={e => (e.currentTarget.style.backgroundColor = 'transparent')}>
                  <td style={{ padding: '12px 16px', fontWeight: 500, color: 'var(--theme-text-primary)', maxWidth: '180px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{deal?.title ?? '—'}</td>
                  <td style={{ padding: '12px 16px', color: 'var(--theme-text-muted)', maxWidth: '130px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{clientName}</td>
                  <td style={{ padding: '12px 16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <div style={{ width: '22px', height: '22px', borderRadius: '50%', backgroundColor: isExternal ? '#8b5cf6' : 'var(--theme-accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', fontWeight: 700, color: '#fff', flexShrink: 0 }}>
                        {agentName !== '—' ? agentName.charAt(0).toUpperCase() : '?'}
                      </div>
                      <div>
                        <span style={{ color: 'var(--theme-text-primary)', fontWeight: 500 }}>{agentName}</span>
                        {isExternal && <div style={{ fontSize: '10px', color: '#8b5cf6', fontWeight: 600 }}>External{extAgent?.company ? ` · ${extAgent.company}` : ''}</div>}
                      </div>
                    </div>
                  </td>
                  <td style={{ padding: '12px 16px', fontWeight: 700, color: 'var(--theme-text-primary)' }}>{fmt(parseFloat(c.totalCommission || '0'))}</td>
                  <td style={{ padding: '12px 16px', color: 'var(--theme-text-muted)' }}>{c.companyShare ? `${c.companyShare}%` : '—'}</td>
                  <td style={{ padding: '12px 16px', color: 'var(--theme-text-muted)' }}>{c.agentShare ? `${c.agentShare}%` : '—'}</td>
                  <td style={{ padding: '12px 16px', color: 'var(--theme-text-dim)', fontSize: '12px', maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.notes || '—'}</td>
                  {canManage && activeCommTab !== 'paid' && (
                    <td style={{ padding: '12px 16px' }}>
                      <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                        {activeCommTab === 'expected' && (
                          <button
                            disabled={isPending}
                            onClick={() => updateCommStatus.mutate({ id: c.id, status: 'processing' })}
                            style={{ display: 'flex', alignItems: 'center', gap: '4px', padding: '4px 10px', fontSize: '11px', fontWeight: 600, borderRadius: '6px', border: '1px solid #3b82f630', backgroundColor: '#3b82f610', color: '#3b82f6', cursor: isPending ? 'wait' : 'pointer', opacity: isPending ? 0.6 : 1, whiteSpace: 'nowrap' }}>
                            {isPending ? <Loader2 size={10} style={{ animation: 'spin 1s linear infinite' }} /> : <Loader2 size={10} />}
                            Mark Processing
                          </button>
                        )}
                        {(activeCommTab === 'expected' || activeCommTab === 'processing') && (
                          <button
                            disabled={isPending}
                            onClick={() => updateCommStatus.mutate({ id: c.id, status: 'paid' })}
                            style={{ display: 'flex', alignItems: 'center', gap: '4px', padding: '4px 10px', fontSize: '11px', fontWeight: 600, borderRadius: '6px', border: '1px solid #22c55e30', backgroundColor: '#22c55e10', color: '#22c55e', cursor: isPending ? 'wait' : 'pointer', opacity: isPending ? 0.6 : 1, whiteSpace: 'nowrap' }}>
                            <CheckCircle2 size={10} />
                            Mark Paid
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                  {activeCommTab === 'paid' && (
                    <td />
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}

export default Finance;
