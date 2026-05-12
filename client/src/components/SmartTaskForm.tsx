import React, { useState, useEffect } from 'react';
import { SmartTaskCreator, type SmartTaskSuggestion } from '../utils/smartSuggestionEngine';
import { useApi, apiCall } from '../hooks/useApi';
import { useAuth } from '../contexts/AuthContext';
import { 
  X, 
  Zap, 
  User, 
  Calendar, 
  Flag, 
  Lightbulb,
  ChevronDown,
  Save,
  AlertCircle
} from 'lucide-react';
import toast from 'react-hot-toast';

interface SmartTaskFormProps {
  isOpen: boolean;
  onClose: () => void;
  onTaskCreated: () => void;
}

const SmartTaskForm: React.FC<SmartTaskFormProps> = ({ isOpen, onClose, onTaskCreated }) => {
  const { user, token } = useAuth();
  const { data: tasks } = useApi('/api/tasks');
  const { data: users } = useApi('/api/users');
  const { data: branches } = useApi('/api/branches');
  const { data: departments } = useApi('/api/departments');

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    assigneeId: '',
    type: 'Operations',
    priority: 'Medium',
    dueDate: ''
  });

  const [smartSuggestions, setSmartSuggestions] = useState<SmartTaskSuggestion>({});
  const [isCreating, setIsCreating] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(true);

  const smartCreator = new SmartTaskCreator(tasks || [], users || []);

  useEffect(() => {
    if (formData.title.length > 2) {
      const suggestions = smartCreator.generateSmartSuggestions(formData.title);
      setSmartSuggestions(suggestions);
    } else {
      setSmartSuggestions({});
    }
  }, [formData.title, tasks, users]);

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const applySuggestion = (field: keyof SmartTaskSuggestion) => {
    const suggestion = smartSuggestions[field];
    if (suggestion && typeof suggestion === 'string') {
      setFormData(prev => ({ ...prev, [field]: suggestion }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCreating(true);

    try {
      await apiCall('/api/tasks', {
        method: 'POST',
        token: token!,
        body: {
          ...formData,
          assignerId: user?.id,
          status: 'Pending',
          salesAmount: '0',
          salesAchieved: '0',
          salesApproved: '0',
          salesPendingApproval: '0'
        }
      });

      toast.success('Smart task created successfully!');
      onTaskCreated();
      onClose();
      
      // Reset form
      setFormData({
        title: '',
        description: '',
        assigneeId: '',
        type: 'Operations',
        priority: 'Medium',
        dueDate: ''
      });
    } catch (error) {
      console.error('Error creating task:', error);
      toast.error('Failed to create task');
    } finally {
      setIsCreating(false);
    }
  };

  const getAssigneeInfo = (userId: string) => {
    const assignee = users?.find((u: any) => u.id === userId);
    if (!assignee) return null;

    const activeTasks = tasks?.filter((task: any) => 
      task.assigneeId === userId && 
      task.status !== 'Completed'
    ).length || 0;

    const workloadLevel = activeTasks > 5 ? 'high' : activeTasks < 2 ? 'low' : 'medium';
    
    return { assignee, activeTasks, workloadLevel };
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center z-50 py-8 px-4 overflow-y-auto">
      <div className="bg-gray-800 rounded-xl shadow-2xl max-w-4xl w-full h-fit flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-purple-600 to-indigo-600 p-6 text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-white bg-opacity-20 rounded-lg">
                <Zap className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-xl font-bold">Smart Task Creator</h2>
                <p className="text-purple-100 text-sm">AI-powered task creation with intelligent suggestions</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-white hover:bg-opacity-20 rounded-lg transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex flex-1 overflow-hidden">
          {/* Form Section */}
          <div className="flex-1 p-6 overflow-y-auto">
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Title */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Task Title *
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => handleInputChange('title', e.target.value)}
                  className="w-full px-4 py-3 border border-gray-600 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                  placeholder="Start typing to get smart suggestions..."
                  required
                />
                {smartSuggestions.title && smartSuggestions.title !== formData.title && (
                  <div className="mt-2 p-2 bg-purple-900 rounded-md">
                    <button
                      type="button"
                      onClick={() => applySuggestion('title')}
                      className="text-sm text-purple-700 dark:text-purple-300 hover:underline"
                    >
                      💡 Suggested: "{smartSuggestions.title}"
                    </button>
                  </div>
                )}
              </div>

              {/* Description */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Description
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => handleInputChange('description', e.target.value)}
                  rows={3}
                  className="w-full px-4 py-3 border border-gray-600 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                  placeholder="Provide task details..."
                />
              </div>

              {/* Assignee */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  <User className="inline h-4 w-4 mr-1" />
                  Assignee *
                </label>
                <select
                  value={formData.assigneeId}
                  onChange={(e) => handleInputChange('assigneeId', e.target.value)}
                  className="w-full px-4 py-3 border border-gray-600 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                  required
                >
                  <option value="">Select assignee...</option>
                  {users?.filter((u: any) => u.role !== 'Admin').map((user: any) => (
                    <option key={user.id} value={user.id}>
                      {user.name} ({user.role})
                    </option>
                  ))}
                </select>
                
                {smartSuggestions.assignee && !formData.assigneeId && (
                  <div className="mt-2 p-2 bg-blue-900 rounded-md">
                    <button
                      type="button"
                      onClick={() => setFormData(prev => ({ ...prev, assigneeId: smartSuggestions.assignee || '' }))}
                      className="text-sm text-blue-700 dark:text-blue-300 hover:underline"
                    >
                      💡 Suggested: {users?.find((u: any) => u.id === smartSuggestions.assignee)?.name}
                    </button>
                  </div>
                )}

                {formData.assigneeId && (
                  <div className="mt-2">
                    {(() => {
                      const info = getAssigneeInfo(formData.assigneeId);
                      if (!info) return null;

                      return (
                        <div className={`p-2 rounded-md text-sm ${
                          info.workloadLevel === 'high' 
                            ? 'bg-red-900 text-red-700 dark:text-red-300'
                            : info.workloadLevel === 'low'
                            ? 'bg-green-900 text-green-700 dark:text-green-300'
                            : 'bg-yellow-900 text-yellow-700 dark:text-yellow-300'
                        }`}>
                          {info.workloadLevel === 'high' && <AlertCircle className="inline h-4 w-4 mr-1" />}
                          {info.assignee.name} currently has {info.activeTasks} active tasks
                          {info.workloadLevel === 'high' && ' (High workload - consider redistributing)'}
                          {info.workloadLevel === 'low' && ' (Good availability)'}
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Type */}
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Type
                  </label>
                  <select
                    value={formData.type}
                    onChange={(e) => handleInputChange('type', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-600 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                  >
                    <option value="Operations">Operations</option>
                    <option value="Sales">Sales</option>
                  </select>
                </div>

                {/* Priority */}
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    <Flag className="inline h-4 w-4 mr-1" />
                    Priority
                  </label>
                  <select
                    value={formData.priority}
                    onChange={(e) => handleInputChange('priority', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-600 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                  </select>
                  {smartSuggestions.priority && smartSuggestions.priority !== formData.priority && (
                    <div className="mt-1 text-xs text-purple-400">
                      💡 Suggested: {smartSuggestions.priority}
                    </div>
                  )}
                </div>

                {/* Due Date */}
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    <Calendar className="inline h-4 w-4 mr-1" />
                    Due Date *
                  </label>
                  <input
                    type="date"
                    value={formData.dueDate}
                    onChange={(e) => handleInputChange('dueDate', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-600 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                    required
                  />
                  {smartSuggestions.deadline && !formData.dueDate && (
                    <div className="mt-1">
                      <button
                        type="button"
                        onClick={() => applySuggestion('dueDate')}
                        className="text-xs text-purple-400 hover:underline"
                      >
                        💡 Suggested: {new Date(smartSuggestions.deadline).toLocaleDateString()}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Sales Amount (if Sales type) */}
              {formData.type === 'Sales' && (
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Expected Sales Amount
                  </label>
                  <input
                    type="number"
                    value={formData.salesApproved}
                    onChange={(e) => handleInputChange('salesApproved', e.target.value)}
                    className="w-full px-4 py-3 border border-gray-600 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                    placeholder="0.00"
                    step="0.01"
                    min="0"
                  />
                </div>
              )}

              {/* Submit Button */}
              <div className="flex justify-end space-x-3 pt-4">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-6 py-2 border border-gray-600 text-gray-300 rounded-lg hover:bg-gray-700 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="px-6 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-lg hover:from-purple-700 hover:to-indigo-700 transition-colors disabled:opacity-50 flex items-center space-x-2"
                >
                  <Save className="h-4 w-4" />
                  <span>{isCreating ? 'Creating...' : 'Create Smart Task'}</span>
                </button>
              </div>
            </form>
          </div>

          {/* Smart Insights Panel */}
          {showSuggestions && smartSuggestions.insight && (
            <div className="w-80 border-l border-gray-700 p-6 bg-gray-700">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-gray-100 flex items-center">
                  <Lightbulb className="h-4 w-4 mr-2 text-yellow-500" />
                  Smart Insights
                </h3>
                <button
                  onClick={() => setShowSuggestions(false)}
                  className="text-gray-400 hover:text-gray-300"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              
              <div className="space-y-4">
                <div className="p-3 bg-gray-800 rounded-lg border border-gray-600">
                  <p className="text-sm text-gray-400">
                    {smartSuggestions.insight}
                  </p>
                </div>

                {formData.dueDate && (() => {
                  const dueDate = new Date(formData.dueDate);
                  const dayOfWeek = dueDate.getDay();
                  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
                  
                  if (isWeekend) {
                    return (
                      <div className="p-3 bg-amber-900 rounded-lg border border-amber-200 dark:border-amber-700">
                        <p className="text-sm text-amber-700 dark:text-amber-300">
                          📅 Weekend deadline detected. Consider moving to a weekday for better work-life balance.
                        </p>
                      </div>
                    );
                  }
                  return null;
                })()}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SmartTaskForm;