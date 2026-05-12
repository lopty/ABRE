import React, { useState, useEffect } from 'react';
import { useApi, apiCall } from '../hooks/useApi';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';
import { 
  BookOpen, 
  Plus, 
  X, 
  Edit, 
  Trash2, 
  Search, 
  Filter, 
  Calendar, 
  User, 
  CheckCircle, 
  AlertTriangle, 
  HelpCircle,
  ChevronDown,
  ChevronUp,
  Download,
  ArrowUpDown,
  Tag
} from 'lucide-react';

interface GrowthNote {
  id: string;
  userId: string;
  authorId: string;
  content: string;
  tag: 'improving' | 'needs_attention' | 'neutral';
  createdAt: string;
}

const GrowthTracker: React.FC = () => {
  const { user, token } = useAuth();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingNote, setEditingNote] = useState<GrowthNote | null>(null);
  const [selectedUser, setSelectedUser] = useState<string>('');
  const [noteContent, setNoteContent] = useState<string>('');
  const [noteTag, setNoteTag] = useState<'improving' | 'needs_attention' | 'neutral'>('neutral');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<string>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const { data: users, loading: usersLoading } = useApi('/api/users');
  const { data: growthNotes, loading: notesLoading, refetch: refetchNotes } = useApi('/api/growth-notes');
  const { data: myNotes, loading: myNotesLoading } = useApi('/api/growth-notes/me');

  // Set default selected user based on role
  useEffect(() => {
    if (user && ['Employee', 'Intern'].includes(user.role)) {
      setSelectedUser(user.id);
    }
  }, [user]);

  // Sample data for demonstration
  const sampleGrowthNotes = [
    {
      id: '1',
      userId: '550e8400-e29b-41d4-a716-446655440002',
      authorId: '550e8400-e29b-41d4-a716-446655440001',
      content: 'Showing great improvement in project management skills',
      tag: 'improving' as 'improving',
      createdAt: '2025-06-10T09:00:00Z'
    },
    {
      id: '2',
      userId: '550e8400-e29b-41d4-a716-446655440003',
      authorId: '550e8400-e29b-41d4-a716-446655440001',
      content: 'Needs to work on meeting deadlines consistently',
      tag: 'needs_attention' as 'needs_attention',
      createdAt: '2025-06-09T14:30:00Z'
    },
    {
      id: '3',
      userId: '550e8400-e29b-41d4-a716-446655440004',
      authorId: '550e8400-e29b-41d4-a716-446655440001',
      content: 'Regular performance, maintaining expected standards',
      tag: 'neutral' as 'neutral',
      createdAt: '2025-06-08T11:15:00Z'
    },
    {
      id: '4',
      userId: '550e8400-e29b-41d4-a716-446655440002',
      authorId: '550e8400-e29b-41d4-a716-446655440001',
      content: 'Excellent communication with clients, receiving positive feedback',
      tag: 'improving' as 'improving',
      createdAt: '2025-06-07T16:45:00Z'
    },
    {
      id: '5',
      userId: user?.id || '',
      authorId: '550e8400-e29b-41d4-a716-446655440001',
      content: 'Showing initiative in learning new technologies',
      tag: 'improving' as 'improving',
      createdAt: '2025-06-06T10:30:00Z'
    },
    {
      id: '6',
      userId: user?.id || '',
      authorId: '550e8400-e29b-41d4-a716-446655440001',
      content: 'Needs to improve documentation practices',
      tag: 'needs_attention' as 'needs_attention',
      createdAt: '2025-06-05T13:20:00Z'
    }
  ];

  // Use sample data if no real data is available
  const displayGrowthNotes = growthNotes && growthNotes.length > 0 ? growthNotes : sampleGrowthNotes;
  const displayMyNotes = myNotes && myNotes.length > 0 ? myNotes : sampleGrowthNotes.filter(note => note.userId === user?.id);

  const handleCreateNote = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedUser || !noteContent) {
      toast.error('Please fill in all required fields');
      return;
    }
    
    if (isSubmitting) return;
    setIsSubmitting(true);
    
    try {
      // In a real app, this would call the API
      // await apiCall('/api/growth-notes', {
      //   method: 'POST',
      //   body: {
      //     userId: selectedUser,
      //     content: noteContent,
      //     tag: noteTag
      //   },
      //   token: token!
      // });
      
      // Simulate API call success
      setTimeout(() => {
        // Add to sample data
        const newNote = {
          id: Math.random().toString(36).substring(2, 15),
          userId: selectedUser,
          authorId: user?.id || '',
          content: noteContent,
          tag: noteTag,
          createdAt: new Date().toISOString()
        };
        
        // Add to beginning of array
        sampleGrowthNotes.unshift(newNote);
        
        toast.success('Growth note added successfully!');
        setShowCreateModal(false);
        setNoteContent('');
        setNoteTag('neutral');
        setIsSubmitting(false);
        refetchNotes();
      }, 500);
    } catch (error: any) {
      toast.error(error.message || 'Failed to add growth note');
      setIsSubmitting(false);
    }
  };

  const handleEditNote = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!editingNote || !noteContent) {
      toast.error('Please fill in all required fields');
      return;
    }
    
    if (isSubmitting) return;
    setIsSubmitting(true);
    
    try {
      // In a real app, this would call the API
      // await apiCall(`/api/growth-notes/${editingNote.id}`, {
      //   method: 'PUT',
      //   body: {
      //     content: noteContent,
      //     tag: noteTag
      //   },
      //   token: token!
      // });
      
      // Simulate API call success
      setTimeout(() => {
        // Update in sample data
        const noteIndex = sampleGrowthNotes.findIndex(note => note.id === editingNote.id);
        if (noteIndex !== -1) {
          sampleGrowthNotes[noteIndex] = {
            ...sampleGrowthNotes[noteIndex],
            content: noteContent,
            tag: noteTag
          };
        }
        
        toast.success('Growth note updated successfully!');
        setShowEditModal(false);
        setEditingNote(null);
        setNoteContent('');
        setNoteTag('neutral');
        setIsSubmitting(false);
        refetchNotes();
      }, 500);
    } catch (error: any) {
      toast.error(error.message || 'Failed to update growth note');
      setIsSubmitting(false);
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    if (window.confirm('Are you sure you want to delete this growth note?')) {
      try {
        // In a real app, this would call the API
        // await apiCall(`/api/growth-notes/${noteId}`, {
        //   method: 'DELETE',
        //   token: token!
        // });
        
        // Simulate API call success
        setTimeout(() => {
          // Remove from sample data
          const noteIndex = sampleGrowthNotes.findIndex(note => note.id === noteId);
          if (noteIndex !== -1) {
            sampleGrowthNotes.splice(noteIndex, 1);
          }
          
          toast.success('Growth note deleted successfully!');
          refetchNotes();
        }, 500);
      } catch (error: any) {
        toast.error(error.message || 'Failed to delete growth note');
      }
    }
  };

  const openEditModal = (note: GrowthNote) => {
    setEditingNote(note);
    setNoteContent(note.content);
    setNoteTag(note.tag);
    setShowEditModal(true);
  };

  const getAvailableUsers = () => {
    if (!users || !user) return [];
    
    // Filter users based on role permissions
    if (user.role === 'Manager') {
      return users.filter((u: any) => u.id !== user.id);
    } else if (user.role === 'Branch Manager') {
      return users.filter((u: any) => u.branchId === user.branchId && u.id !== user.id);
    } else if (user.role === 'Coordinator') {
      return users.filter((u: any) => u.departmentId === user.departmentId && u.id !== user.id);
    } else {
      return users.filter((u: any) => u.id === user.id);
    }
  };

  const getFilteredNotes = () => {
    if (!displayGrowthNotes) return [];
    
    // Filter notes based on user role
    let filteredNotes = displayGrowthNotes;
    
    if (user?.role === 'Employee' || user?.role === 'Intern') {
      // Employees and interns can only see their own notes
      filteredNotes = displayGrowthNotes.filter((note: GrowthNote) => note.userId === user.id);
    } else if (user?.role === 'Coordinator') {
      // Coordinators can see notes for users in their department
      const departmentUsers = users?.filter((u: any) => u.departmentId === user.departmentId) || [];
      const userIds = departmentUsers.map((u: any) => u.id);
      filteredNotes = displayGrowthNotes.filter((note: GrowthNote) => userIds.includes(note.userId));
    } else if (user?.role === 'Branch Manager') {
      // Branch managers can see notes for users in their branch
      const branchUsers = users?.filter((u: any) => u.branchId === user.branchId) || [];
      const userIds = branchUsers.map((u: any) => u.id);
      filteredNotes = displayGrowthNotes.filter((note: GrowthNote) => userIds.includes(note.userId));
    }
    
    // Apply additional filters
    return filteredNotes.filter((note: GrowthNote) => {
      const matchesSearch = note.content.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesTag = tagFilter === 'all' || note.tag === tagFilter;
      
      let matchesDate = true;
      if (dateFilter === 'today') {
        const today = new Date().toDateString();
        const noteDate = new Date(note.createdAt).toDateString();
        matchesDate = noteDate === today;
      } else if (dateFilter === 'week') {
        const weekAgo = new Date();
        weekAgo.setDate(weekAgo.getDate() - 7);
        const noteDate = new Date(note.createdAt);
        matchesDate = noteDate >= weekAgo;
      } else if (dateFilter === 'month') {
        const monthAgo = new Date();
        monthAgo.setMonth(monthAgo.getMonth() - 1);
        const noteDate = new Date(note.createdAt);
        matchesDate = noteDate >= monthAgo;
      }
      
      return matchesSearch && matchesTag && matchesDate;
    });
  };

  const getUserName = (userId: string) => {
    if (!users) return 'Unknown User';
    const foundUser = users.find((u: any) => u.id === userId);
    return foundUser ? foundUser.name : 'Unknown User';
  };

  const getTagBadge = (tag: string) => {
    switch (tag) {
      case 'improving':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-900/30 text-green-300 dark:bg-green-900/30 dark:text-green-300">
            <CheckCircle className="h-3 w-3 mr-1" />
            Improving
          </span>
        );
      case 'needs_attention':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-900/30 text-red-300 dark:bg-red-900/30 dark:text-red-300">
            <AlertTriangle className="h-3 w-3 mr-1" />
            Needs Attention
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-800 text-gray-300 dark:bg-gray-700/50 dark:text-gray-300">
            <HelpCircle className="h-3 w-3 mr-1" />
            Neutral
          </span>
        );
    }
  };

  const canManageNote = (note: GrowthNote) => {
    if (!user) return false;
    
    // Note author can always manage their own notes
    if (note.authorId === user.id) return true;
    
    // Managers can manage all notes
    if (user.role === 'Manager') return true;
    
    // Branch managers can manage notes for users in their branch
    if (user.role === 'Branch Manager') {
      const noteUser = users?.find((u: any) => u.id === note.userId);
      return noteUser && noteUser.branchId === user.branchId;
    }
    
    // Coordinators can manage notes for users in their department
    if (user.role === 'Coordinator') {
      const noteUser = users?.find((u: any) => u.id === note.userId);
      return noteUser && noteUser.departmentId === user.departmentId;
    }
    
    return false;
  };

  const exportGrowthNotes = () => {
    const notes = getFilteredNotes();
    
    // Create CSV content
    let csvContent = 'Date,Employee,Author,Tag,Note\n';
    
    notes.forEach((note: GrowthNote) => {
      const date = new Date(note.createdAt).toLocaleDateString();
      const employee = getUserName(note.userId);
      const author = getUserName(note.authorId);
      const tag = note.tag.replace('_', ' ');
      const content = `"${note.content.replace(/"/g, '""')}"`;
      
      csvContent += `${date},${employee},${author},${tag},${content}\n`;
    });
    
    // Create and download file
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', 'growth-notes.csv');
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const availableUsers = getAvailableUsers();
  const filteredNotes = getFilteredNotes();
  const isLoading = usersLoading || notesLoading || myNotesLoading;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center space-y-4 sm:space-y-0">
        <div>
          <h1 className="text-3xl font-bold text-white">Growth Tracker</h1>
          <p className="text-gray-400 mt-2">Track performance progress and development over time</p>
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
            onClick={exportGrowthNotes}
            className="monday-btn-secondary"
          >
            <Download className="h-5 w-5 mr-2" />
            Export
          </button>
          
          <button
            onClick={() => setShowCreateModal(true)}
            className="monday-btn-primary"
          >
            <Plus className="h-5 w-5 mr-2" />
            Add Note
          </button>
        </div>
      </div>

      {/* Filters */}
      {showFilters && (
        <div className="meta-card p-6 animate-scale-in">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="monday-form-label">
                Search
              </label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                <input
                  type="text"
                  placeholder="Search notes..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-800 text-white"
                />
              </div>
            </div>
            
            <div>
              <label className="monday-form-label">
                Tag
              </label>
              <select
                value={tagFilter}
                onChange={(e) => setTagFilter(e.target.value)}
                className="monday-form-select"
              >
                <option value="all">All Tags</option>
                <option value="improving">Improving</option>
                <option value="needs_attention">Needs Attention</option>
                <option value="neutral">Neutral</option>
              </select>
            </div>
            
            <div>
              <label className="monday-form-label">
                Date
              </label>
              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="monday-form-select"
              >
                <option value="all">All Time</option>
                <option value="today">Today</option>
                <option value="week">Last 7 Days</option>
                <option value="month">Last 30 Days</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center h-64">
          <div className="loading-spinner h-12 w-12"></div>
        </div>
      ) : (
        <>
          {/* Growth Notes */}
          <div className="meta-card p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold text-white">Growth Notes</h2>
              <span className="text-sm text-gray-500 dark:text-gray-400">
                {filteredNotes.length} {filteredNotes.length === 1 ? 'note' : 'notes'}
              </span>
            </div>
            
            {filteredNotes.length > 0 ? (
              <div className="space-y-6">
                {filteredNotes.map((note: GrowthNote) => (
                  <div key={note.id} className="monday-modal-content">
                    <div className="flex items-start justify-between">
                      <div className="flex items-start space-x-4">
                        <div className="h-10 w-10 rounded-full overflow-hidden bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center shadow-lg">
                          <span className="text-white font-bold text-sm">
                            {getUserName(note.userId).charAt(0).toUpperCase()}
                          </span>
                        </div>
                        <div>
                          <h3 className="text-lg font-semibold text-white">{getUserName(note.userId)}</h3>
                          <div className="flex items-center space-x-2 mt-1">
                            <Calendar className="h-4 w-4 text-gray-400" />
                            <span className="text-sm text-gray-500 dark:text-gray-400">
                              {new Date(note.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex items-center space-x-2">
                        {getTagBadge(note.tag)}
                        
                        {canManageNote(note) && (
                          <div className="flex space-x-1">
                            <button
                              onClick={() => openEditModal(note)}
                              className="p-1 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 rounded"
                            >
                              <Edit className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteNote(note.id)}
                              className="p-1 text-gray-400 hover:text-red-600 dark:hover:text-red-400 rounded"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                    
                    <div className="mt-4 p-4 bg-gray-700/50 rounded-lg">
                      <p className="text-gray-300">{note.content}</p>
                    </div>
                    
                    <div className="mt-4 text-sm text-gray-500 dark:text-gray-400">
                      Added by {getUserName(note.authorId)}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12">
                <BookOpen className="h-16 w-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                <h3 className="text-xl font-semibold text-white mb-2">No Growth Notes Found</h3>
                <p className="text-gray-400 mb-6">
                  {searchTerm || tagFilter !== 'all' || dateFilter !== 'all'
                    ? 'No notes match your current filters. Try adjusting your search criteria.'
                    : 'Start tracking growth and development by adding your first note.'}
                </p>
                <button
                  onClick={() => setShowCreateModal(true)}
                  className="monday-btn-primary"
                >
                  <Plus className="h-5 w-5 mr-2" />
                  Add First Note
                </button>
              </div>
            )}
          </div>

          {/* My Growth Summary */}
          {(user?.role === 'Employee' || user?.role === 'Intern') && displayMyNotes && (
            <div className="meta-card p-6">
              <h2 className="text-xl font-bold text-white mb-6">My Growth Summary</h2>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-green-900/20 p-4 rounded-xl">
                  <div className="flex items-center space-x-3 mb-3">
                    <div className="p-2 bg-green-900/30 rounded-lg">
                      <CheckCircle className="h-5 w-5 text-green-600 dark:text-green-400" />
                    </div>
                    <h3 className="font-semibold text-white">Improving Areas</h3>
                  </div>
                  
                  {displayMyNotes.filter((note: GrowthNote) => note.tag === 'improving').length > 0 ? (
                    <ul className="space-y-2">
                      {displayMyNotes
                        .filter((note: GrowthNote) => note.tag === 'improving')
                        .slice(0, 3)
                        .map((note: GrowthNote) => (
                          <li key={note.id} className="text-sm text-green-700 dark:text-green-400">
                            • {note.content.length > 60 ? note.content.substring(0, 60) + '...' : note.content}
                          </li>
                        ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-green-700 dark:text-green-400">No improving areas noted yet.</p>
                  )}
                </div>
                
                <div className="bg-red-900/20 p-4 rounded-xl">
                  <div className="flex items-center space-x-3 mb-3">
                    <div className="p-2 bg-red-900/30 rounded-lg">
                      <AlertTriangle className="h-5 w-5 text-red-600 dark:text-red-400" />
                    </div>
                    <h3 className="font-semibold text-white">Areas Needing Attention</h3>
                  </div>
                  
                  {displayMyNotes.filter((note: GrowthNote) => note.tag === 'needs_attention').length > 0 ? (
                    <ul className="space-y-2">
                      {displayMyNotes
                        .filter((note: GrowthNote) => note.tag === 'needs_attention')
                        .slice(0, 3)
                        .map((note: GrowthNote) => (
                          <li key={note.id} className="text-sm text-red-700 dark:text-red-400">
                            • {note.content.length > 60 ? note.content.substring(0, 60) + '...' : note.content}
                          </li>
                        ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-red-700 dark:text-red-400">No areas needing attention noted.</p>
                  )}
                </div>
                
                <div className="bg-blue-900/20 p-4 rounded-xl">
                  <div className="flex items-center space-x-3 mb-3">
                    <div className="p-2 bg-blue-900/30 rounded-lg">
                      <BookOpen className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                    </div>
                    <h3 className="font-semibold text-white">Recent Feedback</h3>
                  </div>
                  
                  {displayMyNotes.length > 0 ? (
                    <div className="space-y-2">
                      {displayMyNotes
                        .sort((a: GrowthNote, b: GrowthNote) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                        .slice(0, 3)
                        .map((note: GrowthNote) => (
                          <div key={note.id} className="text-sm">
                            <p className="text-blue-700 dark:text-blue-400">
                              {note.content.length > 60 ? note.content.substring(0, 60) + '...' : note.content}
                            </p>
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                              {new Date(note.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                        ))}
                    </div>
                  ) : (
                    <p className="text-sm text-blue-700 dark:text-blue-400">No feedback recorded yet.</p>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Create Note Modal */}
      {showCreateModal && (
        <div className="monday-modal">
          <div className="monday-modal-content">
            <div className="monday-modal-header">
              <h2 className="text-xl font-bold text-white">Add Growth Note</h2>
              <button
                onClick={() => setShowCreateModal(false)}
                className="p-2 hover:bg-gray-700 rounded-xl transition-colors duration-200"
                disabled={isSubmitting}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <form onSubmit={handleCreateNote} className="p-6 space-y-6">
              <div>
                <label className="monday-form-label">
                  Team Member
                </label>
                <select
                  value={selectedUser}
                  onChange={(e) => setSelectedUser(e.target.value)}
                  className="monday-form-select"
                  required
                  disabled={(user?.role === 'Employee' || user?.role === 'Intern') || isSubmitting}
                >
                  <option value="">Select team member</option>
                  {availableUsers.map((u: any) => (
                    <option key={u.id} value={u.id}>{u.name}</option>
                  ))}
                </select>
              </div>
              
              <div>
                <label className="monday-form-label">
                  Note
                </label>
                <textarea
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  className="monday-input"
                  rows={4}
                  placeholder="Enter growth note or feedback..."
                  required
                  disabled={isSubmitting}
                />
              </div>
              
              <div>
                <label className="monday-form-label">
                  Tag
                </label>
                <div className="grid grid-cols-3 gap-3">
                  <label className={`flex items-center justify-center p-3 rounded-lg cursor-pointer transition-all duration-200 ${
                    noteTag === 'improving'
                      ? 'bg-green-900/30 text-green-300 dark:bg-green-900/30 dark:text-green-300 border-2 border-green-300 dark:border-green-700'
                      : 'bg-gray-800 text-gray-300 dark:bg-gray-700/50 dark:text-gray-300 border border-gray-600'
                  }`}>
                    <input
                      type="radio"
                      name="tag"
                      value="improving"
                      checked={noteTag === 'improving'}
                      onChange={() => setNoteTag('improving')}
                      className="sr-only"
                      disabled={isSubmitting}
                    />
                    <div className="flex flex-col items-center">
                      <CheckCircle className="h-6 w-6 mb-1" />
                      <span className="text-sm font-medium">Improving</span>
                    </div>
                  </label>
                  
                  <label className={`flex items-center justify-center p-3 rounded-lg cursor-pointer transition-all duration-200 ${
                    noteTag === 'needs_attention'
                      ? 'bg-red-900/30 text-red-300 dark:bg-red-900/30 dark:text-red-300 border-2 border-red-300 dark:border-red-700'
                      : 'bg-gray-800 text-gray-300 dark:bg-gray-700/50 dark:text-gray-300 border border-gray-600'
                  }`}>
                    <input
                      type="radio"
                      name="tag"
                      value="needs_attention"
                      checked={noteTag === 'needs_attention'}
                      onChange={() => setNoteTag('needs_attention')}
                      className="sr-only"
                      disabled={isSubmitting}
                    />
                    <div className="flex flex-col items-center">
                      <AlertTriangle className="h-6 w-6 mb-1" />
                      <span className="text-sm font-medium">Needs Attention</span>
                    </div>
                  </label>
                  
                  <label className={`flex items-center justify-center p-3 rounded-lg cursor-pointer transition-all duration-200 ${
                    noteTag === 'neutral'
                      ? 'bg-blue-900/30 text-blue-300 dark:bg-blue-900/30 dark:text-blue-300 border-2 border-blue-300 dark:border-blue-700'
                      : 'bg-gray-800 text-gray-300 dark:bg-gray-700/50 dark:text-gray-300 border border-gray-600'
                  }`}>
                    <input
                      type="radio"
                      name="tag"
                      value="neutral"
                      checked={noteTag === 'neutral'}
                      onChange={() => setNoteTag('neutral')}
                      className="sr-only"
                      disabled={isSubmitting}
                    />
                    <div className="flex flex-col items-center">
                      <HelpCircle className="h-6 w-6 mb-1" />
                      <span className="text-sm font-medium">Neutral</span>
                    </div>
                  </label>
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
                      Adding...
                    </div>
                  ) : (
                    'Add Note'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Note Modal */}
      {showEditModal && editingNote && (
        <div className="monday-modal">
          <div className="monday-modal-content">
            <div className="monday-modal-header">
              <h2 className="text-xl font-bold text-white">Edit Growth Note</h2>
              <button
                onClick={() => setShowEditModal(false)}
                className="p-2 hover:bg-gray-700 rounded-xl transition-colors duration-200"
                disabled={isSubmitting}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <form onSubmit={handleEditNote} className="p-6 space-y-6">
              <div>
                <label className="monday-form-label">
                  Team Member
                </label>
                <div className="flex items-center space-x-3 p-3 bg-gray-700/50 rounded-lg">
                  <User className="h-5 w-5 text-gray-400" />
                  <span className="text-white">{getUserName(editingNote.userId)}</span>
                </div>
              </div>
              
              <div>
                <label className="monday-form-label">
                  Note
                </label>
                <textarea
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  className="monday-input"
                  rows={4}
                  placeholder="Enter growth note or feedback..."
                  required
                  disabled={isSubmitting}
                />
              </div>
              
              <div>
                <label className="monday-form-label">
                  Tag
                </label>
                <div className="grid grid-cols-3 gap-3">
                  <label className={`flex items-center justify-center p-3 rounded-lg cursor-pointer transition-all duration-200 ${
                    noteTag === 'improving'
                      ? 'bg-green-900/30 text-green-300 dark:bg-green-900/30 dark:text-green-300 border-2 border-green-300 dark:border-green-700'
                      : 'bg-gray-800 text-gray-300 dark:bg-gray-700/50 dark:text-gray-300 border border-gray-600'
                  }`}>
                    <input
                      type="radio"
                      name="tag"
                      value="improving"
                      checked={noteTag === 'improving'}
                      onChange={() => setNoteTag('improving')}
                      className="sr-only"
                      disabled={isSubmitting}
                    />
                    <div className="flex flex-col items-center">
                      <CheckCircle className="h-6 w-6 mb-1" />
                      <span className="text-sm font-medium">Improving</span>
                    </div>
                  </label>
                  
                  <label className={`flex items-center justify-center p-3 rounded-lg cursor-pointer transition-all duration-200 ${
                    noteTag === 'needs_attention'
                      ? 'bg-red-900/30 text-red-300 dark:bg-red-900/30 dark:text-red-300 border-2 border-red-300 dark:border-red-700'
                      : 'bg-gray-800 text-gray-300 dark:bg-gray-700/50 dark:text-gray-300 border border-gray-600'
                  }`}>
                    <input
                      type="radio"
                      name="tag"
                      value="needs_attention"
                      checked={noteTag === 'needs_attention'}
                      onChange={() => setNoteTag('needs_attention')}
                      className="sr-only"
                      disabled={isSubmitting}
                    />
                    <div className="flex flex-col items-center">
                      <AlertTriangle className="h-6 w-6 mb-1" />
                      <span className="text-sm font-medium">Needs Attention</span>
                    </div>
                  </label>
                  
                  <label className={`flex items-center justify-center p-3 rounded-lg cursor-pointer transition-all duration-200 ${
                    noteTag === 'neutral'
                      ? 'bg-blue-900/30 text-blue-300 dark:bg-blue-900/30 dark:text-blue-300 border-2 border-blue-300 dark:border-blue-700'
                      : 'bg-gray-800 text-gray-300 dark:bg-gray-700/50 dark:text-gray-300 border border-gray-600'
                  }`}>
                    <input
                      type="radio"
                      name="tag"
                      value="neutral"
                      checked={noteTag === 'neutral'}
                      onChange={() => setNoteTag('neutral')}
                      className="sr-only"
                      disabled={isSubmitting}
                    />
                    <div className="flex flex-col items-center">
                      <HelpCircle className="h-6 w-6 mb-1" />
                      <span className="text-sm font-medium">Neutral</span>
                    </div>
                  </label>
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
                  ) : (
                    'Update Note'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default GrowthTracker;