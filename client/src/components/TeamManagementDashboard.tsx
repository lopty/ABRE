import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { BarChart, Bar, ResponsiveContainer, XAxis, YAxis, CartesianGrid, Tooltip, PieChart as RechartsPieChart, Pie, Cell } from 'recharts';
import toast from 'react-hot-toast';
import { useApi } from '../hooks/useApi';


interface TeamManagementDashboardProps {
  userRole: string;
  userId: string;
}

const TeamManagementDashboard: React.FC<TeamManagementDashboardProps> = ({ userRole, userId }) => {
  const { } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterRole, setFilterRole] = useState('all');
  const [filterDepartment, setFilterDepartment] = useState('all');

  // Fetch team data
  const { data: users, loading: usersLoading } = useApi('/api/users');
  const { data: departments, loading: departmentsLoading } = useApi('/api/departments');
  const { data: branches, loading: branchesLoading } = useApi('/api/branches');
  const { data: tasks, loading: tasksLoading } = useApi('/api/tasks');

  // Mutations for team management


  // Calculate team statistics
  const totalTeamMembers = users?.length || 0;
  const activeMembers = users?.filter((u: any) => u.isActive !== false).length || 0;
  const departmentCount = departments?.length || 0;
  const branchCount = branches?.length || 0;

  // Filter users based on search and filters
  const filteredUsers = users?.filter((user: any) => {
    const matchesSearch = !searchTerm || 
      user.firstName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.lastName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.email?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesRole = filterRole === 'all' || user.role === filterRole;
    const matchesDepartment = filterDepartment === 'all' || user.departmentId === filterDepartment;
    
    return matchesSearch && matchesRole && matchesDepartment;
  }) || [];

  // Performance analytics
  const getUserPerformance = (userId: string) => {
    const userTasks = tasks?.filter((task: any) => task.assigneeId === userId) || [];
    const completedTasks = userTasks.filter((task: any) => task.status === 'Completed');
    const completionRate = userTasks.length > 0 ? (completedTasks.length / userTasks.length) * 100 : 0;
    const averageRating = completedTasks.length > 0 ? 
      completedTasks.reduce((sum: number, task: any) => sum + (task.rating || 0), 0) / completedTasks.length : 0;
    
    return {
      totalTasks: userTasks.length,
      completedTasks: completedTasks.length,
      completionRate: Math.round(completionRate),
      averageRating: Math.round(averageRating * 10) / 10
    };
  };

  // Department analytics
  const getDepartmentStats = () => {
    return departments?.map((dept: any) => {
      const deptUsers = users?.filter((u: any) => u.departmentId === dept.id) || [];
      const deptTasks = tasks?.filter((task: any) => 
        deptUsers.some((user: any) => user.id === task.assigneeId)
      ) || [];
      const completedTasks = deptTasks.filter((task: any) => task.status === 'Completed');
      
      return {
        id: dept.id,
        name: dept.name,
        userCount: deptUsers.length,
        taskCount: deptTasks.length,
        completedTasks: completedTasks.length,
        completionRate: deptTasks.length > 0 ? Math.round((completedTasks.length / deptTasks.length) * 100) : 0
      };
    }) || [];
  };

  // Event handlers



  if (usersLoading || departmentsLoading || branchesLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 mx-auto mb-4" style={{ borderColor: 'var(--border-color)' }}></div>
          <p style={{ color: 'var(--secondary-text-color)' }}>Loading team management data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header - Meta Style */}
      <div className="meta-card">
        <h2 className="text-2xl font-bold mb-2" style={{ color: 'var(--primary-text-color)' }}>Interactive Team Management</h2>
        <p style={{ color: 'var(--secondary-text-color)' }}>
          Comprehensive team oversight, performance tracking, and organizational management
        </p>
      </div>

      {/* Overview Stats - Meta Style */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="meta-card">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-medium mb-1" style={{ color: 'var(--secondary-text-color)' }}>TOTAL TEAM MEMBERS</p>
              <p className="text-2xl font-semibold" style={{ color: 'var(--primary-text-color)' }}>{totalTeamMembers}</p>
            </div>
          </div>
          <div className="text-xs mt-2" style={{ color: 'var(--secondary-text-color)' }}>
            Active and inactive
          </div>
        </div>
        
        <div className="meta-card">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-medium mb-1" style={{ color: 'var(--secondary-text-color)' }}>ACTIVE MEMBERS</p>
              <p className="text-2xl font-semibold" style={{ color: 'var(--primary-text-color)' }}>{activeMembers}</p>
            </div>
          </div>
          <div className="text-xs mt-2" style={{ color: 'var(--secondary-text-color)' }}>
            Currently active
          </div>
        </div>
        
        <div className="meta-card">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-medium mb-1" style={{ color: 'var(--secondary-text-color)' }}>DEPARTMENTS</p>
              <p className="text-2xl font-semibold" style={{ color: 'var(--primary-text-color)' }}>{departmentCount}</p>
            </div>
          </div>
          <div className="text-xs mt-2" style={{ color: 'var(--secondary-text-color)' }}>
            Total departments
          </div>
        </div>
        
        <div className="meta-card">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-medium mb-1" style={{ color: 'var(--secondary-text-color)' }}>BRANCHES</p>
              <p className="text-2xl font-semibold" style={{ color: 'var(--primary-text-color)' }}>{branchCount}</p>
            </div>
          </div>
          <div className="text-xs mt-2" style={{ color: 'var(--secondary-text-color)' }}>
            Office locations
          </div>
        </div>
      </div>

      {/* Main Dashboard Tabs - Meta Style */}
      <div className="space-y-6">
        <div className="meta-card">
          <div className="flex border-b" style={{ borderColor: 'var(--border-color)' }}>
            <button
              onClick={() => setActiveTab('overview')}
              className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                activeTab === 'overview' ? '' : 'border-transparent'
              }`}
              style={{
                color: activeTab === 'overview' ? 'var(--brand-purple, #6f42c1)' : 'var(--secondary-text-color)',
                borderBottomColor: activeTab === 'overview' ? 'var(--brand-purple, #6f42c1)' : 'transparent'
              }}
            >
              Overview
            </button>
            <button
              onClick={() => setActiveTab('members')}
              className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                activeTab === 'members' ? '' : 'border-transparent'
              }`}
              style={{
                color: activeTab === 'members' ? 'var(--brand-purple, #6f42c1)' : 'var(--secondary-text-color)',
                borderBottomColor: activeTab === 'members' ? 'var(--brand-purple, #6f42c1)' : 'transparent'
              }}
            >
              Members
            </button>
            <button
              onClick={() => setActiveTab('performance')}
              className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                activeTab === 'performance' ? '' : 'border-transparent'
              }`}
              style={{
                color: activeTab === 'performance' ? 'var(--brand-purple, #6f42c1)' : 'var(--secondary-text-color)',
                borderBottomColor: activeTab === 'performance' ? 'var(--brand-purple, #6f42c1)' : 'transparent'
              }}
            >
              Performance
            </button>
            <button
              onClick={() => setActiveTab('analytics')}
              className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                activeTab === 'analytics' ? '' : 'border-transparent'
              }`}
              style={{
                color: activeTab === 'analytics' ? 'var(--brand-purple, #6f42c1)' : 'var(--secondary-text-color)',
                borderBottomColor: activeTab === 'analytics' ? 'var(--brand-purple, #6f42c1)' : 'transparent'
              }}
            >
              Analytics
            </button>
          </div>
        </div>

        {/* Overview Tab - Meta Style */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Team Distribution - Meta Style */}
              <div className="meta-card">
                <div style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '16px', marginBottom: '16px' }}>
                  <h3 className="text-lg font-semibold" style={{ color: 'var(--primary-text-color)' }}>
                    Team Distribution by Role
                  </h3>
                </div>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <RechartsPieChart>
                      <Pie
                        data={[
                          { name: 'Employees', value: users?.filter((u: any) => u.role === 'Employee').length || 0 },
                          { name: 'Coordinators', value: users?.filter((u: any) => u.role === 'Coordinator').length || 0 },
                          { name: 'Branch Managers', value: users?.filter((u: any) => u.role === 'Branch Manager').length || 0 },
                          { name: 'Admins', value: users?.filter((u: any) => u.role === 'Admin').length || 0 }
                        ]}
                        cx="50%"
                        cy="50%"
                        outerRadius={80}
                        dataKey="value"
                        label={({ name, value }) => value > 0 ? `${name}: ${value}` : ''}
                      >
                        {['#6b7280', '#9ca3af', '#d1d5db', '#e5e7eb'].map((color, index) => (
                          <Cell key={`cell-${index}`} fill={color} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </RechartsPieChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Department Performance - Meta Style */}
              <div className="meta-card">
                <div style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '16px', marginBottom: '16px' }}>
                  <h3 className="text-lg font-semibold" style={{ color: 'var(--primary-text-color)' }}>
                    Department Performance
                  </h3>
                </div>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={getDepartmentStats()}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                      <XAxis dataKey="name" stroke="var(--secondary-text-color)" />
                      <YAxis stroke="var(--secondary-text-color)" />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: 'var(--card-bg-color)', 
                          border: '1px solid var(--border-color)',
                          borderRadius: '6px',
                          color: 'var(--primary-text-color)'
                        }}
                      />
                      <Bar dataKey="completionRate" fill="#6b7280" name="Completion Rate %" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Members Tab - Meta Style */}
        {activeTab === 'members' && (
          <div className="space-y-6">
            {/* Search and Filters - Meta Style */}
            <div className="meta-card">
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="flex-1">
                  <input
                    type="text"
                    placeholder="Search team members..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    style={{
                      width: '100%',
                      backgroundColor: 'var(--card-bg-color)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '6px',
                      padding: '8px 12px',
                      fontSize: '14px',
                      color: 'var(--primary-text-color)'
                    }}
                  />
                </div>
                <select
                  value={filterRole}
                  onChange={(e) => setFilterRole(e.target.value)}
                  style={{
                    backgroundColor: 'var(--card-bg-color)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '6px',
                    padding: '8px 12px',
                    fontSize: '14px',
                    color: 'var(--primary-text-color)',
                    cursor: 'pointer'
                  }}
                >
                  <option value="all">All Roles</option>
                  <option value="Employee">Employee</option>
                  <option value="Coordinator">Coordinator</option>
                  <option value="Branch Manager">Branch Manager</option>
                  <option value="Admin">Admin</option>
                </select>
                <select
                  value={filterDepartment}
                  onChange={(e) => setFilterDepartment(e.target.value)}
                  style={{
                    backgroundColor: 'var(--card-bg-color)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '6px',
                    padding: '8px 12px',
                    fontSize: '14px',
                    color: 'var(--primary-text-color)',
                    cursor: 'pointer'
                  }}
                >
                  <option value="all">All Departments</option>
                  {departments?.map((dept: any) => (
                    <option key={dept.id} value={dept.id}>{dept.name}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Team Members List - Meta Style */}
            <div className="space-y-4">
              {filteredUsers.map((member: any) => {
                const performance = getUserPerformance(member.id);
                const department = departments?.find((d: any) => d.id === member.departmentId);
                const branch = branches?.find((b: any) => b.id === member.branchId);
                
                return (
                  <div key={member.id} className="meta-card">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div 
                          className="w-12 h-12 rounded-full flex items-center justify-center text-white font-semibold"
                          style={{ backgroundColor: 'var(--secondary-text-color)' }}
                        >
                          {member.name?.[0]?.toUpperCase()}
                        </div>
                        <div className="flex-1">
                          <h3 className="font-semibold" style={{ color: 'var(--primary-text-color)' }}>
                            {member.name}
                          </h3>
                          <p className="text-sm" style={{ color: 'var(--secondary-text-color)' }}>
                            {member.role} {member.jobTitle ? `• ${member.jobTitle}` : ''}
                          </p>
                          <div className="flex items-center gap-4 text-xs mt-1" style={{ color: 'var(--secondary-text-color)' }}>
                            <span>{member.email}</span>
                            <span>{department?.name || 'No Department'}</span>
                            <span>{branch?.name || 'No Branch'}</span>
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-4">
                        <div className="text-center">
                          <div className="text-lg font-semibold" style={{ color: 'var(--primary-text-color)' }}>
                            {performance.completionRate}%
                          </div>
                          <div className="text-xs" style={{ color: 'var(--secondary-text-color)' }}>Completion</div>
                        </div>
                        <div className="text-center">
                          <div className="text-lg font-semibold" style={{ color: 'var(--primary-text-color)' }}>
                            {performance.averageRating}
                          </div>
                          <div className="text-xs" style={{ color: 'var(--secondary-text-color)' }}>Rating</div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Performance Tab - Meta Style */}
        {activeTab === 'performance' && (
          <div className="meta-card">
            <h3 className="text-lg font-semibold mb-4" style={{ color: 'var(--primary-text-color)' }}>
              Team Performance Overview
            </h3>
            <p style={{ color: 'var(--secondary-text-color)' }}>
              Performance analytics and insights for team members
            </p>
          </div>
        )}

        {/* Analytics Tab - Meta Style */}
        {activeTab === 'analytics' && (
          <div className="meta-card">
            <h3 className="text-lg font-semibold mb-4" style={{ color: 'var(--primary-text-color)' }}>
              Team Analytics
            </h3>
            <p style={{ color: 'var(--secondary-text-color)' }}>
              Advanced analytics and reporting for team management
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default TeamManagementDashboard;