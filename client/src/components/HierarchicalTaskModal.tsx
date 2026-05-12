import React, { useState, useEffect } from 'react';
import { useApiOptimized as useApi, apiCallOptimized as apiCall } from '../hooks/useApiOptimized';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';
import { X, Plus, Trash2, Users, User } from 'lucide-react';

interface Subtask {
  id?: string;
  title: string;
  description: string;
  assigneeId?: string;
  priority: 'Low' | 'Medium' | 'High';
  dueDate?: string;
}

interface HierarchicalTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const HierarchicalTaskModal: React.FC<HierarchicalTaskModalProps> = ({ 
  isOpen, 
  onClose, 
  onSuccess 
}) => {
  const { user, token } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    departmentId: '',
    type: 'Operations' as 'Operations' | 'Sales',
    salesAmount: 0,
    priority: 'Medium' as 'Low' | 'Medium' | 'High',
    dueDate: new Date().toISOString().split('T')[0],
  });
  
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [newSubtask, setNewSubtask] = useState<Subtask>({
    title: '',
    description: '',
    priority: 'Medium',
    dueDate: ''
  });

  const { data: departments } = useApi('/api/departments');
  const { data: users } = useApi('/api/users');

  // Get departments filtered by user role
  const filteredDepartments = departments?.filter((dept: any) => {
    if (user?.role === 'Branch Manager') {
      return dept.branchId === user.branchId;
    }
    return true; // Admin sees all
  }) || [];

  // Reset form when modal opens/closes
  useEffect(() => {
    if (!isOpen) {
      setFormData({
        title: '',
        description: '',
        departmentId: '',
        type: 'Operations',
        salesAmount: 0,
        priority: 'Medium',
        dueDate: new Date().toISOString().split('T')[0],
      });
      setSubtasks([]);
      setNewSubtask({
        title: '',
        description: '',
        priority: 'Medium',
        dueDate: ''
      });
    }
  }, [isOpen]);

  const addSubtask = () => {
    if (!newSubtask.title.trim()) {
      toast.error('Subtask title is required');
      return;
    }

    setSubtasks([...subtasks, { ...newSubtask }]);
    setNewSubtask({
      title: '',
      description: '',
      priority: 'Medium',
      dueDate: ''
    });
  };

  const removeSubtask = (index: number) => {
    setSubtasks(subtasks.filter((_, i) => i !== index));
  };

  const updateSubtask = (index: number, field: keyof Subtask, value: string) => {
    const updated = [...subtasks];
    updated[index] = { ...updated[index], [field]: value };
    setSubtasks(updated);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.title || !formData.description || !formData.departmentId) {
      toast.error('Please fill in all required fields');
      return;
    }

    if (subtasks.length === 0) {
      toast.error('Please add at least one subtask/checkpoint');
      return;
    }

    setIsSubmitting(true);

    try {
      // Create the main task (department-level, no assignee)
      const taskResponse = await apiCall('/api/tasks', {
        method: 'POST',
        body: {
          ...formData,
          assigneeId: null, // Department-level task
          assignerId: user?.id
        },
        token: token!
      });

      // Create all subtasks
      for (const subtask of subtasks) {
        await apiCall(`/api/tasks/${taskResponse.id}/subtasks`, {
          method: 'POST',
          body: {
            title: subtask.title,
            description: subtask.description,
            priority: subtask.priority,
            dueDate: subtask.dueDate || formData.dueDate,
            assigneeId: null // Initially unassigned - coordinators will assign later
          },
          token: token!
        });
      }

      toast.success('Hierarchical task created successfully!');
      onSuccess();
      onClose();
    } catch (error: any) {
      toast.error(error.message || 'Failed to create hierarchical task');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center z-50 py-8 px-4 overflow-y-auto">
      <div className="bg-gray-800 rounded-lg shadow-xl w-full max-w-4xl h-fit">
        <div className="flex items-center justify-between p-6 border-b border-gray-600">
          <h2 className="text-xl font-semibold text-gray-800 dark:text-white">
            Create Hierarchical Task
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-300"
          >
            <X size={24} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Task Details */}
            <div className="space-y-4">
              <h3 className="text-lg font-medium text-gray-800 dark:text-white flex items-center gap-2">
                <Users size={20} />
                Main Task Details
              </h3>
              
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Task Title *
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                  placeholder="Enter task title"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Description *
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                  rows={3}
                  placeholder="Enter task description"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Assign to Department *
                </label>
                <select
                  value={formData.departmentId}
                  onChange={(e) => setFormData({ ...formData, departmentId: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                  required
                >
                  <option value="">Select Department</option>
                  {filteredDepartments.map((dept: any) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Priority
                  </label>
                  <select
                    value={formData.priority}
                    onChange={(e) => setFormData({ ...formData, priority: e.target.value as any })}
                    className="w-full px-3 py-2 border border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Due Date
                  </label>
                  <input
                    type="date"
                    value={formData.dueDate}
                    onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Task Type
                  </label>
                  <select
                    value={formData.type}
                    onChange={(e) => setFormData({ ...formData, type: e.target.value as any })}
                    className="w-full px-3 py-2 border border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                  >
                    <option value="Operations">Operations</option>
                    <option value="Sales">Sales</option>
                  </select>
                </div>

                {formData.type === 'Sales' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Sales Amount
                    </label>
                    <input
                      type="number"
                      value={formData.salesAmount}
                      onChange={(e) => setFormData({ ...formData, salesAmount: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-2 border border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                      placeholder="0.00"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Subtasks/Checkpoints */}
            <div className="space-y-4">
              <h3 className="text-lg font-medium text-gray-800 dark:text-white flex items-center gap-2">
                <User size={20} />
                Subtasks/Checkpoints
              </h3>

              {/* Add New Subtask */}
              <div className="border border-gray-600 rounded-lg p-4 bg-gray-700">
                <div className="space-y-3">
                  <input
                    type="text"
                    value={newSubtask.title}
                    onChange={(e) => setNewSubtask({ ...newSubtask, title: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                    placeholder="Subtask title"
                  />
                  
                  <textarea
                    value={newSubtask.description}
                    onChange={(e) => setNewSubtask({ ...newSubtask, description: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                    rows={2}
                    placeholder="Subtask description"
                  />
                  
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={newSubtask.priority}
                      onChange={(e) => setNewSubtask({ ...newSubtask, priority: e.target.value as any })}
                      className="px-3 py-2 border border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                    >
                      <option value="Low">Low</option>
                      <option value="Medium">Medium</option>
                      <option value="High">High</option>
                    </select>
                    
                    <input
                      type="date"
                      value={newSubtask.dueDate}
                      onChange={(e) => setNewSubtask({ ...newSubtask, dueDate: e.target.value })}
                      className="px-3 py-2 border border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                    />
                  </div>
                  
                  <button
                    type="button"
                    onClick={addSubtask}
                    className="w-full bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 flex items-center justify-center gap-2"
                  >
                    <Plus size={16} />
                    Add Subtask
                  </button>
                </div>
              </div>

              {/* Existing Subtasks */}
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {subtasks.map((subtask, index) => (
                  <div key={index} className="border border-gray-600 rounded-lg p-3 bg-gray-800">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 space-y-2">
                        <input
                          type="text"
                          value={subtask.title}
                          onChange={(e) => updateSubtask(index, 'title', e.target.value)}
                          className="w-full px-2 py-1 border border-gray-600 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                        />
                        <textarea
                          value={subtask.description}
                          onChange={(e) => updateSubtask(index, 'description', e.target.value)}
                          className="w-full px-2 py-1 border border-gray-600 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                          rows={1}
                        />
                        <div className="flex gap-2">
                          <select
                            value={subtask.priority}
                            onChange={(e) => updateSubtask(index, 'priority', e.target.value)}
                            className="px-2 py-1 border border-gray-600 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                          >
                            <option value="Low">Low</option>
                            <option value="Medium">Medium</option>
                            <option value="High">High</option>
                          </select>
                          <input
                            type="date"
                            value={subtask.dueDate}
                            onChange={(e) => updateSubtask(index, 'dueDate', e.target.value)}
                            className="px-2 py-1 border border-gray-600 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeSubtask(index)}
                        className="text-red-500 hover:text-red-700 p-1"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Submit Buttons */}
          <div className="flex justify-end gap-4 pt-4 border-t border-gray-600">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-gray-600 text-gray-300 rounded-md hover:bg-gray-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? 'Creating...' : 'Create Hierarchical Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};