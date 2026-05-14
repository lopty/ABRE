import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import { DollarSign, TrendingUp, TrendingDown, Clock, Plus, Edit, Trash2, X, CheckCircle, AlertCircle, FileText } from 'lucide-react';
import toast from 'react-hot-toast';
import PremiumIcon from '../components/PremiumIcon';

const EXPENSE_CATEGORIES = [
  { value: 'rent',        label: 'Rent / Office',    color: 'bg-blue-500' },
  { value: 'utilities',   label: 'Utilities',         color: 'bg-yellow-500' },
  { value: 'salaries',    label: 'Salaries',          color: 'bg-purple-500' },
  { value: 'marketing',   label: 'Marketing',         color: 'bg-pink-500' },
  { value: 'maintenance', label: 'Maintenance',       color: 'bg-orange-500' },
  { value: 'travel',      label: 'Travel',            color: 'bg-cyan-500' },
  { value: 'software',    label: 'Software / IT',     color: 'bg-indigo-500' },
  { value: 'legal',       label: 'Legal / Compliance', color: 'bg-red-500' },
  { value: 'general',     label: 'General',           color: 'bg-gray-500' },
];

const EXPENSE_STATUSES = [
  { value: 'pending',  label: 'Pending',  color: 'text-yellow-400 bg-yellow-400/10' },
  { value: 'approved', label: 'Approved', color: 'text-blue-400 bg-blue-400/10' },
  { value: 'paid',     label: 'Paid',     color: 'text-green-400 bg-green-400/10' },
  { value: 'cancelled', label: 'Cancelled', color: 'text-red-400 bg-red-400/10' },
];

const COMMISSION_STATUSES = [
  { value: 'expected', label: 'Expected', color: 'text-yellow-400 bg-yellow-400/10' },
  { value: 'invoiced', label: 'Invoiced', color: 'text-blue-400 bg-blue-400/10' },
  { value: 'paid',     label: 'Paid',     color: 'text-green-400 bg-green-400/10' },
];

