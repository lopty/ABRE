import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { format } from 'date-fns';

// Organization branding interface
interface OrganizationBranding {
  name: string;
  logoData?: string;
  primaryColor?: string;
  email?: string;
}

// Define brand colors
const COLORS = {
  primary: '#2563eb',     // Blue
  secondary: '#64748b',   // Slate gray
  accent: '#f59e0b',      // Amber
  success: '#10b981',     // Green
  warning: '#ef4444',     // Red
  light: '#f8fafc',       // Light gray
  dark: '#1e293b',        // Dark gray
  white: '#ffffff',
  border: '#e2e8f0'
};

// Helper function to convert hex color to RGB
const hexToRgb = (hex: string) => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : { r: 37, g: 99, b: 235 }; // Default blue
};

// Helper function to add header with custom branding
const addPDFHeader = (doc: jsPDF, title: string, subtitle?: string, organizationData?: OrganizationBranding) => {
  const pageWidth = doc.internal.pageSize.width;
  const primaryColor = organizationData?.primaryColor || COLORS.primary;
  
  // Use the global hexToRgb function
  
  const rgbColor = hexToRgb(primaryColor);
  
  // Header background with custom brand color
  doc.setFillColor(rgbColor.r, rgbColor.g, rgbColor.b);
  doc.rect(0, 0, pageWidth, 35, 'F');
  
  // Company logo - circular space
  if (organizationData?.logoData) {
    try {
      // Add logo image in circular area
      doc.addImage(organizationData.logoData, 'PNG', pageWidth - 35, 8, 20, 20, undefined, 'FAST');
    } catch (error) {
      console.warn('Failed to add logo to PDF:', error);
      // Fallback to white circle with first letter
      doc.setFillColor(255, 255, 255); // RGB for white
      doc.circle(pageWidth - 25, 18, 10, 'F');
      doc.setFontSize(12);
      doc.setTextColor(rgbColor.r, rgbColor.g, rgbColor.b);
      doc.text(organizationData?.name?.charAt(0) || 'O', pageWidth - 25, 18, { align: 'center' });
    }
  } else {
    // Default circular logo placeholder
    doc.setFillColor(255, 255, 255); // RGB for white
    doc.circle(pageWidth - 25, 18, 10, 'F');
    doc.setFontSize(12);
    doc.setTextColor(rgbColor.r, rgbColor.g, rgbColor.b);
    doc.text(organizationData?.name?.charAt(0) || 'O', pageWidth - 25, 18, { align: 'center' });
  }
  
  // Organization name
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255); // RGB for white
  doc.text(organizationData?.name || 'Organization', 15, 15);
  
  // Title
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255); // RGB for white
  doc.text(title, 15, 25);
  
  // Subtitle
  if (subtitle) {
    doc.setFontSize(12);
    doc.setFont('helvetica', 'normal');
    doc.text(subtitle, 15, 32);
  }
  
  // Date
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255); // RGB for white
  doc.text(`Generated: ${format(new Date(), 'PPpp')}`, pageWidth - 15, 32, { align: 'right' });
  
  return 50; // Return Y position to start content
};

// Helper function to add section header
const addSectionHeader = (doc: jsPDF, y: number, title: string): number => {
  const pageWidth = doc.internal.pageSize.width;
  
  // Section background
  doc.setFillColor(248, 250, 252); // RGB for light gray
  doc.rect(15, y, pageWidth - 30, 12, 'F');
  
  // Section border
  doc.setDrawColor(226, 232, 240); // RGB for border
  doc.rect(15, y, pageWidth - 30, 12, 'S');
  
  // Section title
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(COLORS.dark);
  doc.text(title, 20, y + 8);
  
  return y + 18;
};

// Helper function to add key-value pairs in a styled box
const addInfoBox = (doc: jsPDF, y: number, data: { label: string; value: string; color?: string }[]): number => {
  const pageWidth = doc.internal.pageSize.width;
  const itemHeight = 8;
  const boxHeight = data.length * itemHeight + 10;
  
  // Box background
  doc.setFillColor(255, 255, 255); // RGB for white
  doc.rect(15, y, pageWidth - 30, boxHeight, 'F');
  
  // Box border
  doc.setDrawColor(226, 232, 240); // RGB for border
  doc.rect(15, y, pageWidth - 30, boxHeight, 'S');
  
  // Add data
  let currentY = y + 8;
  data.forEach(item => {
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(30, 41, 59); // RGB for dark gray
    doc.text(item.label + ':', 20, currentY);
    
    doc.setFont('helvetica', 'normal');
    // Handle color properly - convert hex colors to RGB or use default
    if (item.color && item.color.startsWith('#')) {
      const rgb = hexToRgb(item.color);
      doc.setTextColor(rgb.r, rgb.g, rgb.b);
    } else {
      doc.setTextColor(100, 116, 139); // RGB for secondary gray
    }
    doc.text(item.value, 80, currentY);
    
    currentY += itemHeight;
  });
  
  return y + boxHeight + 10;
};

