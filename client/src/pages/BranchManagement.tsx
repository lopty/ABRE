import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Users, Building2, Edit, MoreHorizontal, ChevronDown, ChevronRight, Save, X, Palette, Briefcase } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useApiOptimized } from '../hooks/useApiOptimized';
import toast from 'react-hot-toast';
import PremiumIcon from '../components/PremiumIcon';

const INDUSTRY_OPTIONS = [
  { value: 'real_estate',  label: 'Real Estate',       emoji: '🏢' },
  { value: 'car_rental',   label: 'Car Rental',         emoji: '🚗' },
  { value: 'travel_tour',  label: 'Travel & Tourism',   emoji: '✈️' },
  { value: 'holding',      label: 'Holding / Investment', emoji: '💼' },
  { value: 'general',      label: 'General',            emoji: '🏬' },
];

const PRESET_COLORS = [
  '#2563eb', '#7c3aed', '#db2777', '#dc2626',
  '#ea580c', '#ca8a04', '#16a34a', '#0891b2',
  '#0f172a', '#374151',
];

interface Department {
  id: string;
  name: string;
  branchId: string;
  organizationId: string;
  createdAt: string;
  updatedAt: string;
}

interface Branch {
  id: string;
  name: string;
  organizationId: string;
  industry?: string;
  logo?: string;
  primaryColor?: string;
  createdAt: string;
  updatedAt: string;
}

