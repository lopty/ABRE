import React, { useState } from 'react';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../contexts/AuthContext';
import { useCurrency } from '../contexts/CurrencyContext';
import { 
  Award, 
  TrendingUp, 
  Users, 
  Building, 
  GitBranch, 
  ChevronRight, 
  Star, 
  BarChart3, 
  Target, 
  DollarSign 
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line } from 'recharts';
import PremiumIcon from './PremiumIcon';

interface PerformanceSectionProps {
  onDrillDown?: (type: 'branch' | 'department' | 'individual', id?: string) => void;
}

const PerformanceSection: React.FC<PerformanceSectionProps> = ({ onDrillDown }) => {
  const { user } = useAuth();
  const { formatCurrency } = useCurrency();
  const [viewType, setViewType] = useState<'branch' | 'department' | 'individual'>('branch');
  const [selectedBranch, setSelectedBranch] = useState<string | null>(null);
  const [selectedDepartment, setSelectedDepartment] = useState<string | null>(null);
  
  const { data: branches } = useApi('/api/branches');
  const { data: departments } = useApi('/api/departments');
  const { data: users } = useApi('/api/users');
  const { data: tasks } = useApi('/api/tasks');

  // Get branch performance data
  const getBranchPerformanceData = () => {
    if (!branches || !users || !tasks) return [];
    
    return branches.map((branch: any) => {
      // Get users in this branch
      const branchUsers = users.filter((u: any) => u.branchId === branch.id);
      const userIds = branchUsers.map((u: any) => u.id);
      
      // Get tasks for these users
      const branchTasks = tasks.filter((t: any) => userIds.includes(t.assigneeId));
      const completedTasks = branchTasks.filter((t: any) => t.status === 'Completed');
      
      // Calculate performance metrics
      const totalTasks = branchTasks.length;
      const completionRate = totalTasks > 0 ? Math.round((completedTasks.length / totalTasks) * 100) : 0;
      
      // Calculate average rating
      const ratedTasks = completedTasks.filter((t: any) => t.rating > 0);
      const totalRating = ratedTasks.reduce((sum: number, t: any) => sum + t.rating, 0);
      const averageRating = ratedTasks.length > 0 ? totalRating / ratedTasks.length : 0;
      
      // Calculate sales revenue - only approved amounts
      const salesRevenue = branchTasks
        .filter((t: any) => t.type === 'Sales' && t.salesApproved && parseFloat(t.salesApproved) > 0)
        .reduce((sum: number, t: any) => sum + parseFloat(t.salesApproved || '0'), 0);
      
      return {
        id: branch.id,
        name: branch.name,
        performance: completionRate,
        rating: Math.round(averageRating * 20), // Convert to percentage
        revenue: salesRevenue,
        employees: branchUsers.length,
        tasks: totalTasks,
        completed: completedTasks.length
      };
    }).sort((a: any, b: any) => b.performance - a.performance);
  };

  // Get department performance data
  const getDepartmentPerformanceData = () => {
    if (!departments || !users || !tasks || !selectedBranch) return [];
    
    return departments
      .filter((dept: any) => dept.branchId === selectedBranch)
      .map((dept: any) => {
        // Get users in this department
        const deptUsers = users.filter((u: any) => u.departmentId === dept.id);
        const userIds = deptUsers.map((u: any) => u.id);
        
        // Get tasks for these users
        const deptTasks = tasks.filter((t: any) => userIds.includes(t.assigneeId));
        const completedTasks = deptTasks.filter((t: any) => t.status === 'Completed');
        
        // Calculate performance metrics
        const totalTasks = deptTasks.length;
        const completionRate = totalTasks > 0 ? Math.round((completedTasks.length / totalTasks) * 100) : 0;
        
        // Calculate average rating
        const ratedTasks = completedTasks.filter((t: any) => t.rating > 0);
        const totalRating = ratedTasks.reduce((sum: number, t: any) => sum + t.rating, 0);
        const averageRating = ratedTasks.length > 0 ? totalRating / ratedTasks.length : 0;
        
        // Calculate sales revenue - only approved amounts
        const salesRevenue = deptTasks
          .filter((t: any) => t.type === 'Sales' && t.salesApproved && parseFloat(t.salesApproved) > 0)
          .reduce((sum: number, t: any) => sum + parseFloat(t.salesApproved || '0'), 0);
        
        return {
          id: dept.id,
          name: dept.name,
          performance: completionRate,
          rating: Math.round(averageRating * 20), // Convert to percentage
          revenue: salesRevenue,
          employees: deptUsers.length,
          tasks: totalTasks,
          completed: completedTasks.length
        };
      }).sort((a: any, b: any) => b.performance - a.performance);
  };

  // Get individual performance data
  const getIndividualPerformanceData = () => {
    if (!users || !tasks || !selectedDepartment) return [];
    
    return users
      .filter((u: any) => u.departmentId === selectedDepartment)
      .map((user: any) => {
        // Get tasks for this user
        const userTasks = tasks.filter((t: any) => t.assigneeId === user.id);
        const completedTasks = userTasks.filter((t: any) => t.status === 'Completed');
        
        // Calculate performance metrics
        const totalTasks = userTasks.length;
        const completionRate = totalTasks > 0 ? Math.round((completedTasks.length / totalTasks) * 100) : 0;
        
        // Calculate average rating
        const ratedTasks = completedTasks.filter((t: any) => t.rating > 0);
        const totalRating = ratedTasks.reduce((sum: number, t: any) => sum + t.rating, 0);
        const averageRating = ratedTasks.length > 0 ? totalRating / ratedTasks.length : 0;
        
        // Calculate sales revenue - only approved amounts
        const salesRevenue = userTasks
          .filter((t: any) => t.type === 'Sales' && t.salesApproved && parseFloat(t.salesApproved) > 0)
          .reduce((sum: number, t: any) => sum + parseFloat(t.salesApproved || '0'), 0);
        
        return {
          id: user.id,
          name: user.name,
          role: user.role,
          performance: completionRate,
          rating: Math.round(averageRating * 20), // Convert to percentage
          revenue: salesRevenue,
          tasks: totalTasks,
          completed: completedTasks.length
        };
      }).sort((a: any, b: any) => b.performance - a.performance);
  };

  const handleBranchSelect = (branchId: string) => {
    setSelectedBranch(branchId);
    setViewType('department');
    if (onDrillDown) onDrillDown('branch', branchId);
  };

  const handleDepartmentSelect = (departmentId: string) => {
    setSelectedDepartment(departmentId);
    setViewType('individual');
    if (onDrillDown) onDrillDown('department', departmentId);
  };

  const handleIndividualSelect = (userId: string) => {
    if (onDrillDown) onDrillDown('individual', userId);
  };

  const getBranchName = (branchId: string) => {
    if (!branches) return 'Unknown Branch';
    const branch = branches.find((b: any) => b.id === branchId);
    return branch ? branch.name : 'Unknown Branch';
  };

  const getDepartmentName = (departmentId: string) => {
    if (!departments) return 'Unknown Department';
    const department = departments.find((d: any) => d.id === departmentId);
    return department ? department.name : 'Unknown Department';
  };

  const renderBreadcrumbs = () => {
    return (
      <div className="flex items-center space-x-2 text-sm mb-6">
        <button
          onClick={() => {
            setViewType('branch');
            setSelectedBranch(null);
            setSelectedDepartment(null);
          }}
          className={`flex items-center space-x-1 px-3 py-1 rounded-lg transition-colors duration-200 ${
            viewType === 'branch'
              ? 'bg-blue-900/30 text-blue-300 dark:bg-blue-900/30 dark:text-blue-300 font-semibold'
              : 'text-gray-400 hover:bg-gray-800/50'
          }`}
        >
          <div className="w-4 h-4 rounded-full flex items-center justify-center bg-gradient-to-br from-blue-500 to-blue-600 shadow-sm">
            <Building className="h-2.5 w-2.5 text-white" strokeWidth={1.5} />
          </div>
          <span>Branches</span>
        </button>
        
        {selectedBranch && (
          <>
            <ChevronRight className="h-4 w-4 text-gray-400" />
            <button
              onClick={() => {
                setViewType('department');
                setSelectedDepartment(null);
              }}
              className={`flex items-center space-x-1 px-3 py-1 rounded-lg transition-colors duration-200 ${
                viewType === 'department'
                  ? 'bg-green-900/30 text-green-300 dark:bg-green-900/30 dark:text-green-300 font-semibold'
                  : 'text-gray-400 hover:bg-gray-800/50'
              }`}
            >
              <div className="w-4 h-4 rounded-full flex items-center justify-center bg-gradient-to-br from-green-500 to-green-600 shadow-sm">
                <GitBranch className="h-2.5 w-2.5 text-white" strokeWidth={1.5} />
              </div>
              <span>{getBranchName(selectedBranch)}</span>
            </button>
          </>
        )}
        
        {selectedDepartment && (
          <>
            <ChevronRight className="h-4 w-4 text-gray-400" />
            <button
              onClick={() => {
                setViewType('individual');
              }}
              className={`flex items-center space-x-1 px-3 py-1 rounded-lg transition-colors duration-200 ${
                viewType === 'individual'
                  ? 'bg-purple-900/30 text-purple-300 dark:bg-purple-900/30 dark:text-purple-300 font-semibold'
                  : 'text-gray-400 hover:bg-gray-800/50'
              }`}
            >
              <div className="w-4 h-4 rounded-full flex items-center justify-center bg-gradient-to-br from-purple-500 to-purple-600 shadow-sm">
                <Users className="h-2.5 w-2.5 text-white" strokeWidth={1.5} />
              </div>
              <span>{getDepartmentName(selectedDepartment)}</span>
            </button>
          </>
        )}
      </div>
    );
  };

  const renderPerformanceData = () => {
    let data;
    let dataKey = 'performance';
    let nameKey = 'name';
    let barColor = '#3B82F6'; // Blue
    
    if (viewType === 'branch') {
      data = getBranchPerformanceData();
    } else if (viewType === 'department') {
      data = getDepartmentPerformanceData();
      barColor = '#10B981'; // Green
    } else {
      data = getIndividualPerformanceData();
      barColor = '#8B5CF6'; // Purple
    }
    
    if (!data || data.length === 0) {
      return (
        <div className="text-center py-8">
          <div className="w-16 h-16 rounded-full flex items-center justify-center bg-gradient-to-br from-gray-400 to-gray-500 mx-auto mb-3 shadow-lg">
            <BarChart3 className="h-8 w-8 text-white" strokeWidth={1.5} />
          </div>
          <p className="text-gray-500 dark:text-gray-400">No performance data available</p>
        </div>
      );
    }
    
    return (
      <div className="h-80">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
            <CartesianGrid strokeDasharray="1 1" stroke="#4b5563" strokeOpacity={0.3} />
            <XAxis 
              dataKey={nameKey} 
              tick={{ fontSize: 12, fill: '#d1d5db' }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis 
              tick={{ fontSize: 12, fill: '#d1d5db' }}
              axisLine={false}
              tickLine={false}
              domain={[0, 100]}
              tickFormatter={(value) => `${value}%`}
            />
            <Tooltip 
              formatter={(value) => [`${value}%`, 'Performance']}
              contentStyle={{
                backgroundColor: '#374151',
                border: 'none',
                borderRadius: '12px',
                boxShadow: '0 10px 25px rgba(0, 0, 0, 0.3)',
                color: '#fff'
              }}
            />
            <Bar 
              dataKey={dataKey} 
              fill={viewType === 'branch' ? 'url(#gradientBlue)' : viewType === 'department' ? 'url(#gradientGreen)' : 'url(#gradientPurple)'}
              radius={[8, 8, 0, 0]}
              onClick={(data) => {
                if (viewType === 'branch') {
                  handleBranchSelect(data.id);
                } else if (viewType === 'department') {
                  handleDepartmentSelect(data.id);
                } else if (viewType === 'individual') {
                  handleIndividualSelect(data.id);
                }
              }}
              cursor="pointer"
            />
            <defs>
              <linearGradient id="gradientBlue" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#3b82f6" />
                <stop offset="100%" stopColor="#1d4ed8" />
              </linearGradient>
              <linearGradient id="gradientGreen" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#22c55e" />
                <stop offset="100%" stopColor="#16a34a" />
              </linearGradient>
              <linearGradient id="gradientPurple" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#8b5cf6" />
                <stop offset="100%" stopColor="#7c3aed" />
              </linearGradient>
            </defs>
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  };

  const renderPerformanceCards = () => {
    let data;
    
    if (viewType === 'branch') {
      data = getBranchPerformanceData();
    } else if (viewType === 'department') {
      data = getDepartmentPerformanceData();
    } else {
      data = getIndividualPerformanceData();
    }
    
    if (!data || data.length === 0) {
      return (
        <div className="text-center py-8">
          <div className="w-16 h-16 rounded-full flex items-center justify-center bg-gradient-to-br from-gray-400 to-gray-500 mx-auto mb-3 shadow-lg">
            <BarChart3 className="h-8 w-8 text-white" strokeWidth={1.5} />
          </div>
          <p className="text-gray-500 dark:text-gray-400">No performance data available</p>
        </div>
      );
    }
    
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {data.slice(0, 6).map((item: any) => (
          <div 
            key={item.id}
            className="meta-card p-4 hover:shadow-lg transition-all duration-200 cursor-pointer"
            onClick={() => {
              if (viewType === 'branch') {
                handleBranchSelect(item.id);
              } else if (viewType === 'department') {
                handleDepartmentSelect(item.id);
              } else if (viewType === 'individual') {
                handleIndividualSelect(item.id);
              }
            }}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-3">
                <div className={`p-2 rounded-lg ${
                  viewType === 'branch' 
                    ? 'bg-blue-900/30' 
                    : viewType === 'department'
                    ? 'bg-green-900/30'
                    : 'bg-purple-100 dark:bg-purple-900/30'
                }`}>
                  {viewType === 'branch' 
                    ? <div className="w-8 h-8 rounded-full flex items-center justify-center bg-gradient-to-br from-blue-500 to-blue-600 shadow-sm">
                        <Building className="h-4 w-4 text-white" strokeWidth={1.5} />
                      </div>
                    : viewType === 'department'
                    ? <div className="w-8 h-8 rounded-full flex items-center justify-center bg-gradient-to-br from-green-500 to-green-600 shadow-sm">
                        <GitBranch className="h-4 w-4 text-white" strokeWidth={1.5} />
                      </div>
                    : <div className="w-8 h-8 rounded-full flex items-center justify-center bg-gradient-to-br from-purple-500 to-purple-600 shadow-sm">
                        <Users className="h-4 w-4 text-white" strokeWidth={1.5} />
                      </div>
                  }
                </div>
                <h3 className="text-sm font-semibold text-white truncate max-w-[150px]">{item.name}</h3>
              </div>
              <div className={`flex items-center space-x-1 px-2 py-1 rounded-full text-xs font-semibold ${
                item.performance >= 80 
                  ? 'bg-green-900/30 text-green-300 dark:bg-green-900/30 dark:text-green-300' 
                  : item.performance >= 60
                  ? 'bg-blue-900/30 text-blue-300 dark:bg-blue-900/30 dark:text-blue-300'
                  : item.performance >= 40
                  ? 'bg-yellow-900/30 text-yellow-300 dark:bg-yellow-900/30 dark:text-yellow-300'
                  : 'bg-red-900/30 text-red-300 dark:bg-red-900/30 dark:text-red-300'
              }`}>
                <TrendingUp className="h-3 w-3" strokeWidth={1.5} />
                <span>{item.performance}%</span>
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-2 mb-3">
              <div className="bg-gray-700/50 p-2 rounded-lg text-center">
                <span className="text-xs text-gray-500 dark:text-gray-400">Tasks</span>
                <p className="text-sm font-semibold text-white">{item.tasks}</p>
              </div>
              <div className="bg-gray-700/50 p-2 rounded-lg text-center">
                <span className="text-xs text-gray-500 dark:text-gray-400">Completed</span>
                <p className="text-sm font-semibold text-green-600 dark:text-green-400">{item.completed}</p>
              </div>
            </div>
            
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-1">
                <div className="w-5 h-5 rounded-full flex items-center justify-center bg-gradient-to-br from-green-500 to-green-600 shadow-sm">
                  <DollarSign className="h-3 w-3 text-white" strokeWidth={1.5} />
                </div>
                <span className="text-sm font-semibold text-white">{formatCurrency(item.revenue)}</span>
              </div>
              <ChevronRight className="h-4 w-4 text-gray-400" strokeWidth={1.5} />
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold text-white">Performance Analysis</h2>
        <div className="flex items-center space-x-2">
          <div className="w-3 h-3 bg-blue-500 rounded-full animate-pulse"></div>
          <span className="text-sm text-gray-400">Live Data</span>
        </div>
      </div>
      
      {renderBreadcrumbs()}
      
      <div className="space-y-8">
        {renderPerformanceData()}
        
        <div>
          <h3 className="text-lg font-semibold text-white mb-4">
            {viewType === 'branch' 
              ? 'Top Performing Branches' 
              : viewType === 'department' 
              ? `Departments in ${selectedBranch ? getBranchName(selectedBranch) : 'Branch'}`
              : `Team Members in ${selectedDepartment ? getDepartmentName(selectedDepartment) : 'Department'}`
            }
          </h3>
          {renderPerformanceCards()}
        </div>
      </div>
    </div>
  );
};

export default PerformanceSection;