// Helper function to add styled table
const addStyledTable = (doc: jsPDF, y: number, headers: string[], data: any[][], title?: string): number => {
  if (title) {
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(30, 41, 59); // RGB for dark gray
    doc.text(title, 15, y);
    y += 10;
  }
  
  autoTable(doc, {
    startY: y,
    head: [headers],
    body: data,
    theme: 'grid',
    styles: {
      fontSize: 9,
      cellPadding: 4,
      textColor: [30, 41, 59], // RGB values for dark gray
      lineColor: [226, 232, 240], // RGB values for border
      lineWidth: 0.1,
    },
    headStyles: {
      fillColor: [37, 99, 235], // RGB values for blue
      textColor: [255, 255, 255], // RGB values for white
      fontStyle: 'bold',
      fontSize: 10,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252], // RGB values for light gray
    },
    margin: { left: 15, right: 15 },
  });
  
  return (doc as any).lastAutoTable.finalY + 10;
};

// Performance Report Generator
export const generatePerformanceReport = async (userData: any, tasks: any[], organizationData: OrganizationBranding) => {
  const doc = new jsPDF();
  
  let currentY = addPDFHeader(doc, 'PERFORMANCE REPORT', `Individual Performance Analysis`, organizationData);
  
  // Employee Information Section
  currentY = addSectionHeader(doc, currentY, 'Employee Information');
  currentY = addInfoBox(doc, currentY, [
    { label: 'Name', value: userData.employeeName || userData.name || 'N/A' },
    { label: 'Role', value: userData.employeeRole || userData.role || 'N/A' },
    { label: 'Department', value: userData.departmentInfo?.departmentName || userData.department?.name || 'N/A' },
    { label: 'Branch', value: userData.branchInfo?.branchName || userData.branch?.name || 'N/A' },
    { label: 'Organization', value: organizationData.name }
  ]);
  
  // Performance Metrics Section
  const completedTasks = tasks.filter(t => t.status === 'Completed').length;
  const totalTasks = tasks.length;
  const completionRate = totalTasks > 0 ? (completedTasks / totalTasks * 100).toFixed(1) : '0';
  const averageRating = tasks.filter(t => t.rating).length > 0 
    ? (tasks.filter(t => t.rating).reduce((acc, t) => acc + t.rating, 0) / tasks.filter(t => t.rating).length).toFixed(1)
    : 'N/A';
  
  currentY = addSectionHeader(doc, currentY, 'Performance Metrics');
  currentY = addInfoBox(doc, currentY, [
    { label: 'Total Tasks', value: totalTasks.toString() },
    { label: 'Completed Tasks', value: completedTasks.toString(), color: COLORS.success },
    { label: 'Completion Rate', value: `${completionRate}%`, color: COLORS.primary },
    { label: 'Average Rating', value: averageRating, color: COLORS.accent }
  ]);
  
  // Task Details Table
  if (tasks.length > 0) {
    currentY = addSectionHeader(doc, currentY, 'Task Details');
    const tableData = tasks.map(task => [
      task.title || 'N/A',
      task.type || 'N/A',
      task.priority || 'N/A',
      task.status || 'N/A',
      task.rating ? task.rating.toString() : 'N/A',
      task.dueDate ? format(new Date(task.dueDate), 'MM/dd/yyyy') : 'N/A'
    ]);
    
    currentY = addStyledTable(doc, currentY, 
      ['Task Title', 'Type', 'Priority', 'Status', 'Rating', 'Due Date'], 
      tableData
    );
  }
  
  // Footer
  const pageHeight = doc.internal.pageSize.height;
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139); // RGB for secondary gray
  
  // Left side footer info
  doc.text(`Generated: ${format(new Date(), 'MM/dd/yyyy')}`, 15, pageHeight - 10);
  
  // Center footer info  
  const centerText = `${organizationData.name}${organizationData.email ? ' | ' + organizationData.email : ''}`;
  doc.text(centerText, doc.internal.pageSize.width / 2, pageHeight - 10, { align: 'center' });
  
  // Right side footer info
  doc.text('Page 1 of 1', doc.internal.pageSize.width - 15, pageHeight - 10, { align: 'right' });
  
  return doc;
};

