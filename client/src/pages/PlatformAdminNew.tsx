import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Button } from '../components/ui/button';
import { BannerCreateModal } from '../components/BannerCreateModal';
import { BannerAnalyticsModal } from '../components/BannerAnalyticsModal';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../lib/queryClient';
import toast from 'react-hot-toast';
import { 
  Building2, 
  Users, 
  TrendingUp, 
  Shield, 
  Settings, 
  Search, 
  Download, 
  Edit,
  Trash2,
  Trash,
  Plus,
  AlertTriangle,
  CheckCircle,
  Clock,
  DollarSign,
  Mail,
  MapPin,
  Send,
  CheckSquare,
  Filter,
  Target,
  BarChart3
} from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell } from 'recharts';
import AdminDevelopersPanel from '@/components/AdminDevelopersPanel';
import EmailCampaignEditor from '@/components/EmailCampaignEditor';
import SubscriptionEmailManager from '@/components/SubscriptionEmailManager';
import VisitorAnalytics from '@/components/admin/VisitorAnalytics';


interface Organization {
  id: string;
  name: string;
  email: string;
  phone?: string;
  phoneNumber?: string;
  countryCode?: string;
  country?: string;
  address?: string;
  website?: string;
  createdAt: string;
  plan?: string;
  billingCycle?: string;
  subscriptionStatus?: string;
  currentPeriodStart?: string;
  currentPeriodEnd?: string;
  cancelAtPeriodEnd?: boolean;
  memberLimit?: number;
  userCount?: number;
  branchCount?: number;
}

interface User {
  id: string;
  username: string;
  email: string;
  firstName?: string;
  lastName?: string;
  role: string;
  organizationId: string;
  createdAt: string;
  isActive: boolean;
}

interface AdminStats {
  totalOrganizations: number;
  totalUsers: number;
  monthlyActiveUsers: number;
  totalRevenue: number;
}

