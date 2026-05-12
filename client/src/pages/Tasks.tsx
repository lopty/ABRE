import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApiOptimized as useApi, apiCallOptimized as apiCall } from '../hooks/useApiOptimized';
import { useAuth } from '../contexts/AuthContext';
import { useSubscription } from '../contexts/SubscriptionContext';
import toast from 'react-hot-toast';
import { 
  CheckSquare, 
  Plus, 
  Search, 
  Filter, 
  ChevronDown, 
  ChevronUp, 
  Clock, 
  Calendar, 
  Star, 
  Edit, 
  Trash2, 
  X, 
  Check, 
  AlertTriangle,
  MoreHorizontal,
  ArrowUpDown,
  Eye,
  Download,
  User,
  Lightbulb,
  Link,
  ExternalLink,
  FileText
} from 'lucide-react';
import { generateTaskReport } from '../utils/pdfGenerator';
import PremiumIcon from '../components/PremiumIcon';
import { RatingModal } from '../components/RatingModal';
import SmartTaskForm from '../components/SmartTaskForm';



const Tasks: React.FC = () => {
  const navigate = useNavigate();
  const { user, token } = useAuth();
  const { isSubscribed } = useSubscription();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showSmartTaskForm, setShowSmartTaskForm] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showTaskDetailModal, setShowTaskDetailModal] = useState(false);
  const [showRatingModal, setShowRatingModal] = useState(false);
  const [showSalesProgressModal, setShowSalesProgressModal] = useState(false);
  const [showSalesApprovalModal, setShowSalesApprovalModal] = useState(false);
  const [salesProgressAmount, setSalesProgressAmount] = useState('');
  const [attachments, setAttachments] = useState<any[]>([]);
  const [newAttachment, setNewAttachment] = useState({ title: '', url: '', type: 'link' });
  const [showAttachmentForm, setShowAttachmentForm] = useState(false);
  const [attachmentsLoading, setAttachmentsLoading] = useState(false);
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);


  const [showFilters, setShowFilters] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setFilterPriority] = useState('all');
  const [typeFilter, setFilterType] = useState('all');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [currentPage, setCurrentPage] = useState(1);
  const [tasksPerPage] = useState(12);
  const [selectedTask, setSelectedTask] = useState<any>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Form state for creating/editing tasks
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    assigneeId: '',
    type: 'Operations' as 'Operations' | 'Sales',
    difficulty: 'Simple' as 'Simple' | 'Medium' | 'Hard',
    salesAmount: 0,
    priority: 'Medium' as 'Low' | 'Medium' | 'High',
    dueDate: new Date().toISOString().split('T')[0],
    checklist: [] as { title: string, completed: boolean }[]
  });
  
  // New checklist item state
  const [newChecklistItem, setNewChecklistItem] = useState('');
  
  const { data: tasks, loading, error, refetch } = useApi('/api/tasks');
  const { data: users } = useApi('/api/users');
  
  // Reset form when modal closes
  useEffect(() => {
    if (!showCreateModal && !showEditModal) {
      setFormData({
        title: '',
        description: '',
        assigneeId: '',
        type: 'Operations',
        difficulty: 'Simple',
        salesAmount: 0,
        priority: 'Medium',
        dueDate: new Date().toISOString().split('T')[0],
        checklist: []
      });
      setNewChecklistItem('');
    }
  }, [showCreateModal, showEditModal]);

  // Fetch attachments when task detail modal opens
  useEffect(() => {
    if (showTaskDetailModal && selectedTask) {
      fetchAttachments(selectedTask.id);
      setShowAttachmentForm(false);
      setNewAttachment({ title: '', url: '', type: 'link' });
    }
  }, [showTaskDetailModal, selectedTask?.id]);
  
  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validation: assigneeId is optional for self-created tasks
    // If assigneeId is empty, backend will auto-assign to current user
    if (!formData.title || !formData.description || !formData.dueDate) {
      toast.error('Please fill in all required fields');
      return;
    }
    
    setIsSubmitting(true);
    
    try {
      await apiCall('/api/tasks', {
        method: 'POST',
        body: formData,
        token: token!
      });
      
      toast.success('Task created successfully!');
      setShowCreateModal(false);
      refetch();
    } catch (error: any) {
      toast.error(error.message || 'Failed to create task');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSmartTaskCreate = async (taskData: any) => {
    setIsSubmitting(true);
    
    try {
      await apiCall('/api/tasks', {
        method: 'POST',
        body: {
          ...taskData,
          // Convert to the format expected by the API
          salesAmount: taskData.type === 'Sales' ? taskData.salesAmount || 0 : 0,
          difficulty: 'Medium', // Default difficulty
          checklist: [] // Default empty checklist
        },
        token: token!
      });
      
      toast.success('Smart task created successfully!');
      setShowSmartTaskForm(false);
      refetch();
    } catch (error: any) {
      toast.error(error.message || 'Failed to create smart task');
    } finally {
      setIsSubmitting(false);
    }
  };

  const exportTasksPDF = async () => {
    try {
      if (!tasks || tasks.length === 0) {
        toast.error('No tasks available for export');
        return;
      }

      // Get organization branding data (including logo and colors)
      const brandingResponse = await apiCall('/api/organization/branding', { token: token! });
      const organizationBranding = {
        name: brandingResponse?.name || 'Team-IT',
        logoData: brandingResponse?.logoData || null,
        primaryColor: brandingResponse?.primaryColor || '#2563eb'
      };

      // Prepare filters for PDF generation
      const filters = {
        status: statusFilter !== 'all' ? statusFilter : null,
        priority: priorityFilter !== 'all' ? priorityFilter : null,
        type: typeFilter !== 'all' ? typeFilter : null,
        sortBy,
        sortOrder
      };

      // Generate professional PDF with complete branding
      const doc = await generateTaskReport(filteredTasks, filters, organizationBranding);
      
      // Save the PDF
      doc.save(`${organizationBranding.name.toLowerCase().replace(/\s+/g, '-')}-tasks-report-${new Date().toISOString().split('T')[0]}.pdf`);
      
      toast.success('Task report exported successfully!');
    } catch (error) {
      console.error('Error generating PDF:', error);
      toast.error('Failed to generate task report. Please try again.');
    }
  };
  
  const handleEditTask = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedTask) return;
    
    // Allow empty assigneeId for self-assignment (will default to current user)
    if (!formData.title || !formData.description || !formData.dueDate) {
      toast.error('Please fill in all required fields');
      return;
    }
    
    // If no assigneeId selected, assign to current user (self-assignment)
    const finalFormData = {
      ...formData,
      assigneeId: formData.assigneeId || user?.id
    };
    
    setIsSubmitting(true);
    
    try {
      await apiCall(`/api/tasks/${selectedTask.id}`, {
        method: 'PUT',
        body: finalFormData,
        token: token!
      });
      
      toast.success('Task updated successfully!');
      setShowEditModal(false);
      refetch();
    } catch (error: any) {
      toast.error(error.message || 'Failed to update task');
    } finally {
      setIsSubmitting(false);
    }
  };
  
  const handleDeleteTask = async (taskId: string) => {
    if (window.confirm('Are you sure you want to delete this task?')) {
      try {
        await apiCall(`/api/tasks/${taskId}`, {
          method: 'DELETE',
          token: token!
        });
        
        toast.success('Task deleted successfully!');
        refetch();
      } catch (error: any) {
        toast.error(error.message || 'Failed to delete task');
      }
    }
  };
  
  const handleUpdateTaskStatus = async (taskId: string, newStatus: 'Pending' | 'In Progress' | 'Completed') => {
    try {
      await apiCall(`/api/tasks/${taskId}`, {
        method: 'PUT',
        body: { status: newStatus },
        token: token!
      });
      
      toast.success(`Task marked as ${newStatus}`);
      refetch();
    } catch (error: any) {
      toast.error(error.message || 'Failed to update task status');
    }
  };
  
  const handleUpdateSalesAmount = async (taskId: string, amount: number) => {
    try {
      await apiCall(`/api/tasks/${taskId}`, {
        method: 'PUT',
        body: { salesAmount: amount },
        token: token!
      });
      
      toast.success('Sales amount updated successfully');
      refetch();
    } catch (error: any) {
      toast.error(error.message || 'Failed to update sales amount');
    }
  };

  const handleUpdateSalesProgress = async (taskId: string, achievedAmount: number) => {
    try {
      await apiCall(`/api/tasks/${taskId}/sales-progress`, {
        method: 'POST',
        body: { achievedAmount },
        token: token!
      });
      
      toast.success('Sales progress updated successfully');
      refetch();
      setShowSalesProgressModal(false);
      setSalesProgressAmount('');
    } catch (error: any) {
      toast.error(error.message || 'Failed to update sales progress');
    }
  };

  const handleSalesApproval = async (approve: boolean) => {
    if (!selectedTask) return;

    try {
      await apiCall(`/api/tasks/${selectedTask.id}/approve-sales`, {
        method: 'POST',
        body: { approve },
        token: token!
      });

      toast.success(approve ? 'Sales progress approved' : 'Sales progress rejected');
      refetch();
      // Trigger Dashboard to refetch tasks when approval happens
      window.dispatchEvent(new CustomEvent('tasksApprovalUpdated'));
      setShowSalesApprovalModal(false);
      setSelectedTask(null);
    } catch (error: any) {
      toast.error(error.message || 'Failed to process approval');
    }
  };



  
  const handleUpdateChecklist = async (taskId: string, checklist: { title: string, completed: boolean }[]) => {
    try {
      await apiCall(`/api/tasks/${taskId}`, {
        method: 'PUT',
        body: { checklist },
        token: token!
      });
      
      toast.success('Checklist updated successfully');
      refetch();
    } catch (error: any) {
      toast.error(error.message || 'Failed to update checklist');
    }
  };
  
  const handleRateTask = async (rating: number, feedback?: string) => {
    if (!selectedTask) return;
    
    try {
      await apiCall(`/api/tasks/${selectedTask.id}/rate`, {
        method: 'POST',
        body: { rating, feedback },
        token: token!
      });
      
      toast.success('Task rated successfully!');
      setShowRatingModal(false);
      refetch();
    } catch (error: any) {
      toast.error(error.message || 'Failed to rate task');
    }
  };
  
  const handleAddChecklistItem = () => {
    if (!newChecklistItem.trim()) return;
    
    setFormData({
      ...formData,
      checklist: [...formData.checklist, { title: newChecklistItem, completed: false }]
    });
    
    setNewChecklistItem('');
  };
  
  const handleRemoveChecklistItem = (index: number) => {
    const updatedChecklist = [...formData.checklist];
    updatedChecklist.splice(index, 1);
    
    setFormData({
      ...formData,
      checklist: updatedChecklist
    });
  };
  
  const handleToggleChecklistItem = (taskId: string, checklist: any[], index: number) => {
    const updatedChecklist = [...checklist];
    updatedChecklist[index] = {
      ...updatedChecklist[index],
      completed: !updatedChecklist[index].completed
    };
    
    handleUpdateChecklist(taskId, updatedChecklist);
  };
  
  const openEditModal = (task: any) => {
    setSelectedTask(task);
    setFormData({
      title: task.title,
      description: task.description,
      assigneeId: task.assigneeId,
      type: task.type,
      difficulty: task.difficulty || 'Simple',
      salesAmount: task.salesAmount || 0,
      priority: task.priority,
      dueDate: new Date(task.dueDate).toISOString().split('T')[0],
      checklist: task.checklist || []
    });
    setShowEditModal(true);
  };
  
  const openTaskDetailModal = (task: any) => {
    setSelectedTask(task);
    // If task has pending approval and user can approve, show approval modal instead
    if (task.type === 'Sales' && parseFloat(task.salesPendingApproval || '0') > 0 && 
        ['Branch Manager', 'Coordinator'].includes(user?.role || '')) {
      const assignee = users?.find((u: any) => u.id === task.assigneeId);
      const canApprove = (user?.role === 'Branch Manager' && assignee?.branchId === user.branchId) ||
                        (user?.role === 'Coordinator' && assignee?.departmentId === user.departmentId);
      if (canApprove) {
        setShowSalesApprovalModal(true);
        return;
      }
    }
    setShowTaskDetailModal(true);
  };
  
  const openRatingModal = (task: any) => {
    setSelectedTask(task);
    setShowTaskDetailModal(false); // Close task detail modal to prevent overlay
    setShowRatingModal(true);
  };

  const fetchAttachments = async (taskId: string) => {
    setAttachmentsLoading(true);
    try {
      const data = await apiCall(`/api/tasks/${taskId}/attachments`, { token: token! });
      setAttachments(data || []);
    } catch (error) {
      console.error('Failed to fetch attachments:', error);
      setAttachments([]);
    } finally {
      setAttachmentsLoading(false);
    }
  };

  const handleAddAttachment = async () => {
    if (!selectedTask || !newAttachment.title || !newAttachment.url) {
      toast.error('Please provide a title and URL');
      return;
    }

    try {
      await apiCall(`/api/tasks/${selectedTask.id}/attachments`, {
        method: 'POST',
        body: newAttachment,
        token: token!
      });
      toast.success('Attachment added');
      setNewAttachment({ title: '', url: '', type: 'link' });
      setShowAttachmentForm(false);
      fetchAttachments(selectedTask.id);
    } catch (error: any) {
      toast.error(error.message || 'Failed to add attachment');
    }
  };

  const handleDeleteAttachment = async (attachmentId: string) => {
    if (!selectedTask) return;
    
    try {
      await apiCall(`/api/tasks/${selectedTask.id}/attachments/${attachmentId}`, {
        method: 'DELETE',
        token: token!
      });
      toast.success('Attachment removed');
      fetchAttachments(selectedTask.id);
    } catch (error: any) {
      toast.error(error.message || 'Failed to remove attachment');
    }
  };

  const canAddAttachment = (task: any) => {
    return task.assigneeId === user?.id || 
      ['Admin', 'Branch Manager', 'Coordinator'].includes(user?.role || '');
  };
  
  const handleSort = (field: string) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };
  
  // Get available assignees based on user role
  const getAvailableAssignees = () => {
    if (!users) return [];
    
    if (user?.role === 'Admin' || user?.role === 'Manager') {
      return users; // Admin and Manager can assign to anyone in organization
    } else if (user?.role === 'Branch Manager') {
      return users.filter((u: any) => u.branchId === user.branchId); // Only users in their branch
    } else if (user?.role === 'Coordinator') {
      return users.filter((u: any) => u.departmentId === user.departmentId); // Only users in their department
    } else {
      return users.filter((u: any) => u.id === user?.id); // Only themselves
    }
  };
  
  // Check if user can create tasks (Admin can create tasks for small organizations)
  const canCreateTask = ['Admin', 'Branch Manager', 'Coordinator'].includes(user?.role || '');
  
  // Check if user can edit/delete a task
  const canManageTask = (task: any) => {
    // Task creator can always manage their own tasks
    if (task.assignerId === user?.id) return true;
    
    // Admin can manage all tasks (for small organizations)
    if (user?.role === 'Admin') return true;
    
    if (user?.role === 'Branch Manager') {
      const assignee = users?.find((u: any) => u.id === task.assigneeId);
      return assignee && assignee.branchId === user.branchId;
    }
    
    if (user?.role === 'Coordinator') {
      const assignee = users?.find((u: any) => u.id === task.assigneeId);
      return assignee && assignee.departmentId === user.departmentId;
    }
    
    return false;
  };
  
  // Check if user can rate a task
  const canRateTask = (task: any) => {
    // Self-created tasks don't need to be rated
    if (task.isSelfCreated) {
      return false;
    }
    
    // Only completed tasks can be rated, and only if not already rated
    if (task.status !== 'Completed' || (task.rating && task.rating > 0)) {
      return false;
    }
    
    // Admin can rate all tasks (for small organizations)
    if (user?.role === 'Admin') return true;
    
    if (user?.role === 'Branch Manager') {
      const assignee = users?.find((u: any) => u.id === task.assigneeId);
      return assignee && assignee.branchId === user.branchId;
    }
    
    if (user?.role === 'Coordinator') {
      const assignee = users?.find((u: any) => u.id === task.assigneeId);
      return assignee && assignee.departmentId === user.departmentId;
    }
    
    return false;
  };
  
  // Check if user can update task status
  const canUpdateTaskStatus = (task: any) => {
    // Task assignee can update status
    return task.assigneeId === user?.id;
  };
  
  // Check if user can update sales amount
  const canUpdateSalesAmount = (task: any) => {
    // Task assignee can update sales amount for Sales tasks
    return task.assigneeId === user?.id && task.type === 'Sales';
  };

  // Check if user can analyze a task (access AI Workboard) - Pro feature only
  const canAnalyzeTask = (task: any) => {
    // Task analyzer is a Pro feature - only for paid plans (not trial, not free)
    if (!isSubscribed) return false;
    // Only assignees can analyze, unless the assigner assigned to themselves
    if (task.assigneeId === user?.id) return true;
    // If assigner assigned to themselves, they can also analyze
    if (task.assignerId === user?.id && task.assignerId === task.assigneeId) return true;
    return false;
  };

  // Check if user can approve sales
  const canApproveSales = (task: any) => {
    // Admin and Organization Owner can approve all sales tasks
    if (['Admin', 'Organization Owner'].includes(user?.role || '')) return true;
    
    // Branch Manager and Coordinator need to check their authority
    if (user?.role === 'Branch Manager') {
      const assignee = users?.find((u: any) => u.id === task.assigneeId);
      return assignee && assignee.branchId === user.branchId;
    }
    
    if (user?.role === 'Coordinator') {
      const assignee = users?.find((u: any) => u.id === task.assigneeId);
      return assignee && assignee.departmentId === user.departmentId;
    }
    
    return false;
  };
  
  // Filter and sort tasks (server already filters by role, this is for search/status/priority filters)
  const filteredTasks = tasks ? tasks.filter((task: any) => {
    
    const matchesSearch = 
      task.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      task.description.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = statusFilter === 'all' || task.status === statusFilter;
    const matchesPriority = priorityFilter === 'all' || task.priority === priorityFilter;
    const matchesType = typeFilter === 'all' || task.type === typeFilter;
    
    return matchesSearch && matchesStatus && matchesPriority && matchesType;
  }).sort((a: any, b: any) => {
    let aValue = a[sortBy];
    let bValue = b[sortBy];
    
    if (sortBy === 'dueDate') {
      aValue = new Date(aValue).getTime();
      bValue = new Date(bValue).getTime();
    }
    
    if (sortOrder === 'asc') {
      return aValue > bValue ? 1 : -1;
    } else {
      return aValue < bValue ? 1 : -1;
    }
  }) : [];

  // Pagination logic
  const totalPages = Math.ceil(filteredTasks.length / tasksPerPage);
  const startIndex = (currentPage - 1) * tasksPerPage;
  const endIndex = startIndex + tasksPerPage;
  const paginatedTasks = filteredTasks.slice(startIndex, endIndex);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  const getUserName = (userId: string, taskAssigneeName?: string) => {
    // First try to use the assigneeName from the task itself (from backend join)
    if (taskAssigneeName) return taskAssigneeName;
    // Fallback to looking up in users array
    const user = users?.find((u: any) => u.id === userId);
    return user ? user.name : 'Unknown User';
  };
  
  const isTaskOverdue = (task: any) => {
    if (task.status === 'Completed') return false;
    const dueDate = new Date(task.dueDate);
    return dueDate < new Date();
  };
  
  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#000000' }}>
      {/* Header */}
      <header style={{ padding: '24px 32px 16px', borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <h1 style={{ fontSize: '20px', fontWeight: 700, color: '#ffffff', margin: 0 }}>Tasks</h1>
            <div style={{ 
              display: 'flex', alignItems: 'center', gap: '4px', 
              padding: '2px 6px', borderRadius: '4px', 
              backgroundColor: 'rgba(129,140,248,0.1)', 
              border: '1px solid rgba(129,140,248,0.2)' 
            }}>
              <span style={{ fontSize: '7px', fontWeight: 700, color: '#818cf8', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                {filteredTasks.length} ACTIVE
              </span>
            </div>
            <p style={{ fontSize: '10px', color: '#52525b', fontWeight: 500, marginLeft: '8px' }}>
              Pipeline management protocol.
            </p>
          </div>
          
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={exportTasksPDF}
              style={{
                padding: '6px 12px', backgroundColor: '#0a0a0a',
                border: '1px solid rgba(255,255,255,0.05)', borderRadius: '8px',
                fontSize: '8px', fontWeight: 700, color: '#52525b',
                textTransform: 'uppercase', letterSpacing: '0.1em', cursor: 'pointer'
              }}
            >
              <Download className="w-3 h-3 inline-block mr-1.5" /> Export
            </button>
            <button
              onClick={() => setShowCreateModal(true)}
              style={{
                padding: '8px 16px', backgroundColor: '#ffffff', color: '#000000',
                border: 'none', borderRadius: '8px',
                fontSize: '8px', fontWeight: 700,
                textTransform: 'uppercase', letterSpacing: '0.1em', cursor: 'pointer'
              }}
            >
              <Plus className="w-3 h-3 inline-block mr-1.5" /> New Task
            </button>
          </div>
        </div>
      </header>

      {/* Control Row */}
      <div style={{ 
        padding: '6px 32px', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        borderBottom: '1px solid rgba(255,255,255,0.02)', backgroundColor: 'rgba(255,255,255,0.01)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '24px', flex: 1 }}>
          <div style={{ position: 'relative', flex: 1, maxWidth: '200px' }}>
            <Search style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', width: '12px', height: '12px', color: '#3f3f46' }} />
            <input
              type="text"
              placeholder="Search..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{
                width: '100%', backgroundColor: 'transparent', border: 'none',
                padding: '4px 16px 4px 32px', fontSize: '11px', color: '#71717a', outline: 'none'
              }}
            />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              style={{
                backgroundColor: '#111111', border: '1px solid rgba(255,255,255,0.05)',
                borderRadius: '6px', padding: '4px 8px', fontSize: '8px', fontWeight: 700,
                color: '#71717a', textTransform: 'uppercase', letterSpacing: '0.1em', cursor: 'pointer'
              }}
            >
              <option value="all">Status</option>
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
              <option value="In Review">In Review</option>
            </select>
            <select
              value={priorityFilter}
              onChange={(e) => setFilterPriority(e.target.value)}
              style={{
                backgroundColor: '#111111', border: '1px solid rgba(255,255,255,0.05)',
                borderRadius: '6px', padding: '4px 8px', fontSize: '8px', fontWeight: 700,
                color: '#71717a', textTransform: 'uppercase', letterSpacing: '0.1em', cursor: 'pointer'
              }}
            >
              <option value="all">Priority</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>
        </div>
      </div>

      {/* Task Table */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '0 32px' }}>
        <div style={{ maxWidth: '1600px', margin: '0 auto' }}>

        {/* Task Table */}
        <table style={{ width: '100%', textAlign: 'left', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
          <thead style={{ position: 'sticky', top: 0, zIndex: 10, backgroundColor: '#000000' }}>
            <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
              <th style={{ width: '35%', padding: '8px 32px', fontSize: '7px', fontWeight: 700, color: '#3f3f46', textTransform: 'uppercase', letterSpacing: '0.3em' }}>Protocol Identity</th>
              <th style={{ width: '15%', padding: '8px 16px', fontSize: '7px', fontWeight: 700, color: '#3f3f46', textTransform: 'uppercase', letterSpacing: '0.3em' }}>Unit</th>
              <th style={{ width: '10%', padding: '8px 16px', fontSize: '7px', fontWeight: 700, color: '#3f3f46', textTransform: 'uppercase', letterSpacing: '0.3em', textAlign: 'center' }}>Status</th>
              <th style={{ width: '10%', padding: '8px 16px', fontSize: '7px', fontWeight: 700, color: '#3f3f46', textTransform: 'uppercase', letterSpacing: '0.3em', textAlign: 'center' }}>Priority</th>
              <th style={{ width: '15%', padding: '8px 16px', fontSize: '7px', fontWeight: 700, color: '#3f3f46', textTransform: 'uppercase', letterSpacing: '0.3em' }}>Due</th>
              <th style={{ width: '15%', padding: '8px 32px', fontSize: '7px', fontWeight: 700, color: '#3f3f46', textTransform: 'uppercase', letterSpacing: '0.3em', textAlign: 'right' }}>Ops</th>
            </tr>
          </thead>
          
          <tbody>
            {loading && (
              <tr>
                <td colSpan={6} style={{ padding: '32px', textAlign: 'center', color: '#71717a' }}>
                  Loading tasks...
                </td>
              </tr>
            )}
            
            {error && (
              <tr>
                <td colSpan={6} style={{ padding: '32px', textAlign: 'center', color: '#dc3545' }}>
                  {error}
                </td>
              </tr>
            )}
            
            {!loading && !error && filteredTasks.length === 0 && (
              <tr>
                <td colSpan={6} style={{ padding: '32px', textAlign: 'center', color: '#71717a' }}>
                  No tasks found
                </td>
              </tr>
            )}
            
            {!loading && !error && paginatedTasks.map((task: any) => {
              const assigneeName = getUserName(task.assigneeId, task.assigneeName);
              const isOverdue = isTaskOverdue(task);
              
              return (
                <tr 
                  key={task.id}
                  style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}
                >
                  {/* Task Identity */}
                  <td style={{ padding: '12px 32px', verticalAlign: 'top' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                      <div style={{ 
                        width: '32px', height: '32px', borderRadius: '8px',
                        backgroundColor: task.status === 'Completed' ? 'rgba(34,197,94,0.1)' : 'rgba(129,140,248,0.1)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
                      }}>
                        <CheckSquare style={{ width: '14px', height: '14px', color: task.status === 'Completed' ? '#22c55e' : '#818cf8' }} />
                      </div>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: '11px', fontWeight: 600, color: '#ffffff', marginBottom: '2px' }}>
                          {task.title}
                        </div>
                        <div style={{ fontSize: '9px', color: '#52525b', fontWeight: 500 }}>
                          {task.type} • {task.difficulty || 'Medium'}
                        </div>
                      </div>
                    </div>
                  </td>
                  
                  {/* Assignee */}
                  <td style={{ padding: '12px 16px' }}>
                    <span
                      style={{ 
                        fontSize: '10px', fontWeight: 500, color: '#a1a1aa'
                      }}
                    >
                      {assigneeName}
                    </span>
                  </td>
                  
                  {/* Status */}
                  <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                    {canUpdateTaskStatus(task) ? (
                      <select
                        value={task.status}
                        onChange={(e) => handleUpdateTaskStatus(task.id, e.target.value as 'Pending' | 'In Progress' | 'Completed')}
                        style={{
                          fontSize: '8px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em',
                          padding: '4px 6px', borderRadius: '4px', cursor: 'pointer',
                          backgroundColor: task.status === 'Completed' ? 'rgba(34,197,94,0.1)' : 
                                         task.status === 'In Progress' ? 'rgba(129,140,248,0.1)' : 'rgba(255,255,255,0.05)',
                          color: task.status === 'Completed' ? '#22c55e' : 
                                 task.status === 'In Progress' ? '#818cf8' : '#71717a',
                          border: '1px solid rgba(255,255,255,0.05)'
                        }}
                      >
                        <option value="Pending">Pending</option>
                        <option value="In Progress">In Progress</option>
                        <option value="In Review">In Review</option>
                        <option value="Completed">Completed</option>
                      </select>
                    ) : (
                      <span style={{
                        fontSize: '8px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em',
                        padding: '4px 6px', borderRadius: '4px',
                        backgroundColor: task.status === 'Completed' ? 'rgba(34,197,94,0.1)' : 
                                       task.status === 'In Progress' ? 'rgba(129,140,248,0.1)' : 'rgba(255,255,255,0.05)',
                        color: task.status === 'Completed' ? '#22c55e' : 
                               task.status === 'In Progress' ? '#818cf8' : '#71717a'
                      }}>
                        {task.status}
                      </span>
                    )}
                  </td>
                  
                  {/* Priority */}
                  <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                    <span style={{
                      fontSize: '8px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em',
                      padding: '4px 6px', borderRadius: '4px',
                      backgroundColor: task.priority === 'High' ? 'rgba(239,68,68,0.1)' : 
                                     task.priority === 'Medium' ? 'rgba(234,179,8,0.1)' : 'rgba(255,255,255,0.05)',
                      color: task.priority === 'High' ? '#ef4444' : 
                             task.priority === 'Medium' ? '#eab308' : '#71717a'
                    }}>
                      {task.priority}
                    </span>
                  </td>
                  
                  {/* Due Date */}
                  <td style={{ padding: '12px 16px' }}>
                    <span style={{ 
                      fontSize: '10px', fontWeight: 500,
                      color: isOverdue ? '#ef4444' : '#71717a'
                    }}>
                      {new Date(task.dueDate).toLocaleDateString('en-US', { 
                        month: 'short', 
                        day: 'numeric' 
                      })}
                    </span>
                  </td>
                  
                  {/* Actions */}
                  <td style={{ padding: '12px 32px', textAlign: 'right' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '4px' }}>
                      {canAnalyzeTask(task) && (
                        <button
                          onClick={() => navigate(`/workboard/${task.id}`)}
                          style={{ 
                            padding: '6px', borderRadius: '6px', background: 'transparent', border: 'none',
                            color: '#52525b', cursor: 'pointer'
                          }}
                          title="Analyze with Aria"
                        >
                          <Lightbulb style={{ width: '14px', height: '14px' }} />
                        </button>
                      )}
                      <button
                        onClick={() => openTaskDetailModal(task)}
                        style={{ 
                          padding: '6px', borderRadius: '6px', background: 'transparent', border: 'none',
                          color: '#52525b', cursor: 'pointer'
                        }}
                        title="View Details"
                      >
                        <Eye style={{ width: '14px', height: '14px' }} />
                      </button>
                      {canRateTask(task) && (
                        <button
                          onClick={() => openRatingModal(task)}
                          style={{ 
                            padding: '6px', borderRadius: '6px', background: 'transparent', border: 'none',
                            color: '#52525b', cursor: 'pointer'
                          }}
                          title="Rate Task"
                        >
                          <Star style={{ width: '14px', height: '14px' }} />
                        </button>
                      )}
                      {canManageTask(task) && (
                        <div style={{ position: 'relative' }}>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenDropdownId(openDropdownId === task.id ? null : task.id);
                            }}
                            style={{ 
                              padding: '6px', borderRadius: '6px', background: 'transparent', border: 'none',
                              color: '#52525b', cursor: 'pointer'
                            }}
                            title="More actions"
                          >
                            <MoreHorizontal style={{ width: '14px', height: '14px' }} />
                          </button>
                          {openDropdownId === task.id && (
                            <>
                              <div
                                style={{
                                  position: 'fixed',
                                  top: 0,
                                  left: 0,
                                  right: 0,
                                  bottom: 0,
                                  zIndex: 40
                                }}
                                onClick={() => setOpenDropdownId(null)}
                              />
                              <div
                                style={{
                                  position: 'absolute',
                                  right: 0,
                                  top: '100%',
                                  marginTop: '4px',
                                  backgroundColor: '#111111',
                                  border: '1px solid rgba(255,255,255,0.1)',
                                  borderRadius: '8px',
                                  padding: '4px',
                                  minWidth: '120px',
                                  zIndex: 50,
                                  boxShadow: '0 4px 12px rgba(0,0,0,0.5)'
                                }}
                              >
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setOpenDropdownId(null);
                                    openEditModal(task);
                                  }}
                                  style={{
                                    width: '100%',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '8px',
                                    padding: '8px 12px',
                                    backgroundColor: 'transparent',
                                    border: 'none',
                                    borderRadius: '4px',
                                    color: '#a1a1aa',
                                    fontSize: '12px',
                                    cursor: 'pointer',
                                    textAlign: 'left'
                                  }}
                                  onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.05)'}
                                  onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                                >
                                  <Edit style={{ width: '14px', height: '14px' }} />
                                  Edit
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setOpenDropdownId(null);
                                    handleDeleteTask(task.id);
                                  }}
                                  style={{
                                    width: '100%',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '8px',
                                    padding: '8px 12px',
                                    backgroundColor: 'transparent',
                                    border: 'none',
                                    borderRadius: '4px',
                                    color: '#ef4444',
                                    fontSize: '12px',
                                    cursor: 'pointer',
                                    textAlign: 'left'
                                  }}
                                  onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.05)'}
                                  onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                                >
                                  <Trash2 style={{ width: '14px', height: '14px' }} />
                                  Delete
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        
        {/* Pagination Footer */}
        {!loading && !error && filteredTasks.length > 0 && totalPages > 1 && (
          <div style={{ 
            padding: '12px 32px', borderTop: '1px solid rgba(255,255,255,0.03)',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between'
          }}>
            <span style={{ fontSize: '9px', color: '#52525b' }}>
              Showing {startIndex + 1}-{Math.min(endIndex, filteredTasks.length)} of {filteredTasks.length}
            </span>
            <div style={{ display: 'flex', gap: '4px' }}>
              <button 
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={currentPage === 1}
                style={{ 
                  padding: '4px 8px', fontSize: '9px', fontWeight: 500, borderRadius: '4px',
                  backgroundColor: 'transparent', border: '1px solid rgba(255,255,255,0.05)',
                  color: currentPage === 1 ? '#3f3f46' : '#71717a',
                  cursor: currentPage === 1 ? 'not-allowed' : 'pointer'
                }}
              >
                Prev
              </button>
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                const page = i + 1;
                return (
                  <button
                    key={page}
                    onClick={() => handlePageChange(page)}
                    style={{ 
                      padding: '4px 8px', fontSize: '9px', fontWeight: 500, borderRadius: '4px',
                      backgroundColor: currentPage === page ? '#818cf8' : 'transparent',
                      border: currentPage === page ? 'none' : '1px solid rgba(255,255,255,0.05)',
                      color: currentPage === page ? '#000000' : '#71717a',
                      cursor: 'pointer'
                    }}
                  >
                    {page}
                  </button>
                );
              })}
              <button 
                onClick={() => handlePageChange(currentPage + 1)}
                disabled={currentPage === totalPages}
                style={{ 
                  padding: '4px 8px', fontSize: '9px', fontWeight: 500, borderRadius: '4px',
                  backgroundColor: 'transparent', border: '1px solid rgba(255,255,255,0.05)',
                  color: currentPage === totalPages ? '#3f3f46' : '#71717a',
                  cursor: currentPage === totalPages ? 'not-allowed' : 'pointer'
                }}
              >
                Next
              </button>
            </div>
          </div>
        )}
        </div>
      </div>

      {/* Create Task Modal - Redesigned with explicit dark mode */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4 overflow-y-auto bg-black/60 backdrop-blur-sm pt-8 pb-8">
          <div className="bg-[#111013] rounded-xl shadow-2xl w-full max-w-2xl border border-[#2a2a2a]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#2a2a2a]">
              <h2 className="text-lg font-semibold text-white">Create New Task</h2>
              <button
                onClick={() => setShowCreateModal(false)}
                className="p-2 rounded-lg hover:bg-gray-800 text-gray-500 dark:text-gray-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            
            <form id="createTaskForm" onSubmit={handleCreateTask} className="px-6 py-6 space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Task Title
                </label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({...formData, title: e.target.value})}
                  className="w-full px-3 py-2 text-sm rounded-lg border bg-[#1a1a1a] border-[#2a2a2a] text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  placeholder="Enter task title"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Description
                </label>
                <textarea
                  required
                  value={formData.description}
                  onChange={(e) => setFormData({...formData, description: e.target.value})}
                  className="w-full px-3 py-2 text-sm rounded-lg border bg-[#1a1a1a] border-[#2a2a2a] text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500 resize-none"
                  rows={3}
                  placeholder="Enter task description"
                />
              </div>

              {/* Assignee - All users can create self-assigned tasks */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Assign Task To
                </label>
                <select
                  value={formData.assigneeId || ''}
                  onChange={(e) => setFormData({...formData, assigneeId: e.target.value})}
                  className="w-full px-3 py-2 text-sm rounded-lg border bg-[#1a1a1a] border-[#2a2a2a] text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                >
                  <option value="">✓ Assign to myself</option>
                  {/* Only show team member options for managers/admins */}
                  {!['Employee', 'Intern'].includes(user?.role || '') && (
                    <>
                      <option disabled>─────────────</option>
                      {getAvailableAssignees()
                        .filter((u: any) => u.id !== user?.id)
                        .map((u: any) => (
                          <option key={u.id} value={u.id}>{u.name}</option>
                        ))}
                    </>
                  )}
                </select>
                
                {/* Show notification when creating self-assigned task */}
                {!formData.assigneeId && (
                  <div className="mt-2 p-3 bg-purple-900/20 rounded-lg border border-purple-200 dark:border-purple-800">
                    <div className="flex items-center space-x-2 text-purple-700 dark:text-purple-300">
                      <User className="h-4 w-4" />
                      <p className="text-xs font-medium">
                        Creating a personal task for yourself
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Task Type
                  </label>
                  <select
                    required
                    value={formData.type}
                    onChange={(e) => setFormData({...formData, type: e.target.value as 'Operations' | 'Sales'})}
                    className="w-full px-3 py-2 text-sm rounded-lg border bg-[#1a1a1a] border-[#2a2a2a] text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                  >
                    <option value="Operations">Operations</option>
                    <option value="Sales">Sales</option>
                  </select>
                </div>

                {formData.type === 'Operations' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Difficulty Level
                    </label>
                    <select
                      required
                      value={formData.difficulty}
                      onChange={(e) => setFormData({...formData, difficulty: e.target.value as 'Simple' | 'Medium' | 'Hard'})}
                      className="w-full px-3 py-2 text-sm rounded-lg border bg-[#1a1a1a] border-[#2a2a2a] text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                    >
                      <option value="Simple">Simple (30 pts)</option>
                      <option value="Medium">Medium (40 pts)</option>
                      <option value="Hard">Hard (50 pts)</option>
                    </select>
                  </div>
                )}
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Priority
                  </label>
                  <select
                    required
                    value={formData.priority}
                    onChange={(e) => setFormData({...formData, priority: e.target.value as 'Low' | 'Medium' | 'High'})}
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
                    required
                    value={formData.dueDate}
                    onChange={(e) => setFormData({...formData, dueDate: e.target.value})}
                    className="w-full px-3 py-2 text-sm rounded-lg border bg-[#1a1a1a] border-[#2a2a2a] text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
              </div>

              {formData.type === 'Sales' && (
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Sales Amount
                  </label>
                  <input
                    type="number"
                    value={formData.salesAmount}
                    onChange={(e) => setFormData({...formData, salesAmount: parseFloat(e.target.value) || 0})}
                    className="w-full px-3 py-2 text-sm rounded-lg border bg-[#1a1a1a] border-[#2a2a2a] text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    placeholder="Enter sales amount"
                  />
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-sm font-semibold text-gray-300">
                    Checklist
                  </label>
                </div>
                
                <div className="space-y-2 mb-4">
                  {formData.checklist.map((item, index) => (
                    <div key={index} className="flex items-center space-x-2 p-2 bg-[#1a1a1a] rounded-lg border border-[#2a2a2a]">
                      <input
                        type="checkbox"
                        checked={item.completed}
                        onChange={() => {
                          const updatedChecklist = [...formData.checklist];
                          updatedChecklist[index].completed = !item.completed;
                          setFormData({...formData, checklist: updatedChecklist});
                        }}
                        className="rounded focus:ring-purple-500"
                      />
                      <span className="text-sm text-white flex-1">{item.title}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveChecklistItem(index)}
                        className="p-1 rounded text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
                
                <div className="flex space-x-2">
                  <input
                    type="text"
                    value={newChecklistItem}
                    onChange={(e) => setNewChecklistItem(e.target.value)}
                    className="flex-1 px-3 py-2 text-sm rounded-lg border bg-[#1a1a1a] border-[#2a2a2a] text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    placeholder="Add checklist item"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddChecklistItem();
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleAddChecklistItem}
                    className="px-3 py-2 rounded-lg border border-[#2a2a2a] bg-[#1a1a1a] text-gray-300 hover:bg-gray-800"
                  >
                    <Plus className="h-5 w-5" />
                  </button>
                </div>
              </div>

            </form>
            
            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-[#2a2a2a] bg-[#111013]">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 rounded-lg border border-[#2a2a2a] bg-[#1a1a1a] text-gray-300 hover:bg-gray-800 font-medium text-sm transition-colors"
                disabled={isSubmitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="createTaskForm"
                className="px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-medium text-sm transition-colors disabled:opacity-50"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <div className="flex items-center">
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                    Creating...
                  </div>
                ) : 'Create Task'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Task Modal - Redesigned with explicit dark mode */}
      {showEditModal && selectedTask && (
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4 overflow-y-auto bg-black/60 backdrop-blur-sm pt-8 pb-8">
          <div className="bg-[#111013] rounded-xl shadow-2xl w-full max-w-2xl border border-[#2a2a2a]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#2a2a2a]">
              <h2 className="text-xl font-bold text-white">Edit Task</h2>
              <button
                onClick={() => setShowEditModal(false)}
                className="p-2 rounded-lg hover:bg-gray-800 text-gray-500 dark:text-gray-400"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <form onSubmit={handleEditTask} className="px-6 py-6 space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Task Title
                </label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({...formData, title: e.target.value})}
                  className="w-full px-3 py-2 text-sm rounded-lg border bg-[#1a1a1a] border-[#2a2a2a] text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  placeholder="Enter task title"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Description
                </label>
                <textarea
                  required
                  value={formData.description}
                  onChange={(e) => setFormData({...formData, description: e.target.value})}
                  className="w-full px-3 py-2 text-sm rounded-lg border bg-[#1a1a1a] border-[#2a2a2a] text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500 resize-none"
                  rows={3}
                  placeholder="Enter task description"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Assign Task To
                </label>
                <select
                  value={formData.assigneeId}
                  onChange={(e) => setFormData({...formData, assigneeId: e.target.value})}
                  className="w-full px-3 py-2 text-sm rounded-lg border bg-[#1a1a1a] border-[#2a2a2a] text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                >
                  <option value="">✓ Assign to myself</option>
                  {/* Only show team member options for managers/admins */}
                  {!['Employee', 'Intern'].includes(user?.role || '') && (
                    <>
                      <option disabled>─────────────</option>
                      {getAvailableAssignees()
                        .filter((u: any) => u.id !== user?.id)
                        .map((u: any) => (
                          <option key={u.id} value={u.id}>{u.name}</option>
                        ))}
                    </>
                  )}
                </select>
                {!formData.assigneeId && (
                  <div className="mt-2 p-3 bg-purple-900/20 rounded-lg border border-purple-200 dark:border-purple-800">
                    <div className="flex items-center space-x-2 text-purple-700 dark:text-purple-300">
                      <User className="h-4 w-4" />
                      <p className="text-xs font-medium">
                        Creating a personal task for yourself
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Task Type
                  </label>
                  <select
                    required
                    value={formData.type}
                    onChange={(e) => setFormData({...formData, type: e.target.value as 'Operations' | 'Sales'})}
                    className="w-full px-3 py-2 text-sm rounded-lg border bg-[#1a1a1a] border-[#2a2a2a] text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                  >
                    <option value="Operations">Operations</option>
                    <option value="Sales">Sales</option>
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Priority
                  </label>
                  <select
                    required
                    value={formData.priority}
                    onChange={(e) => setFormData({...formData, priority: e.target.value as 'Low' | 'Medium' | 'High'})}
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
                    required
                    value={formData.dueDate}
                    onChange={(e) => setFormData({...formData, dueDate: e.target.value})}
                    className="w-full px-3 py-2 text-sm rounded-lg border bg-[#1a1a1a] border-[#2a2a2a] text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
              </div>

              {formData.type === 'Sales' && (
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Sales Amount
                  </label>
                  <input
                    type="number"
                    value={formData.salesAmount}
                    onChange={(e) => setFormData({...formData, salesAmount: parseFloat(e.target.value) || 0})}
                    className="w-full px-3 py-2 text-sm rounded-lg border bg-[#1a1a1a] border-[#2a2a2a] text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    placeholder="Enter sales amount"
                  />
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-sm font-semibold text-gray-300">
                    Checklist
                  </label>
                </div>
                
                <div className="space-y-2 mb-4">
                  {formData.checklist.map((item, index) => (
                    <div key={index} className="flex items-center space-x-2 p-2 bg-[#1a1a1a] rounded-lg border border-[#2a2a2a]">
                      <input
                        type="checkbox"
                        checked={item.completed}
                        onChange={() => {
                          const updatedChecklist = [...formData.checklist];
                          updatedChecklist[index].completed = !item.completed;
                          setFormData({...formData, checklist: updatedChecklist});
                        }}
                        className="rounded focus:ring-purple-500"
                      />
                      <span className="text-sm text-white flex-1">{item.title}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveChecklistItem(index)}
                        className="p-1 rounded text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
                
                <div className="flex space-x-2">
                  <input
                    type="text"
                    value={newChecklistItem}
                    onChange={(e) => setNewChecklistItem(e.target.value)}
                    className="flex-1 px-3 py-2 text-sm rounded-lg border bg-[#1a1a1a] border-[#2a2a2a] text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    placeholder="Add checklist item"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddChecklistItem();
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleAddChecklistItem}
                    className="px-3 py-2 rounded-lg border border-[#2a2a2a] bg-[#1a1a1a] text-gray-300 hover:bg-gray-800"
                  >
                    <Plus className="h-5 w-5" />
                  </button>
                </div>
              </div>

              <div className="flex space-x-4 pt-4 border-t border-[#2a2a2a]">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="flex-1 px-4 py-2 rounded-lg border border-[#2a2a2a] bg-[#1a1a1a] text-gray-300 hover:bg-gray-800 font-medium text-sm transition-colors"
                  disabled={isSubmitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-medium text-sm transition-colors disabled:opacity-50"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <div className="flex items-center justify-center">
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                      Updating...
                    </div>
                  ) : 'Update Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Task Detail Modal - Redesigned with explicit dark mode */}
      {showTaskDetailModal && selectedTask && (
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4 overflow-y-auto bg-black/60 backdrop-blur-sm pt-8 pb-8">
          <div className="bg-[#111013] rounded-xl shadow-2xl w-full max-w-2xl border border-[#2a2a2a]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#2a2a2a]">
              <h2 className="text-xl font-bold text-white">Task Details</h2>
              <button
                onClick={() => setShowTaskDetailModal(false)}
                className="p-2 rounded-lg hover:bg-gray-800 text-gray-500 dark:text-gray-400"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <div className="px-6 py-6 space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-white">{selectedTask.title}</h3>
                <div className="flex items-center space-x-2">
                  <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                    selectedTask.status === 'Completed' ? 'bg-green-900/30 text-green-300 dark:bg-green-900/30 dark:text-green-300' :
                    selectedTask.status === 'In Progress' ? 'bg-blue-900/30 text-blue-300 dark:bg-blue-900/30 dark:text-blue-300' :
                    'bg-yellow-900/30 text-yellow-300 dark:bg-yellow-900/30 dark:text-yellow-300'
                  }`}>
                    {selectedTask.status}
                  </span>
                  <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                    selectedTask.priority === 'High' ? 'bg-red-900/30 text-red-300 dark:bg-red-900/30 dark:text-red-300' :
                    selectedTask.priority === 'Medium' ? 'bg-yellow-900/30 text-yellow-300 dark:bg-yellow-900/30 dark:text-yellow-300' :
                    'bg-green-900/30 text-green-300 dark:bg-green-900/30 dark:text-green-300'
                  }`}>
                    {selectedTask.priority}
                  </span>
                </div>
              </div>
              
              <div className="bg-[#1a1a1a] p-4 rounded-xl border border-[#2a2a2a]">
                <p className="text-gray-300">{selectedTask.description}</p>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-[#1a1a1a] p-4 rounded-xl border border-[#2a2a2a]">
                  <h4 className="text-sm font-semibold text-gray-300 mb-2">Assignee</h4>
                  <div className="flex items-center space-x-2">
                    <div className="h-8 w-8 rounded-full flex items-center justify-center bg-gray-700 dark:bg-gray-700 text-gray-300 border border-gray-600">
                      <User className="h-4 w-4" />
                    </div>
                    <span className="text-sm text-white">{getUserName(selectedTask.assigneeId)}</span>
                  </div>
                </div>
                
                <div className="bg-[#1a1a1a] p-4 rounded-xl border border-[#2a2a2a]">
                  <h4 className="text-sm font-semibold text-gray-300 mb-2">Due Date</h4>
                  <div className="flex items-center space-x-2">
                    <Calendar className="h-5 w-5 text-gray-400" />
                    <span className={`text-sm ${isTaskOverdue(selectedTask) ? 'text-red-600 dark:text-red-400 font-medium' : 'text-white'}`}>
                      {new Date(selectedTask.dueDate).toLocaleDateString()}
                      {isTaskOverdue(selectedTask) && ' (Overdue)'}
                    </span>
                  </div>
                </div>
              </div>
              
              {selectedTask.type === 'Sales' && (
                <div className="bg-purple-900/20 p-4 rounded-xl space-y-3 border border-purple-200 dark:border-purple-800">
                  <h4 className="text-sm font-semibold text-purple-700 dark:text-purple-300 mb-2">Sales Information</h4>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-purple-700 dark:text-purple-300">Target Amount:</span>
                    <span className="text-sm font-semibold text-purple-700 dark:text-purple-300">
                      ${parseFloat(selectedTask.salesAmount || '0').toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-purple-700 dark:text-purple-300">Progress:</span>
                    <span className="text-sm font-semibold text-purple-700 dark:text-purple-300">
                      ${parseFloat(selectedTask.salesAchieved || '0').toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-purple-700 dark:text-purple-300">Approved:</span>
                    <span className="text-sm font-semibold text-green-700 dark:text-green-300">
                      ${parseFloat(selectedTask.salesApproved || '0').toLocaleString()}
                    </span>
                  </div>
                  {parseFloat(selectedTask.salesPendingApproval || '0') > 0 && (
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-purple-700 dark:text-purple-300">Awaiting Approval:</span>
                      <span className="text-sm font-semibold text-yellow-700 dark:text-yellow-300">
                        ${parseFloat(selectedTask.salesPendingApproval || '0').toLocaleString()}
                      </span>
                    </div>
                  )}
                  {canUpdateSalesAmount(selectedTask) && selectedTask.status !== 'Completed' && (
                    <button
                      onClick={() => {
                        setSalesProgressAmount(selectedTask.salesAchieved || '0');
                        setShowSalesProgressModal(true);
                      }}
                      className="w-full mt-2 bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                    >
                      Update Sales Progress
                    </button>
                  )}
                  {canApproveSales(selectedTask) && parseFloat(selectedTask.salesPendingApproval || '0') > 0 && (
                    <div className="flex gap-2 mt-3">
                      <button
                        onClick={() => handleSalesApproval(false)}
                        className="flex-1 bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                      >
                        Reject
                      </button>
                      <button
                        onClick={() => handleSalesApproval(true)}
                        className="flex-1 bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                      >
                        Approve
                      </button>
                    </div>
                  )}
                </div>
              )}
              
              {/* Checklist */}
              <div>
                <h4 className="text-sm font-semibold text-gray-300 mb-2">Checklist</h4>
                {selectedTask.checklist && selectedTask.checklist.length > 0 ? (
                  <div className="space-y-2">
                    {selectedTask.checklist.map((item: any, index: number) => (
                      <div key={index} className="flex items-center space-x-2 p-2 bg-[#1a1a1a] rounded-lg border border-[#2a2a2a]">
                        {canUpdateTaskStatus(selectedTask) ? (
                          <input
                            type="checkbox"
                            checked={item.completed}
                            onChange={() => handleToggleChecklistItem(selectedTask.id, selectedTask.checklist, index)}
                            className="rounded focus:ring-purple-500"
                          />
                        ) : (
                          <div className={`w-5 h-5 rounded flex items-center justify-center ${
                            item.completed 
                              ? 'bg-purple-500 text-white' 
                              : 'border border-gray-600'
                          }`}>
                            {item.completed && <Check className="h-3 w-3" />}
                          </div>
                        )}
                        <span className={`text-sm ${
                          item.completed 
                            ? 'text-gray-400 dark:text-gray-500 line-through' 
                            : 'text-white'
                        }`}>
                          {item.title}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-4 bg-[#1a1a1a] rounded-lg border border-[#2a2a2a]">
                    <p className="text-gray-500 dark:text-gray-400">No checklist items</p>
                  </div>
                )}
              </div>

              {/* Work Attachments */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-sm font-semibold text-gray-300">Work Attachments</h4>
                  {canAddAttachment(selectedTask) && (
                    <button
                      onClick={() => setShowAttachmentForm(!showAttachmentForm)}
                      className="text-xs text-purple-400 hover:text-purple-700 dark:hover:text-purple-300 flex items-center gap-1"
                    >
                      <Plus className="h-3 w-3" />
                      Add Link
                    </button>
                  )}
                </div>
                
                {showAttachmentForm && (
                  <div className="mb-3 p-3 bg-[#1a1a1a] rounded-lg border border-[#2a2a2a]">
                    <div className="space-y-2">
                      <input
                        type="text"
                        placeholder="Link title"
                        value={newAttachment.title}
                        onChange={(e) => setNewAttachment({ ...newAttachment, title: e.target.value })}
                        className="w-full px-3 py-2 text-sm rounded-lg border bg-[#0a0a0a] border-[#2a2a2a] text-white placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-purple-500"
                      />
                      <input
                        type="url"
                        placeholder="https://..."
                        value={newAttachment.url}
                        onChange={(e) => setNewAttachment({ ...newAttachment, url: e.target.value })}
                        className="w-full px-3 py-2 text-sm rounded-lg border bg-[#0a0a0a] border-[#2a2a2a] text-white placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-purple-500"
                      />
                      <div className="flex gap-2">
                        <button
                          onClick={() => {
                            setShowAttachmentForm(false);
                            setNewAttachment({ title: '', url: '', type: 'link' });
                          }}
                          className="flex-1 px-3 py-2 text-sm rounded-lg border border-[#2a2a2a] text-gray-300 hover:bg-gray-800"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={handleAddAttachment}
                          className="flex-1 px-3 py-2 text-sm rounded-lg bg-purple-600 hover:bg-purple-700 text-white"
                        >
                          Add
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {attachmentsLoading ? (
                  <div className="text-center py-4">
                    <div className="w-5 h-5 border-2 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
                  </div>
                ) : attachments.length > 0 ? (
                  <div className="space-y-2">
                    {attachments.map((attachment: any) => (
                      <div key={attachment.id} className="flex items-center justify-between p-2 bg-[#1a1a1a] rounded-lg border border-[#2a2a2a]">
                        <a
                          href={attachment.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-2 text-sm text-purple-400 hover:underline flex-1 min-w-0"
                        >
                          <ExternalLink className="h-4 w-4 flex-shrink-0" />
                          <span className="truncate">{attachment.title}</span>
                        </a>
                        {(attachment.userId === user?.id || ['Admin', 'Branch Manager', 'Coordinator'].includes(user?.role || '')) && (
                          <button
                            onClick={() => handleDeleteAttachment(attachment.id)}
                            className="p-1 text-gray-400 hover:text-red-500 flex-shrink-0"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-4 bg-[#1a1a1a] rounded-lg border border-[#2a2a2a]">
                    <Link className="h-5 w-5 mx-auto mb-1 text-gray-400" />
                    <p className="text-gray-500 dark:text-gray-400 text-sm">No attachments yet</p>
                    {canAddAttachment(selectedTask) && (
                      <p className="text-gray-400 dark:text-gray-500 text-xs mt-1">Add links to show your work progress</p>
                    )}
                  </div>
                )}
              </div>
              
              {/* Rating */}
              {selectedTask.status === 'Completed' && (
                <div className="bg-[#1a1a1a] p-4 rounded-xl border border-[#2a2a2a]">
                  <h4 className="text-sm font-semibold text-gray-300 mb-2">Performance Rating</h4>
                  {selectedTask.rating > 0 ? (
                    <div className="flex items-center space-x-2">
                      <div className="flex">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`h-5 w-5 ${
                              star <= selectedTask.rating ? 'text-yellow-400 fill-current' : 'text-gray-300 dark:text-gray-600'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="text-sm text-white">{selectedTask.rating}/5</span>
                    </div>
                  ) : canRateTask(selectedTask) ? (
                    <button
                      onClick={() => openRatingModal(selectedTask)}
                      className="px-4 py-2 rounded-lg border border-[#2a2a2a] bg-[#1a1a1a] text-gray-300 hover:bg-gray-800 text-sm flex items-center"
                    >
                      <Star className="h-4 w-4 mr-2" />
                      Rate Task
                    </button>
                  ) : (
                    <p className="text-sm text-gray-500 dark:text-gray-400">Not rated yet</p>
                  )}
                  
                  {selectedTask.feedback && (
                    <div className="mt-2 p-3 rounded-lg border border-[#2a2a2a] bg-[#111013]">
                      <p className="text-sm text-gray-300 italic">"{selectedTask.feedback}"</p>
                    </div>
                  )}
                </div>
              )}
              
              {/* Status Update Buttons */}
              {canUpdateTaskStatus(selectedTask) && selectedTask.status !== 'Completed' && (
                <div className="border-t border-[#2a2a2a] pt-6">
                  <h4 className="text-sm font-semibold text-gray-300 mb-4">Update Status</h4>
                  <div className="flex flex-wrap gap-3">
                    {selectedTask.status !== 'Pending' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateTaskStatus(selectedTask.id, 'Pending')}
                        className="px-4 py-2 bg-gray-800 text-gray-300 dark:bg-gray-800 dark:text-gray-200 rounded-lg hover:bg-gray-700 transition-colors border border-[#2a2a2a]"
                      >
                        Mark as Pending
                      </button>
                    )}
                    
                    {selectedTask.status !== 'In Progress' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateTaskStatus(selectedTask.id, 'In Progress')}
                        className="px-4 py-2 bg-blue-900/30 text-blue-300 dark:bg-blue-900/30 dark:text-blue-300 rounded-lg hover:bg-blue-200 dark:hover:bg-blue-800/30 transition-colors border border-blue-800"
                      >
                        Mark as In Progress
                      </button>
                    )}
                    
                    {selectedTask.status !== 'Completed' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateTaskStatus(selectedTask.id, 'Completed')}
                        className="px-4 py-2 bg-green-900/30 text-green-300 dark:bg-green-900/30 dark:text-green-300 rounded-lg hover:bg-green-200 dark:hover:bg-green-800/30 transition-colors border border-green-800"
                      >
                        Mark as Completed
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Task Rating Modal */}
      {showRatingModal && selectedTask && (
        <RatingModal
          isOpen={showRatingModal}
          onClose={() => setShowRatingModal(false)}
          task={{
            id: selectedTask.id,
            title: selectedTask.title,
            assigneeName: selectedTask.assigneeName
          }}
          onRated={() => {
            // Refresh task data by refetching
            refetch();
            setShowRatingModal(false);
          }}
        />
      )}

      {/* Sales Progress Update Modal - Redesigned with explicit dark mode */}
      {showSalesProgressModal && selectedTask && (
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4 overflow-y-auto bg-black/60 backdrop-blur-sm pt-8 pb-8">
          <div className="bg-[#111013] rounded-xl shadow-2xl w-full max-w-md border border-[#2a2a2a]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#2a2a2a]">
              <h2 className="text-xl font-bold text-white">Update Sales Progress</h2>
              <button
                onClick={() => setShowSalesProgressModal(false)}
                className="p-2 rounded-lg hover:bg-gray-800 text-gray-500 dark:text-gray-400"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <div className="px-6 py-6 space-y-6">
              <div className="bg-blue-900/20 border border-blue-800 rounded-lg p-4">
                <h3 className="font-semibold text-blue-900 dark:text-blue-100 mb-2">{selectedTask.title}</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-blue-700 dark:text-blue-300">Target Amount:</span>
                    <span className="font-medium text-blue-900 dark:text-blue-100">
                      ${parseFloat(selectedTask.salesAmount || '0').toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-blue-700 dark:text-blue-300">Current Progress:</span>
                    <span className="font-medium text-blue-900 dark:text-blue-100">
                      ${parseFloat(selectedTask.salesAchieved || '0').toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-blue-700 dark:text-blue-300">Approved Amount:</span>
                    <span className="font-medium text-green-600 dark:text-green-400">
                      ${parseFloat(selectedTask.salesApproved || '0').toLocaleString()}
                    </span>
                  </div>
                  {selectedTask.salesPendingApproval && parseFloat(selectedTask.salesPendingApproval) > 0 && (
                    <div className="flex justify-between">
                      <span className="text-blue-700 dark:text-blue-300">Pending Approval:</span>
                      <span className="font-medium text-amber-600 dark:text-amber-400">
                        ${parseFloat(selectedTask.salesPendingApproval || '0').toLocaleString()}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Update Pending for Approval ($)
                </label>
                <input
                  type="number"
                  value={salesProgressAmount}
                  onChange={(e) => setSalesProgressAmount(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border bg-[#1a1a1a] border-[#2a2a2a] text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  placeholder="Enter achieved sales amount"
                  min="0"
                  max={selectedTask.salesAmount || '0'}
                  step="0.01"
                />
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                  Enter the total amount you have achieved so far. This will be sent to your manager for approval.
                </p>
              </div>
            </div>
            
            <div className="flex justify-end gap-3 px-6 py-4 border-t border-[#2a2a2a]">
              <button
                type="button"
                onClick={() => setShowSalesProgressModal(false)}
                className="px-4 py-2 rounded-lg border border-[#2a2a2a] bg-[#1a1a1a] text-gray-300 hover:bg-gray-800 font-medium text-sm transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const amount = parseFloat(salesProgressAmount);
                  if (amount >= 0 && amount <= parseFloat(selectedTask.salesAmount || '0')) {
                    handleUpdateSalesProgress(selectedTask.id, amount);
                  } else {
                    toast.error('Please enter a valid amount between 0 and the target amount');
                  }
                }}
                className="px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-medium text-sm transition-colors disabled:opacity-50"
                disabled={!salesProgressAmount || parseFloat(salesProgressAmount) < 0}
              >
                Update Progress
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sales Approval Modal - Redesigned with explicit dark mode */}
      {showSalesApprovalModal && selectedTask && (
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4 overflow-y-auto bg-black/60 backdrop-blur-sm pt-8 pb-8">
          <div className="bg-[#111013] rounded-xl shadow-2xl w-full max-w-md border border-[#2a2a2a]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#2a2a2a]">
              <h3 className="text-xl font-bold text-white">Approve Sales Progress</h3>
              <button
                onClick={() => setShowSalesApprovalModal(false)}
                className="p-2 rounded-lg hover:bg-gray-800 text-gray-500 dark:text-gray-400"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <div className="px-6 py-6 space-y-4">
              <div>
                <h4 className="font-semibold text-white">
                  {selectedTask.title}
                </h4>
                <p className="text-sm text-gray-400">
                  {selectedTask.description}
                </p>
              </div>

              <div className="bg-[#1a1a1a] p-4 rounded-lg space-y-3 border border-[#2a2a2a]">
                <div className="flex justify-between">
                  <span className="text-sm font-medium text-gray-300">Target Amount:</span>
                  <span className="text-sm text-white">
                    ${parseFloat(selectedTask.salesAmount || '0').toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm font-medium text-gray-300">Currently Approved:</span>
                  <span className="text-sm text-white">
                    ${parseFloat(selectedTask.salesApproved || '0').toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between border-t border-[#2a2a2a] pt-2">
                  <span className="text-sm font-medium text-amber-600 dark:text-amber-400">Pending Approval:</span>
                  <span className="text-sm font-semibold text-amber-600 dark:text-amber-400">
                    ${parseFloat(selectedTask.salesPendingApproval || '0').toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="text-sm text-gray-300">
                <strong>Employee:</strong> {selectedTask.assignee?.name || 'Unassigned'}
              </div>
            </div>
            
            <div className="flex justify-end gap-3 px-6 py-4 border-t border-[#2a2a2a]">
              <button
                type="button"
                onClick={() => setShowSalesApprovalModal(false)}
                className="px-4 py-2 rounded-lg border border-[#2a2a2a] bg-[#1a1a1a] text-gray-300 hover:bg-gray-800 font-medium text-sm transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleSalesApproval(false)}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white font-medium text-sm transition-colors"
              >
                Reject
              </button>
              <button
                type="button"
                onClick={() => handleSalesApproval(true)}
                className="px-4 py-2 rounded-lg bg-green-600 hover:bg-green-700 text-white font-medium text-sm transition-colors"
              >
                Approve
              </button>
            </div>
          </div>
        </div>
      )}

        {/* Smart Task Form */}
        <SmartTaskForm
          isOpen={showSmartTaskForm}
          onClose={() => setShowSmartTaskForm(false)}
          onTaskCreated={() => {
            refetch();
            setShowSmartTaskForm(false);
          }}
        />

    </div>
  );
};

export default Tasks;