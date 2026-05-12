import React, { useState } from 'react';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../contexts/AuthContext';
import { useCurrency } from '../contexts/CurrencyContext';
import { 
  BarChart3, 
  TrendingUp, 
  Users, 
  Building 
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer } from 'recharts';

const SleekPerformanceSection: React.FC = () => {
  const { user } = useAuth();
  const { formatCurrency } = useCurrency();
  const [viewType, setViewType] = useState<'branches' | 'departments'>('branches');
  
  const { data: branches } = useApi('/api/branches');
  const { data: departments } = useApi('/api/departments');
  const { data: users } = useApi('/api/users');
  const { data: tasks } = useApi('/api/tasks');

  // Get performance data based on view type
  const getPerformanceData = () => {
    if (!branches || !departments || !users || !tasks) return [];
    
    const dataSource = viewType === 'branches' ? branches : departments;
    
    return dataSource.map((item: any) => {
      const itemUsers = viewType === 'branches' 
        ? users.filter((u: any) => u.branchId === item.id)
        : users.filter((u: any) => u.departmentId === item.id);
      
      const userIds = itemUsers.map((u: any) => u.id);
      const itemTasks = tasks.filter((t: any) => userIds.includes(t.assigneeId));
      const completedTasks = itemTasks.filter((t: any) => t.status === 'Completed');
      
      const completionRate = itemTasks.length > 0 ? Math.round((completedTasks.length / itemTasks.length) * 100) : 0;
      
      return {
        name: item.name.length > 12 ? item.name.substring(0, 12) + '...' : item.name,
        fullName: item.name,
        performance: completionRate,
        employees: itemUsers.length,
        tasks: itemTasks.length
      };
    })
    .sort((a: any, b: any) => b.performance - a.performance)
    .slice(0, 6); // Show top 6
  };

  const performanceData = getPerformanceData();

  // Don't render for non-admin users unless they have team data
  if (user?.role !== 'Admin' && (!performanceData || performanceData.length === 0)) {
    return null;
  }

  return (
    <div className="meta-card" style={{ marginBottom: '32px' }}>
      <div className="p-5" style={{ borderBottom: '1px solid var(--border-color)' }}>
        <h2 className="meta-font" style={{ 
          fontSize: '16px', 
          fontWeight: '600', 
          color: 'var(--primary-text-color)',
          marginBottom: '4px'
        }}>Performance Analysis</h2>
        <p style={{ 
          fontSize: '14px', 
          color: 'var(--secondary-text-color)' 
        }}>Completion rates across units</p>
      </div>
      <div className="p-5">
      <div className="flex items-center justify-between mb-6">
        <div>
        </div>
        
        {/* View Toggle */}
        <div className="flex bg-gray-800 rounded-lg p-1">
          <button
            onClick={() => setViewType('branches')}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
              viewType === 'branches'
                ? 'bg-gray-700 text-white shadow-sm'
                : 'text-gray-400 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            <Building className="h-3 w-3 mr-1 inline" />
            Branches
          </button>
          <button
            onClick={() => setViewType('departments')}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
              viewType === 'departments'
                ? 'bg-gray-700 text-white shadow-sm'
                : 'text-gray-400 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            <Users className="h-3 w-3 mr-1 inline" />
            Departments
          </button>
        </div>
      </div>

      {performanceData.length > 0 ? (
        <div className="space-y-4">
          {/* Chart */}
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={performanceData} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
                <XAxis 
                  dataKey="name" 
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#6b7280' }}
                />
                <YAxis 
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#6b7280' }}
                  domain={[0, 100]}
                />
                <Bar 
                  dataKey="performance" 
                  fill="#3b82f6" 
                  radius={[2, 2, 0, 0]}
                  className="opacity-80 hover:opacity-100"
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Performance List */}
          <div className="space-y-2">
            {performanceData.slice(0, 4).map((item: any, index: number) => (
              <div key={index} className="flex items-center justify-between py-2">
                <div className="flex items-center gap-3">
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium text-white ${
                    index === 0 ? 'bg-yellow-500' :
                    index === 1 ? 'bg-gray-400' :
                    index === 2 ? 'bg-orange-500' : 'bg-gray-300'
                  }`}>
                    {index + 1}
                  </div>
                  <div>
                    <div className="text-sm font-medium text-white">
                      {item.fullName}
                    </div>
                    <div className="text-xs text-gray-500 dark:text-gray-400">
                      {item.employees} members • {item.tasks} tasks
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-semibold text-white">
                    {item.performance}%
                  </div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">
                    completion
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="text-center py-8">
          <BarChart3 className="h-12 w-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
          <p className="text-sm text-gray-500 dark:text-gray-400">No performance data available</p>
          <p className="text-xs text-gray-400 dark:text-gray-500">Complete tasks to see analytics</p>
        </div>
      )}
      </div>
    </div>
  );
};

export default SleekPerformanceSection;