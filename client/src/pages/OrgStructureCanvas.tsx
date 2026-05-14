import { useState } from 'react';
import { useApi } from '../hooks/useApi';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';
import {
  Building2,
  MapPin,
  Users,
  Laptop,
  Plus,
  X,
  Pencil,
  Check,
  Crown,
  Settings,
} from 'lucide-react';
import {
  DEPT_FUNCTIONS,
  DEPT_FUNCTION_LABELS,
  DEPT_FUNCTION_COLORS,
  type DeptFunction,
} from '@shared/schema';

interface Branch {
  id: string;
  name: string;
  location?: string;
  isActive?: boolean;
  industry?: string;
  logo?: string;
  website?: string;
  phone?: string;
  address?: string;
  primaryColor?: string;
}

interface Department {
  id: string;
  name: string;
  branchId: string;
  functions?: string[];
  coordinatorIds?: string[];
  memberCount?: number;
}

interface Organization {
  id: string;
  name: string;
  description?: string;
}

const authHeaders = () => ({
  'Content-Type': 'application/json',
  'Authorization': `Bearer ${localStorage.getItem('token')}`,
});

export default function OrgStructureCanvas() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { data: organization } = useApi<Organization>('/api/organization');
  const { data: branches } = useApi<Branch[]>('/api/branches');
  const { data: departments } = useApi<Department[]>('/api/departments');
  const { data: users } = useApi<any[]>('/api/users');

  const [showAddBranchModal, setShowAddBranchModal] = useState(false);
  const [showAddDeptModal, setShowAddDeptModal] = useState(false);
  const [showEditDeptModal, setShowEditDeptModal] = useState(false);
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);
  const [editingDept, setEditingDept] = useState<Department | null>(null);

  const [newBranchName, setNewBranchName] = useState('');
  const [newBranchIndustry, setNewBranchIndustry] = useState('real_estate');

  const [newDeptName, setNewDeptName] = useState('');
  const [newDeptFunctions, setNewDeptFunctions] = useState<DeptFunction[]>([]);
  const [newDeptCoordinatorIds, setNewDeptCoordinatorIds] = useState<string[]>([]);

  const [editDeptName, setEditDeptName] = useState('');
  const [editDeptFunctions, setEditDeptFunctions] = useState<DeptFunction[]>([]);
  const [editDeptCoordinatorIds, setEditDeptCoordinatorIds] = useState<string[]>([]);

  const [editingBranchId, setEditingBranchId] = useState<string | null>(null);
  const [editBranchName, setEditBranchName] = useState('');

  const [showBranchSettingsModal, setShowBranchSettingsModal] = useState(false);
  const [branchSettingsBranch, setBranchSettingsBranch] = useState<Branch | null>(null);
  const [branchSettingsForm, setBranchSettingsForm] = useState({ website: '', phone: '', address: '', logo: '', primaryColor: '' });

  const isAdmin = user?.role === 'Super Admin' || user?.role === 'Admin' || user?.role === 'Organization Owner';
  const isBranchManager = user?.role === 'Branch Manager';
  const isCoordinator = user?.role === 'Coordinator';

  const canAddBranches = isAdmin;
  const canAddDepartments = isAdmin || isBranchManager;
  const canRenameBranches = isAdmin || isBranchManager;

  // ── Mutations ──────────────────────────────────────────────────

  const createBranchMutation = useMutation({
    mutationFn: async ({ name, industry }: { name: string; industry: string }) => {
      const r = await fetch('/api/branches', { method: 'POST', headers: authHeaders(), body: JSON.stringify({ name, industry }) });
      if (!r.ok) throw new Error('Failed to create branch');
      return r.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/branches'] });
      toast.success('Branch created');
      setShowAddBranchModal(false);
      setNewBranchName('');
      setNewBranchIndustry('real_estate');
    },
    onError: () => toast.error('Failed to create branch'),
  });

  const createDepartmentMutation = useMutation({
    mutationFn: async (payload: { name: string; branchId: string; functions: string[]; coordinatorIds: string[] }) => {
      const r = await fetch('/api/departments', { method: 'POST', headers: authHeaders(), body: JSON.stringify(payload) });
      if (!r.ok) throw new Error('Failed to create department');
      return r.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/departments'] });
      toast.success('Department created');
      setShowAddDeptModal(false);
      resetAddDeptForm();
    },
    onError: () => toast.error('Failed to create department'),
  });

  const updateDepartmentMutation = useMutation({
    mutationFn: async ({ id, ...payload }: { id: string; name: string; functions: string[]; coordinatorIds: string[] }) => {
      const r = await fetch(`/api/departments/${id}`, { method: 'PUT', headers: authHeaders(), body: JSON.stringify(payload) });
      if (!r.ok) throw new Error('Failed to update department');
      return r.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/departments'] });
      toast.success('Department updated');
      setShowEditDeptModal(false);
      setEditingDept(null);
    },
    onError: () => toast.error('Failed to update department'),
  });

  const renameBranchMutation = useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      const r = await fetch(`/api/branches/${id}`, { method: 'PUT', headers: authHeaders(), body: JSON.stringify({ name }) });
      if (!r.ok) throw new Error('Failed to rename branch');
      return r.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/branches'] });
      toast.success('Branch renamed');
      setEditingBranchId(null);
      setEditBranchName('');
    },
    onError: () => toast.error('Failed to rename branch'),
  });

  const updateBranchSettingsMutation = useMutation({
    mutationFn: async ({ id, ...data }: { id: string; website?: string; phone?: string; address?: string; logo?: string; primaryColor?: string }) => {
      const r = await fetch(`/api/branches/${id}`, { method: 'PUT', headers: authHeaders(), body: JSON.stringify(data) });
      if (!r.ok) throw new Error('Failed to update branch settings');
      return r.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/branches'] });
      toast.success('Branch branding saved');
      setShowBranchSettingsModal(false);
      setBranchSettingsBranch(null);
    },
    onError: () => toast.error('Failed to save branch branding'),
  });

  // ── Helpers ────────────────────────────────────────────────────

  const resetAddDeptForm = () => {
    setNewDeptName('');
    setNewDeptFunctions([]);
    setNewDeptCoordinatorIds([]);
    setSelectedBranchId(null);
  };

  const toggleFunction = (fn: DeptFunction, current: DeptFunction[], set: (v: DeptFunction[]) => void) => {
    set(current.includes(fn) ? current.filter(f => f !== fn) : [...current, fn]);
  };

  const toggleCoordinator = (uid: string, current: string[], set: (v: string[]) => void) => {
    set(current.includes(uid) ? current.filter(id => id !== uid) : [...current, uid]);
  };

  const handleAddBranch = (e: React.FormEvent) => {
    e.preventDefault();
    if (newBranchName.trim()) createBranchMutation.mutate({ name: newBranchName.trim(), industry: newBranchIndustry });
  };

  const handleAddDepartment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDeptName.trim() || !selectedBranchId) return;
    if (newDeptFunctions.length === 0) { toast.error('Please select at least one function'); return; }
    createDepartmentMutation.mutate({
      name: newDeptName.trim(),
      branchId: selectedBranchId,
      functions: newDeptFunctions,
      coordinatorIds: newDeptCoordinatorIds,
    });
  };

  const handleEditDepartment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDept || !editDeptName.trim()) return;
    if (editDeptFunctions.length === 0) { toast.error('Please select at least one function'); return; }
    updateDepartmentMutation.mutate({
      id: editingDept.id,
      name: editDeptName.trim(),
      functions: editDeptFunctions,
      coordinatorIds: editDeptCoordinatorIds,
    });
  };

  const openEditDept = (dept: Department) => {
    setEditingDept(dept);
    setEditDeptName(dept.name);
    setEditDeptFunctions((dept.functions ?? []) as DeptFunction[]);
    setEditDeptCoordinatorIds(dept.coordinatorIds ?? []);
    setShowEditDeptModal(true);
  };

  const openAddDeptModal = (branchId: string | null) => {
    resetAddDeptForm();
    setSelectedBranchId(branchId);
    setShowAddDeptModal(true);
  };

  const openBranchSettings = (branch: Branch) => {
    setBranchSettingsBranch(branch);
    setBranchSettingsForm({
      website: branch.website || '',
      phone: branch.phone || '',
      address: branch.address || '',
      logo: branch.logo || '',
      primaryColor: branch.primaryColor || '',
    });
    setShowBranchSettingsModal(true);
  };

  // ── Data ───────────────────────────────────────────────────────

  const allBranches = Array.isArray(branches) ? branches : [];
  const allDepartments = Array.isArray(departments) ? departments : [];
  const safeUsers = Array.isArray(users) ? users : [];

  const safeBranches = isBranchManager && user?.branchId
    ? allBranches.filter(b => b.id === user.branchId)
    : allBranches;

  const safeDepartments = isCoordinator && user?.departmentId
    ? allDepartments.filter(d => d.id === user.departmentId)
    : isBranchManager && user?.branchId
      ? allDepartments.filter(d => d.branchId === user.branchId)
      : allDepartments;

  const getHqDepartments = () =>
    safeDepartments.filter(d => !d.branchId);

  const getDepartmentsForBranch = (branchId: string) =>
    safeDepartments.filter(d => d.branchId === branchId);

  const getUsersInDepartment = (departmentId: string) =>
    safeUsers.filter(u => u.departmentId === departmentId).length;

  const getBranchIcon = (index: number) => {
    const icons = [MapPin, Laptop, Users];
    const Icon = icons[index % icons.length];
    return <Icon size={16} className="text-[hsl(var(--primary))]" />;
  };

  const canEditBranch = (branchId: string) => {
    if (isAdmin) return true;
    if (isBranchManager && user?.branchId === branchId) return true;
    return false;
  };

  const canEditDept = (dept: Department) => {
    if (isAdmin) return true;
    if (isBranchManager && user?.branchId === dept.branchId) return true;
    return false;
  };

  // ── Sub-components ─────────────────────────────────────────────

  const FunctionBadges = ({ fns }: { fns?: string[] }) => {
    if (!fns || fns.length === 0) return null;
    return (
      <div className="flex flex-wrap gap-1 justify-center mt-1.5">
        {(fns as DeptFunction[]).map(fn => (
          <span key={fn} style={{ backgroundColor: `${DEPT_FUNCTION_COLORS[fn]}22`, color: DEPT_FUNCTION_COLORS[fn], border: `1px solid ${DEPT_FUNCTION_COLORS[fn]}55` }}
            className="px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide">
            {DEPT_FUNCTION_LABELS[fn]}
          </span>
        ))}
      </div>
    );
  };

  const FunctionPicker = ({
    selected, onToggle,
  }: { selected: DeptFunction[]; onToggle: (fn: DeptFunction) => void }) => (
    <div className="flex flex-wrap gap-2">
      {DEPT_FUNCTIONS.map(fn => {
        const active = selected.includes(fn);
        return (
          <button key={fn} type="button" onClick={() => onToggle(fn)}
            style={{
              border: active ? `2px solid ${DEPT_FUNCTION_COLORS[fn]}` : '2px solid hsl(var(--border))',
              backgroundColor: active ? `${DEPT_FUNCTION_COLORS[fn]}18` : 'transparent',
              color: active ? DEPT_FUNCTION_COLORS[fn] : 'hsl(var(--text-sub))',
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all cursor-pointer">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: active ? DEPT_FUNCTION_COLORS[fn] : 'hsl(var(--text-sub))' }} />
            {DEPT_FUNCTION_LABELS[fn]}
          </button>
        );
      })}
    </div>
  );

  const CoordinatorPicker = ({
    branchId, selected, onToggle,
  }: { branchId: string | null; selected: string[]; onToggle: (uid: string) => void }) => {
    const eligible = safeUsers.filter(u =>
      ['Admin', 'Branch Manager', 'Coordinator', 'Finance Manager', 'HR Manager'].includes(u.role) &&
      (branchId ? u.branchId === branchId || u.role === 'Admin' : true)
    );
    if (eligible.length === 0) return <p className="text-xs text-[hsl(var(--text-sub))]">No eligible users found</p>;
    return (
      <div className="max-h-36 overflow-y-auto flex flex-col gap-1">
        {eligible.map(u => {
          const active = selected.includes(u.id);
          return (
            <button key={u.id} type="button" onClick={() => onToggle(u.id)}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-left transition-all cursor-pointer ${active ? 'bg-[hsl(var(--primary)/0.15)] border border-[hsl(var(--primary))]' : 'border border-transparent hover:bg-[hsl(var(--surface-hover))]'}`}>
              <div className="w-6 h-6 rounded-full bg-[hsl(var(--surface-hover))] flex items-center justify-center text-[10px] font-bold text-[hsl(var(--text-main))] flex-shrink-0">
                {u.name?.charAt(0).toUpperCase()}
              </div>
              <span className="text-[hsl(var(--text-main))] truncate">{u.name}</span>
              <span className="text-[10px] text-[hsl(var(--text-sub))] ml-auto flex-shrink-0">{u.role}</span>
              {active && <Crown size={12} className="text-[hsl(var(--primary))] flex-shrink-0" />}
            </button>
          );
        })}
      </div>
    );
  };

  const DeptModal = ({
    title, name, onNameChange, fns, onFnToggle, coordinators, onCoordinatorToggle,
    branchId, onSubmit, onClose, isPending, submitLabel,
  }: {
    title: string; name: string; onNameChange: (v: string) => void;
    fns: DeptFunction[]; onFnToggle: (fn: DeptFunction) => void;
    coordinators: string[]; onCoordinatorToggle: (uid: string) => void;
    branchId: string | null; onSubmit: (e: React.FormEvent) => void;
    onClose: () => void; isPending: boolean; submitLabel: string;
  }) => {
    const branchName = safeBranches.find(b => b.id === branchId)?.name;
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={onClose}>
        <div className="bg-[hsl(var(--surface))] dark:bg-[#1A1B1E] border border-[hsl(var(--border))] rounded-xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-lg font-semibold text-[hsl(var(--text-main))]">{title}</h3>
            <button onClick={onClose} className="text-[hsl(var(--text-sub))] hover:text-[hsl(var(--text-main))]"><X size={20} /></button>
          </div>

          <form onSubmit={onSubmit} className="space-y-5">
            {/* Name */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[hsl(var(--text-sub))] mb-1.5">Department Name</label>
              <input type="text" value={name} onChange={e => onNameChange(e.target.value)}
                placeholder="e.g. Human Resources, Sales Team"
                className="w-full px-4 py-2.5 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-[hsl(var(--text-main))] placeholder:text-[hsl(var(--text-sub))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary))]"
                autoFocus required />
              {branchId === null
                ? <p className="text-xs text-amber-400 mt-1 font-medium">🏢 Company-Wide — this department oversees all branches</p>
                : branchName && <p className="text-xs text-[hsl(var(--text-sub))] mt-1">Adding to: <strong>{branchName}</strong></p>
              }
            </div>

            {/* Functions */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[hsl(var(--text-sub))] mb-2">
                Department Functions <span className="text-red-400">*</span>
              </label>
              <p className="text-xs text-[hsl(var(--text-sub))] mb-2">What does this department handle? This determines what data they can access.</p>
              <FunctionPicker selected={fns} onToggle={onFnToggle} />
              {fns.length > 0 && (
                <div className="mt-2 p-3 rounded-lg bg-[hsl(var(--surface-hover))] text-xs text-[hsl(var(--text-sub))]">
                  <strong className="text-[hsl(var(--text-main))]">Access granted:</strong>{' '}
                  {fns.map(fn => ({
                    sales: 'CRM, Leads, Deals, Inventory',
                    finance: 'Commissions, Finance, Reports',
                    hr: 'Team Members, Org Structure, Leave',
                    operations: 'Tasks, Calendar, Workboard',
                  }[fn])).join(' · ')}
                </div>
              )}
            </div>

            {/* Coordinators */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[hsl(var(--text-sub))] mb-2">
                Department Coordinators
              </label>
              <p className="text-xs text-[hsl(var(--text-sub))] mb-2">
                Coordinators have full access to this department's functions. Multiple coordinators allowed.
              </p>
              <CoordinatorPicker branchId={branchId} selected={coordinators} onToggle={onCoordinatorToggle} />
              {coordinators.length > 0 && (
                <p className="text-xs text-[hsl(var(--primary))] mt-1.5">
                  {coordinators.length} coordinator{coordinators.length !== 1 ? 's' : ''} selected
                </p>
              )}
            </div>

            <div className="flex gap-3 pt-2">
              <button type="button" onClick={onClose}
                className="flex-1 px-4 py-2 border border-[hsl(var(--border))] rounded-lg text-[hsl(var(--text-main))] hover:bg-[hsl(var(--surface-hover))] transition-colors">
                Cancel
              </button>
              <button type="submit" disabled={isPending}
                className="flex-1 px-4 py-2 bg-[hsl(var(--primary))] text-white rounded-lg hover:opacity-90 disabled:opacity-50 transition-opacity">
                {isPending ? 'Saving…' : submitLabel}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  };

  // ── Render ─────────────────────────────────────────────────────

  return (
    <div className="min-h-full bg-[hsl(var(--background))] p-6">
      {/* Header */}
      <div className="mb-8 flex justify-between items-start">
        <div>
          <h1 className="text-2xl font-semibold text-[hsl(var(--text-main))]">
            {isCoordinator ? 'Department Structure' : isBranchManager ? 'Branch Structure' : 'Organization Structure'}
          </h1>
          <p className="text-sm text-[hsl(var(--text-sub))] mt-1">
            {isCoordinator ? 'View your department hierarchy' : isBranchManager ? 'Manage your branch hierarchy' : 'View and manage your organization hierarchy'}
          </p>
        </div>
        {canAddBranches && (
          <button onClick={() => setShowAddBranchModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-[hsl(var(--primary))] text-white rounded-lg text-sm font-medium hover:opacity-90 transition-opacity">
            <Plus size={16} /> Add Branch
          </button>
        )}
      </div>

      {/* Org Chart */}
      <div className="flex flex-col items-center">
        {/* HQ Card + HQ Departments */}
        <div className="flex flex-col items-center">
          <div className="bg-[hsl(var(--surface))] dark:bg-[#1A1B1E] border border-[hsl(var(--border))] rounded-xl p-6 min-w-[280px] text-center shadow-sm">
            <div className="w-12 h-12 mx-auto mb-3 bg-[hsl(var(--surface-hover))] dark:bg-[#2C2E33] rounded-xl flex items-center justify-center">
              <Building2 size={24} className="text-[hsl(var(--primary))]" />
            </div>
            <h2 className="text-lg font-semibold text-[hsl(var(--text-main))]">{organization?.name || 'Headquarters'}</h2>
            <p className="text-sm text-[hsl(var(--text-sub))] mt-1">{organization?.description || 'Global Operations'}</p>
            {canAddBranches && (
              <div className="mt-3">
                <button
                  onClick={() => openAddDeptModal(null)}
                  className="inline-flex items-center gap-1 px-3 py-1 text-xs font-medium bg-amber-500/20 text-amber-400 rounded-full hover:bg-amber-500/30 transition-colors border border-amber-500/30"
                >
                  <Plus size={12} /> Company Dept
                </button>
              </div>
            )}
          </div>

          {/* HQ-level departments (company-wide) */}
          {getHqDepartments().length > 0 && (
            <>
              <div className="w-px h-4 bg-[hsl(var(--border))]" />
              <div className="flex flex-col gap-2 mb-2">
                {getHqDepartments().map(dept => {
                  const coordinatorUsers = safeUsers.filter(u => (dept.coordinatorIds ?? []).includes(u.id));
                  return (
                    <div key={dept.id}
                      className="bg-[hsl(var(--surface))] dark:bg-[#1A1B1E] border border-amber-500/30 rounded-lg px-4 py-3 min-w-[220px] text-center group">
                      <div className="flex items-center justify-center gap-1">
                        <span className="text-sm font-medium text-[hsl(var(--text-main))]">{dept.name}</span>
                        <span className="ml-1 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-amber-500/20 text-amber-400">Company-Wide</span>
                        <span className="text-xs text-[hsl(var(--text-sub))] ml-1">({getUsersInDepartment(dept.id)})</span>
                        {canAddBranches && (
                          <button onClick={() => openEditDept(dept)}
                            className="p-0.5 text-[hsl(var(--text-sub))] opacity-0 group-hover:opacity-100 hover:text-[hsl(var(--text-main))] transition-all ml-1" title="Edit department">
                            <Pencil size={11} />
                          </button>
                        )}
                      </div>
                      <FunctionBadges fns={dept.functions} />
                      {coordinatorUsers.length > 0 && (
                        <div className="flex items-center justify-center gap-1 mt-1.5 flex-wrap">
                          <Crown size={10} className="text-amber-400" />
                          <span className="text-[10px] text-[hsl(var(--text-sub))]">
                            {coordinatorUsers.map(u => u.name?.split(' ')[0]).join(', ')}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        <div className="w-px h-8 bg-[hsl(var(--border))]" />

        <div className="relative w-full max-w-5xl">
          <div className="absolute left-1/2 -translate-x-1/2 top-0 w-[calc(100%-80px)] h-px bg-[hsl(var(--border))]" />
        </div>

        {/* Branches */}
        <div className="flex flex-wrap justify-center gap-8 mt-8">
          {safeBranches.length > 0 ? safeBranches.map((branch, index) => {
            const branchDepts = getDepartmentsForBranch(branch.id);
            return (
              <div key={branch.id} className="flex flex-col items-center">
                <div className="w-px h-4 bg-[hsl(var(--border))] -mt-4" />

                {/* Branch Card */}
                <div className="bg-[hsl(var(--surface))] dark:bg-[#1A1B1E] border border-[hsl(var(--border))] rounded-xl p-5 min-w-[220px] text-center shadow-sm">
                  <div className="flex items-center justify-center gap-2 mb-2">
                    {getBranchIcon(index)}
                    {editingBranchId === branch.id ? (
                      <div className="flex items-center gap-1">
                        <input type="text" value={editBranchName}
                          onChange={e => setEditBranchName(e.target.value)}
                          onKeyDown={e => {
                            if (e.key === 'Enter') renameBranchMutation.mutate({ id: editingBranchId!, name: editBranchName.trim() });
                            if (e.key === 'Escape') { setEditingBranchId(null); setEditBranchName(''); }
                          }}
                          className="px-2 py-1 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded text-sm text-[hsl(var(--text-main))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary))] w-[140px]"
                          autoFocus />
                        <button onClick={() => renameBranchMutation.mutate({ id: editingBranchId!, name: editBranchName.trim() })}
                          className="p-1 text-green-400 hover:text-green-300"><Check size={14} /></button>
                        <button onClick={() => { setEditingBranchId(null); setEditBranchName(''); }}
                          className="p-1 text-[hsl(var(--text-sub))] hover:text-[hsl(var(--text-main))]"><X size={14} /></button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 group">
                        <h3 className="font-medium text-[hsl(var(--text-main))]">{branch.name}</h3>
                        {canRenameBranches && canEditBranch(branch.id) && (
                          <button onClick={() => { setEditingBranchId(branch.id); setEditBranchName(branch.name); }}
                            className="p-0.5 text-[hsl(var(--text-sub))] opacity-0 group-hover:opacity-100 hover:text-[hsl(var(--text-main))] transition-all" title="Rename branch">
                            <Pencil size={12} />
                          </button>
                        )}
                        {isAdmin && (
                          <button onClick={() => openBranchSettings(branch)}
                            className="p-0.5 text-[hsl(var(--text-sub))] opacity-0 group-hover:opacity-100 hover:text-[hsl(var(--primary))] transition-all" title="Branch branding settings">
                            <Settings size={12} />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center justify-center gap-2 flex-wrap">
                    {branch.isActive !== false && (
                      <span className="inline-block px-2 py-0.5 text-xs font-medium bg-green-500/20 text-green-500 rounded-full">Active</span>
                    )}
                    {canAddDepartments && (isAdmin || (isBranchManager && branch.id === user?.branchId)) && (
                      <button onClick={e => { e.stopPropagation(); openAddDeptModal(branch.id); }}
                        className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium bg-purple-500/20 text-purple-400 rounded-full hover:bg-purple-500/30 transition-colors">
                        <Plus size={12} /> Dept
                      </button>
                    )}
                  </div>
                </div>

                {/* Departments under branch */}
                {branchDepts.length > 0 && (
                  <>
                    <div className="w-px h-6 bg-[hsl(var(--border))]" />
                    <div className="flex flex-col gap-2">
                      {branchDepts.map(dept => {
                        const coordinatorUsers = safeUsers.filter(u => (dept.coordinatorIds ?? []).includes(u.id));
                        return (
                          <div key={dept.id}
                            className="bg-[hsl(var(--surface))] dark:bg-[#1A1B1E] border border-[hsl(var(--border))] rounded-lg px-4 py-3 min-w-[200px] text-center group">
                            <div className="flex items-center justify-center gap-1">
                              <span className="text-sm font-medium text-[hsl(var(--text-main))]">{dept.name}</span>
                              <span className="text-xs text-[hsl(var(--text-sub))] ml-1">({getUsersInDepartment(dept.id)})</span>
                              {canEditDept(dept) && (
                                <button onClick={() => openEditDept(dept)}
                                  className="p-0.5 text-[hsl(var(--text-sub))] opacity-0 group-hover:opacity-100 hover:text-[hsl(var(--text-main))] transition-all ml-1" title="Edit department">
                                  <Pencil size={11} />
                                </button>
                              )}
                            </div>

                            {/* Function badges */}
                            <FunctionBadges fns={dept.functions} />

                            {/* Coordinator names */}
                            {coordinatorUsers.length > 0 && (
                              <div className="flex items-center justify-center gap-1 mt-1.5 flex-wrap">
                                <Crown size={10} className="text-amber-400" />
                                <span className="text-[10px] text-[hsl(var(--text-sub))]">
                                  {coordinatorUsers.map(u => u.name?.split(' ')[0]).join(', ')}
                                </span>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            );
          }) : (
            <div className="text-center text-[hsl(var(--text-sub))] py-8">
              <Building2 size={48} className="mx-auto mb-4 opacity-30" />
              <p className="text-sm">No branches found</p>
              {canAddBranches && (
                <button onClick={() => setShowAddBranchModal(true)}
                  className="mt-4 flex items-center gap-2 px-4 py-2 bg-[hsl(var(--primary))] text-white rounded-lg mx-auto text-sm hover:opacity-90 transition-opacity">
                  <Plus size={16} /> Add Branch
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="mt-12 grid grid-cols-2 md:grid-cols-4 gap-4 max-w-4xl mx-auto">
        {[
          { label: 'Branches', value: safeBranches.length, color: 'text-[hsl(var(--text-main))]' },
          { label: 'Departments', value: safeDepartments.length, color: 'text-[hsl(var(--text-main))]' },
          { label: 'Team Members', value: safeUsers.length, color: 'text-[hsl(var(--text-main))]' },
          { label: 'Active Branches', value: safeBranches.filter(b => b.isActive !== false).length, color: 'text-green-500' },
        ].map(stat => (
          <div key={stat.label} className="bg-[hsl(var(--surface))] dark:bg-[#1A1B1E] border border-[hsl(var(--border))] rounded-xl p-4">
            <div className={`text-2xl font-bold ${stat.color}`}>{stat.value}</div>
            <div className="text-sm text-[hsl(var(--text-sub))]">{stat.label}</div>
          </div>
        ))}
      </div>

      {/* Add Branch Modal */}
      {showAddBranchModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowAddBranchModal(false)}>
          <div className="bg-[hsl(var(--surface))] dark:bg-[#1A1B1E] border border-[hsl(var(--border))] rounded-xl p-6 w-full max-w-md mx-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-[hsl(var(--text-main))]">Add New Branch</h3>
              <button onClick={() => setShowAddBranchModal(false)} className="text-[hsl(var(--text-sub))] hover:text-[hsl(var(--text-main))]"><X size={20} /></button>
            </div>
            <form onSubmit={handleAddBranch} className="space-y-3">
              <input type="text" value={newBranchName} onChange={e => setNewBranchName(e.target.value)}
                placeholder="Branch name (e.g., Dubai Real Estate Office)"
                className="w-full px-4 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-[hsl(var(--text-main))] placeholder:text-[hsl(var(--text-sub))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary))]"
                autoFocus required />
              <div>
                <label className="block text-xs font-semibold text-[hsl(var(--text-sub))] uppercase tracking-wider mb-1.5">Industry</label>
                <select value={newBranchIndustry} onChange={e => setNewBranchIndustry(e.target.value)}
                  className="w-full px-4 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-[hsl(var(--text-main))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary))]">
                  <option value="real_estate">Real Estate</option>
                  <option value="car_rental">Car Rental</option>
                  <option value="travel_tour">Travel &amp; Tourism</option>
                  <option value="holding">Holding</option>
                  <option value="general">General</option>
                </select>
                <p className="text-xs text-[hsl(var(--text-sub))] mt-1">Sets which deal pipeline this branch uses</p>
              </div>
              <div className="flex gap-3 pt-1">
                <button type="button" onClick={() => setShowAddBranchModal(false)}
                  className="flex-1 px-4 py-2 border border-[hsl(var(--border))] rounded-lg text-[hsl(var(--text-main))] hover:bg-[hsl(var(--surface-hover))] transition-colors">Cancel</button>
                <button type="submit" disabled={createBranchMutation.isPending}
                  className="flex-1 px-4 py-2 bg-[hsl(var(--primary))] text-white rounded-lg hover:opacity-90 disabled:opacity-50 transition-opacity">
                  {createBranchMutation.isPending ? 'Creating…' : 'Create Branch'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Department Modal */}
      {showAddDeptModal && (
        <DeptModal
          title="Add New Department"
          name={newDeptName} onNameChange={setNewDeptName}
          fns={newDeptFunctions} onFnToggle={fn => toggleFunction(fn, newDeptFunctions, setNewDeptFunctions)}
          coordinators={newDeptCoordinatorIds} onCoordinatorToggle={uid => toggleCoordinator(uid, newDeptCoordinatorIds, setNewDeptCoordinatorIds)}
          branchId={selectedBranchId}
          onSubmit={handleAddDepartment} onClose={() => { setShowAddDeptModal(false); resetAddDeptForm(); }}
          isPending={createDepartmentMutation.isPending} submitLabel="Create Department"
        />
      )}

      {/* Edit Department Modal */}
      {showEditDeptModal && editingDept && (
        <DeptModal
          title={`Edit Department — ${editingDept.name}`}
          name={editDeptName} onNameChange={setEditDeptName}
          fns={editDeptFunctions} onFnToggle={fn => toggleFunction(fn, editDeptFunctions, setEditDeptFunctions)}
          coordinators={editDeptCoordinatorIds} onCoordinatorToggle={uid => toggleCoordinator(uid, editDeptCoordinatorIds, setEditDeptCoordinatorIds)}
          branchId={editingDept.branchId}
          onSubmit={handleEditDepartment} onClose={() => { setShowEditDeptModal(false); setEditingDept(null); }}
          isPending={updateDepartmentMutation.isPending} submitLabel="Save Changes"
        />
      )}

      {/* Branch Branding Settings Modal */}
      {showBranchSettingsModal && branchSettingsBranch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-[hsl(var(--surface))] dark:bg-[#1A1B1E] rounded-xl border border-[hsl(var(--border))] p-6 w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="text-lg font-semibold text-[hsl(var(--text-main))]">Branch Branding</h3>
                <p className="text-xs text-[hsl(var(--text-sub))] mt-0.5">{branchSettingsBranch.name} — used on invoices &amp; quotations</p>
              </div>
              <button onClick={() => { setShowBranchSettingsModal(false); setBranchSettingsBranch(null); }}
                className="text-[hsl(var(--text-sub))] hover:text-[hsl(var(--text-main))]"><X size={20} /></button>
            </div>
            <form onSubmit={e => {
              e.preventDefault();
              updateBranchSettingsMutation.mutate({ id: branchSettingsBranch.id, ...branchSettingsForm });
            }} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[hsl(var(--text-sub))] uppercase tracking-wider mb-1.5">Website</label>
                <input type="url" value={branchSettingsForm.website}
                  onChange={e => setBranchSettingsForm(f => ({ ...f, website: e.target.value }))}
                  placeholder="https://www.example.com"
                  className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--text-main))] placeholder:text-[hsl(var(--text-sub))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary))]" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[hsl(var(--text-sub))] uppercase tracking-wider mb-1.5">Phone</label>
                <input type="text" value={branchSettingsForm.phone}
                  onChange={e => setBranchSettingsForm(f => ({ ...f, phone: e.target.value }))}
                  placeholder="+971 4 123 4567"
                  className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--text-main))] placeholder:text-[hsl(var(--text-sub))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary))]" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[hsl(var(--text-sub))] uppercase tracking-wider mb-1.5">Address</label>
                <textarea value={branchSettingsForm.address}
                  onChange={e => setBranchSettingsForm(f => ({ ...f, address: e.target.value }))}
                  placeholder="Office address shown on documents"
                  rows={2}
                  className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--text-main))] placeholder:text-[hsl(var(--text-sub))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary))] resize-none" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[hsl(var(--text-sub))] uppercase tracking-wider mb-1.5">Logo URL</label>
                <input type="url" value={branchSettingsForm.logo}
                  onChange={e => setBranchSettingsForm(f => ({ ...f, logo: e.target.value }))}
                  placeholder="https://cdn.example.com/logo.png"
                  className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--text-main))] placeholder:text-[hsl(var(--text-sub))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary))]" />
                {branchSettingsForm.logo && (
                  <img src={branchSettingsForm.logo} alt="Logo preview"
                    className="mt-2 h-10 object-contain rounded border border-[hsl(var(--border))]"
                    onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold text-[hsl(var(--text-sub))] uppercase tracking-wider mb-1.5">Brand Colour</label>
                <div className="flex items-center gap-3">
                  <input type="color" value={branchSettingsForm.primaryColor || '#6366f1'}
                    onChange={e => setBranchSettingsForm(f => ({ ...f, primaryColor: e.target.value }))}
                    className="h-9 w-14 rounded cursor-pointer border border-[hsl(var(--border))] bg-transparent" />
                  <input type="text" value={branchSettingsForm.primaryColor}
                    onChange={e => setBranchSettingsForm(f => ({ ...f, primaryColor: e.target.value }))}
                    placeholder="#6366f1"
                    className="flex-1 px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--text-main))] placeholder:text-[hsl(var(--text-sub))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary))]" />
                </div>
              </div>
              <div className="flex gap-3 pt-1">
                <button type="button" onClick={() => { setShowBranchSettingsModal(false); setBranchSettingsBranch(null); }}
                  className="flex-1 px-4 py-2 border border-[hsl(var(--border))] rounded-lg text-[hsl(var(--text-main))] hover:bg-[hsl(var(--surface-hover))] transition-colors text-sm">Cancel</button>
                <button type="submit" disabled={updateBranchSettingsMutation.isPending}
                  className="flex-1 px-4 py-2 bg-[hsl(var(--primary))] text-white rounded-lg hover:opacity-90 disabled:opacity-50 transition-opacity text-sm">
                  {updateBranchSettingsMutation.isPending ? 'Saving…' : 'Save Branding'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
