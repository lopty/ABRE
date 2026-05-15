import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import toast from 'react-hot-toast';
import { apiRequest } from '@/lib/queryClient';
import GmailLikeEditor from './GmailLikeEditor';
import { 
  Mail, 
  Send, 
  Users, 
  Filter, 
  Eye, 
  Edit3, 
  Palette, 
  Link, 
  Image, 
  Bold, 
  Italic, 
  Underline,
  List,
  AlignCenter,
  AlignLeft,
  AlignRight,
  Save,
  Download,
  Upload,
  CheckSquare,
  Search,
  Calendar,
  Building,
  UserCheck,
  Settings,
  Zap,
  AlertTriangle,
  RefreshCw,
  Clock
} from 'lucide-react';

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  department?: string;
  branch?: string;
  organizationId: string;
  isActive: boolean;
  createdAt: string;
}

interface Organization {
  id: string;
  name: string;
  email: string;
  plan: string;
  isActive: boolean;
  createdAt: string;
}

interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
  htmlContent: string;
  textContent: string;
  userType: string;
  senderType: string;
}

interface EmailFilters {
  userTypes: string[];
  departments: string[];
  branches: string[];
  organizations: string[];
  dateRange: {
    from: string;
    to: string;
  };
  status: string;
  isActive: boolean | null;
}

const defaultFilters: EmailFilters = {
  userTypes: [],
  departments: [],
  branches: [],
  organizations: [],
  dateRange: { from: '', to: '' },
  status: 'all',
  isActive: null
};

