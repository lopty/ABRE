import React, { useState, useEffect, useRef, useMemo } from 'react';
import ReactDOM from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useApiOptimized as useApi, apiCallOptimized as apiCall } from '../hooks/useApiOptimized';
import { useAuth } from '../contexts/AuthContext';
import { useSubscription } from '../contexts/SubscriptionContext';
import { useCurrency } from '../contexts/CurrencyContext';
import CurrencySelector from '../components/CurrencySelector';
import EmailBuilder from '../components/EmailBuilder';
import toast from 'react-hot-toast';
import { 
  Building, 
  Plus, 
  Search, 
  ChevronDown, 
  Edit, 
  Trash2, 
  X, 
  Check,
  MoreHorizontal,
  Eye,
  Download,
  Upload,
  UserPlus,
  Phone,
  Mail,
  MapPin,
  DollarSign,
  MessageSquare,
  Clock,
  Calendar,
  Lightbulb,
  AlertTriangle,
  Bell,
  Zap,
  Users,
  ArrowRight,
  Paperclip,
  FileText,
  Image as ImageIcon
} from 'lucide-react';
import PremiumIcon from '../components/PremiumIcon';
import { CRMSmartSuggestionEngine, type CRMSuggestion } from '../utils/crmSmartSuggestions';
import { SmartCRMAssignmentEngine, type AssignmentSuggestion } from '../utils/crmAssignmentSuggestions';

