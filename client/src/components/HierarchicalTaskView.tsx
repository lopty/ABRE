import React, { useState } from 'react';
import { useApiOptimized as useApi } from '../hooks/useApiOptimized';
import { useAuth } from '../contexts/AuthContext';
import { 
  ChevronDown, 
  ChevronRight, 
  Users, 
  User, 
  Calendar, 
  AlertTriangle,
  CheckSquare,
  Square,
  UserCheck
} from 'lucide-react';

interface HierarchicalTaskViewProps {
  onAssignSubtask: (subtask: any) => void;
}

export const HierarchicalTaskView: React.FC<HierarchicalTaskViewProps> = ({ 
  onAssignSubtask 
}) => {
  const { user } = useAuth();
  const [expandedTasks, setExpandedTasks] = useState<Set<string>>(new Set());
  
  // Get data needed for filtering
  const { data: departmentTasks } = useApi('/api/tasks');
  const { data: users } = useApi('/api/users');
  const { data: departments } = useApi('/api/departments');
  
  // Filter for hierarchical tasks based on user role
  const hierarchicalTasks = departmentTasks?.filter((task: any) => {
    // Debug log - will remove this later
    if (task.title?.includes('Project')) {
      console.log('Checking task:', task.title, {
        departmentId: task.departmentId,
        assigneeId: task.assigneeId,
        hasAssignee: !!task.assigneeId,
        userRole: user?.role,
        userDeptId: user?.departmentId,
        userBranchId: user?.branchId,
        type: task.type
      });
    }
    
    // Hierarchical tasks are identified by having departmentId (department-level assignment)
    // They can have assigneeId when initially created by Branch Manager but still need coordinator reassignment
    if (!task.departmentId) return false;
    
    if (user?.role === 'Coordinator') {
      return task.departmentId === user.departmentId;
    } else if (user?.role === 'Branch Manager') {
      // Get department details to check if it belongs to their branch
      const department = departments?.find((d: any) => d.id === task.departmentId);
      return department && department.branchId === user.branchId;
    } else if (user?.role === 'Admin') {
      return true; // Admin can see all
    }
    
    return false;
  }) || [];

  const toggleTaskExpansion = (taskId: string) => {
    const newExpanded = new Set(expandedTasks);
    if (newExpanded.has(taskId)) {
      newExpanded.delete(taskId);
    } else {
      newExpanded.add(taskId);
    }
    setExpandedTasks(newExpanded);
  };

  const getDepartmentName = (departmentId: string) => {
    const dept = departments?.find((d: any) => d.id === departmentId);
    return dept ? dept.name : 'Unknown Department';
  };

  const getUserName = (userId: string) => {
    const u = users?.find((user: any) => user.id === userId);
    return u ? u.name : 'Unassigned';
  };

  const priorityColors = {
    Low: 'text-green-600 bg-green-900/20',
    Medium: 'text-yellow-600 bg-yellow-900/20',
    High: 'text-red-600 bg-red-900/20'
  };

  const statusColors = {
    Pending: 'text-yellow-600 bg-yellow-900/20',
    'In Progress': 'text-blue-600 bg-blue-900/20',
    Completed: 'text-green-600 bg-green-900/20'
  };

  if (hierarchicalTasks.length === 0) {
    return (
      <div className="meta-card p-8 text-center">
        <Users className="h-12 w-12 text-gray-400 mx-auto mb-4" />
        <h3 className="text-lg font-medium text-white mb-2">
          No Hierarchical Tasks
        </h3>
        <p className="text-gray-500 dark:text-gray-400">
          {user?.role === 'Branch Manager' 
            ? 'Create hierarchical tasks to organize work across departments'
            : 'No department-level tasks assigned to your team yet'
          }
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {hierarchicalTasks.map((task: any) => (
        <HierarchicalTaskCard
          key={task.id}
          task={task}
          isExpanded={expandedTasks.has(task.id)}
          onToggleExpansion={() => toggleTaskExpansion(task.id)}
          getDepartmentName={getDepartmentName}
          getUserName={getUserName}
          priorityColors={priorityColors}
          statusColors={statusColors}
          onAssignSubtask={onAssignSubtask}
          userRole={user?.role}
        />
      ))}
    </div>
  );
};

const HierarchicalTaskCard: React.FC<{
  task: any;
  isExpanded: boolean;
  onToggleExpansion: () => void;
  getDepartmentName: (id: string) => string;
  getUserName: (id: string) => string;
  priorityColors: any;
  statusColors: any;
  onAssignSubtask: (subtask: any) => void;
  userRole?: string;
}> = ({ 
  task, 
  isExpanded, 
  onToggleExpansion, 
  getDepartmentName, 
  getUserName, 
  priorityColors, 
  statusColors, 
  onAssignSubtask,
  userRole 
}) => {
  const { data: subtasks } = useApi(`/api/tasks/${task.id}/subtasks`);

  const canAssignSubtasks = userRole === 'Coordinator' || userRole === 'Branch Manager';

  return (
    <div className="meta-card overflow-hidden">
      {/* Main Task Header */}
      <div 
        className="p-6 cursor-pointer hover:bg-gray-700/30 transition-colors duration-200"
        onClick={onToggleExpansion}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button className="text-gray-500 hover:text-gray-700 dark:hover:text-gray-300">
              {isExpanded ? <ChevronDown size={20} /> : <ChevronRight size={20} />}
            </button>
            
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-900/30 rounded-lg">
                <Users className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              </div>
              
              <div>
                <h3 className="text-lg font-semibold text-white">
                  {task.title}
                </h3>
                <p className="text-sm text-gray-400">
                  Assigned to: {getDepartmentName(task.departmentId)}
                </p>
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            <span className={`px-2 py-1 text-xs font-medium rounded-full ${priorityColors[task.priority]}`}>
              {task.priority}
            </span>
            
            <span className={`px-2 py-1 text-xs font-medium rounded-full ${statusColors[task.status]}`}>
              {task.status}
            </span>
            
            {task.dueDate && (
              <div className="flex items-center gap-1 text-sm text-gray-500 dark:text-gray-400">
                <Calendar size={14} />
                {new Date(task.dueDate).toLocaleDateString()}
              </div>
            )}
          </div>
        </div>
        
        <p className="mt-3 text-gray-400 ml-9">
          {task.description}
        </p>
      </div>

      {/* Subtasks */}
      {isExpanded && (
        <div className="border-t border-gray-600 bg-gray-700/20">
          <div className="p-6">
            <div className="flex items-center gap-2 mb-4">
              <CheckSquare className="h-4 w-4 text-gray-500" />
              <span className="text-sm font-medium text-gray-300">
                Subtasks ({subtasks?.length || 0})
              </span>
            </div>
            
            {subtasks && subtasks.length > 0 ? (
              <div className="space-y-3">
                {subtasks.map((subtask: any) => (
                  <div key={subtask.id} className="bg-gray-800 rounded-lg p-4 border border-gray-600">
                    <div className="flex items-start justify-between">
                      <div className="flex items-start gap-3 flex-1">
                        <div className="pt-1">
                          {subtask.status === 'Completed' ? (
                            <CheckSquare className="h-4 w-4 text-green-600" />
                          ) : (
                            <Square className="h-4 w-4 text-gray-400" />
                          )}
                        </div>
                        
                        <div className="flex-1">
                          <h4 className="text-sm font-medium text-white">
                            {subtask.title}
                          </h4>
                          <p className="text-xs text-gray-400 mt-1">
                            {subtask.description}
                          </p>
                          
                          <div className="flex items-center gap-4 mt-2">
                            <span className={`px-2 py-1 text-xs font-medium rounded-full ${priorityColors[subtask.priority]}`}>
                              {subtask.priority}
                            </span>
                            
                            <span className={`px-2 py-1 text-xs font-medium rounded-full ${statusColors[subtask.status]}`}>
                              {subtask.status}
                            </span>
                            
                            {subtask.dueDate && (
                              <div className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
                                <Calendar size={12} />
                                {new Date(subtask.dueDate).toLocaleDateString()}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-2 ml-4">
                        {subtask.assigneeId ? (
                          <div className="flex items-center gap-2">
                            <div className="h-6 w-6 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center">
                              <span className="text-white font-semibold text-xs">
                                {getUserName(subtask.assigneeId).charAt(0).toUpperCase()}
                              </span>
                            </div>
                            <span className="text-xs text-gray-400">
                              {getUserName(subtask.assigneeId)}
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-yellow-600 dark:text-yellow-400 font-medium">
                            Unassigned
                          </span>
                        )}
                        
                        {canAssignSubtasks && (
                          <button
                            onClick={() => onAssignSubtask(subtask)}
                            className="ml-2 p-1 text-blue-600 hover:text-blue-400 dark:hover:text-blue-300 rounded"
                            title="Assign to team member"
                          >
                            <UserCheck size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <AlertTriangle className="h-8 w-8 text-gray-400 mx-auto mb-2" />
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  No subtasks defined for this task
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};