const BranchManagement: React.FC = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [newDepartmentName, setNewDepartmentName] = useState('');
  const [isAddingDepartment, setIsAddingDepartment] = useState(false);
  const [expandedDepartments, setExpandedDepartments] = useState<Set<string>>(new Set());
  const [showBrandingPanel, setShowBrandingPanel] = useState(false);
  const [selectedIndustry, setSelectedIndustry] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [customColor, setCustomColor] = useState('');

  const { data: branches, loading: branchesLoading } = useApiOptimized<Branch[]>('/api/branches');
  const { data: departments, loading: departmentsLoading } = useApiOptimized<Department[]>('/api/departments');
  const { data: users, loading: usersLoading } = useApiOptimized<any[]>('/api/users');
  const { data: departmentTasks } = useApiOptimized<any[]>('/api/tasks');

  const userBranch = branches?.find(branch => branch.id === user?.branchId);
  const branchDepartments = departments?.filter(dept => dept.branchId === user?.branchId) || [];
  const branchUsers = users?.filter(u => u.branchId === user?.branchId && u.id !== user?.id) || [];

  const currentIndustry = INDUSTRY_OPTIONS.find(o => o.value === (userBranch?.industry || 'general'));

  const toggleDepartment = (departmentId: string) => {
    const newExpanded = new Set(expandedDepartments);
    if (newExpanded.has(departmentId)) {
      newExpanded.delete(departmentId);
    } else {
      newExpanded.add(departmentId);
    }
    setExpandedDepartments(newExpanded);
  };

  const getDepartmentUsers = (departmentId: string) => branchUsers.filter(u => u.departmentId === departmentId);
  const getDepartmentTasks = (departmentId: string) => departmentTasks?.filter((t: any) => t.departmentId === departmentId) || [];

  const openBrandingPanel = () => {
    setSelectedIndustry(userBranch?.industry || 'general');
    setSelectedColor(userBranch?.primaryColor || '#2563eb');
    setCustomColor(userBranch?.primaryColor || '#2563eb');
    setShowBrandingPanel(true);
  };

  const createDepartmentMutation = useMutation({
    mutationFn: async (departmentData: { name: string; branchId: string }) => {
      const response = await fetch('/api/departments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('token')}` },
        body: JSON.stringify(departmentData),
      });
      if (!response.ok) throw new Error('Failed to create department');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/departments'] });
      toast.success('Department created successfully');
      setIsAddingDepartment(false);
      setNewDepartmentName('');
    },
    onError: () => toast.error('Failed to create department'),
  });

  const updateBranchMutation = useMutation({
    mutationFn: async (updates: { industry?: string; primaryColor?: string }) => {
      const response = await fetch(`/api/branches/${user?.branchId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('token')}` },
        body: JSON.stringify(updates),
      });
      if (!response.ok) throw new Error('Failed to update branch');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/branches'] });
      toast.success('Branch settings saved');
      setShowBrandingPanel(false);
    },
    onError: () => toast.error('Failed to save branch settings'),
  });

  const handleSaveBranding = () => {
    updateBranchMutation.mutate({
      industry: selectedIndustry,
      primaryColor: customColor || selectedColor,
    });
  };

  const handleCreateDepartment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.branchId) return;
    createDepartmentMutation.mutate({ name: newDepartmentName, branchId: user.branchId });
  };

  if (branchesLoading || departmentsLoading || usersLoading) {
    return (
      <div className="p-6">
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-gray-300 rounded w-1/3"></div>
          <div className="h-32 bg-gray-300 rounded"></div>
        </div>
      </div>
    );
  }

  if (!userBranch) {
    return (
      <div className="p-6 text-center py-12">
        <h3 className="text-lg font-medium text-white mb-2">No branch found</h3>
        <p className="text-gray-400">You are not assigned to a branch.</p>
      </div>
    );
  }

  const accentColor = userBranch.primaryColor || '#2563eb';

  return (
    <div className="min-h-screen p-4">
      <div className="max-w-[1600px] mx-auto space-y-6">

        {/* Header */}
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-lg font-bold text-white">Branch Management</h1>
            <p className="text-gray-400 mt-1">{userBranch.name}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={openBrandingPanel}
              className="flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-600 text-gray-300 hover:bg-gray-700 transition-colors text-sm"
            >
              <PremiumIcon icon={Palette} variant="teams" className="h-4 w-4" />
              Branch Settings
            </button>
            <button
              onClick={() => setIsAddingDepartment(true)}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors text-sm"
            >
              <PremiumIcon icon={Plus} variant="teams" className="h-4 w-4" />
              Add Department
            </button>
          </div>
        </div>

        {/* Branch Settings Panel */}
        {showBrandingPanel && (
          <div className="border border-gray-700 rounded-xl p-6" style={{ backgroundColor: 'var(--card-bg-color)' }}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-base font-semibold text-white">Branch Settings</h2>
              <button onClick={() => setShowBrandingPanel(false)} className="p-1.5 hover:bg-gray-700 rounded-lg transition-colors">
                <PremiumIcon icon={X} variant="teams" className="h-4 w-4 text-gray-400" />
              </button>
            </div>

            {/* Industry Type */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-300 mb-3">
                <PremiumIcon icon={Briefcase} variant="teams" className="h-4 w-4 inline mr-1.5" />
                Industry Type
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {INDUSTRY_OPTIONS.map(opt => (
                  <button
                    key={opt.value}
                    onClick={() => setSelectedIndustry(opt.value)}
                    className={`flex items-center gap-2 p-3 rounded-lg border text-sm text-left transition-all ${
                      selectedIndustry === opt.value
                        ? 'border-blue-500 bg-blue-600/20 text-white'
                        : 'border-gray-600 text-gray-400 hover:border-gray-500 hover:text-gray-300'
                    }`}
                  >
                    <span className="text-lg">{opt.emoji}</span>
                    <span className="font-medium">{opt.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Brand Color */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-300 mb-3">
                <PremiumIcon icon={Palette} variant="teams" className="h-4 w-4 inline mr-1.5" />
                Brand Color
              </label>
              <div className="flex items-center gap-3 flex-wrap">
                {PRESET_COLORS.map(color => (
                  <button
                    key={color}
                    onClick={() => { setSelectedColor(color); setCustomColor(color); }}
                    className={`w-8 h-8 rounded-full border-2 transition-all ${
                      customColor === color ? 'border-white scale-110' : 'border-transparent hover:scale-105'
                    }`}
                    style={{ backgroundColor: color }}
                  />
                ))}
                <div className="flex items-center gap-2 ml-2">
                  <input
                    type="color"
                    value={customColor}
                    onChange={e => setCustomColor(e.target.value)}
                    className="w-8 h-8 rounded-full cursor-pointer border-2 border-gray-600"
                  />
                  <span className="text-xs text-gray-400">{customColor}</span>
                </div>
              </div>
              {/* Preview */}
              <div className="mt-3 flex items-center gap-3">
                <div className="w-5 h-5 rounded-full" style={{ backgroundColor: customColor }} />
                <span className="text-xs text-gray-400">Preview — this color will appear as your branch accent</span>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                onClick={handleSaveBranding}
                disabled={updateBranchMutation.isPending}
                className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white transition-colors disabled:opacity-50"
                style={{ backgroundColor: customColor || accentColor }}
              >
                <PremiumIcon icon={Save} variant="teams" className="h-4 w-4" />
                {updateBranchMutation.isPending ? 'Saving…' : 'Save Settings'}
              </button>
              <button
                onClick={() => setShowBrandingPanel(false)}
                className="px-4 py-2 rounded-lg text-sm text-gray-400 hover:bg-gray-700 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Branch Overview Card */}
        <div className="border border-gray-700 rounded-xl p-6" style={{ backgroundColor: 'var(--card-bg-color)' }}>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ backgroundColor: `${accentColor}20`, border: `1px solid ${accentColor}40` }}>
                <span className="text-xl">{currentIndustry?.emoji || '🏬'}</span>
              </div>
              <div>
                <h2 className="text-lg font-semibold text-white">{userBranch.name}</h2>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-xs px-2 py-0.5 rounded-full font-medium" style={{ backgroundColor: `${accentColor}20`, color: accentColor }}>
                    {currentIndustry?.label || 'General'}
                  </span>
                  <span className="text-sm text-gray-400">{branchDepartments.length} departments · {branchUsers.length} employees</span>
                </div>
              </div>
            </div>
            <button onClick={openBrandingPanel} className="p-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded-lg transition-colors">
              <PremiumIcon icon={Edit} variant="teams" className="h-4 w-4" />
            </button>
          </div>

          {/* Metrics Grid */}
          <div className="grid grid-cols-4 gap-4">
            {[
              { label: 'Total Tasks', value: departmentTasks?.filter((t: any) => branchDepartments.some(d => d.id === t.departmentId)).length || 0, color: 'blue' },
              { label: 'Completed',   value: departmentTasks?.filter((t: any) => t.status === 'completed' && branchDepartments.some(d => d.id === t.departmentId)).length || 0, color: 'green' },
              { label: 'Pending',     value: departmentTasks?.filter((t: any) => t.status === 'pending' && branchDepartments.some(d => d.id === t.departmentId)).length || 0, color: 'yellow' },
              { label: 'Overdue',     value: departmentTasks?.filter((t: any) => new Date(t.dueDate) < new Date() && t.status !== 'completed' && branchDepartments.some(d => d.id === t.departmentId)).length || 0, color: 'red' },
            ].map(m => (
              <div key={m.label} className={`bg-${m.color}-600/10 border border-${m.color}-600/20 rounded-lg p-4`}>
                <div className="flex items-center gap-2 mb-2">
                  <div className={`w-2 h-2 bg-${m.color}-500 rounded-full`}></div>
                  <span className="text-xs text-gray-400">{m.label}</span>
                </div>
                <div className="text-lg font-bold text-white">{m.value}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Departments Section */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">Departments</h2>
            <button onClick={() => setIsAddingDepartment(true)} className="text-blue-400 hover:text-blue-300 text-sm font-medium transition-colors">
              + Add Department
            </button>
          </div>

          {isAddingDepartment && (
            <div className="border border-gray-700 rounded-lg p-4" style={{ backgroundColor: 'var(--card-bg-color)' }}>
              <form onSubmit={handleCreateDepartment} className="space-y-3">
                <input
                  type="text"
                  value={newDepartmentName}
                  onChange={e => setNewDepartmentName(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Department name"
                  required
                  autoFocus
                />
                <div className="flex gap-2">
                  <button type="submit" disabled={createDepartmentMutation.isPending} className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg text-sm disabled:opacity-50 transition-colors">
                    {createDepartmentMutation.isPending ? 'Creating...' : 'Create'}
                  </button>
                  <button type="button" className="bg-gray-600 hover:bg-gray-700 text-white px-3 py-1.5 rounded-lg text-sm transition-colors" onClick={() => { setIsAddingDepartment(false); setNewDepartmentName(''); }}>
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          )}

          <div className="space-y-3">
            {branchDepartments.map(department => {
              const departmentUsers = getDepartmentUsers(department.id);
              const deptTasks = getDepartmentTasks(department.id);
              const coordinator = departmentUsers.find(u => u.role === 'Coordinator');
              const isExpanded = expandedDepartments.has(department.id);

              return (
                <div key={department.id} className="border border-gray-700 rounded-lg" style={{ backgroundColor: 'var(--card-bg-color)' }}>
                  <div className="flex items-center justify-between p-4 cursor-pointer hover:bg-gray-700/50 transition-colors" onClick={() => toggleDepartment(department.id)}>
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-purple-600/20 rounded-lg flex items-center justify-center">
                        <Users className="h-4 w-4 text-purple-400" />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-white">{department.name}</h3>
                        <p className="text-xs text-gray-400">{departmentUsers.length} members · {deptTasks.length} tasks</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {isExpanded ? <ChevronDown className="h-4 w-4 text-gray-400" /> : <ChevronRight className="h-4 w-4 text-gray-400" />}
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="p-4 pt-0 border-t border-gray-700">
                      <div className="grid grid-cols-3 gap-3 mb-4">
                        <div className="bg-blue-600/10 border border-blue-600/20 rounded-lg p-3">
                          <div className="text-xs text-gray-400">Total Tasks</div>
                          <div className="text-sm font-bold text-white">{deptTasks.length}</div>
                        </div>
                        <div className="bg-green-600/10 border border-green-600/20 rounded-lg p-3">
                          <div className="text-xs text-gray-400">Completed</div>
                          <div className="text-sm font-bold text-white">{deptTasks.filter((t: any) => t.status === 'completed').length}</div>
                        </div>
                        <div className="bg-purple-600/10 border border-purple-600/20 rounded-lg p-3">
                          <div className="text-xs text-gray-400">Members</div>
                          <div className="text-sm font-bold text-white">{departmentUsers.length}</div>
                        </div>
                      </div>

                      {coordinator && (
                        <div className="mb-4">
                          <div className="text-xs text-gray-400 mb-2">Coordinator</div>
                          <div className="flex items-center gap-2 p-2 bg-gray-700/50 rounded-lg">
                            <div className="w-6 h-6 bg-blue-600 rounded-full flex items-center justify-center text-xs text-white font-bold">{coordinator.name.charAt(0)}</div>
                            <span className="text-sm text-white">{coordinator.name}</span>
                            <span className="text-xs text-blue-400 bg-blue-600/20 px-2 py-0.5 rounded">{coordinator.role}</span>
                          </div>
                        </div>
                      )}

                      {departmentUsers.length > 0 && (
                        <div>
                          <div className="text-xs text-gray-400 mb-2">Team Members</div>
                          <div className="space-y-1">
                            {departmentUsers.map(member => (
                              <div key={member.id} className="flex items-center gap-2 p-2 bg-gray-700/30 rounded-lg">
                                <div className="w-6 h-6 bg-gray-600 rounded-full flex items-center justify-center text-xs text-white font-bold">{member.name.charAt(0)}</div>
                                <span className="text-sm text-white flex-1">{member.name}</span>
                                <span className="text-xs text-gray-300 bg-gray-700 px-2 py-0.5 rounded">{member.role}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {branchDepartments.length === 0 && !isAddingDepartment && (
            <div className="text-center py-8 bg-gray-800/30 border border-gray-700 rounded-lg">
              <div className="w-12 h-12 bg-gray-700 rounded-lg flex items-center justify-center mx-auto mb-3">
                <Users className="h-6 w-6 text-gray-400" />
              </div>
              <h3 className="text-sm font-medium text-white mb-1">No departments yet</h3>
              <p className="text-xs text-gray-400 mb-3">Create your first department to start organizing your branch.</p>
              <button onClick={() => setIsAddingDepartment(true)} className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg text-sm transition-colors">
                Add First Department
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default BranchManagement;