const CRM: React.FC = () => {
  const navigate = useNavigate();
  const { user, token } = useAuth();
  const { isSubscribed } = useSubscription();
  const { formatCurrency, currentCurrency } = useCurrency();
  
  // Get subscription data
  const { data: subscriptionData } = useApi('/api/subscription');
  // Fetch branches for admin branch-targeting during import
  const { data: branchesData } = useApi('/api/branches');
  const branches = (branchesData as any[]) || [];
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showReachOutModal, setShowReachOutModal] = useState(false);
  const [showReachOutTrackingModal, setShowReachOutTrackingModal] = useState(false);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [selectedClient, setSelectedClient] = useState<any>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const [showSendToLeadsModal, setShowSendToLeadsModal] = useState(false);
  const [sendToLeadsClient, setSendToLeadsClient] = useState<any>(null);
  const [sendToLeadsDealType, setSendToLeadsDealType] = useState('secondary');
  const [isSendingToLeads, setIsSendingToLeads] = useState(false);
  const [showContactModal, setShowContactModal] = useState(false);
  const [contactModalClient, setContactModalClient] = useState<any>(null);
  const [showMessageModal, setShowMessageModal] = useState(false);
  const [selectedClientsForMessage, setSelectedClientsForMessage] = useState<string[]>([]);
  const [messageData, setMessageData] = useState({ subject: '', body: '' });
  const [fromDisplayName, setFromDisplayName] = useState('');
  const [sectionsJson, setSectionsJson] = useState('[]');
  const [emailBgColor, setEmailBgColor] = useState('#f4f6f8');
  const [builderKey, setBuilderKey] = useState(0);
  const [savedTemplates, setSavedTemplates] = useState<any[]>([]);
  const [showTemplates, setShowTemplates] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [templateName, setTemplateName] = useState('');
  const [isSavingTemplate, setIsSavingTemplate] = useState(false);
  const [recipientSearchQuery, setRecipientSearchQuery] = useState('');
  const [recipientStatusFilter, setRecipientStatusFilter] = useState('all');
  const [recipientCompanyFilter, setRecipientCompanyFilter] = useState('all');
  const [recipientSourceFilter, setRecipientSourceFilter] = useState('all');
  const [recipientCountryFilter, setRecipientCountryFilter] = useState('all');
  const [recipientTagFilter, setRecipientTagFilter] = useState('all');
  const [recipientBranchFilter, setRecipientBranchFilter] = useState('all');
  const [isSendingMessage, setIsSendingMessage] = useState(false);
  const [isCraftingEmail, setIsCraftingEmail] = useState(false);
  const [emailContext, setEmailContext] = useState('');
  const [emailAttachments, setEmailAttachments] = useState<{ filename: string; data: string; contentType: string; size: number }[]>([]);
  const attachmentInputRef = useRef<HTMLInputElement>(null);
  const [sendRate, setSendRate] = useState(0); // 0 = immediate
  const [ccEmails, setCcEmails] = useState<string[]>([]);
  const [bccEmails, setBccEmails] = useState<string[]>([]);
  const [ccInput, setCcInput] = useState('');
  const [bccInput, setBccInput] = useState('');
  const [isOutreach, setIsOutreach] = useState(false);
  const [outreachCampaignName, setOutreachCampaignName] = useState('');
  const [activeCampaigns, setActiveCampaigns] = useState<any[]>([]);
  const [showCampaigns, setShowCampaigns] = useState(false);
  
  // Tag colors for visual distinction
  const tagColors = [
    { bg: 'bg-purple-500/15', text: 'text-purple-700', border: 'border-purple-500/30' },
    { bg: 'bg-blue-500/15', text: 'text-blue-700', border: 'border-blue-500/30' },
    { bg: 'bg-emerald-500/15', text: 'text-emerald-700', border: 'border-emerald-500/30' },
    { bg: 'bg-amber-500/15', text: 'text-amber-700', border: 'border-amber-500/30' },
    { bg: 'bg-pink-500/15', text: 'text-pink-700', border: 'border-pink-500/30' },
    { bg: 'bg-cyan-500/15', text: 'text-cyan-700', border: 'border-cyan-500/30' },
    { bg: 'bg-orange-500/15', text: 'text-orange-700', border: 'border-orange-500/30' },
    { bg: 'bg-rose-500/15', text: 'text-rose-700', border: 'border-rose-500/30' },
  ];
  
  const getTagColor = (tag: string, index: number) => {
    const colorIndex = index % tagColors.length;
    return tagColors[colorIndex];
  };

  const handleSendToLeads = async () => {
    if (!sendToLeadsClient) return;
    setIsSendingToLeads(true);
    try {
      await apiCall('/api/leads', {
        method: 'POST',
        body: { clientId: sendToLeadsClient.id, dealType: sendToLeadsDealType },
        token: token!,
      });
      toast.success(`${sendToLeadsClient.name} added to Leads`);
      setShowSendToLeadsModal(false);
      setSendToLeadsClient(null);
    } catch (error: any) {
      if (error.message?.includes('409') || error.message?.includes('already') || error.message?.includes('conflict')) {
        toast.error('This client already has a lead with that deal type');
      } else {
        toast.error(error.message || 'Failed to create lead');
      }
    } finally {
      setIsSendingToLeads(false);
    }
  };
  
  // Smart suggestions state
  const [crmSuggestions, setCrmSuggestions] = useState<CRMSuggestion[]>([]);
  const [dismissedSuggestions, setDismissedSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(true);
  
  // Assignment suggestions state
  const [assignmentSuggestions, setAssignmentSuggestions] = useState<AssignmentSuggestion[]>([]);
  const [showAssignmentHelp, setShowAssignmentHelp] = useState(true);
  
  // Filters and search
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [countryFilter, setCountryFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all'); // all, my_customers, assigned_customers, duplicates
  const [timeFilter, setTimeFilter] = useState('all'); // all, this_week, this_month, this_year
  const [temperatureFilter, setTemperatureFilter] = useState('all'); // all, hot, cold
  const [tagFilter, setTagFilter] = useState('all'); // all or specific tag
  const [branchFilter, setBranchFilter] = useState('all'); // all or specific branch id
  const [newTag, setNewTag] = useState('');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest'); // newest first by default
  const [currentPage, setCurrentPage] = useState(1);
  
  // Duplicate management
  const [selectedDuplicates, setSelectedDuplicates] = useState<string[]>([]);
  const [duplicateClients, setDuplicateClients] = useState<any[]>([]);
  const [loadingDuplicates, setLoadingDuplicates] = useState(false);
  const [clientsPerPage] = useState(12);
  
  // Form state - use current user's currency as default
  const [formData, setFormData] = useState({
    name: '',
    company: '',
    email: '',
    phone: '',
    country: '',
    address: '',
    industry: '',
    value: '0',
    currency: currentCurrency,
    status: 'lead' as 'lead' | 'prospect' | 'active' | 'inactive' | 'not_qualified',
    dealDescription: '',
    source: 'user_created' as 'user_created' | 'assigned',
    lastReachedOut: '',
    reachOutChannels: [] as string[],
    notes: '',
    leadTemperature: 'cold' as 'hot' | 'cold',
    tags: [] as string[],
    contactType: 'client' as string
  });
  
  // Assignment form
  const [assignmentData, setAssignmentData] = useState({
    assignedUserId: '',
    dealDescription: ''
  });
  
  // People copied on every "lead assigned to you" email (saved for the whole organization).
  const [emailCc, setEmailCc] = useState({ value: '', saved: '', canEdit: false });
  useEffect(() => {
    if (!showAssignModal || !token) return;
    apiCall('/api/leads/email-settings', { token })
      .then((r: any) => setEmailCc({ value: r.cc || '', saved: r.cc || '', canEdit: !!r.canEdit }))
      .catch(() => setEmailCc({ value: '', saved: '', canEdit: false }));
  }, [showAssignModal, token]);

  // CSV / Excel import
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [importBranchId, setImportBranchId] = useState<string>('all');

  // Communication channels
  const communicationChannels = [
    { id: 'email', label: 'Email', icon: Mail },
    { id: 'call', label: 'Call', icon: Phone },
    { id: 'whatsapp', label: 'WhatsApp', icon: MessageSquare },
    { id: 'sms', label: 'SMS', icon: MessageSquare },
    { id: 'physical_meet', label: 'Physical Meet', icon: MapPin }
  ];

  // Reach out form data
  const [reachOutData, setReachOutData] = useState({
    lastReachedOut: '',
    channels: [] as string[],
    notes: '',
    success: false
  });

  // Reach out tracking form data
  const [reachOutTrackingData, setReachOutTrackingData] = useState({
    scheduledDate: '',
    channel: 'email',
    notes: ''
  });
  
  // Data fetching
  const { data: clients, loading, error, refetch } = useApi('/api/crm/clients');
  const { data: users } = useApi('/api/users/team-members');
  const { data: stats } = useApi('/api/crm/stats');
  const { data: departments } = useApi('/api/departments');
  
  // Fetch duplicates when filter is set to duplicates (Admin only)
  const fetchDuplicates = async () => {
    if (sourceFilter !== 'duplicates' || user?.role !== 'Admin') return;
    
    setLoadingDuplicates(true);
    try {
      const response = await fetch('/api/crm/clients/duplicates', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await response.json();
      setDuplicateClients(data.duplicates || []);
    } catch (error) {
      console.error('Error fetching duplicates:', error);
      toast.error('Failed to fetch duplicates');
    } finally {
      setLoadingDuplicates(false);
    }
  };
  
  // Fetch duplicates when sourceFilter changes to duplicates
  useEffect(() => {
    if (sourceFilter === 'duplicates') {
      // Check if user is admin, if not reset filter
      if (user?.role !== 'Admin') {
        setSourceFilter('all');
        return;
      }
      fetchDuplicates();
    }
  }, [sourceFilter, token, user?.role]);
  
  // Reset form when modal closes
  useEffect(() => {
    if (!showCreateModal && !showEditModal) {
      setFormData({
        name: '',
        company: '',
        email: '',
        phone: '',
        country: '',
        address: '',
        industry: '',
        value: '0',
        currency: 'USD',
        status: 'lead',
        dealDescription: '',
        source: 'user_created',
        lastReachedOut: '',
        reachOutChannels: [],
        notes: '',
        leadTemperature: 'cold',
        tags: [],
        contactType: 'client'
      });
    }
  }, [showCreateModal, showEditModal]);

  // Generate smart suggestions
  useEffect(() => {
    if (clients && users && user) {
      const engine = new CRMSmartSuggestionEngine(clients, users, user);
      const newSuggestions = engine.generateSuggestions();
      
      // Filter out dismissed suggestions
      const activeSuggestions = newSuggestions.filter(s => !dismissedSuggestions.includes(s.id));
      
      setCrmSuggestions(activeSuggestions);
    }
  }, [clients, users, user, dismissedSuggestions]);

  // Helper functions for smart suggestions
  const dismissSuggestion = (suggestionId: string) => {
    setDismissedSuggestions(prev => [...prev, suggestionId]);
  };

  const getSuggestionIcon = (type: string) => {
    switch (type) {
      case 'follow_up': return <Clock className="w-4 h-4" />;
      case 'priority': return <AlertTriangle className="w-4 h-4" />;
      case 'conversion': return <Zap className="w-4 h-4" />;
      case 'assignment': return <UserPlus className="w-4 h-4" />;
      case 'temperature': return <Lightbulb className="w-4 h-4" />;
      case 'channel': return <MessageSquare className="w-4 h-4" />;
      case 'timing': return <Calendar className="w-4 h-4" />;
      case 'workload': return <Users className="w-4 h-4" />;
      default: return <Lightbulb className="w-4 h-4" />;
    }
  };

  const getSuggestionColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'border-red-400/40 bg-red-500/8';
      case 'medium': return 'border-amber-400/40 bg-amber-500/8';
      case 'low': return 'border-blue-400/40 bg-blue-500/8';
      default: return 'border-[var(--theme-border)] bg-[var(--theme-bg-tertiary)]';
    }
  };
  
  // Check for duplicates before creating
  const checkForDuplicatesBeforeSubmit = async (email: string, phone: string) => {
    if (!email && !phone) return false;
    
    try {
      const response = await fetch('/api/crm/clients/check-duplicates', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ email, phone })
      });
      
      const data = await response.json();
      return data.hasDuplicates ? data.duplicates : false;
    } catch (error) {
      console.error('Error checking duplicates:', error);
      return false;
    }
  };

  const handleCreateClient = async (e: React.FormEvent, ignoreDuplicates = false) => {
    e.preventDefault();
    
    console.log('Form submission started with data:', formData);
    
    if (!formData.name || !formData.company || !formData.email) {
      toast.error('Please fill in all required fields');
      return;
    }
    
    // Check for duplicates first (unless explicitly ignoring)
    if (!ignoreDuplicates && (formData.email || formData.phone)) {
      const duplicates = await checkForDuplicatesBeforeSubmit(formData.email, formData.phone);
      if (duplicates && duplicates.length > 0) {
        const duplicateInfo = duplicates.map((d: any) => `${d.name} (${d.company})`).join(', ');
        const shouldProceed = window.confirm(
          `⚠️ Potential Duplicate Found!\n\n` +
          `A client with this ${formData.email && duplicates.some((d: any) => d.email?.toLowerCase() === formData.email.toLowerCase()) ? 'email' : 'phone number'} already exists:\n` +
          `${duplicateInfo}\n\n` +
          `Do you want to proceed and create this client anyway?`
        );
        
        if (!shouldProceed) {
          setIsSubmitting(false);
          return;
        }
      }
    }
    
    setIsSubmitting(true);
    
    try {
      const dataToSubmit = {
        ...formData,
        value: parseFloat(formData.value || '0').toString(),
        currency: currentCurrency
      };
      
      console.log('Sending client data:', dataToSubmit);
      
      await apiCall('/api/crm/clients', {
        method: 'POST',
        body: dataToSubmit,
        token: token!
      });
      
      toast.success('Client created successfully!');
      setShowCreateModal(false);
      // Reset form for next use
      setFormData({
        name: '',
        company: '',
        email: '',
        phone: '',
        country: '',
        address: '',
        industry: '',
        value: '0',
        currency: currentCurrency,
        status: 'lead' as 'lead' | 'prospect' | 'active' | 'inactive' | 'not_qualified',
        dealDescription: '',
        source: 'user_created' as 'user_created' | 'assigned',
        lastReachedOut: '',
        reachOutChannels: [] as string[],
        notes: '',
        leadTemperature: 'cold' as 'hot' | 'cold',
        tags: [] as string[]
      });
      refetch();
    } catch (error: any) {
      console.error('Client creation error:', error);
      toast.error(error.message || 'Failed to create client');
    } finally {
      setIsSubmitting(false);
    }
  };
  
  const handleEditClient = async (e: React.FormEvent, ignoreDuplicates = false) => {
    e.preventDefault();
    
    if (!selectedClient) return;
    
    if (!formData.name || !formData.company || !formData.email) {
      toast.error('Please fill in all required fields');
      return;
    }
    
    // Check for duplicates first (unless explicitly ignoring) and only if email/phone changed
    if (!ignoreDuplicates && (formData.email || formData.phone)) {
      const emailChanged = formData.email !== selectedClient.email;
      const phoneChanged = formData.phone !== selectedClient.phone;
      
      if (emailChanged || phoneChanged) {
        const duplicates = await checkForDuplicatesBeforeSubmit(formData.email, formData.phone);
        if (duplicates && duplicates.length > 0) {
          // Filter out the current client from duplicates
          const otherDuplicates = duplicates.filter((d: any) => d.id !== selectedClient.id);
          
          if (otherDuplicates.length > 0) {
            const duplicateInfo = otherDuplicates.map((d: any) => `${d.name} (${d.company})`).join(', ');
            const shouldProceed = window.confirm(
              `⚠️ Potential Duplicate Found!\n\n` +
              `Another client with this ${emailChanged ? 'email' : 'phone number'} already exists:\n` +
              `${duplicateInfo}\n\n` +
              `Do you want to proceed and update this client anyway?`
            );
            
            if (!shouldProceed) {
              setIsSubmitting(false);
              return;
            }
          }
        }
      }
    }
    
    setIsSubmitting(true);
    
    try {
      const dataToSubmit = {
        ...formData,
        value: parseFloat(formData.value || '0').toString(),
        currency: currentCurrency
      };
      
      console.log('Sending edit data:', dataToSubmit);
      
      await apiCall(`/api/crm/clients/${selectedClient.id}`, {
        method: 'PUT',
        body: dataToSubmit,
        token: token!
      });
      
      toast.success('Client updated successfully!');
      setShowEditModal(false);
      refetch();
    } catch (error: any) {
      toast.error(error.message || 'Failed to update client');
    } finally {
      setIsSubmitting(false);
    }
  };
  
  const handleDeleteClient = async (clientId: string) => {
    if (window.confirm('Are you sure you want to delete this client?')) {
      try {
        await apiCall(`/api/crm/clients/${clientId}`, {
          method: 'DELETE',
          token: token!
        });
        
        toast.success('Client deleted successfully!');
        refetch();
      } catch (error: any) {
        toast.error(error.message || 'Failed to delete client');
      }
    }
  };
  
  const handleAssignClient = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedClient || !assignmentData.assignedUserId) return;
    
    setIsSubmitting(true);
    
    try {
      // Save a changed CC list first, so this email already includes it.
      if (emailCc.canEdit && emailCc.value.trim() !== emailCc.saved.trim()) {
        await apiCall('/api/leads/email-settings', { method: 'PUT', body: { cc: emailCc.value }, token: token! });
      }
      const result: any = await apiCall(`/api/crm/clients/${selectedClient.id}/assign`, {
        method: 'PUT',
        body: {
          userId: assignmentData.assignedUserId,
          dealDescription: assignmentData.dealDescription
        },
        token: token!
      });
      
      toast.success('Client assigned successfully!');
      const mail = result?.assignmentEmail;
      if (mail?.sent) toast.success(mail.cc.length ? `Email sent, copying ${mail.cc.join(', ')}` : 'Email sent to the new owner');
      else if (mail) toast.error(`Assigned, but no email went out. ${mail.reason || ''}`, { duration: 8000 });
      setShowAssignModal(false);
      refetch();
    } catch (error: any) {
      toast.error(error.message || 'Failed to assign client');
    } finally {
      setIsSubmitting(false);
    }
  };
  
  const handleCSVImport = async () => {
    if (!csvFile) {
      toast.error('Please select a file to import');
      return;
    }
    
    setIsSubmitting(true);
    const formData = new FormData();
    formData.append('file', csvFile);
    if (importBranchId) formData.append('branchId', importBranchId);
    
    try {
      const response = await fetch('/api/crm/clients/import', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        if (errorData.code === 'PRO_FEATURE_REQUIRED') {
          toast.error('Import requires Pro plan. Please upgrade to import clients from files.');
        } else {
          throw new Error(errorData.message || 'Import failed');
        }
        return;
      }
      
      const result = await response.json();
      const branchLabel = importBranchId === 'all'
        ? 'all branches'
        : (branches.find((b: any) => b.id === importBranchId)?.name || 'selected branch');
      toast.success(`Successfully imported ${result.imported} clients to ${branchLabel}${result.errorCount > 0 ? ` (${result.errorCount} skipped)` : ''}`);
      setShowImportModal(false);
      setCsvFile(null);
      setImportBranchId('all');
      refetch();
    } catch (error: any) {
      toast.error(error.message || 'Failed to import clients');
    } finally {
      setIsSubmitting(false);
    }
  };
  
  // Reset form and open create modal
  const openCreateModal = () => {
    setFormData({
      name: '',
      company: '',
      email: '',
      phone: '',
      country: '',
      address: '',
      industry: '',
      value: '0',
      currency: currentCurrency, // Use user's current currency
      status: 'lead' as 'lead' | 'prospect' | 'active' | 'inactive' | 'not_qualified',
      dealDescription: '',
      source: 'user_created' as 'user_created' | 'assigned',
      lastReachedOut: '',
      reachOutChannels: [] as string[],
      notes: '',
      leadTemperature: 'cold' as 'hot' | 'cold',
      tags: [] as string[],
      contactType: 'client'
    });
    setShowCreateModal(true);
  };

  const openEditModal = (client: any) => {
    setSelectedClient(client);
    
    setFormData({
      name: client.name,
      company: client.company,
      email: client.email,
      phone: client.phone || '',
      country: client.country || '',
      address: client.address || '',
      industry: client.industry || '',
      value: parseFloat(client.value || '0').toFixed(2),
      currency: currentCurrency,
      status: client.status,
      dealDescription: client.dealDescription || '',
      source: client.source || 'user_created',
      lastReachedOut: client.lastReachedOut || '',
      reachOutChannels: client.reachOutChannels || [],
      notes: client.notes || '',
      leadTemperature: client.leadTemperature || 'cold',
      tags: client.tags || [],
      contactType: client.contactType || 'client'
    });
    setShowEditModal(true);
  };

  // Quick status update function
  const handleQuickStatusUpdate = async (clientId: string, newStatus: string) => {
    try {
      await apiCall(`/api/crm/clients/${clientId}`, {
        method: 'PUT',
        body: { status: newStatus },
        token: token!
      });

      toast.success(`Status updated to ${newStatus}`);
      refetch();
    } catch (error: any) {
      toast.error('Failed to update status');
    }
  };

  // Open reach out modal
  const openReachOutModal = (client: any) => {
    setSelectedClient(client);
    setReachOutData({
      lastReachedOut: client.lastReachedOut ? new Date(client.lastReachedOut).toISOString().slice(0, 16) : '',
      channels: client.reachOutChannels || [],
      notes: client.notes || '',
      success: false
    });
    setShowReachOutModal(true);
  };

  // Open reach out tracking modal
  const openReachOutTrackingModal = (client: any) => {
    setSelectedClient(client);
    setReachOutTrackingData({
      scheduledDate: '',
      channel: 'email',
      notes: ''
    });
    setShowReachOutTrackingModal(true);
  };

  // Handle scheduling reach out
  const handleScheduleReachOut = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      // Validate future date
      const scheduledDate = new Date(reachOutTrackingData.scheduledDate);
      const now = new Date();
      
      if (scheduledDate <= now) {
        toast.error('Scheduled date must be in the future');
        setIsSubmitting(false);
        return;
      }

      // For now, we'll just show the success message and store in localStorage
      // In a real implementation, you'd save this to a separate scheduled appointments table
      const scheduledData = {
        clientId: selectedClient.id,
        scheduledDate: reachOutTrackingData.scheduledDate,
        channel: reachOutTrackingData.channel,
        notes: reachOutTrackingData.notes
      };
      
      // Store in localStorage for now (replace with proper API later)
      const existingScheduled = JSON.parse(localStorage.getItem('scheduledReachOuts') || '[]');
      const updatedScheduled = existingScheduled.filter((item: any) => item.clientId !== selectedClient.id);
      updatedScheduled.push(scheduledData);
      localStorage.setItem('scheduledReachOuts', JSON.stringify(updatedScheduled));

      toast.success(`Reach out scheduled for ${scheduledDate.toLocaleString()}`);
      setShowReachOutTrackingModal(false);
      refetch();
    } catch (error: any) {
      console.error('Scheduling error:', error);
      toast.error('Failed to schedule reach out');
    } finally {
      setIsSubmitting(false);
    }
  };



  // Handle reach out update
  const handleReachOutUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      // Validate and convert datetime string to proper Date object or null
      let lastReachedOutDate = null;
      if (reachOutData.lastReachedOut && reachOutData.lastReachedOut.trim()) {
        const selectedDate = new Date(reachOutData.lastReachedOut);
        const now = new Date();
        
        // Check if the selected date is in the future
        if (selectedDate > now) {
          toast.error('Last reached out date cannot be in the future');
          setIsSubmitting(false);
          return;
        }
        
        lastReachedOutDate = selectedDate.toISOString();
      }

      // First update the client's reach out information
      await apiCall(`/api/crm/clients/${selectedClient.id}`, {
        method: 'PUT',
        body: {
          lastReachedOut: reachOutData.lastReachedOut || null,
          reachOutChannels: reachOutData.channels,
          notes: reachOutData.notes
        },
        token: token!
      });

      // If a date was provided, record the reach out attempt
      if (reachOutData.lastReachedOut) {
        await apiCall('/api/crm/reach-out-attempts', {
          method: 'POST',
          body: {
            clientId: selectedClient.id,
            success: reachOutData.success,
            channel: reachOutData.channels[0] || 'email',
            notes: reachOutData.notes
          },
          token: token!
        });
      }

      toast.success('Reach out information updated!');
      setShowReachOutModal(false);
      refetch();
    } catch (error: any) {
      console.error('Reach out update error:', error);
      toast.error('Failed to update reach out information');
    } finally {
      setIsSubmitting(false);
    }
  };
  
  const openAssignModal = (client: any) => {
    setSelectedClient(client);
    setAssignmentData({
      assignedUserId: client.assignedUserId || '',
      dealDescription: client.dealDescription || ''
    });
    
    // Generate smart assignment suggestions
    if (users && clients && departments) {
      const assignmentEngine = new SmartCRMAssignmentEngine();
      const suggestions = assignmentEngine.generateAssignmentSuggestions(
        client,
        users,
        clients,
        departments
      );
      setAssignmentSuggestions(suggestions);
    }
    
    setShowAssignModal(true);
  };
  
  // Check user permissions based on your requirements
  const canCreateClient = true; // All users can create clients
  
  const canEditCoreDetails = (client: any) => {
    // Only Admins and Branch Managers can edit contact details (name, phone, email, etc.)
    return ['Admin', 'Branch Manager'].includes(user?.role || '');
  };
  
  const canUpdateStatus = (client: any) => {
    // All employees can update status, notes, meetings, but not contact details
    return true;
  };
  
  const canManageReachOut = (client: any) => {
    // All employees can manage reach out activities (schedule calls, update notes)
    return true;
  };
  
  const canReassignClient = (client: any) => {
    // Coordinators, Branch Managers, and Admins can reassign leads
    return ['Admin', 'Branch Manager', 'Coordinator'].includes(user?.role || '');
  };

  const canAnalyzeClient = (client: any) => {
    // If lead is not assigned, only the owner can analyze
    if (!client.assignedUserId) {
      return client.createdByUserId === user?.id || user?.role === 'Admin';
    }
    // If lead is assigned, only the assignee or admin can analyze
    return client.assignedUserId === user?.id || user?.role === 'Admin';
  };
  
  const canDeleteClient = (client: any) => {
    // Only Admins can delete leads
    return user?.role === 'Admin';
  };
  
  const canViewProgress = (client: any) => {
    // All users can view lead progress
    return true;
  };
  
  const canAssignClient = ['Admin', 'Branch Manager', 'Coordinator'].includes(user?.role || '');
  
  // Bulk delete duplicates functionality
  const handleBulkDeleteDuplicates = async () => {
    if (selectedDuplicates.length === 0) {
      toast.error('Please select duplicates to delete');
      return;
    }
    
    if (!window.confirm(`Are you sure you want to delete ${selectedDuplicates.length} duplicate clients?`)) {
      return;
    }
    
    try {
      const response = await fetch('/api/crm/clients/bulk', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ clientIds: selectedDuplicates })
      });
      
      const result = await response.json();
      
      if (response.ok) {
        toast.success(`Successfully deleted ${result.deletedCount} clients`);
        setSelectedDuplicates([]);
        fetchDuplicates(); // Refresh duplicates list
        refetch(); // Refresh main clients list
      } else {
        toast.error(result.message || 'Failed to delete clients');
      }
    } catch (error) {
      console.error('Error deleting duplicates:', error);
      toast.error('Failed to delete clients');
    }
  };
  
  // Handle duplicate selection
  const handleDuplicateSelection = (clientId: string, checked: boolean) => {
    if (checked) {
      setSelectedDuplicates(prev => [...prev, clientId]);
    } else {
      setSelectedDuplicates(prev => prev.filter(id => id !== clientId));
    }
  };
  
  // Handle select all duplicates
  const handleSelectAllDuplicates = (checked: boolean) => {
    if (checked) {
      setSelectedDuplicates(duplicateClients.map(client => client.id));
    } else {
      setSelectedDuplicates([]);
    }
  };

  // Filter clients based on current filters
  const filteredClients = sourceFilter === 'duplicates' ? duplicateClients : (clients ? clients.filter((client: any) => {
    const matchesSearch = 
      client.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      client.company.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (client.email && client.email.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (client.dealDescription && client.dealDescription.toLowerCase().includes(searchTerm.toLowerCase()));
    
    const matchesStatus = statusFilter === 'all' || client.status === statusFilter;
    const matchesCountry = countryFilter === 'all' || client.country === countryFilter;
    const matchesTemperature = temperatureFilter === 'all' || client.leadTemperature === temperatureFilter;
    const matchesTag = tagFilter === 'all' || (client.tags && client.tags.includes(tagFilter));
    
    // Source filtering (my customers vs assigned customers vs assignment tracking)
    let matchesSource = true;
    if (sourceFilter === 'my_customers') {
      matchesSource = client.createdByUserId === user?.id;
    } else if (sourceFilter === 'assigned_customers') {
      matchesSource = client.assignedUserId === user?.id;
    } else if (sourceFilter === 'assigned_by_me') {
      matchesSource = client.assignedByUserId === user?.id;
    } else if (sourceFilter === 'assigned_by_others') {
      matchesSource = client.assignedByUserId && client.assignedByUserId !== user?.id;
    } else if (sourceFilter === 'duplicates') {
      // This will be handled separately in filteredClients logic
      matchesSource = true;
    }
    
    // Time filtering
    let matchesTime = true;
    if (timeFilter !== 'all') {
      const clientDate = new Date(client.assignedAt || client.createdAt);
      const now = new Date();
      
      if (timeFilter === 'this_week') {
        const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        matchesTime = clientDate >= weekAgo;
      } else if (timeFilter === 'this_month') {
        matchesTime = clientDate.getMonth() === now.getMonth() && 
                     clientDate.getFullYear() === now.getFullYear();
      } else if (timeFilter === 'this_year') {
        matchesTime = clientDate.getFullYear() === now.getFullYear();
      }
    }
    
    const matchesBranch = branchFilter === 'all' || client.branchId === branchFilter;

    return matchesSearch && matchesStatus && matchesCountry && matchesTemperature && matchesTag && matchesSource && matchesTime && matchesBranch;
  }) : []);

  // Sort clients by creation date (newest first by default)
  const sortedClients = filteredClients.sort((a: any, b: any) => {
    const dateA = new Date(a.createdAt || a.assignedAt || 0).getTime();
    const dateB = new Date(b.createdAt || b.assignedAt || 0).getTime();
    
    if (sortOrder === 'newest') {
      return dateB - dateA; // Newest first
    } else {
      return dateA - dateB; // Oldest first
    }
  });
  
  // Get unique countries for filter
  const countries = clients ? Array.from(new Set(clients.map((c: any) => c.country).filter(Boolean))) as string[] : [];
  
  // Get unique tags for filter
  const allTags = clients ? Array.from(new Set(clients.flatMap((c: any) => c.tags || []).filter(Boolean))) as string[] : [];
  
  // Overview stats computed from filteredClients so branch/other filters are reflected instantly
  const overviewStats = useMemo(() => {
    const list = filteredClients as any[];
    const total = list.length;
    const active = list.filter((c: any) => c.status === 'active').length;
    const totalVal = list.reduce((s: number, c: any) => s + parseFloat(c.value || '0'), 0);
    const conversion = total > 0 ? Math.round((active / total) * 100) : 0;
    return { total, active, totalVal, conversion };
  }, [filteredClients]);

  // Pagination
  const totalPages = Math.ceil(sortedClients.length / clientsPerPage);
  const startIndex = (currentPage - 1) * clientsPerPage;
  const paginatedClients = sortedClients.slice(startIndex, startIndex + clientsPerPage);
  
  const getUserName = (userId: string, client?: any) => {
    // Use the assignedUserName field if available (from database join)
    if (client && client.assignedUserName) {
      return client.assignedUserName;
    }
    
    // Fallback to finding user in the users array
    const user = users?.find((u: any) => u.id === userId);
    return user ? user.name : 'Unknown User';
  };

  // Extract clean user message from notes (remove automatic timestamps)
  const getCleanNotes = (notes: string) => {
    if (!notes) return '';
    
    // Check if notes start with timestamp pattern (e.g., "8/17/2025, 8:31:46 AM - Successful call contact: ")
    const timestampPattern = /^\d{1,2}\/\d{1,2}\/\d{4},\s\d{1,2}:\d{2}:\d{2}\s(AM|PM)\s-\s(Successful|No response)\s\w+\scontact:\s/;
    
    if (timestampPattern.test(notes)) {
      // Extract just the user's message after the automatic prefix
      return notes.replace(timestampPattern, '').trim();
    }
    
    return notes.trim();
  };
  
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'lead': return 'bg-blue-500/15 text-blue-700 border border-blue-500/25';
      case 'prospect': return 'bg-amber-500/15 text-amber-700 border border-amber-500/25';
      case 'active': return 'bg-emerald-500/15 text-emerald-700 border border-emerald-500/25';
      case 'inactive': return 'bg-slate-500/15 text-slate-600 border border-slate-500/25';
      case 'not_qualified': return 'bg-red-500/15 text-red-700 border border-red-500/25';
      default: return 'bg-slate-500/15 text-slate-600 border border-slate-500/25';
    }
  };

  return (
    <>
      <div style={{ minHeight: '100vh', backgroundColor: 'var(--theme-bg-primary)' }}>
        {/* Header */}
        <header style={{ padding: '24px 32px 16px', borderBottom: '1px solid var(--theme-border-subtle)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <div>
                <h1 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--theme-text-primary)', margin: 0 }}>Clients</h1>
                <p style={{ fontSize: '12px', color: 'var(--theme-text-muted)', margin: '4px 0 0 0' }}>Client directory. Use Leads for qualification, Deals for transactions.</p>
              </div>
              <div style={{ 
                display: 'flex', alignItems: 'center', gap: '4px', 
                padding: '2px 6px', borderRadius: '4px', 
                backgroundColor: 'rgba(129,140,248,0.1)', 
                border: '1px solid rgba(129,140,248,0.2)' 
              }}>
                <span style={{ fontSize: '7px', fontWeight: 700, color: '#818cf8', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                  {clients?.length || 0} CLIENTS
                </span>
              </div>
              <p style={{ fontSize: '10px', color: 'var(--theme-text-dim)', fontWeight: 500, marginLeft: '8px' }}>
                Client relationship protocol.
              </p>
            </div>
            
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                onClick={() => setShowMessageModal(true)}
                style={{
                  padding: '6px 12px', backgroundColor: 'var(--theme-bg-primary)',
                  border: '1px solid rgba(129,140,248,0.3)', borderRadius: '8px',
                  fontSize: '8px', fontWeight: 700, color: '#818cf8',
                  textTransform: 'uppercase', letterSpacing: '0.1em', cursor: 'pointer'
                }}
              >
                <Mail className="w-3 h-3 inline-block mr-1.5" /> Message
              </button>
              <button
                onClick={() => setShowImportModal(true)}
                style={{
                  padding: '6px 12px', backgroundColor: 'var(--theme-bg-primary)',
                  border: '1px solid var(--theme-border)', borderRadius: '8px',
                  fontSize: '8px', fontWeight: 700, color: 'var(--theme-text-dim)',
                  textTransform: 'uppercase', letterSpacing: '0.1em', cursor: 'pointer'
                }}
              >
                <Upload className="w-3 h-3 inline-block mr-1.5" /> Import
              </button>
              {canCreateClient && (
                <button
                  onClick={openCreateModal}
                  style={{
                    padding: '8px 16px', backgroundColor: '#ffffff', color: '#000000',
                    border: 'none', borderRadius: '8px',
                    fontSize: '8px', fontWeight: 700,
                    textTransform: 'uppercase', letterSpacing: '0.1em', cursor: 'pointer'
                  }}
                >
                  <Plus className="w-3 h-3 inline-block mr-1.5" /> New Client
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Control Row */}
        <div style={{ 
          padding: '6px 32px', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          borderBottom: '1px solid var(--theme-border-subtle)', backgroundColor: 'var(--theme-border-subtle)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '24px', flex: 1 }}>
            <div style={{ position: 'relative', flex: 1, maxWidth: '200px' }}>
              <Search style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', width: '12px', height: '12px', color: 'var(--theme-text-dim)' }} />
              <input
                type="text"
                placeholder="Search..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{
                  width: '100%', backgroundColor: 'transparent', border: 'none',
                  padding: '4px 16px 4px 32px', fontSize: '11px', color: 'var(--theme-text-muted)', outline: 'none'
                }}
              />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <select
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value)}
                style={{
                  backgroundColor: 'var(--theme-bg-primary)', border: '1px solid var(--theme-border)',
                  borderRadius: '6px', padding: '4px 8px', fontSize: '8px', fontWeight: 700,
                  color: 'var(--theme-text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', cursor: 'pointer'
                }}
              >
                <option value="all">Source</option>
                <option value="my_customers">My Customers</option>
                <option value="assigned_customers">Assigned to Me</option>
                <option value="assigned_by_me">Assigned by Me</option>
                <option value="assigned_by_others">Assigned by Others</option>
                {user?.role === 'Admin' && <option value="duplicates">Duplicates</option>}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                style={{
                  backgroundColor: 'var(--theme-bg-primary)', border: '1px solid var(--theme-border)',
                  borderRadius: '6px', padding: '4px 8px', fontSize: '8px', fontWeight: 700,
                  color: 'var(--theme-text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', cursor: 'pointer'
                }}
              >
                <option value="all">Status</option>
                <option value="lead">Lead</option>
                <option value="prospect">Prospect</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="not_qualified">Not Qualified</option>
              </select>
              <select
                value={timeFilter}
                onChange={(e) => setTimeFilter(e.target.value)}
                style={{
                  backgroundColor: 'var(--theme-bg-primary)', border: '1px solid var(--theme-border)',
                  borderRadius: '6px', padding: '4px 8px', fontSize: '8px', fontWeight: 700,
                  color: 'var(--theme-text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', cursor: 'pointer'
                }}
              >
                <option value="all">Time</option>
                <option value="this_week">This Week</option>
                <option value="this_month">This Month</option>
                <option value="this_year">This Year</option>
              </select>
              {countries.length > 0 && (
                <select
                  value={countryFilter}
                  onChange={(e) => setCountryFilter(e.target.value)}
                  style={{
                    backgroundColor: 'var(--theme-bg-primary)', border: '1px solid var(--theme-border)',
                    borderRadius: '6px', padding: '4px 8px', fontSize: '8px', fontWeight: 700,
                    color: 'var(--theme-text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', cursor: 'pointer'
                  }}
                >
                  <option value="all">Country</option>
                  {countries.map((country) => (
                    <option key={country} value={country}>{country}</option>
                  ))}
                </select>
              )}
              <select
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest')}
                style={{
                  backgroundColor: 'var(--theme-bg-primary)', border: '1px solid var(--theme-border)',
                  borderRadius: '6px', padding: '4px 8px', fontSize: '8px', fontWeight: 700,
                  color: 'var(--theme-text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', cursor: 'pointer'
                }}
              >
                <option value="newest">Newest</option>
                <option value="oldest">Oldest</option>
              </select>
              <select
                value={tagFilter}
                onChange={(e) => setTagFilter(e.target.value)}
                style={{
                  backgroundColor: 'var(--theme-bg-primary)', border: '1px solid var(--theme-border)',
                  borderRadius: '6px', padding: '4px 8px', fontSize: '8px', fontWeight: 700,
                  color: 'var(--theme-text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', cursor: 'pointer'
                }}
                data-testid="select-tag-filter"
              >
                <option value="all">Tag</option>
                {allTags.map((tag) => (
                  <option key={tag} value={tag}>{tag}</option>
                ))}
              </select>
              {['Admin', 'Organization Owner'].includes(user?.role) && branches.length > 0 && (
                <select
                  value={branchFilter}
                  onChange={(e) => setBranchFilter(e.target.value)}
                  style={{
                    backgroundColor: branchFilter !== 'all' ? 'var(--theme-accent)' : 'var(--theme-bg-primary)',
                    border: '1px solid var(--theme-border)',
                    borderRadius: '6px', padding: '4px 8px', fontSize: '8px', fontWeight: 700,
                    color: branchFilter !== 'all' ? 'var(--theme-accent-on)' : 'var(--theme-text-muted)',
                    textTransform: 'uppercase', letterSpacing: '0.1em', cursor: 'pointer'
                  }}
                >
                  <option value="all">All Branches</option>
                  {branches.map((b: any) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              )}
            </div>
          </div>
        </div>
        
        <div style={{ padding: '0 32px' }}>

        {/* Stats Overview - Tasks Style */}
        <div className="meta-card" style={{ marginTop: '24px' }}>
          <div style={{ borderBottom: '1px solid var(--border-color)', padding: '16px 20px' }}>
            <h2 className="text-sm font-medium" style={{ color: 'var(--secondary-text-color)', textTransform: 'uppercase' }}>
              CLIENT OVERVIEW
              {branchFilter !== 'all' && (
                <span className="ml-2 normal-case text-[11px] font-normal opacity-60">
                  — {branches.find((b: any) => b.id === branchFilter)?.name}
                </span>
              )}
            </h2>
          </div>
          <div style={{ padding: '20px' }}>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div>
                <div className="text-sm font-medium" style={{ color: 'var(--secondary-text-color)' }}>Total Clients</div>
                <div className="flex items-center mt-2">
                  <div style={{ width: '4px', height: '16px', backgroundColor: '#6f42c1', marginRight: '8px', borderRadius: '2px' }}></div>
                  <span className="text-xl font-semibold" style={{ color: 'var(--primary-text-color)' }}>
                    {overviewStats.total}
                  </span>
                </div>
              </div>
              
              <div>
                <div className="text-sm font-medium" style={{ color: 'var(--secondary-text-color)' }}>Active Clients</div>
                <div className="flex items-center mt-2">
                  <div style={{ width: '4px', height: '16px', backgroundColor: '#42d787', marginRight: '8px', borderRadius: '2px' }}></div>
                  <span className="text-xl font-semibold" style={{ color: 'var(--primary-text-color)' }}>
                    {overviewStats.active}
                  </span>
                </div>
              </div>
              
              <div>
                <div className="text-sm font-medium" style={{ color: 'var(--secondary-text-color)' }}>Total Value</div>
                <div className="flex items-center mt-2">
                  <div style={{ width: '4px', height: '16px', backgroundColor: '#fd7e14', marginRight: '8px', borderRadius: '2px' }}></div>
                  <span className="text-xl font-semibold" style={{ color: 'var(--primary-text-color)' }}>
                    {formatCurrency(overviewStats.totalVal)}
                  </span>
                </div>
              </div>
              
              <div>
                <div className="text-sm font-medium" style={{ color: 'var(--secondary-text-color)' }}>Conversion Rate</div>
                <div className="flex items-center mt-2">
                  <div style={{ width: '4px', height: '16px', backgroundColor: '#1877f2', marginRight: '8px', borderRadius: '2px' }}></div>
                  <span className="text-xl font-semibold" style={{ color: 'var(--primary-text-color)' }}>
                    {overviewStats.conversion}%
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
          
          {/* Smart Suggestions and Reminder Notices */}
          {crmSuggestions.length > 0 && showSuggestions && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-[var(--theme-text-primary)] flex items-center">
                  <Lightbulb className="w-5 h-5 mr-2 text-yellow-500" />
                  Smart CRM Insights
                </h2>
                <button
                  onClick={() => setShowSuggestions(false)}
                  className="text-[var(--theme-text-muted)] hover:text-[var(--theme-text-primary)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {crmSuggestions.slice(0, 6).map((suggestion) => (
                  <div
                    key={suggestion.id}
                    className={`rounded-lg border-2 p-4 ${getSuggestionColor(suggestion.priority)}`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-start space-x-3">
                        <div className={`p-2 rounded-lg ${
                          suggestion.priority === 'high' ? 'bg-red-500/15 text-red-700' :
                          suggestion.priority === 'medium' ? 'bg-amber-500/15 text-amber-700' :
                          'bg-blue-500/15 text-blue-700'
                        }`}>
                          {suggestion.isReminder ? <Bell className="w-4 h-4" /> : getSuggestionIcon(suggestion.type)}
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center space-x-2 mb-1">
                            <h3 className="font-semibold text-[var(--theme-text-primary)] text-sm">
                              {suggestion.title}
                            </h3>
                            {suggestion.isReminder && (
                              <span className="bg-orange-500/15 text-orange-700 text-xs px-2 py-1 rounded-full font-medium">
                                Reminder
                              </span>
                            )}
                            <span className={`text-xs px-2 py-1 rounded-full font-medium ${
                              suggestion.priority === 'high' ? 'bg-red-500/15 text-red-700' :
                              suggestion.priority === 'medium' ? 'bg-amber-500/15 text-amber-700' :
                              'bg-blue-500/15 text-blue-700'
                            }`}>
                              {suggestion.priority}
                            </span>
                          </div>
                          <p className="text-[var(--theme-text-secondary)] text-sm mb-2">
                            {suggestion.description}
                          </p>
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-[var(--theme-text-muted)] bg-[var(--theme-bg-tertiary)] px-2 py-1 rounded">
                              For: {suggestion.targetRole === 'both' ? 'Assigners & Assignees' : 
                                    suggestion.targetRole === 'assigner' ? 'Lead Assigners' : 'Lead Assignees'}
                            </span>
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={() => dismissSuggestion(suggestion.id)}
                        className="ml-2 text-[var(--theme-text-muted)] hover:text-[var(--theme-text-primary)] flex-shrink-0"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              
              {crmSuggestions.length > 6 && (
                <div className="text-center">
                  <button className="text-[var(--theme-accent)] hover:text-[var(--theme-accent-hover)] text-sm font-medium">
                    View {crmSuggestions.length - 6} More Suggestions
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Duplicate Management Actions - Admin Only */}
        {sourceFilter === 'duplicates' && user?.role === 'Admin' && (
          <div className="bg-red-900/20 border border-red-800 rounded-lg p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-4">
                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    checked={selectedDuplicates.length === duplicateClients.length && duplicateClients.length > 0}
                    onChange={(e) => handleSelectAllDuplicates(e.target.checked)}
                    className="rounded border-gray-300 text-red-600 focus:ring-red-500"
                  />
                  <span className="text-sm font-medium text-red-200">
                    Select All ({duplicateClients.length} duplicates found)
                  </span>
                </div>
                {selectedDuplicates.length > 0 && (
                  <span className="text-sm text-red-600 dark:text-red-400">
                    {selectedDuplicates.length} selected
                  </span>
                )}
              </div>
              
              {selectedDuplicates.length > 0 && (
                <button
                  onClick={handleBulkDeleteDuplicates}
                  className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-medium transition-colors text-sm flex items-center space-x-2"
                >
                  <X className="h-4 w-4" />
                  <span>Delete Selected ({selectedDuplicates.length})</span>
                </button>
              )}
            </div>
            
            {duplicateClients.length === 0 && !loadingDuplicates && (
              <div className="mt-3 text-center text-green-600 dark:text-green-400">
                🎉 No duplicates found! Your client data is clean.
              </div>
            )}
          </div>
        )}

        {/* Client Table - Tasks Style */}
        <div className="meta-card">
          {/* Table Header */}
          <div style={{ borderBottom: '1px solid var(--border-color)', padding: '16px 20px' }}>
            <div className="hidden lg:grid lg:grid-cols-12 gap-3">
              {sourceFilter === 'duplicates' && (
                <div className="col-span-1 flex items-center text-xs font-medium" style={{ color: 'var(--secondary-text-color)', textTransform: 'uppercase' }}>
                  SELECT
                </div>
              )}
              <div className={`${sourceFilter === 'duplicates' ? 'col-span-2' : 'col-span-3'} flex items-center text-xs font-medium`} style={{ color: 'var(--secondary-text-color)', textTransform: 'uppercase' }}>
                CLIENT
              </div>
              <div className="col-span-2 flex items-center text-xs font-medium" style={{ color: 'var(--secondary-text-color)', textTransform: 'uppercase' }}>
                CONTACT
              </div>
              <div className="col-span-1 flex items-center text-xs font-medium" style={{ color: 'var(--secondary-text-color)', textTransform: 'uppercase' }}>
                STATUS
              </div>
              <div className="col-span-1 flex items-center text-xs font-medium" style={{ color: 'var(--secondary-text-color)', textTransform: 'uppercase' }}>
                VALUE
              </div>
              <div className="col-span-2 flex items-center text-xs font-medium" style={{ color: 'var(--secondary-text-color)', textTransform: 'uppercase' }}>
                LAST CONTACT
              </div>
              <div className="col-span-1 flex items-center text-xs font-medium" style={{ color: 'var(--secondary-text-color)', textTransform: 'uppercase' }}>
                ASSIGNED
              </div>
              <div className="col-span-1 flex items-center justify-center text-xs font-medium" style={{ color: 'var(--secondary-text-color)', textTransform: 'uppercase' }}>
                ACTIONS
              </div>
            </div>
          </div>
          
          {/* Table Body */}
          <div style={{ borderTop: '1px solid var(--border-color)' }}>
          
          {/* Mobile Header */}
          <div className="lg:hidden px-4 py-3">
            <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">
              CLIENTS
            </div>
          </div>
        </div>

        {/* Table Body */}
        <div className="divide-y divide-[var(--theme-border-subtle)]">
          {loading ? (
            <div className="px-6 py-8 text-center">
              <div className="text-[var(--theme-text-muted)]">Loading clients...</div>
            </div>
          ) : paginatedClients.length === 0 ? (
            <div className="px-6 py-8 text-center">
              <Building className="w-12 h-12 text-[var(--theme-text-dim)] mx-auto mb-4" />
              <h3 className="text-lg font-medium text-[var(--theme-text-primary)] mb-2">No clients found</h3>
              <p className="text-[var(--theme-text-muted)] mb-4">
                {filteredClients.length === 0 && clients?.length > 0 
                  ? "No clients match your current filters"
                  : "Start by adding your first client or importing from CSV"
                }
              </p>
              {filteredClients.length === 0 && clients?.length > 0 ? (
                <button
                  onClick={() => {
                    setSearchTerm('');
                    setStatusFilter('all');
                    setCountryFilter('all');
                    setSourceFilter('all');
                    setTimeFilter('all');
                    setTemperatureFilter('all');
                  }}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors text-sm"
                >
                  Clear Filters
                </button>
              ) : (
                <button
                  onClick={openCreateModal}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors text-sm"
                >
                  <Plus className="h-4 w-4 mr-2 inline" />
                  Add First Client
                </button>
              )}
            </div>
          ) : (
            paginatedClients.map((client: any) => (
              <div key={client.id} className="hover:bg-[var(--theme-card-hover)] transition-colors">
                {/* Desktop Layout */}
                <div className="hidden lg:grid lg:grid-cols-12 gap-3 px-6 py-4">
                  {sourceFilter === 'duplicates' && (
                    <div className="col-span-1 flex items-center">
                      <input
                        type="checkbox"
                        checked={selectedDuplicates.includes(client.id)}
                        onChange={(e) => handleDuplicateSelection(client.id, e.target.checked)}
                        className="rounded border-gray-300 text-red-600 focus:ring-red-500"
                      />
                    </div>
                  )}
                  <div className={sourceFilter === 'duplicates' ? "col-span-2" : "col-span-2"}>
                    <div className="flex items-start space-x-3">
                      <div className="w-10 h-10 bg-[var(--theme-bg-active)] rounded-lg flex items-center justify-center flex-shrink-0">
                        <Building className="w-5 h-5 text-[var(--theme-accent)]" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="text-xs font-medium truncate" style={{ color: 'var(--primary-text-color)' }}>{client.name}</h3>
                        <p className="text-xs truncate" style={{ color: 'var(--secondary-text-color)' }}>{client.company}</p>
                        {client.dealDescription && (
                          <p className="text-xs text-[var(--theme-text-dim)] italic truncate">{client.dealDescription}</p>
                        )}
                        {/* Tags display with colors */}
                        {client.tags && client.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {client.tags.slice(0, 3).map((tag: string, idx: number) => {
                              const colors = getTagColor(tag, idx);
                              return (
                                <span 
                                  key={idx} 
                                  className={`px-1.5 py-0.5 text-[10px] font-medium rounded border ${colors.bg} ${colors.text} ${colors.border}`}
                                >
                                  {tag}
                                </span>
                              );
                            })}
                            {client.tags.length > 3 && (
                              <span className="px-1.5 py-0.5 text-[10px] text-[var(--theme-text-dim)]">
                                +{client.tags.length - 3}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  
                  <div className="col-span-2 text-xs" style={{ color: 'var(--secondary-text-color)' }}>
                    <button
                      onClick={() => {
                        setContactModalClient(client);
                        setShowContactModal(true);
                      }}
                      className="flex items-center space-x-1 mb-1 hover:text-purple-400 transition-colors cursor-pointer"
                      title="Click to view full contact details"
                    >
                      <Mail className="w-3 h-3 flex-shrink-0" />
                      <span className="truncate text-xs max-w-[120px]">{client.email || 'N/A'}</span>
                      {client.emailBounced && (
                        <span className="ml-1 px-1 py-0.5 bg-red-500/20 text-red-400 text-[10px] font-semibold rounded border border-red-500/30 flex-shrink-0">BOUNCED</span>
                      )}
                    </button>
                    {client.phone && (
                      <button
                        onClick={() => {
                          setContactModalClient(client);
                          setShowContactModal(true);
                        }}
                        className="flex items-center space-x-1 mb-1 hover:text-purple-400 transition-colors cursor-pointer"
                        title="Click to view full contact details"
                      >
                        <Phone className="w-3 h-3 flex-shrink-0" />
                        <span className="truncate text-xs max-w-[100px]">{client.phone}</span>
                      </button>
                    )}
                    {client.country && (
                      <div className="flex items-center space-x-1">
                        <MapPin className="w-3 h-3 flex-shrink-0" />
                        <span className="truncate">{client.country}</span>
                      </div>
                    )}
                  </div>
                  
                  <div className="col-span-1">
                    {canUpdateStatus(client) ? (
                      <select
                        value={client.status}
                        onChange={(e) => handleQuickStatusUpdate(client.id, e.target.value)}
                        className={`w-full text-xs font-medium rounded-full px-2 py-1 border-0 ${getStatusColor(client.status)} focus:ring-2 focus:ring-blue-500 cursor-pointer`}
                      >
                        <option value="lead">Lead</option>
                        <option value="prospect">Prospect</option>
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                        <option value="not_qualified">Not Qualified</option>
                      </select>
                    ) : (
                      <span className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(client.status)}`} title={client.assignedUserId ? "Only assignee can update status" : "Assign lead first"}>
                        {client.status}
                      </span>
                    )}
                  </div>
                  
                  <div className="col-span-1 text-sm font-medium" style={{ color: 'var(--theme-text-primary)' }}>
                    {client.source === 'website' && !(parseFloat(client.value || '0') > 0) ? '-' : formatCurrency(parseFloat(client.value || '0'))}
                  </div>
                  
                  <div className="col-span-2 text-xs text-[var(--theme-text-muted)]">
                    {client.lastReachedOut ? (
                      <div>
                        <div className="flex items-center space-x-1 mb-1">
                          <Clock className="w-3 h-3 flex-shrink-0" />
                          <span className="truncate">{new Date(client.lastReachedOut).toLocaleString()}</span>
                        </div>
                        
                        {/* Show the notes/comments from the assignee instead of "Managed by assignee" */}
                        {client.notes && client.notes.trim() ? (
                          <div className="text-xs text-[var(--theme-text-muted)] italic mb-1 line-clamp-2" title={getCleanNotes(client.notes)}>
                            "{getCleanNotes(client.notes)}"
                          </div>
                        ) : !canManageReachOut(client) && canViewProgress(client) ? (
                          <div className="text-xs text-[var(--theme-text-dim)] italic mb-1">
                            No notes provided
                          </div>
                        ) : null}
                        
                        {canManageReachOut(client) && (
                          <button
                            onClick={() => openReachOutModal(client)}
                            className="inline-flex items-center space-x-1 text-blue-600 dark:text-blue-400 hover:underline text-xs"
                          >
                            <Edit className="w-3 h-3" />
                            <span>Update reach out</span>
                          </button>
                        )}
                        
                        {/* Reach Out Statistics and Lead Temperature */}
                        <div className="mt-2 flex items-center space-x-2 flex-wrap">
                          {/* Success Count */}
                          {(client.successfulReachOuts || 0) > 0 && (
                            <span className="inline-flex items-center text-xs font-medium px-2 py-1 rounded-full bg-emerald-500/15 text-emerald-700">
                              +{client.successfulReachOuts}
                            </span>
                          )}
                          
                          {/* Failure Count */}
                          {(client.unsuccessfulReachOuts || 0) > 0 && (
                            <span className="inline-flex items-center text-xs font-medium px-2 py-1 rounded-full bg-red-500/15 text-red-700">
                              +{client.unsuccessfulReachOuts}
                            </span>
                          )}
                          
                          {/* Lead Temperature */}
                          <span className={`text-xs font-medium px-2 py-1 rounded ${client.leadTemperature === 'hot' ? 'bg-red-500/15 text-red-700' : 'bg-blue-500/15 text-blue-700'}`}>
                            {client.leadTemperature === 'hot' ? 'Hot' : 'Cold'} Lead
                          </span>
                          
                          {/* Reach Out Method Icons */}
                          {client.reachOutChannels && client.reachOutChannels.length > 0 && (
                            <div className="flex items-center space-x-1">
                              {client.reachOutChannels.includes('email') && (
                                <div title="Email contact">
                                  <Mail className="w-3 h-3 text-[var(--theme-text-dim)]" />
                                </div>
                              )}
                              {client.reachOutChannels.includes('call') && (
                                <div title="Phone contact">
                                  <Phone className="w-3 h-3 text-[var(--theme-text-dim)]" />
                                </div>
                              )}
                              {client.reachOutChannels.includes('meeting') && (
                                <div title="Meeting contact">
                                  <Calendar className="w-3 h-3 text-[var(--theme-text-dim)]" />
                                </div>
                              )}
                              {client.reachOutChannels.includes('other') && (
                                <div title="Other contact">
                                  <MessageSquare className="w-3 h-3 text-[var(--theme-text-dim)]" />
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div>
                        {canManageReachOut(client) ? (
                          <button
                            onClick={() => openReachOutModal(client)}
                            className="inline-flex items-center space-x-1 text-[var(--theme-accent)] hover:underline text-xs"
                          >
                            <Edit className="w-3 h-3" />
                            <span>Update reach out</span>
                          </button>
                        ) : client.assignedUserId ? (
                          <span className="text-xs text-[var(--theme-text-dim)] italic">
                            Waiting for assignee to reach out
                          </span>
                        ) : (
                          <span className="text-xs text-[var(--theme-text-dim)] italic">
                            Assign lead first
                          </span>
                        )}
                        
                        {/* Reach Out Statistics and Lead Temperature */}
                        <div className="mt-2 flex items-center space-x-2 flex-wrap">
                          {/* Success Count */}
                          {(client.successfulReachOuts || 0) > 0 && (
                            <span className="inline-flex items-center text-xs font-medium px-2 py-1 rounded-full bg-emerald-500/15 text-emerald-700">
                              +{client.successfulReachOuts}
                            </span>
                          )}
                          
                          {/* Failure Count */}
                          {(client.unsuccessfulReachOuts || 0) > 0 && (
                            <span className="inline-flex items-center text-xs font-medium px-2 py-1 rounded-full bg-red-500/15 text-red-700">
                              +{client.unsuccessfulReachOuts}
                            </span>
                          )}
                          
                          {/* Lead Temperature */}
                          <span className={`text-xs font-medium px-2 py-1 rounded ${client.leadTemperature === 'hot' ? 'bg-red-500/15 text-red-700' : 'bg-blue-500/15 text-blue-700'}`}>
                            {client.leadTemperature === 'hot' ? 'Hot' : 'Cold'} Lead
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                  
                  <div className="col-span-1 text-sm text-[var(--theme-text-secondary)] truncate">
                    <div className="flex items-center space-x-2">
                      <span>{client.assignedUserId ? getUserName(client.assignedUserId, client) : 'Unassigned'}</span>
                      {client.assignedUserId && ((client.successfulAttempts || 0) + (client.failedAttempts || 0) > 0) && (
                        <div className="flex items-center space-x-1">
                          {(client.successfulAttempts || 0) > 0 && (
                            <span className="text-xs bg-emerald-500/15 text-emerald-700 px-1.5 py-0.5 rounded font-medium">
                              +{client.successfulAttempts}
                            </span>
                          )}
                          {(client.failedAttempts || 0) > 0 && (
                            <span className="text-xs bg-red-500/15 text-red-700 px-1.5 py-0.5 rounded font-medium">
                              -{client.failedAttempts}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                  
                  <div className="col-span-1 text-sm text-[var(--theme-text-secondary)] truncate">
                    <span>{client.assignedByUserName || (client.source === 'website' ? 'Website' : 'Self-created')}</span>
                  </div>
                  
                  <div className="col-span-2">
                    <div className="flex items-center space-x-1">
                      {canAnalyzeClient(client) && (
                        <button
                          onClick={() => navigate(`/workboard/${client.id}`)}
                          className="p-1.5 text-[var(--theme-text-muted)] hover:text-purple-600 transition-colors"
                          title="Analyze with Aria"
                        >
                          <Lightbulb className="w-4 h-4" />
                        </button>
                      )}
                      {canManageReachOut(client) && (
                        <div className="flex items-center space-x-1">
                          <button
                            onClick={() => openReachOutTrackingModal(client)}
                            className="p-1.5 text-[var(--theme-text-muted)] hover:text-blue-600 transition-colors"
                            title="Schedule reach out"
                          >
                            <Calendar className="w-4 h-4" />
                          </button>
                          {(() => {
                            const scheduled = JSON.parse(localStorage.getItem('scheduledReachOuts') || '[]').find((item: any) => item.clientId === client.id);
                            return scheduled ? (
                              <span className="text-xs text-blue-600 dark:text-blue-400 font-medium">
                                {new Date(scheduled.scheduledDate).toLocaleDateString()} {new Date(scheduled.scheduledDate).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                              </span>
                            ) : null;
                          })()}
                        </div>
                      )}
                      {canReassignClient(client) && (
                        <button
                          onClick={() => openAssignModal(client)}
                          className="p-1.5 text-[var(--theme-text-muted)] hover:text-emerald-600 transition-colors"
                          title="Reassign client"
                        >
                          <UserPlus className="w-4 h-4" />
                        </button>
                      )}
                      {/* 3-dot dropdown for Edit/Delete */}
                      {(canEditCoreDetails(client) || canDeleteClient(client)) && (
                        <div className="relative">
                          <button
                            onClick={() => setOpenDropdownId(openDropdownId === client.id ? null : client.id)}
                            className="p-1.5 text-[var(--theme-text-muted)] hover:text-[var(--theme-text-primary)] transition-colors"
                            title="More actions"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>
                          {openDropdownId === client.id && (
                            <>
                              <div 
                                className="fixed inset-0 z-40" 
                                onClick={() => setOpenDropdownId(null)}
                              />
                              <div className="absolute right-0 top-full mt-1 w-36 bg-[var(--theme-bg-primary)] border border-[var(--theme-border)] rounded-lg shadow-lg z-50 py-1">
                                {canEditCoreDetails(client) && (
                                  <button
                                    onClick={() => {
                                      openEditModal(client);
                                      setOpenDropdownId(null);
                                    }}
                                    className="w-full px-3 py-2 text-left text-sm text-[var(--theme-text-secondary)] hover:bg-[var(--theme-bg-hover)] flex items-center gap-2"
                                  >
                                    <Edit className="w-3.5 h-3.5" />
                                    Edit
                                  </button>
                                )}
                                {canDeleteClient(client) && (
                                  <button
                                    onClick={() => {
                                      handleDeleteClient(client.id);
                                      setOpenDropdownId(null);
                                    }}
                                    className="w-full px-3 py-2 text-left text-sm text-red-600 hover:bg-[var(--theme-bg-hover)] flex items-center gap-2"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    Delete
                                  </button>
                                )}
                              </div>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Mobile Layout */}
                <div className="lg:hidden px-4 py-4 border-b border-[var(--theme-border)]">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-start space-x-3 flex-1 min-w-0">
                      <div className="w-10 h-10 bg-[var(--theme-bg-active)] rounded-lg flex items-center justify-center flex-shrink-0">
                        <Building className="w-5 h-5 text-[var(--theme-accent)]" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="text-xs font-medium" style={{ color: 'var(--primary-text-color)' }}>{client.name}</h3>
                        <p className="text-xs" style={{ color: 'var(--secondary-text-color)' }}>{client.company}</p>
                        <p className="text-xs" style={{ color: 'var(--secondary-text-color)' }}>{formatCurrency(parseFloat(client.value || '0'))}</p>
                      </div>
                    </div>
                    
                    <div className="flex items-center space-x-2 flex-shrink-0">
                      {canUpdateStatus(client) ? (
                        <select
                          value={client.status}
                          onChange={(e) => handleQuickStatusUpdate(client.id, e.target.value)}
                          className={`text-xs font-medium rounded-full px-2 py-1 border-0 ${getStatusColor(client.status)} focus:ring-2 focus:ring-blue-500`}
                        >
                          <option value="lead">Lead</option>
                          <option value="prospect">Prospect</option>
                          <option value="active">Active</option>
                          <option value="inactive">Inactive</option>
                          <option value="not_qualified">Not Qualified</option>
                        </select>
                      ) : (
                        <span className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(client.status)}`} title={client.assignedUserId ? "Only assignee can update" : "Assign lead first"}>
                          {client.status}
                        </span>
                      )}
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between text-xs mb-3" style={{ color: 'var(--secondary-text-color)' }}>
                    <div className="flex items-center space-x-4">
                      {client.email && (
                        <div className="flex items-center space-x-1">
                          <Mail className="w-3 h-3" />
                          <span className="truncate max-w-[120px] text-xs">{client.email}</span>
                          {client.emailBounced && (
                            <span className="ml-1 px-1 py-0.5 bg-red-500/20 text-red-400 text-[10px] font-semibold rounded border border-red-500/30">BOUNCED</span>
                          )}
                        </div>
                      )}
                      {client.phone && (
                        <div className="flex items-center space-x-1">
                          <Phone className="w-3 h-3" />
                          <span>{client.phone}</span>
                        </div>
                      )}
                    </div>
                    
                    <div className="flex items-center space-x-2">
                      {client.assignedUserId && (
                        <div className="text-xs text-gray-400">
                          Assigned to {getUserName(client.assignedUserId, client)}
                        </div>
                      )}
                      
                      {/* Lead Temperature */}
                      <span className={`text-xs font-medium px-2 py-1 rounded ${client.leadTemperature === 'hot' ? 'bg-red-500/15 text-red-700' : 'bg-blue-500/15 text-blue-700'}`}>
                        {client.leadTemperature === 'hot' ? 'Hot' : 'Cold'}
                      </span>
                      
                      {/* Reach out stats */}
                      {client.assignedUserId && ((client.successfulReachOuts || 0) + (client.unsuccessfulReachOuts || 0) > 0) && (
                        <div className="flex items-center space-x-1">
                          {(client.successfulReachOuts || 0) > 0 && (
                            <span className="text-xs bg-emerald-500/15 text-emerald-700 px-2 py-1 rounded-full font-medium">
                              +{client.successfulReachOuts}
                            </span>
                          )}
                          {(client.unsuccessfulReachOuts || 0) > 0 && (
                            <span className="text-xs bg-red-500/15 text-red-700 px-2 py-1 rounded-full font-medium">
                              +{client.unsuccessfulReachOuts}
                            </span>
                          )}
                        </div>
                      )}
                      
                      {/* Mobile: Reach Out Method Icons */}
                      {client.reachOutChannels && client.reachOutChannels.length > 0 && (
                        <div className="flex items-center space-x-1">
                          {client.reachOutChannels.includes('email') && (
                            <div title="Email contact">
                              <Mail className="w-3 h-3 text-[var(--theme-text-dim)]" />
                            </div>
                          )}
                          {client.reachOutChannels.includes('call') && (
                            <div title="Phone contact">
                              <Phone className="w-3 h-3 text-[var(--theme-text-dim)]" />
                            </div>
                          )}
                          {client.reachOutChannels.includes('meeting') && (
                            <div title="Meeting contact">
                              <Calendar className="w-3 h-3 text-[var(--theme-text-dim)]" />
                            </div>
                          )}
                          {client.reachOutChannels.includes('other') && (
                            <div title="Other contact">
                              <MessageSquare className="w-3 h-3 text-[var(--theme-text-dim)]" />
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                  
                  {client.lastReachedOut && (
                    <div className="mb-3">
                      <div className="flex items-center space-x-1 text-xs text-[var(--theme-text-muted)] mb-1">
                        <Clock className="w-3 h-3" />
                        <span>Last: {new Date(client.lastReachedOut).toLocaleString()}</span>
                      </div>
                      
                      {/* Show the notes/comments from the assignee in mobile view */}
                      {client.notes && client.notes.trim() ? (
                        <div className="text-xs text-[var(--theme-text-muted)] italic mb-2" title={getCleanNotes(client.notes)}>
                          "{getCleanNotes(client.notes)}"
                        </div>
                      ) : (
                        <div className="text-xs text-[var(--theme-text-dim)] italic mb-2">
                          No notes provided
                        </div>
                      )}
                      
                      <div className="flex items-center space-x-1">
                        {client.reachOutChannels && client.reachOutChannels.length > 0 && (
                          client.reachOutChannels.slice(0, 4).map((channel: string) => {
                            const channelConfig = communicationChannels.find(c => c.id === channel);
                            return channelConfig ? (
                              <div
                                key={channel}
                                className="w-4 h-4 bg-[var(--theme-bg-active)] rounded-full flex items-center justify-center"
                                title={channelConfig.label}
                              >
                                <channelConfig.icon className="w-2.5 h-2.5 text-[var(--theme-accent)]" />
                              </div>
                            ) : null;
                          })
                        )}
                      </div>
                    </div>
                  )}
                  
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      {canEditCoreDetails(client) && (
                        <button
                          onClick={() => openEditModal(client)}
                          className="text-blue-600 dark:text-blue-400 hover:underline text-xs"
                        >
                          Edit Details
                        </button>
                      )}
                      {canManageReachOut(client) ? (
                        <>
                          <button
                            onClick={() => openReachOutModal(client)}
                            className="inline-flex items-center space-x-1 text-blue-600 dark:text-blue-400 hover:underline text-xs"
                          >
                            <Edit className="w-3 h-3" />
                            <span>Update reach out</span>
                          </button>
                          <div className="flex items-center space-x-2">
                            <button
                              onClick={() => openReachOutTrackingModal(client)}
                              className="inline-flex items-center space-x-1 text-green-600 dark:text-green-400 hover:underline text-xs"
                            >
                              <Calendar className="w-3 h-3" />
                              <span>Schedule</span>
                            </button>
                            {(() => {
                              const scheduled = JSON.parse(localStorage.getItem('scheduledReachOuts') || '[]').find((item: any) => item.clientId === client.id);
                              return scheduled ? (
                                <span className="text-xs text-blue-600 dark:text-blue-400 font-medium">
                                  {new Date(scheduled.scheduledDate).toLocaleDateString()} {new Date(scheduled.scheduledDate).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                                </span>
                              ) : null;
                            })()}
                          </div>

                        </>
                      ) : canViewProgress(client) && client.assignedUserId && (
                        <span className="text-xs text-gray-500 dark:text-gray-400 italic">
                          Activities managed by assignee
                        </span>
                      )}
                    </div>
                    
                    <div className="flex items-center space-x-2">
                      {canReassignClient(client) && (
                        <button
                          onClick={() => openAssignModal(client)}
                          className="p-1.5 text-gray-500 dark:text-gray-400 hover:text-green-600 dark:hover:text-green-400 transition-colors"
                          title="Reassign"
                        >
                          <UserPlus className="w-4 h-4" />
                        </button>
                      )}
                      {canDeleteClient(client) && (
                        <button
                          onClick={() => handleDeleteClient(client.id)}
                          className="p-1.5 text-gray-500 dark:text-gray-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (() => {
          const maxButtons = 10;
          const half = Math.floor(maxButtons / 2);
          let windowStart = Math.max(1, currentPage - half);
          let windowEnd = Math.min(totalPages, windowStart + maxButtons - 1);
          if (windowEnd - windowStart < maxButtons - 1) {
            windowStart = Math.max(1, windowEnd - maxButtons + 1);
          }
          const pageButtons: number[] = [];
          for (let p = windowStart; p <= windowEnd; p++) pageButtons.push(p);
          const btnBase = "px-3 py-1 rounded text-sm font-medium transition-colors";
          const btnActive = "bg-blue-600 text-white";
          const btnInactive = "text-[var(--theme-text-secondary)] hover:bg-[var(--theme-bg-hover)]";
          const btnDisabled = "text-[var(--theme-text-dim)] cursor-not-allowed";
          return (
            <div className="px-6 py-3 border border-[var(--theme-border)] rounded-lg">
              <div className="flex items-center justify-between">
                <div className="text-sm text-[var(--theme-text-muted)]">
                  Showing {startIndex + 1}–{Math.min(startIndex + clientsPerPage, sortedClients.length)} of {sortedClients.length} clients
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setCurrentPage((p: number) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className={`${btnBase} ${currentPage === 1 ? btnDisabled : btnInactive}`}
                  >&#8249;</button>
                  {windowStart > 1 && (
                    <>
                      <button onClick={() => setCurrentPage(1)} className={`${btnBase} ${btnInactive}`}>1</button>
                      {windowStart > 2 && <span className="px-1 text-[var(--theme-text-dim)] text-sm">…</span>}
                    </>
                  )}
                  {pageButtons.map((page: number) => (
                    <button
                      key={page}
                      onClick={() => setCurrentPage(page)}
                      className={`${btnBase} ${currentPage === page ? btnActive : btnInactive}`}
                    >{page}</button>
                  ))}
                  {windowEnd < totalPages && (
                    <>
                      {windowEnd < totalPages - 1 && <span className="px-1 text-[var(--theme-text-dim)] text-sm">…</span>}
                      <button onClick={() => setCurrentPage(totalPages)} className={`${btnBase} ${btnInactive}`}>{totalPages}</button>
                    </>
                  )}
                  <button
                    onClick={() => setCurrentPage((p: number) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    className={`${btnBase} ${currentPage === totalPages ? btnDisabled : btnInactive}`}
                  >&#8250;</button>
                </div>
              </div>
            </div>
          );
        })()}
        </div>
      </div>

      {/* Create Client Modal - Using Portal */}
      {showCreateModal && ReactDOM.createPortal(
        <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center py-8 px-4 overflow-y-auto z-[100000]">
          <div className="bg-[var(--theme-bg-primary)] rounded-lg w-full max-w-md h-fit shadow-xl border border-[var(--theme-border)] flex flex-col">
            <div className="flex justify-between items-center p-6 border-b border-[var(--theme-border)]">
              <h2 className="text-lg font-semibold text-[var(--theme-text-primary)]">Add New Client</h2>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-[var(--theme-text-muted)] hover:text-[var(--theme-text-primary)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-6">
              <form id="createClientForm" onSubmit={handleCreateClient} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Name *</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Enter client name"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Company *</label>
                <input
                  type="text"
                  required
                  value={formData.company}
                  onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Enter company name"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Email *</label>
                <input
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Enter email address"
                />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="phone" className="block text-sm font-medium text-gray-300 mb-1">
                    Phone (with country code)
                  </label>
                  <input
                    type="tel"
                    id="phone"
                    placeholder="+1 555 123 4567"
                    value={formData.phone}
                    onChange={(e) => {
                      const phone = e.target.value;
                      setFormData({ ...formData, phone });
                      // Auto-detect country from phone number country code
                      if (phone.startsWith('+') && !formData.country) {
                        const countryCode = phone.substring(0, 4).replace(/[^+\d]/g, '');
                        const countryMap: Record<string, string> = {
                          '+1': 'United States',
                          '+44': 'United Kingdom',
                          '+971': 'United Arab Emirates',
                          '+91': 'India',
                          '+86': 'China',
                          '+49': 'Germany',
                          '+33': 'France',
                          '+39': 'Italy',
                          '+34': 'Spain',
                          '+81': 'Japan',
                          '+82': 'South Korea',
                          '+61': 'Australia',
                          '+55': 'Brazil',
                          '+52': 'Mexico',
                          '+27': 'South Africa',
                          '+234': 'Nigeria',
                          '+254': 'Kenya',
                          '+233': 'Ghana',
                          '+966': 'Saudi Arabia',
                          '+65': 'Singapore',
                          '+60': 'Malaysia',
                          '+63': 'Philippines',
                          '+62': 'Indonesia',
                          '+7': 'Russia',
                          '+380': 'Ukraine',
                          '+48': 'Poland',
                          '+31': 'Netherlands',
                          '+32': 'Belgium',
                          '+41': 'Switzerland',
                          '+43': 'Austria',
                          '+46': 'Sweden',
                          '+47': 'Norway',
                          '+45': 'Denmark',
                          '+358': 'Finland',
                          '+353': 'Ireland',
                          '+351': 'Portugal',
                          '+30': 'Greece',
                          '+90': 'Turkey',
                          '+20': 'Egypt',
                          '+212': 'Morocco',
                          '+213': 'Algeria',
                          '+216': 'Tunisia',
                        };
                        // Check for 3-digit codes first, then 2-digit, then 1-digit
                        const detected = countryMap[countryCode.substring(0, 4)] || 
                                         countryMap[countryCode.substring(0, 3)] || 
                                         countryMap[countryCode.substring(0, 2)];
                        if (detected) {
                          setFormData(prev => ({ ...prev, country: detected }));
                        }
                      }
                    }}
                    className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Include + and country code for auto-detection</p>
                </div>
                
                <div>
                  <label htmlFor="country" className="block text-sm font-medium text-gray-300 mb-1">
                    Country
                  </label>
                  <input
                    type="text"
                    id="country"
                    value={formData.country}
                    onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              </div>
              
              <div>
                <label htmlFor="dealDescription" className="block text-sm font-medium text-gray-300 mb-1">
                  Deal Description
                </label>
                <input
                  type="text"
                  id="dealDescription"
                  placeholder="e.g., real estate buyer, software needs"
                  value={formData.dealDescription}
                  onChange={(e) => setFormData({ ...formData, dealDescription: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              <div>
                <label htmlFor="contactType" className="block text-sm font-medium text-gray-300 mb-1">
                  Contact Type
                </label>
                <select
                  id="contactType"
                  value={formData.contactType}
                  onChange={(e) => setFormData({ ...formData, contactType: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="client">Client</option>
                  <option value="landlord">Landlord</option>
                  <option value="developer">Developer</option>
                  <option value="maintenance_partner">Maintenance Partner</option>
                  <option value="vendor">Vendor</option>
                  <option value="supplier">Supplier</option>
                  <option value="other">Other</option>
                </select>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="status" className="block text-sm font-medium text-gray-300 mb-1">
                    Status
                  </label>
                  <select
                    id="status"
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                    className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="lead">Lead</option>
                    <option value="prospect">Prospect</option>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
                
                <div>
                  <label htmlFor="leadTemperature" className="block text-sm font-medium text-gray-300 mb-1">
                    Lead Temperature
                    <span className="ml-1 text-xs text-gray-500 dark:text-gray-400 cursor-help" title="Hot leads are highly interested and urgent. Cold leads are early stage or less engaged.">ℹ️</span>
                  </label>
                  <select
                    id="leadTemperature"
                    value={formData.leadTemperature}
                    onChange={(e) => setFormData({ ...formData, leadTemperature: e.target.value as 'hot' | 'cold' })}
                    className="w-full px-3 py-2 border border-gray-600 rounded-lg text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    style={{ backgroundColor: 'var(--card-bg-color)' }}
                  >
                    <option value="cold">Cold - Early stage/Less engaged</option>
                    <option value="hot">Hot - Highly interested/Urgent</option>
                  </select>
                </div>
              </div>
              
              {/* Tags Input */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">
                  Tags
                  <span className="ml-1 text-xs text-gray-500 dark:text-gray-400">Click preset or press Enter</span>
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {['Tenant', 'Car Renter', 'Buyer', 'Off-Plan Investor', 'VIP', 'Landlord', 'Developer'].map(preset => (
                    <button key={preset} type="button"
                      onClick={() => { if (!formData.tags.includes(preset)) setFormData({ ...formData, tags: [...formData.tags, preset] }); }}
                      className={`px-2 py-0.5 text-xs rounded-full border transition-colors ${formData.tags.includes(preset) ? 'bg-purple-600 border-purple-600 text-white' : 'border-purple-500/50 text-purple-400 hover:bg-purple-900/30'}`}>
                      {formData.tags.includes(preset) ? '✓' : '+'} {preset}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2 mb-2">
                  {formData.tags.map((tag, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 px-2 py-1 bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 text-xs rounded-full"
                    >
                      {tag}
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, tags: formData.tags.filter((_, i) => i !== idx) })}
                        className="hover:text-purple-900 dark:hover:text-purple-100"
                      >
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
                <input
                  type="text"
                  placeholder="Type a tag and press Enter"
                  className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const value = (e.target as HTMLInputElement).value.trim();
                      if (value && !formData.tags.includes(value)) {
                        setFormData({ ...formData, tags: [...formData.tags, value] });
                        (e.target as HTMLInputElement).value = '';
                      }
                    }
                  }}
                  onBlur={(e) => {
                    const value = e.target.value.trim();
                    if (value && !formData.tags.includes(value)) {
                      setFormData({ ...formData, tags: [...formData.tags, value] });
                      e.target.value = '';
                    }
                  }}
                  data-testid="input-tags"
                />
              </div>
              
              <div className="space-y-3">
                <label htmlFor="value" className="block text-sm font-medium text-gray-300">
                  Expected Deal Value
                </label>
                
                <div className="mb-2">
                  <span className="inline-flex items-center px-3 py-1.5 rounded-md bg-gray-700 border border-gray-600 text-sm font-medium text-gray-300">
                    AED — UAE Dirham
                  </span>
                </div>
                
                <input
                  type="number"
                  id="value"
                  min="0"
                  step="0.01"
                  value={formData.value}
                  onChange={(e) => setFormData({ ...formData, value: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Enter deal value in AED"
                />
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Enter the value in AED (UAE Dirham).
                </p>
              </div>
              
              </form>
            </div>
            
            <div className="flex-shrink-0 flex justify-end space-x-3 p-6 border-t border-[var(--theme-border)] bg-[var(--theme-bg-secondary)] rounded-b-lg">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 text-[var(--theme-text-secondary)] hover:bg-[var(--theme-bg-hover)] rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="createClientForm"
                disabled={isSubmitting}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors disabled:opacity-50"
              >
                {isSubmitting ? 'Creating...' : 'Add Client'}
              </button>
            </div>
          </div>
        </div>
      , document.body)}

      {/* Edit Client Modal - Redesigned with explicit dark mode */}
      {showEditModal && ReactDOM.createPortal(
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex justify-center py-8 px-4 overflow-y-auto z-[100000]">
          <div className="bg-[var(--theme-bg-primary)] rounded-xl border border-[var(--theme-bg-tertiary)] p-6 w-full max-w-lg h-fit shadow-2xl">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-lg font-semibold text-[var(--theme-text-primary)]">Edit Client</h2>
              <button
                onClick={() => setShowEditModal(false)}
                className="p-2 rounded-lg hover:bg-[var(--theme-bg-hover)] text-[var(--theme-text-muted)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <form onSubmit={handleEditClient} className="space-y-4">
              <div>
                <label htmlFor="edit-name" className="block text-sm font-medium text-gray-300 mb-2">
                  Name *
                </label>
                <input
                  type="text"
                  id="edit-name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg bg-[var(--theme-bg-secondary)] border-[var(--theme-bg-tertiary)] text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  required
                />
              </div>
              
              <div>
                <label htmlFor="edit-company" className="block text-sm font-medium text-gray-300 mb-2">
                  Company *
                </label>
                <input
                  type="text"
                  id="edit-company"
                  value={formData.company}
                  onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg bg-[var(--theme-bg-secondary)] border-[var(--theme-bg-tertiary)] text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  required
                />
              </div>
              
              <div>
                <label htmlFor="edit-email" className="block text-sm font-medium text-gray-300 mb-2">
                  Email *
                </label>
                <input
                  type="email"
                  id="edit-email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg bg-[var(--theme-bg-secondary)] border-[var(--theme-bg-tertiary)] text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  required
                />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="edit-phone" className="block text-sm font-medium text-gray-300 mb-2">
                    Phone (with country code)
                  </label>
                  <input
                    type="tel"
                    id="edit-phone"
                    placeholder="+1 555 123 4567"
                    value={formData.phone}
                    onChange={(e) => {
                      const phone = e.target.value;
                      setFormData({ ...formData, phone });
                      if (phone.startsWith('+') && !formData.country) {
                        const countryCode = phone.substring(0, 4).replace(/[^+\d]/g, '');
                        const countryMap: Record<string, string> = {
                          '+1': 'United States', '+44': 'United Kingdom', '+971': 'United Arab Emirates',
                          '+91': 'India', '+86': 'China', '+49': 'Germany', '+33': 'France',
                          '+39': 'Italy', '+34': 'Spain', '+81': 'Japan', '+82': 'South Korea',
                          '+61': 'Australia', '+55': 'Brazil', '+52': 'Mexico', '+27': 'South Africa',
                          '+234': 'Nigeria', '+254': 'Kenya', '+233': 'Ghana', '+966': 'Saudi Arabia',
                          '+65': 'Singapore', '+60': 'Malaysia', '+63': 'Philippines', '+62': 'Indonesia',
                          '+7': 'Russia', '+380': 'Ukraine', '+48': 'Poland', '+31': 'Netherlands',
                          '+32': 'Belgium', '+41': 'Switzerland', '+43': 'Austria', '+46': 'Sweden',
                          '+47': 'Norway', '+45': 'Denmark', '+358': 'Finland', '+353': 'Ireland',
                          '+351': 'Portugal', '+30': 'Greece', '+90': 'Turkey', '+20': 'Egypt',
                          '+212': 'Morocco', '+213': 'Algeria', '+216': 'Tunisia',
                        };
                        const detected = countryMap[countryCode.substring(0, 4)] || 
                                         countryMap[countryCode.substring(0, 3)] || 
                                         countryMap[countryCode.substring(0, 2)];
                        if (detected) setFormData(prev => ({ ...prev, country: detected }));
                      }
                    }}
                    className="w-full px-3 py-2 border rounded-lg bg-[var(--theme-bg-secondary)] border-[var(--theme-bg-tertiary)] text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  />
                </div>
                
                <div>
                  <label htmlFor="edit-country" className="block text-sm font-medium text-gray-300 mb-2">
                    Country
                  </label>
                  <input
                    type="text"
                    id="edit-country"
                    value={formData.country}
                    onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg bg-[var(--theme-bg-secondary)] border-[var(--theme-bg-tertiary)] text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  />
                </div>
              </div>
              
              <div>
                <label htmlFor="edit-contactType" className="block text-sm font-medium text-gray-300 mb-2">
                  Contact Type
                </label>
                <select
                  id="edit-contactType"
                  value={formData.contactType}
                  onChange={(e) => setFormData({ ...formData, contactType: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg bg-[var(--theme-bg-secondary)] border-[var(--theme-bg-tertiary)] text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                >
                  <option value="client">Client</option>
                  <option value="landlord">Landlord</option>
                  <option value="developer">Developer</option>
                  <option value="maintenance_partner">Maintenance Partner</option>
                  <option value="vendor">Vendor</option>
                  <option value="supplier">Supplier</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div>
                <label htmlFor="edit-dealDescription" className="block text-sm font-medium text-gray-300 mb-2">
                  Deal Description
                </label>
                <input
                  type="text"
                  id="edit-dealDescription"
                  placeholder="e.g., real estate buyer, software needs"
                  value={formData.dealDescription}
                  onChange={(e) => setFormData({ ...formData, dealDescription: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg bg-[var(--theme-bg-secondary)] border-[var(--theme-bg-tertiary)] text-white placeholder-gray-500 dark:placeholder-gray-400 focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="edit-status" className="block text-sm font-medium text-gray-300 mb-2">
                    Status
                  </label>
                  <select
                    id="edit-status"
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                    className="w-full px-3 py-2 border rounded-lg bg-[var(--theme-bg-secondary)] border-[var(--theme-bg-tertiary)] text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  >
                    <option value="lead">Lead</option>
                    <option value="prospect">Prospect</option>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
                
                <div>
                  <label htmlFor="edit-leadTemperature" className="block text-sm font-medium text-gray-300 mb-2">
                    Lead Temperature
                    <span className="ml-1 text-xs text-gray-500 dark:text-gray-400 cursor-help" title="Hot leads are highly interested and urgent. Cold leads are early stage or less engaged.">ℹ️</span>
                  </label>
                  <select
                    id="edit-leadTemperature"
                    value={formData.leadTemperature}
                    onChange={(e) => setFormData({ ...formData, leadTemperature: e.target.value as 'hot' | 'cold' })}
                    className="w-full px-3 py-2 border rounded-lg bg-[var(--theme-bg-secondary)] border-[var(--theme-bg-tertiary)] text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  >
                    <option value="cold">🧊 Cold - Early stage/Less engaged</option>
                    <option value="hot">🔥 Hot - Highly interested/Urgent</option>
                  </select>
                </div>
              </div>
              
              {/* Tags Input */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">
                  Tags
                  <span className="ml-1 text-xs text-gray-500 dark:text-gray-400">Click preset or press Enter</span>
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {['Tenant', 'Car Renter', 'Buyer', 'Off-Plan Investor', 'VIP', 'Landlord', 'Developer'].map(preset => (
                    <button key={preset} type="button"
                      onClick={() => { if (!formData.tags.includes(preset)) setFormData({ ...formData, tags: [...formData.tags, preset] }); }}
                      className={`px-2 py-0.5 text-xs rounded-full border transition-colors ${formData.tags.includes(preset) ? 'bg-purple-600 border-purple-600 text-white' : 'border-purple-500/50 text-purple-400 hover:bg-purple-900/30'}`}>
                      {formData.tags.includes(preset) ? '✓' : '+'} {preset}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2 mb-2">
                  {formData.tags.map((tag, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 px-2 py-1 bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 text-xs rounded-full"
                    >
                      {tag}
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, tags: formData.tags.filter((_, i) => i !== idx) })}
                        className="hover:text-purple-900 dark:hover:text-purple-100"
                      >
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
                <input
                  type="text"
                  placeholder="Type a tag and press Enter"
                  className="w-full px-3 py-2 border rounded-lg bg-[var(--theme-bg-secondary)] border-[var(--theme-bg-tertiary)] text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const value = (e.target as HTMLInputElement).value.trim();
                      if (value && !formData.tags.includes(value)) {
                        setFormData({ ...formData, tags: [...formData.tags, value] });
                        (e.target as HTMLInputElement).value = '';
                      }
                    }
                  }}
                  onBlur={(e) => {
                    const value = e.target.value.trim();
                    if (value && !formData.tags.includes(value)) {
                      setFormData({ ...formData, tags: [...formData.tags, value] });
                      e.target.value = '';
                    }
                  }}
                  data-testid="input-edit-tags"
                />
              </div>
              
              <div className="space-y-3">
                <label htmlFor="edit-value" className="block text-sm font-medium text-gray-300">
                  Expected Deal Value
                </label>
                
                <div className="mb-2">
                  <span className="inline-flex items-center px-3 py-1.5 rounded-md bg-[var(--theme-bg-secondary)] border border-[var(--theme-bg-tertiary)] text-sm font-medium text-gray-300">
                    AED — UAE Dirham
                  </span>
                </div>
                
                <input
                  type="number"
                  id="edit-value"
                  min="0"
                  step="0.01"
                  value={formData.value}
                  onChange={(e) => setFormData({ ...formData, value: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg bg-[var(--theme-bg-secondary)] border-[var(--theme-bg-tertiary)] text-white placeholder-gray-500 dark:placeholder-gray-400 focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  placeholder="Enter deal value in AED"
                />
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Enter the value in AED (UAE Dirham).
                </p>
              </div>
              
              <div className="flex gap-3 pt-4 border-t border-[var(--theme-bg-tertiary)]">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="flex-1 px-4 py-2 rounded-lg border border-[var(--theme-bg-tertiary)] bg-[var(--theme-bg-secondary)] text-gray-300 hover:bg-gray-800 font-medium text-sm transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-medium text-sm transition-colors disabled:opacity-50"
                >
                  {isSubmitting ? 'Updating...' : 'Update Client'}
                </button>
              </div>
            </form>
          </div>
        </div>
      , document.body)}

      {/* Enhanced Assign Client Modal with Smart Suggestions */}
      {showAssignModal && ReactDOM.createPortal(
        <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center py-8 px-4 overflow-y-auto z-[100000]">
          <div className="bg-[var(--theme-bg-primary)] rounded-lg p-6 w-full max-w-4xl h-fit shadow-2xl">
            <div className="flex justify-between items-center mb-6">
              <div>
                <h2 className="text-xl font-semibold text-[var(--theme-text-primary)]">Smart Assignment</h2>
                <p className="text-sm text-gray-400 mt-1">
                  AI-powered recommendations based on department, workload, and expertise
                </p>
              </div>
              <button
                onClick={() => setShowAssignModal(false)}
                className="text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Client Info Summary */}
            {selectedClient && (
              <div className="bg-gray-700 rounded-lg p-4 mb-6">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-medium text-white">{selectedClient.name}</h3>
                    <p className="text-sm text-gray-400">{selectedClient.company}</p>
                    <p className="text-sm text-gray-400">
                      Deal Value: {formatCurrency(parseFloat(selectedClient.value || '0'))}
                    </p>
                  </div>
                  <span className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(selectedClient.status)}`}>
                    {selectedClient.status}
                  </span>
                </div>
              </div>
            )}

            <form onSubmit={handleAssignClient} className="space-y-6">
              {/* Smart Suggestions Section */}
              {assignmentSuggestions.length > 0 && showAssignmentHelp && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-medium text-white flex items-center">
                      <Lightbulb className="w-5 h-5 mr-2 text-yellow-500" />
                      Smart Recommendations
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowAssignmentHelp(false)}
                      className="text-xs text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
                    >
                      Hide suggestions
                    </button>
                  </div>
                  
                  <div className="grid gap-3 max-h-80 overflow-y-auto">
                    {assignmentSuggestions.map((suggestion) => (
                      <div
                        key={suggestion.userId}
                        className={`p-4 rounded-lg border cursor-pointer transition-all ${
                          assignmentData.assignedUserId === suggestion.userId
                            ? 'border-blue-500 bg-blue-900/20'
                            : suggestion.isRecommended
                            ? 'border-green-200 bg-green-50 dark:border-green-700 dark:bg-green-900/20 hover:border-green-300'
                            : 'border-gray-600 hover:border-gray-300 dark:hover:border-gray-500'
                        }`}
                        onClick={() => setAssignmentData({ ...assignmentData, assignedUserId: suggestion.userId })}
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center space-x-2 mb-2">
                              <h4 className="font-medium text-white">
                                {suggestion.userName}
                              </h4>
                              <span className="text-xs text-gray-300 bg-gray-600 px-2 py-0.5 rounded">
                                {suggestion.userRole}
                              </span>
                              <span className="text-xs text-gray-400">
                                {suggestion.department}
                              </span>
                              {suggestion.isRecommended && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-green-900/30 text-green-300 dark:bg-green-900 dark:text-green-200">
                                  ⭐ Recommended
                                </span>
                              )}
                            </div>
                            
                            <div className="flex items-center space-x-4 mb-2 text-xs">
                              <div className="flex items-center space-x-1">
                                <div className={`w-2 h-2 rounded-full ${
                                  suggestion.workloadLevel === 'light' ? 'bg-green-400' :
                                  suggestion.workloadLevel === 'moderate' ? 'bg-yellow-400' : 'bg-red-400'
                                }`}></div>
                                <span className="text-gray-400">
                                  {suggestion.currentClients} clients ({suggestion.workloadLevel})
                                </span>
                              </div>
                              <span className="text-gray-400">
                                Avg Deal: ${suggestion.avgDealValue.toLocaleString()}
                              </span>
                              <span className="text-gray-400">
                                Success: {suggestion.successRate.toFixed(0)}%
                              </span>
                            </div>
                            
                            {suggestion.specialization.length > 0 && (
                              <div className="flex flex-wrap gap-1 mb-2">
                                {suggestion.specialization.map((spec, idx) => (
                                  <span key={idx} className="text-xs bg-blue-900/30 text-blue-300 dark:bg-blue-900 dark:text-blue-200 px-2 py-0.5 rounded">
                                    {spec}
                                  </span>
                                ))}
                              </div>
                            )}
                            
                            <div className="space-y-1">
                              {suggestion.reasons.map((reason, idx) => (
                                <p key={idx} className="text-xs text-gray-400">
                                  {reason}
                                </p>
                              ))}
                            </div>
                          </div>
                          
                          <div className="text-right">
                            <div className={`text-lg font-bold ${
                              suggestion.score >= 80 ? 'text-green-600' :
                              suggestion.score >= 60 ? 'text-yellow-600' : 'text-gray-500 dark:text-gray-400'
                            }`}>
                              {suggestion.score.toFixed(0)}
                            </div>
                            <div className="text-xs text-gray-500 dark:text-gray-400">Match Score</div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Manual Selection Fallback */}
              <div>
                <label htmlFor="assignee" className="block text-sm font-medium text-gray-300 mb-2">
                  {assignmentSuggestions.length > 0 ? 'Or manually select:' : 'Assign to Team Member'}
                </label>
                <select
                  id="assignee"
                  value={assignmentData.assignedUserId}
                  onChange={(e) => setAssignmentData({ ...assignmentData, assignedUserId: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required
                >
                  <option value="">Select team member</option>
                  {users?.map((user: any) => (
                    <option key={user.id} value={user.id}>
                      {user.name} ({user.role})
                    </option>
                  ))}
                </select>
              </div>
              
              <div>
                <label htmlFor="assign-dealDescription" className="block text-sm font-medium text-gray-300 mb-2">
                  Deal Description
                </label>
                <input
                  type="text"
                  id="assign-dealDescription"
                  placeholder="e.g., real estate buyer, software needs"
                  value={assignmentData.dealDescription}
                  onChange={(e) => setAssignmentData({ ...assignmentData, dealDescription: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              <div>
                <label htmlFor="assign-cc" className="block text-sm font-medium text-gray-300 mb-2">
                  CC on the assignment email
                </label>
                <input
                  type="text"
                  id="assign-cc"
                  placeholder="manager@company.com, director@company.com"
                  value={emailCc.value}
                  disabled={!emailCc.canEdit}
                  onChange={(e) => setEmailCc({ ...emailCc, value: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-60"
                />
                <p className="text-xs text-gray-400 mt-1">
                  {emailCc.canEdit ? 'Separate addresses with commas. Saved and used for every assignment.' : 'Only an admin or branch manager can change this.'}
                </p>
              </div>
              
              <div className="flex justify-end space-x-3 pt-4 border-t border-[var(--theme-border)]">
                <button
                  type="button"
                  onClick={() => setShowAssignModal(false)}
                  className="px-4 py-2 text-[var(--theme-text-secondary)] hover:bg-[var(--theme-bg-hover)] rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !assignmentData.assignedUserId}
                  className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium transition-colors disabled:opacity-50"
                >
                  {isSubmitting ? 'Assigning...' : 'Assign Client'}
                </button>
              </div>
            </form>
          </div>
        </div>
      , document.body)}

      {/* CSV Import Modal */}
      {showImportModal && ReactDOM.createPortal(
        <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center py-8 px-4 overflow-y-auto" style={{ zIndex: 100000 }}>
          <div className="bg-[var(--theme-bg-primary)] rounded-xl border border-[var(--theme-border)] p-6 w-full max-w-md h-fit shadow-2xl">
            <div className="flex justify-between items-center mb-5">
              <h2 className="text-lg font-semibold text-[var(--theme-text-primary)]">Import Clients</h2>
              <button
                onClick={() => { setShowImportModal(false); setCsvFile(null); setImportBranchId('all'); }}
                className="p-2 rounded-lg hover:bg-[var(--theme-bg-hover)] text-[var(--theme-text-muted)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="space-y-4">
              {subscriptionData?.plan === 'free' && (
                <div className="bg-purple-500/10 border border-purple-500/30 rounded-lg p-4">
                  <div className="flex items-center gap-2">
                    <PremiumIcon icon={Upload} className="h-4 w-4 text-purple-500" />
                    <span className="text-sm font-medium text-purple-700">Import - Pro Feature</span>
                  </div>
                  <p className="text-xs text-purple-600 mt-1">
                    Upgrade to Pro plan to import multiple clients from CSV or Excel files.
                  </p>
                </div>
              )}

              {/* Branch selector — admins only */}
              {['Admin', 'Organization Owner'].includes(user?.role) && branches.length > 0 && (
                <div>
                  <label className="block text-sm font-medium text-[var(--theme-text-secondary)] mb-2">
                    Target Branch
                  </label>
                  <select
                    value={importBranchId}
                    onChange={(e) => setImportBranchId(e.target.value)}
                    className="w-full px-3 py-2 border border-[var(--theme-border)] rounded-lg bg-[var(--theme-bg-secondary)] text-[var(--theme-text-primary)] focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="all">All Branches (org-wide, visible to all)</option>
                    {branches.map((b: any) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                  <p className="text-xs text-[var(--theme-text-muted)] mt-1">
                    Branch managers can only see clients assigned to their branch.
                  </p>
                </div>
              )}
              
              <div>
                <label className="block text-sm font-medium text-[var(--theme-text-secondary)] mb-2">
                  Supported Formats
                </label>
                <div className="text-xs text-[var(--theme-text-muted)] bg-[var(--theme-bg-secondary)] p-3 rounded-lg space-y-1">
                  <p className="font-semibold text-[var(--theme-text-secondary)]">Accepted: CSV (.csv) or Excel (.xlsx)</p>
                  <p className="font-medium mt-2">Required columns: <span className="font-normal">Name</span></p>
                  <p className="font-medium">Optional columns: <span className="font-normal">Company, Email, Phone, Country, Industry, Value, Status, Notes / DealDescription</span></p>
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-[var(--theme-text-secondary)] mb-2">
                  Select File
                </label>
                <input
                  type="file"
                  accept=".csv,.xlsx,.xls,.xlsm"
                  onChange={(e) => setCsvFile(e.target.files?.[0] || null)}
                  className="w-full px-3 py-2 border border-[var(--theme-border)] rounded-lg bg-[var(--theme-bg-secondary)] text-[var(--theme-text-primary)] focus:ring-2 focus:ring-blue-500"
                />
                {csvFile && (
                  <p className="text-xs text-[var(--theme-text-muted)] mt-1">Selected: {csvFile.name}</p>
                )}
              </div>
              
              <div className="flex justify-end space-x-3 pt-2">
                <button
                  type="button"
                  onClick={() => { setShowImportModal(false); setCsvFile(null); setImportBranchId('all'); }}
                  className="px-4 py-2 text-[var(--theme-text-secondary)] hover:bg-[var(--theme-bg-hover)] rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    if (subscriptionData?.plan === 'free') {
                      toast.error('Import requires Pro plan. Please upgrade to import clients from files.');
                      return;
                    }
                    handleCSVImport();
                  }}
                  disabled={!csvFile || isSubmitting}
                  className={`px-4 py-2 rounded-lg font-medium transition-colors disabled:opacity-50 ${
                    subscriptionData?.plan === 'free'
                      ? 'bg-purple-600 hover:bg-purple-700 text-white'
                      : 'bg-blue-600 hover:bg-blue-700 text-white'
                  }`}
                >
                  {isSubmitting ? 'Importing...' :
                   subscriptionData?.plan === 'free' ? 'Import (Pro Required)' : 'Import Clients'}
                </button>
              </div>
            </div>
          </div>
        </div>
      , document.body)}

      {/* Reach Out Modal */}
      {showReachOutModal && ReactDOM.createPortal(
        <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center py-8 px-4 overflow-y-auto" style={{ zIndex: 100000 }}>
          <div className="bg-[var(--theme-bg-primary)] rounded-lg w-full max-w-md h-fit shadow-xl border border-[var(--theme-border)]">
            <div className="flex justify-between items-center p-6 border-b border-[var(--theme-border)]">
              <h2 className="text-lg font-semibold text-[var(--theme-text-primary)]">Update Reach Out</h2>
              <button
                onClick={() => setShowReachOutModal(false)}
                className="text-[var(--theme-text-muted)] hover:text-[var(--theme-text-primary)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <form onSubmit={handleReachOutUpdate} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-[var(--theme-text-secondary)] mb-2">
                  Last Reached Out
                </label>
                <input
                  type="datetime-local"
                  value={reachOutData.lastReachedOut}
                  onChange={(e) => setReachOutData({ ...reachOutData, lastReachedOut: e.target.value })}
                  className="w-full px-3 py-2 border border-[var(--theme-border)] rounded-lg bg-[var(--theme-bg-secondary)] text-[var(--theme-text-primary)] focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-[var(--theme-text-secondary)] mb-2">
                  Communication Channels
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {communicationChannels.map((channel) => (
                    <label key={channel.id} className="flex items-center space-x-2 p-2 border border-[var(--theme-border)] rounded-lg hover:bg-[var(--theme-bg-hover)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={reachOutData.channels.includes(channel.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setReachOutData({
                              ...reachOutData,
                              channels: [...reachOutData.channels, channel.id]
                            });
                          } else {
                            setReachOutData({
                              ...reachOutData,
                              channels: reachOutData.channels.filter(c => c !== channel.id)
                            });
                          }
                        }}
                        className="text-blue-600 rounded focus:ring-blue-500"
                      />
                      <channel.icon className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                      <span className="text-sm text-gray-300">{channel.label}</span>
                    </label>
                  ))}
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Was this reach out successful?
                </label>
                <div className="flex items-center space-x-4">
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="radio"
                      name="reachOutSuccess"
                      value="true"
                      checked={reachOutData.success === true}
                      onChange={() => setReachOutData({ ...reachOutData, success: true })}
                      className="text-green-600 focus:ring-green-500"
                    />
                    <span className="text-sm text-green-600 dark:text-green-400 font-medium">✓ Successful</span>
                  </label>
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="radio"
                      name="reachOutSuccess"
                      value="false"
                      checked={reachOutData.success === false}
                      onChange={() => setReachOutData({ ...reachOutData, success: false })}
                      className="text-red-600 focus:ring-red-500"
                    />
                    <span className="text-sm text-red-600 dark:text-red-400 font-medium">✗ Failed</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Notes
                </label>
                <textarea
                  rows={3}
                  value={reachOutData.notes}
                  onChange={(e) => setReachOutData({ ...reachOutData, notes: e.target.value })}
                  placeholder="Add notes about this reach out..."
                  className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                />
              </div>
              
              <div className="flex justify-end space-x-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowReachOutModal(false)}
                  className="px-4 py-2 text-[var(--theme-text-secondary)] hover:bg-[var(--theme-bg-hover)] rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-medium transition-colors disabled:opacity-50"
                >
                  {isSubmitting ? 'Updating...' : 'Update Reach Out'}
                </button>
              </div>
            </form>
          </div>
        </div>
      , document.body)}

      {/* Schedule Reach Out Modal */}
      {showReachOutTrackingModal && ReactDOM.createPortal(
        <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center z-50 py-8 px-4 overflow-y-auto">
          <div className="bg-[var(--theme-bg-primary)] rounded-xl shadow-2xl w-full max-w-md h-fit">
            <div className="flex items-center justify-between p-6 border-b border-[var(--theme-border)]">
              <h2 className="text-xl font-semibold text-[var(--theme-text-primary)]">
                Schedule Reach Out
              </h2>
              <button
                onClick={() => setShowReachOutTrackingModal(false)}
                className="text-[var(--theme-text-muted)] hover:text-[var(--theme-text-primary)]"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            
            <form onSubmit={handleScheduleReachOut} className="p-6">
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-[var(--theme-text-secondary)] mb-2">
                    Scheduled Date & Time
                  </label>
                  <input
                    type="datetime-local"
                    value={reachOutTrackingData.scheduledDate || ''}
                    onChange={(e) => setReachOutTrackingData({ ...reachOutTrackingData, scheduledDate: e.target.value })}
                    className="w-full px-3 py-2 border border-[var(--theme-border)] rounded-lg bg-[var(--theme-bg-secondary)] text-[var(--theme-text-primary)] focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-[var(--theme-text-secondary)] mb-2">
                    Communication Channel
                  </label>
                  <select
                    value={reachOutTrackingData.channel}
                    onChange={(e) => setReachOutTrackingData({ ...reachOutTrackingData, channel: e.target.value })}
                    className="w-full px-3 py-2 border border-[var(--theme-border)] rounded-lg bg-[var(--theme-bg-secondary)] text-[var(--theme-text-primary)] focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="email">📧 Email</option>
                    <option value="call">📞 Phone Call</option>
                    <option value="whatsapp">💬 WhatsApp</option>
                    <option value="sms">📱 SMS</option>
                    <option value="physical_meet">🤝 In-Person Meeting</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-[var(--theme-text-secondary)] mb-2">
                    Notes (Optional)
                  </label>
                  <textarea
                    rows={3}
                    value={reachOutTrackingData.notes}
                    onChange={(e) => setReachOutTrackingData({ ...reachOutTrackingData, notes: e.target.value })}
                    placeholder="Add details about this scheduled reach out..."
                    className="w-full px-3 py-2 border border-[var(--theme-border)] rounded-lg bg-[var(--theme-bg-secondary)] text-[var(--theme-text-primary)] focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                  />
                </div>
              </div>
              
              <div className="flex justify-end space-x-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowReachOutTrackingModal(false)}
                  className="px-4 py-2 text-[var(--theme-text-secondary)] hover:bg-[var(--theme-bg-hover)] rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors disabled:opacity-50"
                >
                  {isSubmitting ? 'Scheduling...' : 'Schedule Reach Out'}
                </button>
              </div>
            </form>
          </div>
        </div>
      , document.body)}

      {/* Contact Details Modal */}
      {showContactModal && contactModalClient && ReactDOM.createPortal(
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-[var(--theme-bg-primary)] rounded-xl shadow-2xl w-full max-w-md border border-white/10">
            <div className="flex items-center justify-between p-6 border-b border-white/10">
              <h2 className="text-lg font-semibold text-white">
                Contact Details
              </h2>
              <button
                onClick={() => {
                  setShowContactModal(false);
                  setContactModalClient(null);
                }}
                className="text-gray-400 hover:text-gray-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-6 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-purple-500/20 rounded-lg flex items-center justify-center">
                  <Building className="w-6 h-6 text-purple-400" />
                </div>
                <div>
                  <h3 className="text-white font-medium">{contactModalClient.name}</h3>
                  <p className="text-gray-400 text-sm">{contactModalClient.company}</p>
                </div>
              </div>
              
              <div className="space-y-3 mt-4">
                <div className="bg-white/5 rounded-lg p-4">
                  <label className="text-xs text-gray-400 uppercase tracking-wide">Email</label>
                  <p className="text-white mt-1 break-all">{contactModalClient.email || 'Not provided'}</p>
                  {contactModalClient.email && (
                    <a 
                      href={`mailto:${contactModalClient.email}`}
                      className="text-purple-400 text-sm hover:underline mt-2 inline-block"
                    >
                      Send email
                    </a>
                  )}
                </div>
                
                <div className="bg-white/5 rounded-lg p-4">
                  <label className="text-xs text-gray-400 uppercase tracking-wide">Phone</label>
                  <p className="text-white mt-1">{contactModalClient.phone || 'Not provided'}</p>
                  {contactModalClient.phone && (
                    <a 
                      href={`tel:${contactModalClient.phone}`}
                      className="text-purple-400 text-sm hover:underline mt-2 inline-block"
                    >
                      Call now
                    </a>
                  )}
                </div>
                
                {contactModalClient.address && (
                  <div className="bg-white/5 rounded-lg p-4">
                    <label className="text-xs text-gray-400 uppercase tracking-wide">Address</label>
                    <p className="text-white mt-1">{contactModalClient.address}</p>
                  </div>
                )}
                
                {contactModalClient.country && (
                  <div className="bg-white/5 rounded-lg p-4">
                    <label className="text-xs text-gray-400 uppercase tracking-wide">Country</label>
                    <p className="text-white mt-1">{contactModalClient.country}</p>
                  </div>
                )}
                
                {contactModalClient.tags && contactModalClient.tags.length > 0 && (
                  <div className="bg-white/5 rounded-lg p-4">
                    <label className="text-xs text-gray-400 uppercase tracking-wide mb-2 block">Tags</label>
                    <div className="flex flex-wrap gap-2">
                      {contactModalClient.tags.map((tag: string, idx: number) => {
                        const colors = getTagColor(tag, idx);
                        return (
                          <span 
                            key={idx} 
                            className={`px-2 py-1 text-xs font-medium rounded border ${colors.bg} ${colors.text} ${colors.border}`}
                          >
                            {tag}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
            
            <div className="p-6 border-t border-white/10 flex justify-end">
              <button
                onClick={() => {
                  setShowContactModal(false);
                  setContactModalClient(null);
                }}
                className="px-4 py-2 bg-white/10 hover:bg-white/15 text-white rounded-lg transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      , document.body)}

      {/* CRM Message Modal */}
      {showMessageModal && ReactDOM.createPortal(
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[100000] p-4">
          <div className="bg-[var(--theme-bg-primary)] border border-white/10 rounded-lg w-full max-w-2xl max-h-[90vh] overflow-hidden">
            <div className="p-6 border-b border-white/10">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-white">Send Message to Clients</h2>
                  <p className="text-xs text-gray-500 mt-1">
                    {selectedClientsForMessage.length > 0 
                      ? `${selectedClientsForMessage.length} client(s) selected`
                      : 'Select clients to message'}
                  </p>
                </div>
                <button
                  onClick={() => {
                    setShowMessageModal(false);
                    setSelectedClientsForMessage([]);
                    setMessageData({ subject: '', body: '' });
                    setRecipientSearchQuery('');
                    setRecipientStatusFilter('all');
                    setRecipientCompanyFilter('all');
                    setRecipientSourceFilter('all');
                    setRecipientCountryFilter('all');
                    setRecipientTagFilter('all');
                    setRecipientBranchFilter('all');
                    setEmailAttachments([]);
                    setSendRate(0);
                    setCcEmails([]); setBccEmails([]); setCcInput(''); setBccInput('');
                    setIsOutreach(false); setOutreachCampaignName('');
                  }}
                  className="text-gray-500 hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 max-h-[60vh] overflow-y-auto space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-400 uppercase tracking-wide mb-2">
                  Select Recipients
                </label>
                <div className="relative mb-2">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-500" />
                  <input
                    type="text"
                    value={recipientSearchQuery}
                    onChange={(e) => setRecipientSearchQuery(e.target.value)}
                    placeholder="Search by name, email, or company..."
                    className="w-full pl-10 pr-4 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-sm placeholder-gray-500 focus:outline-none focus:border-purple-500/50"
                  />
                  {recipientSearchQuery && (
                    <button
                      onClick={() => setRecipientSearchQuery('')}
                      className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-white"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-2 mb-2">
                  <select
                    value={recipientSourceFilter}
                    onChange={(e) => setRecipientSourceFilter(e.target.value)}
                    className="flex-1 min-w-[120px] px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-purple-500/50"
                  >
                    <option value="all">All Sources</option>
                    <option value="my_customers">My Customers</option>
                    <option value="assigned_customers">Assigned to Me</option>
                    <option value="assigned_by_me">Assigned by Me</option>
                  </select>
                  <select
                    value={recipientStatusFilter}
                    onChange={(e) => setRecipientStatusFilter(e.target.value)}
                    className="flex-1 min-w-[120px] px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-purple-500/50"
                  >
                    <option value="all">All Statuses</option>
                    <option value="lead">Lead</option>
                    <option value="prospect">Prospect</option>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                    <option value="not_qualified">Not Qualified</option>
                  </select>
                  <select
                    value={recipientCountryFilter}
                    onChange={(e) => setRecipientCountryFilter(e.target.value)}
                    className="flex-1 min-w-[120px] px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-purple-500/50"
                  >
                    <option value="all">All Countries</option>
                    {countries.map((country) => (
                      <option key={country} value={country}>{country}</option>
                    ))}
                  </select>
                  <select
                    value={recipientTagFilter}
                    onChange={(e) => setRecipientTagFilter(e.target.value)}
                    className="flex-1 min-w-[120px] px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-purple-500/50"
                  >
                    <option value="all">All Tags</option>
                    {allTags.map((tag) => (
                      <option key={tag} value={tag}>{tag}</option>
                    ))}
                  </select>
                  {['Admin', 'Organization Owner', 'Branch Manager'].includes(user?.role) && branches.length > 0 && (
                    <select
                      value={recipientBranchFilter}
                      onChange={(e) => setRecipientBranchFilter(e.target.value)}
                      className="flex-1 min-w-[120px] px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-purple-500/50"
                    >
                      <option value="all">All Branches</option>
                      {branches.map((b: any) => (
                        <option key={b.id} value={b.id}>{b.name}</option>
                      ))}
                    </select>
                  )}
                </div>
                {(() => {
                  const noEmailCount = clients?.filter((c: any) => {
                    if (c.email) return false;
                    const matchesSearch = !recipientSearchQuery ||
                      c.name?.toLowerCase().includes(recipientSearchQuery.toLowerCase()) ||
                      c.company?.toLowerCase().includes(recipientSearchQuery.toLowerCase());
                    const matchesStatus = recipientStatusFilter === 'all' || c.status === recipientStatusFilter;
                    const matchesCountry = recipientCountryFilter === 'all' || c.country === recipientCountryFilter;
                    const matchesTag = recipientTagFilter === 'all' || (c.tags && c.tags.includes(recipientTagFilter));
                    const matchesBranch = recipientBranchFilter === 'all' || c.branchId === recipientBranchFilter;
                    let matchesSource = true;
                    if (recipientSourceFilter === 'my_customers') matchesSource = c.createdBy === user?.id;
                    else if (recipientSourceFilter === 'assigned_customers') matchesSource = c.assignedTo === user?.id;
                    else if (recipientSourceFilter === 'assigned_by_me') matchesSource = c.assignedBy === user?.id;
                    return matchesSearch && matchesStatus && matchesCountry && matchesTag && matchesBranch && matchesSource;
                  }).length || 0;
                  if (noEmailCount === 0) return null;
                  return (
                    <div className="flex items-center gap-2 px-3 py-2 mb-2 bg-amber-500/10 border border-amber-500/30 rounded-lg text-amber-400 text-xs">
                      <span className="text-amber-400">⚠</span>
                      <span><strong>{noEmailCount}</strong> client{noEmailCount !== 1 ? 's' : ''} in this selection {noEmailCount !== 1 ? 'don\'t' : 'doesn\'t'} have an email address and will be excluded from sending.</span>
                    </div>
                  );
                })()}
                <div className="bg-white/5 rounded-lg border border-white/10 max-h-40 overflow-y-auto p-2">
                  {clients?.filter((c: any) => {
                    if (!c.email) return false;
                    const matchesSearch = !recipientSearchQuery || 
                      c.name?.toLowerCase().includes(recipientSearchQuery.toLowerCase()) ||
                      c.email?.toLowerCase().includes(recipientSearchQuery.toLowerCase()) ||
                      c.company?.toLowerCase().includes(recipientSearchQuery.toLowerCase());
                    const matchesStatus = recipientStatusFilter === 'all' || c.status === recipientStatusFilter;
                    const matchesCountry = recipientCountryFilter === 'all' || c.country === recipientCountryFilter;
                    const matchesTag = recipientTagFilter === 'all' || (c.tags && c.tags.includes(recipientTagFilter));
                    let matchesSource = true;
                    if (recipientSourceFilter === 'my_customers') {
                      matchesSource = c.createdBy === user?.id;
                    } else if (recipientSourceFilter === 'assigned_customers') {
                      matchesSource = c.assignedTo === user?.id;
                    } else if (recipientSourceFilter === 'assigned_by_me') {
                      matchesSource = c.assignedBy === user?.id;
                    }
                    const matchesBranch = recipientBranchFilter === 'all' || c.branchId === recipientBranchFilter;
                    return matchesSearch && matchesStatus && matchesCountry && matchesTag && matchesSource && matchesBranch;
                  }).map((client: any) => (
                    <label key={client.id} className="flex items-center gap-3 p-2 hover:bg-white/5 rounded cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedClientsForMessage.includes(client.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedClientsForMessage([...selectedClientsForMessage, client.id]);
                          } else {
                            setSelectedClientsForMessage(selectedClientsForMessage.filter(id => id !== client.id));
                          }
                        }}
                        className="w-4 h-4 accent-purple-500"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-white truncate">{client.name}</p>
                        <p className="text-xs text-gray-500 truncate flex items-center gap-1">
                          {client.email}
                          {client.emailBounced && (
                            <span className="px-1 py-0.5 bg-red-500/20 text-red-400 text-[10px] font-semibold rounded border border-red-500/30 flex-shrink-0">BOUNCED</span>
                          )}
                        </p>
                      </div>
                      <span className="text-xs text-gray-500">{client.company}</span>
                    </label>
                  ))}
                </div>
                <div className="flex items-center gap-2 mt-2">
                  <button
                    onClick={() => {
                      const filteredClients = clients?.filter((c: any) => {
                        if (!c.email) return false;
                        const matchesSearch = !recipientSearchQuery || 
                          c.name?.toLowerCase().includes(recipientSearchQuery.toLowerCase()) ||
                          c.email?.toLowerCase().includes(recipientSearchQuery.toLowerCase()) ||
                          c.company?.toLowerCase().includes(recipientSearchQuery.toLowerCase());
                        const matchesStatus = recipientStatusFilter === 'all' || c.status === recipientStatusFilter;
                        const matchesCountry = recipientCountryFilter === 'all' || c.country === recipientCountryFilter;
                        const matchesTag = recipientTagFilter === 'all' || (c.tags && c.tags.includes(recipientTagFilter));
                        const matchesBranch = recipientBranchFilter === 'all' || c.branchId === recipientBranchFilter;
                        let matchesSource = true;
                        if (recipientSourceFilter === 'my_customers') {
                          matchesSource = c.createdBy === user?.id;
                        } else if (recipientSourceFilter === 'assigned_customers') {
                          matchesSource = c.assignedTo === user?.id;
                        } else if (recipientSourceFilter === 'assigned_by_me') {
                          matchesSource = c.assignedBy === user?.id;
                        }
                        return matchesSearch && matchesStatus && matchesCountry && matchesTag && matchesBranch && matchesSource;
                      }).map((c: any) => c.id) || [];
                      setSelectedClientsForMessage(Array.from(new Set([...selectedClientsForMessage, ...filteredClients])));
                    }}
                    className="text-xs text-purple-400 hover:text-purple-300"
                  >
                    {(recipientSearchQuery || recipientStatusFilter !== 'all' || recipientSourceFilter !== 'all' || recipientCountryFilter !== 'all' || recipientTagFilter !== 'all' || recipientBranchFilter !== 'all') ? 'Select Filtered' : 'Select All'}
                  </button>
                  <button
                    onClick={() => setSelectedClientsForMessage([])}
                    className="text-xs text-gray-500 hover:text-gray-400"
                  >
                    Clear Selection
                  </button>
                  {(recipientSearchQuery || recipientStatusFilter !== 'all' || recipientSourceFilter !== 'all' || recipientCountryFilter !== 'all' || recipientTagFilter !== 'all' || recipientBranchFilter !== 'all') && (
                    <span className="text-xs text-gray-600 ml-auto">
                      {clients?.filter((c: any) => {
                        if (!c.email) return false;
                        const matchesSearch = !recipientSearchQuery || 
                          c.name?.toLowerCase().includes(recipientSearchQuery.toLowerCase()) ||
                          c.email?.toLowerCase().includes(recipientSearchQuery.toLowerCase()) ||
                          c.company?.toLowerCase().includes(recipientSearchQuery.toLowerCase());
                        const matchesStatus = recipientStatusFilter === 'all' || c.status === recipientStatusFilter;
                        const matchesCountry = recipientCountryFilter === 'all' || c.country === recipientCountryFilter;
                        const matchesTag = recipientTagFilter === 'all' || (c.tags && c.tags.includes(recipientTagFilter));
                        const matchesBranch = recipientBranchFilter === 'all' || c.branchId === recipientBranchFilter;
                        let matchesSource = true;
                        if (recipientSourceFilter === 'my_customers') {
                          matchesSource = c.createdBy === user?.id;
                        } else if (recipientSourceFilter === 'assigned_customers') {
                          matchesSource = c.assignedTo === user?.id;
                        } else if (recipientSourceFilter === 'assigned_by_me') {
                          matchesSource = c.assignedBy === user?.id;
                        }
                        return matchesSearch && matchesStatus && matchesCountry && matchesTag && matchesBranch && matchesSource;
                      }).length || 0} matches
                    </span>
                  )}
                </div>
              </div>

              {/* Outreach Campaign Toggle */}
              <div className="flex items-center gap-3 px-1">
                <button
                  type="button"
                  onClick={() => setIsOutreach(v => !v)}
                  className={`relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none ${isOutreach ? 'bg-purple-500' : 'bg-white/10'}`}
                  role="switch"
                  aria-checked={isOutreach}
                >
                  <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${isOutreach ? 'translate-x-4' : 'translate-x-0'}`} />
                </button>
                <span className="text-sm text-gray-300 select-none">Mark as Outreach Campaign</span>
              </div>
              {isOutreach && (
                <div>
                  <label className="block text-xs font-medium text-gray-400 uppercase tracking-wide mb-1">Campaign Name</label>
                  <input
                    type="text"
                    value={outreachCampaignName}
                    onChange={e => setOutreachCampaignName(e.target.value)}
                    placeholder="e.g. Q2 Follow-up, New Listings May…"
                    className="w-full px-4 py-2.5 bg-white/5 border border-purple-500/30 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-purple-500/60 text-sm"
                  />
                </div>
              )}

              {/* CC / BCC */}
              <div className="space-y-2">
                {/* CC */}
                <div>
                  <label className="block text-xs font-medium text-gray-400 uppercase tracking-wide mb-1">CC</label>
                  <div className="flex flex-wrap gap-1.5 px-3 py-2 bg-white/5 border border-white/10 rounded-lg min-h-[38px]">
                    {ccEmails.map((email, i) => (
                      <span key={i} className="flex items-center gap-1 px-2 py-0.5 bg-blue-500/20 border border-blue-500/30 rounded text-xs text-blue-300">
                        {email}
                        <button onClick={() => setCcEmails(prev => prev.filter((_, j) => j !== i))} className="text-blue-400/60 hover:text-blue-300 ml-0.5">×</button>
                      </span>
                    ))}
                    <input
                      type="email"
                      value={ccInput}
                      onChange={e => setCcInput(e.target.value)}
                      onKeyDown={e => {
                        if ((e.key === 'Enter' || e.key === ',') && ccInput.trim()) {
                          e.preventDefault();
                          const v = ccInput.trim().replace(/,$/, '');
                          if (v && !ccEmails.includes(v)) setCcEmails(prev => [...prev, v]);
                          setCcInput('');
                        }
                        if (e.key === 'Backspace' && !ccInput && ccEmails.length > 0) setCcEmails(prev => prev.slice(0, -1));
                      }}
                      onBlur={() => { if (ccInput.trim()) { const v = ccInput.trim(); if (!ccEmails.includes(v)) setCcEmails(prev => [...prev, v]); setCcInput(''); }}}
                      placeholder={ccEmails.length === 0 ? "Add CC email, press Enter…" : ""}
                      className="flex-1 min-w-[160px] bg-transparent text-white text-sm placeholder-gray-600 focus:outline-none"
                    />
                  </div>
                </div>
                {/* BCC */}
                <div>
                  <label className="block text-xs font-medium text-gray-400 uppercase tracking-wide mb-1">BCC</label>
                  <div className="flex flex-wrap gap-1.5 px-3 py-2 bg-white/5 border border-white/10 rounded-lg min-h-[38px]">
                    {bccEmails.map((email, i) => (
                      <span key={i} className="flex items-center gap-1 px-2 py-0.5 bg-purple-500/20 border border-purple-500/30 rounded text-xs text-purple-300">
                        {email}
                        <button onClick={() => setBccEmails(prev => prev.filter((_, j) => j !== i))} className="text-purple-400/60 hover:text-purple-300 ml-0.5">×</button>
                      </span>
                    ))}
                    <input
                      type="email"
                      value={bccInput}
                      onChange={e => setBccInput(e.target.value)}
                      onKeyDown={e => {
                        if ((e.key === 'Enter' || e.key === ',') && bccInput.trim()) {
                          e.preventDefault();
                          const v = bccInput.trim().replace(/,$/, '');
                          if (v && !bccEmails.includes(v)) setBccEmails(prev => [...prev, v]);
                          setBccInput('');
                        }
                        if (e.key === 'Backspace' && !bccInput && bccEmails.length > 0) setBccEmails(prev => prev.slice(0, -1));
                      }}
                      onBlur={() => { if (bccInput.trim()) { const v = bccInput.trim(); if (!bccEmails.includes(v)) setBccEmails(prev => [...prev, v]); setBccInput(''); }}}
                      placeholder={bccEmails.length === 0 ? "Add BCC email, press Enter…" : ""}
                      className="flex-1 min-w-[160px] bg-transparent text-white text-sm placeholder-gray-600 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-400 uppercase tracking-wide mb-2">
                  From Name <span className="text-gray-600 normal-case font-normal">(displayed to recipient)</span>
                </label>
                <input
                  type="text"
                  value={fromDisplayName}
                  onChange={(e) => setFromDisplayName(e.target.value)}
                  placeholder="e.g. Al Basel Group, Najd Rent a Car, Ahmad…"
                  className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-purple-500/50"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-400 uppercase tracking-wide mb-2">
                  Subject
                </label>
                <input
                  type="text"
                  value={messageData.subject}
                  onChange={(e) => setMessageData({ ...messageData, subject: e.target.value })}
                  placeholder="Enter email subject..."
                  className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-purple-500/50"
                />
              </div>

              {/* ARIA Craft Email Section - PRO Only */}
              {subscriptionData?.plan && ['pro', 'business', 'enterprise'].includes(subscriptionData.plan.toLowerCase()) && (
                <div className="bg-gradient-to-r from-purple-500/10 to-pink-500/10 border border-purple-500/20 rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <Zap className="w-4 h-4 text-purple-400" />
                    <span className="text-sm font-medium text-purple-300">ARIA Email Assistant</span>
                  </div>
                  <div className="flex gap-3">
                    <input
                      type="text"
                      value={emailContext}
                      onChange={(e) => setEmailContext(e.target.value)}
                      placeholder="Tell ARIA what you want to say (e.g., 'follow up on our meeting', 'introduce new pricing')..."
                      className="flex-1 px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-sm placeholder-gray-500 focus:outline-none focus:border-purple-500/50"
                    />
                    <button
                      onClick={async () => {
                        if (selectedClientsForMessage.length === 0) {
                          toast.error('Please select at least one client first');
                          return;
                        }
                        
                        setIsCraftingEmail(true);
                        try {
                          const response = await fetch('/api/aria360/craft-email', {
                            method: 'POST',
                            headers: {
                              'Content-Type': 'application/json',
                              'Authorization': `Bearer ${token}`
                            },
                            body: JSON.stringify({
                              clientIds: selectedClientsForMessage,
                              context: emailContext || undefined
                            })
                          });
                          
                          const result = await response.json();
                          if (response.ok && result.success) {
                            setMessageData({ 
                              subject: result.subject || messageData.subject, 
                              body: result.body || '' 
                            });
                            toast.success('ARIA crafted your email with subject and signature!');
                          } else {
                            toast.error(result.message || 'Could not craft email');
                          }
                        } catch (error) {
                          console.error('Craft email error:', error);
                          toast.error('Failed to craft email');
                        } finally {
                          setIsCraftingEmail(false);
                        }
                      }}
                      disabled={isCraftingEmail || selectedClientsForMessage.length === 0}
                      className="flex items-center gap-2 px-4 py-2 text-sm bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 disabled:opacity-50 text-white rounded-lg transition-all whitespace-nowrap"
                    >
                      {isCraftingEmail ? (
                        <>
                          <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          Crafting...
                        </>
                      ) : (
                        <>
                          <Zap className="w-4 h-4" />
                          Craft Email
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-xs text-gray-500 mt-2">ARIA will use all client data, workboard info, and your profile to write a personalized email with subject and signature.</p>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-medium text-gray-400 uppercase tracking-wide">
                    Email Builder
                  </label>
                  <div className="flex items-center gap-2">
                    {/* Load Template */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={async () => {
                          if (!showTemplates) {
                            try {
                              const r = await fetch('/api/crm/email-templates', { headers: { 'Authorization': `Bearer ${token}` } });
                              const data = await r.json();
                              setSavedTemplates(Array.isArray(data) ? data : []);
                            } catch {}
                          }
                          setShowTemplates(v => !v);
                        }}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-gray-300 border border-white/10 transition-colors"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
                        Templates
                      </button>
                      {showTemplates && (
                        <div className="absolute right-0 top-full mt-1 z-50 w-72 bg-[#1e1e2e] border border-white/10 rounded-xl shadow-2xl overflow-hidden">
                          <div className="px-3 py-2 border-b border-white/[0.06] text-xs font-semibold text-gray-400 uppercase tracking-wide">Saved Templates</div>
                          {savedTemplates.length === 0 ? (
                            <div className="px-4 py-6 text-center text-xs text-gray-500">No saved templates yet.</div>
                          ) : (
                            <div className="max-h-64 overflow-y-auto">
                              {savedTemplates.map((t: any) => (
                                <div key={t.id} className="flex items-center gap-2 px-3 py-2.5 hover:bg-white/[0.05] group">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setMessageData(prev => ({ ...prev, subject: t.subject || prev.subject }));
                                      if (t.from_display_name) setFromDisplayName(t.from_display_name);
                                      setSectionsJson(t.sections_json || '[]');
                                      setBuilderKey(k => k + 1);
                                      setShowTemplates(false);
                                      toast.success(`Loaded: ${t.name}`);
                                    }}
                                    className="flex-1 text-left text-sm text-gray-200 hover:text-white"
                                  >
                                    <div className="font-medium truncate">{t.name}</div>
                                    <div className="text-[11px] text-gray-500 truncate">{t.subject}</div>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await fetch(`/api/crm/email-templates/${t.id}`, { method: 'DELETE', headers: { 'Authorization': `Bearer ${token}` } });
                                      setSavedTemplates(prev => prev.filter(x => x.id !== t.id));
                                    }}
                                    className="p-1 rounded opacity-0 group-hover:opacity-100 hover:bg-red-500/20 text-red-400 transition-all"
                                  >
                                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                    {/* Save Template */}
                    <button
                      type="button"
                      onClick={() => { setTemplateName(''); setShowSaveModal(true); }}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 border border-purple-500/30 transition-colors"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" /></svg>
                      Save
                    </button>
                  </div>
                </div>

                {/* Save Template Modal */}
                {showSaveModal && (
                  <div className="mb-3 flex items-center gap-2 p-3 rounded-xl bg-purple-900/20 border border-purple-500/30">
                    <input
                      autoFocus
                      type="text"
                      value={templateName}
                      onChange={e => setTemplateName(e.target.value)}
                      onKeyDown={async e => {
                        if (e.key === 'Enter' && templateName.trim()) {
                          setIsSavingTemplate(true);
                          try {
                            const r = await fetch('/api/crm/email-templates', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                              body: JSON.stringify({ name: templateName.trim(), subject: messageData.subject, fromDisplayName, sectionsJson, emailBg: emailBgColor })
                            });
                            if (r.ok) { toast.success('Template saved!'); setShowSaveModal(false); }
                            else { toast.error('Failed to save'); }
                          } catch { toast.error('Failed to save'); }
                          finally { setIsSavingTemplate(false); }
                        }
                        if (e.key === 'Escape') setShowSaveModal(false);
                      }}
                      placeholder="Template name (press Enter to save)"
                      className="flex-1 bg-transparent text-white text-sm placeholder-gray-500 focus:outline-none"
                    />
                    <button type="button" onClick={async () => {
                      if (!templateName.trim()) return;
                      setIsSavingTemplate(true);
                      try {
                        const r = await fetch('/api/crm/email-templates', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                          body: JSON.stringify({ name: templateName.trim(), subject: messageData.subject, fromDisplayName, sectionsJson, emailBg: emailBgColor })
                        });
                        if (r.ok) { toast.success('Template saved!'); setShowSaveModal(false); }
                        else { toast.error('Failed to save'); }
                      } catch { toast.error('Failed to save'); }
                      finally { setIsSavingTemplate(false); }
                    }} disabled={isSavingTemplate || !templateName.trim()} className="px-3 py-1.5 text-xs rounded-lg bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white transition-colors">
                      {isSavingTemplate ? '…' : 'Save'}
                    </button>
                    <button type="button" onClick={() => setShowSaveModal(false)} className="px-2 py-1.5 text-xs rounded-lg hover:bg-white/[0.08] text-gray-400 transition-colors">✕</button>
                  </div>
                )}

                <EmailBuilder
                  key={builderKey}
                  onChange={(html) => setMessageData({ ...messageData, body: html })}
                  onSectionsChange={(json, bg) => { setSectionsJson(json); setEmailBgColor(bg); }}
                  companyName={fromDisplayName || 'Al Basel Group'}
                  initialSectionsJson={sectionsJson !== '[]' ? sectionsJson : undefined}
                  initialEmailBg={emailBgColor}
                />
              </div>

              {/* Send Rate */}
              <div>
                <label className="block text-xs font-medium text-gray-400 uppercase tracking-wide mb-2">
                  Send Rate
                </label>
                <div className="flex flex-wrap gap-2">
                  {[
                    { label: 'Send all immediately', value: 0 },
                    { label: '1 / minute', value: 60 },
                    { label: '5 / hour', value: 5 },
                    { label: '10 / hour', value: 10 },
                    { label: '25 / hour', value: 25 },
                    { label: '50 / hour', value: 50 },
                    { label: '100 / hour', value: 100 },
                  ].map(opt => (
                    <button
                      key={opt.value}
                      onClick={() => setSendRate(opt.value)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                        sendRate === opt.value
                          ? 'bg-purple-600 border-purple-500 text-white'
                          : 'bg-white/5 border-white/10 text-gray-400 hover:border-purple-500/50 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                {(() => {
                  const withEmail = clients?.filter((c: any) => selectedClientsForMessage.includes(c.id) && c.email?.trim()).length ?? 0;
                  const withoutEmail = selectedClientsForMessage.length - withEmail;
                  return (
                    <>
                      {withoutEmail > 0 && (
                        <p className="text-xs text-amber-400 mt-2">
                          ⚠️ <strong>{withoutEmail}</strong> selected contact{withoutEmail !== 1 ? 's have' : ' has'} no email and will be excluded.
                          Only <strong>{withEmail}</strong> will be sent to.
                        </p>
                      )}
                      {sendRate > 0 && withEmail > 0 && (
                        <p className="text-xs text-purple-300 mt-1">
                          ⏱ {withEmail} recipient{withEmail !== 1 ? 's' : ''} at{' '}
                          {sendRate === 60 ? '1/minute' : `${sendRate}/hour`} → estimated{' '}
                          <strong>
                            {sendRate === 60
                              ? `${withEmail} min`
                              : `${(withEmail / sendRate).toFixed(1)}h`}
                          </strong> to complete.
                          The campaign runs in the background — you can close this window.
                        </p>
                      )}
                    </>
                  );
                })()}
              </div>

              {/* Attachments */}
              <div>
                <label className="block text-xs font-medium text-gray-400 uppercase tracking-wide mb-2">
                  Attachments
                </label>
                <input
                  ref={attachmentInputRef}
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.gif,.webp,.doc,.docx"
                  multiple
                  style={{ display: 'none' }}
                  onChange={async (e) => {
                    const files = Array.from(e.target.files || []);
                    const MAX_SIZE = 10 * 1024 * 1024; // 10MB per file
                    for (const file of files) {
                      if (file.size > MAX_SIZE) {
                        toast.error(`${file.name} exceeds 10MB limit`);
                        continue;
                      }
                      const reader = new FileReader();
                      reader.onload = () => {
                        const base64 = (reader.result as string).split(',')[1];
                        setEmailAttachments(prev => [...prev, {
                          filename: file.name,
                          data: base64,
                          contentType: file.type,
                          size: file.size,
                        }]);
                      };
                      reader.readAsDataURL(file);
                    }
                    e.target.value = '';
                  }}
                />
                <div className="flex flex-wrap gap-2 mb-2">
                  {emailAttachments.map((att, i) => (
                    <div key={i} className="flex items-center gap-2 px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-sm text-white">
                      {att.contentType.startsWith('image/') ? (
                        <ImageIcon className="w-3.5 h-3.5 text-blue-400 flex-shrink-0" />
                      ) : (
                        <FileText className="w-3.5 h-3.5 text-red-400 flex-shrink-0" />
                      )}
                      <span className="max-w-[140px] truncate text-xs">{att.filename}</span>
                      <span className="text-xs text-gray-500">({(att.size / 1024).toFixed(0)}KB)</span>
                      <button
                        onClick={() => setEmailAttachments(prev => prev.filter((_, j) => j !== i))}
                        className="text-gray-500 hover:text-red-400 transition-colors ml-1"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  onClick={() => attachmentInputRef.current?.click()}
                  className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 border-dashed rounded-lg text-sm text-gray-400 hover:text-white transition-colors"
                >
                  <Paperclip className="w-4 h-4" />
                  Attach PDF, image, or document (max 10MB each)
                </button>
              </div>
            </div>

            <div className="p-6 border-t border-white/10 flex justify-end gap-3">
              <button
                onClick={() => {
                  setShowMessageModal(false);
                  setSelectedClientsForMessage([]);
                  setMessageData({ subject: '', body: '' });
                  setEmailContext('');
                  setEmailAttachments([]);
                  setSendRate(0);
                  setCcEmails([]); setBccEmails([]); setCcInput(''); setBccInput('');
                  setIsOutreach(false); setOutreachCampaignName('');
                }}
                className="px-4 py-2 bg-white/10 hover:bg-white/15 text-white rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  if (selectedClientsForMessage.length === 0) {
                    toast.error('Please select at least one client');
                    return;
                  }
                  if (!messageData.subject || !messageData.body) {
                    toast.error('Please fill in subject and message');
                    return;
                  }
                  
                  setIsSendingMessage(true);
                  try {
                    const selectedEmails = (clients?.filter((c: any) => selectedClientsForMessage.includes(c.id) && c.email?.trim()) || []).map((c: any) => c.email.trim());
                    
                    const response = await fetch('/api/crm/send-bulk-message', {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                      },
                      body: JSON.stringify({
                        emails: selectedEmails,
                        subject: messageData.subject,
                        body: messageData.body,
                        fromDisplayName: fromDisplayName.trim() || undefined,
                        attachments: emailAttachments.map(({ filename, data, contentType }) => ({ filename, data, contentType })),
                        sendRate,
                        cc: ccEmails.length > 0 ? ccEmails : undefined,
                        bcc: bccEmails.length > 0 ? bccEmails : undefined,
                        campaignType: isOutreach ? 'outreach' : 'general',
                        campaignName: isOutreach && outreachCampaignName.trim() ? outreachCampaignName.trim() : undefined,
                      })
                    });
                    
                    const result = await response.json();
                    
                    if (response.ok) {
                      if (result.scheduled) {
                        toast.success(result.message, { duration: 6000 });
                      } else {
                        toast.success(`Message sent to ${result.sentCount} client(s)!`);
                      }
                      setShowMessageModal(false);
                      setSelectedClientsForMessage([]);
                      setMessageData({ subject: '', body: '' });
                      setEmailContext('');
                      setEmailAttachments([]);
                      setSendRate(0);
                    } else {
                      toast.error(result.message || 'Failed to send messages');
                    }
                  } catch (error) {
                    console.error('Send message error:', error);
                    toast.error('Failed to send messages');
                  } finally {
                    setIsSendingMessage(false);
                  }
                }}
                disabled={isSendingMessage || selectedClientsForMessage.length === 0}
                className="px-6 py-2 bg-purple-600 hover:bg-purple-700 disabled:bg-purple-600/50 text-white rounded-lg transition-colors flex items-center gap-2"
              >
                {isSendingMessage ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Sending...
                  </>
                ) : (
                  <>
                    <Mail className="w-4 h-4" />
                    Send Message
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      , document.body)}

      {/* Send to Leads Modal */}
      {showSendToLeadsModal && sendToLeadsClient && ReactDOM.createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setShowSendToLeadsModal(false)}>
          <div className="bg-[var(--theme-bg-primary)] border border-white/10 rounded-xl shadow-2xl w-full max-w-sm mx-4 p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-white">Send to Leads</h3>
              <button onClick={() => setShowSendToLeadsModal(false)} className="text-gray-400 hover:text-white transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-gray-400 mb-4">
              Create a lead for <span className="text-white font-medium">{sendToLeadsClient.name}</span>. Select the deal type to continue.
            </p>
            <div className="mb-5">
              <label className="block text-xs font-medium text-gray-400 mb-2 uppercase tracking-wider">Deal Type</label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { value: 'secondary', label: 'Secondary Market' },
                  { value: 'offplan', label: 'Off-Plan' },
                  { value: 'rental', label: 'Rental' },
                ].map((type) => (
                  <button
                    key={type.value}
                    onClick={() => setSendToLeadsDealType(type.value)}
                    className={`py-2 px-2 rounded-lg text-xs font-medium border transition-colors text-center ${
                      sendToLeadsDealType === type.value
                        ? 'bg-emerald-600/30 border-emerald-500 text-emerald-300'
                        : 'bg-white/5 border-white/10 text-gray-400 hover:bg-white/10'
                    }`}
                  >
                    {type.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setShowSendToLeadsModal(false)}
                className="flex-1 py-2 rounded-lg border border-white/10 text-sm text-gray-300 hover:bg-white/5 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSendToLeads}
                disabled={isSendingToLeads}
                className="flex-1 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-sm text-white font-medium transition-colors flex items-center justify-center gap-2"
              >
                {isSendingToLeads ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    <ArrowRight className="w-4 h-4" />
                    Add to Leads
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      , document.body)}
    </>
  );
};

export default CRM;