const fmt = (n: number) => `AED ${n.toLocaleString('en-AE', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

interface Expense {
  id: string;
  title: string;
  description?: string;
  amount: string;
  currency: string;
  category: string;
  status: string;
  date: string;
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
  vatRate?: string;
  vatAmount?: string;
  coBrokerName?: string;
  coBrokerCompany?: string;
  coBrokerSharePercent?: string;
  coBrokerAmount?: string;
  expectedDate?: string;
  status: string;
  paymentDate?: string;
  notes?: string;
  createdAt: string;
}

const blankExpense = { title: '', description: '', amount: '', category: 'general', status: 'pending', date: new Date().toISOString().slice(0, 10), notes: '' };

const Finance: React.FC = () => {
  const { token, user } = useAuth();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'overview' | 'revenue' | 'expenses'>('overview');
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [form, setForm] = useState(blankExpense);

  const canManage = ['Admin', 'Finance Manager', 'Branch Manager'].includes(user?.role || '');

  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

  const { data: commissionsList = [] } = useQuery<Commission[]>({
    queryKey: ['/api/commissions'],
    queryFn: () => fetch('/api/commissions', { headers }).then(r => r.json()),
  });

  const { data: expensesList = [], isLoading: expensesLoading } = useQuery<Expense[]>({
    queryKey: ['/api/expenses'],
    queryFn: () => fetch('/api/expenses', { headers }).then(r => r.json()),
  });

  const { data: deals = [] } = useQuery<any[]>({
    queryKey: ['/api/deals'],
    queryFn: () => fetch('/api/deals', { headers }).then(r => r.json()),
  });

  // Summary calculations
  const totalRevenuePaid = commissionsList.filter(c => c.status === 'paid').reduce((s, c) => s + parseFloat(c.totalCommission || '0'), 0);
  const totalRevenuePending = commissionsList.filter(c => c.status !== 'paid').reduce((s, c) => s + parseFloat(c.totalCommission || '0'), 0);
  const totalExpensesPaid = expensesList.filter(e => e.status === 'paid').reduce((s, e) => s + parseFloat(e.amount || '0'), 0);
  const totalExpensesPending = expensesList.filter(e => ['pending', 'approved'].includes(e.status)).reduce((s, e) => s + parseFloat(e.amount || '0'), 0);
  const netProfit = totalRevenuePaid - totalExpensesPaid;

  const openCreate = () => { setForm(blankExpense); setEditingExpense(null); setShowExpenseModal(true); };
  const openEdit = (e: Expense) => {
    setEditingExpense(e);
    setForm({ title: e.title, description: e.description || '', amount: e.amount, category: e.category, status: e.status, date: e.date.slice(0, 10), notes: e.notes || '' });
    setShowExpenseModal(true);
  };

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingExpense) updateMutation.mutate({ id: editingExpense.id, data: form });
    else createMutation.mutate(form);
  };

  const getCategoryInfo = (val: string) => EXPENSE_CATEGORIES.find(c => c.value === val) || EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1];
  const getStatusInfo = (val: string, type: 'expense' | 'commission') => {
    const list = type === 'expense' ? EXPENSE_STATUSES : COMMISSION_STATUSES;
    return list.find(s => s.value === val) || list[0];
  };

  const getDealTitle = (dealId: string) => deals.find((d: any) => d.id === dealId)?.title || 'Unknown Deal';

  const summaryCards = [
    { label: 'Revenue Collected', value: fmt(totalRevenuePaid), sub: `${commissionsList.filter(c => c.status === 'paid').length} commissions`, icon: TrendingUp, color: 'text-green-400', bg: 'bg-green-400/10 border-green-400/20' },
    { label: 'Revenue Pending',   value: fmt(totalRevenuePending), sub: `${commissionsList.filter(c => c.status !== 'paid').length} expected/invoiced`, icon: Clock, color: 'text-yellow-400', bg: 'bg-yellow-400/10 border-yellow-400/20' },
    { label: 'Expenses Paid',     value: fmt(totalExpensesPaid),  sub: `${fmt(totalExpensesPending)} pending`, icon: TrendingDown, color: 'text-red-400', bg: 'bg-red-400/10 border-red-400/20' },
    { label: 'Net Profit',        value: fmt(netProfit), sub: 'Collected revenue minus paid expenses', icon: DollarSign, color: netProfit >= 0 ? 'text-green-400' : 'text-red-400', bg: netProfit >= 0 ? 'bg-green-400/10 border-green-400/20' : 'bg-red-400/10 border-red-400/20' },
  ];

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--theme-bg-primary)' }}>

      {/* Header — Tasks-style */}
      <header style={{ padding: '24px 32px 16px', borderBottom: '1px solid var(--theme-border-subtle)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <h1 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--theme-text-primary)', margin: 0 }}>Finance</h1>
            <p style={{ fontSize: '10px', color: 'var(--theme-text-dim)', fontWeight: 500 }}>
              Revenue, commissions, and expense tracking.
            </p>
          </div>
          {canManage && activeTab === 'expenses' && (
            <button onClick={openCreate} style={{ padding: '8px 16px', backgroundColor: '#ffffff', color: '#000000', border: 'none', borderRadius: '4px', fontSize: '8px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Plus size={12} /> Add Expense
            </button>
          )}
        </div>
      </header>

      {/* Summary Stats — flat strip */}
      <div style={{ display: 'flex', borderBottom: '1px solid var(--theme-border-subtle)' }}>
        {summaryCards.map((c, i) => (
          <div key={c.label} style={{ flex: 1, padding: '16px 24px', borderRight: i < summaryCards.length - 1 ? '1px solid var(--theme-border-subtle)' : 'none' }}>
            <div style={{ fontSize: '9px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--theme-text-dim)' }}>{c.label}</div>
            <div style={{ fontSize: '18px', fontWeight: 700, color: 'var(--theme-text-primary)', marginTop: '4px' }}>{c.value}</div>
            <div style={{ fontSize: '11px', color: 'var(--theme-text-muted)', marginTop: '2px' }}>{c.sub}</div>
          </div>
        ))}
      </div>

      <div className="max-w-[1600px] mx-auto px-8 pt-6 space-y-6">

        {/* Tabs */}
        <div className="flex gap-1" style={{ borderBottom: '1px solid var(--theme-border)' }}>
          {(['overview', 'revenue', 'expenses'] as const).map(tab => (
            <button key={tab} onClick={() => setActiveTab(tab)}
              style={{
                padding: '10px 16px', fontSize: '14px', fontWeight: 500,
                background: 'none', border: 'none', borderBottom: activeTab === tab ? '2px solid var(--theme-accent)' : '2px solid transparent',
                marginBottom: '-1px', cursor: 'pointer', transition: 'color 0.15s',
                color: activeTab === tab ? 'var(--theme-accent)' : 'var(--theme-text-muted)',
              }}>
              {tab === 'overview' ? 'Overview' : tab === 'revenue' ? 'Revenue / Commissions' : 'Expenses'}
            </button>
          ))}
        </div>

        {/* Overview Tab */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Revenue by Status */}
            <div className="rounded-xl p-5" style={{ border: '1px solid rgba(255,255,255,0.05)', backgroundColor: 'var(--card-bg-color)' }}>
              <h3 className="text-sm font-semibold text-white mb-4">Commission Pipeline</h3>
              {[
                { label: 'Expected', value: commissionsList.filter(c => c.status === 'expected').reduce((s, c) => s + parseFloat(c.totalCommission || '0'), 0), color: 'bg-yellow-500', count: commissionsList.filter(c => c.status === 'expected').length },
                { label: 'Invoiced', value: commissionsList.filter(c => c.status === 'invoiced').reduce((s, c) => s + parseFloat(c.totalCommission || '0'), 0), color: 'bg-blue-500', count: commissionsList.filter(c => c.status === 'invoiced').length },
                { label: 'Paid',     value: totalRevenuePaid, color: 'bg-green-500', count: commissionsList.filter(c => c.status === 'paid').length },
              ].map(row => (
                <div key={row.label} className="flex items-center gap-3 mb-3">
                  <div className={`w-2.5 h-2.5 rounded-full ${row.color} flex-shrink-0`} />
                  <span className="text-sm text-gray-400 w-20">{row.label}</span>
                  <div className="flex-1 bg-gray-700 rounded-full h-1.5 overflow-hidden">
                    <div className={`h-full ${row.color} rounded-full`} style={{ width: `${totalRevenuePaid + totalRevenuePending > 0 ? (row.value / (totalRevenuePaid + totalRevenuePending)) * 100 : 0}%` }} />
                  </div>
                  <span className="text-sm text-white font-medium w-36 text-right">{fmt(row.value)}</span>
                  <span className="text-xs text-gray-500 w-8 text-right">{row.count}</span>
                </div>
              ))}
            </div>

            {/* Expenses by Category */}
            <div className="rounded-xl p-5" style={{ border: '1px solid rgba(255,255,255,0.05)', backgroundColor: 'var(--card-bg-color)' }}>
              <h3 className="text-sm font-semibold text-white mb-4">Expenses by Category</h3>
              {EXPENSE_CATEGORIES.map(cat => {
                const total = expensesList.filter(e => e.category === cat.value).reduce((s, e) => s + parseFloat(e.amount || '0'), 0);
                if (total === 0) return null;
                const allTotal = expensesList.reduce((s, e) => s + parseFloat(e.amount || '0'), 0);
                return (
                  <div key={cat.value} className="flex items-center gap-3 mb-3">
                    <div className={`w-2.5 h-2.5 rounded-full ${cat.color} flex-shrink-0`} />
                    <span className="text-sm text-gray-400 w-28">{cat.label}</span>
                    <div className="flex-1 bg-gray-700 rounded-full h-1.5 overflow-hidden">
                      <div className={`h-full ${cat.color} rounded-full`} style={{ width: `${allTotal > 0 ? (total / allTotal) * 100 : 0}%` }} />
                    </div>
                    <span className="text-sm text-white font-medium w-36 text-right">{fmt(total)}</span>
                  </div>
                );
              }).filter(Boolean)}
              {expensesList.length === 0 && <p className="text-sm text-gray-500 text-center py-4">No expenses recorded yet</p>}
            </div>
          </div>
        )}

        {/* Revenue Tab */}
        {activeTab === 'revenue' && (
          <div className="border border-gray-700 rounded-xl overflow-hidden" style={{ backgroundColor: 'var(--card-bg-color)' }}>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-700">
                    <th className="text-left px-4 py-3 text-gray-400 font-medium">Deal</th>
                    <th className="text-left px-4 py-3 text-gray-400 font-medium">Total Commission</th>
                    <th className="text-left px-4 py-3 text-gray-400 font-medium">Company / Agent</th>
                    <th className="text-left px-4 py-3 text-gray-400 font-medium">VAT</th>
                    <th className="text-left px-4 py-3 text-gray-400 font-medium">Co-Broker</th>
                    <th className="text-left px-4 py-3 text-gray-400 font-medium">Status</th>
                    <th className="text-left px-4 py-3 text-gray-400 font-medium">Expected Date</th>
                  </tr>
                </thead>
                <tbody>
                  {commissionsList.length === 0 ? (
                    <tr><td colSpan={7} className="text-center py-10 text-gray-500">No commission records found. They are created from the Deals page.</td></tr>
                  ) : commissionsList.map(c => {
                    const st = getStatusInfo(c.status, 'commission');
                    const vatAmt = c.vatApplicable && c.vatAmount ? parseFloat(c.vatAmount) : (c.vatApplicable ? parseFloat(c.totalCommission || '0') * ((parseFloat(c.vatRate || '5')) / 100) : 0);
                    return (
                      <tr key={c.id} className="border-b border-gray-700/50 hover:bg-gray-700/30 transition-colors">
                        <td className="px-4 py-3 text-white">{getDealTitle(c.dealId)}</td>
                        <td className="px-4 py-3 text-white font-medium">{fmt(parseFloat(c.totalCommission || '0'))}</td>
                        <td className="px-4 py-3 text-gray-300 text-xs">
                          {c.companyShare ? <span className="block">Co: {c.companyShare}%</span> : null}
                          {c.agentShare ? <span className="block">Ag: {c.agentShare}%</span> : null}
                          {!c.companyShare && !c.agentShare ? '—' : null}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {c.vatApplicable
                            ? <span className="text-yellow-400">{fmt(vatAmt)} <span className="text-gray-500">({c.vatRate || 5}%)</span></span>
                            : <span className="text-gray-500">N/A</span>}
                        </td>
                        <td className="px-4 py-3 text-xs text-gray-300">
                          {c.coBrokerName
                            ? <span><span className="block font-medium text-white">{c.coBrokerName}</span>{c.coBrokerCompany && <span className="block text-gray-400">{c.coBrokerCompany}</span>}{c.coBrokerAmount && <span className="block text-amber-400">{fmt(parseFloat(c.coBrokerAmount))}</span>}</span>
                            : <span className="text-gray-500">—</span>}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`text-xs px-2 py-1 rounded-full font-medium ${st.color}`}>{st.label}</span>
                        </td>
                        <td className="px-4 py-3 text-gray-400">{c.expectedDate ? new Date(c.expectedDate).toLocaleDateString() : '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Expenses Tab */}
        {activeTab === 'expenses' && (
          <div className="border border-gray-700 rounded-xl overflow-hidden" style={{ backgroundColor: 'var(--card-bg-color)' }}>
            {expensesLoading ? (
              <div className="flex items-center justify-center h-40"><div className="loading-spinner h-8 w-8" /></div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-700">
                      <th className="text-left px-4 py-3 text-gray-400 font-medium">Title</th>
                      <th className="text-left px-4 py-3 text-gray-400 font-medium">Category</th>
                      <th className="text-left px-4 py-3 text-gray-400 font-medium">Amount</th>
                      <th className="text-left px-4 py-3 text-gray-400 font-medium">Status</th>
                      <th className="text-left px-4 py-3 text-gray-400 font-medium">Date</th>
                      {canManage && <th className="text-left px-4 py-3 text-gray-400 font-medium">Actions</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {expensesList.length === 0 ? (
                      <tr><td colSpan={canManage ? 6 : 5} className="text-center py-10 text-gray-500">No expenses yet. Click "Add Expense" to get started.</td></tr>
                    ) : expensesList.map(e => {
                      const cat = getCategoryInfo(e.category);
                      const st = getStatusInfo(e.status, 'expense');
                      return (
                        <tr key={e.id} className="border-b border-gray-700/50 hover:bg-gray-700/30 transition-colors">
                          <td className="px-4 py-3">
                            <div className="text-white font-medium">{e.title}</div>
                            {e.notes && <div className="text-xs text-gray-500 mt-0.5">{e.notes}</div>}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1.5">
                              <div className={`w-2 h-2 rounded-full ${cat.color}`} />
                              <span className="text-gray-300">{cat.label}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-white font-medium">{fmt(parseFloat(e.amount || '0'))}</td>
                          <td className="px-4 py-3">
                            <span className={`text-xs px-2 py-1 rounded-full font-medium ${st.color}`}>{st.label}</span>
                          </td>
                          <td className="px-4 py-3 text-gray-400">{new Date(e.date).toLocaleDateString()}</td>
                          {canManage && (
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-1">
                                <button onClick={() => openEdit(e)} className="p-1.5 hover:bg-gray-600 rounded transition-colors text-gray-400 hover:text-white">
                                  <PremiumIcon icon={Edit} variant="finance" className="h-3.5 w-3.5" />
                                </button>
                                <button onClick={() => { if (confirm('Delete this expense?')) deleteMutation.mutate(e.id); }} className="p-1.5 hover:bg-red-600/20 rounded transition-colors text-gray-400 hover:text-red-400">
                                  <PremiumIcon icon={Trash2} variant="finance" className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Expense Modal */}
      {showExpenseModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="w-full max-w-md rounded-xl border border-gray-700 shadow-2xl" style={{ backgroundColor: 'var(--card-bg-color)' }}>
            <div className="flex items-center justify-between p-5 border-b border-gray-700">
              <h2 className="text-base font-semibold text-white">{editingExpense ? 'Edit Expense' : 'Add Expense'}</h2>
              <button onClick={() => setShowExpenseModal(false)} className="p-1.5 hover:bg-gray-700 rounded-lg transition-colors">
                <PremiumIcon icon={X} variant="finance" className="h-4 w-4 text-gray-400" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1.5">Title *</label>
                <input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} required className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="e.g. Office Rent - May 2026" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-400 mb-1.5">Amount (AED) *</label>
                  <input type="number" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} required min="0" step="0.01" className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="0.00" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-400 mb-1.5">Date *</label>
                  <input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} required className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-400 mb-1.5">Category</label>
                  <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                    {EXPENSE_CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-400 mb-1.5">Status</label>
                  <select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })} className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                    {EXPENSE_STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1.5">Notes</label>
                <textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} rows={2} className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" placeholder="Optional notes..." />
              </div>
              <div className="flex gap-2 pt-1">
                <button type="submit" disabled={createMutation.isPending || updateMutation.isPending} className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-2 rounded-lg text-sm font-medium disabled:opacity-50 transition-colors">
                  {(createMutation.isPending || updateMutation.isPending) ? 'Saving...' : editingExpense ? 'Update Expense' : 'Add Expense'}
                </button>
                <button type="button" onClick={() => setShowExpenseModal(false)} className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg text-sm transition-colors">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Finance;
