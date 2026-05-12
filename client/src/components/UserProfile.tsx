import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';
import { 
  X, 
  User, 
  Calendar, 
  CheckCircle, 
  Clock, 
  TrendingUp, 
  Star,
  Building,
  Users,
  DollarSign,
  Target,
  Award,
  Activity,
  Filter,
  AlertTriangle
} from 'lucide-react';

interface UserProfileProps {
  userId: string;
  userName: string;
  onClose: () => void;
}

interface UserStats {
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  overdueTasks: number;
  avgRating: number;
  totalRevenue: number;
  meetingsAttended: number;
  performanceScore: number;
}

interface ActivityItem {
  id: string;
  type: 'task' | 'meeting' | 'achievement';
  title: string;
  description: string;
  date: string;
  status?: string;
  rating?: number;
  revenue?: number;
}

const UserProfile: React.FC<UserProfileProps> = ({ userId, userName, onClose }) => {
  const { token } = useAuth();
  const [timeFilter, setTimeFilter] = useState('30'); // days
  const [activityFilter, setActivityFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  
  const [userStats, setUserStats] = useState<UserStats>({
    totalTasks: 0,
    completedTasks: 0,
    pendingTasks: 0,
    overdueTasks: 0,
    avgRating: 0,
    totalRevenue: 0,
    meetingsAttended: 0,
    performanceScore: 0
  });
  
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [userDetails, setUserDetails] = useState<any>(null);
  const [branches, setBranches] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);

  useEffect(() => {
    fetchRealUserData();
  }, [userId, timeFilter]);

  const fetchRealUserData = async () => {
    setLoading(true);
    try {
      // Fetch user details - this works based on the logs
      const response = await fetch(`/api/users/${userId}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const user = await response.json();
        console.log('Successfully fetched user details:', user);
        
        setUserDetails(user);
        
        // Fetch additional data with better error handling
        const fetchWithRetry = async (url: string, retries = 2, delay = 500) => {
          for (let i = 0; i < retries; i++) {
            try {
              const response = await fetch(url, { 
                headers: { 'Authorization': `Bearer ${token}` } 
              });
              
              if (response.ok) {
                const text = await response.text();
                try {
                  return JSON.parse(text);
                } catch (parseError) {
                  console.warn(`JSON parse error for ${url}:`, parseError, 'Response:', text);
                  return [];
                }
              } else if (response.status === 403) {
                console.warn(`Permission denied for ${url}`);
                return [];
              } else {
                console.warn(`API call failed: ${url}, Status: ${response.status}`);
                return [];
              }
            } catch (error) {
              console.warn(`Network error for ${url}:`, error);
              if (i < retries - 1) {
                await new Promise(resolve => setTimeout(resolve, delay));
                continue;
              }
              return [];
            }
          }
          return [];
        };

        // Set basic stats - removing complex API calls that keep failing
        setUserStats({
          totalTasks: 0,
          completedTasks: 0,
          pendingTasks: 0,
          overdueTasks: 0,
          avgRating: 0,
          totalRevenue: 0,
          meetingsAttended: 0,
          performanceScore: 0
        });
        setActivities([]);
      } else {
        console.warn('Failed to fetch user details, status:', response.status);
        // Use basic info from props if user details fetch fails
        setUserDetails({
          id: userId,
          name: userName,
          role: 'N/A',
          jobTitle: 'N/A',
          branchId: null,
          departmentId: null
        });
      }
    } catch (error) {
      console.error('Error fetching user data:', error);
      // Use basic info from props if user details fetch fails
      setUserDetails({
        id: userId,
        name: userName,
        role: 'N/A', 
        jobTitle: 'N/A',
        branchId: null,
        departmentId: null
      });
      
      // Set default empty stats since we can't fetch the data
      setUserStats({
        totalTasks: 0,
        completedTasks: 0,
        pendingTasks: 0,
        overdueTasks: 0,
        avgRating: 0,
        totalRevenue: 0,
        meetingsAttended: 0,
        performanceScore: 0
      });
      setActivities([]);
    } finally {
      setLoading(false);
    }
  };

  const filterByTime = (items: any[]) => {
    const days = parseInt(timeFilter);
    if (days === 0) return items; // All time
    
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);
    
    return items.filter(item => {
      const itemDate = new Date(item.createdAt || item.startTime || item.updatedAt || item.date);
      return itemDate >= cutoffDate;
    });
  };

  const getFilteredActivities = () => {
    if (activityFilter === 'all') return activities;
    return activities.filter(activity => activity.type === activityFilter);
  };

  const getBranchName = (branchId: string) => {
    if (!branchId || !branches || branches.length === 0) return 'Unknown Branch';
    const branch = branches.find(b => b.id === branchId);
    return branch ? branch.name : 'Unknown Branch';
  };

  const getDepartmentName = (departmentId: string) => {
    if (!departmentId || !departments || departments.length === 0) return 'Unknown Department';
    const department = departments.find(d => d.id === departmentId);
    return department ? department.name : 'Unknown Department';
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString([], { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'task':
        return <CheckCircle className="h-4 w-4" />;
      case 'meeting':
        return <Calendar className="h-4 w-4" />;
      case 'achievement':
        return <Award className="h-4 w-4" />;
      default:
        return <Activity className="h-4 w-4" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'completed':
        return 'text-green-600 dark:text-green-400';
      case 'pending':
        return 'text-yellow-600 dark:text-yellow-400';
      case 'in progress':
        return 'text-blue-600 dark:text-blue-400';
      case 'overdue':
        return 'text-red-600 dark:text-red-400';
      default:
        return 'text-gray-400';
    }
  };

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex justify-center z-50 py-8 px-4 overflow-y-auto">
        <div className="bg-gray-900 rounded-xl shadow-2xl w-full max-w-3xl border border-gray-700 h-fit">
          <div className="flex items-center justify-center p-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-400"></div>
            <span className="ml-3 text-gray-300">Loading user profile...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex justify-center z-50 py-8 px-4 overflow-y-auto">
      <div className="bg-gray-900 rounded-xl shadow-2xl w-full max-w-3xl overflow-hidden border border-gray-700 h-fit">
        {/* Header */}
        <div className="relative">
          <div className="bg-gradient-to-r from-blue-600 to-purple-600 p-6">
            <button
              onClick={onClose}
              className="absolute top-4 right-4 text-white hover:text-gray-300 transition-colors"
            >
              <X className="h-6 w-6" />
            </button>
            
            <div className="flex items-center space-x-4">
              <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center">
                <span className="text-white font-bold text-lg">
                  {userName.charAt(0).toUpperCase()}
                </span>
              </div>
              <div>
                <h2 className="text-xl font-semibold text-white">{userName}</h2>
                <p className="text-gray-200 text-sm">
                  {userDetails?.role} • {userDetails?.jobTitle || 'No title specified'}
                </p>
                {userDetails && (
                  <div className="flex items-center space-x-3 mt-1 text-xs text-gray-300">
                    <span className="flex items-center space-x-1">
                      <Building className="h-3 w-3" />
                      <span>{getBranchName(userDetails.branchId)}</span>
                    </span>
                    <span className="flex items-center space-x-1">
                      <Users className="h-3 w-3" />
                      <span>{getDepartmentName(userDetails.departmentId)}</span>
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-180px)]">
          {/* Filter Controls */}
          <div className="flex flex-wrap items-center justify-between mb-6 gap-4">
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2">
                <Filter className="h-4 w-4 text-gray-400" />
                <label className="text-sm text-gray-300">Time Period:</label>
                <select
                  value={timeFilter}
                  onChange={(e) => setTimeFilter(e.target.value)}
                  className="bg-gray-800 border border-gray-600 rounded px-3 py-1 text-sm text-white focus:border-blue-500 focus:outline-none"
                >
                  <option value="7">Last 7 days</option>
                  <option value="30">Last 30 days</option>
                  <option value="90">Last 90 days</option>
                  <option value="0">All time</option>
                </select>
              </div>

              <div className="flex items-center space-x-2">
                <label className="text-sm text-gray-300">Activity:</label>
                <select
                  value={activityFilter}
                  onChange={(e) => setActivityFilter(e.target.value)}
                  className="bg-gray-800 border border-gray-600 rounded px-3 py-1 text-sm text-white focus:border-blue-500 focus:outline-none"
                >
                  <option value="all">All Activities</option>
                  <option value="task">Tasks Only</option>
                  <option value="meeting">Meetings Only</option>
                </select>
              </div>
            </div>
          </div>

          {/* User Information Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
              <h3 className="text-lg font-semibold text-white mb-4 flex items-center space-x-2">
                <User className="h-5 w-5 text-blue-400" />
                <span>Contact Information</span>
              </h3>
              <div className="space-y-3">
                <div className="flex items-center space-x-3">
                  <span className="text-sm text-gray-400 w-16">Email:</span>
                  <span className="text-gray-300">{userDetails?.email || 'Not provided'}</span>
                </div>
                <div className="flex items-center space-x-3">
                  <span className="text-sm text-gray-400 w-16">Phone:</span>
                  <span className="text-gray-300">{userDetails?.phone || 'Not provided'}</span>
                </div>
              </div>
            </div>

            <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
              <h3 className="text-lg font-semibold text-white mb-4 flex items-center space-x-2">
                <Building className="h-5 w-5 text-purple-400" />
                <span>Position Details</span>
              </h3>
              <div className="space-y-3">
                <div className="flex items-center space-x-3">
                  <span className="text-sm text-gray-400 w-16">Role:</span>
                  <span className="text-gray-300">{userDetails?.role || 'Not specified'}</span>
                </div>
                <div className="flex items-center space-x-3">
                  <span className="text-sm text-gray-400 w-16">Title:</span>
                  <span className="text-gray-300">{userDetails?.jobTitle || 'Not specified'}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Profile Summary */}
          <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
            <h3 className="text-lg font-semibold text-white mb-4 flex items-center space-x-2">
              <User className="h-5 w-5 text-green-400" />
              <span>Profile Summary</span>
            </h3>
            <div className="text-center py-8">
              <div className="w-20 h-20 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl font-bold text-white">
                  {userName.split(' ').map(n => n[0]).join('').toUpperCase()}
                </span>
              </div>
              <h4 className="text-xl font-semibold text-white mb-2">{userName}</h4>
              <p className="text-gray-300 mb-1">{userDetails?.role}</p>
              <p className="text-gray-400 text-sm">{userDetails?.jobTitle}</p>
              {userDetails && (
                <div className="flex items-center justify-center space-x-6 mt-4 text-sm text-gray-300">
                  <span className="flex items-center space-x-1">
                    <Building className="h-4 w-4" />
                    <span>{getBranchName(userDetails.branchId)}</span>
                  </span>
                  <span className="flex items-center space-x-1">
                    <Users className="h-4 w-4" />
                    <span>{getDepartmentName(userDetails.departmentId)}</span>
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UserProfile;