const PlatformAdmin: React.FC = () => {
  const [activeTab, setActiveTab] = useState('overview');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedOrganization, setSelectedOrganization] = useState<Organization | null>(null);
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [selectedOrganizations, setSelectedOrganizations] = useState<string[]>([]);
  const [filterLocation, setFilterLocation] = useState('');
  const [showBannerModal, setShowBannerModal] = useState(false);
  const [selectedBanner, setSelectedBanner] = useState(null);
  const [showAnalyticsModal, setShowAnalyticsModal] = useState(false);
  const [filterSubscription, setFilterSubscription] = useState('');
  const [filterDateRange, setFilterDateRange] = useState('');
  const [showSurveyModal, setShowSurveyModal] = useState(false);
  const [editingPlanOrgId, setEditingPlanOrgId] = useState<string | null>(null);
  const [selectedPlanDuration, setSelectedPlanDuration] = useState<number>(1);
  const [selectedNewPlan, setSelectedNewPlan] = useState<string>('free');

  // Delete banner mutation
  const deleteBannerMutation = useMutation({
    mutationFn: async (bannerId: string) => {
      console.log('Making delete API call for banner:', bannerId);
      return apiRequest(`/api/admin/banners/${bannerId}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-key': 'replit123admin'
        }
      });
    },
    onSuccess: () => {
      console.log('Delete successful, invalidating queries');
      queryClient.invalidateQueries({ queryKey: ['/api/admin/banners'] });
      toast.success("Banner deleted successfully");
    },
    onError: (error: Error) => {
      console.log('Delete error:', error);
      toast.error(error.message || "Failed to delete banner");
    },
  });

  const handleDeleteBanner = (bannerId: string) => {
    console.log('Confirming delete for banner:', bannerId);
    if (window.confirm('Are you sure you want to delete this banner? This action cannot be undone.')) {
      console.log('User confirmed delete, calling mutation');
      deleteBannerMutation.mutate(bannerId);
    }
  };
  const [surveyData, setSurveyData] = useState({
    title: '',
    description: '',
    questions: [{ question: '', type: 'text', required: true }],
    targetAudience: 'all'
  });

  const queryClient = useQueryClient();

  // Admin authentication header
  const adminHeaders = {
    'x-admin-key': 'replit123admin'
  };

  // Fetch admin statistics
  const { data: adminStats, isLoading: statsLoading } = useQuery<AdminStats>({
    queryKey: ['/api/admin/stats'],
    queryFn: async () => {
      const response = await fetch('/api/admin/stats', {
        headers: adminHeaders
      });
      if (!response.ok) throw new Error('Failed to fetch admin stats');
      return response.json();
    },
    staleTime: 2 * 60 * 1000, // 2 minutes
    cacheTime: 5 * 60 * 1000, // 5 minutes
  });

  // Fetch organizations - no caching to ensure fresh data after plan changes
  const { data: organizations = [], isLoading: orgsLoading } = useQuery<Organization[]>({
    queryKey: ['/api/admin/organizations'],
    queryFn: async () => {
      const response = await fetch('/api/admin/organizations', {
        headers: {
          ...adminHeaders,
          'Cache-Control': 'no-cache'
        }
      });
      if (!response.ok) throw new Error('Failed to fetch organizations');
      return response.json();
    },
    staleTime: 0, // Always refetch
    gcTime: 0, // Don't cache
  });

  // Fetch users
  const { data: allUsers = [], isLoading: usersLoading } = useQuery<User[]>({
    queryKey: ['/api/admin/users'],
    queryFn: async () => {
      const response = await fetch('/api/admin/users', {
        headers: adminHeaders
      });
      if (!response.ok) throw new Error('Failed to fetch users');
      return response.json();
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    cacheTime: 10 * 60 * 1000, // 10 minutes
  });

  // Fetch banners
  const { data: banners = [] } = useQuery({
    queryKey: ['/api/admin/banners'],
    queryFn: async () => {
      const response = await fetch('/api/admin/banners', {
        headers: adminHeaders
      });
      if (!response.ok) throw new Error('Failed to fetch banners');
      return response.json();
    },
    staleTime: 5 * 60 * 1000,
    cacheTime: 10 * 60 * 1000,
  });

  // Advanced filtering for organizations
  const filteredOrganizations = organizations.filter(org => {
    const matchesSearch = (org.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                         (org.email || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchesLocation = !filterLocation || (org.address || '').toLowerCase().includes(filterLocation.toLowerCase());
    const matchesSubscription = !filterSubscription || (org.plan || 'free') === filterSubscription;
    
    let matchesDateRange = true;
    if (filterDateRange) {
      const orgDate = new Date(org.createdAt);
      const now = new Date();
      switch (filterDateRange) {
        case 'last7days':
          matchesDateRange = orgDate > new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          break;
        case 'last30days':
          matchesDateRange = orgDate > new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
          break;
        case 'last90days':
          matchesDateRange = orgDate > new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
          break;
        case 'lastyear':
          matchesDateRange = orgDate > new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
          break;
      }
    }
    
    return matchesSearch && matchesLocation && matchesSubscription && matchesDateRange;
  });

  // Helper function to calculate employee count (excluding admin users) for an organization
  const getEmployeeCountForOrganization = (organizationId: string): number => {
    return allUsers.filter(user => 
      user.organizationId === organizationId && 
      user.role !== 'Admin'
    ).length;
  };

  // Filter users based on search and organization filters
  const filteredUsers = allUsers.filter(user => {
    const matchesSearch = (user.username || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                         (user.email || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                         `${user.firstName || ''} ${user.lastName || ''}`.toLowerCase().includes(searchTerm.toLowerCase());
    
    // If organization filters are applied, only show users from filtered organizations
    const filteredOrgIds = filteredOrganizations.map(org => org.id);
    const matchesOrgFilter = filteredOrgIds.includes(user.organizationId);
    
    return matchesSearch && matchesOrgFilter;
  });

  // Platform admin functions - respecting organizational privacy
  const startEditingPlan = (org: Organization) => {
    setEditingPlanOrgId(org.id);
    setSelectedNewPlan(org.plan || 'free');
    setSelectedPlanDuration(1);
  };

  const cancelEditingPlan = () => {
    setEditingPlanOrgId(null);
    setSelectedNewPlan('free');
    setSelectedPlanDuration(1);
  };

  const calculateExpirationDate = (months: number): string => {
    const now = new Date();
    const expiration = new Date(now.getTime());
    expiration.setMonth(expiration.getMonth() + months);
    return expiration.toISOString();
  };

  const handlePlanChange = async (orgId: string, newPlan: string, durationMonths: number) => {
    try {
      const expirationDate = calculateExpirationDate(durationMonths);
      const response = await fetch(`/api/admin/organizations/${orgId}/plan`, {
        method: 'PATCH',
        headers: {
          ...adminHeaders,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ plan: newPlan, currentPeriodEnd: expirationDate })
      });
      if (!response.ok) throw new Error('Failed to update plan');
      toast.success(`Plan updated to ${newPlan} - expires ${new Date(expirationDate).toLocaleDateString()}`);
      // Force refetch to get updated data
      await queryClient.refetchQueries({ queryKey: ['/api/admin/organizations'] });
      cancelEditingPlan();
    } catch (error: any) {
      toast.error('Failed to update plan: ' + error.message);
    }
  };

  // Mass email functionality
  const toggleUserSelection = (userId: string) => {
    setSelectedUsers(prev => 
      prev.includes(userId) 
        ? prev.filter(id => id !== userId)
        : [...prev, userId]
    );
  };

  const selectAllUsers = () => {
    setSelectedUsers(filteredUsers.map(user => user.id));
  };

  const clearAllSelections = () => {
    setSelectedUsers([]);
  };

  const handleMassEmail = () => {
    const selectedUserData = filteredUsers.filter(user => selectedUsers.includes(user.id));
    const emails = selectedUserData.map(user => user.email).join(',');
    const subject = 'Team-IT Platform Communication';
    const body = `Dear Team-IT Users,

We hope this message finds you well.

Best regards,
Team-IT Platform Team`;
    
    // Open default email client with pre-filled recipients
    const mailtoUrl = `mailto:${emails}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.open(mailtoUrl, '_blank');
    
    toast.success(`Opened email client for ${selectedUsers.length} recipients`);
  };

  const exportEmails = () => {
    const emails = filteredUsers.map(user => user.email).join(',');
    
    // Create downloadable text file with comma-separated emails
    const blob = new Blob([emails], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `team-it-platform-emails-${new Date().toISOString().split('T')[0]}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    toast.success(`Exported ${filteredUsers.length} email addresses`);
  };

  // Export organizations to CSV
  const exportOrganizationsToCSV = (orgs: Organization[]) => {
    const headers = ['Name', 'Email', 'Phone', 'Website', 'Address', 'Plan', 'Billing Cycle', 'Status', 'Expires', 'Staff', 'Created'];
    const rows = orgs.map(org => [
      org.name || '',
      org.email || '',
      org.phone || '',
      org.website || '',
      org.address || '',
      org.plan || 'free',
      org.billingCycle || 'Monthly',
      org.subscriptionStatus || 'Active',
      org.currentPeriodEnd ? new Date(org.currentPeriodEnd).toLocaleDateString() : 'Not set',
      String(getEmployeeCountForOrganization(org.id)),
      new Date(org.createdAt).toLocaleDateString()
    ]);
    
    const csvContent = [headers.join(','), ...rows.map(row => row.map(cell => `"${cell}"`).join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `organizations_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
    
    toast.success(`Exported ${orgs.length} organizations to CSV`);
  };

  // Export users to CSV
  const exportUsersToCSV = (users: User[]) => {
    const headers = ['Name', 'Email', 'Role', 'Status', 'Organization', 'Created'];
    const rows = users.map(user => {
      const org = organizations.find(o => o.id === user.organizationId);
      return [
        `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.username,
        user.email || '',
        user.role || '',
        user.isActive ? 'Active' : 'Inactive',
        org?.name || 'Unknown',
        new Date(user.createdAt).toLocaleDateString()
      ];
    });
    
    const csvContent = [headers.join(','), ...rows.map(row => row.map(cell => `"${cell}"`).join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `users_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
    
    toast.success(`Exported ${users.length} users to CSV`);
  };

  const handleSendEmail = (email: string) => {
    // Open email client with pre-filled recipient for platform communication
    window.location.href = `mailto:${email}?subject=Platform Communication&body=Hello,\n\nWe hope you're enjoying our platform. Please let us know if you have any questions.\n\nBest regards,\nPlatform Team`;
  };

  // Survey creation functionality
  const handleCreateSurvey = async () => {
    try {
      const response = await fetch('/api/admin/platform-surveys', {
        method: 'POST',
        headers: {
          ...adminHeaders,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(surveyData)
      });

      if (response.ok) {
        toast.success('Platform survey created successfully!');
        setShowSurveyModal(false);
        setSurveyData({
          title: '',
          description: '',
          questions: [{ question: '', type: 'text', required: true }],
          targetAudience: 'all'
        });
      } else {
        toast.error('Failed to create survey');
      }
    } catch (error) {
      console.error('Create survey error:', error);
      toast.error('Failed to create survey');
    }
  };

  const addQuestion = () => {
    setSurveyData(prev => ({
      ...prev,
      questions: [...prev.questions, { question: '', type: 'text', required: true }]
    }));
  };

  const removeQuestion = (index: number) => {
    setSurveyData(prev => ({
      ...prev,
      questions: prev.questions.filter((_, i) => i !== index)
    }));
  };

  const updateQuestion = (index: number, field: string, value: any) => {
    setSurveyData(prev => ({
      ...prev,
      questions: prev.questions.map((q, i) => 
        i === index ? { ...q, [field]: value } : q
      )
    }));
  };

  // Organization selection handlers
  const handleOrganizationSelection = (orgId: string) => {
    setSelectedOrganizations(prev => 
      prev.includes(orgId) 
        ? prev.filter(id => id !== orgId)
        : [...prev, orgId]
    );
  };

  const selectAllOrganizations = () => {
    setSelectedOrganizations(filteredOrganizations.map(org => org.id));
  };

  // Calculate analytics data
  const monthlySignups = React.useMemo(() => {
    if (!organizations.length) return [];
    
    const last6Months = Array.from({ length: 6 }, (_, i) => {
      const date = new Date();
      date.setMonth(date.getMonth() - i);
      return {
        month: date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
        organizations: organizations.filter(org => {
          const orgDate = new Date(org.createdAt);
          return orgDate.getMonth() === date.getMonth() && 
                 orgDate.getFullYear() === date.getFullYear();
        }).length
      };
    }).reverse();
    
    return last6Months;
  }, [organizations]);

  const roleDistribution = React.useMemo(() => {
    if (!allUsers.length) return [];
    
    const roles = allUsers.reduce((acc: any, user) => {
      acc[user.role] = (acc[user.role] || 0) + 1;
      return acc;
    }, {});
    
    return Object.entries(roles).map(([role, count]) => ({
      name: role,
      value: count as number
    }));
  }, [allUsers]);

  const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8'];

  if (statsLoading || orgsLoading || usersLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-900 dark:bg-[#09090b] p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-white mb-2">Platform Administration</h1>
            <p className="text-gray-400">
              Manage organizations, users, and platform-wide settings
            </p>
          </div>
          <div className="flex gap-3">
            <Button
              onClick={() => window.location.href = '/19041999/api-analytics'}
              variant="outline"
              className="flex items-center gap-2"
            >
              <BarChart3 className="h-4 w-4" />
              API Analytics
            </Button>
          </div>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-8">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="organizations">Organizations</TabsTrigger>
            <TabsTrigger value="users">Users</TabsTrigger>
            <TabsTrigger value="developers">Developers</TabsTrigger>
            <TabsTrigger value="banners">Banners</TabsTrigger>
            <TabsTrigger value="email-campaigns">Email Campaigns</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Organizations</CardTitle>
                  <Building2 className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{adminStats?.totalOrganizations || 0}</div>
                  <p className="text-xs text-muted-foreground">
                    Active organizations on platform
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Users</CardTitle>
                  <Users className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{adminStats?.totalUsers || 0}</div>
                  <p className="text-xs text-muted-foreground">
                    Registered platform users
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Monthly Active Users</CardTitle>
                  <TrendingUp className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{adminStats?.monthlyActiveUsers || 0}</div>
                  <p className="text-xs text-muted-foreground">
                    Active in last 30 days
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Platform Revenue</CardTitle>
                  <DollarSign className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">${adminStats?.totalRevenue || 0}</div>
                  <p className="text-xs text-muted-foreground">
                    Total subscription revenue
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Monthly Organization Signups</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={monthlySignups}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="month" />
                        <YAxis />
                        <Tooltip />
                        <Line type="monotone" dataKey="organizations" stroke="#0088FE" strokeWidth={2} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>User Role Distribution</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={roleDistribution}
                          cx="50%"
                          cy="50%"
                          labelLine={false}
                          outerRadius={80}
                          fill="#8884d8"
                          dataKey="value"
                          label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                        >
                          {roleDistribution.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Organizations Tab */}
          <TabsContent value="organizations" className="space-y-6">
            {/* Advanced Filters */}
            <div className="bg-zinc-800/50 dark:bg-zinc-800/50 p-4 rounded-lg border border-zinc-700">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                  <input
                    type="text"
                    placeholder="Search organizations..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10 w-full px-3 py-2 border border-zinc-600 dark:border-zinc-600 rounded-md bg-zinc-800 dark:bg-zinc-800 text-zinc-100 dark:text-white placeholder:text-zinc-400"
                  />
                </div>
                <div className="relative">
                  <MapPin className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                  <input
                    type="text"
                    placeholder="Filter by location..."
                    value={filterLocation}
                    onChange={(e) => setFilterLocation(e.target.value)}
                    className="pl-10 w-full px-3 py-2 border border-zinc-600 dark:border-zinc-600 rounded-md bg-zinc-800 dark:bg-zinc-800 text-zinc-100 dark:text-white placeholder:text-zinc-400"
                  />
                </div>
                <select
                  value={filterSubscription}
                  onChange={(e) => setFilterSubscription(e.target.value)}
                  className="px-3 py-2 border border-zinc-600 rounded-md text-zinc-100"
                  style={{ backgroundColor: '#27272a', color: '#f4f4f5' }}
                >
                  <option value="" style={{ backgroundColor: '#27272a' }}>All Subscriptions</option>
                  <option value="free" style={{ backgroundColor: '#27272a' }}>Free</option>
                  <option value="pro" style={{ backgroundColor: '#27272a' }}>Pro</option>
                  <option value="business" style={{ backgroundColor: '#27272a' }}>Business</option>
                  <option value="enterprise" style={{ backgroundColor: '#27272a' }}>Enterprise</option>
                </select>
                <select
                  value={filterDateRange}
                  onChange={(e) => setFilterDateRange(e.target.value)}
                  className="px-3 py-2 border border-zinc-600 rounded-md text-zinc-100"
                  style={{ backgroundColor: '#27272a', color: '#f4f4f5' }}
                >
                  <option value="" style={{ backgroundColor: '#27272a' }}>All Time</option>
                  <option value="last7days" style={{ backgroundColor: '#27272a' }}>Last 7 Days</option>
                  <option value="last30days" style={{ backgroundColor: '#27272a' }}>Last 30 Days</option>
                  <option value="last90days" style={{ backgroundColor: '#27272a' }}>Last 90 Days</option>
                  <option value="lastyear" style={{ backgroundColor: '#27272a' }}>Last Year</option>
                </select>
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex justify-between items-center">
              <div className="flex items-center space-x-4">
                <span className="text-sm text-gray-400">
                  {filteredOrganizations.length} organizations • {selectedOrganizations.length} selected
                </span>
                {selectedOrganizations.length > 0 && (
                  <>
                    <Button onClick={handleMassEmail} className="bg-blue-600 hover:bg-blue-700">
                      <Send className="h-4 w-4 mr-2" />
                      Mass Email ({selectedOrganizations.length})
                    </Button>
                    <Button onClick={clearAllSelections} variant="outline" className="border-zinc-600 text-zinc-200 hover:bg-zinc-800 bg-zinc-800">
                      Clear Selection
                    </Button>
                  </>
                )}
              </div>
              <div className="flex space-x-2">
                <Button onClick={selectAllOrganizations} variant="outline" className="border-zinc-600 text-zinc-200 hover:bg-zinc-800 bg-zinc-800">
                  <CheckSquare className="h-4 w-4 mr-2" />
                  Select All
                </Button>
                <Button onClick={() => exportOrganizationsToCSV(filteredOrganizations)} variant="outline" className="border-zinc-600 text-zinc-200 hover:bg-zinc-800 bg-zinc-800">
                  <Download className="h-4 w-4 mr-2" />
                  Export CSV
                </Button>
              </div>
            </div>

            <Card>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full table-auto">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left py-3 px-4">
                          <input
                            type="checkbox"
                            checked={selectedOrganizations.length === filteredOrganizations.length && filteredOrganizations.length > 0}
                            onChange={selectAllOrganizations}
                            className="mr-2"
                          />
                          Organization
                        </th>
                        <th className="text-left py-3 px-4">Contact</th>
                        <th className="text-left py-3 px-4">Phone</th>
                        <th className="text-left py-3 px-4">Plan</th>
                        <th className="text-left py-3 px-4">Billing Cycle</th>
                        <th className="text-left py-3 px-4">Status</th>
                        <th className="text-left py-3 px-4">Expires</th>
                        <th className="text-left py-3 px-4">Staff</th>
                        <th className="text-left py-3 px-4">Created</th>
                        <th className="text-left py-3 px-4">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredOrganizations.map((org) => (
                        <tr key={org.id} className="border-b hover:bg-gray-800">
                          <td className="py-3 px-4">
                            <div className="flex items-center space-x-3">
                              <input
                                type="checkbox"
                                checked={selectedOrganizations.includes(org.id)}
                                onChange={() => handleOrganizationSelection(org.id)}
                              />
                              <div>
                                <div className="font-medium">{org.name}</div>
                                <div className="text-sm text-gray-500">{org.website}</div>
                                {org.address && (
                                  <div className="text-sm text-gray-400">{org.address}</div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="text-sm">{org.email}</div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="text-sm text-gray-400">
                              {org.phoneNumber ? `${org.countryCode || ''} ${org.phoneNumber}` : org.phone || '-'}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <span className={`px-2 py-1 text-xs rounded-full ${org.plan === 'pro' ? 'bg-blue-900/30 text-blue-300 dark:bg-blue-900 dark:text-blue-200' : 'bg-gray-800 text-gray-300 dark:bg-gray-700 dark:text-gray-200'}`}>
                              {org.plan || 'Free'}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <span className="text-sm text-gray-400">
                              {org.billingCycle || 'Monthly'}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <span className={`px-2 py-1 text-xs rounded-full ${
                              org.subscriptionStatus === 'active' 
                                ? 'bg-green-900/30 text-green-300 dark:bg-green-900 dark:text-green-200'
                                : org.subscriptionStatus === 'past_due'
                                ? 'bg-red-900/30 text-red-300 dark:bg-red-900 dark:text-red-200'
                                : 'bg-gray-800 text-gray-300 dark:bg-gray-700 dark:text-gray-200'
                            }`}>
                              {org.subscriptionStatus || 'Active'}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <div className="text-sm">
                              {org.currentPeriodEnd ? (
                                <>
                                  <div>{new Date(org.currentPeriodEnd).toLocaleDateString()}</div>
                                  <div className="text-xs text-gray-500">
                                    {Math.max(0, Math.ceil((new Date(org.currentPeriodEnd).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)))} days
                                  </div>
                                </>
                              ) : (
                                <span className="text-yellow-500">Not set</span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4">{getEmployeeCountForOrganization(org.id)}</td>
                          <td className="py-3 px-4">
                            {new Date(org.createdAt).toLocaleDateString()}
                          </td>
                          <td className="py-3 px-4">
                            {editingPlanOrgId === org.id ? (
                              <div className="flex flex-wrap items-center gap-2">
                                <select
                                  value={selectedNewPlan}
                                  onChange={(e) => setSelectedNewPlan(e.target.value)}
                                  className="px-2 py-1 border border-zinc-600 rounded text-zinc-100 text-sm"
                                  style={{ backgroundColor: '#27272a', color: '#f4f4f5' }}
                                >
                                  <option value="free" style={{ backgroundColor: '#27272a' }}>Free</option>
                                  <option value="pro" style={{ backgroundColor: '#27272a' }}>Pro</option>
                                  <option value="enterprise" style={{ backgroundColor: '#27272a' }}>Enterprise</option>
                                </select>
                                <select
                                  value={selectedPlanDuration}
                                  onChange={(e) => setSelectedPlanDuration(Number(e.target.value))}
                                  className="px-2 py-1 border border-zinc-600 rounded text-zinc-100 text-sm"
                                  style={{ backgroundColor: '#27272a', color: '#f4f4f5' }}
                                >
                                  <option value={1} style={{ backgroundColor: '#27272a' }}>1 Month</option>
                                  <option value={3} style={{ backgroundColor: '#27272a' }}>3 Months</option>
                                  <option value={6} style={{ backgroundColor: '#27272a' }}>6 Months</option>
                                  <option value={12} style={{ backgroundColor: '#27272a' }}>12 Months</option>
                                </select>
                                <div className="text-xs text-gray-500">
                                  Expires: {new Date(calculateExpirationDate(selectedPlanDuration)).toLocaleDateString()}
                                </div>
                                <Button size="sm" onClick={() => handlePlanChange(org.id, selectedNewPlan, selectedPlanDuration)}>
                                  Save
                                </Button>
                                <Button size="sm" variant="ghost" onClick={cancelEditingPlan}>
                                  Cancel
                                </Button>
                              </div>
                            ) : (
                              <div className="flex space-x-2">
                                <button
                                  onClick={() => startEditingPlan(org)}
                                  style={{ backgroundColor: '#27272a', color: '#f4f4f5', border: '1px solid #52525b' }}
                                  className="flex items-center px-3 py-1.5 text-sm rounded hover:opacity-80"
                                >
                                  <Edit className="h-4 w-4 mr-1" />
                                  Edit Plan
                                </button>
                                <button
                                  onClick={() => handleSendEmail(org.email)}
                                  style={{ backgroundColor: '#27272a', color: '#f4f4f5', border: '1px solid #52525b' }}
                                  className="flex items-center px-2 py-1.5 text-sm rounded hover:opacity-80"
                                >
                                  <Mail className="h-4 w-4" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Users Tab */}
          <TabsContent value="users" className="space-y-6">
            <div className="mb-6">
              <div className="bg-blue-900/20 border border-blue-800 rounded-lg p-6">
                <div className="flex items-start">
                  <Shield className="h-6 w-6 text-blue-600 dark:text-blue-400 mr-3 mt-1" />
                  <div>
                    <h3 className="text-lg font-semibold text-blue-200 mb-2">Platform Privacy Policy</h3>
                    <p className="text-blue-700 dark:text-blue-300 mb-4">
                      Platform admin provides oversight without invasive management rights. This is read-only user data for platform monitoring and communication purposes only.
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                      <div>
                        <h4 className="font-medium text-blue-200 mb-2">✓ Appropriate Platform Admin Functions:</h4>
                        <ul className="text-blue-700 dark:text-blue-300 space-y-1">
                          <li>• View user lists for platform oversight</li>
                          <li>• Send platform communications and marketing</li>
                          <li>• Manage subscription plans for payment tracking</li>
                          <li>• Export platform analytics and reports</li>
                        </ul>
                      </div>
                      <div>
                        <h4 className="font-medium text-blue-200 mb-2">✗ Organizational Management (Not Permitted):</h4>
                        <ul className="text-blue-700 dark:text-blue-300 space-y-1">
                          <li>• Cannot change user roles or passwords</li>
                          <li>• Cannot access internal organizational work</li>
                          <li>• Cannot manage tasks or projects</li>
                          <li>• Cannot access sensitive business data</li>
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex justify-between items-center">
              <div className="flex items-center space-x-4">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                  <input
                    type="text"
                    placeholder="Search by email..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10 w-64 px-3 py-2 border border-zinc-600 dark:border-zinc-600 rounded-md bg-zinc-800 dark:bg-zinc-800 text-zinc-100 dark:text-white placeholder:text-zinc-400"
                  />
                </div>
                <span className="text-sm text-gray-400">
                  {filteredUsers.length} users • {selectedUsers.length} selected
                </span>
                {selectedUsers.length > 0 && (
                  <>
                    <Button onClick={handleMassEmail} className="bg-blue-600 hover:bg-blue-700">
                      <Send className="h-4 w-4 mr-2" />
                      Mass Email ({selectedUsers.length})
                    </Button>
                    <Button onClick={clearAllSelections} variant="outline" className="border-zinc-600 text-zinc-200 hover:bg-zinc-800 bg-zinc-800">
                      Clear Selection
                    </Button>
                  </>
                )}
              </div>
              <div className="flex space-x-2">
                <Button onClick={selectAllUsers} variant="outline" className="border-zinc-600 text-zinc-200 hover:bg-zinc-800 bg-zinc-800">
                  <CheckSquare className="h-4 w-4 mr-2" />
                  Select All
                </Button>
                <Button onClick={exportEmails} variant="outline" className="border-zinc-600 text-zinc-200 hover:bg-zinc-800 bg-zinc-800">
                  <Download className="h-4 w-4 mr-2" />
                  Export Emails
                </Button>
                <Button onClick={() => exportUsersToCSV(filteredUsers)} variant="outline" className="border-zinc-600 text-zinc-200 hover:bg-zinc-800 bg-zinc-800">
                  <Download className="h-4 w-4 mr-2" />
                  Export CSV
                </Button>
              </div>
            </div>

            <Card>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full table-auto">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left py-3 px-4 w-12">
                          <input
                            type="checkbox"
                            checked={selectedUsers.length === filteredUsers.length && filteredUsers.length > 0}
                            onChange={(e) => e.target.checked ? selectAllUsers() : clearAllSelections()}
                            className="rounded border-gray-600"
                          />
                        </th>
                        <th className="text-left py-3 px-4">Name</th>
                        <th className="text-left py-3 px-4">Email</th>
                        <th className="text-left py-3 px-4">Organization</th>
                        <th className="text-left py-3 px-4">Last Active</th>
                        <th className="text-left py-3 px-4">Joined</th>
                        <th className="text-left py-3 px-4">Contact</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredUsers.map((user) => (
                        <tr key={user.id} className={`border-b hover:bg-gray-800 ${selectedUsers.includes(user.id) ? 'bg-blue-900/20' : ''}`}>
                          <td className="py-3 px-4">
                            <input
                              type="checkbox"
                              checked={selectedUsers.includes(user.id)}
                              onChange={(e) => toggleUserSelection(user.id)}
                              className="rounded border-gray-600"
                            />
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-medium">{user.firstName} {user.lastName}</div>
                          </td>
                          <td className="py-3 px-4">{user.email}</td>
                          <td className="py-3 px-4">{user.organizationName}</td>
                          <td className="py-3 px-4">
                            {user.lastLogin ? new Date(user.lastLogin).toLocaleDateString() : 'Never'}
                          </td>
                          <td className="py-3 px-4">
                            {new Date(user.createdAt).toLocaleDateString()}
                          </td>
                          <td className="py-3 px-4">
                            <Button size="sm" variant="outline" className="border-zinc-600 text-zinc-200 hover:bg-zinc-700 bg-zinc-800" onClick={() => handleSendEmail(user.email)}>
                              <Mail className="h-4 w-4" />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Analytics Tab */}
          <TabsContent value="analytics" className="space-y-6">
            <VisitorAnalytics />
          </TabsContent>

          {/* Developers Tab */}
          <TabsContent value="developers" className="space-y-6">
            <AdminDevelopersPanel />
          </TabsContent>



          {/* Email Campaigns Tab */}
          <TabsContent value="email-campaigns" className="space-y-6">
            <EmailCampaignEditor />
          </TabsContent>

          {/* Banner Management Tab */}
          <TabsContent value="banners" className="space-y-6">
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-2xl font-bold">Banner Management</h2>
                  <p className="text-gray-400">Create and manage promotional banners for all organizations</p>
                </div>
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    console.log('Create banner clicked - event fired');
                    setShowBannerModal(true);
                  }}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center space-x-2 z-10 relative"
                  style={{ pointerEvents: 'auto' }}
                  type="button"
                >
                  <Plus className="h-4 w-4" />
                  <span>Create Banner</span>
                </button>
              </div>

              {/* Banner List */}
              <div className="space-y-4">
                {banners.length === 0 ? (
                  <Card>
                    <CardContent className="p-8 text-center">
                      <div className="text-gray-500 mb-4">No banners created yet</div>
                      <Button onClick={() => setShowBannerModal(true)}>
                        Create Your First Banner
                      </Button>
                    </CardContent>
                  </Card>
                ) : (
                  banners.map((banner) => (
                    <Card key={banner.id}>
                      <CardContent className="p-6">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center space-x-3 mb-2">
                              <h3 className="text-lg font-semibold">{banner.title}</h3>
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                banner.isActive
                                  ? 'bg-green-900/30 text-green-300 dark:bg-green-900 dark:text-green-200'
                                  : 'bg-gray-800 text-gray-300 dark:bg-gray-700 dark:text-gray-200'
                              }`}>
                                {banner.isActive ? 'Active' : 'Inactive'}
                              </span>
                            </div>
                            
                            <p className="text-gray-400 mb-3">{banner.content}</p>
                            
                            <div className="flex items-center space-x-4 text-sm text-gray-500">
                              <span>Priority: {banner.priority}</span>
                              {banner.startDate && (
                                <span>Starts: {new Date(banner.startDate).toLocaleDateString()}</span>
                              )}
                              {banner.endDate && (
                                <span>Ends: {new Date(banner.endDate).toLocaleDateString()}</span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center space-x-2 ml-4">
                            <Button
                              variant="outline"
                              size="sm"
                              className="border-zinc-600 text-zinc-200 hover:bg-zinc-700 bg-zinc-800"
                              onClick={() => {
                                setSelectedBanner(banner);
                                setShowAnalyticsModal(true);
                              }}
                            >
                              <BarChart3 className="h-4 w-4 mr-1" />
                              Analytics
                            </Button>
                            
                            <button
                              onClick={() => {
                                console.log('Edit banner clicked', banner);
                                setSelectedBanner(banner);
                                setShowBannerModal(true);
                              }}
                              className="bg-zinc-800 hover:bg-zinc-700 text-zinc-200 px-3 py-1 rounded text-sm flex items-center space-x-1 border border-zinc-600"
                            >
                              <Edit className="h-4 w-4" />
                              <span>Edit</span>
                            </button>
                            
                            <Button
                              variant="outline"
                              size="sm"
                              className="border-zinc-600 text-zinc-200 hover:bg-zinc-700 bg-zinc-800"
                              onClick={() => {
                                console.log('Delete banner clicked', banner.id);
                                handleDeleteBanner(banner.id);
                              }}
                            >
                              <Trash2 className="h-4 w-4 mr-1" />
                              Delete
                            </Button>
                          </div>
                        </div>

                        {/* Banner Preview */}
                        <div 
                          className="mt-4 p-4 rounded-lg text-sm"
                          style={{
                            backgroundColor: banner.backgroundColor || '#667eea',
                            color: banner.textColor || '#ffffff'
                          }}
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <div className="font-medium">{banner.title}</div>
                              <div className="opacity-90">{banner.content}</div>
                            </div>
                            {banner.linkText && (
                              <div className="text-xs bg-white/20 px-2 py-1 rounded">
                                {banner.linkText}
                              </div>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))
                )}
              </div>
            </div>
          </TabsContent>

          {/* Settings Tab */}
          <TabsContent value="settings" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Email Marketing */}
              <Card>
                <CardHeader>
                  <CardTitle>Email Marketing</CardTitle>
                  <CardDescription>Send platform communications to organizations and users</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Button onClick={() => {
                    const orgEmails = organizations.map(org => org.email).join(',');
                    window.location.href = `mailto:${orgEmails}?subject=Platform Update&body=Dear Valued Partners,\n\nWe have exciting updates to share with you...\n\nBest regards,\nPlatform Team`;
                  }}>
                    <Mail className="h-4 w-4 mr-2" />
                    Email All Organizations
                  </Button>
                  <Button variant="outline" className="border-zinc-600 text-zinc-200 hover:bg-zinc-700 bg-zinc-800" onClick={() => {
                    const userEmails = allUsers.map(user => user.email).join(',');
                    window.location.href = `mailto:${userEmails}?subject=Platform Newsletter&body=Hello,\n\nWe hope you're enjoying our platform...\n\nBest regards,\nPlatform Team`;
                  }}>
                    <Mail className="h-4 w-4 mr-2" />
                    Email All Users
                  </Button>
                  <div className="text-sm text-gray-400">
                    Send newsletters, updates, and important communications to platform users.
                  </div>
                </CardContent>
              </Card>

              {/* Platform Surveys */}
              <Card>
                <CardHeader>
                  <CardTitle>Platform Surveys</CardTitle>
                  <CardDescription>Collect feedback from organizations and users</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Button onClick={() => setShowSurveyModal(true)}>
                    <Settings className="h-4 w-4 mr-2" />
                    Create Platform Survey
                  </Button>
                  <div className="text-sm text-gray-400">
                    Gather insights about platform usage, satisfaction, and feature requests.
                  </div>
                </CardContent>
              </Card>

              {/* Privacy & Compliance */}
              <Card>
                <CardHeader>
                  <CardTitle>Privacy & Compliance</CardTitle>
                  <CardDescription>Platform oversight respecting organizational boundaries</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="bg-blue-900/20 border border-blue-800 rounded-lg p-4">
                    <div className="flex items-center">
                      <Shield className="h-5 w-5 text-blue-600 dark:text-blue-400 mr-2" />
                      <div>
                        <h4 className="text-sm font-medium text-blue-200">Privacy Policy</h4>
                        <p className="text-sm text-blue-700 dark:text-blue-300">
                          Platform admin provides oversight without invasive management rights.
                        </p>
                      </div>
                    </div>
                  </div>
                  <ul className="text-sm text-gray-400 space-y-2">
                    <li>✓ View organization and user lists for platform oversight</li>
                    <li>✓ Manage subscription plans for manual payment tracking</li>
                    <li>✓ Send platform-wide communications and marketing</li>
                    <li>✗ Cannot change user roles, passwords, or organizational work</li>
                    <li>✗ No access to internal organizational management</li>
                  </ul>
                </CardContent>
              </Card>

              {/* Platform Statistics */}
              <Card>
                <CardHeader>
                  <CardTitle>Export Data</CardTitle>
                  <CardDescription>Download platform analytics and reports</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Button variant="outline" className="border-zinc-600 text-zinc-200 hover:bg-zinc-700 bg-zinc-800" onClick={() => {
                    const data = {
                      stats: adminStats,
                      organizations: organizations.length,
                      users: allUsers.length,
                      timestamp: new Date().toISOString()
                    };
                    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `platform-stats-${new Date().toISOString().split('T')[0]}.json`;
                    a.click();
                  }}>
                    <Download className="h-4 w-4 mr-2" />
                    Export Platform Data
                  </Button>
                  <div className="text-sm text-gray-400">
                    Download platform statistics for analysis and reporting.
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* Survey Creation Modal */}
      {showSurveyModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center z-50 py-8 px-4 overflow-y-auto">
          <div className="bg-zinc-900 dark:bg-zinc-900 border border-zinc-700 rounded-lg p-6 w-full max-w-2xl h-fit">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-white">Create Platform Survey</h2>
              <button
                onClick={() => setShowSurveyModal(false)}
                className="text-gray-500 hover:text-gray-400 dark:hover:text-gray-200"
              >
                ✕
              </button>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">
                  Survey Title
                </label>
                <input
                  type="text"
                  value={surveyData.title}
                  onChange={(e) => setSurveyData(prev => ({ ...prev, title: e.target.value }))}
                  className="w-full px-3 py-2 border border-zinc-600 dark:border-zinc-600 rounded-md bg-zinc-800 dark:bg-zinc-800 text-zinc-100 dark:text-white"
                  placeholder="e.g., Platform Satisfaction Survey"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">
                  Description
                </label>
                <textarea
                  value={surveyData.description}
                  onChange={(e) => setSurveyData(prev => ({ ...prev, description: e.target.value }))}
                  className="w-full px-3 py-2 border border-zinc-600 dark:border-zinc-600 rounded-md bg-zinc-800 dark:bg-zinc-800 text-zinc-100 dark:text-white"
                  rows={3}
                  placeholder="Brief description of what this survey aims to collect..."
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">
                  Target Audience
                </label>
                <select
                  value={surveyData.targetAudience}
                  onChange={(e) => setSurveyData(prev => ({ ...prev, targetAudience: e.target.value }))}
                  className="w-full px-3 py-2 border border-zinc-600 rounded-md text-zinc-100"
                  style={{ backgroundColor: '#27272a', color: '#f4f4f5' }}
                >
                  <option value="all" style={{ backgroundColor: '#27272a' }}>All Users</option>
                  <option value="organizations" style={{ backgroundColor: '#27272a' }}>Organization Admins Only</option>
                  <option value="active" style={{ backgroundColor: '#27272a' }}>Active Users Only</option>
                  <option value="new" style={{ backgroundColor: '#27272a' }}>New Users (&lt; 30 days)</option>
                </select>
              </div>

              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="block text-sm font-medium text-gray-300">
                    Questions
                  </label>
                  <Button size="sm" onClick={addQuestion}>
                    <Plus className="h-4 w-4 mr-1" />
                    Add Question
                  </Button>
                </div>
                
                {surveyData.questions.map((question, index) => (
                  <div key={index} className="border border-gray-600 rounded-md p-4 space-y-3">
                    <div className="flex justify-between items-start">
                      <span className="text-sm text-gray-400">Question {index + 1}</span>
                      {surveyData.questions.length > 1 && (
                        <button
                          onClick={() => removeQuestion(index)}
                          className="text-red-500 hover:text-red-700"
                        >
                          <Trash className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                    
                    <input
                      type="text"
                      value={question.question}
                      onChange={(e) => updateQuestion(index, 'question', e.target.value)}
                      className="w-full px-3 py-2 border border-zinc-600 dark:border-zinc-600 rounded-md bg-zinc-800 dark:bg-zinc-800 text-zinc-100 dark:text-white"
                      placeholder="Enter your question..."
                    />
                    
                    <div className="flex space-x-4">
                      <select
                        value={question.type}
                        onChange={(e) => updateQuestion(index, 'type', e.target.value)}
                        className="px-3 py-2 border border-zinc-600 rounded-md text-zinc-100"
                        style={{ backgroundColor: '#27272a', color: '#f4f4f5' }}
                      >
                        <option value="text" style={{ backgroundColor: '#27272a' }}>Text</option>
                        <option value="textarea" style={{ backgroundColor: '#27272a' }}>Long Text</option>
                        <option value="multiple-choice" style={{ backgroundColor: '#27272a' }}>Multiple Choice</option>
                        <option value="rating" style={{ backgroundColor: '#27272a' }}>Rating (1-5)</option>
                        <option value="yes-no" style={{ backgroundColor: '#27272a' }}>Yes/No</option>
                      </select>
                      
                      <label className="flex items-center">
                        <input
                          type="checkbox"
                          checked={question.required}
                          onChange={(e) => updateQuestion(index, 'required', e.target.checked)}
                          className="mr-2"
                        />
                        Required
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end space-x-3 mt-6">
              <Button variant="outline" className="border-zinc-600 text-zinc-200 hover:bg-zinc-700 bg-zinc-800" onClick={() => setShowSurveyModal(false)}>
                Cancel
              </Button>
              <Button onClick={handleCreateSurvey}>
                Create Survey
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Banner Modals */}
      <BannerCreateModal
        isOpen={showBannerModal}
        onClose={() => {
          setShowBannerModal(false);
          setSelectedBanner(null);
        }}
        banner={selectedBanner}
      />

      <BannerAnalyticsModal
        isOpen={showAnalyticsModal}
        onClose={() => {
          setShowAnalyticsModal(false);
          setSelectedBanner(null);
        }}
        banner={selectedBanner}
      />
    </div>
  );
};

export default PlatformAdmin;