// Analytics Report Generator
export const generateAnalyticsReport = async (analyticsData: any, organizationData: OrganizationBranding) => {
  const doc = new jsPDF();
  
  let currentY = addPDFHeader(doc, 'ANALYTICS REPORT', `Organizational Performance Analysis`, organizationData);
  
  // Organization Overview
  currentY = addSectionHeader(doc, currentY, 'Organization Overview');
  currentY = addInfoBox(doc, currentY, [
    { label: 'Organization', value: organizationData.name },
    { label: 'Total Users', value: analyticsData.totalUsers?.toString() || '0' },
    { label: 'Total Tasks', value: analyticsData.totalTasks?.toString() || '0' },
    { label: 'Completed Tasks', value: analyticsData.completedTasks?.toString() || '0' },
    { label: 'Overall Completion Rate', value: `${analyticsData.completionRate || 0}%`, color: COLORS.success }
  ]);
  
  // Performance Metrics
  if (analyticsData.metrics) {
    currentY = addSectionHeader(doc, currentY, 'Performance Metrics');
    currentY = addInfoBox(doc, currentY, [
      { label: 'Average Rating', value: analyticsData.metrics.averageRating || 'N/A' },
      { label: 'On-Time Completion', value: `${analyticsData.metrics.onTimeRate || 0}%`, color: COLORS.primary },
      { label: 'Total Revenue', value: `$${analyticsData.metrics.totalRevenue || 0}`, color: COLORS.success },
      { label: 'High Priority Tasks', value: analyticsData.metrics.highPriorityTasks?.toString() || '0' }
    ]);
  }
  
  // Top Performers Table
  if (analyticsData.topPerformers && analyticsData.topPerformers.length > 0) {
    currentY = addSectionHeader(doc, currentY, 'Top Performers');
    const performerData = analyticsData.topPerformers.map((performer: any, index: number) => [
      (index + 1).toString(),
      performer.name || 'N/A',
      performer.role || 'N/A',
      `${performer.completionRate || 0}%`,
      performer.averageRating || 'N/A'
    ]);
    
    currentY = addStyledTable(doc, currentY,
      ['Rank', 'Name', 'Role', 'Completion Rate', 'Avg Rating'],
      performerData
    );
  }
  
  // Footer
  const pageHeight = doc.internal.pageSize.height;
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139); // RGB for secondary gray
  
  // Left side footer info
  doc.text(`Generated: ${format(new Date(), 'MM/dd/yyyy')}`, 15, pageHeight - 10);
  
  // Center footer info  
  const centerText = `${organizationData.name}${organizationData.email ? ' | ' + organizationData.email : ''}`;
  doc.text(centerText, doc.internal.pageSize.width / 2, pageHeight - 10, { align: 'center' });
  
  // Right side footer info
  doc.text('Page 1 of 1', doc.internal.pageSize.width - 15, pageHeight - 10, { align: 'right' });
  
  return doc;
};

