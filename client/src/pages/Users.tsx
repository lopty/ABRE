import React, { useState } from 'react';
import { useApi, apiCall } from '../hooks/useApi';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { UserAvatar } from '../components/UserAvatar';
import { X, BarChart2 } from 'lucide-react';

import { useSubscription } from '../contexts/SubscriptionContext';
import UpgradePrompt from '../components/UpgradePrompt';

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  jobTitle?: string;
  branchId: string;
  departmentId: string;
  lastLogin: string;
  createdAt: string;
  reraCardNumber?: string;
  reraCardExpiry?: string;
  emiratesId?: string;
  emiratesIdExpiry?: string;
  visaExpiry?: string;
}

const Users: React.FC = () => {
  const { user, token } = useAuth();
  const navigate = useNavigate();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [branchFilter, setBranchFilter] = useState('All');
  const [departmentFilter, setDepartmentFilter] = useState('All');
  const [sortBy, setSortBy] = useState('name');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [showUpgradePrompt, setShowUpgradePrompt] = useState(false);
  
  const { data: users, loading, refetch } = useApi<User[]>('/api/users');
  const { limits, canAddMembers, getUpgradeMessage } = useSubscription();
  const { data: branches } = useApi('/api/branches');
  const { data: departments } = useApi('/api/departments');

  const [newUser, setNewUser] = useState({
    name: '',
    email: '',
    password: '',
    role: 'Employee',
    jobTitle: '',
    branchId: '',
    departmentId: ''
  });

  const [editUser, setEditUser] = useState({
    name: '',
    email: '',
    role: '',
    jobTitle: '',
    branchId: '',
    departmentId: '',
    password: '',
    reraCardNumber: '',
    reraCardExpiry: '',
    emiratesId: '',
    emiratesIdExpiry: '',
    visaExpiry: '',
  });

  // Role hierarchy and permissions
  const roleHierarchy = {
    'Admin': ['Branch Manager', 'Finance Manager', 'HR Manager', 'Coordinator', 'Employee', 'Intern'],
    'Administrator': ['Branch Manager', 'Finance Manager', 'HR Manager', 'Coordinator', 'Employee', 'Intern'],
    'Branch Manager': ['Coordinator', 'Employee', 'Intern'],
    'Coordinator': ['Employee', 'Intern']
  };

  // Roles that don't require a department assignment
  const noDepartmentRoles = ['Branch Manager', 'Finance Manager', 'HR Manager'];

  const availableRoles = roleHierarchy[user?.role as keyof typeof roleHierarchy] || [];

  // Check if user can create users
  const canCreateUser = ['Admin', 'Administrator', 'Branch Manager', 'Coordinator'].includes(user?.role || '');

  // Check if user can edit/delete another user
  const canManageUser = (targetUser: User) => {
    if (user?.role === 'Admin' || user?.role === 'Administrator') {
      return true; // Can manage anyone in organization
    }
    
    if (user?.role === 'Branch Manager') {
      return targetUser.branchId === user.branchId;
    }
    
    if (user?.role === 'Coordinator') {
      return targetUser.departmentId === user.departmentId;
    }
    
    return false;
  };

  const canMessageUser = (targetUser: User) => {
    // Administrator can message anyone in their organization
    if (user?.role === 'Admin' || user?.role === 'Administrator') {
      return true;
    }
    
    // Branch Manager can message anyone in their branch
    if (user?.role === 'Branch Manager') {
      return targetUser.branchId === user.branchId;
    }
    
    // Coordinator can message anyone in their department
    if (user?.role === 'Coordinator') {
      return targetUser.departmentId === user.departmentId;
    }
    
    // Employees and Interns can message anyone in their department
    if (user?.role === 'Employee' || user?.role === 'Intern') {
      return targetUser.departmentId === user.departmentId;
    }
    
    return false;
  };

  const handleMessageUser = (targetUser: User) => {
    // Navigate to messages page with the user pre-selected
    navigate('/messages', { state: { selectedUserId: targetUser.id } });
  };

;

  // Handle role change in forms
  const handleNewUserRoleChange = (role: string) => {
    setNewUser({
      ...newUser,
      role,
      departmentId: noDepartmentRoles.includes(role) ? '' : newUser.departmentId
    });
  };

  const handleEditUserRoleChange = (role: string) => {
    setEditUser({
      ...editUser,
      role,
      departmentId: noDepartmentRoles.includes(role) ? '' : editUser.departmentId
    });
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Check subscription limits
    const currentMemberCount = users?.length || 0;
    if (!canAddMembers(currentMemberCount)) {
      setShowUpgradePrompt(true);
      return;
    }
    
    // Validation: Some roles don't need a department
    if (!noDepartmentRoles.includes(newUser.role) && !newUser.departmentId) {
      toast.error('Please select a department');
      return;
    }
    
    try {
      await apiCall('/api/users', {
        method: 'POST',
        body: newUser,
        token: token!
      });
      
      toast.success('User created successfully!');
      setShowCreateModal(false);
      setNewUser({
        name: '',
        email: '',
        password: '',
        role: 'Employee',
        jobTitle: '',
        branchId: '',
        departmentId: ''
      });
      refetch();
    } catch (error: any) {
      toast.error(error.message || 'Failed to create user');
    }
  };

  const handleEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!editingUser) return;
    
    // Validation: Branch Manager doesn't need department
    if (editUser.role !== 'Branch Manager' && !editUser.departmentId) {
      toast.error('Please select a department');
      return;
    }
    
    try {
      await apiCall(`/api/users/${editingUser.id}`, {
        method: 'PUT',
        body: editUser,
        token: token!
      });
      
      toast.success('User updated successfully!');
      setShowEditModal(false);
      setEditingUser(null);
      setEditUser({
        name: '',
        email: '',
        role: '',
        jobTitle: '',
        branchId: '',
        departmentId: '',
        password: '',
        reraCardNumber: '',
        reraCardExpiry: '',
        emiratesId: '',
        emiratesIdExpiry: '',
        visaExpiry: '',
      });
      refetch();
    } catch (error: any) {
      toast.error(error.message || 'Failed to update user');
    }
  };

  const handleDeleteUser = async (targetUser: User) => {
    if (!canManageUser(targetUser)) {
      toast.error('You do not have permission to delete this user');
      return;
    }

    if (window.confirm(`Are you sure you want to delete ${targetUser.name}? This action cannot be undone.`)) {
      try {
        await apiCall(`/api/users/${targetUser.id}`, {
          method: 'DELETE',
          token: token!
        });
        
        toast.success('User deleted successfully!');
        refetch();
      } catch (error: any) {
        toast.error(error.message || 'Failed to delete user');
      }
    }
  };

  const openEditModal = (targetUser: User) => {
    setEditingUser(targetUser);
    setEditUser({
      name: targetUser.name,
      email: targetUser.email,
      role: targetUser.role,
      jobTitle: targetUser.jobTitle || '',
      branchId: targetUser.branchId,
      departmentId: targetUser.departmentId,
      password: '',
      reraCardNumber: (targetUser as any).reraCardNumber || '',
      reraCardExpiry: (targetUser as any).reraCardExpiry || '',
      emiratesId: (targetUser as any).emiratesId || '',
      emiratesIdExpiry: (targetUser as any).emiratesIdExpiry || '',
      visaExpiry: (targetUser as any).visaExpiry || '',
    });
    setShowEditModal(true);
  };

  const handleSort = (field: string) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };

  // Get available branches based on user role
  const getAvailableBranches = () => {
    if (!branches) return [];
    
    if (user?.role === 'Admin' || user?.role === 'Administrator') {
      return branches; // Can see all branches
    } else if (user?.role === 'Branch Manager') {
      return branches.filter((b: any) => b.id === user.branchId); // Only their branch
    } else if (user?.role === 'Coordinator') {
      return branches.filter((b: any) => b.id === user.branchId); // Only their branch
    }
    
    return [];
  };

  // Get available departments based on selected branch and user role
  const getAvailableDepartments = (selectedBranchId: string) => {
    if (!departments) return [];
    
    let filteredDepartments = departments.filter((d: any) => d.branchId === selectedBranchId);
    
    if (user?.role === 'Coordinator') {
      // Coordinator can only assign to their department
      filteredDepartments = filteredDepartments.filter((d: any) => d.id === user.departmentId);
    }
    
    return filteredDepartments;
  };

  // Get users based on role permissions
  const getUsersInScope = () => {
    if (!users) return [];
    
    if (user?.role === 'Admin' || user?.role === 'Administrator' || user?.role === 'Super Admin') {
      return users;
    } else if (user?.role === 'HR Manager') {
      // Group-level: sees all org users (server already returns them all)
      return users;
    } else if (user?.role === 'Branch Manager') {
      return users.filter((u: any) => u.branchId === user.branchId && u.id !== user.id);
    } else if (user?.role === 'Coordinator') {
      // Group-level coordinator (no branch) sees everyone; branch-assigned sees their dept
      if (!user.branchId) return users;
      return users.filter((u: any) => u.departmentId === user.departmentId && u.id !== user.id);
    } else {
      return users.filter((u: any) => u.id === user?.id);
    }
  };

  const filteredAndSortedUsers = getUsersInScope().filter(user => {
    const matchesSearch = user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         user.email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRole = roleFilter === 'All' || user.role === roleFilter;
    const matchesBranch = branchFilter === 'All' || user.branchId === branchFilter;
    const matchesDepartment = departmentFilter === 'All' || user.departmentId === departmentFilter;
    
    return matchesSearch && matchesRole && matchesBranch && matchesDepartment;
  }).sort((a, b) => {
    let aValue = a[sortBy as keyof User];
    let bValue = b[sortBy as keyof User];
    
    if (sortBy === 'lastLogin' || sortBy === 'createdAt') {
      aValue = new Date(aValue as string).getTime() as any;
      bValue = new Date(bValue as string).getTime() as any;
    }
    
    if (sortOrder === 'asc') {
      return (aValue || 0) > (bValue || 0) ? 1 : -1;
    } else {
      return (aValue || 0) < (bValue || 0) ? 1 : -1;
    }
  });

  const getBranchName = (branchId: string) => {
    if (!branchId) return 'Group';
    const branch = branches?.find((b: any) => b.id === branchId);
    return branch?.name || 'Group';
  };

  const getDepartmentName = (departmentId: string, userRole?: string) => {
    if (userRole === 'Branch Manager') return 'All';
    if (userRole === 'HR Manager') return 'Group';
    if (!departmentId) return 'Group';
    
    const department = departments?.find((d: any) => d.id === departmentId);
    if (!department) return 'Group';
    
    const branchName = getBranchName(department.branchId);
    return `${department.name} (${branchName})`;
  };

  const getRoleStyle = (role: string) => {
    return {
      backgroundColor: 'var(--card-bg-color)',
      color: 'var(--secondary-text-color)',
      border: '1px solid var(--border-color)'
    };
  };

  const isActiveToday = (lastLogin: string) => {
    return lastLogin && new Date(lastLogin).toDateString() === new Date().toDateString();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="loading-spinner h-12 w-12"></div>
      </div>
    );
  }

  const availableBranches = getAvailableBranches();

  return (
    <div className="min-h-screen p-4">
      <div className="max-w-[1600px] mx-auto space-y-6">
      {/* Header - Meta Style */}
      <div className="meta-card">
        <div style={{ borderBottom: '1px solid var(--border-color)', padding: '16px 20px' }}>
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center space-y-4 sm:space-y-0">
            <div>
              <h1 className="text-lg font-semibold" style={{ color: 'var(--primary-text-color)' }}>Team Directory</h1>
              <p className="text-sm mt-1" style={{ color: 'var(--secondary-text-color)' }}>Manage your team members and their roles</p>
            </div>
            <div className="flex space-x-3">
              <div className="flex rounded-lg p-1" style={{ backgroundColor: 'var(--card-bg-color)', border: '1px solid var(--border-color)' }}>
                <button
                  onClick={() => setViewMode('table')}
                  className={`px-3 py-2 rounded-md text-sm font-medium transition-all duration-200`}
                  style={{
                    backgroundColor: viewMode === 'table' ? 'var(--card-bg-color)' : 'transparent',
                    color: 'var(--primary-text-color)',
                    border: viewMode === 'table' ? '1px solid var(--border-color)' : '1px solid transparent'
                  }}
                >
                  Table
                </button>
                <button
                  onClick={() => setViewMode('cards')}
                  className={`px-3 py-2 rounded-md text-sm font-medium transition-all duration-200`}
                  style={{
                    backgroundColor: viewMode === 'cards' ? 'var(--card-bg-color)' : 'transparent',
                    color: 'var(--primary-text-color)',
                    border: viewMode === 'cards' ? '1px solid var(--border-color)' : '1px solid transparent'
                  }}
                >
                  Cards
                </button>
              </div>
              {canCreateUser && (
                <button
                  onClick={() => setShowCreateModal(true)}
                  className="px-4 py-2 text-white text-sm font-medium rounded-lg transition-colors duration-200 hover:opacity-90"
                  style={{ backgroundColor: 'var(--brand-purple, #6f42c1)' }}
                >
                  Add Team Member
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Stats Cards - Meta Style */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="meta-card" style={{ padding: '20px' }}>
          <div className="text-xs font-medium" style={{ color: 'var(--secondary-text-color)', textTransform: 'uppercase' }}>
            TEAM MEMBERS ({filteredAndSortedUsers.length}/{limits.users === -1 ? '∞' : limits.users})
          </div>
          <div className="text-lg font-semibold mt-2" style={{ color: 'var(--primary-text-color)' }}>
            {filteredAndSortedUsers.length}
          </div>
          <div className="text-xs mt-2" style={{ color: 'var(--secondary-text-color)' }}>
            Active and inactive
          </div>
        </div>
        
        <div className="meta-card" style={{ padding: '20px' }}>
          <div className="text-xs font-medium" style={{ color: 'var(--secondary-text-color)', textTransform: 'uppercase' }}>
            ACTIVE MEMBERS
          </div>
          <div className="text-lg font-semibold mt-2" style={{ color: 'var(--primary-text-color)' }}>
            {filteredAndSortedUsers.filter(u => isActiveToday(u.lastLogin)).length}
          </div>
          <div className="text-xs mt-2" style={{ color: 'var(--secondary-text-color)' }}>
            Currently active
          </div>
        </div>
        
        <div className="meta-card" style={{ padding: '20px' }}>
          <div className="text-xs font-medium" style={{ color: 'var(--secondary-text-color)', textTransform: 'uppercase' }}>
            MANAGERS
          </div>
          <div className="text-lg font-semibold mt-2" style={{ color: 'var(--primary-text-color)' }}>
            {filteredAndSortedUsers.filter(u => u.role === 'Branch Manager').length}
          </div>
          <div className="text-xs mt-2" style={{ color: 'var(--secondary-text-color)' }}>
            Branch managers
          </div>
        </div>
        
        <div className="meta-card" style={{ padding: '20px' }}>
          <div className="text-xs font-medium" style={{ color: 'var(--secondary-text-color)', textTransform: 'uppercase' }}>
            NEW THIS MONTH
          </div>
          <div className="text-lg font-semibold mt-2" style={{ color: 'var(--primary-text-color)' }}>
            {filteredAndSortedUsers.filter(u => {
              const userDate = new Date(u.createdAt);
              const now = new Date();
              return userDate.getMonth() === now.getMonth() && userDate.getFullYear() === now.getFullYear();
            }).length}
          </div>
          <div className="text-xs mt-2" style={{ color: 'var(--secondary-text-color)' }}>
            New team members
          </div>
        </div>
      </div>

      {/* Advanced Filters - Meta Style */}
      <div className="meta-card">
        <div style={{ borderBottom: '1px solid var(--border-color)', padding: '16px 20px' }}>
          <h2 className="text-sm font-medium" style={{ color: 'var(--secondary-text-color)', textTransform: 'uppercase' }}>
            FILTERS
          </h2>
        </div>
        <div style={{ padding: '20px' }}>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="lg:col-span-2">
              <input
                type="text"
                placeholder="Search team members..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[var(--theme-bg-secondary)] text-white border border-[var(--theme-bg-tertiary)] rounded-lg"
              />
            </div>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="px-3 py-2 text-sm bg-[var(--theme-bg-secondary)] text-white border border-[var(--theme-bg-tertiary)] rounded-lg cursor-pointer"
            >
              <option value="All">All Roles</option>
              <option value="Administrator">Administrator</option>
              <option value="Branch Manager">Branch Manager</option>
              <option value="Coordinator">Coordinator</option>
              <option value="Employee">Employee</option>
              <option value="Intern">Intern</option>
            </select>
            <select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="px-3 py-2 text-sm bg-[var(--theme-bg-secondary)] text-white border border-[var(--theme-bg-tertiary)] rounded-lg cursor-pointer"
            >
              <option value="All">All Branches</option>
              {availableBranches.map((branch: any) => (
                <option key={branch.id} value={branch.id}>{branch.name}</option>
              ))}
            </select>
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="px-3 py-2 text-sm bg-[var(--theme-bg-secondary)] text-white border border-[var(--theme-bg-tertiary)] rounded-lg cursor-pointer"
            >
              <option value="All">All Departments</option>
              {departments?.map((dept: any) => (
                <option key={dept.id} value={dept.id}>{dept.name}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Users Display - Meta Style */}
      {viewMode === 'table' ? (
        <div className="meta-card">
          {filteredAndSortedUsers.length === 0 ? (
            <div className="text-center py-12">
              <p style={{ color: 'var(--secondary-text-color)' }}>
                No team members found
              </p>
            </div>
          ) : (
            <>
              {/* Table Header */}
              <div style={{ borderBottom: '1px solid var(--border-color)', padding: '16px 20px' }}>
                <div className="hidden lg:grid lg:grid-cols-6 gap-3">
                  <div className="text-xs font-medium cursor-pointer" style={{ color: 'var(--secondary-text-color)', textTransform: 'uppercase' }} onClick={() => handleSort('name')}>
                    TEAM MEMBER
                  </div>
                  <div className="text-xs font-medium cursor-pointer" style={{ color: 'var(--secondary-text-color)', textTransform: 'uppercase' }} onClick={() => handleSort('role')}>
                    ROLE
                  </div>
                  <div className="text-xs font-medium" style={{ color: 'var(--secondary-text-color)', textTransform: 'uppercase' }}>
                    JOB TITLE
                  </div>
                  <div className="text-xs font-medium" style={{ color: 'var(--secondary-text-color)', textTransform: 'uppercase' }}>
                    BRANCH
                  </div>
                  <div className="text-xs font-medium" style={{ color: 'var(--secondary-text-color)', textTransform: 'uppercase' }}>
                    DEPARTMENT
                  </div>
                  <div className="text-xs font-medium text-center" style={{ color: 'var(--secondary-text-color)', textTransform: 'uppercase' }}>
                    ACTIONS
                  </div>
                </div>
              </div>
              
              {/* Table Body */}
              <div>
                {filteredAndSortedUsers.map((targetUser, index) => (
                  <div 
                    key={targetUser.id} 
                    className={`hidden lg:grid lg:grid-cols-6 gap-3 items-center hover:opacity-75 transition-opacity ${index !== filteredAndSortedUsers.length - 1 ? 'border-b' : ''}`}
                    style={{ 
                      padding: '16px 20px',
                      borderBottomColor: 'var(--border-color)'
                    }}
                  >
                    {/* Team Member */}
                    <div className="flex items-center space-x-3 min-w-0">
                      <div className="relative flex-shrink-0">
                        <div 
                          className="w-10 h-10 rounded-full flex items-center justify-center text-white font-semibold text-sm"
                          style={{
                            backgroundColor: ['#3b82f6', '#10b981', '#8b5cf6', '#f59e0b', '#ec4899'][
                              targetUser.name.charCodeAt(0) % 5
                            ]
                          }}
                        >
                          {targetUser.name.charAt(0).toUpperCase()}
                        </div>
                        {isActiveToday(targetUser.lastLogin) && (
                          <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full" style={{ backgroundColor: '#10b981', border: '2px solid var(--card-bg-color)' }}></div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h4 className="text-sm font-medium truncate" style={{ color: 'var(--primary-text-color)' }}>
                          {targetUser.name}
                        </h4>
                        <p className="text-xs truncate" style={{ color: 'var(--secondary-text-color)' }}>{targetUser.email}</p>
                      </div>
                    </div>

                    {/* Role */}
                    <div className="flex items-center">
                      <span 
                        className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium"
                        style={{
                          backgroundColor: targetUser.role === 'Admin' ? '#fef2f2' : 
                                         targetUser.role === 'Branch Manager' ? '#f0f9ff' :
                                         targetUser.role === 'Coordinator' ? '#f0fdf4' :
                                         targetUser.role === 'Employee' ? '#f9fafb' : '#fefce8',
                          color: targetUser.role === 'Admin' ? '#dc2626' : 
                                 targetUser.role === 'Branch Manager' ? '#2563eb' :
                                 targetUser.role === 'Coordinator' ? '#16a34a' :
                                 targetUser.role === 'Employee' ? '#6b7280' : '#ca8a04'
                        }}
                      >
                        {targetUser.role}
                      </span>
                    </div>

                    {/* Job Title */}
                    <div className="text-sm truncate" style={{ color: 'var(--primary-text-color)' }}>
                      {targetUser.jobTitle || '-'}
                    </div>

                    {/* Branch */}
                    <div className="text-sm truncate" style={{ color: 'var(--primary-text-color)' }}>
                      {getBranchName(targetUser.branchId)}
                    </div>

                    {/* Department */}
                    <div className="text-sm truncate" style={{ color: 'var(--primary-text-color)' }}>
                      {getDepartmentName(targetUser.departmentId, targetUser.role)}
                    </div>

                    {/* Actions */}
                    <div className="flex items-center justify-center space-x-2">
                      {canMessageUser(targetUser) && (
                        <button
                          onClick={() => handleMessageUser(targetUser)}
                          className="px-3 py-1 text-xs font-medium rounded transition-colors"
                          style={{ 
                            backgroundColor: 'var(--card-bg-color)', 
                            color: 'var(--primary-text-color)',
                            border: '1px solid var(--border-color)'
                          }}
                          title="Send Message"
                        >
                          Message
                        </button>
                      )}
                      
                      {canManageUser(targetUser) && (
                        <>
                          <button
                            onClick={() => navigate(`/performance?userId=${targetUser.id}&name=${encodeURIComponent(targetUser.name)}`)}
                            className="px-3 py-1 text-xs font-medium rounded transition-colors flex items-center gap-1"
                            style={{ 
                              backgroundColor: '#eff6ff',
                              color: '#2563eb',
                              border: '1px solid #bfdbfe'
                            }}
                            title="View Performance"
                          >
                            <BarChart2 size={11} />
                            Performance
                          </button>

                          <button
                            onClick={() => openEditModal(targetUser)}
                            className="px-3 py-1 text-xs font-medium rounded transition-colors"
                            style={{ 
                              backgroundColor: 'var(--card-bg-color)', 
                              color: 'var(--primary-text-color)',
                              border: '1px solid var(--border-color)'
                            }}
                            title="Edit User"
                          >
                            Edit
                          </button>
                          
                          <button
                            onClick={() => handleDeleteUser(targetUser)}
                            className="px-3 py-1 text-xs font-medium rounded transition-colors"
                            style={{ 
                              backgroundColor: '#fef2f2', 
                              color: '#dc2626',
                              border: '1px solid #fecaca'
                            }}
                            title="Delete User"
                          >
                            Delete
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      ) : (
        /* Cards View - Meta Style */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredAndSortedUsers.map((targetUser) => (
            <div key={targetUser.id} className="meta-card" style={{ padding: '20px' }}>
              <div className="flex items-start justify-between mb-6">
                <div className="flex items-center space-x-3">
                  <div className="relative">
                    <div 
                      className="w-12 h-12 rounded-full flex items-center justify-center text-white font-semibold text-lg"
                      style={{
                        backgroundColor: ['#3b82f6', '#10b981', '#8b5cf6', '#f59e0b', '#ec4899'][
                          targetUser.name.charCodeAt(0) % 5
                        ]
                      }}
                    >
                      {targetUser.name.charAt(0).toUpperCase()}
                    </div>
                    {isActiveToday(targetUser.lastLogin) && (
                      <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full" style={{ backgroundColor: '#10b981', border: '2px solid var(--card-bg-color)' }}></div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-lg font-medium truncate" style={{ color: 'var(--primary-text-color)' }}>
                      {targetUser.name}
                    </h3>
                    <div className="text-sm mt-1" style={{ color: 'var(--secondary-text-color)' }}>
                      <span className="truncate">{targetUser.email}</span>
                    </div>
                  </div>
                </div>
                <div className="flex space-x-1">
                  {canMessageUser(targetUser) && (
                    <button
                      onClick={() => handleMessageUser(targetUser)}
                      className="px-3 py-1 text-xs font-medium rounded transition-colors"
                      style={{ 
                        backgroundColor: 'var(--card-bg-color)', 
                        color: 'var(--primary-text-color)',
                        border: '1px solid var(--border-color)'
                      }}
                      title="Send Message"
                    >
                      Message
                    </button>
                  )}
                  {canManageUser(targetUser) && (
                    <>
                      <button
                        onClick={() => navigate(`/performance?userId=${targetUser.id}&name=${encodeURIComponent(targetUser.name)}`)}
                        className="px-3 py-1 text-xs font-medium rounded transition-colors flex items-center gap-1"
                        style={{ 
                          backgroundColor: '#eff6ff',
                          color: '#2563eb',
                          border: '1px solid #bfdbfe'
                        }}
                        title="View Performance"
                      >
                        <BarChart2 size={11} />
                        Performance
                      </button>
                      <button
                        onClick={() => openEditModal(targetUser)}
                        className="px-3 py-1 text-xs font-medium rounded transition-colors"
                        style={{ 
                          backgroundColor: 'var(--card-bg-color)', 
                          color: 'var(--primary-text-color)',
                          border: '1px solid var(--border-color)'
                        }}
                        title="Edit User"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDeleteUser(targetUser)}
                        className="px-3 py-1 text-xs font-medium rounded transition-colors"
                        style={{ 
                          backgroundColor: '#fef2f2', 
                          color: '#dc2626',
                          border: '1px solid #fecaca'
                        }}
                        title="Delete User"
                      >
                        Delete
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium" style={{ color: 'var(--secondary-text-color)' }}>Role</span>
                  <span 
                    className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium"
                    style={{
                      backgroundColor: targetUser.role === 'Admin' ? '#fef2f2' : 
                                     targetUser.role === 'Branch Manager' ? '#f0f9ff' :
                                     targetUser.role === 'Coordinator' ? '#f0fdf4' :
                                     targetUser.role === 'Employee' ? '#f9fafb' : '#fefce8',
                      color: targetUser.role === 'Admin' ? '#dc2626' : 
                             targetUser.role === 'Branch Manager' ? '#2563eb' :
                             targetUser.role === 'Coordinator' ? '#16a34a' :
                             targetUser.role === 'Employee' ? '#6b7280' : '#ca8a04'
                    }}
                  >
                    {targetUser.role}
                  </span>
                </div>

                {targetUser.jobTitle && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium" style={{ color: 'var(--secondary-text-color)' }}>Job Title</span>
                    <span className="text-sm font-medium" style={{ color: 'var(--primary-text-color)' }}>
                      {targetUser.jobTitle}
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium" style={{ color: 'var(--secondary-text-color)' }}>
                    Branch
                  </span>
                  <span className="text-sm font-medium truncate max-w-32" style={{ color: 'var(--primary-text-color)' }}>
                    {getBranchName(targetUser.branchId)}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium" style={{ color: 'var(--secondary-text-color)' }}>
                    Department
                  </span>
                  <span className="text-sm font-medium truncate max-w-32" style={{ color: 'var(--primary-text-color)' }}>
                    {getDepartmentName(targetUser.departmentId, targetUser.role)}
                  </span>
                </div>

                <div className="pt-4" style={{ borderTop: '1px solid var(--border-color)' }}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium" style={{ color: 'var(--secondary-text-color)' }}>
                      Last Active
                    </span>
                    <span className="text-sm" style={{ color: 'var(--primary-text-color)' }}>
                      {targetUser.lastLogin ? new Date(targetUser.lastLogin).toLocaleDateString() : 'Never'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium" style={{ color: 'var(--secondary-text-color)' }}>Member Since</span>
                    <span className="text-sm" style={{ color: 'var(--primary-text-color)' }}>
                      {new Date(targetUser.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>

                {/* Status indicator */}
                <div className="flex items-center justify-center pt-2">
                  <div 
                    className="flex items-center space-x-2 px-3 py-1 rounded-full text-xs font-medium"
                    style={{
                      backgroundColor: 'var(--card-bg-color)',
                      color: isActiveToday(targetUser.lastLogin) ? '#10b981' : 'var(--secondary-text-color)',
                      border: '1px solid var(--border-color)'
                    }}
                  >
                    <div 
                      className="w-2 h-2 rounded-full"
                      style={{
                        backgroundColor: isActiveToday(targetUser.lastLogin) ? '#10b981' : 'var(--secondary-text-color)'
                      }}
                    ></div>
                    <span>
                      {isActiveToday(targetUser.lastLogin) ? 'Active Today' : 'Offline'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}


      {/* Create User Modal - Redesigned with explicit dark mode */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4 overflow-y-auto bg-black/60 backdrop-blur-sm pt-8 pb-8">
          <div className="bg-[var(--theme-bg-primary)] rounded-xl shadow-2xl w-full max-w-md border border-[var(--theme-bg-tertiary)]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--theme-bg-tertiary)]">
              <h2 className="text-xl font-bold text-white">Add New Team Member</h2>
              <button
                onClick={() => setShowCreateModal(false)}
                className="p-2 rounded-lg hover:bg-gray-800 text-gray-500 dark:text-gray-400"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="px-6 py-6">
              <form id="createUserForm" onSubmit={handleCreateUser} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">Full Name</label>
                  <input
                    type="text"
                    required
                    value={newUser.name}
                    onChange={(e) => setNewUser({...newUser, name: e.target.value})}
                    className="w-full px-3 py-2 text-sm rounded-lg border bg-[var(--theme-bg-secondary)] border-[var(--theme-bg-tertiary)] text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    placeholder="Enter full name"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">Email Address</label>
                  <input
                    type="email"
                    required
                    value={newUser.email}
                    onChange={(e) => setNewUser({...newUser, email: e.target.value})}
                    className="w-full px-3 py-2 text-sm rounded-lg border bg-[var(--theme-bg-secondary)] border-[var(--theme-bg-tertiary)] text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    placeholder="Enter email address"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">Password</label>
                  <input
                    type="password"
                    required
                    value={newUser.password}
                    onChange={(e) => setNewUser({...newUser, password: e.target.value})}
                    className="w-full px-3 py-2 text-sm rounded-lg border bg-[var(--theme-bg-secondary)] border-[var(--theme-bg-tertiary)] text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    placeholder="Create password"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">Job Title (Optional)</label>
                  <input
                    type="text"
                    value={newUser.jobTitle}
                    onChange={(e) => setNewUser({...newUser, jobTitle: e.target.value})}
                    className="w-full px-3 py-2 text-sm rounded-lg border bg-[var(--theme-bg-secondary)] border-[var(--theme-bg-tertiary)] text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    placeholder="e.g., Digital Marketing Specialist, Senior Developer"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">Role</label>
                  <select
                    required
                    value={newUser.role}
                    onChange={(e) => handleNewUserRoleChange(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border bg-[var(--theme-bg-secondary)] border-[var(--theme-bg-tertiary)] text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                  >
                    {availableRoles.map(role => (
                      <option key={role} value={role}>{role}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">Branch</label>
                  <select
                    required
                    value={newUser.branchId}
                    onChange={(e) => setNewUser({...newUser, branchId: e.target.value, departmentId: ''})}
                    className="w-full px-3 py-2 text-sm rounded-lg border bg-[var(--theme-bg-secondary)] border-[var(--theme-bg-tertiary)] text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                  >
                    <option value="">Select branch...</option>
                    {availableBranches.map((branch: any) => (
                      <option key={branch.id} value={branch.id}>{branch.name}</option>
                    ))}
                  </select>
                </div>

                {/* Only show department field if role is not Branch Manager */}
                {newUser.role !== 'Branch Manager' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">Department</label>
                    <select
                      required
                      value={newUser.departmentId}
                      onChange={(e) => setNewUser({...newUser, departmentId: e.target.value})}
                      className="w-full px-3 py-2 text-sm rounded-lg border bg-[var(--theme-bg-secondary)] border-[var(--theme-bg-tertiary)] text-white focus:outline-none focus:ring-2 focus:ring-purple-500 disabled:opacity-50"
                      disabled={!newUser.branchId}
                    >
                      <option value="">Select department...</option>
                      {getAvailableDepartments(newUser.branchId).map((dept: any) => (
                        <option key={dept.id} value={dept.id}>{dept.name}</option>
                      ))}
                    </select>
                    {!newUser.branchId && (
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Select a branch first</p>
                    )}
                  </div>
                )}

                {newUser.role === 'Branch Manager' && (
                  <div className="bg-blue-900/20 border border-blue-800 rounded-lg p-4">
                    <p className="text-sm font-medium text-blue-700 dark:text-blue-300">
                      Branch Managers have control over all departments in their branch
                    </p>
                  </div>
                )}

              </form>
            </div>
            
            <div className="flex justify-end gap-3 px-6 py-4 border-t border-[var(--theme-bg-tertiary)]">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 rounded-lg border border-[var(--theme-bg-tertiary)] bg-[var(--theme-bg-secondary)] text-gray-300 hover:bg-gray-800 font-medium text-sm transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="createUserForm"
                className="px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-medium text-sm transition-colors"
              >
                Add Member
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit User Modal - Redesigned with explicit dark mode */}
      {showEditModal && editingUser && (
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4 overflow-y-auto bg-black/60 backdrop-blur-sm pt-8 pb-8">
          <div className="bg-[var(--theme-bg-primary)] rounded-xl shadow-2xl w-full max-w-md border border-[var(--theme-bg-tertiary)]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--theme-bg-tertiary)]">
              <h2 className="text-xl font-bold text-white">Edit Team Member</h2>
              <button
                onClick={() => setShowEditModal(false)}
                className="p-2 rounded-lg hover:bg-gray-800 text-gray-500 dark:text-gray-400"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleEditUser} className="px-6 py-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">Full Name</label>
                <input
                  type="text"
                  required
                  value={editUser.name}
                  onChange={(e) => setEditUser({...editUser, name: e.target.value})}
                  className="w-full px-3 py-2 text-sm rounded-lg border bg-[var(--theme-bg-secondary)] border-[var(--theme-bg-tertiary)] text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">Email Address</label>
                <input
                  type="email"
                  required
                  value={editUser.email}
                  onChange={(e) => setEditUser({...editUser, email: e.target.value})}
                  className="w-full px-3 py-2 text-sm rounded-lg border bg-[var(--theme-bg-secondary)] border-[var(--theme-bg-tertiary)] text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">Job Title (Optional)</label>
                <input
                  type="text"
                  value={editUser.jobTitle}
                  onChange={(e) => setEditUser({...editUser, jobTitle: e.target.value})}
                  className="w-full px-3 py-2 text-sm rounded-lg border bg-[var(--theme-bg-secondary)] border-[var(--theme-bg-tertiary)] text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  placeholder="e.g., Digital Marketing Specialist, Senior Developer"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">New Password (optional)</label>
                <input
                  type="password"
                  value={editUser.password}
                  onChange={(e) => setEditUser({...editUser, password: e.target.value})}
                  className="w-full px-3 py-2 text-sm rounded-lg border bg-[var(--theme-bg-secondary)] border-[var(--theme-bg-tertiary)] text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  placeholder="Leave blank to keep current password"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">Role</label>
                <select
                  required
                  value={editUser.role}
                  onChange={(e) => handleEditUserRoleChange(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border bg-[var(--theme-bg-secondary)] border-[var(--theme-bg-tertiary)] text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                >
                  {availableRoles.map(role => (
                    <option key={role} value={role}>{role}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">Branch</label>
                <select
                  required
                  value={editUser.branchId}
                  onChange={(e) => setEditUser({...editUser, branchId: e.target.value, departmentId: ''})}
                  className="w-full px-3 py-2 text-sm rounded-lg border bg-[var(--theme-bg-secondary)] border-[var(--theme-bg-tertiary)] text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                >
                  <option value="">Select branch...</option>
                  {availableBranches.map((branch: any) => (
                    <option key={branch.id} value={branch.id}>{branch.name}</option>
                  ))}
                </select>
              </div>

              {/* Only show department field if role is not Branch Manager */}
              {editUser.role !== 'Branch Manager' && (
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">Department</label>
                  <select
                    required
                    value={editUser.departmentId}
                    onChange={(e) => setEditUser({...editUser, departmentId: e.target.value})}
                    className="w-full px-3 py-2 text-sm rounded-lg border bg-[var(--theme-bg-secondary)] border-[var(--theme-bg-tertiary)] text-white focus:outline-none focus:ring-2 focus:ring-purple-500 disabled:opacity-50"
                    disabled={!editUser.branchId}
                  >
                    <option value="">Select department...</option>
                    {getAvailableDepartments(editUser.branchId).map((dept: any) => (
                      <option key={dept.id} value={dept.id}>{dept.name}</option>
                    ))}
                  </select>
                  {!editUser.branchId && (
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Select a branch first</p>
                  )}
                </div>
              )}

              {editUser.role === 'Branch Manager' && (
                <div className="bg-blue-900/20 border border-blue-800 rounded-lg p-4">
                  <p className="text-sm text-blue-700 dark:text-blue-300 font-medium">
                    Branch Managers have control over all departments in their branch
                  </p>
                </div>
              )}

              {/* RERA Compliance Section */}
              <div className="border border-[var(--theme-bg-tertiary)] rounded-lg p-4 space-y-3">
                <p className="text-xs font-semibold text-amber-400 uppercase tracking-wider">RERA / Document Compliance</p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-1">RERA Card No.</label>
                    <input
                      type="text"
                      value={editUser.reraCardNumber}
                      onChange={(e) => setEditUser({...editUser, reraCardNumber: e.target.value})}
                      className="w-full px-3 py-2 text-sm rounded-lg border bg-[var(--theme-bg-secondary)] border-[var(--theme-bg-tertiary)] text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500"
                      placeholder="DLD broker card ID"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-1">RERA Expiry</label>
                    <input
                      type="date"
                      value={editUser.reraCardExpiry}
                      onChange={(e) => setEditUser({...editUser, reraCardExpiry: e.target.value})}
                      className="w-full px-3 py-2 text-sm rounded-lg border bg-[var(--theme-bg-secondary)] border-[var(--theme-bg-tertiary)] text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-1">Emirates ID No.</label>
                    <input
                      type="text"
                      value={editUser.emiratesId}
                      onChange={(e) => setEditUser({...editUser, emiratesId: e.target.value})}
                      className="w-full px-3 py-2 text-sm rounded-lg border bg-[var(--theme-bg-secondary)] border-[var(--theme-bg-tertiary)] text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500"
                      placeholder="784-XXXX-XXXXXXX-X"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-1">EID Expiry</label>
                    <input
                      type="date"
                      value={editUser.emiratesIdExpiry}
                      onChange={(e) => setEditUser({...editUser, emiratesIdExpiry: e.target.value})}
                      className="w-full px-3 py-2 text-sm rounded-lg border bg-[var(--theme-bg-secondary)] border-[var(--theme-bg-tertiary)] text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Visa Expiry</label>
                  <input
                    type="date"
                    value={editUser.visaExpiry}
                    onChange={(e) => setEditUser({...editUser, visaExpiry: e.target.value})}
                    className="w-full px-3 py-2 text-sm rounded-lg border bg-[var(--theme-bg-secondary)] border-[var(--theme-bg-tertiary)] text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-4 border-t border-[var(--theme-bg-tertiary)]">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="flex-1 px-4 py-2 rounded-lg border border-[var(--theme-bg-tertiary)] bg-[var(--theme-bg-secondary)] text-gray-300 hover:bg-gray-800 font-medium text-sm transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-medium text-sm transition-colors"
                >
                  Update Member
                </button>
              </div>
            </form>
          </div>
        </div>
      )}



      {/* Upgrade Prompt Modal */}
      {showUpgradePrompt && (
        <UpgradePrompt
          feature="Add More Team Members"
          description={getUpgradeMessage('team management')}
          onClose={() => setShowUpgradePrompt(false)}
        />
      )}
      </div>
    </div>
  );
};

export default Users;