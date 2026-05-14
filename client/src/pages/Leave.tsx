import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import { Calendar, Clock, CheckCircle, XCircle, Plus, X, Users, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import PremiumIcon from '../components/PremiumIcon';

const LEAVE_TYPES = [
  { value: 'vacation',    label: 'Annual Leave',   color: 'text-blue-400 bg-blue-400/10' },
  { value: 'sick',        label: 'Sick Leave',      color: 'text-red-400 bg-red-400/10' },
  { value: 'personal',    label: 'Personal Leave',  color: 'text-purple-400 bg-purple-400/10' },
  { value: 'bereavement', label: 'Bereavement',     color: 'text-gray-400 bg-gray-400/10' },
  { value: 'unpaid',      label: 'Unpaid Leave',    color: 'text-orange-400 bg-orange-400/10' },
  { value: 'other',       label: 'Other',           color: 'text-yellow-400 bg-yellow-400/10' },
];

const STATUS_STYLES: Record<string, string> = {
  pending:   'text-yellow-400 bg-yellow-400/10',
  approved:  'text-green-400 bg-green-400/10',
  rejected:  'text-red-400 bg-red-400/10',
  cancelled: 'text-gray-400 bg-gray-400/10',
};

interface LeaveRequest {
  id: string;
  userId: string;
  type: string;
  startDate: string;
  endDate: string;
  totalDays: string;
  reason?: string;
  status: string;
  rejectionReason?: string;
  createdAt: string;
}

const blankForm = { type: 'vacation', startDate: '', endDate: '', totalDays: '', reason: '' };

const Leave: React.FC = () => {
  const { token, user } = useAuth();
  const queryClient = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(blankForm);
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const role = user?.role || '';
  const isAdmin = ['Admin', 'Organization Owner'].includes(role);
  const isHR = role === 'HR Manager';
  // Admins approve Branch Managers, HR Managers, and other Admins
  // HR Managers approve Employees and Coordinators
  const canApproveFor = (requesterRole: string): boolean => {
    if (isAdmin) return true; // admins see all, server enforces no self-approval
    if (isHR) return !['Admin', 'Organization Owner', 'Branch Manager', 'HR Manager'].includes(requesterRole);
    return false;
  };
  const isManager = isAdmin || isHR;

  // Label shown in the submit modal: "Your request will be reviewed by…"
  const reviewerLabel = (() => {
    if (['Admin', 'Organization Owner', 'Branch Manager', 'HR Manager'].includes(role)) return 'an Admin';
    return 'the HR Manager';
  })();

  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

  const { data: requests = [], isLoading } = useQuery<LeaveRequest[]>({
    queryKey: ['/api/time-off-requests'],
    queryFn: () => fetch('/api/time-off-requests', { headers }).then(r => r.json()),
  });

  const { data: allUsers = [] } = useQuery<any[]>({
    queryKey: ['/api/users'],
    queryFn: () => fetch('/api/users', { headers }).then(r => r.json()),
    enabled: isManager,
  });

  const getUserName = (userId: string) => allUsers.find((u: any) => u.id === userId)?.name || 'Unknown';
  const getUserRole = (userId: string) => allUsers.find((u: any) => u.id === userId)?.role || '';

  const createMutation = useMutation({
    mutationFn: (data: any) => fetch('/api/time-off-requests', { method: 'POST', headers, body: JSON.stringify(data) }).then(r => r.json()),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['/api/time-off-requests'] }); toast.success('Leave request submitted'); setShowModal(false); setForm(blankForm); },
    onError: () => toast.error('Failed to submit leave request'),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status, rejectionReason }: any) =>
      fetch(`/api/time-off-requests/${id}/status`, { method: 'PUT', headers, body: JSON.stringify({ status, rejectionReason }) }).then(r => r.json()),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ['/api/time-off-requests'] });
      toast.success(vars.status === 'approved' ? 'Leave approved' : 'Leave rejected');
      setRejectId(null); setRejectReason('');
    },
    onError: () => toast.error('Failed to update request'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => fetch(`/api/time-off-requests/${id}`, { method: 'DELETE', headers }).then(r => r.json()),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['/api/time-off-requests'] }); toast.success('Request withdrawn'); },
    onError: () => toast.error('Failed to withdraw request'),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.startDate || !form.endDate) { toast.error('Start and end dates are required'); return; }
    const days = form.totalDays || String(Math.max(1, Math.ceil((new Date(form.endDate).getTime() - new Date(form.startDate).getTime()) / 86400000) + 1));
    createMutation.mutate({ ...form, totalDays: days });
  };

  const handleDateChange = (field: 'startDate' | 'endDate', value: string) => {
    const updated = { ...form, [field]: value };
    if (updated.startDate && updated.endDate) {
      const days = Math.max(1, Math.ceil((new Date(updated.endDate).getTime() - new Date(updated.startDate).getTime()) / 86400000) + 1);
      updated.totalDays = String(days);
    }
    setForm(updated);
  };

  const filtered = requests.filter(r => statusFilter === 'all' || r.status === statusFilter);

  const pendingCount = requests.filter(r => r.status === 'pending').length;
  const approvedCount = requests.filter(r => r.status === 'approved').length;
  const myRequests = requests.filter(r => r.userId === user?.id);
  const myDaysUsed = myRequests.filter(r => r.status === 'approved').reduce((s, r) => s + parseFloat(r.totalDays || '0'), 0);

  return (
    <div className="min-h-screen p-4">
      <div className="max-w-[1400px] mx-auto space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-white">Leave Management</h1>
            <p className="text-sm text-gray-400 mt-0.5">Submit and manage leave requests</p>
          </div>
          <button onClick={() => { setForm(blankForm); setShowModal(true); }}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors">
            <PremiumIcon icon={Plus} variant="teams" className="h-4 w-4" />
            Request Leave
          </button>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="border border-yellow-400/20 bg-yellow-400/5 rounded-xl p-4">
            <div className="flex items-center gap-2 mb-2">
              <PremiumIcon icon={Clock} variant="teams" className="h-4 w-4 text-yellow-400" />
              <span className="text-xs text-gray-400">Pending Review</span>
            </div>
            <div className="text-2xl font-bold text-yellow-400">{pendingCount}</div>
            <div className="text-xs text-gray-500 mt-1">{isManager ? 'awaiting your approval' : 'awaiting approval'}</div>
          </div>
          <div className="border border-green-400/20 bg-green-400/5 rounded-xl p-4">
            <div className="flex items-center gap-2 mb-2">
              <PremiumIcon icon={CheckCircle} variant="teams" className="h-4 w-4 text-green-400" />
              <span className="text-xs text-gray-400">Approved</span>
            </div>
            <div className="text-2xl font-bold text-green-400">{approvedCount}</div>
            <div className="text-xs text-gray-500 mt-1">this period</div>
          </div>
          <div className="border border-blue-400/20 bg-blue-400/5 rounded-xl p-4">
            <div className="flex items-center gap-2 mb-2">
              <PremiumIcon icon={Calendar} variant="teams" className="h-4 w-4 text-blue-400" />
              <span className="text-xs text-gray-400">My Days Used</span>
            </div>
            <div className="text-2xl font-bold text-blue-400">{myDaysUsed}</div>
            <div className="text-xs text-gray-500 mt-1">{myRequests.length} approved requests</div>
          </div>
          <div className="border border-gray-400/20 bg-gray-400/5 rounded-xl p-4">
            <div className="flex items-center gap-2 mb-2">
              <PremiumIcon icon={Users} variant="teams" className="h-4 w-4 text-gray-400" />
              <span className="text-xs text-gray-400">Total Requests</span>
            </div>
            <div className="text-2xl font-bold text-white">{requests.length}</div>
            <div className="text-xs text-gray-500 mt-1">all time</div>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex gap-1 border-b border-gray-700">
          {['all', 'pending', 'approved', 'rejected'].map(s => (
            <button key={s} onClick={() => setStatusFilter(s)}
              className={`px-4 py-2.5 text-sm font-medium capitalize transition-colors border-b-2 -mb-px ${statusFilter === s ? 'border-blue-500 text-white' : 'border-transparent text-gray-400 hover:text-gray-300'}`}>
              {s === 'all' ? `All (${requests.length})` : `${s.charAt(0).toUpperCase() + s.slice(1)} (${requests.filter(r => r.status === s).length})`}
            </button>
          ))}
        </div>

        {/* Requests Table */}
        <div className="border border-gray-700 rounded-xl overflow-hidden" style={{ backgroundColor: 'var(--card-bg-color)' }}>
          {isLoading ? (
            <div className="flex items-center justify-center h-40"><div className="loading-spinner h-8 w-8" /></div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-12">
              <PremiumIcon icon={Calendar} variant="teams" className="h-12 w-12 text-gray-600 mx-auto mb-3" />
              <p className="text-gray-400 text-sm">No leave requests found</p>
              <button onClick={() => setShowModal(true)} className="mt-3 text-blue-400 hover:text-blue-300 text-sm">+ Submit your first request</button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-700">
                    {isManager && <th className="text-left px-4 py-3 text-gray-400 font-medium">Employee</th>}
                    <th className="text-left px-4 py-3 text-gray-400 font-medium">Type</th>
                    <th className="text-left px-4 py-3 text-gray-400 font-medium">Duration</th>
                    <th className="text-left px-4 py-3 text-gray-400 font-medium">Days</th>
                    <th className="text-left px-4 py-3 text-gray-400 font-medium">Reason</th>
                    <th className="text-left px-4 py-3 text-gray-400 font-medium">Status</th>
                    <th className="text-left px-4 py-3 text-gray-400 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(r => {
                    const typeInfo = LEAVE_TYPES.find(t => t.value === r.type) || LEAVE_TYPES[0];
                    const isOwner = r.userId === user?.id;
                    return (
                      <tr key={r.id} className="border-b border-gray-700/50 hover:bg-gray-700/20 transition-colors">
                        {isManager && <td className="px-4 py-3 text-white">{getUserName(r.userId)}</td>}
                        <td className="px-4 py-3">
                          <span className={`text-xs px-2 py-1 rounded-full font-medium ${typeInfo.color}`}>{typeInfo.label}</span>
                        </td>
                        <td className="px-4 py-3 text-gray-300">
                          <div>{new Date(r.startDate).toLocaleDateString()}</div>
                          <div className="text-gray-500">to {new Date(r.endDate).toLocaleDateString()}</div>
                        </td>
                        <td className="px-4 py-3 text-white font-medium">{r.totalDays}d</td>
                        <td className="px-4 py-3 text-gray-400 max-w-40">
                          <span className="line-clamp-2">{r.reason || '—'}</span>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`text-xs px-2 py-1 rounded-full font-medium ${STATUS_STYLES[r.status] || STATUS_STYLES.pending}`}>
                            {r.status.charAt(0).toUpperCase() + r.status.slice(1)}
                          </span>
                          {r.rejectionReason && <div className="text-xs text-red-400 mt-1">{r.rejectionReason}</div>}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1">
                            {r.status === 'pending' && canApproveFor(getUserRole(r.userId)) && r.userId !== user?.id && (
                              <>
                                <button onClick={() => statusMutation.mutate({ id: r.id, status: 'approved' })}
                                  className="p-1.5 hover:bg-green-600/20 rounded transition-colors text-gray-400 hover:text-green-400" title="Approve">
                                  <PremiumIcon icon={CheckCircle} variant="teams" className="h-4 w-4" />
                                </button>
                                <button onClick={() => setRejectId(r.id)}
                                  className="p-1.5 hover:bg-red-600/20 rounded transition-colors text-gray-400 hover:text-red-400" title="Reject">
                                  <PremiumIcon icon={XCircle} variant="teams" className="h-4 w-4" />
                                </button>
                              </>
                            )}
                            {isOwner && r.status === 'pending' && (
                              <button onClick={() => { if (confirm('Withdraw this request?')) deleteMutation.mutate(r.id); }}
                                className="p-1.5 hover:bg-gray-600 rounded transition-colors text-gray-400 hover:text-white text-xs">
                                Withdraw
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
      </div>

      {/* Request Leave Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="w-full max-w-md rounded-xl border border-gray-700 shadow-2xl" style={{ backgroundColor: 'var(--card-bg-color)' }}>
            <div className="flex items-center justify-between p-5 border-b border-gray-700">
              <h2 className="text-base font-semibold text-white">Request Leave</h2>
              <button onClick={() => setShowModal(false)} className="p-1.5 hover:bg-gray-700 rounded-lg transition-colors">
                <PremiumIcon icon={X} variant="teams" className="h-4 w-4 text-gray-400" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1.5">Leave Type *</label>
                <select value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}
                  className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                  {LEAVE_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-400 mb-1.5">Start Date *</label>
                  <input type="date" value={form.startDate} onChange={e => handleDateChange('startDate', e.target.value)} required
                    className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-400 mb-1.5">End Date *</label>
                  <input type="date" value={form.endDate} onChange={e => handleDateChange('endDate', e.target.value)} required min={form.startDate}
                    className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
              </div>
              {form.totalDays && (
                <div className="bg-blue-600/10 border border-blue-600/20 rounded-lg px-3 py-2 text-sm text-blue-400">
                  {form.totalDays} working day{parseFloat(form.totalDays) !== 1 ? 's' : ''} requested
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1.5">Reason</label>
                <textarea value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })} rows={3}
                  className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                  placeholder="Brief reason for leave..." />
              </div>
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-gray-700/40 border border-gray-600/40">
                <AlertCircle className="h-3.5 w-3.5 text-gray-400 shrink-0" />
                <span className="text-xs text-gray-400">Your request will be sent to <span className="text-gray-300 font-medium">{reviewerLabel}</span> for approval.</span>
              </div>
              <div className="flex gap-2 pt-1">
                <button type="submit" disabled={createMutation.isPending}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-2 rounded-lg text-sm font-medium disabled:opacity-50 transition-colors">
                  {createMutation.isPending ? 'Submitting...' : 'Submit Request'}
                </button>
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg text-sm transition-colors">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reject Modal */}
      {rejectId && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="w-full max-w-sm rounded-xl border border-gray-700 shadow-2xl p-5" style={{ backgroundColor: 'var(--card-bg-color)' }}>
            <h3 className="text-base font-semibold text-white mb-3">Reject Request</h3>
            <textarea value={rejectReason} onChange={e => setRejectReason(e.target.value)} rows={3} placeholder="Reason for rejection (optional)..."
              className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-red-500 resize-none mb-4" />
            <div className="flex gap-2">
              <button onClick={() => statusMutation.mutate({ id: rejectId, status: 'rejected', rejectionReason: rejectReason })}
                className="flex-1 bg-red-600 hover:bg-red-700 text-white py-2 rounded-lg text-sm font-medium transition-colors">
                Confirm Reject
              </button>
              <button onClick={() => { setRejectId(null); setRejectReason(''); }} className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg text-sm transition-colors">Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Leave;
