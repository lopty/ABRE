import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';

interface AnonymousReport {
  id: string;
  category: string;
  shareWith: string;
  conversationSummary: string;
  anonymousMode: boolean;
  reportedByUserId?: string;
  status: string;
  createdAt: string;
  reportDate: string;
  userBranch?: string;
  userDepartment?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  // Additional fields for user info
  submitterName?: string;
  branchName?: string;
  departmentName?: string;
}

const AllComplaints: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [reports, setReports] = useState<AnonymousReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>('');
  
  // Filter states
  const [selectedBranch, setSelectedBranch] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedTimeframe, setSelectedTimeframe] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [sortBy, setSortBy] = useState<string>('newest');
  
  // Get unique values for filters
  const branches = Array.from(new Set(reports.filter(r => r.branchName && r.branchName !== 'N/A').map(r => r.branchName!)));
  const categories = ['skills', 'workload', 'bullying', 'salary', 'culture', 'time', 'leadership', 'other'];

  useEffect(() => {
    fetchReports();
  }, []);

  const fetchReports = async () => {
    try {
      setError('');
      // Get token from localStorage the way the app stores it
      const token = localStorage.getItem('token') || localStorage.getItem('authToken');
      
      const response = await fetch('/api/anonymous-reports', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        credentials: 'include'
      });
      
      if (response.ok) {
        const data = await response.json();
        console.log('API Response:', data); // Debug log
        
        // Ensure data is an array and has the expected structure
        const reportData = Array.isArray(data) ? data : [];
        const processedReports = reportData.map(report => ({
          id: report.id || '',
          category: report.category || 'other',
          shareWith: report.shareWith || '',
          conversationSummary: report.conversationSummary || 'No description available',
          anonymousMode: report.anonymousMode ?? true,
          reportedByUserId: report.reportedByUserId || undefined,
          status: report.status || 'unread',
          createdAt: report.createdAt || new Date().toISOString(),
          reportDate: report.reportDate || report.createdAt || new Date().toISOString(),
          userBranch: report.userBranch || undefined,
          userDepartment: report.userDepartment || undefined,
          reviewedBy: report.reviewedBy || undefined,
          reviewedAt: report.reviewedAt || undefined,
          // Additional processed fields
          submitterName: report.submitterName || (report.anonymousMode ? 'Anonymous' : 'Unknown'),
          branchName: report.branchName || 'N/A',
          departmentName: report.departmentName || 'N/A'
        }));
        
        setReports(processedReports);
      } else {
        const errorText = await response.text();
        console.error('Failed to fetch reports:', response.status, errorText);
        setError(`Failed to load complaints (${response.status}): ${errorText}`);
      }
    } catch (error) {
      console.error('Error fetching reports:', error);
      setError('Unable to connect to server. Please check your connection.');
    } finally {
      setLoading(false);
    }
  };


  const getPriorityColor = (priority: string) => {
    switch (priority.toLowerCase()) {
      case 'high':
        return 'bg-red-900/30 text-red-300 dark:bg-red-900/30 dark:text-red-400';
      case 'medium':
        return 'bg-yellow-900/30 text-yellow-300 dark:bg-yellow-900/30 dark:text-yellow-400';
      case 'low':
        return 'bg-green-900/30 text-green-300 dark:bg-green-900/30 dark:text-green-400';
      default:
        return 'bg-gray-800 text-gray-300 dark:bg-gray-900/30 dark:text-white';
    }
  };

  const getCategoryLabel = (category: string) => {
    const labels = {
      'skills': 'Skills & Training',
      'workload': 'Work & Tasks',
      'bullying': 'Bullying & Harassment',
      'salary': 'Salary & Benefits',
      'culture': 'Work Culture',
      'time': 'Time Management',
      'leadership': 'Leadership Issues',
      'other': 'Other Concerns'
    };
    return labels[category as keyof typeof labels] || category;
  };
  
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric', 
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };
  
  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case 'unread':
        return 'bg-red-900/30 text-red-300 dark:bg-red-900/30 dark:text-red-400';
      case 'read':
        return 'bg-blue-900/30 text-blue-300 dark:bg-blue-900/30 dark:text-blue-400';
      default:
        return 'bg-gray-800 text-gray-300 dark:bg-gray-900/30 dark:text-white';
    }
  };
  

  // Filter and sort reports
  const filteredAndSortedReports = reports
    .filter(report => {
      if (selectedBranch !== 'all' && report.branchName !== selectedBranch) return false;
      if (selectedCategory !== 'all' && report.category !== selectedCategory) return false;
      if (selectedStatus !== 'all' && report.status !== selectedStatus) return false;
      
      if (selectedTimeframe !== 'all') {
        const reportDate = new Date(report.reportDate);
        const now = new Date();
        const daysDiff = Math.floor((now.getTime() - reportDate.getTime()) / (1000 * 60 * 60 * 24));
        
        switch (selectedTimeframe) {
          case 'today': if (daysDiff > 0) return false; break;
          case 'week': if (daysDiff > 7) return false; break;
          case 'month': if (daysDiff > 30) return false; break;
          case 'quarter': if (daysDiff > 90) return false; break;
        }
      }
      
      return true;
    })
    .sort((a, b) => {
      const dateA = new Date(a.reportDate);
      const dateB = new Date(b.reportDate);
      
      switch (sortBy) {
        case 'newest': return dateB.getTime() - dateA.getTime();
        case 'oldest': return dateA.getTime() - dateB.getTime();
        case 'unread': {
          if (a.status === 'unread' && b.status !== 'unread') return -1;
          if (a.status !== 'unread' && b.status === 'unread') return 1;
          return dateB.getTime() - dateA.getTime(); // Secondary sort by newest
        }
        case 'read': {
          if (a.status === 'read' && b.status !== 'read') return -1;
          if (a.status !== 'read' && b.status === 'read') return 1;
          return dateB.getTime() - dateA.getTime(); // Secondary sort by newest
        }
        default: return dateB.getTime() - dateA.getTime();
      }
    });

  const handleComplaintClick = async (report: AnonymousReport) => {
    try {
      // Mark as read if not already read
      if (report.status === 'unread') {
        await fetch(`/api/anonymous-reports/${report.id}/mark-read`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token') || localStorage.getItem('authToken')}`,
            'Content-Type': 'application/json'
          },
          credentials: 'include'
        });
        
        // Update local state to reflect the change
        setReports(prev => prev.map(r => r.id === report.id ? { ...r, status: 'read' } : r));
      }
      
      // Create complaint context for Aria
      const complaintContext = `
COMPLAINT REPORT:
Category: ${getCategoryLabel(report.category)}
Submitted: ${formatDate(report.reportDate)}
Submitted By: ${report.submitterName}
Branch: ${report.branchName}
Status: ${report.status}

Description: ${report.conversationSummary}

How can I help you address this workplace concern?
`;

      // Store complaint context in sessionStorage to pass to Aria
      sessionStorage.setItem('ariaComplaintContext', complaintContext);
      sessionStorage.setItem('complaintReportId', report.id);
      
      // Navigate to problem log with complaint
      navigate('/problem-log?complaint=' + report.id);
    } catch (error) {
      console.error('Error handling complaint click:', error);
      // Still navigate even if mark-read fails
      navigate('/problem-log?complaint=' + report.id);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2" style={{ borderColor: '#6f42c1' }}></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div className="meta-card">
          <div style={{ borderBottom: '1px solid var(--border-color)', padding: '16px 20px' }}>
            <h1 className="text-lg font-semibold" style={{ color: 'var(--primary-text-color)' }}>
              All Complaints & Reports
            </h1>
            <p className="text-sm mt-1" style={{ color: 'var(--secondary-text-color)' }}>
              Review and manage anonymous reports submitted by employees
            </p>
          </div>
          <div style={{ padding: '20px' }}>
            <div className="rounded-lg p-4" style={{ border: '1px solid #dc3545', backgroundColor: '#fdf2f2' }}>
              <p style={{ color: '#dc3545' }}>{error}</p>
              <button 
                onClick={fetchReports}
                className="mt-3 px-4 py-2 text-white rounded-lg transition-colors hover:opacity-90"
                style={{ backgroundColor: '#6f42c1' }}
              >
                Try Again
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-4">
      <div className="max-w-[1600px] mx-auto space-y-6">
      {/* Header - Meta Style */}
      <div className="meta-card">
        <div style={{ borderBottom: '1px solid var(--border-color)', padding: '16px 20px' }}>
          <h1 className="text-lg font-semibold" style={{ color: 'var(--primary-text-color)' }}>All Complaints & Reports</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--secondary-text-color)' }}>
            Review and manage anonymous reports submitted by employees
          </p>
        </div>
      </div>

      {/* Filters - Meta Style */}
      <div className="meta-card">
        <div style={{ borderBottom: '1px solid var(--border-color)', padding: '16px 20px' }}>
          <h2 className="text-sm font-medium" style={{ color: 'var(--secondary-text-color)', textTransform: 'uppercase' }}>
            FILTERS
          </h2>
        </div>
        
        <div style={{ padding: '20px' }}>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <div className="relative">
              <select
                value={selectedBranch}
                onChange={(e) => setSelectedBranch(e.target.value)}
                style={{
                  width: '100%',
                  appearance: 'none',
                  backgroundColor: 'var(--card-bg-color)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '6px',
                  padding: '8px 32px 8px 12px',
                  fontSize: '14px',
                  color: 'var(--primary-text-color)',
                  cursor: 'pointer'
                }}
              >
                <option value="all">All Branches</option>
                {branches.map(branch => (
                  <option key={branch} value={branch}>{branch}</option>
                ))}
              </select>
            </div>
            
            <div className="relative">
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                style={{
                  width: '100%',
                  appearance: 'none',
                  backgroundColor: 'var(--card-bg-color)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '6px',
                  padding: '8px 32px 8px 12px',
                  fontSize: '14px',
                  color: 'var(--primary-text-color)',
                  cursor: 'pointer'
                }}
              >
                <option value="all">All Categories</option>
                {categories.map(category => (
                  <option key={category} value={category}>{getCategoryLabel(category)}</option>
                ))}
              </select>
            </div>
            
            <div className="relative">
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                style={{
                  width: '100%',
                  appearance: 'none',
                  backgroundColor: 'var(--card-bg-color)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '6px',
                  padding: '8px 32px 8px 12px',
                  fontSize: '14px',
                  color: 'var(--primary-text-color)',
                  cursor: 'pointer'
                }}
              >
                <option value="all">All Status</option>
                <option value="unread">Unread</option>
                <option value="read">Read</option>
              </select>
            </div>
            
            <div className="relative">
              <select
                value={selectedTimeframe}
                onChange={(e) => setSelectedTimeframe(e.target.value)}
                style={{
                  width: '100%',
                  appearance: 'none',
                  backgroundColor: 'var(--card-bg-color)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '6px',
                  padding: '8px 32px 8px 12px',
                  fontSize: '14px',
                  color: 'var(--primary-text-color)',
                  cursor: 'pointer'
                }}
              >
                <option value="all">All Time</option>
                <option value="today">Today</option>
                <option value="week">This Week</option>
                <option value="month">This Month</option>
                <option value="quarter">This Quarter</option>
              </select>
            </div>
            
            <div className="relative">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                style={{
                  width: '100%',
                  appearance: 'none',
                  backgroundColor: 'var(--card-bg-color)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '6px',
                  padding: '8px 32px 8px 12px',
                  fontSize: '14px',
                  color: 'var(--primary-text-color)',
                  cursor: 'pointer'
                }}
              >
                <option value="newest">Newest</option>
                <option value="oldest">Oldest</option>
                <option value="unread">Unread First</option>
                <option value="read">Read First</option>
              </select>
            </div>
          </div>

          <div className="mt-4 pt-4" style={{ borderTop: '1px solid var(--border-color)' }}>
            <p className="text-sm" style={{ color: 'var(--secondary-text-color)' }}>
              Showing {filteredAndSortedReports.length} of {reports.length} complaints
            </p>
          </div>
        </div>
      </div>

      {/* Table - Meta Style */}
      <div className="meta-card">
        {filteredAndSortedReports.length === 0 ? (
          <div className="text-center py-12">
            <p style={{ color: 'var(--secondary-text-color)' }}>
              {reports.length === 0
                ? 'No anonymous reports have been submitted yet.'
                : 'No complaints match your current filters.'
              }
            </p>
          </div>
        ) : (
          <>
            {/* Table Header */}
            <div style={{ borderBottom: '1px solid var(--border-color)', padding: '16px 20px' }}>
              <div className="hidden lg:grid lg:grid-cols-6 gap-3">
                <div className="flex items-center text-xs font-medium" style={{ color: 'var(--secondary-text-color)', textTransform: 'uppercase' }}>
                  CATEGORY
                </div>
                <div className="flex items-center text-xs font-medium" style={{ color: 'var(--secondary-text-color)', textTransform: 'uppercase' }}>
                  DATE
                </div>
                <div className="flex items-center text-xs font-medium" style={{ color: 'var(--secondary-text-color)', textTransform: 'uppercase' }}>
                  SUBMITTED BY
                </div>
                <div className="flex items-center text-xs font-medium" style={{ color: 'var(--secondary-text-color)', textTransform: 'uppercase' }}>
                  BRANCH
                </div>
                <div className="flex items-center text-xs font-medium" style={{ color: 'var(--secondary-text-color)', textTransform: 'uppercase' }}>
                  STATUS
                </div>
                <div className="flex items-center justify-center text-xs font-medium" style={{ color: 'var(--secondary-text-color)', textTransform: 'uppercase' }}>
                  ACTION
                </div>
              </div>
            </div>
            
            {/* Table Body */}
            <div>
              {filteredAndSortedReports.map((report, index) => (
                <div 
                  key={report.id} 
                  className={`hidden lg:grid lg:grid-cols-6 gap-3 items-center hover:opacity-75 transition-opacity ${index !== filteredAndSortedReports.length - 1 ? 'border-b' : ''}`}
                  style={{ 
                    padding: '16px 20px',
                    borderBottomColor: 'var(--border-color)',
                    backgroundColor: report.status === 'unread' ? 'rgba(111, 66, 193, 0.05)' : 'transparent'
                  }}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium" style={{ color: 'var(--primary-text-color)' }}>
                      {getCategoryLabel(report.category)}
                    </div>
                    <div className="text-xs truncate mt-1" style={{ color: 'var(--secondary-text-color)' }}>
                      {report.conversationSummary}
                    </div>
                  </div>
                  <div className="text-xs" style={{ color: 'var(--primary-text-color)' }}>
                    {formatDate(report.reportDate)}
                  </div>
                  <div className="text-xs" style={{ color: report.anonymousMode ? 'var(--secondary-text-color)' : 'var(--primary-text-color)' }}>
                    {report.submitterName}
                  </div>
                  <div className="text-xs" style={{ color: 'var(--primary-text-color)' }}>
                    {report.branchName}
                  </div>
                  <div className="flex items-center">
                    <span 
                      className="inline-flex px-2 py-1 text-xs font-medium rounded-full"
                      style={{
                        backgroundColor: report.status === 'unread' ? '#fef2f2' : '#f0f9ff',
                        color: report.status === 'unread' ? '#dc2626' : '#2563eb'
                      }}
                    >
                      {report.status === 'unread' ? 'Unread' : 'Read'}
                    </span>
                  </div>
                  <div className="flex justify-center">
                    <button
                      onClick={() => handleComplaintClick(report)}
                      className="px-4 py-2 text-white text-xs font-medium rounded-lg transition-colors hover:opacity-90"
                      style={{ backgroundColor: '#6f42c1' }}
                    >
                      Open Complaint
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
      </div>
    </div>
  );
};

export default AllComplaints;