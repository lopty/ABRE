import React, { useState, useMemo } from 'react';
import { useApi, apiCall } from '../hooks/useApi';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';
import { 
  Download, 
  FileText, 
  BarChart3, 
  Users, 
  Calendar, 
  User, 
  TrendingUp, 
  Award, 
  Search, 
  Filter, 
  Check, 
  X, 
  ChevronRight, 
  ChevronDown,
  DollarSign,
  AlertTriangle,
  Building2,
  Handshake,
} from 'lucide-react';
import { generatePerformanceReport, generateCollectiveReport, generateCRMReport, generateCRMCollectiveReport } from '../utils/pdfGenerator';
import { CSVLink } from 'react-csv';
import { DEAL_STAGE_LABELS } from '@shared/schema';

const Reports: React.FC = () => {
  const { user, token } = useAuth();
  const [dateRange, setDateRange] = useState('30');
  const [reportType, setReportType] = useState('performance');
  const [selectedBranch, setSelectedBranch] = useState('');
  const [selectedDepartment, setSelectedDepartment] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [selectedClients, setSelectedClients] = useState<string[]>([]);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  
  const { data: tasks } = useApi('/api/tasks');
  const { data: users } = useApi('/api/users');
  const { data: branches } = useApi('/api/branches');
  const { data: departments } = useApi('/api/departments');
  const { data: organization } = useApi('/api/organization');
  const { data: crmClients } = useApi('/api/crm/clients');

  const getFilteredUsers = () => {
    if (!users) return [];
    let filteredUsers = users;
    filteredUsers = filteredUsers.filter((u: any) => u.id !== user?.id);
    if (selectedBranch) {
      filteredUsers = filteredUsers.filter((u: any) => u.branchId === selectedBranch);
    }
    if (selectedDepartment) {
      filteredUsers = filteredUsers.filter((u: any) => u.departmentId === selectedDepartment);
    }
    if (searchTerm) {
      filteredUsers = filteredUsers.filter((u: any) => 
        u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        u.email.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }
    return filteredUsers;
  };

  const generatePerformanceData = () => {
    if (!tasks || !users) return [];
    const filteredUsers = getFilteredUsers();
    return filteredUsers.map((user: any) => {
      const userTasks = tasks.filter((task: any) => task.assigneeId === user.id);
      const completedTasks = userTasks.filter((task: any) => task.status === 'Completed');
      const totalRating = completedTasks.reduce((sum: number, task: any) => sum + (task.rating || 0), 0);
      const maxRating = completedTasks.length * 5;
      const performance = maxRating > 0 ? Math.round((totalRating / maxRating) * 100) : 0;
      const salesRevenue = userTasks
        .filter((task: any) => task.type === 'Sales' && task.salesApproved && parseFloat(task.salesApproved) > 0 && task.approvedAt)
        .reduce((sum: number, task: any) => sum + parseFloat(task.salesApproved), 0);
      return {
        id: user.id, name: user.name, email: user.email, role: user.role,
        branchId: user.branchId, departmentId: user.departmentId,
        performance, completedTasks: completedTasks.length, totalTasks: userTasks.length,
        salesRevenue, averageRating: completedTasks.length > 0 ? totalRating / completedTasks.length : 0,
        tasks: userTasks
      };
    }).sort((a, b) => b.performance - a.performance);
  };

  const generateCRMData = () => {
    if (!crmClients || !users) return [];
    const filteredUsers = getFilteredUsers();
    return filteredUsers.map((user: any) => {
      const userClients = crmClients.filter((client: any) => client.assignedUserId === user.id);
      const totalLeads = userClients.length;
      const activeClients = userClients.filter((client: any) => client.status === 'Active').length;
      const leadClients = userClients.filter((client: any) => client.status === 'Lead').length;
      const prospectClients = userClients.filter((client: any) => client.status === 'Prospect').length;
      const totalDealValue = userClients.reduce((sum: number, client: any) => sum + (client.dealValue || 0), 0);
      const avgDealValue = totalLeads > 0 ? totalDealValue / totalLeads : 0;
      const conversionRate = totalLeads > 0 ? Math.round((activeClients / totalLeads) * 100) : 0;
      return {
        id: user.id, name: user.name, email: user.email, role: user.role,
        branchId: user.branchId, departmentId: user.departmentId,
        totalLeads, activeClients, leadClients, prospectClients,
        totalDealValue, avgDealValue, conversionRate, clients: userClients
      };
    }).sort((a, b) => b.totalDealValue - a.totalDealValue);
  };

  const exportCRMCSV = () => {
    const crmData = generateCRMData();
    const selectedCRMData = selectedClients.length > 0 
      ? crmData.filter(user => selectedClients.includes(user.id))
      : crmData;
    let csvContent = 'Team Member,Role,Lead Name,Company,Status,Date Assigned,Reachouts,Deal Value,Lead Source,Sales Stage\n';
    selectedCRMData.forEach(user => {
      if (user.clients && user.clients.length > 0) {
        user.clients.forEach((client: any) => {
          csvContent += `"${user.name}","${user.role}","${client.name || 'N/A'}","${client.company || 'N/A'}","${client.status || 'N/A'}","${client.createdAt ? new Date(client.createdAt).toLocaleDateString() : 'N/A'}","${client.reachouts || 0}","AED ${client.dealValue || 0}","${client.leadSource || 'N/A'}","${client.salesStage || 'N/A'}"\n`;
        });
      } else {
        csvContent += `"${user.name}","${user.role}","No leads assigned","","","","0","AED 0","",""\n`;
      }
    });
    return csvContent;
  };

  const exportSelectedClientsPDF = async () => {
    try {
      const crmData = generateCRMData();
      const selectedData = selectedClients.length > 0 
        ? crmData.filter(user => selectedClients.includes(user.id))
        : crmData;
      let organizationBranding;
      try {
        const brandingResponse = await apiCall('/api/organization/branding', { token: token! });
        organizationBranding = {
          name: brandingResponse?.name || organization?.name || 'Al Basel Group',
          logoData: brandingResponse?.logoData || null,
          primaryColor: brandingResponse?.primaryColor || '#8ab4f8',
          email: organization?.email || null
        };
      } catch (brandingError) {
        organizationBranding = {
          name: organization?.name || 'Al Basel Group', logoData: null,
          primaryColor: '#8ab4f8', email: organization?.email || null
        };
      }
      const totalTeamMembers = selectedData.length;
      const totalLeads = selectedData.reduce((sum, user) => sum + user.totalLeads, 0);
      const totalDealValue = selectedData.reduce((sum, user) => sum + user.totalDealValue, 0);
      const totalActiveClients = selectedData.reduce((sum, user) => sum + user.activeClients, 0);
      const totalLeadClients = selectedData.reduce((sum, user) => sum + user.leadClients, 0);
      const totalProspectClients = selectedData.reduce((sum, user) => sum + user.prospectClients, 0);
      const avgConversionRate = selectedData.length > 0 ? selectedData.reduce((sum, user) => sum + user.conversionRate, 0) / selectedData.length : 0;
      const crmReportData = {
        totalTeamMembers, totalLeads, totalActiveClients, totalLeadClients, totalProspectClients,
        avgConversionRate: Math.round(avgConversionRate), totalDealValue,
        avgDealValue: selectedData.length > 0 ? totalDealValue / selectedData.length : 0,
        topConversionRate: selectedData.length > 0 ? Math.max(...selectedData.map(u => u.conversionRate)) : 0,
        topPerformers: selectedData.sort((a, b) => b.totalDealValue - a.totalDealValue).slice(0, 10).map((performer) => ({
          name: performer.name, role: performer.role, totalLeads: performer.totalLeads,
          conversionRate: performer.conversionRate, totalDealValue: performer.totalDealValue
        })),
        teamMembers: selectedData.map(userData => ({
          name: userData.name, role: userData.role, totalLeads: userData.totalLeads,
          activeClients: userData.activeClients, conversionRate: userData.conversionRate,
          totalDealValue: userData.totalDealValue
        }))
      };
      const doc = await generateCRMCollectiveReport(crmReportData, organizationBranding);
      const filename = `${organizationBranding.name.toLowerCase().replace(/\s+/g, '-')}-crm-team-report.pdf`;
      doc.save(filename);
    } catch (error) {
      console.error('Error generating CRM PDF:', error);
      toast.error('Failed to generate CRM PDF report');
    }
  };

  const exportUserPDF = async (userData: any) => {
    try {
      let organizationBranding;
      try {
        const brandingResponse = await apiCall('/api/organization/branding', { token: token! });
        organizationBranding = {
          name: brandingResponse?.name || organization?.name || 'Al Basel Group',
          logoData: brandingResponse?.logoData || null,
          primaryColor: brandingResponse?.primaryColor || '#8ab4f8',
          email: organization?.email || null
        };
      } catch (brandingError) {
        organizationBranding = {
          name: organization?.name || 'Al Basel Group', logoData: null,
          primaryColor: '#8ab4f8', email: organization?.email || null
        };
      }
      if (reportType === 'crm') {
        const crmReportData = {
          employeeName: userData.name, employeeRole: userData.role, employeeEmail: userData.email,
          totalLeads: userData.totalLeads, activeClients: userData.activeClients,
          leadClients: userData.leadClients, prospectClients: userData.prospectClients,
          conversionRate: userData.conversionRate, totalDealValue: userData.totalDealValue,
          avgDealValue: userData.avgDealValue,
          departmentInfo: userData.departmentId ? { departmentName: departments?.find((d: any) => d.id === userData.departmentId)?.name || 'Unknown' } : null,
          branchInfo: userData.branchId ? { branchName: branches?.find((b: any) => b.id === userData.branchId)?.name || 'Unknown' } : null,
          leadsByStatus: { 'Active': userData.activeClients, 'Lead': userData.leadClients, 'Prospect': userData.prospectClients },
          leads: userData.clients?.map((client: any) => ({
            name: client.name, company: client.company, status: client.status,
            assignedDate: client.createdAt, reachouts: client.reachouts || 0,
            dealValue: client.dealValue || 0, leadSource: client.leadSource || null,
            salesStage: client.salesStage || null
          })) || []
        };
        const doc = await generateCRMReport(crmReportData, organizationBranding);
        doc.save(`${organizationBranding.name.toLowerCase().replace(/\s+/g, '-')}-${userData.name.replace(/\s+/g, '-')}-crm-report.pdf`);
        return;
      }
      const performanceData = {
        employeeName: userData.name, employeeEmail: userData.email, employeeRole: userData.role,
        reportDate: new Date().toLocaleDateString(), period: { startDate: '', endDate: '' },
        metrics: {
          performanceScore: userData.performance, completedTasks: userData.completedTasks,
          totalTasks: userData.totalTasks,
          completionRate: userData.totalTasks > 0 ? Math.round((userData.completedTasks / userData.totalTasks) * 100) : 0,
          averageRating: userData.averageRating, salesRevenue: userData.salesRevenue
        },
        tasks: userData.tasks.map((task: any) => ({
          title: task.title, type: task.type, status: task.status, priority: task.priority,
          dueDate: task.dueDate, rating: task.rating || 0, salesAmount: task.salesApproved || 0
        })),
        branchInfo: userData.branchId ? { branchId: userData.branchId, branchName: branches?.find((b: any) => b.id === userData.branchId)?.name || 'Unknown' } : null,
        departmentInfo: userData.departmentId ? { departmentId: userData.departmentId, departmentName: departments?.find((d: any) => d.id === userData.departmentId)?.name || 'Unknown' } : null
      };
      const doc = await generatePerformanceReport(performanceData, userData.tasks, organizationBranding);
      doc.save(`${organizationBranding.name.toLowerCase().replace(/\s+/g, '-')}-${userData.name.replace(/\s+/g, '-')}-performance-report.pdf`);
    } catch (error) {
      console.error('Error generating PDF:', error);
      toast.error('Failed to generate PDF report');
    }
  };

  const exportUserCSV = (userData: any) => {
    if (reportType === 'crm') {
      let csvContent = 'Lead Name,Company,Status,Date Assigned,Reachouts,Deal Value,Lead Source,Sales Stage\n';
      if (userData.clients && userData.clients.length > 0) {
        userData.clients.forEach((client: any) => {
          csvContent += `"${client.name || 'N/A'}","${client.company || 'N/A'}","${client.status || 'N/A'}","${client.createdAt ? new Date(client.createdAt).toLocaleDateString() : 'N/A'}","${client.reachouts || 0}","AED ${client.dealValue || 0}","${client.leadSource || 'N/A'}","${client.salesStage || 'N/A'}"\n`;
        });
      } else {
        csvContent += '"No leads assigned","","","","0","AED 0","",""\n';
      }
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', `${userData.name.replace(/\s+/g, '-')}-crm-leads.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      return;
    }
    let csvContent = 'Task Title,Type,Status,Priority,Due Date,Rating,Sales Amount,Created Date\n';
    userData.tasks.forEach((task: any) => {
      csvContent += `"${task.title}","${task.type}","${task.status}","${task.priority}","${task.dueDate}","${task.rating || 'N/A'}","${task.salesApproved || 0}","${task.createdAt}"\n`;
    });
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `${userData.name.replace(/\s+/g, '-')}-tasks-report.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const exportSelectedUsersPDF = async () => {
    try {
      const performanceData = generatePerformanceData();
      const selectedData = selectedUsers.length > 0 
        ? performanceData.filter(user => selectedUsers.includes(user.id))
        : performanceData;
      let organizationBranding;
      try {
        const brandingResponse = await apiCall('/api/organization/branding', { token: token! });
        organizationBranding = {
          name: brandingResponse?.name || organization?.name || 'Al Basel Group',
          logoData: brandingResponse?.logoData || null,
          primaryColor: brandingResponse?.primaryColor || '#8ab4f8',
          email: organization?.email || null
        };
      } catch (brandingError) {
        organizationBranding = {
          name: organization?.name || 'Al Basel Group', logoData: null,
          primaryColor: '#8ab4f8', email: organization?.email || null
        };
      }
      const totalCompletedTasks = selectedData.reduce((sum, user) => sum + user.completedTasks, 0);
      const totalTasks = selectedData.reduce((sum, user) => sum + user.totalTasks, 0);
      const totalRevenue = selectedData.reduce((sum, user) => sum + user.salesRevenue, 0);
      const totalRatings = selectedData.reduce((sum, user) => sum + (user.averageRating || 0), 0);
      const usersWithRatings = selectedData.filter(user => user.averageRating > 0).length;
      const collectiveData = {
        reportTitle: user?.role === 'Branch Manager' ? 'Branch Performance Report' : 
                     user?.role === 'Coordinator' ? 'Department Performance Report' : 'Team Performance Report',
        description: 'Comprehensive performance analysis of selected team members',
        period: { startDate: '', endDate: '' },
        totalEmployees: selectedData.length,
        totalBranches: branches ? [...new Set(selectedData.map(u => u.branchId).filter(Boolean))].length : 0,
        totalDepartments: departments ? [...new Set(selectedData.map(u => u.departmentId).filter(Boolean))].length : 0,
        totalTasks,
        overallCompletionRate: totalTasks > 0 ? Math.round((totalCompletedTasks / totalTasks) * 100) : 0,
        overallAverageRating: usersWithRatings > 0 ? (totalRatings / usersWithRatings).toFixed(1) : 'N/A',
        totalRevenue: totalRevenue.toFixed(2),
        onTimeDeliveryRate: totalTasks > 0 ? Math.round((totalCompletedTasks / totalTasks) * 100) : 0,
        branches: branches ? branches.filter((branch: any) => selectedData.some(user => user.branchId === branch.id)).map((branch: any) => {
          const branchUsers = selectedData.filter(user => user.branchId === branch.id);
          const branchCompletedTasks = branchUsers.reduce((sum, user) => sum + user.completedTasks, 0);
          const branchTotalTasks = branchUsers.reduce((sum, user) => sum + user.totalTasks, 0);
          const branchRatings = branchUsers.reduce((sum, user) => sum + (user.averageRating || 0), 0);
          const branchUsersWithRatings = branchUsers.filter(user => user.averageRating > 0).length;
          return {
            name: branch.name, employees: branchUsers.length, completedTasks: branchCompletedTasks,
            completionRate: branchTotalTasks > 0 ? Math.round((branchCompletedTasks / branchTotalTasks) * 100) : 0,
            averageRating: branchUsersWithRatings > 0 ? (branchRatings / branchUsersWithRatings).toFixed(1) : 'N/A'
          };
        }) : [],
        topPerformers: selectedData.sort((a, b) => b.performance - a.performance).slice(0, 10).map((performer) => ({
          name: performer.name, role: performer.role,
          branch: branches?.find((b: any) => b.id === performer.branchId) || { name: 'N/A' },
          completionRate: performer.totalTasks > 0 ? Math.round((performer.completedTasks / performer.totalTasks) * 100) : 0,
          averageRating: performer.averageRating > 0 ? performer.averageRating.toFixed(1) : 'N/A'
        })),
        members: selectedData.map(userData => ({
          name: userData.name, role: userData.role, email: userData.email,
          tasksCompleted: userData.completedTasks, totalTasks: userData.totalTasks,
          completionRate: userData.totalTasks > 0 ? Math.round((userData.completedTasks / userData.totalTasks) * 100) : 0,
          averageRating: userData.averageRating, performanceScore: userData.performance,
          salesRevenue: userData.salesRevenue, branchId: userData.branchId, departmentId: userData.departmentId
        }))
      };
      const doc = await generateCollectiveReport(collectiveData, organizationBranding);
      let filename = `${organizationBranding.name.toLowerCase().replace(/\s+/g, '-')}-team-performance-report.pdf`;
      if (user?.role === 'Branch Manager') {
        const branchName = branches?.find((b: any) => b.id === user.branchId)?.name || 'branch';
        filename = `${organizationBranding.name.toLowerCase().replace(/\s+/g, '-')}-${branchName.replace(/\s+/g, '-')}-performance-report.pdf`;
      } else if (user?.role === 'Coordinator') {
        const deptName = departments?.find((d: any) => d.id === user.departmentId)?.name || 'department';
        filename = `${organizationBranding.name.toLowerCase().replace(/\s+/g, '-')}-${deptName.replace(/\s+/g, '-')}-performance-report.pdf`;
      }
      doc.save(filename);
    } catch (error) {
      console.error('Error generating team performance PDF:', error);
      toast.error('Failed to generate PDF report');
    }
  };

  const exportSelectedUsersCSV = () => {
    const performanceData = generatePerformanceData();
    const selectedData = selectedUsers.length > 0 
      ? performanceData.filter(user => selectedUsers.includes(user.id))
      : performanceData;
    const csvData = selectedData.map(user => ({
      Name: user.name, Email: user.email, Role: user.role,
      Performance: `${user.performance}%`, 'Total Tasks': user.totalTasks,
      'Completed Tasks': user.completedTasks,
      'Completion Rate': `${user.totalTasks > 0 ? Math.round((user.completedTasks / user.totalTasks) * 100) : 0}%`,
      'Sales Revenue': `AED ${user.salesRevenue.toLocaleString()}`,
      'Average Rating': user.averageRating.toFixed(1)
    }));
    return csvData;
  };

  const handleUserSelection = (userId: string) => {
    setSelectedUsers(prev => prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]);
  };

  const handleClientSelection = (clientId: string) => {
    setSelectedClients(prev => prev.includes(clientId) ? prev.filter(id => id !== clientId) : [...prev, clientId]);
  };

  const selectAllUsers = () => {
    const filteredUsers = getFilteredUsers();
    setSelectedUsers(filteredUsers.map((u: any) => u.id));
  };

  const selectAllClients = () => {
    setSelectedClients(crmData.map((c: any) => c.id));
  };

  const clearSelection = () => {
    setSelectedUsers([]);
    setSelectedClients([]);
  };

  const performanceData = generatePerformanceData();
  const crmData = generateCRMData();
  const filteredUsers = getFilteredUsers();

  const canExportBranch = ['Super Admin', 'Manager'].includes(user?.role || '');
  const canExportDepartment = ['Super Admin', 'Manager', 'Branch Manager', 'Coordinator'].includes(user?.role || '');

  const csvData = reportType === 'crm' ? exportCRMCSV() : exportSelectedUsersCSV();
  const csvFilename = reportType === 'crm' 
    ? `crm-report-${new Date().toISOString().split('T')[0]}.csv`
    : `team-performance-${new Date().toISOString().split('T')[0]}.csv`;

  const currentSelections = reportType === 'crm' ? selectedClients : selectedUsers;
  const currentData = reportType === 'crm' ? crmData : performanceData;

  const reportTabs = [
    { id: 'performance', label: 'Performance' },
    { id: 'crm', label: 'CRM Pipeline' },
  ];

  const getRoleBadgeStyle = (role: string) => {
    switch (role) {
      case 'Super Admin':
      case 'Admin': return 'bg-red-500/10 text-red-400 border border-red-500/20';
      case 'Manager': return 'bg-amber-500/10 text-amber-400 border border-amber-500/20';
      case 'Branch Manager': return 'bg-blue-500/10 text-blue-400 border border-blue-500/20';
      case 'Coordinator': return 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20';
      default: return 'bg-gray-500/10 text-gray-400 border border-gray-500/20';
    }
  };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--theme-bg-secondary)' }}>
      {/* Header — Tasks-style */}
      <div className="px-8 py-5" style={{ borderBottom: '1px solid var(--theme-border-subtle)' }}>
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center justify-between">
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <h1 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--theme-text-primary)', margin: 0 }}>Reports</h1>
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', padding: '2px 6px', borderRadius: '4px', backgroundColor: 'rgba(129,140,248,0.1)', border: '1px solid rgba(129,140,248,0.2)' }}>
                <span style={{ fontSize: '7px', fontWeight: 700, color: '#818cf8', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                  {currentData.length} RECORDS
                </span>
              </div>
              <p style={{ fontSize: '10px', color: 'var(--theme-text-dim)', fontWeight: 500 }}>
                Performance analytics protocol.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowFilters(!showFilters)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-full text-sm font-medium transition-all"
                style={{
                  backgroundColor: showFilters ? 'rgba(138,180,248,0.1)' : 'var(--theme-bg-tertiary)',
                  color: showFilters ? 'var(--theme-accent)' : 'var(--theme-text-primary)',
                  border: showFilters ? '1px solid rgba(138,180,248,0.3)' : '1px solid transparent',
                }}
              >
                <Filter className="w-4 h-4" />
                Filters
                {showFilters ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
              </button>
              {reportType === 'crm' ? (
                <button
                  onClick={() => {
                    const csvContent = exportCRMCSV();
                    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
                    const link = document.createElement('a');
                    const url = URL.createObjectURL(blob);
                    link.setAttribute('href', url);
                    link.setAttribute('download', csvFilename);
                    link.style.visibility = 'hidden';
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                    URL.revokeObjectURL(url);
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-full text-sm font-medium bg-[var(--theme-bg-tertiary)] text-[var(--theme-text-primary)] hover:bg-[var(--theme-bg-hover)] transition-colors"
                >
                  <Download className="w-4 h-4" />
                  CSV
                </button>
              ) : (
                <CSVLink 
                  data={csvData}
                  filename={csvFilename}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-full text-sm font-medium bg-[var(--theme-bg-tertiary)] text-[var(--theme-text-primary)] hover:bg-[var(--theme-bg-hover)] transition-colors no-underline"
                >
                  <Download className="w-4 h-4" />
                  CSV
                </CSVLink>
              )}
              <button
                onClick={reportType === 'crm' ? exportSelectedClientsPDF : exportSelectedUsersPDF}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-full text-sm font-medium bg-[var(--theme-accent)] text-[var(--theme-accent-on)] hover:bg-[var(--theme-accent-hover)] transition-colors"
              >
                <FileText className="w-4 h-4" />
                Export PDF
                {currentSelections.length > 0 && (
                  <span className="bg-[rgba(30,31,32,0.2)] px-1.5 py-0.5 rounded text-xs">{currentSelections.length}</span>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="px-6 py-3" style={{ borderBottom: '1px solid var(--theme-border)' }}>
        <div className="max-w-6xl mx-auto flex gap-2">
          {reportTabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => { setReportType(tab.id); clearSelection(); }}
              className="px-4 py-2 text-sm font-medium transition-all rounded-full"
              style={{
                backgroundColor: reportType === tab.id ? 'var(--theme-accent)' : 'transparent',
                color: reportType === tab.id ? 'var(--theme-accent-on)' : 'var(--theme-text-muted)',
                border: reportType === tab.id ? 'none' : '1px solid var(--theme-border-strong)',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="px-6 py-6">
        <div className="max-w-6xl mx-auto space-y-5">

          {/* Filters Panel */}
          {showFilters && (
            <div className="bg-[var(--theme-bg-tertiary)] rounded-xl border border-white/[0.06] p-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
                {canExportBranch && (
                  <div>
                    <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">Branch</label>
                    <select
                      value={selectedBranch}
                      onChange={(e) => setSelectedBranch(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg bg-[var(--theme-bg-secondary)] border border-white/[0.08] text-[var(--theme-text-primary)] focus:outline-none focus:border-[#8ab4f8]/50"
                    >
                      <option value="">All Branches</option>
                      {branches?.map((branch: any) => (
                        <option key={branch.id} value={branch.id}>{branch.name}</option>
                      ))}
                    </select>
                  </div>
                )}
                {canExportDepartment && (
                  <div>
                    <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">Department</label>
                    <select
                      value={selectedDepartment}
                      onChange={(e) => setSelectedDepartment(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg bg-[var(--theme-bg-secondary)] border border-white/[0.08] text-[var(--theme-text-primary)] focus:outline-none focus:border-[#8ab4f8]/50"
                    >
                      <option value="">All Departments</option>
                      {departments?.filter((d: any) => !selectedBranch || d.branchId === selectedBranch).map((dept: any) => (
                        <option key={dept.id} value={dept.id}>{dept.name}</option>
                      ))}
                    </select>
                  </div>
                )}
                <div>
                  <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">From</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-[var(--theme-bg-secondary)] border border-white/[0.08] text-[var(--theme-text-primary)] focus:outline-none focus:border-[#8ab4f8]/50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider">To</label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-[var(--theme-bg-secondary)] border border-white/[0.08] text-[var(--theme-text-primary)] focus:outline-none focus:border-[#8ab4f8]/50"
                  />
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--theme-text-muted)]" />
                  <input
                    type="text"
                    placeholder="Search team members..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-[var(--theme-bg-secondary)] border border-white/[0.08] text-[var(--theme-text-primary)] placeholder-[var(--theme-text-dim)] focus:outline-none focus:border-[#8ab4f8]/50"
                  />
                </div>
                <button
                  onClick={reportType === 'crm' ? selectAllClients : selectAllUsers}
                  className="px-3.5 py-2 text-sm rounded-lg bg-[var(--theme-bg-secondary)] border border-white/[0.08] text-[var(--theme-text-primary)] hover:bg-[var(--theme-bg-hover)] transition-colors whitespace-nowrap"
                >
                  Select All ({filteredUsers.length})
                </button>
                <button
                  onClick={clearSelection}
                  className="px-3.5 py-2 text-sm rounded-lg bg-[var(--theme-bg-secondary)] border border-white/[0.08] text-[var(--theme-text-muted)] hover:bg-[var(--theme-bg-hover)] transition-colors whitespace-nowrap"
                >
                  Clear
                </button>
              </div>
            </div>
          )}

          {/* Stats Row — flat strip */}
          <div style={{ display: 'flex', borderTop: '1px solid var(--theme-border-subtle)', borderBottom: '1px solid var(--theme-border-subtle)' }}>
            <div style={{ flex: 1, padding: '16px 24px', borderRight: '1px solid var(--theme-border-subtle)' }}>
              <div style={{ fontSize: '9px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--theme-text-dim)' }}>TEAM</div>
              <div style={{ fontSize: '20px', fontWeight: 700, color: 'var(--theme-text-primary)', marginTop: '4px' }}>{currentData.length}</div>
              <div style={{ fontSize: '11px', color: 'var(--theme-text-muted)', marginTop: '2px' }}>Members tracked</div>
            </div>
            <div style={{ flex: 1, padding: '16px 24px', borderRight: '1px solid var(--theme-border-subtle)' }}>
              <div style={{ fontSize: '9px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--theme-text-dim)' }}>{reportType === 'crm' ? 'PIPELINE' : 'AVG PERFORMANCE'}</div>
              <div style={{ fontSize: '20px', fontWeight: 700, color: 'var(--theme-text-primary)', marginTop: '4px' }}>
                {reportType === 'crm'
                  ? `AED ${crmData.reduce((sum, u) => sum + u.totalDealValue, 0).toLocaleString()}`
                  : `${performanceData.length > 0 ? Math.round(performanceData.reduce((sum, u) => sum + u.performance, 0) / performanceData.length) : 0}%`}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--theme-text-muted)', marginTop: '2px' }}>{reportType === 'crm' ? 'Total deal value' : 'Completion rate'}</div>
            </div>
            <div style={{ flex: 1, padding: '16px 24px', borderRight: '1px solid var(--theme-border-subtle)' }}>
              <div style={{ fontSize: '9px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--theme-text-dim)' }}>TOTAL REVENUE</div>
              <div style={{ fontSize: '20px', fontWeight: 700, color: 'var(--theme-text-primary)', marginTop: '4px' }}>
                AED {performanceData.reduce((sum, u) => sum + u.salesRevenue, 0).toLocaleString()}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--theme-text-muted)', marginTop: '2px' }}>Sales performance</div>
            </div>
            <div style={{ flex: 1, padding: '16px 24px' }}>
              <div style={{ fontSize: '9px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--theme-text-dim)' }}>SELECTED</div>
              <div style={{ fontSize: '20px', fontWeight: 700, color: 'var(--theme-text-primary)', marginTop: '4px' }}>{currentSelections.length}</div>
              <div style={{ fontSize: '11px', color: 'var(--theme-text-muted)', marginTop: '2px' }}>For export</div>
            </div>
          </div>

          {/* Data Table (performance / crm) */}
          <div className="bg-[var(--theme-bg-tertiary)] rounded-xl border border-white/[0.06] overflow-hidden">
            {/* Table Header */}
            <div className="px-5 py-3 border-b border-white/[0.06] flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[var(--theme-text-primary)]">
                {reportType === 'crm' ? 'CRM Pipeline' : 'Performance Details'}
              </h3>
              <span className="text-xs text-[var(--theme-text-muted)]">
                {currentSelections.length > 0 ? `${currentSelections.length} selected` : `${currentData.length} total`}
              </span>
            </div>

            {/* Column Headers */}
            <div className="px-5 py-2.5 border-b border-white/[0.04] bg-[var(--theme-bg-tertiary)]">
              <div className="grid grid-cols-12 gap-3 items-center">
                <div className="col-span-1">
                  <input
                    type="checkbox"
                    checked={reportType === 'crm' 
                      ? selectedClients.length === crmData.length && crmData.length > 0
                      : selectedUsers.length === filteredUsers.length && filteredUsers.length > 0}
                    onChange={() => {
                      if (reportType === 'crm') {
                        selectedClients.length === crmData.length ? clearSelection() : selectAllClients();
                      } else {
                        selectedUsers.length === filteredUsers.length ? clearSelection() : selectAllUsers();
                      }
                    }}
                    className="w-4 h-4 rounded border-[var(--theme-text-dim)] bg-transparent cursor-pointer accent-[var(--theme-accent)]"
                  />
                </div>
                <div className="col-span-3 text-xs font-medium text-[var(--theme-text-muted)] uppercase tracking-wider">Member</div>
                <div className="col-span-2 text-xs font-medium text-[var(--theme-text-muted)] uppercase tracking-wider">Role</div>
                {reportType === 'crm' ? (
                  <>
                    <div className="col-span-1 text-xs font-medium text-[var(--theme-text-muted)] uppercase tracking-wider">Leads</div>
                    <div className="col-span-2 text-xs font-medium text-[var(--theme-text-muted)] uppercase tracking-wider">Conversion</div>
                    <div className="col-span-2 text-xs font-medium text-[var(--theme-text-muted)] uppercase tracking-wider">Deal Value</div>
                  </>
                ) : (
                  <>
                    <div className="col-span-2 text-xs font-medium text-[var(--theme-text-muted)] uppercase tracking-wider">Performance</div>
                    <div className="col-span-2 text-xs font-medium text-[var(--theme-text-muted)] uppercase tracking-wider">Tasks</div>
                    <div className="col-span-1 text-xs font-medium text-[var(--theme-text-muted)] uppercase tracking-wider">Revenue</div>
                  </>
                )}
                <div className="col-span-1 text-xs font-medium text-[var(--theme-text-muted)] uppercase tracking-wider text-right">Export</div>
              </div>
            </div>

            {/* Table Rows */}
            <div>
              {reportType === 'crm' ? (
                crmData.length === 0 ? (
                  <div className="px-5 py-12 text-center">
                    <BarChart3 className="w-8 h-8 text-[var(--theme-text-dim)] mx-auto mb-3" />
                    <p className="text-sm text-[var(--theme-text-muted)]">No CRM data available</p>
                  </div>
                ) : (
                  crmData.map((userData) => (
                    <div
                      key={userData.id}
                      className="grid grid-cols-12 gap-3 items-center px-5 py-3.5 border-b border-white/[0.04] hover:bg-white/[0.02] transition-colors"
                    >
                      <div className="col-span-1">
                        <input
                          type="checkbox"
                          checked={selectedClients.includes(userData.id)}
                          onChange={() => handleClientSelection(userData.id)}
                          className="w-4 h-4 rounded border-[var(--theme-text-dim)] bg-transparent cursor-pointer accent-[var(--theme-accent)]"
                        />
                      </div>
                      <div className="col-span-3 flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-[var(--theme-accent)]/20 text-[var(--theme-accent)] flex items-center justify-center text-sm font-semibold flex-shrink-0">
                          {userData.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[var(--theme-text-primary)] truncate">{userData.name}</p>
                          <p className="text-xs text-[var(--theme-text-muted)] truncate">{userData.email}</p>
                        </div>
                      </div>
                      <div className="col-span-2">
                        <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${getRoleBadgeStyle(userData.role)}`}>
                          {userData.role}
                        </span>
                      </div>
                      <div className="col-span-1">
                        <p className="text-sm font-semibold text-[var(--theme-text-primary)]">{userData.totalLeads}</p>
                        <p className="text-[10px] text-[var(--theme-text-muted)]">{userData.activeClients}A / {userData.leadClients}L / {userData.prospectClients}P</p>
                      </div>
                      <div className="col-span-2">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-1.5 bg-[var(--theme-bg-secondary)] rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${
                                userData.conversionRate >= 70 ? 'bg-emerald-400' :
                                userData.conversionRate >= 40 ? 'bg-amber-400' : 'bg-red-400'
                              }`}
                              style={{ width: `${Math.min(userData.conversionRate, 100)}%` }}
                            />
                          </div>
                          <span className="text-xs font-medium text-[var(--theme-text-primary)] w-8 text-right">{userData.conversionRate}%</span>
                        </div>
                      </div>
                      <div className="col-span-2">
                        <p className="text-sm font-semibold text-[var(--theme-text-primary)]">AED {userData.totalDealValue.toLocaleString()}</p>
                        <p className="text-[10px] text-[var(--theme-text-muted)]">Avg: AED {Math.round(userData.avgDealValue).toLocaleString()}</p>
                      </div>
                      <div className="col-span-1 flex items-center justify-end gap-1">
                        <button
                          onClick={() => exportUserPDF(userData)}
                          className="p-1.5 rounded-lg hover:bg-white/[0.05] text-[var(--theme-text-muted)] hover:text-[var(--theme-text-primary)] transition-colors"
                          title="Export PDF"
                        >
                          <FileText className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => exportUserCSV(userData)}
                          className="p-1.5 rounded-lg hover:bg-white/[0.05] text-[var(--theme-text-muted)] hover:text-[var(--theme-text-primary)] transition-colors"
                          title="Export CSV"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )
              ) : (
                performanceData.length === 0 ? (
                  <div className="px-5 py-12 text-center">
                    <BarChart3 className="w-8 h-8 text-[var(--theme-text-dim)] mx-auto mb-3" />
                    <p className="text-sm text-[var(--theme-text-muted)]">No performance data available</p>
                  </div>
                ) : (
                  performanceData.map((userData) => (
                    <div
                      key={userData.id}
                      className="grid grid-cols-12 gap-3 items-center px-5 py-3.5 border-b border-white/[0.04] hover:bg-white/[0.02] transition-colors"
                    >
                      <div className="col-span-1">
                        <input
                          type="checkbox"
                          checked={selectedUsers.includes(userData.id)}
                          onChange={() => handleUserSelection(userData.id)}
                          className="w-4 h-4 rounded border-[var(--theme-text-dim)] bg-transparent cursor-pointer accent-[var(--theme-accent)]"
                        />
                      </div>
                      <div className="col-span-3 flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-[var(--theme-accent)]/20 text-[var(--theme-accent)] flex items-center justify-center text-sm font-semibold flex-shrink-0">
                          {userData.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[var(--theme-text-primary)] truncate">{userData.name}</p>
                          <p className="text-xs text-[var(--theme-text-muted)] truncate">{userData.email}</p>
                        </div>
                      </div>
                      <div className="col-span-2">
                        <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${getRoleBadgeStyle(userData.role)}`}>
                          {userData.role}
                        </span>
                      </div>
                      <div className="col-span-2">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-1.5 bg-[var(--theme-bg-secondary)] rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${
                                userData.performance >= 80 ? 'bg-emerald-400' :
                                userData.performance >= 60 ? 'bg-amber-400' : 'bg-red-400'
                              }`}
                              style={{ width: `${Math.min(userData.performance, 100)}%` }}
                            />
                          </div>
                          <span className="text-xs font-medium text-[var(--theme-text-primary)] w-8 text-right">{userData.performance}%</span>
                        </div>
                      </div>
                      <div className="col-span-2">
                        <p className="text-sm font-medium text-[var(--theme-text-primary)]">
                          {userData.completedTasks}/{userData.totalTasks}
                        </p>
                        <p className="text-[10px] text-[var(--theme-text-muted)]">
                          {userData.totalTasks > 0 ? Math.round((userData.completedTasks / userData.totalTasks) * 100) : 0}% complete
                        </p>
                      </div>
                      <div className="col-span-1">
                        <p className="text-sm font-medium text-[var(--theme-text-primary)]">
                          AED {userData.salesRevenue.toLocaleString()}
                        </p>
                      </div>
                      <div className="col-span-1 flex items-center justify-end gap-1">
                        <button
                          onClick={() => exportUserPDF(userData)}
                          className="p-1.5 rounded-lg hover:bg-white/[0.05] text-[var(--theme-text-muted)] hover:text-[var(--theme-text-primary)] transition-colors"
                          title="Export PDF"
                        >
                          <FileText className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => exportUserCSV(userData)}
                          className="p-1.5 rounded-lg hover:bg-white/[0.05] text-[var(--theme-text-muted)] hover:text-[var(--theme-text-primary)] transition-colors"
                          title="Export CSV"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )
              )}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};

export default Reports;