// Task Report Generator
export const generateTaskReport = async (tasks: any[], filters: any, organizationData: OrganizationBranding) => {
  const doc = new jsPDF();
  
  let currentY = addPDFHeader(doc, 'TASK REPORT', `Task Analysis & Overview`, organizationData);
  
  // Report Filters
  currentY = addSectionHeader(doc, currentY, 'Report Filters');
  const filterData = [];
  if (filters.status) filterData.push({ label: 'Status', value: filters.status });
  if (filters.priority) filterData.push({ label: 'Priority', value: filters.priority });
  if (filters.type) filterData.push({ label: 'Type', value: filters.type });
  if (filters.assignee) filterData.push({ label: 'Assignee', value: filters.assignee });
  if (filterData.length === 0) filterData.push({ label: 'Filters', value: 'All Tasks' });
  
  currentY = addInfoBox(doc, currentY, filterData);
  
  // Task Summary
  const taskSummary = {
    total: tasks.length,
    completed: tasks.filter(t => t.status === 'Completed').length,
    inProgress: tasks.filter(t => t.status === 'In Progress').length,
    pending: tasks.filter(t => t.status === 'Pending').length,
    high: tasks.filter(t => t.priority === 'High').length,
    medium: tasks.filter(t => t.priority === 'Medium').length,
    low: tasks.filter(t => t.priority === 'Low').length,
  };
  
  currentY = addSectionHeader(doc, currentY, 'Task Summary');
  currentY = addInfoBox(doc, currentY, [
    { label: 'Total Tasks', value: taskSummary.total.toString() },
    { label: 'Completed', value: taskSummary.completed.toString(), color: COLORS.success },
    { label: 'In Progress', value: taskSummary.inProgress.toString(), color: COLORS.primary },
    { label: 'Pending', value: taskSummary.pending.toString(), color: COLORS.warning },
    { label: 'High Priority', value: taskSummary.high.toString(), color: COLORS.warning },
    { label: 'Medium Priority', value: taskSummary.medium.toString(), color: COLORS.accent },
    { label: 'Low Priority', value: taskSummary.low.toString(), color: COLORS.success }
  ]);
  
  // Task Details Table
  if (tasks.length > 0) {
    currentY = addSectionHeader(doc, currentY, 'Task Details');
    const tableData = tasks.map(task => [
      task.title || 'Untitled Task',
      task.assignee?.name || 'Unassigned',
      task.type || 'General',
      task.priority || 'Medium',
      task.status || 'Pending',
      task.dueDate ? format(new Date(task.dueDate), 'MM/dd/yyyy') : 'No Due Date'
    ]);
    
    currentY = addStyledTable(doc, currentY,
      ['Task Title', 'Assignee', 'Type', 'Priority', 'Status', 'Due Date'],
      tableData
    );
  }
  
  // Footer
  const pageHeight = doc.internal.pageSize.height;
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139); // RGB for secondary gray
  
  // Left side footer info
  doc.text(`Generated: ${format(new Date(), 'MM/dd/yyyy')}`, 15, pageHeight - 10);
  
  // Center footer info  
  const centerText = `${organizationData.name}${organizationData.email ? ' | ' + organizationData.email : ''}`;
  doc.text(centerText, doc.internal.pageSize.width / 2, pageHeight - 10, { align: 'center' });
  
  // Right side footer info
  doc.text('Page 1 of 1', doc.internal.pageSize.width - 15, pageHeight - 10, { align: 'right' });
  
  return doc;
};

// Manager Evaluation Report Generator
export const generateManagerEvaluationReport = async (managerData: any, organizationData: OrganizationBranding) => {
  const doc = new jsPDF();
  
  let currentY = addPDFHeader(doc, 'MANAGER EVALUATION', `Leadership Performance Analysis`, organizationData);
  
  // Manager Information
  currentY = addSectionHeader(doc, currentY, 'Manager Information');
  currentY = addInfoBox(doc, currentY, [
    { label: 'Name', value: managerData.name || 'Unknown Manager' },
    { label: 'Role', value: managerData.role || 'Manager' },
    { label: 'Department', value: managerData.department?.name || 'Unassigned' },
    { label: 'Branch', value: managerData.branch?.name || 'Unassigned' },
    { label: 'Team Size', value: managerData.teamSize?.toString() || '0' }
  ]);
  
  // Evaluation Metrics
  if (managerData.metrics) {
    currentY = addSectionHeader(doc, currentY, 'Evaluation Metrics');
    currentY = addInfoBox(doc, currentY, [
      { label: 'Team Completion Rate', value: `${managerData.metrics.completionRate || 0}%`, color: COLORS.success },
      { label: 'Team Average Rating', value: managerData.metrics.averageRating || 'N/A', color: COLORS.primary },
      { label: 'On-Time Delivery', value: `${managerData.metrics.onTimeRate || 0}%`, color: COLORS.accent },
      { label: 'Team Revenue', value: `$${managerData.metrics.totalRevenue || 0}`, color: COLORS.success },
      { label: 'Evaluation Score', value: managerData.metrics.evaluationScore || 'N/A', color: COLORS.primary }
    ]);
  }
  
  // Team Performance Table
  if (managerData.teamMembers && managerData.teamMembers.length > 0) {
    currentY = addSectionHeader(doc, currentY, 'Team Performance');
    const teamData = managerData.teamMembers.map((member: any) => [
      member.name || 'Unknown Member',
      member.role || 'Employee',
      member.tasksCompleted?.toString() || '0',
      `${member.completionRate || 0}%`,
      member.averageRating || 'N/A'
    ]);
    
    currentY = addStyledTable(doc, currentY,
      ['Team Member', 'Role', 'Tasks Completed', 'Completion Rate', 'Avg Rating'],
      teamData
    );
  }
  
  // Footer
  const pageHeight = doc.internal.pageSize.height;
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139); // RGB for secondary gray
  
  // Left side footer info
  doc.text(`Generated: ${format(new Date(), 'MM/dd/yyyy')}`, 15, pageHeight - 10);
  
  // Center footer info  
  const centerText = `${organizationData.name}${organizationData.email ? ' | ' + organizationData.email : ''}`;
  doc.text(centerText, doc.internal.pageSize.width / 2, pageHeight - 10, { align: 'center' });
  
  // Right side footer info
  doc.text('Page 1 of 1', doc.internal.pageSize.width - 15, pageHeight - 10, { align: 'right' });
  
  return doc;
};

