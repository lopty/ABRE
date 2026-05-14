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
  ChevronDown,
  ChevronRight,
  Plus,
  X,
  Pencil,
  Check
} from 'lucide-react';

interface Branch {
  id: string;
  name: string;
  location?: string;
  isActive?: boolean;
}

interface Department {
  id: string;
  name: string;
  branchId: string;
  memberCount?: number;
}

interface Organization {
  id: string;
  name: string;
  description?: string;
}

export default function OrgStructureCanvas() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { data: organization } = useApi<Organization>('/api/organization');
  const { data: branches } = useApi<Branch[]>('/api/branches');
  const { data: departments } = useApi<Department[]>('/api/departments');
  const { data: users } = useApi<any[]>('/api/users');
  
  const [showAddBranchModal, setShowAddBranchModal] = useState(false);
  const [showAddDeptModal, setShowAddDeptModal] = useState(false);
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);
  const [newBranchName, setNewBranchName] = useState('');
  const [newBranchIndustry, setNewBranchIndustry] = useState('real_estate');
  const [newDeptName, setNewDeptName] = useState('');
  const [editingBranchId, setEditingBranchId] = useState<string | null>(null);
  const [editBranchName, setEditBranchName] = useState('');
  const [editingDeptId, setEditingDeptId] = useState<string | null>(null);
  const [editDeptName, setEditDeptName] = useState('');
  
  const isAdmin = user?.role === 'Super Admin' || user?.role === 'Admin' || user?.role === 'Organization Owner';
  const isBranchManager = user?.role === 'Branch Manager';
  const isCoordinator = user?.role === 'Coordinator';
  
  const canAddBranches = isAdmin;
  const canAddDepartments = isAdmin || isBranchManager;
  const canRenameBranches = isAdmin || isBranchManager;
  const canRenameDepartments = isAdmin || isBranchManager;
  
  const createBranchMutation = useMutation({
    mutationFn: async ({ name, industry }: { name: string; industry: string }) => {
      const response = await fetch('/api/branches', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({ name, industry }),
      });
      if (!response.ok) throw new Error('Failed to create branch');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/branches'] });
      toast.success('Branch created successfully');
      setShowAddBranchModal(false);
      setNewBranchName('');
      setNewBranchIndustry('real_estate');
    },
    onError: () => {
      toast.error('Failed to create branch');
    },
  });
  
  const createDepartmentMutation = useMutation({
    mutationFn: async ({ name, branchId }: { name: string; branchId: string }) => {
      const response = await fetch('/api/departments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({ name, branchId }),
      });
      if (!response.ok) throw new Error('Failed to create department');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/departments'] });
      toast.success('Department created successfully');
      setShowAddDeptModal(false);
      setNewDeptName('');
      setSelectedBranchId(null);
    },
    onError: () => {
      toast.error('Failed to create department');
    },
  });

  const renameBranchMutation = useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      const response = await fetch(`/api/branches/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({ name }),
      });
      if (!response.ok) throw new Error('Failed to rename branch');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/branches'] });
      toast.success('Branch renamed successfully');
      setEditingBranchId(null);
      setEditBranchName('');
    },
    onError: () => {
      toast.error('Failed to rename branch');
    },
  });

  const renameDeptMutation = useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      const response = await fetch(`/api/departments/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({ name }),
      });
      if (!response.ok) throw new Error('Failed to rename department');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/departments'] });
      toast.success('Department renamed successfully');
      setEditingDeptId(null);
      setEditDeptName('');
    },
    onError: () => {
      toast.error('Failed to rename department');
    },
  });
  
  const handleAddBranch = (e: React.FormEvent) => {
    e.preventDefault();
    if (newBranchName.trim()) {
      createBranchMutation.mutate({ name: newBranchName.trim(), industry: newBranchIndustry });
    }
  };
  
  const handleAddDepartment = (e: React.FormEvent) => {
    e.preventDefault();
    if (newDeptName.trim() && selectedBranchId) {
      createDepartmentMutation.mutate({ name: newDeptName.trim(), branchId: selectedBranchId });
    }
  };

  const startEditBranch = (branch: Branch) => {
    setEditingBranchId(branch.id);
    setEditBranchName(branch.name);
  };

  const handleRenameBranch = () => {
    if (editBranchName.trim() && editingBranchId) {
      renameBranchMutation.mutate({ id: editingBranchId, name: editBranchName.trim() });
    }
  };

  const startEditDept = (dept: Department) => {
    setEditingDeptId(dept.id);
    setEditDeptName(dept.name);
  };

  const handleRenameDept = () => {
    if (editDeptName.trim() && editingDeptId) {
      renameDeptMutation.mutate({ id: editingDeptId, name: editDeptName.trim() });
    }
  };
  
  const openAddDeptModal = (branchId: string) => {
    setSelectedBranchId(branchId);
    setShowAddDeptModal(true);
  };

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

  const getDepartmentsForBranch = (branchId: string) => {
    return safeDepartments.filter(dept => dept.branchId === branchId);
  };

  const getUsersInDepartment = (departmentId: string) => {
    return safeUsers.filter(user => user.departmentId === departmentId).length;
  };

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

  return (
    <div className="min-h-full bg-[hsl(var(--background))] p-6">
      {/* Header */}
      <div className="mb-8 flex justify-between items-start">
        <div>
          <h1 className="text-2xl font-semibold text-[hsl(var(--text-main))]">
            {isCoordinator ? 'Department Structure' : isBranchManager ? 'Branch Structure' : 'Organization Structure'}
          </h1>
          <p className="text-sm text-[hsl(var(--text-sub))] mt-1">
            {isCoordinator ? 'View your department hierarchy' : isBranchManager ? 'View and manage your branch hierarchy' : 'View and manage your organization hierarchy'}
          </p>
        </div>
        {canAddBranches && (
          <button
            onClick={() => setShowAddBranchModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-[hsl(var(--primary))] text-white rounded-lg text-sm font-medium hover:opacity-90 transition-opacity"
          >
            <Plus size={16} />
            Add Branch
          </button>
        )}
      </div>

      {/* Org Chart Container */}
      <div className="flex flex-col items-center">
        {/* Headquarters Card */}
        <div className="bg-[hsl(var(--surface))] dark:bg-[#1A1B1E] border border-[hsl(var(--border))] rounded-xl p-6 min-w-[280px] text-center shadow-sm">
          <div className="w-12 h-12 mx-auto mb-3 bg-[hsl(var(--surface-hover))] dark:bg-[#2C2E33] rounded-xl flex items-center justify-center">
            <Building2 size={24} className="text-[hsl(var(--primary))]" />
          </div>
          <h2 className="text-lg font-semibold text-[hsl(var(--text-main))]">
            {organization?.name || 'Headquarters'}
          </h2>
          <p className="text-sm text-[hsl(var(--text-sub))] mt-1">
            {organization?.description || 'Global Operations'}
          </p>
        </div>

        {/* Connector Line */}
        <div className="w-px h-8 bg-[hsl(var(--border))]"></div>

        {/* Horizontal Connector */}
        <div className="relative w-full max-w-4xl">
          <div className="absolute left-1/2 -translate-x-1/2 top-0 w-[calc(100%-80px)] h-px bg-[hsl(var(--border))]"></div>
        </div>

        {/* Branches Row */}
        <div className="flex flex-wrap justify-center gap-8 mt-8">
          {safeBranches.length > 0 ? safeBranches.map((branch, index) => {
            const branchDepts = getDepartmentsForBranch(branch.id);
            
            return (
              <div key={branch.id} className="flex flex-col items-center">
                {/* Vertical connector from horizontal line */}
                <div className="w-px h-4 bg-[hsl(var(--border))] -mt-4"></div>
                
                {/* Branch Card */}
                <div className="bg-[hsl(var(--surface))] dark:bg-[#1A1B1E] border border-[hsl(var(--border))] rounded-xl p-5 min-w-[220px] text-center shadow-sm">
                  <div className="flex items-center justify-center gap-2 mb-2">
                    {getBranchIcon(index)}
                    {editingBranchId === branch.id ? (
                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          value={editBranchName}
                          onChange={(e) => setEditBranchName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleRenameBranch();
                            if (e.key === 'Escape') { setEditingBranchId(null); setEditBranchName(''); }
                          }}
                          className="px-2 py-1 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded text-sm text-[hsl(var(--text-main))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary))] w-[140px]"
                          autoFocus
                        />
                        <button
                          onClick={handleRenameBranch}
                          disabled={renameBranchMutation.isPending}
                          className="p-1 text-green-400 hover:text-green-300 transition-colors"
                        >
                          <Check size={14} />
                        </button>
                        <button
                          onClick={() => { setEditingBranchId(null); setEditBranchName(''); }}
                          className="p-1 text-[hsl(var(--text-sub))] hover:text-[hsl(var(--text-main))] transition-colors"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 group">
                        <h3 className="font-medium text-[hsl(var(--text-main))]">{branch.name}</h3>
                        {canEditBranch(branch.id) && (
                          <button
                            onClick={() => startEditBranch(branch)}
                            className="p-0.5 text-[hsl(var(--text-sub))] opacity-0 group-hover:opacity-100 hover:text-[hsl(var(--text-main))] transition-all"
                            title="Rename branch"
                          >
                            <Pencil size={12} />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center justify-center gap-2">
                    {branch.isActive !== false && (
                      <span className="inline-block px-2 py-0.5 text-xs font-medium bg-green-500/20 text-green-500 rounded-full">
                        Active
                      </span>
                    )}
                    {canAddDepartments && (isAdmin || (isBranchManager && branch.id === user?.branchId)) && (
                      <button
                        onClick={(e) => { e.stopPropagation(); openAddDeptModal(branch.id); }}
                        className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium bg-purple-500/20 text-purple-400 rounded-full hover:bg-purple-500/30 transition-colors"
                      >
                        <Plus size={12} />
                        Dept
                      </button>
                    )}
                  </div>
                </div>

                {/* Connector to departments */}
                {branchDepts.length > 0 && (
                  <>
                    <div className="w-px h-6 bg-[hsl(var(--border))]"></div>
                    
                    {/* Departments */}
                    <div className="flex flex-col gap-2">
                      {branchDepts.map((dept) => (
                        <div 
                          key={dept.id} 
                          className="bg-[hsl(var(--surface))] dark:bg-[#1A1B1E] border border-[hsl(var(--border))] rounded-lg px-4 py-2.5 min-w-[180px] text-center group"
                        >
                          {editingDeptId === dept.id ? (
                            <div className="flex items-center gap-1 justify-center">
                              <input
                                type="text"
                                value={editDeptName}
                                onChange={(e) => setEditDeptName(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleRenameDept();
                                  if (e.key === 'Escape') { setEditingDeptId(null); setEditDeptName(''); }
                                }}
                                className="px-2 py-0.5 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded text-sm text-[hsl(var(--text-main))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary))] w-[120px]"
                                autoFocus
                              />
                              <button
                                onClick={handleRenameDept}
                                disabled={renameDeptMutation.isPending}
                                className="p-0.5 text-green-400 hover:text-green-300 transition-colors"
                              >
                                <Check size={12} />
                              </button>
                              <button
                                onClick={() => { setEditingDeptId(null); setEditDeptName(''); }}
                                className="p-0.5 text-[hsl(var(--text-sub))] hover:text-[hsl(var(--text-main))] transition-colors"
                              >
                                <X size={12} />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center justify-center gap-1">
                              <span className="text-sm text-[hsl(var(--text-main))]">{dept.name}</span>
                              <span className="text-xs text-[hsl(var(--text-sub))] ml-1">
                                ({getUsersInDepartment(dept.id)})
                              </span>
                              {canEditDept(dept) && (
                                <button
                                  onClick={() => startEditDept(dept)}
                                  className="p-0.5 text-[hsl(var(--text-sub))] opacity-0 group-hover:opacity-100 hover:text-[hsl(var(--text-main))] transition-all ml-1"
                                  title="Rename department"
                                >
                                  <Pencil size={11} />
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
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
                <button 
                  onClick={() => setShowAddBranchModal(true)}
                  className="mt-4 flex items-center gap-2 px-4 py-2 bg-[hsl(var(--primary))] text-white rounded-lg mx-auto text-sm hover:opacity-90 transition-opacity"
                >
                  <Plus size={16} />
                  Add Branch
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Stats Section */}
      <div className="mt-12 grid grid-cols-1 md:grid-cols-4 gap-4 max-w-4xl mx-auto">
        <div className="bg-[hsl(var(--surface))] dark:bg-[#1A1B1E] border border-[hsl(var(--border))] rounded-xl p-4">
          <div className="text-2xl font-bold text-[hsl(var(--text-main))]">{safeBranches.length}</div>
          <div className="text-sm text-[hsl(var(--text-sub))]">Branches</div>
        </div>
        <div className="bg-[hsl(var(--surface))] dark:bg-[#1A1B1E] border border-[hsl(var(--border))] rounded-xl p-4">
          <div className="text-2xl font-bold text-[hsl(var(--text-main))]">{safeDepartments.length}</div>
          <div className="text-sm text-[hsl(var(--text-sub))]">Departments</div>
        </div>
        <div className="bg-[hsl(var(--surface))] dark:bg-[#1A1B1E] border border-[hsl(var(--border))] rounded-xl p-4">
          <div className="text-2xl font-bold text-[hsl(var(--text-main))]">{safeUsers.length}</div>
          <div className="text-sm text-[hsl(var(--text-sub))]">Team Members</div>
        </div>
        <div className="bg-[hsl(var(--surface))] dark:bg-[#1A1B1E] border border-[hsl(var(--border))] rounded-xl p-4">
          <div className="text-2xl font-bold text-green-500">{safeBranches.filter(b => b.isActive !== false).length}</div>
          <div className="text-sm text-[hsl(var(--text-sub))]">Active Branches</div>
        </div>
      </div>
      
      {/* Add Branch Modal */}
      {showAddBranchModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowAddBranchModal(false)}>
          <div className="bg-[hsl(var(--surface))] dark:bg-[#1A1B1E] border border-[hsl(var(--border))] rounded-xl p-6 w-full max-w-md mx-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-[hsl(var(--text-main))]">Add New Branch</h3>
              <button onClick={() => setShowAddBranchModal(false)} className="text-[hsl(var(--text-sub))] hover:text-[hsl(var(--text-main))]">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleAddBranch}>
              <div className="space-y-3">
                <input
                  type="text"
                  value={newBranchName}
                  onChange={(e) => setNewBranchName(e.target.value)}
                  placeholder="Branch name (e.g., Dubai Real Estate Office)"
                  className="w-full px-4 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-[hsl(var(--text-main))] placeholder:text-[hsl(var(--text-sub))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary))]"
                  autoFocus
                  required
                />
                <div>
                  <label className="block text-xs font-semibold text-[hsl(var(--text-sub))] uppercase tracking-wider mb-1.5">Industry</label>
                  <select
                    value={newBranchIndustry}
                    onChange={(e) => setNewBranchIndustry(e.target.value)}
                    className="w-full px-4 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-[hsl(var(--text-main))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary))]"
                  >
                    <option value="real_estate">Real Estate</option>
                    <option value="car_rental">Car Rental</option>
                    <option value="travel_tour">Travel &amp; Tourism</option>
                    <option value="holding">Holding</option>
                    <option value="general">General</option>
                  </select>
                  <p className="text-xs text-[hsl(var(--text-sub))] mt-1">Sets which deal pipeline this branch uses</p>
                </div>
              </div>
              <div className="flex gap-3 mt-4">
                <button
                  type="button"
                  onClick={() => setShowAddBranchModal(false)}
                  className="flex-1 px-4 py-2 border border-[hsl(var(--border))] rounded-lg text-[hsl(var(--text-main))] hover:bg-[hsl(var(--surface-hover))] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createBranchMutation.isPending}
                  className="flex-1 px-4 py-2 bg-[hsl(var(--primary))] text-white rounded-lg hover:opacity-90 disabled:opacity-50 transition-opacity"
                >
                  {createBranchMutation.isPending ? 'Creating...' : 'Create Branch'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      
      {/* Add Department Modal */}
      {showAddDeptModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowAddDeptModal(false)}>
          <div className="bg-[hsl(var(--surface))] dark:bg-[#1A1B1E] border border-[hsl(var(--border))] rounded-xl p-6 w-full max-w-md mx-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-[hsl(var(--text-main))]">Add New Department</h3>
              <button onClick={() => setShowAddDeptModal(false)} className="text-[hsl(var(--text-sub))] hover:text-[hsl(var(--text-main))]">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleAddDepartment}>
              <input
                type="text"
                value={newDeptName}
                onChange={(e) => setNewDeptName(e.target.value)}
                placeholder="Department name (e.g., Sales, Engineering)"
                className="w-full px-4 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-[hsl(var(--text-main))] placeholder:text-[hsl(var(--text-sub))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary))]"
                autoFocus
                required
              />
              <p className="text-xs text-[hsl(var(--text-sub))] mt-2">
                Adding to: {safeBranches.find(b => b.id === selectedBranchId)?.name || 'Unknown Branch'}
              </p>
              <div className="flex gap-3 mt-4">
                <button
                  type="button"
                  onClick={() => setShowAddDeptModal(false)}
                  className="flex-1 px-4 py-2 border border-[hsl(var(--border))] rounded-lg text-[hsl(var(--text-main))] hover:bg-[hsl(var(--surface-hover))] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createDepartmentMutation.isPending}
                  className="flex-1 px-4 py-2 bg-[hsl(var(--primary))] text-white rounded-lg hover:opacity-90 disabled:opacity-50 transition-opacity"
                >
                  {createDepartmentMutation.isPending ? 'Creating...' : 'Create Department'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