export default function EmailCampaignEditor() {
  const queryClient = useQueryClient();
  
  // State management
  const [filters, setFilters] = useState<EmailFilters>(defaultFilters);
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<string>('');
  const [customTemplate, setCustomTemplate] = useState({
    subject: '',
    htmlContent: '',
    textContent: '',
    senderType: 'default'
  });
  const [isEditing, setIsEditing] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Handle subscription email triggers
  const handleTriggerEmail = async (type: string) => {
    try {
      const endpoint = `/api/admin/emails/trigger-${type}`;
      
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-key': 'replit123admin'
        }
      });
      
      const data = await response.json();
      
      if (response.ok) {
        toast.success(`${type.replace('-', ' ')} triggered successfully!`);
      } else {
        toast.error(data.message || 'Failed to trigger emails');
      }
    } catch (error) {
      console.error('Error triggering subscription emails:', error);
      toast.error('Failed to trigger emails');
    }
  };

  // Sender types
  const senderTypes = [
    { value: 'support', label: 'Al Basel Group Suite Support', icon: Settings },
    { value: 'survey', label: 'Al Basel Group Suite Survey', icon: CheckSquare },
    { value: 'marketing', label: 'Al Basel Group Suite Marketing', icon: Zap },
    { value: 'newsletter', label: 'Al Basel Group Suite Newsletter', icon: Mail },
    { value: 'welcome', label: 'Al Basel Group Suite Welcome', icon: UserCheck },
    { value: 'security', label: 'Al Basel Group Suite Security', icon: Users },
    { value: 'billing', label: 'Al Basel Group Suite Billing', icon: Building },
    { value: 'updates', label: 'Al Basel Group Suite Updates', icon: Calendar },
    { value: 'developer', label: 'Al Basel Group Developer Relations', icon: Users },
    { value: 'admin', label: 'Al Basel Group Administration', icon: Settings },
    { value: 'default', label: 'Al Basel Group Suite', icon: Mail }
  ];

  // User types for filtering
  const userTypes = [
    { value: 'developer', label: 'Developers', color: 'bg-blue-900/30 text-blue-300' },
    { value: 'organization_admin', label: 'Organization Admins', color: 'bg-red-900/30 text-red-300' },
    { value: 'manager', label: 'Managers', color: 'bg-green-900/30 text-green-300' },
    { value: 'coordinator', label: 'Coordinators', color: 'bg-yellow-900/30 text-yellow-300' },
    { value: 'employee', label: 'Employees', color: 'bg-purple-900/30 text-purple-300' },
    { value: 'intern', label: 'Interns', color: 'bg-pink-100 text-pink-800' }
  ];

  // Template categories - Comprehensive system
  const templateCategories = [
    { 
      id: 'welcome', 
      name: 'Welcome & Onboarding', 
      icon: UserCheck, 
      color: 'text-green-600',
      description: 'New user and organization welcome messages'
    },
    { 
      id: 'engagement', 
      name: 'User Engagement', 
      icon: Zap, 
      color: 'text-blue-600',
      description: 'Re-engagement and activity reminders'
    },
    { 
      id: 'organization', 
      name: 'Organization Management', 
      icon: Building, 
      color: 'text-purple-600',
      description: 'Team structure and management reminders'
    },
    { 
      id: 'task-management', 
      name: 'Task & Deadline Alerts', 
      icon: Clock, 
      color: 'text-orange-600',
      description: 'Task deadlines and completion reminders'
    },
    { 
      id: 'subscription', 
      name: 'Subscription & Billing', 
      icon: RefreshCw, 
      color: 'text-indigo-600',
      description: 'Plan upgrades and billing notifications'
    },
    { 
      id: 'survey', 
      name: 'Feedback & Surveys', 
      icon: CheckSquare, 
      color: 'text-teal-600',
      description: 'User feedback and survey invitations'
    },
    { 
      id: 'feature-announcement', 
      name: 'Feature Announcements', 
      icon: Zap, 
      color: 'text-cyan-600',
      description: 'New features and platform updates'
    },
    { 
      id: 'support', 
      name: 'Support & Help', 
      icon: Settings, 
      color: 'text-red-600',
      description: 'Help and technical support communications'
    },
    { 
      id: 'marketing', 
      name: 'Marketing & Promotions', 
      icon: Mail, 
      color: 'text-pink-600',
      description: 'Promotional and marketing campaigns'
    }
  ];

  // Fetch users and organizations
  const { data: users = [], isLoading: usersLoading } = useQuery({
    queryKey: ['/api/admin/users'],
    queryFn: async () => {
      const response = await fetch('/api/admin/users', {
        headers: { 'x-admin-key': 'replit123admin' }
      });
      return response.json();
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  });

  const { data: organizations = [], isLoading: orgsLoading } = useQuery({
    queryKey: ['/api/admin/organizations'],
    queryFn: async () => {
      const response = await fetch('/api/admin/organizations', {
        headers: { 'x-admin-key': 'replit123admin' }
      });
      return response.json();
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  });

  // Fetch task statistics for better user segmentation
  const { data: taskStats = [], isLoading: taskStatsLoading } = useQuery({
    queryKey: ['/api/admin/task-statistics'],
    queryFn: async () => {
      const response = await fetch('/api/admin/task-statistics', {
        headers: { 'x-admin-key': 'replit123admin' }
      });
      if (!response.ok) return [];
      return response.json();
    },
    staleTime: 2 * 60 * 1000, // 2 minutes
    gcTime: 5 * 60 * 1000, // 5 minutes
  });

  // Fetch developers
  const { data: developersData = [], isLoading: devsLoading } = useQuery({
    queryKey: ['/api/admin/developers'],
    queryFn: async () => {
      const response = await fetch('/api/admin/developers', {
        headers: { 'x-admin-key': 'replit123admin' }
      });
      return response.json();
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  });

  const developers = Array.isArray(developersData) ? developersData : [];

  // Filter users based on criteria
  const filteredUsers = React.useMemo(() => {
    let filtered = [...users];

    // Add developers to the user list
    if (developers.length > 0) {
      const devUsers = developers.map(dev => ({
        id: dev.id,
        name: dev.name || 'Developer',
        email: dev.email,
        role: 'developer',
        department: 'Development',
        branch: 'External',
        organizationId: 'external',
        isActive: dev.isActive || true,
        createdAt: dev.createdAt
      }));
      filtered = [...filtered, ...devUsers];
    }

    // Debug logging
    console.log('Raw users:', users.length);
    console.log('Developers:', developers.length);
    console.log('Total filtered before filtering:', filtered.length);
    console.log('Filters applied:', filters);
    console.log('Sample developer:', developers[0]);
    console.log('Sample filtered user:', filtered[filtered.length - 1]);

    // Apply filters
    if (filters.userTypes.length > 0) {
      filtered = filtered.filter(user => {
        const userType = user.role === 'Admin' ? 'organization_admin' : 
                        user.role === 'Branch Manager' ? 'manager' : 
                        user.role === 'Coordinator' ? 'coordinator' : 
                        user.role === 'Employee' ? 'employee' : 
                        user.role === 'Intern' ? 'intern' : 
                        user.role === 'developer' ? 'developer' : 'employee';
        return filters.userTypes.includes(userType);
      });
    }

    if (filters.departments.length > 0) {
      filtered = filtered.filter(user => user.department && filters.departments.includes(user.department));
    }

    if (filters.branches.length > 0) {
      filtered = filtered.filter(user => user.branch && filters.branches.includes(user.branch));
    }

    if (filters.organizations.length > 0) {
      filtered = filtered.filter(user => filters.organizations.includes(user.organizationId));
    }

    if (filters.isActive !== null) {
      filtered = filtered.filter(user => user.isActive === filters.isActive);
    }

    if (filters.dateRange.from && filters.dateRange.to) {
      const fromDate = new Date(filters.dateRange.from);
      const toDate = new Date(filters.dateRange.to);
      filtered = filtered.filter(user => {
        const userDate = new Date(user.createdAt);
        return userDate >= fromDate && userDate <= toDate;
      });
    }

    if (searchTerm) {
      filtered = filtered.filter(user => 
        user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        user.email.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    return filtered;
  }, [users, developers, filters, searchTerm]);

  // Calculate accurate user segment counts based on real data
  const userSegments = React.useMemo(() => {
    // Calculate organizations without members (admin not counted as member)
    const orgsWithoutMembers = organizations.filter((org: any) => {
      const orgMembers = users.filter((user: any) => 
        user.organizationId === org.id && user.role !== 'Admin'
      );
      return orgMembers.length === 0;
    });

    // Calculate organizations without tasks
    const orgsWithoutTasks = organizations.filter((org: any) => 
      !org.taskCount || org.taskCount === 0
    );

    // Calculate users with overdue tasks using real task data
    const usersWithOverdueTasks = users.filter((user: any) => {
      // Check if user has overdueTasks count from API
      if (user.overdueTasks && user.overdueTasks > 0) return true;
      
      // Fallback: use task statistics if available
      const userStats = taskStats.find((stat: any) => stat.userId === user.id);
      return userStats && userStats.overdueTasks > 0;
    });

    // Calculate users with urgent deadlines (tasks due within 3 days)
    const usersWithUrgentDeadlines = users.filter((user: any) => {
      if (user.pendingTasksNearDeadline && user.pendingTasksNearDeadline > 0) return true;
      
      const userStats = taskStats.find((stat: any) => stat.userId === user.id);
      return userStats && userStats.urgentTasks > 0;
    });

    return [
      {
        id: 'organizations-no-members',
        name: 'Organizations Without Members',
        description: 'Organizations with no team members added',
        count: orgsWithoutMembers.length,
        color: 'bg-red-50 border-red-200 text-red-700 dark:bg-red-900/20 dark:border-red-800 dark:text-red-300',
        icon: AlertTriangle
      },
      {
        id: 'organizations-no-tasks',
        name: 'Organizations Without Tasks',
        description: 'Organizations with no tasks created',
        count: orgsWithoutTasks.length,
        color: 'bg-yellow-50 border-yellow-200 text-yellow-700 dark:bg-yellow-900/20 dark:border-yellow-800 dark:text-yellow-300',
        icon: Calendar
      },
      {
        id: 'free-organizations',
        name: 'Free Plan Organizations',
        description: 'Organizations on free subscription plan',
        count: organizations.filter((org: any) => org.plan === 'free').length,
        color: 'bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-900/20 dark:border-blue-800 dark:text-blue-300',
        icon: Users
      },
      {
        id: 'inactive-employees',
        name: 'Inactive Employees (7+ Days)',
        description: 'Employees who haven\'t logged in recently',
        count: users.filter((user: any) => 
          ['Employee', 'Intern', 'Coordinator'].includes(user.role) && 
          user.lastLoginDays && user.lastLoginDays > 7
        ).length,
        color: 'bg-gray-50 border-gray-200 text-gray-700 dark:bg-gray-800 dark:border-gray-700 dark:text-gray-300',
        icon: Clock
      },
      {
        id: 'pending-deadlines',
        name: 'Employees with Urgent Deadlines',
        description: 'Users with tasks due within 3 days',
        count: usersWithUrgentDeadlines.length,
        color: 'bg-orange-50 border-orange-200 text-orange-700 dark:bg-orange-900/20 dark:border-orange-800 dark:text-orange-300',
        icon: AlertTriangle
      },
      {
        id: 'overdue-tasks',
        name: 'Employees with Overdue Tasks',
        description: 'Users with tasks past their deadlines',
        count: usersWithOverdueTasks.length,
        color: 'bg-red-50 border-red-200 text-red-700 dark:bg-red-900/20 dark:border-red-800 dark:text-red-300',
        icon: AlertTriangle
      },
      {
        id: 'high-performers',
        name: 'High Performing Employees',
        description: 'Users with completion rate above 90%',
        count: users.filter((user: any) => user.completionRate && user.completionRate > 90).length,
        color: 'bg-green-50 border-green-200 text-green-700 dark:bg-green-900/20 dark:border-green-800 dark:text-green-300',
        icon: UserCheck
      },
      {
        id: 'new-users',
        name: 'New Users (Last 7 Days)',
        description: 'Recently registered users',
        count: users.filter((user: any) => {
          const registrationDate = new Date(user.createdAt);
          const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
          return registrationDate >= sevenDaysAgo;
        }).length,
        color: 'bg-purple-50 border-purple-200 text-purple-700 dark:bg-purple-900/20 dark:border-purple-800 dark:text-purple-300',
        icon: UserCheck
      },
      {
        id: 'managers-coordinators',
        name: 'Managers & Coordinators',
        description: 'Leadership roles for management communications',
        count: users.filter((user: any) => ['Branch Manager', 'Coordinator', 'Admin'].includes(user.role)).length,
        color: 'bg-indigo-50 border-indigo-200 text-indigo-700 dark:bg-indigo-900/20 dark:border-indigo-800 dark:text-indigo-300',
        icon: Users
      },
      {
        id: 'external-developers',
        name: 'External Developers',
        description: 'Platform API developers and integrators',
        count: developers.length,
        color: 'bg-cyan-50 border-cyan-200 text-cyan-700 dark:bg-cyan-900/20 dark:border-cyan-800 dark:text-cyan-300',
        icon: Settings
      }
    ];
  }, [users, organizations, developers, taskStats]);

  // Quick select function for user segments
  const selectUserSegment = (segmentId: string) => {
    const segment = userSegments.find(s => s.id === segmentId);
    if (!segment) return;

    let segmentUsers: string[] = [];

    switch (segmentId) {
      case 'organizations-no-members':
        const orgsWithoutMembers = organizations.filter((org: any) => {
          const orgMembers = users.filter((user: any) => 
            user.organizationId === org.id && user.role !== 'Admin'
          );
          return orgMembers.length === 0;
        });
        // Get admin emails from these organizations
        segmentUsers = orgsWithoutMembers.map((org: any) => org.email).filter(Boolean);
        break;

      case 'organizations-no-tasks':
        const orgsWithoutTasks = organizations.filter((org: any) => !org.taskCount || org.taskCount === 0);
        segmentUsers = orgsWithoutTasks.map((org: any) => org.email).filter(Boolean);
        break;

      case 'free-organizations':
        const freeOrgs = organizations.filter((org: any) => org.plan === 'free');
        segmentUsers = freeOrgs.map((org: any) => org.email).filter(Boolean);
        break;

      case 'inactive-employees':
        segmentUsers = users.filter((user: any) => 
          ['Employee', 'Intern', 'Coordinator'].includes(user.role) && 
          user.lastLoginDays && user.lastLoginDays > 7
        ).map((user: any) => user.id);
        break;

      case 'pending-deadlines':
        segmentUsers = users.filter((user: any) => {
          if (user.pendingTasksNearDeadline && user.pendingTasksNearDeadline > 0) return true;
          const userStats = taskStats.find((stat: any) => stat.userId === user.id);
          return userStats && userStats.urgentTasks > 0;
        }).map((user: any) => user.id);
        break;

      case 'overdue-tasks':
        segmentUsers = users.filter((user: any) => {
          if (user.overdueTasks && user.overdueTasks > 0) return true;
          const userStats = taskStats.find((stat: any) => stat.userId === user.id);
          return userStats && userStats.overdueTasks > 0;
        }).map((user: any) => user.id);
        break;

      case 'high-performers':
        segmentUsers = users.filter((user: any) => 
          user.completionRate && user.completionRate > 90
        ).map((user: any) => user.id);
        break;

      case 'new-users':
        const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
        segmentUsers = users.filter((user: any) => 
          new Date(user.createdAt) >= sevenDaysAgo
        ).map((user: any) => user.id);
        break;

      case 'managers-coordinators':
        segmentUsers = users.filter((user: any) => 
          ['Branch Manager', 'Coordinator', 'Admin'].includes(user.role)
        ).map((user: any) => user.id);
        break;

      case 'external-developers':
        segmentUsers = developers.map((dev: any) => `dev_${dev.id}`);
        break;
    }

    setSelectedUsers(segmentUsers);
  };

  // Send email campaign
  const sendCampaign = useMutation({
    mutationFn: async (campaignData: {
      recipients: string[];
      subject: string;
      htmlContent: string;
      textContent: string;
      senderType: string;
    }) => {
      const payload = {
        campaignName: `Email Campaign - ${campaignData.subject}`,
        subject: campaignData.subject,
        htmlContent: campaignData.htmlContent,
        textContent: campaignData.textContent || campaignData.htmlContent.replace(/<[^>]*>/g, ''),
        senderIdentity: campaignData.senderType,
        targetGroups: ['users', 'developers'],
        specificEmails: campaignData.recipients, // Send only to selected recipients
        filters: {
          roles: [],
          departments: [],
          branches: []
        }
      };

      const response = await fetch('/api/admin/email-campaigns/enhanced', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-key': 'replit123admin'
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ message: 'Unknown error' }));
        throw new Error(errorData.message || `HTTP error! status: ${response.status}`);
      }

      return response.json();
    },
    onSuccess: (data) => {
      console.log('Campaign success response:', data);
      const successCount = data.successCount || data.recipientCount || 0;
      const errorCount = data.errorCount || 0;
      const totalTargeted = data.totalTargeted || data.recipientCount || 0;
      
      if (successCount > 0) {
        toast.success(`Campaign Sent Successfully! 
          • ${successCount} emails sent successfully
          • ${errorCount} failed
          • ${totalTargeted} total targeted
          • Delivery rate: ${data.deliveryRate || '100%'}`);
      } else {
        toast.error(`Campaign completed but no emails were sent. Please check your filters and try again.`);
      }
      
      setSelectedUsers([]);
      setCustomTemplate({
        subject: '',
        htmlContent: '',
        textContent: '',
        senderType: 'default'
      });
    },
    onError: (error: any) => {
      console.error('Campaign error:', error);
      toast.error(`Campaign Failed: ${error.message || 'Failed to send email campaign. Please try again.'}`);
    }
  });

  // Comprehensive template system for all user segments
  const comprehensiveTemplates = {
    // Welcome & Onboarding Templates
    'welcome-new-developer': {
      subject: 'Welcome to Al Basel Group Developer Platform! 🚀',
      htmlContent: `
        <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 8px;">
          <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 40px 30px; text-align: center; border-radius: 8px 8px 0 0;">
            <h1 style="margin: 0; font-size: 28px; font-weight: bold;">Welcome to Al Basel Group Developer Platform!</h1>
            <p style="margin: 15px 0 0 0; font-size: 16px; opacity: 0.9;">Your gateway to powerful productivity APIs</p>
          </div>
          <div style="padding: 40px 30px;">
            <p style="font-size: 16px; line-height: 1.6; color: #333; margin: 0 0 20px 0;">Hi {{userName}}!</p>
            <p style="font-size: 16px; line-height: 1.6; color: #333; margin: 0 0 25px 0;">Thank you for joining our developer community! You now have access to our comprehensive suite of APIs for task management, team collaboration, analytics, and more.</p>
            <div style="background: #f8f9fa; padding: 25px; border-radius: 8px; margin: 25px 0;">
              <h3 style="margin: 0 0 15px 0; color: #2563eb;">Quick Start:</h3>
              <ul style="margin: 0; padding-left: 20px; color: #555;">
                <li style="margin-bottom: 8px;">Download our SDK</li>
                <li style="margin-bottom: 8px;">Check API documentation</li>
                <li style="margin-bottom: 8px;">Start building amazing apps!</li>
              </ul>
            </div>
            <div style="text-align: center; margin: 30px 0;">
              <a href="https://app.albaselrealestate.ae/developers/getting-started" style="display: inline-block; background: #2563eb; color: white; padding: 15px 30px; text-decoration: none; border-radius: 6px; font-weight: bold;">Get Started Now</a>
            </div>
          </div>
        </div>
      `,
      textContent: 'Welcome to Al Basel Group Developer Platform!\n\nHi {{userName}}!\n\nThank you for joining our developer community! You now have access to our comprehensive suite of APIs.\n\nGet started: https://app.albaselrealestate.ae/developers/getting-started',
      senderType: 'developer'
    },
    'welcome-new-organization': {
      subject: 'Welcome to Al Basel Group Suite - Set Up Your Team! 👥',
      htmlContent: `
        <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 8px;">
          <div style="background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%); color: white; padding: 40px 30px; text-align: center; border-radius: 8px 8px 0 0;">
            <h1 style="margin: 0; font-size: 28px; font-weight: bold;">Welcome to Al Basel Group Suite!</h1>
            <p style="margin: 15px 0 0 0; font-size: 16px; opacity: 0.9;">Transform your team's productivity</p>
          </div>
          <div style="padding: 40px 30px;">
            <p style="font-size: 16px; line-height: 1.6; color: #333; margin: 0 0 20px 0;">Welcome {{userName}}!</p>
            <p style="font-size: 16px; line-height: 1.6; color: #333; margin: 0 0 25px 0;">Your organization <strong>{{organizationName}}</strong> is ready! Now let's set up your team structure and start boosting productivity.</p>
            <div style="background: #e3f2fd; padding: 25px; border-radius: 8px; margin: 25px 0; border-left: 4px solid #2196f3;">
              <h3 style="margin: 0 0 15px 0; color: #1976d2;">Next Steps:</h3>
              <ol style="margin: 0; padding-left: 20px; color: #555;">
                <li style="margin-bottom: 8px;">Add team members to your organization</li>
                <li style="margin-bottom: 8px;">Create your first departments and branches</li>
                <li style="margin-bottom: 8px;">Start managing tasks and projects</li>
              </ol>
            </div>
            <div style="text-align: center; margin: 30px 0;">
              <a href="https://app.albaselrealestate.ae/organization/setup" style="display: inline-block; background: #2196f3; color: white; padding: 15px 30px; text-decoration: none; border-radius: 6px; font-weight: bold; margin-right: 10px;">Set Up Team</a>
              <a href="https://app.albaselrealestate.ae/dashboard" style="display: inline-block; background: #ffffff; color: #2196f3; padding: 15px 30px; text-decoration: none; border-radius: 6px; font-weight: bold; border: 2px solid #2196f3;">Go to Dashboard</a>
            </div>
          </div>
        </div>
      `,
      textContent: 'Welcome to Al Basel Group Suite!\n\nWelcome {{userName}}!\n\nYour organization {{organizationName}} is ready! Set up your team structure at: https://app.albaselrealestate.ae/organization/setup',
      senderType: 'welcome'
    },
    // User Engagement Templates
    'reminder-structure-organization': {
      subject: 'Your Team Structure Awaits - Let\'s Get Organized! 📋',
      htmlContent: `
        <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 8px;">
          <div style="background: linear-gradient(135deg, #ffecd2 0%, #fcb69f 100%); color: #8B4513; padding: 40px 30px; text-align: center; border-radius: 8px 8px 0 0;">
            <h1 style="margin: 0; font-size: 28px; font-weight: bold;">Time to Structure Your Organization!</h1>
            <p style="margin: 15px 0 0 0; font-size: 16px; opacity: 0.9;">Unlock your team's full potential</p>
          </div>
          <div style="padding: 40px 30px;">
            <p style="font-size: 16px; line-height: 1.6; color: #333; margin: 0 0 20px 0;">Hi there!</p>
            <p style="font-size: 16px; line-height: 1.6; color: #333; margin: 0 0 25px 0;">We noticed your organization doesn't have any team members yet. Adding your team is the key to unlocking Al Basel Group's collaborative power!</p>
            <div style="background: #fff3cd; padding: 25px; border-radius: 8px; margin: 25px 0; border-left: 4px solid #ffc107;">
              <h3 style="margin: 0 0 15px 0; color: #856404;">Why add team members?</h3>
              <ul style="margin: 0; padding-left: 20px; color: #664d03;">
                <li style="margin-bottom: 8px;">Assign tasks and track progress</li>
                <li style="margin-bottom: 8px;">Enable team collaboration features</li>
                <li style="margin-bottom: 8px;">Get detailed analytics and insights</li>
                <li style="margin-bottom: 8px;">Boost overall productivity</li>
              </ul>
            </div>
            <div style="text-align: center; margin: 30px 0;">
              <a href="https://app.albaselrealestate.ae/organization/team" style="display: inline-block; background: #ffc107; color: #212529; padding: 15px 30px; text-decoration: none; border-radius: 6px; font-weight: bold;">Add Team Members</a>
            </div>
          </div>
        </div>
      `,
      textContent: 'Time to Structure Your Organization!\n\nHi there!\n\nYour organization needs team members to unlock collaborative features.\n\nAdd team members: https://app.albaselrealestate.ae/organization/team',
      senderType: 'support'
    },
    'reminder-create-tasks': {
      subject: 'Ready to Create Your First Tasks? Let\'s Get Started! ✅',
      htmlContent: `
        <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 8px;">
          <div style="background: linear-gradient(135deg, #a8edea 0%, #fed6e3 100%); color: #2d5a27; padding: 40px 30px; text-align: center; border-radius: 8px 8px 0 0;">
            <h1 style="margin: 0; font-size: 28px; font-weight: bold;">Let's Create Your First Tasks!</h1>
            <p style="margin: 15px 0 0 0; font-size: 16px; opacity: 0.9;">Turn ideas into actionable tasks</p>
          </div>
          <div style="padding: 40px 30px;">
            <p style="font-size: 16px; line-height: 1.6; color: #333; margin: 0 0 20px 0;">Hi {{userName}}!</p>
            <p style="font-size: 16px; line-height: 1.6; color: #333; margin: 0 0 25px 0;">Your organization is set up, but you haven't created any tasks yet. Tasks are the foundation of effective team management and productivity tracking.</p>
            <div style="background: #d4edda; padding: 25px; border-radius: 8px; margin: 25px 0; border-left: 4px solid #28a745;">
              <h3 style="margin: 0 0 15px 0; color: #155724;">Task Management Benefits:</h3>
              <ul style="margin: 0; padding-left: 20px; color: #155724;">
                <li style="margin-bottom: 8px;">Clear accountability and deadlines</li>
                <li style="margin-bottom: 8px;">Real-time progress tracking</li>
                <li style="margin-bottom: 8px;">Performance analytics and insights</li>
                <li style="margin-bottom: 8px;">Improved team coordination</li>
              </ul>
            </div>
            <div style="text-align: center; margin: 30px 0;">
              <a href="https://app.albaselrealestate.ae/tasks/create" style="display: inline-block; background: #28a745; color: white; padding: 15px 30px; text-decoration: none; border-radius: 6px; font-weight: bold;">Create First Task</a>
            </div>
          </div>
        </div>
      `,
      textContent: 'Let\'s Create Your First Tasks!\n\nHi {{userName}}!\n\nYour organization needs tasks for effective management.\n\nCreate tasks: https://app.albaselrealestate.ae/tasks/create',
      senderType: 'support'
    },
    // Subscription & Upgrade Templates
    'upgrade-reminder-free': {
      subject: 'Unlock Premium Features - Upgrade to Pro Today! 🚀',
      htmlContent: `
        <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 8px;">
          <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 40px 30px; text-align: center; border-radius: 8px 8px 0 0;">
            <h1 style="margin: 0; font-size: 28px; font-weight: bold;">Ready for More Power?</h1>
            <p style="margin: 15px 0 0 0; font-size: 16px; opacity: 0.9;">Upgrade to Pro and supercharge your team</p>
          </div>
          <div style="padding: 40px 30px;">
            <p style="font-size: 16px; line-height: 1.6; color: #333; margin: 0 0 20px 0;">Hi {{userName}}!</p>
            <p style="font-size: 16px; line-height: 1.6; color: #333; margin: 0 0 25px 0;">You've been making great use of Al Basel Group Suite! Ready to unlock advanced features and scale your team's productivity?</p>
            <div style="background: #e8f4fd; padding: 25px; border-radius: 8px; margin: 25px 0; border: 2px solid #2196f3;">
              <h3 style="margin: 0 0 20px 0; color: #1976d2; text-align: center;">Pro Features Include:</h3>
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px;">
                <div>
                  <ul style="margin: 0; padding-left: 20px; color: #1565c0;">
                    <li style="margin-bottom: 8px;">Up to 25 team members</li>
                    <li style="margin-bottom: 8px;">Advanced analytics dashboard</li>
                    <li style="margin-bottom: 8px;">Smart task suggestions</li>
                  </ul>
                </div>
                <div>
                  <ul style="margin: 0; padding-left: 20px; color: #1565c0;">
                    <li style="margin-bottom: 8px;">Gamification features</li>
                    <li style="margin-bottom: 8px;">Priority support</li>
                    <li style="margin-bottom: 8px;">Custom reporting</li>
                  </ul>
                </div>
              </div>
            </div>
            <div style="background: #fff8e1; padding: 20px; border-radius: 8px; text-align: center; margin: 25px 0;">
              <p style="margin: 0; font-size: 18px; color: #f57c00; font-weight: bold;">Special Offer: 20% off your first year!</p>
            </div>
            <div style="text-align: center; margin: 30px 0;">
              <a href="https://app.albaselrealestate.ae/upgrade?promo=FIRST20" style="display: inline-block; background: #2196f3; color: white; padding: 18px 40px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 16px;">Upgrade to Pro Now</a>
            </div>
          </div>
        </div>
      `,
      textContent: 'Ready for More Power?\n\nHi {{userName}}!\n\nUpgrade to Pro and unlock advanced features for your team.\n\nSpecial offer: 20% off your first year!\n\nUpgrade now: https://app.albaselrealestate.ae/upgrade?promo=FIRST20',
      senderType: 'billing'
    },
    // Task & Deadline Templates
    'deadline-reminder-urgent': {
      subject: 'Urgent: Tasks Due Soon - Action Required! ⏰',
      htmlContent: `
        <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 8px;">
          <div style="background: linear-gradient(135deg, #ff9a9e 0%, #fecfef 100%); color: #8b0000; padding: 40px 30px; text-align: center; border-radius: 8px 8px 0 0;">
            <h1 style="margin: 0; font-size: 28px; font-weight: bold;">Urgent Tasks Approaching Deadline!</h1>
            <p style="margin: 15px 0 0 0; font-size: 16px; opacity: 0.9;">Time to take action</p>
          </div>
          <div style="padding: 40px 30px;">
            <p style="font-size: 16px; line-height: 1.6; color: #333; margin: 0 0 20px 0;">Hi {{userName}}!</p>
            <p style="font-size: 16px; line-height: 1.6; color: #333; margin: 0 0 25px 0;">You have tasks with approaching deadlines that need your immediate attention. Don't let important work slip through the cracks!</p>
            <div style="background: #fff5f5; padding: 25px; border-radius: 8px; margin: 25px 0; border-left: 4px solid #ef4444;">
              <h3 style="margin: 0 0 15px 0; color: #dc2626;">Time Management Tips:</h3>
              <ul style="margin: 0; padding-left: 20px; color: #b91c1c;">
                <li style="margin-bottom: 8px;">Prioritize tasks by deadline and importance</li>
                <li style="margin-bottom: 8px;">Break large tasks into smaller milestones</li>
                <li style="margin-bottom: 8px;">Communicate early if you need support</li>
                <li style="margin-bottom: 8px;">Update task status regularly</li>
              </ul>
            </div>
            <div style="text-align: center; margin: 30px 0;">
              <a href="https://app.albaselrealestate.ae/tasks?filter=urgent" style="display: inline-block; background: #ef4444; color: white; padding: 15px 30px; text-decoration: none; border-radius: 6px; font-weight: bold;">View Urgent Tasks</a>
            </div>
          </div>
        </div>
      `,
      textContent: 'Urgent Tasks Approaching Deadline!\n\nHi {{userName}}!\n\nYou have tasks with approaching deadlines that need immediate attention.\n\nView urgent tasks: https://app.albaselrealestate.ae/tasks?filter=urgent',
      senderType: 'support'
    },
    'inactive-user-reminder': {
      subject: 'We Miss You! Come Back and Boost Your Productivity 📈',
      htmlContent: `
        <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 8px;">
          <div style="background: linear-gradient(135deg, #a8edea 0%, #fed6e3 100%); color: #2d5a27; padding: 40px 30px; text-align: center; border-radius: 8px 8px 0 0;">
            <h1 style="margin: 0; font-size: 28px; font-weight: bold;">We Miss You!</h1>
            <p style="margin: 15px 0 0 0; font-size: 16px; opacity: 0.9;">Your team is waiting for you</p>
          </div>
          <div style="padding: 40px 30px;">
            <p style="font-size: 16px; line-height: 1.6; color: #333; margin: 0 0 20px 0;">Hi {{userName}}!</p>
            <p style="font-size: 16px; line-height: 1.6; color: #333; margin: 0 0 25px 0;">We noticed you haven't logged into Al Basel Group Suite recently. Your team misses your contributions, and there might be important updates waiting for you!</p>
            <div style="background: #e8f5e8; padding: 25px; border-radius: 8px; margin: 25px 0; border-left: 4px solid #22c55e;">
              <h3 style="margin: 0 0 15px 0; color: #16a34a;">What's New:</h3>
              <ul style="margin: 0; padding-left: 20px; color: #15803d;">
                <li style="margin-bottom: 8px;">New tasks might be assigned to you</li>
                <li style="margin-bottom: 8px;">Team updates and messages</li>
                <li style="margin-bottom: 8px;">Performance insights and achievements</li>
                <li style="margin-bottom: 8px;">Improved features and tools</li>
              </ul>
            </div>
            <div style="text-align: center; margin: 30px 0;">
              <a href="https://app.albaselrealestate.ae/dashboard" style="display: inline-block; background: #22c55e; color: white; padding: 15px 30px; text-decoration: none; border-radius: 6px; font-weight: bold;">Welcome Back</a>
            </div>
          </div>
        </div>
      `,
      textContent: 'We Miss You!\n\nHi {{userName}}!\n\nYour team misses your contributions! Log in to see what\'s new.\n\nWelcome back: https://app.albaselrealestate.ae/dashboard',
      senderType: 'support'
    },
    // Feature Announcement Template
    'feature-announcement-burnout': {
      subject: 'New Feature: AI-Powered Burnout Prevention System! 🧠✨',
      htmlContent: `
        <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 8px;">
          <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 40px 30px; text-align: center; border-radius: 8px 8px 0 0;">
            <h1 style="margin: 0; font-size: 28px; font-weight: bold;">Revolutionary New Feature!</h1>
            <p style="margin: 15px 0 0 0; font-size: 16px; opacity: 0.9;">AI-Powered Burnout Prevention Intelligence</p>
          </div>
          <div style="padding: 40px 30px;">
            <p style="font-size: 16px; line-height: 1.6; color: #333; margin: 0 0 20px 0;">Hi {{userName}}!</p>
            <p style="font-size: 16px; line-height: 1.6; color: #333; margin: 0 0 25px 0;">We're excited to announce our latest breakthrough: an AI-powered system that predicts and prevents employee burnout 2-4 weeks before it occurs!</p>
            <div style="background: #f0f9ff; padding: 25px; border-radius: 8px; margin: 25px 0; border: 2px solid #0ea5e9;">
              <h3 style="margin: 0 0 20px 0; color: #0369a1; text-align: center;">What's New:</h3>
              <ul style="margin: 0; padding-left: 20px; color: #0c4a6e;">
                <li style="margin-bottom: 10px;"><strong>Smart Stress Detection:</strong> AI analyzes work patterns and task loads</li>
                <li style="margin-bottom: 10px;"><strong>Early Warning System:</strong> Get alerts weeks before burnout occurs</li>
                <li style="margin-bottom: 10px;"><strong>Wellness Dashboard:</strong> Real-time burnout risk assessment</li>
                <li style="margin-bottom: 10px;"><strong>Actionable Insights:</strong> Personalized recommendations for better work-life balance</li>
              </ul>
            </div>
            <div style="background: #fefce8; padding: 20px; border-radius: 8px; text-align: center; margin: 25px 0;">
              <p style="margin: 0; font-size: 16px; color: #ca8a04; font-weight: bold;">Available now in your wellness dashboard!</p>
            </div>
            <div style="text-align: center; margin: 30px 0;">
              <a href="https://app.albaselrealestate.ae/wellness/burnout-prevention" style="display: inline-block; background: #0ea5e9; color: white; padding: 18px 40px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 16px;">Explore Burnout Prevention</a>
            </div>
          </div>
        </div>
      `,
      textContent: 'Revolutionary New Feature!\n\nHi {{userName}}!\n\nWe\'ve launched AI-Powered Burnout Prevention Intelligence that predicts burnout 2-4 weeks in advance!\n\nExplore now: https://app.albaselrealestate.ae/wellness/burnout-prevention',
      senderType: 'updates'
    }
  };

  // Handle template selection
  const handleTemplateSelect = (templateType: string) => {
    const template = comprehensiveTemplates[templateType as keyof typeof comprehensiveTemplates];
    if (template) {
      setCustomTemplate(template);
      setIsEditing(true);
    } else {
      // Handle quick templates for backwards compatibility
      const quickTemplates: { [key: string]: any } = {
        welcome_developer: comprehensiveTemplates['welcome-new-developer'],
        welcome_organization: comprehensiveTemplates['welcome-new-organization'],
        survey_feedback: comprehensiveTemplates['feature-announcement-burnout']
      };
      
      const quickTemplate = quickTemplates[templateType];
      if (quickTemplate) {
        setCustomTemplate(quickTemplate);
        setIsEditing(true);
      }
    }
  };

  // Handle sending campaign
  const handleSendCampaign = () => {
    if (selectedUsers.length === 0) {
      toast.error("No Recipients Selected: Please select at least one recipient before sending.");
      return;
    }

    if (!customTemplate.subject || !customTemplate.htmlContent) {
      toast.error("Incomplete Template: Please fill in the subject and content before sending.");
      return;
    }

    // Convert selected user IDs to email addresses
    const recipientEmails = selectedUsers.map(userId => {
      const user = filteredUsers.find(u => u.id === userId);
      return user ? user.email : userId; // Fallback to userId if not found
    }).filter(email => email); // Remove any empty values

    sendCampaign.mutate({
      recipients: recipientEmails,
      subject: customTemplate.subject,
      htmlContent: customTemplate.htmlContent,
      textContent: customTemplate.textContent,
      senderType: customTemplate.senderType
    });
  };

  // Rich text editor functions
  const insertText = (text: string) => {
    const textarea = document.getElementById('htmlContent') as HTMLTextAreaElement;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const currentText = customTemplate.htmlContent;
    const newText = currentText.substring(0, start) + text + currentText.substring(end);
    setCustomTemplate({ ...customTemplate, htmlContent: newText });
  };

  const formatText = (tag: string) => {
    const selectedText = window.getSelection()?.toString() || 'Selected text';
    insertText(`<${tag}>${selectedText}</${tag}>`);
  };



  return (
    <div className="max-w-7xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white">Email Campaign Manager</h1>
          <p className="text-gray-400">Create and send targeted email campaigns to users and organizations</p>
        </div>
        <div className="flex items-center space-x-2">
          <Badge variant="outline" className="flex items-center gap-2">
            <Users className="w-4 h-4" />
            {filteredUsers.length} recipients
          </Badge>
          {selectedUsers.length > 0 && (
            <Badge variant="default" className="flex items-center gap-2">
              <CheckSquare className="w-4 h-4" />
              {selectedUsers.length} selected
            </Badge>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Filters and User Selection */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Filter className="w-5 h-5" />
              Filters & Recipients
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Search */}
            <div>
              <Label htmlFor="search">Search Users</Label>
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
                <Input
                  id="search"
                  placeholder="Search by name or email..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>

            {/* Quick User Segments */}
            <div>
              <Label className="text-base font-semibold mb-3 block">Quick Segments</Label>
              <div className="grid gap-2">
                {userSegments.map((segment) => {
                  const IconComponent = segment.icon;
                  return (
                    <div
                      key={segment.id}
                      className={`p-3 border rounded-lg cursor-pointer transition-all hover:shadow-md ${segment.color}`}
                      onClick={() => selectUserSegment(segment.id)}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <IconComponent className="w-4 h-4" />
                          <span className="font-medium text-sm">{segment.name}</span>
                        </div>
                        <span className="text-sm font-bold">{segment.count}</span>
                      </div>
                      <p className="text-xs mt-1 opacity-75">{segment.description}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Divider */}
            <div className="border-t pt-4 mt-6">
              <Label className="text-base font-semibold">Advanced Filters</Label>
            </div>

            {/* User Types Filter */}
            <div>
              <Label>User Types</Label>
              <div className="grid grid-cols-2 gap-2 mt-2">
                {userTypes.map((type) => (
                  <div key={type.value} className="flex items-center space-x-2">
                    <Checkbox
                      id={type.value}
                      checked={filters.userTypes.includes(type.value)}
                      onCheckedChange={(checked) => {
                        if (checked) {
                          setFilters(prev => ({
                            ...prev,
                            userTypes: [...prev.userTypes, type.value]
                          }));
                        } else {
                          setFilters(prev => ({
                            ...prev,
                            userTypes: prev.userTypes.filter(t => t !== type.value)
                          }));
                        }
                      }}
                    />
                    <Label htmlFor={type.value} className="text-sm">
                      {type.label}
                    </Label>
                  </div>
                ))}
              </div>
            </div>

            {/* Status Filter */}
            <div>
              <Label>Status</Label>
              <Select value={filters.isActive === null ? 'all' : filters.isActive ? 'active' : 'inactive'} onValueChange={(value) => {
                setFilters(prev => ({
                  ...prev,
                  isActive: value === 'all' ? null : value === 'active'
                }));
              }}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Users</SelectItem>
                  <SelectItem value="active">Active Only</SelectItem>
                  <SelectItem value="inactive">Inactive Only</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Date Range Filter */}
            <div>
              <Label>Registration Date Range</Label>
              <div className="grid grid-cols-2 gap-2 mt-2">
                <Input
                  type="date"
                  value={filters.dateRange.from}
                  onChange={(e) => setFilters(prev => ({
                    ...prev,
                    dateRange: { ...prev.dateRange, from: e.target.value }
                  }))}
                />
                <Input
                  type="date"
                  value={filters.dateRange.to}
                  onChange={(e) => setFilters(prev => ({
                    ...prev,
                    dateRange: { ...prev.dateRange, to: e.target.value }
                  }))}
                />
              </div>
            </div>

            {/* Clear Filters */}
            <Button 
              variant="outline" 
              onClick={() => setFilters(defaultFilters)}
              className="w-full"
            >
              Clear Filters
            </Button>

            {/* User List */}
            <div className="mt-4">
              <div className="flex items-center justify-between mb-2">
                <Label>Select Recipients</Label>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    if (selectedUsers.length === filteredUsers.length) {
                      setSelectedUsers([]);
                    } else {
                      setSelectedUsers(filteredUsers.map(u => u.id));
                    }
                  }}
                >
                  {selectedUsers.length === filteredUsers.length ? 'Deselect All' : 'Select All'}
                </Button>
              </div>

              <div className="max-h-96 overflow-y-auto space-y-2">
                {filteredUsers.map((user) => (
                  <div
                    key={user.id}
                    className={`p-3 border rounded-lg cursor-pointer transition-colors ${
                      selectedUsers.includes(user.id) 
                        ? 'border-blue-500 bg-blue-900/20' 
                        : 'border-gray-700 hover:border-gray-300'
                    }`}
                    onClick={() => {
                      if (selectedUsers.includes(user.id)) {
                        setSelectedUsers(prev => prev.filter(id => id !== user.id));
                      } else {
                        setSelectedUsers(prev => [...prev, user.id]);
                      }
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-sm">{user.name}</p>
                        <p className="text-xs text-gray-500">{user.email}</p>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Badge variant="secondary" className="text-xs">
                          {user.role}
                        </Badge>
                        {selectedUsers.includes(user.id) && (
                          <CheckSquare className="w-4 h-4 text-blue-600" />
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Template Selection and Editor */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Edit3 className="w-5 h-5" />
              Email Template Editor
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Comprehensive Template Categories */}
            <div>
              <Label className="text-base font-semibold">Professional Email Templates</Label>
              <div className="mt-3 grid gap-3 max-h-80 overflow-y-auto">
                {templateCategories.map((category) => {
                  const IconComponent = category.icon;
                  return (
                    <div key={category.id} className="space-y-2">
                      <div className="flex items-center gap-2 text-sm font-medium text-gray-300">
                        <IconComponent className={`w-4 h-4 ${category.color}`} />
                        {category.name}
                      </div>
                      <div className="pl-6 space-y-1">
                        {category.id === 'welcome' && (
                          <div className="space-y-1">
                            <Button
                              size="sm"
                              variant="outline"
                              className="w-full justify-start text-xs h-8"
                              onClick={() => handleTemplateSelect('welcome-new-developer')}
                            >
                              🚀 Developer Platform Welcome
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="w-full justify-start text-xs h-8"
                              onClick={() => handleTemplateSelect('welcome-new-organization')}
                            >
                              👥 Organization Setup Welcome
                            </Button>
                          </div>
                        )}
                        {category.id === 'engagement' && (
                          <div className="space-y-1">
                            <Button
                              size="sm"
                              variant="outline"
                              className="w-full justify-start text-xs h-8"
                              onClick={() => handleTemplateSelect('reminder-structure-organization')}
                            >
                              📋 Add Team Members Reminder
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="w-full justify-start text-xs h-8"
                              onClick={() => handleTemplateSelect('inactive-user-reminder')}
                            >
                              📈 Re-engage Inactive Users
                            </Button>
                          </div>
                        )}
                        {category.id === 'organization' && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="w-full justify-start text-xs h-8"
                            onClick={() => handleTemplateSelect('reminder-create-tasks')}
                          >
                            ✅ Create First Tasks Reminder
                          </Button>
                        )}
                        {category.id === 'task-management' && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="w-full justify-start text-xs h-8"
                            onClick={() => handleTemplateSelect('deadline-reminder-urgent')}
                          >
                            ⏰ Urgent Deadline Alert
                          </Button>
                        )}
                        {category.id === 'subscription' && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="w-full justify-start text-xs h-8"
                            onClick={() => handleTemplateSelect('upgrade-reminder-free')}
                          >
                            🚀 Pro Plan Upgrade Reminder
                          </Button>
                        )}
                        {category.id === 'feature-announcement' && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="w-full justify-start text-xs h-8"
                            onClick={() => handleTemplateSelect('feature-announcement-burnout')}
                          >
                            🧠 Burnout Prevention Feature Launch
                          </Button>
                        )}
                        {category.id === 'support' && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="w-full justify-start text-xs h-8"
                            onClick={() => handleTemplateSelect('welcome-new-developer')}
                          >
                            🔧 Technical Support Template
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Sender Identity */}
            <div>
              <Label>Sender Identity</Label>
              <Select value={customTemplate.senderType} onValueChange={(value) => {
                setCustomTemplate(prev => ({ ...prev, senderType: value }));
              }}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {senderTypes.map((sender) => {
                    const Icon = sender.icon;
                    return (
                      <SelectItem key={sender.value} value={sender.value}>
                        <div className="flex items-center gap-2">
                          <Icon className="w-4 h-4" />
                          {sender.label}
                        </div>
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>

            {/* Subject Line */}
            <div>
              <Label htmlFor="subject">Subject Line</Label>
              <Input
                id="subject"
                value={customTemplate.subject}
                onChange={(e) => setCustomTemplate(prev => ({ ...prev, subject: e.target.value }))}
                placeholder="Enter email subject..."
              />
            </div>

            {/* Rich Email Content Editor */}
            <div>
              <Label>Email Content</Label>
              <GmailLikeEditor
                value={customTemplate.htmlContent}
                onChange={(html) => setCustomTemplate(prev => ({ ...prev, htmlContent: html }))}
                placeholder="Compose your email content... You can paste images directly or click the image icon to upload."
                className="mt-2"
              />
            </div>

            {/* Text Content */}
            <div>
              <Label htmlFor="textContent">Text Content (fallback)</Label>
              <Textarea
                id="textContent"
                value={customTemplate.textContent}
                onChange={(e) => setCustomTemplate(prev => ({ ...prev, textContent: e.target.value }))}
                placeholder="Enter plain text content..."
                rows={6}
              />
            </div>

            {/* Actions */}
            <div className="flex justify-between items-center pt-4">
              <div className="flex items-center space-x-2">
                <Button
                  variant="outline"
                  onClick={() => setPreviewMode(!previewMode)}
                >
                  <Eye className="w-4 h-4 mr-2" />
                  {previewMode ? 'Edit' : 'Preview'}
                </Button>
              </div>
              <Button
                onClick={handleSendCampaign}
                disabled={selectedUsers.length === 0 || !customTemplate.subject || sendCampaign.isPending}
                className="flex items-center gap-2"
              >
                <Send className="w-4 h-4" />
                {sendCampaign.isPending ? 'Sending...' : `Send to ${selectedUsers.length} Recipients`}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Preview Modal */}
      {previewMode && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Eye className="w-5 h-5" />
              Email Preview
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="bg-gray-900 p-4 rounded-lg">
              <div className="bg-zinc-800 dark:bg-zinc-800 p-4 rounded border border-zinc-700">
                <div className="border-b pb-2 mb-4">
                  <p className="text-sm text-gray-400">
                    From: {senderTypes.find(s => s.value === customTemplate.senderType)?.label || 'Al Basel Group Suite'}
                  </p>
                  <p className="text-sm text-gray-400">
                    Subject: {customTemplate.subject || 'No Subject'}
                  </p>
                </div>
                <div 
                  className="prose prose-sm max-w-none dark:prose-invert"
                  dangerouslySetInnerHTML={{ __html: customTemplate.htmlContent }}
                />
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Subscription Email Automation Section */}
      <div className="mt-8 border-t pt-8">
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-white mb-2">
            Subscription Email Automation
          </h2>
          <p className="text-gray-300">
            Manually trigger subscription-related email campaigns using your existing Mailgun integration
          </p>
        </div>

        {/* Email Automation Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          {/* Daily Upgrade Reminders */}
          <Card className="border-blue-200 bg-blue-50/50 dark:bg-blue-900/20">
            <CardContent className="p-6 text-center">
              <div className="w-12 h-12 bg-blue-800 rounded-lg flex items-center justify-center mx-auto mb-4">
                <Zap className="w-6 h-6 text-blue-600 dark:text-blue-400" />
              </div>
              <h3 className="font-semibold text-white mb-2">Daily Upgrade Reminders</h3>
              <p className="text-sm text-gray-400 mb-4">
                Send upgrade prompts to all free plan users
              </p>
              <Button 
                className="w-full bg-blue-600 hover:bg-blue-700"
                onClick={() => handleTriggerEmail('upgrade-reminders')}
              >
                <Send className="w-4 h-4 mr-2" />
                Send Now
              </Button>
            </CardContent>
          </Card>

          {/* Expiration Warnings */}
          <Card className="border-yellow-200 bg-yellow-50/50 dark:bg-yellow-900/20">
            <CardContent className="p-6 text-center">
              <div className="w-12 h-12 bg-yellow-800 rounded-lg flex items-center justify-center mx-auto mb-4">
                <AlertTriangle className="w-6 h-6 text-yellow-600 dark:text-yellow-400" />
              </div>
              <h3 className="font-semibold text-white mb-2">Expiration Warnings</h3>
              <p className="text-sm text-gray-400 mb-4">
                Notify users with subscriptions expiring within 7 days
              </p>
              <Button 
                className="w-full bg-yellow-600 hover:bg-yellow-700"
                onClick={() => handleTriggerEmail('expiration-warnings')}
              >
                <AlertTriangle className="w-4 h-4 mr-2" />
                Send Now
              </Button>
            </CardContent>
          </Card>

          {/* Renewal Reminders */}
          <Card className="border-green-200 bg-green-50/50 dark:bg-green-900/20">
            <CardContent className="p-6 text-center">
              <div className="w-12 h-12 bg-green-800 rounded-lg flex items-center justify-center mx-auto mb-4">
                <RefreshCw className="w-6 h-6 text-green-600 dark:text-green-400" />
              </div>
              <h3 className="font-semibold text-white mb-2">Renewal Reminders</h3>
              <p className="text-sm text-gray-400 mb-4">
                Send renewal prompts to expired subscriptions
              </p>
              <Button 
                className="w-full bg-green-600 hover:bg-green-700"
                onClick={() => handleTriggerEmail('renewal-reminders')}
              >
                <RefreshCw className="w-4 h-4 mr-2" />
                Send Now
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Automated Schedule Information */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="w-5 h-5" />
              Automated Schedule
            </CardTitle>
            <p className="text-sm text-gray-400">
              Email automation runs automatically on the following schedule
            </p>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex justify-between items-center py-2 border-b">
                <span className="font-medium">Daily Upgrade Reminders</span>
                <span className="text-sm text-gray-500">Every day at 9:00 AM</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b">
                <span className="font-medium">Expiration Warnings</span>
                <span className="text-sm text-gray-500">Every Monday at 10:00 AM</span>
              </div>
              <div className="flex justify-between items-center py-2">
                <span className="font-medium">Renewal Reminders</span>
                <span className="text-sm text-gray-500">1st of each month at 11:00 AM</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

    </div>
  );
}