// Role-Based Report Generator
export const generateRoleBasedReport = async (roleData: any, organizationData: OrganizationBranding) => {
  const doc = new jsPDF();
  
  let currentY = addPDFHeader(doc, 'ROLE-BASED REPORT', `${roleData.role} Performance Analysis`, organizationData);
  
  // Role Overview
  currentY = addSectionHeader(doc, currentY, 'Role Overview');
  currentY = addInfoBox(doc, currentY, [
    { label: 'Role', value: roleData.role || 'N/A' },
    { label: 'Total Members', value: roleData.totalMembers?.toString() || '0' },
    { label: 'Active Members', value: roleData.activeMembers?.toString() || '0' },
    { label: 'Organization', value: organizationData.name }
  ]);
  
  // Performance Metrics
  if (roleData.metrics) {
    currentY = addSectionHeader(doc, currentY, 'Role Performance Metrics');
    currentY = addInfoBox(doc, currentY, [
      { label: 'Average Completion Rate', value: `${roleData.metrics.avgCompletionRate || 0}%`, color: COLORS.success },
      { label: 'Average Rating', value: roleData.metrics.avgRating || 'N/A', color: COLORS.primary },
      { label: 'Total Tasks Completed', value: roleData.metrics.totalTasksCompleted?.toString() || '0' },
      { label: 'Role Efficiency Score', value: roleData.metrics.efficiencyScore || 'N/A', color: COLORS.accent }
    ]);
  }
  
  // Role Members Table
  if (roleData.members && roleData.members.length > 0) {
    currentY = addSectionHeader(doc, currentY, 'Role Members Performance');
    const memberData = roleData.members.map((member: any) => [
      member.name || 'Unknown Member',
      member.department?.name || 'Unassigned',
      member.tasksCompleted?.toString() || '0',
      `${member.completionRate || 0}%`,
      member.averageRating || 'N/A'
    ]);
    
    currentY = addStyledTable(doc, currentY,
      ['Name', 'Department', 'Tasks Completed', 'Completion Rate', 'Avg Rating'],
      memberData
    );
  }
  
  // Footer
  const pageHeight = doc.internal.pageSize.height;
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139); // RGB for secondary gray
  
  // Left side footer info
  doc.text(`Generated: ${format(new Date(), 'MM/dd/yyyy')}`, 15, pageHeight - 10);
  
  // Center footer info  
  const centerText = `${organizationData.name}${organizationData.email ? ' | ' + organizationData.email : ''}`;
  doc.text(centerText, doc.internal.pageSize.width / 2, pageHeight - 10, { align: 'center' });
  
  // Right side footer info
  doc.text('Page 1 of 1', doc.internal.pageSize.width - 15, pageHeight - 10, { align: 'right' });
  
  return doc;
};

