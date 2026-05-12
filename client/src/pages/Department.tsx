import React, { useState } from 'react';
import { useApi, apiCall } from '../hooks/useApi';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';
import { 
  Users, 
  GitBranch, 
  Search, 
  Plus, 
  Mail, 
  Calendar,
  Shield,
  Building,
  Star,
  ArrowUpDown,
  MoreHorizontal,
  Edit,
  Eye,
  Target,
  CheckSquare,
  Clock,
  AlertTriangle,
  Award,
  TrendingUp
} from 'lucide-react';
import StatCard from '../components/StatCard';

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  branchId: string;
  departmentId: string;
  lastLogin: string;
  createdAt: string;
}

interface Department {
  id: string;
  name: string;
  branchId: string;
  organizationId: string;
  createdAt: string;
}

interface Task {
  id: string;
  title: string;
  description: string;
  assigneeId: string;
  status: 'Pending' | 'In Progress' | 'Completed';
  priority: 'Low' | 'Medium' | 'High';
  type: 'Sales' | 'Operations';
  salesAmount?: number;
  rating: number;
  dueDate: string;
  createdAt: string;
}

const Department: React.FC = () => {
  const { user } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDepartment, setSelectedDepartment] = useState<string>('');
  const [viewMode, setViewMode] = useState<'overview' | 'users' | 'tasks'>('overview');
  
  const { data: users } = useApi<User[]>('/api/users');
  const { data: departments } = useApi<Department[]>('/api/departments');
  const { data: branches } = useApi('/api/branches');
  const { data: tasks } = useApi<Task[]>('/api/tasks');

  // Get departments that the coordinator manages
  const coordinatorDepartments = departments?.filter(dept => 
    dept.id === user?.departmentId || 
    (user?.role === 'Coordinator' && dept.branchId === user?.branchId)
  ) || [];

  // Get users in coordinator's departments
  const departmentUsers = users?.filter(u => 
    coordinatorDepartments.some(dept => dept.id === u.departmentId)
  ) || [];

  // Get tasks in coordinator's departments
  const departmentTasks = tasks?.filter(task => 
    coordinatorDepartments.some(dept => dept.id === task.departmentId)
  ) || [];

  const filteredUsers = departmentUsers.filter(u => {
    const matchesSearch = u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         u.email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesDepartment = !selectedDepartment || u.departmentId === selectedDepartment;
    return matchesSearch && matchesDepartment;
  });

  const filteredTasks = departmentTasks.filter(task => {
    const matchesSearch = task.title.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesDepartment = !selectedDepartment || 
      departmentUsers.some(u => u.id === task.assigneeId && u.departmentId === selectedDepartment);
    return matchesSearch && matchesDepartment;
  });

  const getDepartmentName = (departmentId: string) => {
    const department = departments?.find(d => d.id === departmentId);
    return department?.name || 'Unknown Department';
  };

  const getBranchName = (branchId: string) => {
    const branch = branches?.find(b => b.id === branchId);
    return branch?.name || 'Unknown Branch';
  };

  const getRoleColor = (role: string) => {
    const colors = {
      'Super Admin': 'bg-red-900/30 text-red-300 dark:bg-red-900/30 dark:text-red-300',
      'Manager': 'bg-purple-900/30 text-purple-300 dark:bg-purple-900/30 dark:text-purple-300',
      'Branch Manager': 'bg-blue-900/30 text-blue-300 dark:bg-blue-900/30 dark:text-blue-300',
      'Coordinator': 'bg-green-900/30 text-green-300 dark:bg-green-900/30 dark:text-green-300',
      'Employee': 'bg-gray-800 text-gray-300 dark:bg-gray-700/50 dark:text-gray-300',
      'Intern': 'bg-yellow-900/30 text-yellow-300 dark:bg-yellow-900/30 dark:text-yellow-300'
    };
    return colors[role as keyof typeof colors] || 'bg-gray-800 text-gray-300 dark:bg-gray-700/50 dark:text-gray-300';
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Completed':
        return 'bg-green-900/30 text-green-300 dark:bg-green-900/30 dark:text-green-300';
      case 'In Progress':
        return 'bg-blue-900/30 text-blue-300 dark:bg-blue-900/30 dark:text-blue-300';
      case 'Pending':
        return 'bg-yellow-900/30 text-yellow-300 dark:bg-yellow-900/30 dark:text-yellow-300';
      default:
        return 'bg-gray-800 text-gray-300 dark:bg-gray-700/50 dark:text-gray-300';
    }
  };

  const isActiveToday = (lastLogin: string) => {
    return lastLogin && new Date(lastLogin).toDateString() === new Date().toDateString();
  };

  const getDepartmentStats = (deptId: string) => {
    const deptUsers = departmentUsers.filter(u => u.departmentId === deptId);
    const deptTasks = departmentTasks.filter(task => 
      deptUsers.some(u => u.id === task.assigneeId)
    );
    
    return {
      totalUsers: deptUsers.length,
      activeUsers: deptUsers.filter(u => isActiveToday(u.lastLogin)).length,
      totalTasks: deptTasks.length,
      completedTasks: deptTasks.filter(t => t.status === 'Completed').length,
      pendingTasks: deptTasks.filter(t => t.status === 'Pending').length,
      inProgressTasks: deptTasks.filter(t => t.status === 'In Progress').length,
      totalSales: deptTasks.filter(t => t.type === 'Sales' && t.status === 'Completed')
        .filter(t => t.salesApproved && parseFloat(t.salesApproved) > 0)
        .reduce((sum, t) => sum + parseFloat(t.salesApproved || '0'), 0)
    };
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center space-y-4 sm:space-y-0">
        <div>
          <h1 className="text-3xl font-bold text-white">Department Management</h1>
          <p className="text-gray-400 mt-2">
            Manage your department teams and track their performance
          </p>
        </div>
        <div className="flex space-x-3">
          <div className="flex bg-gray-700 rounded-xl p-1">
            <button
              onClick={() => setViewMode('overview')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                viewMode === 'overview'
                  ? 'bg-gray-600 text-white shadow-sm'
                  : 'text-gray-300'
              }`}
            >
              Overview
            </button>
            <button
              onClick={() => setViewMode('users')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                viewMode === 'users'
                  ? 'bg-gray-600 text-white shadow-sm'
                  : 'text-gray-300'
              }`}
            >
              Team Members
            </button>
            <button
              onClick={() => setViewMode('tasks')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                viewMode === 'tasks'
                  ? 'bg-gray-600 text-white shadow-sm'
                  : 'text-gray-300'
              }`}
            >
              Tasks
            </button>
          </div>
        </div>
      </div>

      {/* Department Filter */}
      {coordinatorDepartments.length > 1 && (
        <div className="meta-card p-4">
          <div className="flex items-center space-x-4">
            <label className="text-sm font-semibold text-gray-300">
              Filter by Department:
            </label>
            <select
              value={selectedDepartment}
              onChange={(e) => setSelectedDepartment(e.target.value)}
              className="teams-select max-w-xs"
            >
              <option value="">All Departments</option>
              {coordinatorDepartments.map(dept => (
                <option key={dept.id} value={dept.id}>{dept.name}</option>
              ))}
            </select>
          </div>
        </div>
      )}

      {viewMode === 'overview' && (
        <div className="space-y-8">
          {/* Department Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {coordinatorDepartments.map(department => {
              const stats = getDepartmentStats(department.id);
              return (
                <div key={department.id} className="meta-card p-8 hover-lift">
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center space-x-4">
                      <div className="p-3 bg-blue-900/30 rounded-2xl">
                        <GitBranch className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                      </div>
                      <div>
                        <h3 className="text-xl font-bold text-white">{department.name}</h3>
                        <p className="text-sm text-gray-500 dark:text-gray-400">
                          {getBranchName(department.branchId)} Branch
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => setSelectedDepartment(department.id)}
                      className="p-2 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-xl transition-all duration-200"
                    >
                      <Eye className="h-5 w-5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-4 mb-6">
                    <div className="text-center p-4 bg-green-900/20 rounded-xl">
                      <div className="flex items-center justify-center mb-2">
                        <Users className="h-5 w-5 text-green-600 dark:text-green-400" />
                      </div>
                      <p className="text-2xl font-bold text-green-700 dark:text-green-300">{stats.totalUsers}</p>
                      <p className="text-xs text-green-600 dark:text-green-400 font-medium">Team Members</p>
                    </div>
                    
                    <div className="text-center p-4 bg-blue-900/20 rounded-xl">
                      <div className="flex items-center justify-center mb-2">
                        <Target className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                      </div>
                      <p className="text-2xl font-bold text-blue-700 dark:text-blue-300">{stats.totalTasks}</p>
                      <p className="text-xs text-blue-600 dark:text-blue-400 font-medium">Total Tasks</p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-400">Active Today</span>
                      <span className="font-semibold text-green-600 dark:text-green-400">
                        {stats.activeUsers}/{stats.totalUsers}
                      </span>
                    </div>
                    
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-400">Completed Tasks</span>
                      <span className="font-semibold text-blue-600 dark:text-blue-400">
                        {stats.completedTasks}/{stats.totalTasks}
                      </span>
                    </div>
                    
                    {stats.totalSales > 0 && (
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-gray-400">Sales Revenue</span>
                        <span className="font-semibold text-purple-400">
                          ${stats.totalSales.toLocaleString()}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="mt-6 pt-4 border-t border-gray-700">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-gray-500 dark:text-gray-400">
                        Performance Score
                      </span>
                      <div className="flex items-center space-x-2">
                        <div className="w-16 bg-gray-700 dark:bg-gray-700 rounded-full h-2">
                          <div 
                            className="bg-gradient-to-r from-green-500 to-blue-500 h-2 rounded-full"
                            style={{ 
                              width: `${stats.totalTasks > 0 ? (stats.completedTasks / stats.totalTasks) * 100 : 0}%` 
                            }}
                          ></div>
                        </div>
                        <span className="text-xs font-semibold text-white">
                          {stats.totalTasks > 0 ? Math.round((stats.completedTasks / stats.totalTasks) * 100) : 0}%
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Overall Stats */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <StatCard
              title="Total Members"
              value={departmentUsers.length}
              icon={Users}
              color="blue"
              bgColor="bg-gradient-to-br from-blue-500 to-blue-600"
              textColor="text-white"
              trend="up"
              change="+3%"
            />
            
            <StatCard
              title="Active Today"
              value={departmentUsers.filter(u => isActiveToday(u.lastLogin)).length}
              icon={Star}
              color="green"
              bgColor="bg-gradient-to-br from-green-500 to-green-600"
              textColor="text-white"
              trend="up"
              change="+2%"
            />
            
            <StatCard
              title="Total Tasks"
              value={departmentTasks.length}
              icon={Target}
              color="purple"
              bgColor="bg-gradient-to-br from-purple-500 to-purple-600"
              textColor="text-white"
              trend="up"
              change="+7%"
            />
            
            <StatCard
              title="Completed"
              value={departmentTasks.filter(t => t.status === 'Completed').length}
              icon={CheckSquare}
              color="orange"
              bgColor="bg-gradient-to-br from-orange-500 to-orange-600"
              textColor="text-white"
              trend="up"
              change="+15%"
            />
          </div>
        </div>
      )}

      {viewMode === 'users' && (
        <div className="space-y-6">
          {/* Search and Filter */}
          <div className="meta-card p-4">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400 h-5 w-5" />
              <input
                type="text"
                placeholder="Search team members..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="search-input"
              />
            </div>
          </div>

          {/* Users Table */}
          <div className="meta-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                <thead className="bg-gray-700/50">
                  <tr>
                    <th className="teams-table-header">Member</th>
                    <th className="teams-table-header">Role</th>
                    <th className="teams-table-header">Department</th>
                    <th className="teams-table-header">Last Active</th>
                    <th className="teams-table-header">Status</th>
                    <th className="teams-table-header">Actions</th>
                  </tr>
                </thead>
                <tbody className="monday-modal-content">
                  {filteredUsers.map((member) => (
                    <tr key={member.id} className="hover:bg-gray-700/50 transition-colors duration-200">
                      <td className="teams-monday-table-cell">
                        <div className="flex items-center space-x-4">
                          <div className="avatar h-10 w-10">
                            <span className="text-sm font-bold">
                              {member.name.charAt(0).toUpperCase()}
                            </span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-white truncate">{member.name}</p>
                            <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{member.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="teams-monday-table-cell">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getRoleColor(member.role)}`}>
                          {member.role}
                        </span>
                      </td>
                      <td className="teams-monday-table-cell">
                        <span className="text-sm text-white">
                          {getDepartmentName(member.departmentId)}
                        </span>
                      </td>
                      <td className="teams-monday-table-cell">
                        <div className="text-sm text-white">
                          {member.lastLogin ? new Date(member.lastLogin).toLocaleDateString() : 'Never'}
                          {isActiveToday(member.lastLogin) && (
                            <span className="block text-xs text-green-500 font-medium">Today</span>
                          )}
                        </div>
                      </td>
                      <td className="teams-monday-table-cell">
                        <div className={`flex items-center space-x-2 px-2 py-1 rounded-full text-xs font-medium w-fit ${
                          isActiveToday(member.lastLogin)
                            ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300'
                            : 'bg-gray-800 text-gray-600 dark:bg-gray-700 dark:text-gray-400'
                        }`}>
                          <div className={`w-2 h-2 rounded-full ${
                            isActiveToday(member.lastLogin) ? 'bg-green-500' : 'bg-gray-400'
                          }`}></div>
                          <span>{isActiveToday(member.lastLogin) ? 'Active' : 'Offline'}</span>
                        </div>
                      </td>
                      <td className="teams-monday-table-cell">
                        <button className="p-1 text-gray-400 hover:text-gray-300 rounded">
                          <MoreHorizontal className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {viewMode === 'tasks' && (
        <div className="space-y-6">
          {/* Search and Filter */}
          <div className="meta-card p-4">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400 h-5 w-5" />
              <input
                type="text"
                placeholder="Search tasks..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="search-input"
              />
            </div>
          </div>

          {/* Tasks Table */}
          <div className="meta-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                <thead className="bg-gray-700/50">
                  <tr>
                    <th className="teams-table-header">Task</th>
                    <th className="teams-table-header">Assignee</th>
                    <th className="teams-table-header">Status</th>
                    <th className="teams-table-header">Priority</th>
                    <th className="teams-table-header">Due Date</th>
                    <th className="teams-table-header">Rating</th>
                  </tr>
                </thead>
                <tbody className="monday-modal-content">
                  {filteredTasks.map((task) => {
                    const assignee = departmentUsers.find(u => u.id === task.assigneeId);
                    return (
                      <tr key={task.id} className="even:bg-gray-50/50 dark:even:bg-gray-700/20 hover:bg-gray-700/50 transition-colors duration-200 border-b border-gray-100 dark:border-gray-700/50">
                        <td className="teams-monday-table-cell">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-white truncate">{task.title}</p>
                            <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{task.description}</p>
                          </div>
                        </td>
                        <td className="teams-monday-table-cell">
                          <div className="flex items-center space-x-2">
                            <div className="avatar h-8 w-8">
                              <span className="text-xs font-semibold">
                                {assignee?.name.charAt(0).toUpperCase()}
                              </span>
                            </div>
                            <span className="text-sm font-medium text-white">
                              {assignee?.name || 'Unknown'}
                            </span>
                          </div>
                        </td>
                        <td className="teams-monday-table-cell">
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusBadge(task.status)}`}>
                            {task.status}
                          </span>
                        </td>
                        <td className="teams-monday-table-cell">
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                            task.priority === 'High' ? 'bg-red-900/30 text-red-300 dark:bg-red-900/30 dark:text-red-300' :
                            task.priority === 'Medium' ? 'bg-yellow-900/30 text-yellow-300 dark:bg-yellow-900/30 dark:text-yellow-300' :
                            'bg-green-900/30 text-green-300 dark:bg-green-900/30 dark:text-green-300'
                          }`}>
                            {task.priority}
                          </span>
                        </td>
                        <td className="teams-monday-table-cell">
                          <span className="text-sm text-white">
                            {new Date(task.dueDate).toLocaleDateString()}
                          </span>
                        </td>
                        <td className="teams-monday-table-cell">
                          {task.status === 'Completed' && task.rating > 0 ? (
                            <div className="flex items-center space-x-1">
                              <div className="flex">
                                {[1, 2, 3, 4, 5].map((star) => (
                                  <Star
                                    key={star}
                                    className={`h-4 w-4 ${
                                      star <= task.rating ? 'text-yellow-400 fill-current' : 'text-gray-300 dark:text-gray-600'
                                    }`}
                                  />
                                ))}
                              </div>
                              <span className="text-xs text-gray-500 dark:text-gray-400">({task.rating})</span>
                            </div>
                          ) : (
                            <span className="text-xs text-gray-400 dark:text-gray-500">Not rated</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Empty States */}
      {coordinatorDepartments.length === 0 && (
        <div className="text-center py-16">
          <GitBranch className="h-16 w-16 text-gray-300 dark:text-gray-600 mx-auto mb-6" />
          <h3 className="text-xl font-semibold text-white mb-3">No departments found</h3>
          <p className="text-gray-400">
            You don't have access to any departments yet.
          </p>
        </div>
      )}

      {viewMode === 'users' && filteredUsers.length === 0 && coordinatorDepartments.length > 0 && (
        <div className="text-center py-16">
          <Users className="h-16 w-16 text-gray-300 dark:text-gray-600 mx-auto mb-6" />
          <h3 className="text-xl font-semibold text-white mb-3">No team members found</h3>
          <p className="text-gray-400">
            {searchTerm ? 'Try adjusting your search criteria.' : 'No team members in your departments yet.'}
          </p>
        </div>
      )}

      {viewMode === 'tasks' && filteredTasks.length === 0 && coordinatorDepartments.length > 0 && (
        <div className="text-center py-16">
          <Target className="h-16 w-16 text-gray-300 dark:text-gray-600 mx-auto mb-6" />
          <h3 className="text-xl font-semibold text-white mb-3">No tasks found</h3>
          <p className="text-gray-400">
            {searchTerm ? 'Try adjusting your search criteria.' : 'No tasks assigned to your department members yet.'}
          </p>
        </div>
      )}
    </div>
  );
};

export default Department;