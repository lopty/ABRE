import React, { useState, useEffect } from 'react';
import { useApiOptimized as useApi, apiCallOptimized as apiCall } from '../hooks/useApiOptimized';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';
import { X, User, Calendar, AlertTriangle } from 'lucide-react';

interface SubtaskAssignmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  subtask: any;
  onSuccess: () => void;
}

export const SubtaskAssignmentModal: React.FC<SubtaskAssignmentModalProps> = ({ 
  isOpen, 
  onClose, 
  subtask,
  onSuccess 
}) => {
  const { user, token } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [assigneeId, setAssigneeId] = useState(subtask?.assigneeId || '');
  const [priority, setPriority] = useState(subtask?.priority || 'Medium');
  const [dueDate, setDueDate] = useState(
    subtask?.dueDate ? new Date(subtask.dueDate).toISOString().split('T')[0] : ''
  );

  const { data: users } = useApi('/api/users');

  // Get team members filtered by coordinator's department
  const teamMembers = users?.filter((u: any) => {
    if (user?.role === 'Coordinator') {
      return u.departmentId === user.departmentId && 
             (u.role === 'Employee' || u.role === 'Intern');
    } else if (user?.role === 'Branch Manager') {
      return u.branchId === user.branchId && 
             (u.role === 'Employee' || u.role === 'Intern' || u.role === 'Coordinator');
    }
    return u.role === 'Employee' || u.role === 'Intern'; // Admin sees all
  }) || [];

  // Reset form when modal opens/closes
  useEffect(() => {
    if (isOpen && subtask) {
      setAssigneeId(subtask.assigneeId || '');
      setPriority(subtask.priority || 'Medium');
      setDueDate(
        subtask.dueDate ? new Date(subtask.dueDate).toISOString().split('T')[0] : ''
      );
    }
  }, [isOpen, subtask]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!assigneeId) {
      toast.error('Please select an assignee');
      return;
    }

    setIsSubmitting(true);

    try {
      await apiCall(`/api/subtasks/${subtask.id}`, {
        method: 'PUT',
        body: {
          assigneeId,
          priority,
          dueDate: dueDate || null,
        },
        token: token!
      });

      toast.success('Subtask assigned successfully!');
      onSuccess();
      onClose();
    } catch (error: any) {
      toast.error(error.message || 'Failed to assign subtask');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen || !subtask) return null;

  const priorityColors = {
    Low: 'text-green-600 bg-green-900/20',
    Medium: 'text-yellow-600 bg-yellow-900/20',
    High: 'text-red-600 bg-red-900/20'
  };

  const assignedUser = teamMembers.find((u: any) => u.id === subtask.assigneeId);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4 overflow-y-auto bg-black/60 backdrop-blur-sm pt-8 pb-8">
      <div className="bg-[#111013] rounded-xl shadow-2xl w-full max-w-2xl border border-[#2a2a2a]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#2a2a2a]">
          <h2 className="text-xl font-bold text-white">
            Assign Subtask
          </h2>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-gray-800 text-gray-500 dark:text-gray-400"
          >
            <X size={20} />
          </button>
        </div>

        <div className="px-6 py-6">
          {/* Subtask Details */}
          <div className="mb-6 p-4 bg-[#1a1a1a] rounded-lg border border-[#2a2a2a]">
            <h3 className="font-medium text-white mb-2">
              {subtask.title}
            </h3>
            <p className="text-gray-400 text-sm mb-3">
              {subtask.description}
            </p>
            <div className="flex items-center gap-4 text-sm">
              <span className={`px-2 py-1 rounded-full ${priorityColors[subtask.priority as keyof typeof priorityColors]}`}>
                {subtask.priority} Priority
              </span>
              {subtask.dueDate && (
                <span className="flex items-center gap-1 text-gray-400">
                  <Calendar size={14} />
                  Due: {new Date(subtask.dueDate).toLocaleDateString()}
                </span>
              )}
              <span className="flex items-center gap-1 text-gray-400">
                <AlertTriangle size={14} />
                Status: {subtask.status}
              </span>
            </div>
            {assignedUser && (
              <div className="mt-3 flex items-center gap-2 text-sm text-purple-400">
                <User size={14} />
                Currently assigned to: {assignedUser.name}
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Assign to Team Member *
              </label>
              <select
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border bg-[#1a1a1a] border-[#2a2a2a] text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                required
              >
                <option value="">Select Team Member</option>
                {teamMembers.map((member: any) => (
                  <option key={member.id} value={member.id}>
                    {member.name} ({member.jobTitle || member.role})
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
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as any)}
                  className="w-full px-3 py-2 text-sm rounded-lg border bg-[#1a1a1a] border-[#2a2a2a] text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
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
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border bg-[#1a1a1a] border-[#2a2a2a] text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
            </div>

            {/* Submit Buttons */}
            <div className="flex justify-end gap-3 pt-4 border-t border-[#2a2a2a]">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-[#2a2a2a] bg-[#1a1a1a] text-gray-300 hover:bg-gray-800 font-medium text-sm transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-medium text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? 'Assigning...' : 'Assign Subtask'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};