// Collective Report Generator (Organization-wide)
export const generateCollectiveReport = async (collectiveData: any, organizationData: OrganizationBranding) => {
  const doc = new jsPDF();
  
  let currentY = addPDFHeader(doc, 'COLLECTIVE REPORT', `Organization-Wide Performance Analysis`, organizationData);
  
  // Organization Overview
  currentY = addSectionHeader(doc, currentY, 'Organization Overview');
  currentY = addInfoBox(doc, currentY, [
    { label: 'Organization', value: organizationData.name },
    { label: 'Total Employees', value: collectiveData.totalEmployees?.toString() || '0' },
    { label: 'Total Branches', value: collectiveData.totalBranches?.toString() || '0' },
    { label: 'Total Departments', value: collectiveData.totalDepartments?.toString() || '0' },
    { label: 'Total Tasks', value: collectiveData.totalTasks?.toString() || '0' }
  ]);
  
  // Performance Summary
  currentY = addSectionHeader(doc, currentY, 'Performance Summary');
  currentY = addInfoBox(doc, currentY, [
    { label: 'Overall Completion Rate', value: `${collectiveData.overallCompletionRate || 0}%`, color: COLORS.success },
    { label: 'Overall Average Rating', value: collectiveData.overallAverageRating || 'N/A', color: COLORS.primary },
    { label: 'Total Revenue Generated', value: `$${collectiveData.totalRevenue || 0}`, color: COLORS.success },
    { label: 'On-Time Delivery Rate', value: `${collectiveData.onTimeDeliveryRate || 0}%`, color: COLORS.accent }
  ]);
  
  // Branch Performance Table
  if (collectiveData.branches && collectiveData.branches.length > 0) {
    currentY = addSectionHeader(doc, currentY, 'Branch Performance');
    const branchData = collectiveData.branches.map((branch: any) => [
      branch.name || 'N/A',
      branch.employees?.toString() || '0',
      branch.completedTasks?.toString() || '0',
      branch.completionRate + '%' || '0%',
      branch.averageRating || 'N/A'
    ]);
    
    currentY = addStyledTable(doc, currentY,
      ['Branch Name', 'Employees', 'Tasks Completed', 'Completion Rate', 'Avg Rating'],
      branchData
    );
  }
  
  // Top Performers Across Organization
  if (collectiveData.topPerformers && collectiveData.topPerformers.length > 0) {
    currentY = addSectionHeader(doc, currentY, 'Top Performers Organization-Wide');
    const performerData = collectiveData.topPerformers.map((performer: any, index: number) => [
      (index + 1).toString(),
      performer.name || 'N/A',
      performer.role || 'N/A',
      performer.branch?.name || 'N/A',
      `${performer.completionRate || 0}%`,
      performer.averageRating || 'N/A'
    ]);
    
    currentY = addStyledTable(doc, currentY,
      ['Rank', 'Name', 'Role', 'Branch', 'Completion Rate', 'Avg Rating'],
      performerData
    );
  }
  
  // Footer
  const pageHeight = doc.internal.pageSize.height;
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139); // RGB for secondary gray
  
  // Left side footer info
  doc.text(`Generated: ${format(new Date(), 'MM/dd/yyyy')}`, 15, pageHeight - 10);
  
  // Center footer info  
  const centerText = `${organizationData.name}${organizationData.email ? ' | ' + organizationData.email : ''}`;
  doc.text(centerText, doc.internal.pageSize.width / 2, pageHeight - 10, { align: 'center' });
  
  // Right side footer info
  doc.text('Page 1 of 1', doc.internal.pageSize.width - 15, pageHeight - 10, { align: 'right' });
  
  return doc;
};

