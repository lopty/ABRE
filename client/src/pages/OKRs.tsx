import React, { useState, useEffect } from 'react';
import { useApi, apiCall } from '../hooks/useApi';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';
import { 
  Target, 
  Plus, 
  X, 
  Edit, 
  Trash2, 
  ChevronDown, 
  ChevronUp, 
  CheckSquare, 
  Users, 
  Calendar, 
  Search, 
  Filter, 
  ArrowUpDown,
  Link,
  Flag,
  Award,
  BarChart3
} from 'lucide-react';

const OKRs = () => {
  const { user, token } = useAuth();
  const [activeTab, setActiveTab] = useState('objectives');
  const [showFilters, setShowFilters] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showProgressModal, setShowProgressModal] = useState(false);
  const [editingObjective, setEditingObjective] = useState(null);
  const [editingKeyResult, setEditingKeyResult] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [timeFilter, setTimeFilter] = useState('current');
  const [progressValue, setProgressValue] = useState(0);
  
  // Form state for creating/editing OKRs
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    dueDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 90 days from now
    owner: '',
    keyResults: [
      { title: '', progress: 0 }
    ]
  });
  
  // Local state to store objectives (for demo purposes)
  const [localObjectives, setLocalObjectives] = useState([]);
  
  // API data fetching with error handling
  const { 
    data: objectives, 
    loading: objectivesLoading, 
    error: objectivesError,
    refetch: refetchObjectives 
  } = useApi('/api/objectives');
  
  const { data: users } = useApi('/api/users');
  
  // Load from localStorage on mount
  useEffect(() => {
    const savedObjectives = localStorage.getItem('teamtrackr-objectives');
    if (savedObjectives) {
      try {
        setLocalObjectives(JSON.parse(savedObjectives));
      } catch (e) {
        console.error('Error parsing saved objectives:', e);
      }
    }
  }, []);
  
  // Sample data for demonstration when API fails
  const sampleObjectives = [
    {
      id: '1',
      title: 'Increase Sales Revenue',
      description: 'Grow our sales revenue by targeting new markets and improving conversion rates',
      progress: 75,
      dueDate: '2025-09-30',
      owner: 'Sales Team',
      createdBy: '550e8400-e29b-41d4-a716-446655440001',
      keyResults: [
        { id: '1-1', title: 'Achieve $1M in new sales', progress: 80 },
        { id: '1-2', title: 'Increase conversion rate to 15%', progress: 65 },
        { id: '1-3', title: 'Launch in 2 new territories', progress: 100 }
      ]
    },
    {
      id: '2',
      title: 'Improve Customer Satisfaction',
      description: 'Enhance overall customer experience and satisfaction metrics',
      progress: 60,
      dueDate: '2025-08-15',
      owner: 'Customer Success',
      createdBy: '550e8400-e29b-41d4-a716-446655440001',
      keyResults: [
        { id: '2-1', title: 'Achieve NPS score of 50+', progress: 70 },
        { id: '2-2', title: 'Reduce support response time to <2 hours', progress: 90 },
        { id: '2-3', title: 'Implement new customer feedback system', progress: 20 }
      ]
    },
    {
      id: '3',
      title: 'Streamline Operations',
      description: 'Improve internal processes to increase efficiency and reduce costs',
      progress: 40,
      dueDate: '2025-10-31',
      owner: 'Operations',
      createdBy: '550e8400-e29b-41d4-a716-446655440003',
      keyResults: [
        { id: '3-1', title: 'Reduce operational costs by 15%', progress: 30 },
        { id: '3-2', title: 'Implement new project management system', progress: 50 },
        { id: '3-3', title: 'Automate 5 key manual processes', progress: 40 }
      ]
    }
  ];

  // Use local objectives if available, otherwise use API data or sample data
  const displayObjectives = localObjectives.length > 0 
    ? localObjectives 
    : (objectivesError || !objectives ? sampleObjectives : objectives);

  // Handle adding a key result to the form
  const handleAddKeyResult = () => {
    setFormData({
      ...formData,
      keyResults: [...formData.keyResults, { title: '', progress: 0 }]
    });
  };

  // Handle removing a key result from the form
  const handleRemoveKeyResult = (index) => {
    if (formData.keyResults.length <= 1) {
      toast.error('At least one key result is required');
      return;
    }
    
    const updatedKeyResults = [...formData.keyResults];
    updatedKeyResults.splice(index, 1);
    
    setFormData({
      ...formData,
      keyResults: updatedKeyResults
    });
  };

  // Handle updating a key result in the form
  const handleKeyResultChange = (index, field, value) => {
    const updatedKeyResults = [...formData.keyResults];
    updatedKeyResults[index] = {
      ...updatedKeyResults[index],
      [field]: value
    };
    
    setFormData({
      ...formData,
      keyResults: updatedKeyResults
    });
  };

  // Handle form submission for creating a new OKR
  const handleCreateOKR = async (e) => {
    e.preventDefault();
    
    if (isSubmitting) return;
    
    // Validate form
    if (!formData.title || !formData.description || !formData.dueDate || !formData.owner) {
      toast.error('Please fill in all required fields');
      return;
    }
    
    if (formData.keyResults.some(kr => !kr.title)) {
      toast.error('All key results must have a title');
      return;
    }
    
    setIsSubmitting(true);
    
    try {
      // In a real app, this would call the API
      // await apiCall('/api/objectives', {
      //   method: 'POST',
      //   body: formData,
      //   token: token
      // });
      
      // For demo purposes, add to local state
      const newObjective = {
        id: Date.now().toString(),
        title: formData.title,
        description: formData.description,
        progress: 0, // New objectives start at 0% progress
        dueDate: formData.dueDate,
        owner: formData.owner,
        createdBy: user?.id || '550e8400-e29b-41d4-a716-446655440001', // Store creator ID
        keyResults: formData.keyResults.map((kr, index) => ({
          id: `${Date.now()}-${index}`,
          title: kr.title,
          progress: kr.progress
        }))
      };
      
      // Calculate initial progress based on key results
      if (newObjective.keyResults.length > 0) {
        const totalProgress = newObjective.keyResults.reduce((sum, kr) => sum + kr.progress, 0);
        newObjective.progress = Math.round(totalProgress / newObjective.keyResults.length);
      }
      
      const updatedObjectives = [...localObjectives, newObjective];
      setLocalObjectives(updatedObjectives);
      
      // Save to localStorage
      localStorage.setItem('teamtrackr-objectives', JSON.stringify(updatedObjectives));
      
      toast.success('Objective created successfully!');
      setShowCreateModal(false);
      resetForm();
      
      // In a real app, refetch data
      // refetchObjectives();
    } catch (error) {
      toast.error(error.message || 'Failed to create objective');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle updating key result progress
  const handleUpdateProgress = (objectiveId, keyResultId, newProgress) => {
    // Find the objective
    const updatedObjectives = localObjectives.map(objective => {
      if (objective.id === objectiveId) {
        // Update the specific key result
        const updatedKeyResults = objective.keyResults.map(kr => {
          if (kr.id === keyResultId) {
            return { ...kr, progress: newProgress };
          }
          return kr;
        });
        
        // Recalculate overall objective progress
        const totalProgress = updatedKeyResults.reduce((sum, kr) => sum + kr.progress, 0);
        const avgProgress = Math.round(totalProgress / updatedKeyResults.length);
        
        return {
          ...objective,
          keyResults: updatedKeyResults,
          progress: avgProgress
        };
      }
      return objective;
    });
    
    setLocalObjectives(updatedObjectives);
    
    // Save to localStorage
    localStorage.setItem('teamtrackr-objectives', JSON.stringify(updatedObjectives));
    
    toast.success('Progress updated successfully!');
    setShowProgressModal(false);
  };

  // Reset form to initial state
  const resetForm = () => {
    setFormData({
      title: '',
      description: '',
      dueDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      owner: '',
      keyResults: [
        { title: '', progress: 0 }
      ]
    });
  };

  // Filter objectives based on search and filters
  const getFilteredObjectives = () => {
    return displayObjectives.filter(objective => {
      const matchesSearch = 
        objective.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        objective.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
        objective.owner.toLowerCase().includes(searchTerm.toLowerCase());
      
      const matchesStatus = statusFilter === 'all' || 
        (statusFilter === 'completed' && objective.progress === 100) ||
        (statusFilter === 'in-progress' && objective.progress > 0 && objective.progress < 100) ||
        (statusFilter === 'not-started' && objective.progress === 0);
      
      // Time filter logic
      let matchesTime = true;
      if (timeFilter === 'current') {
        const dueDate = new Date(objective.dueDate);
        const now = new Date();
        matchesTime = dueDate >= now;
      } else if (timeFilter === 'past') {
        const dueDate = new Date(objective.dueDate);
        const now = new Date();
        matchesTime = dueDate < now;
      }
      
      return matchesSearch && matchesStatus && matchesTime;
    });
  };

  const filteredObjectives = getFilteredObjectives();

  // Open edit modal for an objective
  const handleEditObjective = (objective) => {
    // Check if user has permission to edit
    if (objective.createdBy !== user?.id && !['Manager', 'Administrator'].includes(user?.role)) {
      toast.error('You do not have permission to edit this objective');
      return;
    }
    
    setEditingObjective(objective);
    setFormData({
      title: objective.title,
      description: objective.description,
      dueDate: objective.dueDate,
      owner: objective.owner,
      keyResults: objective.keyResults.map(kr => ({
        id: kr.id,
        title: kr.title,
        progress: kr.progress
      }))
    });
    setShowEditModal(true);
  };

  // Handle form submission for editing an OKR
  const handleEditOKR = async (e) => {
    e.preventDefault();
    
    if (isSubmitting || !editingObjective) return;
    
    // Validate form
    if (!formData.title || !formData.description || !formData.dueDate || !formData.owner) {
      toast.error('Please fill in all required fields');
      return;
    }
    
    if (formData.keyResults.some(kr => !kr.title)) {
      toast.error('All key results must have a title');
      return;
    }
    
    setIsSubmitting(true);
    
    try {
      // In a real app, this would call the API
      // await apiCall(`/api/objectives/${editingObjective.id}`, {
      //   method: 'PUT',
      //   body: formData,
      //   token: token
      // });
      
      // For demo purposes, update local state
      const updatedObjectives = localObjectives.map(obj => {
        if (obj.id === editingObjective.id) {
          // Calculate progress based on key results
          const totalProgress = formData.keyResults.reduce((sum, kr) => sum + kr.progress, 0);
          const avgProgress = Math.round(totalProgress / formData.keyResults.length);
          
          return {
            ...obj,
            title: formData.title,
            description: formData.description,
            dueDate: formData.dueDate,
            owner: formData.owner,
            progress: avgProgress,
            keyResults: formData.keyResults.map(kr => ({
              id: kr.id || `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
              title: kr.title,
              progress: kr.progress
            }))
          };
        }
        return obj;
      });
      
      setLocalObjectives(updatedObjectives);
      
      // Save to localStorage
      localStorage.setItem('teamtrackr-objectives', JSON.stringify(updatedObjectives));
      
      toast.success('Objective updated successfully!');
      setShowEditModal(false);
      setEditingObjective(null);
      resetForm();
      
      // In a real app, refetch data
      // refetchObjectives();
    } catch (error) {
      toast.error(error.message || 'Failed to update objective');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle deleting an objective
  const handleDeleteObjective = (objectiveId) => {
    // Find the objective to check permissions
    const objective = localObjectives.find(obj => obj.id === objectiveId);
    
    // Check if user has permission to delete
    if (objective && objective.createdBy !== user?.id && !['Manager', 'Administrator'].includes(user?.role)) {
      toast.error('You do not have permission to delete this objective');
      return;
    }
    
    if (window.confirm('Are you sure you want to delete this objective? This action cannot be undone.')) {
      try {
        // In a real app, this would call the API
        // await apiCall(`/api/objectives/${objectiveId}`, {
        //   method: 'DELETE',
        //   token: token
        // });
        
        // For demo purposes, update local state
        const updatedObjectives = localObjectives.filter(obj => obj.id !== objectiveId);
        setLocalObjectives(updatedObjectives);
        
        // Save to localStorage
        localStorage.setItem('teamtrackr-objectives', JSON.stringify(updatedObjectives));
        
        toast.success('Objective deleted successfully!');
        
        // In a real app, refetch data
        // refetchObjectives();
      } catch (error) {
        toast.error(error.message || 'Failed to delete objective');
      }
    }
  };

  // Open progress update modal for a key result
  const handleOpenProgressModal = (objective, keyResult) => {
    // Check if user has permission to update progress
    if (objective.createdBy !== user?.id && !['Manager', 'Administrator'].includes(user?.role)) {
      toast.error('You do not have permission to update progress for this objective');
      return;
    }
    
    setEditingObjective(objective);
    setEditingKeyResult(keyResult);
    setProgressValue(keyResult.progress);
    setShowProgressModal(true);
  };

  // Check if user can edit an objective
  const canEditObjective = (objective) => {
    return objective.createdBy === user?.id || ['Manager', 'Administrator'].includes(user?.role);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center space-y-4 sm:space-y-0">
        <div>
          <h1 className="text-3xl font-bold text-white">OKRs & Goals</h1>
          <p className="text-gray-400 mt-2">Track objectives and key results across your organization</p>
        </div>
        <div className="flex space-x-3">
          <button
            onClick={() => setShowFilters(!showFilters)}
            className="monday-btn-secondary"
          >
            <Filter className="h-5 w-5 mr-2" />
            Filters
            {showFilters ? <ChevronUp className="h-4 w-4 ml-2" /> : <ChevronDown className="h-4 w-4 ml-2" />}
          </button>
          <button
            onClick={() => setShowCreateModal(true)}
            className="monday-btn-primary"
          >
            <Plus className="h-5 w-5 mr-2" />
            Create OKR
          </button>
        </div>
      </div>

      {/* Filters */}
      {showFilters && (
        <div className="meta-card p-6 animate-scale-in">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <div className="relative">
                <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400 h-5 w-5" />
                <input
                  type="text"
                  placeholder="Search OKRs..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="search-input"
                />
              </div>
            </div>
            
            <div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="monday-form-select"
              >
                <option value="all">All Statuses</option>
                <option value="completed">Completed</option>
                <option value="in-progress">In Progress</option>
                <option value="not-started">Not Started</option>
              </select>
            </div>
            
            <div>
              <select
                value={timeFilter}
                onChange={(e) => setTimeFilter(e.target.value)}
                className="monday-form-select"
              >
                <option value="current">Current Period</option>
                <option value="past">Past Periods</option>
                <option value="all">All Time</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* OKR Progress Overview */}
      <div className="meta-card p-6">
        <h2 className="text-xl font-bold text-white mb-6">OKR Progress Overview</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {filteredObjectives.map(objective => (
            <div key={objective.id} className="monday-modal-content">
              <div className="flex items-center justify-between mb-4">
                <div className="p-3 bg-blue-900/30 rounded-xl">
                  <Target className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                </div>
                {canEditObjective(objective) && (
                  <div className="flex space-x-2">
                    <button
                      onClick={() => handleEditObjective(objective)}
                      className="p-2 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-gray-700 rounded-lg transition-colors duration-200"
                    >
                      <Edit className="h-5 w-5" />
                    </button>
                    <button
                      onClick={() => handleDeleteObjective(objective.id)}
                      className="p-2 text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-gray-700 rounded-lg transition-colors duration-200"
                    >
                      <Trash2 className="h-5 w-5" />
                    </button>
                  </div>
                )}
              </div>
              
              <h3 className="text-lg font-bold text-white mb-2">{objective.title}</h3>
              <p className="text-sm text-gray-400 mb-4">{objective.description}</p>
              
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-gray-400">Progress</span>
                <span className="text-sm font-medium text-white">{objective.progress}%</span>
              </div>
              <div className="w-full bg-gray-700 dark:bg-gray-700 rounded-full h-2.5 mb-4">
                <div 
                  className={`h-2.5 rounded-full ${
                    objective.progress >= 90 ? 'bg-green-500' :
                    objective.progress >= 60 ? 'bg-blue-500' :
                    objective.progress >= 30 ? 'bg-yellow-500' : 'bg-red-500'
                  }`}
                  style={{ width: `${objective.progress}%` }}
                ></div>
              </div>
              
              <div className="space-y-3">
                {objective.keyResults.map(kr => (
                  <div key={kr.id} className="flex items-center justify-between">
                    <span className="text-sm text-white truncate pr-4">{kr.title}</span>
                    <span className="text-xs font-medium text-white">{kr.progress}%</span>
                  </div>
                ))}
              </div>
              
              <div className="mt-4 pt-4 border-t border-gray-700">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-gray-500 dark:text-gray-400">Owner</span>
                  <span className="text-xs font-medium text-white">{objective.owner}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Key Results Table */}
      <div className="meta-card p-6">
        <h2 className="text-xl font-bold text-white mb-6">Key Results</h2>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead className="bg-gray-700/50">
              <tr>
                <th className="teams-table-header">Key Result</th>
                <th className="teams-table-header">Objective</th>
                <th className="teams-table-header">Owner</th>
                <th className="teams-table-header">Progress</th>
                <th className="teams-table-header">Status</th>
                <th className="teams-table-header">Actions</th>
              </tr>
            </thead>
            <tbody className="monday-modal-content">
              {filteredObjectives.flatMap(objective => 
                objective.keyResults.map(kr => (
                  <tr key={kr.id} className="hover:bg-gray-700/50">
                    <td className="teams-monday-table-cell">
                      <span className="text-sm font-medium text-white">{kr.title}</span>
                    </td>
                    <td className="teams-monday-table-cell">
                      <span className="text-sm text-white">{objective.title}</span>
                    </td>
                    <td className="teams-monday-table-cell">
                      <span className="text-sm text-white">{objective.owner}</span>
                    </td>
                    <td className="teams-monday-table-cell">
                      <div className="flex items-center space-x-2">
                        <div className="w-20 bg-gray-700 dark:bg-gray-700 rounded-full h-2.5">
                          <div 
                            className={`h-2.5 rounded-full ${
                              kr.progress >= 90 ? 'bg-green-500' :
                              kr.progress >= 60 ? 'bg-blue-500' :
                              kr.progress >= 30 ? 'bg-yellow-500' : 'bg-red-500'
                            }`}
                            style={{ width: `${kr.progress}%` }}
                          ></div>
                        </div>
                        <span className="text-sm font-medium text-white">{kr.progress}%</span>
                      </div>
                    </td>
                    <td className="teams-monday-table-cell">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        kr.progress === 100 ? 'bg-green-900/30 text-green-300 dark:bg-green-900/30 dark:text-green-300' :
                        kr.progress >= 50 ? 'bg-blue-900/30 text-blue-300 dark:bg-blue-900/30 dark:text-blue-300' :
                        kr.progress >= 25 ? 'bg-yellow-900/30 text-yellow-300 dark:bg-yellow-900/30 dark:text-yellow-300' :
                        'bg-red-900/30 text-red-300 dark:bg-red-900/30 dark:text-red-300'
                      }`}>
                        {kr.progress === 100 ? 'Completed' : 
                         kr.progress >= 50 ? 'On Track' :
                         kr.progress >= 25 ? 'At Risk' : 'Off Track'}
                      </span>
                    </td>
                    <td className="teams-monday-table-cell">
                      <div className="flex items-center space-x-2">
                        {canEditObjective(objective) && (
                          <button
                            className="p-1 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 rounded"
                            title="Update Progress"
                            onClick={() => handleOpenProgressModal(objective, kr)}
                          >
                            <Edit className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create OKR Modal */}
      {showCreateModal && (
        <div className="monday-modal">
          <div className="monday-modal-content">
            <div className="monday-modal-header">
              <h2 className="text-xl font-bold text-white">Create New OKR</h2>
              <button
                onClick={() => setShowCreateModal(false)}
                className="p-2 hover:bg-gray-700 rounded-xl transition-colors duration-200"
                disabled={isSubmitting}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <form onSubmit={handleCreateOKR} className="p-6 space-y-6">
              <div>
                <label className="monday-form-label">
                  Objective Title
                </label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({...formData, title: e.target.value})}
                  className="monday-input"
                  placeholder="Enter objective title"
                  disabled={isSubmitting}
                />
              </div>

              <div>
                <label className="monday-form-label">
                  Description
                </label>
                <textarea
                  required
                  value={formData.description}
                  onChange={(e) => setFormData({...formData, description: e.target.value})}
                  className="monday-input"
                  rows={3}
                  placeholder="Describe the objective"
                  disabled={isSubmitting}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="monday-form-label">
                    Due Date
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.dueDate}
                    onChange={(e) => setFormData({...formData, dueDate: e.target.value})}
                    className="monday-input"
                    disabled={isSubmitting}
                  />
                </div>
                
                <div>
                  <label className="monday-form-label">
                    Owner
                  </label>
                  <select
                    required
                    value={formData.owner}
                    onChange={(e) => setFormData({...formData, owner: e.target.value})}
                    className="monday-form-select"
                    disabled={isSubmitting}
                  >
                    <option value="">Select owner...</option>
                    <option value="Sales Team">Sales Team</option>
                    <option value="Marketing Team">Marketing Team</option>
                    <option value="Customer Success">Customer Success</option>
                    <option value="Operations">Operations</option>
                    <option value="IT Department">IT Department</option>
                    <option value="HR Department">HR Department</option>
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-sm font-semibold text-gray-300">
                    Key Results
                  </label>
                  <button
                    type="button"
                    onClick={handleAddKeyResult}
                    className="text-sm text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors duration-200"
                    disabled={isSubmitting}
                  >
                    + Add Key Result
                  </button>
                </div>
                
                <div className="space-y-4">
                  {formData.keyResults.map((kr, index) => (
                    <div key={index} className="bg-gray-700/50 p-4 rounded-xl">
                      <div className="flex items-center justify-between mb-3">
                        <h5 className="font-semibold text-white">Key Result {index + 1}</h5>
                        <button
                          type="button"
                          onClick={() => handleRemoveKeyResult(index)}
                          className="p-1 text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-gray-700 rounded-lg transition-colors duration-200"
                          disabled={isSubmitting}
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                      
                      <div className="space-y-3">
                        <div>
                          <label className="block text-xs font-medium text-gray-400 mb-1">
                            Title
                          </label>
                          <input
                            type="text"
                            required
                            value={kr.title}
                            onChange={(e) => handleKeyResultChange(index, 'title', e.target.value)}
                            className="teams-input"
                            placeholder="Enter key result title"
                            disabled={isSubmitting}
                          />
                        </div>
                        
                        <div>
                          <label className="block text-xs font-medium text-gray-400 mb-1">
                            Initial Progress (%)
                          </label>
                          <input
                            type="number"
                            min="0"
                            max="100"
                            value={kr.progress}
                            onChange={(e) => handleKeyResultChange(index, 'progress', parseInt(e.target.value) || 0)}
                            className="teams-input"
                            disabled={isSubmitting}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex space-x-4 pt-4">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="monday-btn-secondary flex-1"
                  disabled={isSubmitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="monday-btn-primary flex-1"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <div className="flex items-center justify-center">
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                      Creating...
                    </div>
                  ) : 'Create OKR'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit OKR Modal */}
      {showEditModal && editingObjective && (
        <div className="monday-modal">
          <div className="monday-modal-content">
            <div className="monday-modal-header">
              <h2 className="text-xl font-bold text-white">Edit OKR</h2>
              <button
                onClick={() => setShowEditModal(false)}
                className="p-2 hover:bg-gray-700 rounded-xl transition-colors duration-200"
                disabled={isSubmitting}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <form onSubmit={handleEditOKR} className="p-6 space-y-6">
              <div>
                <label className="monday-form-label">
                  Objective Title
                </label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({...formData, title: e.target.value})}
                  className="monday-input"
                  placeholder="Enter objective title"
                  disabled={isSubmitting}
                />
              </div>

              <div>
                <label className="monday-form-label">
                  Description
                </label>
                <textarea
                  required
                  value={formData.description}
                  onChange={(e) => setFormData({...formData, description: e.target.value})}
                  className="monday-input"
                  rows={3}
                  placeholder="Describe the objective"
                  disabled={isSubmitting}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="monday-form-label">
                    Due Date
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.dueDate}
                    onChange={(e) => setFormData({...formData, dueDate: e.target.value})}
                    className="monday-input"
                    disabled={isSubmitting}
                  />
                </div>
                
                <div>
                  <label className="monday-form-label">
                    Owner
                  </label>
                  <select
                    required
                    value={formData.owner}
                    onChange={(e) => setFormData({...formData, owner: e.target.value})}
                    className="monday-form-select"
                    disabled={isSubmitting}
                  >
                    <option value="">Select owner...</option>
                    <option value="Sales Team">Sales Team</option>
                    <option value="Marketing Team">Marketing Team</option>
                    <option value="Customer Success">Customer Success</option>
                    <option value="Operations">Operations</option>
                    <option value="IT Department">IT Department</option>
                    <option value="HR Department">HR Department</option>
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-sm font-semibold text-gray-300">
                    Key Results
                  </label>
                  <button
                    type="button"
                    onClick={handleAddKeyResult}
                    className="text-sm text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors duration-200"
                    disabled={isSubmitting}
                  >
                    + Add Key Result
                  </button>
                </div>
                
                <div className="space-y-4">
                  {formData.keyResults.map((kr, index) => (
                    <div key={index} className="bg-gray-700/50 p-4 rounded-xl">
                      <div className="flex items-center justify-between mb-3">
                        <h5 className="font-semibold text-white">Key Result {index + 1}</h5>
                        <button
                          type="button"
                          onClick={() => handleRemoveKeyResult(index)}
                          className="p-1 text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-gray-700 rounded-lg transition-colors duration-200"
                          disabled={isSubmitting}
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                      
                      <div className="space-y-3">
                        <div>
                          <label className="block text-xs font-medium text-gray-400 mb-1">
                            Title
                          </label>
                          <input
                            type="text"
                            required
                            value={kr.title}
                            onChange={(e) => handleKeyResultChange(index, 'title', e.target.value)}
                            className="teams-input"
                            placeholder="Enter key result title"
                            disabled={isSubmitting}
                          />
                        </div>
                        
                        <div>
                          <label className="block text-xs font-medium text-gray-400 mb-1">
                            Progress (%)
                          </label>
                          <input
                            type="number"
                            min="0"
                            max="100"
                            value={kr.progress}
                            onChange={(e) => handleKeyResultChange(index, 'progress', parseInt(e.target.value) || 0)}
                            className="teams-input"
                            disabled={isSubmitting}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex space-x-4 pt-4">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="monday-btn-secondary flex-1"
                  disabled={isSubmitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="monday-btn-primary flex-1"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <div className="flex items-center justify-center">
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                      Updating...
                    </div>
                  ) : 'Update OKR'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Progress Update Modal */}
      {showProgressModal && editingObjective && editingKeyResult && (
        <div className="monday-modal">
          <div className="monday-modal-content">
            <div className="monday-modal-header">
              <h2 className="text-xl font-bold text-white">Update Progress</h2>
              <button
                onClick={() => setShowProgressModal(false)}
                className="p-2 hover:bg-gray-700 rounded-xl transition-colors duration-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <div className="p-6 space-y-6">
              <div>
                <h3 className="font-semibold text-white mb-2">{editingKeyResult.title}</h3>
                <p className="text-sm text-gray-400 mb-4">
                  Part of objective: {editingObjective.title}
                </p>
              </div>
              
              <div>
                <label className="monday-form-label">
                  Current Progress: {editingKeyResult.progress}%
                </label>
                <div className="w-full bg-gray-700 dark:bg-gray-700 rounded-full h-2.5 mb-4">
                  <div 
                    className={`h-2.5 rounded-full ${
                      editingKeyResult.progress >= 90 ? 'bg-green-500' :
                      editingKeyResult.progress >= 60 ? 'bg-blue-500' :
                      editingKeyResult.progress >= 30 ? 'bg-yellow-500' : 'bg-red-500'
                    }`}
                    style={{ width: `${editingKeyResult.progress}%` }}
                  ></div>
                </div>
              </div>
              
              <div>
                <label className="monday-form-label">
                  New Progress (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={progressValue}
                  onChange={(e) => setProgressValue(parseInt(e.target.value) || 0)}
                  className="monday-input"
                />
              </div>
              
              <div className="flex space-x-4 pt-4">
                <button
                  type="button"
                  onClick={() => setShowProgressModal(false)}
                  className="monday-btn-secondary flex-1"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleUpdateProgress(editingObjective.id, editingKeyResult.id, progressValue)}
                  className="monday-btn-primary flex-1"
                >
                  Update Progress
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Empty State */}
      {filteredObjectives.length === 0 && (
        <div className="text-center py-12">
          <Target className="h-16 w-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-white mb-2">No OKRs found</h3>
          <p className="text-gray-400 mb-6">
            {searchTerm || statusFilter !== 'all' || timeFilter !== 'current'
              ? 'Try adjusting your filters to see more results.'
              : 'Create your first OKR to start tracking objectives and key results.'}
          </p>
          <button
            onClick={() => setShowCreateModal(true)}
            className="monday-btn-primary"
          >
            <Plus className="h-5 w-5 mr-2" />
            Create OKR
          </button>
        </div>
      )}
    </div>
  );
};

export default OKRs;