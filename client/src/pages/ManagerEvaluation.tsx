import React, { useState } from 'react';
import { useApiOptimized as useApi, apiCallOptimized as apiCall } from '../hooks/useApiOptimized';
import { useAuth } from '../contexts/AuthContext';
import { generateManagerEvaluationReport } from '../utils/pdfGenerator';
import { 
  Download,
  ChevronDown,
  ChevronRight,
  Search
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell, 
  LineChart, 
  Line 
} from 'recharts';

interface Manager {
  id: string;
  name: string;
  role: string;
  branchId?: string;
  departmentId?: string;
}

interface Branch {
  id: string;
  name: string;
  branchManager?: Manager;
  coordinators: Manager[];
}

interface TreeViewState {
  [branchId: string]: boolean;
}

interface ManagementMetrics {
  managerId: string;
  managerName: string;
  managerRole: string;
  teamSize: number;
  teamMetrics: {
    totalTasks: number;
    completedTasks: number;
    completionRate: number;
    onTimeRate: number;
    avgRating: number;
    revenue: number;
    growthRate: number;
    retentionScore: number;
  };
  memberPerformance: Array<{
    memberId: string;
    memberName: string;
    taskCount: number;
    completionRate: number;
  }>;
  evaluationScore: number;
}

const ManagerEvaluation: React.FC = () => {
  const { user, token } = useAuth();
  const [selectedManager, setSelectedManager] = useState<string>('');
  const [sortBy, setSortBy] = useState<'name' | 'score' | 'teamSize'>('score');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [expandedBranches, setExpandedBranches] = useState<TreeViewState>({});
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'Branch Manager' | 'Coordinator'>('all');
  const [timeFilter, setTimeFilter] = useState<'7days' | '30days' | '90days' | 'alltime'>('30days');

  const { data: managers, loading: managersLoading, error: managersError } = useApi<Manager[]>('/api/managers');
  const { data: branches } = useApi<any[]>('/api/branches');
  const { data: departments } = useApi<any[]>('/api/departments');
  const { data: users } = useApi<any[]>('/api/users');
  const { data: tasks } = useApi<any[]>('/api/tasks');
  const { data: organization } = useApi<any>('/api/organization');
  const { data: metrics, loading: metricsLoading } = useApi<ManagementMetrics>(
    selectedManager ? `/api/management-metrics/${selectedManager}?period=${timeFilter}` : '',
    { dependencies: [selectedManager, timeFilter] }
  );

  // Create hierarchical structure
  const hierarchicalData: Branch[] = React.useMemo(() => {
    if (!managers || !branches) return [];
    
    return branches.map(branch => {
      const branchManager = managers.find(m => m.role === 'Branch Manager' && m.branchId === branch.id);
      const coordinators = managers.filter(m => m.role === 'Coordinator' && m.branchId === branch.id);
      
      return {
        id: branch.id,
        name: branch.name,
        branchManager,
        coordinators
      };
    }).filter(branch => branch.branchManager || branch.coordinators.length > 0);
  }, [managers, branches]);

  // Filter based on search and role filter
  const filteredHierarchy = React.useMemo(() => {
    if (!searchQuery && roleFilter === 'all') return hierarchicalData;
    
    return hierarchicalData.map(branch => {
      let filteredBranch = { ...branch };
      
      // Filter branch manager
      if (branch.branchManager) {
        const matchesSearch = !searchQuery || 
          branch.branchManager.name.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesRole = roleFilter === 'all' || roleFilter === 'Branch Manager';
        
        if (!matchesSearch || !matchesRole) {
          filteredBranch.branchManager = undefined;
        }
      }
      
      // Filter coordinators
      filteredBranch.coordinators = branch.coordinators.filter(coordinator => {
        const matchesSearch = !searchQuery || 
          coordinator.name.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesRole = roleFilter === 'all' || roleFilter === 'Coordinator';
        
        return matchesSearch && matchesRole;
      });
      
      return filteredBranch;
    }).filter(branch => branch.branchManager || branch.coordinators.length > 0);
  }, [hierarchicalData, searchQuery, roleFilter]);

  const toggleBranch = (branchId: string) => {
    setExpandedBranches(prev => ({
      ...prev,
      [branchId]: !prev[branchId]
    }));
  };

  const exportManagerEvaluationPDF = async () => {
    if (!metrics) {
      alert('No manager selected. Please select a manager first.');
      return;
    }

    try {
      // Get organization branding data (including logo and colors)
      let organizationBranding;
      try {
        const brandingResponse = await apiCall('/api/organization/branding', { token: token! });
        organizationBranding = {
          name: brandingResponse?.name || organization?.name || 'Team-IT',
          logoData: brandingResponse?.logoData || null,
          primaryColor: brandingResponse?.primaryColor || '#2563eb',
          email: organization?.email || null
        };
      } catch (brandingError) {
        console.warn('Failed to fetch organization branding, using fallback:', brandingError);
        // Use fallback branding from organization data
        organizationBranding = {
          name: organization?.name || 'Team-IT',
          logoData: null,
          primaryColor: '#2563eb',
          email: organization?.email || null
        };
      }

      // Get manager details from users data
      const managerUser = users?.find(u => u.id === selectedManager);
      const managerDepartment = departments?.find(d => d.id === managerUser?.departmentId);
      const managerBranch = branches?.find(b => b.id === managerUser?.branchId);

      // Prepare manager evaluation data for PDF generation with proper validation
      const managerData = {
        name: metrics.managerName || 'Unknown Manager',
        role: metrics.managerRole || 'Manager',
        department: { name: managerDepartment?.name || 'Unassigned' },
        branch: { name: managerBranch?.name || 'Unassigned' },
        teamSize: metrics.teamSize || 0,
        metrics: {
          completionRate: metrics.teamMetrics?.completionRate || 0,
          averageRating: (metrics.teamMetrics?.avgRating && typeof metrics.teamMetrics?.avgRating === 'number') ? metrics.teamMetrics.avgRating : 'N/A',
          onTimeRate: metrics.teamMetrics?.onTimeRate || 0,
          totalRevenue: metrics.teamMetrics?.revenue || 0,
          evaluationScore: (metrics.evaluationScore && typeof metrics.evaluationScore === 'number') ? metrics.evaluationScore : 'N/A'
        },
        teamMembers: (metrics.memberPerformance || []).map(member => {
          // Get member user data to find their actual rating
          const memberUser = users?.find(u => u.name === member.memberName);
          const memberTasks = tasks?.filter(t => t.assigneeId === memberUser?.id && t.status === 'Completed') || [];
          const memberRatedTasks = memberTasks.filter(t => t.rating);
          const memberAvgRating = memberRatedTasks.length > 0 
            ? (memberRatedTasks.reduce((acc, t) => acc + t.rating, 0) / memberRatedTasks.length).toFixed(1)
            : 'N/A';
          
          return {
            name: member.memberName || 'Unknown Member',
            role: memberUser?.role || 'Employee',
            tasksCompleted: member.taskCount || 0,
            completionRate: member.completionRate || 0,
            averageRating: memberAvgRating
          };
        })
      };

      console.log('Manager evaluation data:', managerData);

      // Generate professional PDF with complete branding
      const doc = await generateManagerEvaluationReport(managerData, organizationBranding);
      
      // Save the PDF
      const filename = `${organizationBranding.name.toLowerCase().replace(/\s+/g, '-')}-manager-evaluation-${(metrics.managerName || 'manager').replace(/\s+/g, '-').toLowerCase()}-${new Date().toISOString().split('T')[0]}.pdf`;
      doc.save(filename);
      
      console.log('Manager evaluation PDF generated successfully:', filename);
    } catch (error) {
      console.error('Error generating manager evaluation PDF:', error);
      alert('Failed to generate PDF. Please try again or contact support.');
    }
  };

  // Only Admin and Branch Manager users can access this page
  if (!['Admin', 'Administrator', 'Organization Owner', 'Branch Manager'].includes(user?.role || '')) {
    return (
      <div className="min-h-screen p-6">
        <div className="max-w-2xl mx-auto pt-20">
          <div className="meta-card p-8">
            <div className="text-center">
              <h2 className="meta-font mb-2" style={{ fontSize: '24px', color: 'var(--primary-text-color)' }}>Access Denied</h2>
              <p style={{ color: 'var(--secondary-text-color)' }}>
                Only Admin and Branch Manager users can access manager evaluation features.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (managersLoading) {
    return (
      <div className="min-h-screen p-6">
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-gray-700 dark:bg-gray-700 rounded w-1/3"></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map(i => (
              <div key={i} className="meta-card h-48"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-green-600 dark:text-green-400';
    if (score >= 60) return 'text-yellow-600 dark:text-yellow-400';
    return 'text-red-600 dark:text-red-400';
  };

  const getScoreBgColor = (score: number) => {
    if (score >= 80) return 'bg-green-900/30';
    if (score >= 60) return 'bg-yellow-900/30';
    return 'bg-red-900/30';
  };

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between">
            <div>
              <h1 className="meta-font" style={{ fontSize: '24px', color: 'var(--primary-text-color)' }}>
                Manager Evaluation
              </h1>
              <p className="text-sm mt-1" style={{ color: 'var(--secondary-text-color)' }}>
                Evaluate Branch Managers and Coordinators based on team performance
              </p>
            </div>
            
            <div className="flex flex-col space-y-4 mt-4 md:mt-0">
              {/* Search and Filter Controls */}
              <div className="flex flex-wrap items-center gap-4">
                <div className="relative">
                  <Search className="h-4 w-4 text-gray-400 absolute left-3 top-1/2 transform -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search managers..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9 pr-3 py-2 bg-gray-900 border border-gray-800 rounded text-sm w-64 focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                  />
                </div>
                
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value as 'all' | 'Branch Manager' | 'Coordinator')}
                  className="px-3 py-2 bg-gray-900 border border-gray-800 rounded text-sm focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                >
                  <option value="all">All Roles</option>
                  <option value="Branch Manager">Branch Managers</option>
                  <option value="Coordinator">Coordinators</option>
                </select>

                <select
                  value={timeFilter}
                  onChange={(e) => setTimeFilter(e.target.value as '7days' | '30days' | '90days' | 'alltime')}
                  className="px-3 py-2 bg-gray-900 border border-gray-800 rounded text-sm focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                >
                  <option value="7days">Last 7 Days</option>
                  <option value="30days">Last 30 Days</option>
                  <option value="90days">Last 90 Days</option>
                  <option value="alltime">All Time</option>
                </select>
                
                {selectedManager && metrics && (
                  <button
                    onClick={exportManagerEvaluationPDF}
                    className="inline-flex items-center gap-2 bg-purple-600 text-white px-4 py-2 rounded hover:bg-purple-700 transition-colors text-sm font-medium"
                  >
                    <Download className="h-4 w-4" />
                    Export PDF
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Manager Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
          {managersError && (
            <div className="col-span-full meta-card p-6" style={{ borderLeft: '4px solid #dc2626' }}>
              <div>
                <h3 className="meta-font mb-1" style={{ fontSize: '15px', color: '#dc2626' }}>Unable to load managers</h3>
                <p className="text-sm" style={{ color: 'var(--secondary-text-color)' }}>
                  {typeof managersError === 'string' ? managersError : 'Failed to fetch manager data. Please check your permissions.'}
                </p>
              </div>
            </div>
          )}
          
          {!managersError && managers && managers.length === 0 && (
            <div className="col-span-full meta-card p-8">
              <div className="text-center">
                <h3 className="meta-font mb-2" style={{ fontSize: '16px', color: 'var(--primary-text-color)' }}>No Managers Found</h3>
                <p className="text-sm" style={{ color: 'var(--secondary-text-color)' }}>
                  There are no Branch Managers or Coordinators in your organization to evaluate.
                </p>
              </div>
            </div>
          )}
          
          {/* Hierarchical Manager Tree */}
          {filteredHierarchy.map((branch) => (
            <div key={branch.id} className="col-span-full">
              <div className="meta-card overflow-hidden">
                {/* Branch Header */}
                <div className="p-4" style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="meta-font" style={{ fontSize: '15px', color: 'var(--primary-text-color)' }}>{branch.name}</h3>
                      <p className="text-sm" style={{ color: 'var(--secondary-text-color)' }}>Branch</p>
                    </div>
                    <button
                      onClick={() => toggleBranch(branch.id)}
                      className="p-1.5 hover:opacity-70 transition-opacity"
                    >
                      {expandedBranches[branch.id] ? (
                        <ChevronDown className="h-4 w-4" style={{ color: 'var(--secondary-text-color)' }} />
                      ) : (
                        <ChevronRight className="h-4 w-4" style={{ color: 'var(--secondary-text-color)' }} />
                      )}
                    </button>
                  </div>
                </div>

                {/* Branch Manager */}
                {branch.branchManager && (
                  <div 
                    onClick={() => setSelectedManager(branch.branchManager!.id)}
                    className={`p-4 cursor-pointer transition-all duration-200 ${
                      selectedManager === branch.branchManager.id
                        ? 'border-l-4'
                        : ''
                    }`}
                    style={{
                      borderLeftColor: selectedManager === branch.branchManager.id ? 'var(--accent-color)' : 'transparent',
                      background: selectedManager === branch.branchManager.id ? 'rgba(147, 51, 234, 0.1)' : 'transparent'
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="meta-font" style={{ fontSize: '14px', color: 'var(--primary-text-color)' }}>
                          {branch.branchManager.name}
                        </h4>
                        <p className="text-sm" style={{ color: 'var(--secondary-text-color)' }}>
                          Branch Manager
                        </p>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className="text-sm" style={{ color: 'var(--secondary-text-color)' }}>Click to evaluate</span>
                        <ChevronRight className="h-4 w-4" style={{ color: 'var(--secondary-text-color)' }} />
                      </div>
                    </div>
                  </div>
                )}

                {/* Coordinators (shown when branch is expanded) */}
                {expandedBranches[branch.id] && branch.coordinators.length > 0 && (
                  <div style={{ borderTop: '1px solid var(--border-color)' }}>
                    {branch.coordinators.map((coordinator) => (
                      <div
                        key={coordinator.id}
                        onClick={() => setSelectedManager(coordinator.id)}
                        className={`p-4 cursor-pointer transition-all duration-200 ml-6 ${
                          selectedManager === coordinator.id
                            ? 'border-l-4'
                            : ''
                        }`}
                        style={{
                          borderLeftColor: selectedManager === coordinator.id ? 'var(--accent-color)' : 'transparent',
                          background: selectedManager === coordinator.id ? 'rgba(147, 51, 234, 0.1)' : 'transparent'
                        }}
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <h4 className="meta-font" style={{ fontSize: '14px', color: 'var(--primary-text-color)' }}>
                              {coordinator.name}
                            </h4>
                            <p className="text-sm" style={{ color: 'var(--secondary-text-color)' }}>
                              Coordinator
                            </p>
                          </div>
                          <div className="flex items-center space-x-2">
                            <span className="text-sm" style={{ color: 'var(--secondary-text-color)' }}>Click to evaluate</span>
                            <ChevronRight className="h-4 w-4" style={{ color: 'var(--secondary-text-color)' }} />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}

          {/* Empty State */}
          {filteredHierarchy.length === 0 && !managersLoading && !managersError && (
            <div className="col-span-full meta-card p-8">
              <div className="text-center">
                <h3 className="meta-font mb-2" style={{ fontSize: '16px', color: 'var(--primary-text-color)' }}>
                  {searchQuery || roleFilter !== 'all' 
                    ? 'No managers match your search criteria' 
                    : 'No Managers Found'
                  }
                </h3>
                <p style={{ color: 'var(--secondary-text-color)' }}>
                  {searchQuery || roleFilter !== 'all'
                    ? 'Try adjusting your search or filter criteria'
                    : 'There are no Branch Managers or Coordinators in your organization to evaluate.'
                  }
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Detailed Manager Metrics */}
        {selectedManager && metrics && !metricsLoading && (
          <div className="space-y-6">
            {/* Manager Info Header */}
            <div className="meta-card">
              <div className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="meta-font" style={{ fontSize: '24px', color: 'var(--primary-text-color)' }}>{metrics.managerName}</h2>
                    <p style={{ color: 'var(--secondary-text-color)' }}>{metrics.managerRole}</p>
                  </div>
                  <div className={`px-4 py-2 rounded ${getScoreBgColor(metrics.evaluationScore)}`}>
                    <span className={`text-lg font-bold ${getScoreColor(metrics.evaluationScore)}`}>
                      {metrics.evaluationScore}%
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Key Metrics Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="meta-card p-6">
                <p className="text-sm" style={{ color: 'var(--secondary-text-color)' }}>Team Size</p>
                <p className="meta-font mt-2" style={{ fontSize: '24px', color: 'var(--primary-text-color)' }}>{metrics.teamSize}</p>
              </div>

              <div className="meta-card p-6">
                <p className="text-sm" style={{ color: 'var(--secondary-text-color)' }}>Completion Rate</p>
                <p className="meta-font mt-2" style={{ fontSize: '24px', color: 'var(--primary-text-color)' }}>{metrics.teamMetrics.completionRate}%</p>
              </div>

              <div className="meta-card p-6">
                <p className="text-sm" style={{ color: 'var(--secondary-text-color)' }}>On-Time Rate</p>
                <p className="meta-font mt-2" style={{ fontSize: '24px', color: 'var(--primary-text-color)' }}>{metrics.teamMetrics.onTimeRate}%</p>
              </div>

              <div className="meta-card p-6">
                <p className="text-sm" style={{ color: 'var(--secondary-text-color)' }}>Team Revenue</p>
                <p className="meta-font mt-2" style={{ fontSize: '24px', color: 'var(--primary-text-color)' }}>${metrics.teamMetrics.revenue.toLocaleString()}</p>
              </div>
            </div>

            {/* Team Performance Chart */}
            <div className="meta-card">
              <div className="p-6" style={{ borderBottom: '1px solid var(--border-color)' }}>
                <h3 className="meta-font" style={{ fontSize: '16px', color: 'var(--primary-text-color)' }}>Team Member Performance</h3>
              </div>
              <div className="p-6">
                {metrics.memberPerformance && metrics.memberPerformance.length > 0 ? (
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={metrics.memberPerformance}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#374151" strokeOpacity={0.3} />
                        <XAxis 
                          dataKey="memberName" 
                          stroke="#6B7280"
                          fontSize={12}
                        />
                        <YAxis 
                          stroke="#6B7280"
                          fontSize={12}
                        />
                        <Tooltip 
                          contentStyle={{
                            backgroundColor: 'rgba(17, 24, 39, 0.95)',
                            border: 'none',
                            borderRadius: '8px',
                            color: '#F9FAFB'
                          }}
                          formatter={(value: any) => [`${value}%`, 'Completion Rate']}
                        />
                        <Bar 
                          dataKey="completionRate" 
                          fill="#9333EA"
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="h-64 flex items-center justify-center" style={{ color: 'var(--secondary-text-color)' }}>
                    <p>No team member data available</p>
                  </div>
                )}
              </div>
            </div>

            {/* Evaluation Criteria */}
            <div className="meta-card">
              <div className="p-6" style={{ borderBottom: '1px solid var(--border-color)' }}>
                <h3 className="meta-font" style={{ fontSize: '16px', color: 'var(--primary-text-color)' }}>Evaluation Criteria</h3>
              </div>
              <div className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <h4 className="meta-font mb-2" style={{ fontSize: '14px', color: 'var(--primary-text-color)' }}>Performance Metrics (30%)</h4>
                    <p className="text-sm" style={{ color: 'var(--secondary-text-color)' }}>Team task completion rate</p>
                    <div className="w-full bg-gray-700 dark:bg-gray-700 rounded h-2 mt-1">
                      <div 
                        className="bg-purple-600 h-2 rounded" 
                        style={{ width: `${metrics.teamMetrics.completionRate}%` }}
                      ></div>
                    </div>
                  </div>
                  
                  <div>
                    <h4 className="meta-font mb-2" style={{ fontSize: '14px', color: 'var(--primary-text-color)' }}>Timeliness (25%)</h4>
                    <p className="text-sm" style={{ color: 'var(--secondary-text-color)' }}>On-time delivery rate</p>
                    <div className="w-full bg-gray-700 dark:bg-gray-700 rounded h-2 mt-1">
                      <div 
                        className="bg-purple-600 h-2 rounded" 
                        style={{ width: `${metrics.teamMetrics.onTimeRate}%` }}
                      ></div>
                    </div>
                  </div>
                  
                  <div>
                    <h4 className="meta-font mb-2" style={{ fontSize: '14px', color: 'var(--primary-text-color)' }}>Quality (20%)</h4>
                    <p className="text-sm" style={{ color: 'var(--secondary-text-color)' }}>Average team rating</p>
                    <div className="w-full bg-gray-700 dark:bg-gray-700 rounded h-2 mt-1">
                      <div 
                        className="bg-purple-600 h-2 rounded" 
                        style={{ width: `${metrics.teamMetrics.avgRating * 20}%` }}
                      ></div>
                    </div>
                  </div>
                  
                  <div>
                    <h4 className="meta-font mb-2" style={{ fontSize: '14px', color: 'var(--primary-text-color)' }}>Team Retention (25%)</h4>
                    <p className="text-sm" style={{ color: 'var(--secondary-text-color)' }}>High performer retention</p>
                    <div className="w-full bg-gray-700 dark:bg-gray-700 rounded h-2 mt-1">
                      <div 
                        className="bg-purple-600 h-2 rounded" 
                        style={{ width: `${metrics.teamMetrics.retentionScore}%` }}
                      ></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {selectedManager && metricsLoading && (
          <div className="meta-card p-8">
            <div className="animate-pulse space-y-4">
              <div className="h-8 bg-gray-700 dark:bg-gray-700 rounded w-1/3"></div>
              <div className="grid grid-cols-2 gap-4">
                <div className="h-20 bg-gray-700 dark:bg-gray-700 rounded"></div>
                <div className="h-20 bg-gray-700 dark:bg-gray-700 rounded"></div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ManagerEvaluation;