// CRM Report Generator (Individual Employee)
export const generateCRMReport = async (crmData: any, organizationData: OrganizationBranding) => {
  const doc = new jsPDF();
  
  let currentY = addPDFHeader(doc, 'CRM PERFORMANCE REPORT', `${crmData.employeeName} - Lead Management Analysis`, organizationData);
  
  // Employee Information Section
  currentY = addSectionHeader(doc, currentY, 'Employee Information');
  currentY = addInfoBox(doc, currentY, [
    { label: 'Name', value: crmData.employeeName || 'N/A' },
    { label: 'Role', value: crmData.employeeRole || 'N/A' },
    { label: 'Department', value: crmData.departmentInfo?.departmentName || 'N/A' },
    { label: 'Branch', value: crmData.branchInfo?.branchName || 'N/A' },
    { label: 'Organization', value: organizationData.name }
  ]);
  
  // CRM Performance Metrics Section
  currentY = addSectionHeader(doc, currentY, 'CRM Performance Summary');
  currentY = addInfoBox(doc, currentY, [
    { label: 'Total Leads Assigned', value: crmData.totalLeads?.toString() || '0' },
    { label: 'Active Clients', value: crmData.activeClients?.toString() || '0', color: COLORS.success },
    { label: 'Lead Status', value: crmData.leadClients?.toString() || '0', color: COLORS.warning },
    { label: 'Prospect Status', value: crmData.prospectClients?.toString() || '0', color: COLORS.accent },
    { label: 'Conversion Rate', value: `${crmData.conversionRate || 0}%`, color: COLORS.primary },
    { label: 'Total Deal Value', value: `$${crmData.totalDealValue || 0}`, color: COLORS.success },
    { label: 'Average Deal Value', value: `$${crmData.avgDealValue || 0}` }
  ]);
  
  // Leads Breakdown by Status
  if (crmData.leadsByStatus) {
    currentY = addSectionHeader(doc, currentY, 'Lead Distribution by Status');
    const statusData = Object.entries(crmData.leadsByStatus).map(([status, count]: [string, any]) => [
      status,
      count.toString(),
      `${crmData.totalLeads > 0 ? ((count / crmData.totalLeads) * 100).toFixed(1) : 0}%`
    ]);
    
    currentY = addStyledTable(doc, currentY,
      ['Status', 'Count', 'Percentage'],
      statusData
    );
  }
  
  // Assigned Leads Table
  if (crmData.leads && crmData.leads.length > 0) {
    currentY = addSectionHeader(doc, currentY, 'Assigned Leads Details');
    const leadsData = crmData.leads.map((lead: any) => [
      lead.name || 'N/A',
      lead.company || 'N/A',
      lead.status || 'N/A',
      lead.assignedDate ? format(new Date(lead.assignedDate), 'MM/dd/yyyy') : 'N/A',
      lead.reachouts?.toString() || '0',
      lead.dealValue ? `$${lead.dealValue.toLocaleString()}` : '$0',
      lead.leadSource || 'N/A',
      lead.salesStage || 'N/A'
    ]);
    
    currentY = addStyledTable(doc, currentY,
      ['Lead Name', 'Company', 'Status', 'Date Assigned', 'Reachouts', 'Deal Value', 'Lead Source', 'Sales Stage'],
      leadsData
    );
  }
  
  // Footer
  const pageHeight = doc.internal.pageSize.height;
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  
  doc.text(`Generated: ${format(new Date(), 'MM/dd/yyyy')}`, 15, pageHeight - 10);
  const centerText = `${organizationData.name}${organizationData.email ? ' | ' + organizationData.email : ''}`;
  doc.text(centerText, doc.internal.pageSize.width / 2, pageHeight - 10, { align: 'center' });
  doc.text('Page 1 of 1', doc.internal.pageSize.width - 15, pageHeight - 10, { align: 'right' });
  
  return doc;
};

// CRM Collective Report Generator (Team/Organization)
export const generateCRMCollectiveReport = async (crmData: any, organizationData: OrganizationBranding) => {
  const doc = new jsPDF();
  
  let currentY = addPDFHeader(doc, 'CRM TEAM REPORT', `Organization-Wide CRM Performance Analysis`, organizationData);
  
  // Organization CRM Overview
  currentY = addSectionHeader(doc, currentY, 'CRM Overview');
  currentY = addInfoBox(doc, currentY, [
    { label: 'Organization', value: organizationData.name },
    { label: 'Total Team Members', value: crmData.totalTeamMembers?.toString() || '0' },
    { label: 'Total Leads', value: crmData.totalLeads?.toString() || '0' },
    { label: 'Active Clients', value: crmData.totalActiveClients?.toString() || '0' },
    { label: 'Lead Clients', value: crmData.totalLeadClients?.toString() || '0' },
    { label: 'Prospect Clients', value: crmData.totalProspectClients?.toString() || '0' }
  ]);
  
  // CRM Performance Summary
  currentY = addSectionHeader(doc, currentY, 'CRM Performance Summary');
  currentY = addInfoBox(doc, currentY, [
    { label: 'Overall Conversion Rate', value: `${crmData.avgConversionRate || 0}%`, color: COLORS.success },
    { label: 'Total Deal Value', value: `$${crmData.totalDealValue || 0}`, color: COLORS.success },
    { label: 'Average Deal Value', value: `$${crmData.avgDealValue || 0}`, color: COLORS.primary },
    { label: 'Top Conversion Rate', value: `${crmData.topConversionRate || 0}%`, color: COLORS.accent }
  ]);
  
  // Top CRM Performers
  if (crmData.topPerformers && crmData.topPerformers.length > 0) {
    currentY = addSectionHeader(doc, currentY, 'Top CRM Performers');
    const performerData = crmData.topPerformers.map((performer: any, index: number) => [
      (index + 1).toString(),
      performer.name || 'N/A',
      performer.role || 'N/A',
      performer.totalLeads?.toString() || '0',
      `${performer.conversionRate || 0}%`,
      `$${performer.totalDealValue || 0}`
    ]);
    
    currentY = addStyledTable(doc, currentY,
      ['Rank', 'Name', 'Role', 'Total Leads', 'Conversion Rate', 'Deal Value'],
      performerData
    );
  }
  
  // Team CRM Performance Table
  if (crmData.teamMembers && crmData.teamMembers.length > 0) {
    currentY = addSectionHeader(doc, currentY, 'Team CRM Performance');
    const teamData = crmData.teamMembers.map((member: any) => [
      member.name || 'N/A',
      member.role || 'N/A',
      member.totalLeads?.toString() || '0',
      member.activeClients?.toString() || '0',
      `${member.conversionRate || 0}%`,
      `$${member.totalDealValue || 0}`
    ]);
    
    currentY = addStyledTable(doc, currentY,
      ['Team Member', 'Role', 'Total Leads', 'Active Clients', 'Conversion Rate', 'Deal Value'],
      teamData
    );
  }
  
  // Footer
  const pageHeight = doc.internal.pageSize.height;
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  
  doc.text(`Generated: ${format(new Date(), 'MM/dd/yyyy')}`, 15, pageHeight - 10);
  const centerText = `${organizationData.name}${organizationData.email ? ' | ' + organizationData.email : ''}`;
  doc.text(centerText, doc.internal.pageSize.width / 2, pageHeight - 10, { align: 'center' });
  doc.text('Page 1 of 1', doc.internal.pageSize.width - 15, pageHeight - 10, { align: 'right' });
  
  return doc;
};

