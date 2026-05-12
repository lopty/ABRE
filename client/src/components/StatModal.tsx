import React from 'react';
import { X, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { useCurrency } from '../contexts/CurrencyContext';

interface StatModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  data: any[];
  type: 'tasks' | 'users' | 'revenue' | 'performance';
}

const StatModal: React.FC<StatModalProps> = ({ isOpen, onClose, title, data, type }) => {
  const { formatCurrency } = useCurrency();
  
  if (!isOpen) return null;

  const renderContent = () => {
    switch (type) {
      case 'tasks':
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-blue-900/20 p-4 rounded-xl">
                <h4 className="font-semibold text-blue-700 dark:text-blue-300 mb-2">Status Breakdown</h4>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-400">Completed</span>
                    <span className="font-semibold text-green-600 dark:text-green-400">
                      {data.filter(task => task.status === 'Completed').length}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-400">In Progress</span>
                    <span className="font-semibold text-blue-600 dark:text-blue-400">
                      {data.filter(task => task.status === 'In Progress').length}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-400">Pending</span>
                    <span className="font-semibold text-yellow-600 dark:text-yellow-400">
                      {data.filter(task => task.status === 'Pending').length}
                    </span>
                  </div>
                </div>
              </div>
              
              <div className="bg-purple-900/20 p-4 rounded-xl">
                <h4 className="font-semibold text-purple-700 dark:text-purple-300 mb-2">Priority Breakdown</h4>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-400">High Priority</span>
                    <span className="font-semibold text-red-600 dark:text-red-400">
                      {data.filter(task => task.priority === 'High').length}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-400">Medium Priority</span>
                    <span className="font-semibold text-yellow-600 dark:text-yellow-400">
                      {data.filter(task => task.priority === 'Medium').length}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-400">Low Priority</span>
                    <span className="font-semibold text-green-600 dark:text-green-400">
                      {data.filter(task => task.priority === 'Low').length}
                    </span>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="max-h-64 overflow-y-auto">
              <h4 className="font-semibold text-white mb-3">Recent Tasks</h4>
              {data.length > 0 ? (
                <div className="space-y-2">
                  {data.slice(0, 10).map((task, index) => (
                    <div key={task.id || index} className="flex items-center justify-between p-3 bg-gray-700/50 rounded-lg">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-white truncate">{task.title}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">{task.type} • {task.priority} Priority</p>
                      </div>
                      <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                        task.status === 'Completed' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' :
                        task.status === 'In Progress' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' :
                        'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300'
                      }`}>
                        {task.status}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-4 text-gray-500 dark:text-gray-400">
                  No tasks available
                </div>
              )}
            </div>
          </div>
        );
        
      case 'users':
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-green-900/20 p-4 rounded-xl">
                <h4 className="font-semibold text-green-700 dark:text-green-300 mb-2">Role Distribution</h4>
                <div className="space-y-2">
                  {['Manager', 'Branch Manager', 'Coordinator', 'Employee', 'Intern'].map(role => (
                    <div key={role} className="flex justify-between">
                      <span className="text-sm text-gray-400">{role}</span>
                      <span className="font-semibold text-green-600 dark:text-green-400">
                        {data.filter(user => user.role === role).length}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              
              <div className="bg-blue-900/20 p-4 rounded-xl">
                <h4 className="font-semibold text-blue-700 dark:text-blue-300 mb-2">Activity Status</h4>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-400">Active Today</span>
                    <span className="font-semibold text-green-600 dark:text-green-400">
                      {data.filter(user => user.lastLogin && new Date(user.lastLogin).toDateString() === new Date().toDateString()).length}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-400">This Week</span>
                    <span className="font-semibold text-blue-600 dark:text-blue-400">
                      {data.filter(user => {
                        if (!user.lastLogin) return false;
                        const lastLogin = new Date(user.lastLogin);
                        const weekAgo = new Date();
                        weekAgo.setDate(weekAgo.getDate() - 7);
                        return lastLogin >= weekAgo;
                      }).length}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-400">Inactive</span>
                    <span className="font-semibold text-gray-400">
                      {data.filter(user => !user.lastLogin).length}
                    </span>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="max-h-64 overflow-y-auto">
              <h4 className="font-semibold text-white mb-3">Team Members</h4>
              {data.length > 0 ? (
                <div className="space-y-2">
                  {data.map((user, index) => (
                    <div key={user.id || index} className="flex items-center justify-between p-3 bg-gray-700/50 rounded-lg">
                      <div className="flex items-center space-x-3">
                        <div className="avatar h-8 w-8">
                          <span className="text-xs font-semibold">
                            {user.name?.charAt(0).toUpperCase() || 'U'}
                          </span>
                        </div>
                        <div>
                          <p className="text-sm font-medium text-white">{user.name}</p>
                          <p className="text-xs text-gray-500 dark:text-gray-400">{user.role}</p>
                        </div>
                      </div>
                      <div className={`w-2 h-2 rounded-full ${
                        user.lastLogin && new Date(user.lastLogin).toDateString() === new Date().toDateString()
                          ? 'bg-green-500'
                          : 'bg-gray-400'
                      }`}></div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-4 text-gray-500 dark:text-gray-400">
                  No users available
                </div>
              )}
            </div>
          </div>
        );
        
      case 'revenue':
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-green-900/20 p-4 rounded-xl">
                <h4 className="font-semibold text-green-700 dark:text-green-300 mb-2">Revenue Summary</h4>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-400">Total Revenue</span>
                    <span className="font-semibold text-green-600 dark:text-green-400">
                      {formatCurrency(data.filter(task => task.type === 'Sales' && task.salesApproved && parseFloat(task.salesApproved) > 0).reduce((sum, task) => sum + parseFloat(task.salesApproved), 0))}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-400">Sales Tasks</span>
                    <span className="font-semibold text-blue-600 dark:text-blue-400">
                      {data.filter(task => task.type === 'Sales' && task.salesApproved && parseFloat(task.salesApproved) > 0).length}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-400">Average Deal Size</span>
                    <span className="font-semibold text-purple-400">
                      {formatCurrency((() => {
                        const approvedSales = data.filter(task => task.type === 'Sales' && task.salesApproved && parseFloat(task.salesApproved) > 0);
                        return approvedSales.length > 0 ? (approvedSales.reduce((sum, task) => sum + parseFloat(task.salesApproved), 0) / approvedSales.length) : 0;
                      })())}
                    </span>
                  </div>
                </div>
              </div>
              
              <div className="bg-blue-900/20 p-4 rounded-xl">
                <h4 className="font-semibold text-blue-700 dark:text-blue-300 mb-2">Performance Metrics</h4>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-400">Completed Sales</span>
                    <span className="font-semibold text-green-600 dark:text-green-400">
                      {data.filter(task => task.type === 'Sales' && task.status === 'Completed').length}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-400">Pending Sales</span>
                    <span className="font-semibold text-yellow-600 dark:text-yellow-400">
                      {data.filter(task => task.type === 'Sales' && task.status !== 'Completed').length}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-400">Conversion Rate</span>
                    <span className="font-semibold text-blue-600 dark:text-blue-400">
                      {data.filter(task => task.type === 'Sales').length > 0 ? 
                        Math.round((data.filter(task => task.type === 'Sales' && task.status === 'Completed').length / data.filter(task => task.type === 'Sales').length) * 100) : 0}%
                    </span>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="max-h-64 overflow-y-auto">
              <h4 className="font-semibold text-white mb-3">Sales Tasks</h4>
              {data.filter(task => task.type === 'Sales').length > 0 ? (
                <div className="space-y-2">
                  {data.filter(task => task.type === 'Sales').slice(0, 10).map((task, index) => (
                    <div key={task.id || index} className="flex items-center justify-between p-3 bg-gray-700/50 rounded-lg">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-white truncate">{task.title}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">Revenue: AED {parseFloat(task.salesApproved || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                      </div>
                      <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                        task.status === 'Completed' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' :
                        task.status === 'In Progress' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' :
                        'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300'
                      }`}>
                        {task.status}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-4 text-gray-500 dark:text-gray-400">
                  No sales tasks available
                </div>
              )}
            </div>
          </div>
        );
        
      case 'performance':
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-purple-900/20 p-4 rounded-xl">
                <h4 className="font-semibold text-purple-700 dark:text-purple-300 mb-2">Team Performance</h4>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-400">High Performers</span>
                    <span className="font-semibold text-green-600 dark:text-green-400">
                      {data.filter(user => {
                        const userTasks = data.filter(t => t.assigneeId === user.id);
                        if (userTasks.length === 0) return false;
                        const completionRate = userTasks.filter(t => t.status === 'Completed').length / userTasks.length;
                        return completionRate >= 0.8;
                      }).length}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-400">Average Performers</span>
                    <span className="font-semibold text-yellow-600 dark:text-yellow-400">
                      {data.filter(user => {
                        const userTasks = data.filter(t => t.assigneeId === user.id);
                        if (userTasks.length === 0) return false;
                        const completionRate = userTasks.filter(t => t.status === 'Completed').length / userTasks.length;
                        return completionRate >= 0.5 && completionRate < 0.8;
                      }).length}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-400">Needs Support</span>
                    <span className="font-semibold text-red-600 dark:text-red-400">
                      {data.filter(user => {
                        const userTasks = data.filter(t => t.assigneeId === user.id);
                        if (userTasks.length === 0) return true;
                        const completionRate = userTasks.filter(t => t.status === 'Completed').length / userTasks.length;
                        return completionRate < 0.5;
                      }).length}
                    </span>
                  </div>
                </div>
              </div>
              
              <div className="bg-orange-900/20 p-4 rounded-xl">
                <h4 className="font-semibold text-orange-700 dark:text-orange-300 mb-2">Task Metrics</h4>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-400">On-Time Delivery</span>
                    <span className="font-semibold text-green-600 dark:text-green-400">
                      {data.filter(task => task.status === 'Completed' && task.dueDate && new Date(task.updatedAt) <= new Date(task.dueDate)).length}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-400">Overdue Tasks</span>
                    <span className="font-semibold text-red-600 dark:text-red-400">
                      {data.filter(task => task.status !== 'Completed' && task.dueDate && new Date() > new Date(task.dueDate)).length}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-400">Average Rating</span>
                    <span className="font-semibold text-blue-600 dark:text-blue-400">
                      {data.filter(task => task.rating).length > 0 ? 
                        (data.reduce((sum, task) => sum + (task.rating || 0), 0) / data.filter(task => task.rating).length).toFixed(1) : 'N/A'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="max-h-64 overflow-y-auto">
              <h4 className="font-semibold text-white mb-3">Performance Insights</h4>
              <div className="space-y-2">
                {data.filter(user => user.id).slice(0, 10).map((user, index) => {
                  const userTasks = data.filter(t => t.assigneeId === user.id);
                  const completionRate = userTasks.length > 0 ? (userTasks.filter(t => t.status === 'Completed').length / userTasks.length * 100) : 0;
                  const avgRating = userTasks.filter(t => t.rating).length > 0 ? 
                    userTasks.reduce((sum, t) => sum + (t.rating || 0), 0) / userTasks.filter(t => t.rating).length : 0;
                  
                  return (
                    <div key={user.id || index} className="flex items-center justify-between p-3 bg-gray-700/50 rounded-lg">
                      <div className="flex items-center space-x-3">
                        <div className="avatar h-8 w-8">
                          <span className="text-xs font-semibold">
                            {user.name?.charAt(0).toUpperCase() || 'U'}
                          </span>
                        </div>
                        <div>
                          <p className="text-sm font-medium text-white">{user.name}</p>
                          <p className="text-xs text-gray-500 dark:text-gray-400">
                            {completionRate.toFixed(0)}% completion • {avgRating > 0 ? `${avgRating.toFixed(1)} rating` : 'No ratings'}
                          </p>
                        </div>
                      </div>
                      <div className={`px-2 py-1 text-xs font-medium rounded-full ${
                        completionRate >= 80 ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' :
                        completionRate >= 50 ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300' :
                        'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'
                      }`}>
                        {completionRate >= 80 ? 'High' : completionRate >= 50 ? 'Average' : 'Low'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        );
        
      default:
        return (
          <div className="text-center py-8">
            <p className="text-gray-500 dark:text-gray-400">Detailed view coming soon...</p>
          </div>
        );
    }
  };

  return (
    <div className="monday-modal">
      <div className="teams-modal w-full max-w-4xl max-h-[80vh] overflow-hidden animate-scale-in">
        <div className="monday-modal-header">
          <h2 className="text-xl font-bold text-white">{title} Details</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-700 rounded-xl transition-colors duration-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        
        <div className="p-6 overflow-y-auto max-h-[calc(80vh-120px)]">
          {renderContent()}
        </div>
      </div>
    </div>
  );
};

export default StatModal;