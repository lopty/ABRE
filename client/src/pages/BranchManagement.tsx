import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Users, Building2, Edit, MoreHorizontal, ChevronDown, ChevronRight } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useApiOptimized } from '../hooks/useApiOptimized';
import toast from 'react-hot-toast';
import PremiumIcon from '../components/PremiumIcon';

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
  createdAt: string;
  updatedAt: string;
}

const BranchManagement: React.FC = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [newDepartmentName, setNewDepartmentName] = useState('');
  const [isAddingDepartment, setIsAddingDepartment] = useState(false);
  const [expandedDepartments, setExpandedDepartments] = useState<Set<string>>(new Set());

  const { data: branches, loading: branchesLoading } = useApiOptimized<Branch[]>('/api/branches');
  const { data: departments, loading: departmentsLoading } = useApiOptimized<Department[]>('/api/departments');
  const { data: users, loading: usersLoading } = useApiOptimized<any[]>('/api/users');
  const { data: departmentTasks } = useApiOptimized<any[]>('/api/tasks');

  // Filter to show only the branch manager's branch
  const userBranch = branches?.find(branch => branch.id === user?.branchId);
  const branchDepartments = departments?.filter(dept => dept.branchId === user?.branchId) || [];
  const branchUsers = users?.filter(u => u.branchId === user?.branchId && u.id !== user?.id) || [];

  const toggleDepartment = (departmentId: string) => {
    const newExpanded = new Set(expandedDepartments);
    if (newExpanded.has(departmentId)) {
      newExpanded.delete(departmentId);
    } else {
      newExpanded.add(departmentId);
    }
    setExpandedDepartments(newExpanded);
  };

  const getDepartmentUsers = (departmentId: string) => {
    return branchUsers.filter(u => u.departmentId === departmentId);
  };

  const getDepartmentTasks = (departmentId: string) => {
    return departmentTasks?.filter(t => t.departmentId === departmentId) || [];
  };

  const createDepartmentMutation = useMutation({
    mutationFn: async (departmentData: { name: string; branchId: string }) => {
      const response = await fetch('/api/departments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify(departmentData),
      });

      if (!response.ok) {
        throw new Error('Failed to create department');
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/departments'] });
      toast.success('Department created successfully');
      setIsAddingDepartment(false);
      setNewDepartmentName('');
    },
    onError: () => {
      toast.error('Failed to create department');
    },
  });

  const handleCreateDepartment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.branchId) return;
    
    createDepartmentMutation.mutate({
      name: newDepartmentName,
      branchId: user.branchId,
    });
  };

  if (branchesLoading || departmentsLoading || usersLoading) {
    return (
      <div className="p-6">
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-gray-300 rounded w-1/3"></div>
          <div className="h-32 bg-gray-300 rounded"></div>
          <div className="space-y-3">
            <div className="h-16 bg-gray-300 rounded"></div>
            <div className="h-16 bg-gray-300 rounded"></div>
          </div>
        </div>
      </div>
    );
  }

  if (!userBranch) {
    return (
      <div className="p-6">
        <div className="text-center py-12">
          <h3 className="text-lg font-medium text-white mb-2">No branch found</h3>
          <p className="text-gray-400">You are not assigned to a branch or the branch data is not available.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-4">
      <div className="max-w-[1600px] mx-auto space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-lg font-bold text-white">Branch Management</h1>
          <p className="text-gray-400 mt-1">{userBranch.name}</p>
        </div>
        <button
          onClick={() => setIsAddingDepartment(true)}
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
        >
          <PremiumIcon icon={Plus} variant="teams" className="h-4 w-4" />
          Add Department
        </button>
      </div>

      {/* Branch Overview Card */}
      <div className="border border-gray-700 rounded-lg p-6 mb-6" style={{ backgroundColor: 'var(--card-bg-color)' }}>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-blue-600/20 rounded-lg flex items-center justify-center">
              <PremiumIcon icon={Building2} variant="teams" className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">{userBranch.name}</h2>
              <p className="text-sm text-gray-400">{branchDepartments.length} departments • {branchUsers.length} employees</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button className="p-2 text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors">
              <PremiumIcon icon={Edit} variant="teams" className="h-4 w-4" />
            </button>
            <button className="p-2 text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors">
              <PremiumIcon icon={MoreHorizontal} variant="teams" className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-4 gap-4">
          <div className="bg-blue-600/10 border border-blue-600/20 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-2 h-2 bg-blue-500 dark:bg-blue-400 rounded-full"></div>
              <span className="text-xs text-gray-400">Total Tasks</span>
            </div>
            <div className="text-lg font-bold text-white">
              {departmentTasks?.filter((t: any) => 
                branchDepartments.some(d => d.id === t.departmentId)
              ).length || 0}
            </div>
          </div>
          <div className="bg-green-600/10 border border-green-600/20 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-2 h-2 bg-green-500 dark:bg-green-400 rounded-full"></div>
              <span className="text-xs text-gray-400">Completed</span>
            </div>
            <div className="text-lg font-bold text-white">
              {departmentTasks?.filter((t: any) => 
                t.status === 'completed' && branchDepartments.some(d => d.id === t.departmentId)
              ).length || 0}
            </div>
          </div>
          <div className="bg-yellow-600/10 border border-yellow-600/20 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-2 h-2 bg-yellow-500 dark:bg-yellow-400 rounded-full"></div>
              <span className="text-xs text-gray-400">Pending</span>
            </div>
            <div className="text-lg font-bold text-white">
              {departmentTasks?.filter((t: any) => 
                t.status === 'pending' && branchDepartments.some(d => d.id === t.departmentId)
              ).length || 0}
            </div>
          </div>
          <div className="bg-red-600/10 border border-red-600/20 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-2 h-2 bg-red-500 dark:bg-red-400 rounded-full"></div>
              <span className="text-xs text-gray-400">Overdue</span>
            </div>
            <div className="text-lg font-bold text-white">
              {departmentTasks?.filter((t: any) => 
                new Date(t.dueDate) < new Date() && t.status !== 'completed' && 
                branchDepartments.some(d => d.id === t.departmentId)
              ).length || 0}
            </div>
          </div>
        </div>
      </div>

      {/* Departments Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">Departments</h2>
          <button
            onClick={() => setIsAddingDepartment(true)}
            className="text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 text-sm font-medium transition-colors"
          >
            + Add Department
          </button>
        </div>

        {/* Add Department Form */}
        {isAddingDepartment && (
          <div className="border border-gray-700 rounded-lg p-4" style={{ backgroundColor: 'var(--card-bg-color)' }}>
            <form onSubmit={handleCreateDepartment} className="space-y-3">
              <input
                type="text"
                value={newDepartmentName}
                onChange={(e) => setNewDepartmentName(e.target.value)}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="Department name"
                required
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={createDepartmentMutation.isPending}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg text-sm disabled:opacity-50 transition-colors"
                >
                  {createDepartmentMutation.isPending ? 'Creating...' : 'Create'}
                </button>
                <button
                  type="button"
                  className="bg-gray-500 dark:bg-gray-600 hover:bg-gray-600 dark:hover:bg-gray-700 text-white px-3 py-1.5 rounded-lg text-sm transition-colors"
                  onClick={() => {
                    setIsAddingDepartment(false);
                    setNewDepartmentName('');
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Modern Department Cards */}
        <div className="space-y-3">
          {branchDepartments.map((department) => {
            const departmentUsers = getDepartmentUsers(department.id);
            const deptTasks = getDepartmentTasks(department.id);
            const coordinator = departmentUsers.find(u => u.role === 'Coordinator');
            const isExpanded = expandedDepartments.has(department.id);
            
            return (
              <div key={department.id} className="border border-gray-700 rounded-lg" style={{ backgroundColor: 'var(--card-bg-color)' }}>
                <div 
                  className="flex items-center justify-between p-4 cursor-pointer hover:bg-gray-700/50 transition-colors"
                  onClick={() => toggleDepartment(department.id)}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-purple-100 dark:bg-purple-600/20 rounded-lg flex items-center justify-center">
                      <Users className="h-4 w-4 text-purple-400" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-white">{department.name}</h3>
                      <p className="text-xs text-gray-400">
                        {departmentUsers.length} members • {deptTasks.length} tasks
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex gap-1">
                      <div className="w-2 h-2 bg-green-500 dark:bg-green-400 rounded-full"></div>
                      <div className="w-2 h-2 bg-yellow-500 dark:bg-yellow-400 rounded-full"></div>
                      <div className="w-2 h-2 bg-red-500 dark:bg-red-400 rounded-full"></div>
                    </div>
                    {isExpanded ? (
                      <ChevronDown className="h-4 w-4 text-gray-500 dark:text-gray-400" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-gray-500 dark:text-gray-400" />
                    )}
                  </div>
                </div>

                {isExpanded && (
                  <div className="p-4 pt-0 border-t border-gray-700">
                    {/* Department Stats */}
                    <div className="grid grid-cols-3 gap-3 mb-4">
                      <div className="bg-blue-600/10 border border-blue-600/20 rounded-lg p-3">
                        <div className="text-xs text-gray-400">Total Tasks</div>
                        <div className="text-sm font-bold text-white">{deptTasks.length}</div>
                      </div>
                      <div className="bg-green-600/10 border border-green-600/20 rounded-lg p-3">
                        <div className="text-xs text-gray-400">Completed</div>
                        <div className="text-sm font-bold text-white">
                          {deptTasks.filter(t => t.status === 'completed').length}
                        </div>
                      </div>
                      <div className="bg-purple-600/10 border border-purple-200 dark:border-purple-600/20 rounded-lg p-3">
                        <div className="text-xs text-gray-400">Members</div>
                        <div className="text-sm font-bold text-white">{departmentUsers.length}</div>
                      </div>
                    </div>

                    {/* Coordinator */}
                    {coordinator && (
                      <div className="mb-4">
                        <div className="text-xs text-gray-400 mb-2">Coordinator</div>
                        <div className="flex items-center gap-2 p-2 bg-gray-700/50 rounded-lg">
                          <div className="w-6 h-6 bg-blue-600 rounded-full flex items-center justify-center text-xs text-white font-bold">
                            {coordinator.name.charAt(0)}
                          </div>
                          <span className="text-sm text-white">{coordinator.name}</span>
                          <span className="text-xs text-blue-600 dark:text-blue-400 bg-blue-600/20 px-2 py-1 rounded">
                            {coordinator.role}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Team Members */}
                    {departmentUsers.length > 0 && (
                      <div>
                        <div className="text-xs text-gray-400 mb-2">Team Members</div>
                        <div className="space-y-1">
                          {departmentUsers.map((member) => (
                            <div key={member.id} className="flex items-center gap-2 p-2 bg-gray-700/30 rounded-lg">
                              <div className="w-6 h-6 bg-gray-500 dark:bg-gray-600 rounded-full flex items-center justify-center text-xs text-white font-bold">
                                {member.name.charAt(0)}
                              </div>
                              <span className="text-sm text-white flex-1">{member.name}</span>
                              <span className="text-xs text-gray-300 bg-gray-700 dark:bg-gray-600/50 px-2 py-1 rounded">
                                {member.role}
                              </span>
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
            <div className="w-12 h-12 bg-gray-700 dark:bg-gray-700 rounded-lg flex items-center justify-center mx-auto mb-3">
              <Users className="h-6 w-6 text-gray-500 dark:text-gray-400" />
            </div>
            <h3 className="text-sm font-medium text-white mb-1">No departments yet</h3>
            <p className="text-xs text-gray-400 mb-3">Create your first department to start organizing your branch.</p>
            <button
              onClick={() => setIsAddingDepartment(true)}
              className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg text-sm transition-colors"
            >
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