// Department Report Generator
export const generateDepartmentReport = async (departmentData: any, organizationData: OrganizationBranding) => {
  const doc = new jsPDF();
  
  let currentY = addPDFHeader(doc, 'DEPARTMENT REPORT', `${departmentData.name} Performance Analysis`, organizationData);
  
  // Department Information
  currentY = addSectionHeader(doc, currentY, 'Department Information');
  currentY = addInfoBox(doc, currentY, [
    { label: 'Department', value: departmentData.name || 'N/A' },
    { label: 'Branch', value: departmentData.branch?.name || 'N/A' },
    { label: 'Organization', value: organizationData.name },
    { label: 'Total Members', value: departmentData.totalMembers?.toString() || '0' },
    { label: 'Manager', value: departmentData.manager?.name || 'N/A' }
  ]);
  
  // Department Performance
  if (departmentData.metrics) {
    currentY = addSectionHeader(doc, currentY, 'Department Performance');
    currentY = addInfoBox(doc, currentY, [
      { label: 'Tasks Completed', value: departmentData.metrics.completedTasks?.toString() || '0' },
      { label: 'Completion Rate', value: `${departmentData.metrics.completionRate || 0}%`, color: COLORS.success },
      { label: 'Average Rating', value: departmentData.metrics.averageRating || 'N/A', color: COLORS.primary },
      { label: 'Department Revenue', value: `$${departmentData.metrics.totalRevenue || 0}`, color: COLORS.success }
    ]);
  }
  
  // Department Members Table
  if (departmentData.members && departmentData.members.length > 0) {
    currentY = addSectionHeader(doc, currentY, 'Department Members');
    const memberData = departmentData.members.map((member: any) => [
      member.name || 'Unknown Member',
      member.role || 'Employee',
      member.tasksCompleted?.toString() || '0',
      `${member.completionRate || 0}%`,
      member.averageRating || 'N/A'
    ]);
    
    currentY = addStyledTable(doc, currentY,
      ['Name', 'Role', 'Tasks Completed', 'Completion Rate', 'Avg Rating'],
      memberData
    );
  }
  
  // Footer
  const pageHeight = doc.internal.pageSize.height;
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139); // RGB for secondary gray
  
  // Left side footer info
  doc.text(`Generated: ${format(new Date(), 'MM/dd/yyyy')}`, 15, pageHeight - 10);
  
  // Center footer info  
  const centerText = `${organizationData.name}${organizationData.email ? ' | ' + organizationData.email : ''}`;
  doc.text(centerText, doc.internal.pageSize.width / 2, pageHeight - 10, { align: 'center' });
  
  // Right side footer info
  doc.text('Page 1 of 1', doc.internal.pageSize.width - 15, pageHeight - 10, { align: 'right' });
  
  return doc;
};