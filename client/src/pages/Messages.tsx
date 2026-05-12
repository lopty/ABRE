import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useApi, apiCall } from '../hooks/useApi';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';
import { 
  Send, 
  Search, 
  Plus, 
  Users, 
  MessageSquare, 
  X, 
  Settings,
  UserPlus,
  Trash2,
  Crown,
  Shield,
  MoreHorizontal,
  Image,
  Smile,
  Paperclip,
  Mic,
  Building,
  Info,
  ChevronRight,
  ChevronDown,
  Clock,
  Check,
  CheckCheck,
  Palette,
  Upload,
  FileText,
  Gift,
  Tag,
  UserCheck,
  XCircle,
  Target,
  Clock3,
  AlertTriangle,
  Briefcase,
  DollarSign,
  Users as UsersIcon,
  Brain
} from 'lucide-react';
import { validateFile, fileToBase64, createThumbnail, getFileType } from '../utils/fileUtils';
import { UserAvatar } from '@/components/UserAvatar';
import FileAttachment from '../components/FileAttachment';
import GifPicker from '../components/GifPicker';
import PremiumIcon from '../components/PremiumIcon';

interface Message {
  id: string;
  senderId: string;
  receiverId?: string;
  groupId?: string;
  content: string;
  messageType?: string;
  fileName?: string;
  fileSize?: number;
  mimeType?: string;
  fileData?: string;
  thumbnail?: string;
  timestamp?: string;
  createdAt?: string;
  read: boolean;
  actionType?: string;
  category?: string;
  shareWith?: string;
  anonymousMode?: boolean;
  conversationClosed?: boolean;
  isOptimistic?: boolean;
}

interface Group {
  id: string;
  name: string;
  createdBy: string;
  members: string[];
  memberCount?: number;
  type: 'department' | 'branch' | 'custom';
  organizationId: string;
  createdAt: string;
}

const Messages: React.FC = () => {
  const { user, token } = useAuth();
  const location = useLocation();
  const [activeTab, setActiveTab] = useState<'direct' | 'groups'>('direct');
  const [selectedConversation, setSelectedConversation] = useState<string | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<string | null>(null);
  const [messageText, setMessageText] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [showGroupSettings, setShowGroupSettings] = useState(false);
  const [showAddMembers, setShowAddMembers] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [selectedBranches, setSelectedBranches] = useState<string[]>([]);
  const [selectedDepartments, setSelectedDepartments] = useState<string[]>([]);
  const [bulkSelectionType, setBulkSelectionType] = useState<'individual' | 'branch' | 'department' | 'organization'>('individual');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [chatBackground, setChatBackground] = useState<string>(() => {
    return localStorage.getItem('chatBackground') || 'solid';
  });
  const [showBackgroundPicker, setShowBackgroundPicker] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [customBackgroundUrl, setCustomBackgroundUrl] = useState<string>(() => {
    return localStorage.getItem('customBackgroundUrl') || '';
  });
  const [showGifPicker, setShowGifPicker] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [optimisticMessages, setOptimisticMessages] = useState<any[]>([]);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const documentInputRef = useRef<HTMLInputElement>(null);
  const [showAnonymousReportDialog, setShowAnonymousReportDialog] = useState(false);
  const [anonymousReportContent, setAnonymousReportContent] = useState('');
  
  // Enhanced AI reporting states
  const [showCategorySelection, setShowCategorySelection] = useState(false);
  const [showSharingOptions, setShowSharingOptions] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [selectedShareWith, setSelectedShareWith] = useState<string>('');
  const [keepAnonymous, setKeepAnonymous] = useState(true);
  const [conversationStartTime, setConversationStartTime] = useState<string>('');
  const [showCloseConversation, setShowCloseConversation] = useState(false);
  const [aiConversationHistory, setAiConversationHistory] = useState<Message[]>([]);

  // COMPLETELY REMOVE useApi hooks to prevent any automatic loading
  const [users, setUsers] = useState<any[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [unreadCounts, setUnreadCounts] = useState<any>(null);
  const [branches, setBranches] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  
  // Add state for conversation messages and all messages
  const [conversationMessages, setConversationMessages] = useState<Message[]>([]);
  const [allMessages, setAllMessages] = useState<Message[]>([]);
  const [loadingConversation, setLoadingConversation] = useState(false);
  const [loadingConversations, setLoadingConversations] = useState(false);
  const [loadedConversations, setLoadedConversations] = useState<string[]>([]);
  const [lastDataFetch, setLastDataFetch] = useState<number>(0);
  
  // WhatsApp-style mobile view state
  const [showMobileChatList, setShowMobileChatList] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  
  // Check for mobile screen size
  useEffect(() => {
    const checkMobile = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      if (!mobile) {
        setShowMobileChatList(true); // Always show chat list on desktop
      }
    };
    
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);
  
  // Manual fetch functions that only run when called
  const refetchUsers = async () => {
    if (!token) return;
    setLoadingConversations(true);
    try {
      const response = await fetch('/api/users/messaging', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        console.log('Users fetched from /api/users/messaging:', data.length, data.map(u => ({ id: u.id, name: u.name })));
        
        console.log('Setting users:', data.map(u => ({ id: u.id, name: u.name })));
        setUsers(data);
      }
    } catch (error) {
      console.error('Failed to fetch users:', error);
    } finally {
      setLoadingConversations(false);
    }
  };

  const fetchAllMessages = async (force = false) => {
    if (!token) return;
    
    const now = Date.now();
    // Only fetch if forced or data is stale (30 seconds)
    if (!force && now - lastDataFetch < 30000 && allMessages.length > 0) {
      return;
    }
    
    try {
      const response = await fetch('/api/messages', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        console.log('Messages fetched from /api/messages:', data.length, 'messages');
        console.log('Sample messages:', data.slice(0, 3).map(m => ({ 
          senderId: m.senderId, 
          receiverId: m.receiverId, 
          content: m.content?.substring(0, 30) 
        })));
        setAllMessages(data);
        setLastDataFetch(now);
      }
    } catch (error) {
      console.error('Failed to fetch all messages:', error);
    }
  };
  
  const refetchGroups = async () => {
    if (!token) return;
    try {
      const response = await fetch('/api/groups', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setGroups(data);
      }
    } catch (error) {
      console.error('Failed to fetch groups:', error);
    }
  };
  
  const refetchUnreadCounts = async () => {
    if (!token) return;
    try {
      const response = await fetch('/api/messages/unread-counts', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setUnreadCounts(data);
      }
    } catch (error) {
      console.error('Failed to fetch unread counts:', error);
    }
  };
  
  const refetchBranches = async () => {
    if (!token) return;
    try {
      const response = await fetch('/api/branches', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setBranches(data);
      }
    } catch (error) {
      console.error('Failed to fetch branches:', error);
    }
  };
  
  const refetchDepartments = async () => {
    if (!token) return;
    try {
      const response = await fetch('/api/departments', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setDepartments(data);
      }
    } catch (error) {
      console.error('Failed to fetch departments:', error);
    }
  };

  // Removed loading state for instant messaging experience

  // Simple, reliable conversation loading
  const loadConversationMessages = async (userId?: string, groupId?: string, forceRefresh = false) => {
    if (!user || !token) {
      console.log('loadConversationMessages: Missing user or token');
      return;
    }
    
    console.log('Loading conversation messages:', { userId, groupId, forceRefresh });
    setLoadingConversation(true);
    
    try {
      const response = await fetch('/api/messages', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      const freshMessages = await response.json();
      console.log('Fetched messages count:', freshMessages.length);
      
      // Update allMessages cache
      setAllMessages(freshMessages);
      
      // Filter messages for this specific conversation
      const filteredMessages = freshMessages.filter((msg: Message) => {
        if (groupId) {
          return msg.groupId === groupId;
        } else if (userId) {
          return (msg.senderId === user.id && msg.receiverId === userId) ||
                 (msg.senderId === userId && msg.receiverId === user.id);
        }
        return false;
      });
      
      console.log('Filtered messages for conversation:', filteredMessages.length);
      setConversationMessages(filteredMessages);
      
    } catch (error) {
      console.error('Failed to load conversation messages:', error);
      toast.error('Failed to load messages');
    } finally {
      setLoadingConversation(false);
    }
  };

  // Universal group creation - ALL USERS can create groups
  const canCreateGroup = () => {
    return !!user; // Any authenticated user can create groups
  };

  const getAccessibleUsers = () => {
    console.log('getAccessibleUsers called:', { 
      users: users?.length, 
      user: user?.id, 
      userRole: user?.role,
      allUsers: users?.map(u => ({ id: u.id, name: u.name, isAI: u.isAI }))
    });
    
    if (!users || users.length === 0 || !user) {
      console.log('No users or user data available');
      return [];
    }
    
    // ALL USERS can see ALL OTHER USERS INCLUDING AI - no role restrictions for messaging
    const filteredUsers = users.filter(u => u.id !== user.id);
    console.log('Universal access - returning all users:', filteredUsers.map(u => ({ id: u.id, name: u.name, isAI: u.isAI })));
    return filteredUsers;
  };

  const getAccessibleBranches = () => {
    console.log('getAccessibleBranches called:', { branches, user, userRole: user?.role });
    if (!branches || !user) {
      console.log('No branches or user data available');
      return [];
    }
    
    switch (user.role) {
      case 'admin':
      case 'organization_owner':
        console.log('Admin/org owner - returning all branches:', branches);
        return branches; // Can access all branches
      case 'branch_manager':
      case 'Branch Manager':
      case 'coordinator':
      case 'Coordinator':
        console.log('Branch manager/coordinator - returning all branches:', branches);
        return branches; // Allow coordinators and branch managers to see all branches for messaging
      default:
        console.log('Default case - no branch access');
        return [];
    }
  };

  const getAccessibleDepartments = () => {
    console.log('getAccessibleDepartments called:', { departments, user, userRole: user?.role });
    if (!departments || !user) {
      console.log('No departments or user data available');
      return [];
    }
    
    switch (user.role) {
      case 'admin':
      case 'organization_owner':
        console.log('Admin/org owner - returning all departments:', departments);
        return departments; // Can access all departments
      case 'branch_manager':
      case 'Branch Manager':
        const branchDepts = departments.filter(d => d.branchId === user.branchId);
        console.log('Branch manager - filtered departments:', branchDepts);
        return branchDepts;
      case 'coordinator':
      case 'Coordinator':
        console.log('Coordinator - returning all departments:', departments);
        return departments; // Allow coordinators to see all departments for messaging
      default:
        console.log('Default case - no department access');
        return [];
    }
  };

  // Check if user can access organization-wide selection
  const canAccessOrganization = () => {
    if (!user) return false;
    return user.role === 'admin' || user.role === 'organization_owner';
  };

  // Get users from selected branches/departments
  const getUsersFromSelection = () => {
    const accessibleUsers = getAccessibleUsers();
    let selectedUserIds: string[] = [...selectedUsers];

    if (bulkSelectionType === 'branch') {
      selectedBranches.forEach(branchId => {
        const branchUsers = accessibleUsers.filter(u => u.branchId === branchId);
        selectedUserIds.push(...branchUsers.map(u => u.id));
      });
    }

    if (bulkSelectionType === 'department') {
      selectedDepartments.forEach(deptId => {
        const deptUsers = accessibleUsers.filter(u => u.departmentId === deptId);
        selectedUserIds.push(...deptUsers.map(u => u.id));
      });
    }

    if (bulkSelectionType === 'organization') {
      // Add all users from the organization
      selectedUserIds.push(...accessibleUsers.map(u => u.id));
    }

    // Remove duplicates and exclude current user
    return Array.from(new Set(selectedUserIds)).filter(id => id !== user?.id);
  };

  // Save background settings to localStorage
  useEffect(() => {
    localStorage.setItem('chatBackground', chatBackground);
  }, [chatBackground]);

  useEffect(() => {
    localStorage.setItem('customBackgroundUrl', customBackgroundUrl);
  }, [customBackgroundUrl]);

  // Load data when component mounts - DON'T reload when switching tabs
  useEffect(() => {
    if (token && user) {
      // Load all necessary data once when component mounts
      if (!users || users.length === 0) refetchUsers();
      if (!allMessages || allMessages.length === 0) fetchAllMessages(true);
      if (!groups || groups.length === 0) refetchGroups();
      refetchUnreadCounts();
      if (!branches || branches.length === 0) refetchBranches();
      if (!departments || departments.length === 0) refetchDepartments();
    }
  }, [token, user]); // Only depend on token and user, not activeTab

  // Simple tab switching without reloading data
  const handleTabSwitch = (tab: 'direct' | 'groups') => {
    setActiveTab(tab);
    if (tab === 'direct') {
      setSelectedGroup(null);
    } else if (tab === 'groups') {
      setSelectedConversation(null);
    }
  };

  // Load branches and departments when creating groups
  useEffect(() => {
    if (showCreateGroup && !branches) {
      refetchBranches();
    }
    if (showCreateGroup && !departments) {
      refetchDepartments();
    }
  }, [showCreateGroup, branches, departments]);

  // Mark messages as read when conversation is opened
  useEffect(() => {
    const markMessagesAsRead = async () => {
      if (selectedConversation && user?.id && token) {
        try {
          const response = await apiCall('/api/messages/mark-read', {
            method: 'PUT',
            body: { senderId: selectedConversation },
            token: token
          });
          
          console.log('Mark as read response:', response);
          
          // Refetch unread counts without reloading conversation to prevent duplicate messages
          setTimeout(() => {
            refetchUnreadCounts();
          }, 100);
        } catch (error) {
          console.error('Failed to mark messages as read:', error);
        }
      }
    };

    markMessagesAsRead();
  }, [selectedConversation, user?.id, token]);
  //     const markAsRead = async () => {
  //       try {
  //         await apiCall('/api/messages/mark-read', {
  //           method: 'PUT',
  //           body: { senderId: selectedConversation },
  //           token
  //         });
  //         refetchMessages();
  //       } catch (error) {
  //         console.error('Failed to mark messages as read:', error);
  //       }
  //     };
  //     markAsRead();
  //   }
  // }, [selectedConversation, user?.id, token, refetchMessages]);

  // Available chat backgrounds with improved transparency
  const chatBackgrounds = [
    { id: 'solid', name: 'Clean', class: 'bg-gray-900' },
    { id: 'subtle-gradient', name: 'Subtle Blue', class: 'bg-gradient-to-br from-blue-50/30 to-purple-50/30 dark:from-blue-900/10 dark:to-purple-900/10' },
    { id: 'warm-gradient', name: 'Warm Sunset', class: 'bg-gradient-to-br from-orange-50/30 to-pink-50/30 dark:from-orange-900/10 dark:to-pink-900/10' },
    { id: 'nature-gradient', name: 'Nature Green', class: 'bg-gradient-to-br from-green-50/30 to-teal-50/30 dark:from-green-900/10 dark:to-teal-900/10' },
    { id: 'dots-subtle', name: 'Subtle Dots', class: 'bg-dots-pattern' },
    { id: 'geometric-light', name: 'Light Geometry', class: 'bg-geometric-pattern' },
    { id: 'waves-soft', name: 'Soft Waves', class: 'bg-waves-pattern' },
    { id: 'bubbles-transparent', name: 'Transparent Bubbles', class: 'bg-bubbles-pattern' },
    { id: 'stars-night', name: 'Starry Night', class: 'bg-stars-pattern' },
    { id: 'mesh-gradient', name: 'Mesh Gradient', class: 'bg-mesh-pattern' },
    { id: 'custom', name: 'Custom Image', class: 'bg-custom-pattern' }
  ];

  // Sample emojis for the emoji picker
  const emojis = ['😊', '😂', '❤️', '👍', '🎉', '🔥', '✨', '🙌', '👏', '🤔', '😎', '🥳', '😍', '🤩', '👋', '🙏', '💯', '⭐', '💪', '🚀'];

  // Handle pre-selected user from navigation and detect Aria chat
  useEffect(() => {
    const urlParams = new URLSearchParams(location.search);
    const ariaMode = urlParams.get('aria');
    
    if (ariaMode === 'true') {
      // Auto-select Aria when coming from "Raise a Concern"
      setActiveTab('direct');
      setSelectedConversation('ai-assistant');
      setSelectedGroup(null);
      
      // Auto-open the conversation if users exist
      if (users && users.length > 0) {
        loadConversationMessages('ai-assistant');
      }
    } else if (location.state?.selectedUserId) {
      setActiveTab('direct');
      setSelectedConversation(location.state.selectedUserId);
      setSelectedGroup(null);
    }
  }, [location.search, location.state, users]);

  // Auto-scroll to bottom of conversation messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversationMessages]);

  // Mark messages as read when conversation is opened (DISABLED to prevent infinite loop)
  // TODO: Implement proper mark-as-read functionality without causing infinite loops
  // useEffect(() => {
  //   if (selectedConversation && messages) {
  //     const unreadMessages = messages.filter(msg => 
  //       msg.senderId === selectedConversation && 
  //       msg.receiverId === user?.id && 
  //       !msg.read
  //     );
  //     
  //     unreadMessages.forEach(async (msg) => {
  //       try {
  //         await apiCall(`/api/messages/${msg.id}`, {
  //           method: 'PUT',
  //           body: { read: true },
  //           token: token!
  //         });
  //       } catch (error) {
  //         console.error('Failed to mark message as read:', error);
  //       }
  //     });
  //     
  //     if (unreadMessages.length > 0) {
  //       setTimeout(() => refetchMessages(), 500);
  //     }
  //   }
  // }, [selectedConversation, messages, user?.id, token, refetchMessages]);

  // Handle anonymous reporting
  const handleAnonymousReport = async () => {
    if (!anonymousReportContent.trim()) {
      toast.error('Please describe your concern');
      return;
    }

    try {
      const response = await fetch('/api/ai-report', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ 
          message: anonymousReportContent,
          reportAnonymously: true
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to submit anonymous report');
      }

      const result = await response.json();
      
      // Add confirmation message to AI chat
      const confirmationMessage: Message = {
        id: `confirmation-${Date.now()}`,
        content: result.message,
        senderId: 'ai-assistant',
        receiverId: user?.id || '',
        createdAt: new Date().toISOString(),
        timestamp: new Date().toISOString(),
        read: true,
        messageType: 'system'
      };

      setConversationMessages(prev => [...prev, confirmationMessage]);
      setShowAnonymousReportDialog(false);
      setAnonymousReportContent('');
      
      toast.success('Your anonymous report has been sent to management');
    } catch (error: any) {
      toast.error(error.message || 'Failed to submit anonymous report');
    }
  };

  // Handle action button clicks in AI messages
  const handleActionClick = (actionType: string, messageContent: string) => {
    if (actionType === 'anonymous_report') {
      setAnonymousReportContent(messageContent);
      setShowAnonymousReportDialog(true);
    }
  };

  // Handle category selection for anonymous reporting
  const handleCategorySelection = (categoryId: string, categoryLabel: string) => {
    setSelectedCategory(categoryId);
    
    // Add confirmation message and move to sharing options
    const confirmMessage: Message = {
      id: `category-confirm-${Date.now()}`,
      content: `✅ **${categoryLabel}** selected. Now, who would you like me to report this to?`,
      senderId: 'ai-assistant',
      receiverId: user?.id || '',
      createdAt: new Date().toISOString(),
      timestamp: new Date().toISOString(),
      read: true,
      messageType: 'text'
    };

    const sharingMessage: Message = {
      id: `sharing-options-${Date.now()}`,
      content: "Please choose who should receive this anonymous report:",
      senderId: 'ai-assistant',
      receiverId: user?.id || '',
      createdAt: new Date().toISOString(),
      timestamp: new Date().toISOString(),
      read: true,
      messageType: 'sharing_options',
      actionType: 'select_sharing',
      category: categoryId
    };

    setConversationMessages(prev => [...prev, confirmMessage, sharingMessage]);
  };

  // Handle sharing options selection
  const handleSharingSelection = (shareWith: string, shareWithLabel: string) => {
    setSelectedShareWith(shareWith);
    
    // Add final confirmation and option to close conversation
    const confirmMessage: Message = {
      id: `sharing-confirm-${Date.now()}`,
      content: `✅ Your report will be sent to **${shareWithLabel}** ${keepAnonymous ? 'anonymously' : 'with your identity'}.`,
      senderId: 'ai-assistant',
      receiverId: user?.id || '',
      createdAt: new Date().toISOString(),
      timestamp: new Date().toISOString(),
      read: true,
      messageType: 'text'
    };

    const summaryMessage: Message = {
      id: `conversation-summary-${Date.now()}`,
      content: `Would you like to close this conversation and send the report now? I'll create a summary of our discussion and send it to ${shareWithLabel}.`,
      senderId: 'ai-assistant',
      receiverId: user?.id || '',
      createdAt: new Date().toISOString(),
      timestamp: new Date().toISOString(),
      read: true,
      messageType: 'conversation_summary',
      actionType: 'close_conversation',
      category: selectedCategory,
      shareWith: shareWith,
      anonymousMode: keepAnonymous
    };

    setConversationMessages(prev => [...prev, confirmMessage, summaryMessage]);
  };

  // Handle conversation closing and report generation
  const handleCloseConversation = async () => {
    try {
      // Generate conversation summary and send to backend
      const conversationSummary = conversationMessages
        .filter(msg => msg.senderId === user?.id)
        .map(msg => msg.content)
        .join(' ');

      const reportData = {
        category: selectedCategory,
        shareWith: selectedShareWith,
        anonymousMode: keepAnonymous,
        conversationSummary,
        userBranch: user?.branchId,
        userDepartment: user?.departmentId,
        reportDate: new Date().toISOString()
      };

      const response = await fetch('/api/anonymous-reports', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify(reportData),
      });

      if (!response.ok) {
        throw new Error('Failed to submit report');
      }

      const result = await response.json();

      // Add final confirmation message
      const finalMessage: Message = {
        id: `final-confirmation-${Date.now()}`,
        content: `🎉 **Report submitted successfully!**\n\nYour ${selectedCategory} concern has been sent to ${selectedShareWith === 'admin' ? 'Company Admin' : 'Branch Manager'} ${keepAnonymous ? 'anonymously' : ''}.\n\nThey will review your report and take appropriate action. You can always reach out to me again if you need further assistance.\n\n*This conversation will be automatically cleared for your privacy.*`,
        senderId: 'ai-assistant',
        receiverId: user?.id || '',
        createdAt: new Date().toISOString(),
        timestamp: new Date().toISOString(),
        read: true,
        messageType: 'text'
      };

      setConversationMessages(prev => [...prev, finalMessage]);
      
      // Clear sensitive data
      setSelectedCategory('');
      setSelectedShareWith('');
      setKeepAnonymous(true);
      
      // Auto-clear conversation after 5 seconds for privacy
      setTimeout(() => {
        setConversationMessages([]);
      }, 5000);

      toast.success('Anonymous report submitted successfully');
      
    } catch (error: any) {
      toast.error(error.message || 'Failed to submit report');
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageText.trim()) return;

    const messageContent = messageText.trim();
    setMessageText(''); // Clear input immediately for better UX

    // Create optimistic message for immediate UI feedback
    const optimisticMessage: Message = {
      id: `temp-${Date.now()}`,
      content: messageContent,
      senderId: user?.id || '',
      receiverId: activeTab === 'direct' ? selectedConversation : undefined,
      groupId: activeTab === 'groups' ? selectedGroup : undefined,
      createdAt: new Date().toISOString(),
      timestamp: new Date().toISOString(),
      read: false,
      messageType: 'text',
      isOptimistic: true
    } as Message;

    // Add optimistic message to UI immediately for instant feedback
    setOptimisticMessages(prev => [...prev, optimisticMessage]);
    
    // Auto-scroll to show the new message immediately
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 50);
    
    try {
      // Regular messaging
      const messageData = {
        content: messageContent,
        ...(activeTab === 'direct' 
          ? { receiverId: selectedConversation }
          : { groupId: selectedGroup }
        )
      };

      const newMessage = await apiCall('/api/messages', {
        method: 'POST',
        body: messageData,
        token: token!
      });

      // Remove optimistic message and replace with real message
      setOptimisticMessages(prev => prev.filter(msg => msg.id !== optimisticMessage.id));
      
      // Add real message to conversation messages (no duplicates)
      setConversationMessages(prev => {
        const messageExists = prev.some(m => m.id === newMessage.id);
        if (messageExists) return prev;
        return [...prev, newMessage];
      });
      
      // Update allMessages cache for sidebar (no duplicates)
      setAllMessages(prev => {
        const messageExists = prev.some(m => m.id === newMessage.id);
        if (messageExists) return prev;
        return [...prev, newMessage];
      });
      
    } catch (error: any) {
      // Remove failed optimistic message and restore input
      setOptimisticMessages(prev => prev.filter(msg => msg.id !== optimisticMessage.id));
      setMessageText(messageContent); // Restore message on error
      toast.error(error.message || 'Failed to send message');
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalUserIds = getUsersFromSelection();
    
    if (!newGroupName.trim() || finalUserIds.length === 0) {
      toast.error('Please enter a group name and select at least one member');
      return;
    }

    if (!canCreateGroup()) {
      console.log('Permission check failed:', {
        user: user?.email,
        role: user?.role,
        canCreate: canCreateGroup()
      });
      toast.error('You do not have permission to create groups');
      return;
    }

    try {
      // Make sure we include the current user in the members array
      const members = [...finalUserIds];
      if (user?.id && !members.includes(user.id)) {
        members.push(user.id);
      }

      await apiCall('/api/groups', {
        method: 'POST',
        body: {
          name: newGroupName,
          members: members,
          type: 'custom',
          createdBy: user?.id
        },
        token: token!
      });

      toast.success('Group created successfully!');
      setNewGroupName('');
      setSelectedUsers([]);
      setSelectedBranches([]);
      setSelectedDepartments([]);
      setBulkSelectionType('individual');
      setShowCreateGroup(false);
      refetchGroups();
    } catch (error: any) {
      toast.error(error.message || 'Failed to create group');
    }
  };

  const handleAddMembersToGroup = async () => {
    if (!selectedGroup || selectedUsers.length === 0) {
      toast.error('Please select members to add');
      return;
    }

    try {
      await apiCall(`/api/groups/${selectedGroup}/members`, {
        method: 'POST',
        body: { userIds: selectedUsers },
        token: token!
      });

      toast.success('Members added successfully!');
      setShowAddMembers(false);
      setSelectedUsers([]);
      refetchGroups();
    } catch (error: any) {
      toast.error(error.message || 'Failed to add members');
    }
  };

  const handleDeleteGroup = async (groupId: string) => {
    if (window.confirm('Are you sure you want to delete this group? This action cannot be undone.')) {
      try {
        await apiCall(`/api/groups/${groupId}`, {
          method: 'DELETE',
          token: token!
        });

        toast.success('Group deleted successfully!');
        setSelectedGroup(null);
        setShowGroupSettings(false);
        refetchGroups();
      } catch (error: any) {
        toast.error(error.message || 'Failed to delete group');
      }
    }
  };

  const getDirectConversations = () => {
    // Return empty array if no data loaded yet
    if (!users || !user) {
      console.log('getDirectConversations: Missing data', { 
        allMessages: allMessages?.length || 0, 
        users: users?.length || 0, 
        user: !!user
      });
      return [];
    }
    
    console.log('getDirectConversations: Processing', { 
      allMessagesCount: allMessages?.length || 0, 
      usersCount: users.length,
      userRole: user.role,
      userBranchId: user.branchId
    });
    
    // Find conversations with messages
    const conversationMap = new Map();
    
    if (allMessages && allMessages.length > 0) {
      allMessages.forEach((message: any) => {
        if (message.groupId) return; // Skip group messages
        
        const otherUserId = message.senderId === user.id ? message.receiverId : message.senderId;
        if (!otherUserId || otherUserId === user.id) return;
        
        const existing = conversationMap.get(otherUserId);
        if (!existing || new Date(message.createdAt || message.timestamp) > new Date(existing.timestamp)) {
          conversationMap.set(otherUserId, {
            ...message,
            otherUserId,
            timestamp: message.createdAt || message.timestamp
          });
        }
      });
    }
    
    // Get all available users (including AI assistant)
    const availableUsers = users.filter((u: any) => u.id !== user.id);
    
    // Create conversations for all users, prioritizing those with messages
    const conversations = availableUsers.map((otherUser: any) => {
      const lastMessage = conversationMap.get(otherUser.id);
      const unreadCount = unreadCounts?.unreadCountsByChat?.[otherUser.id] || 0;
      
      return {
        id: `conv-${otherUser.id}`,
        content: lastMessage ? lastMessage.content : (otherUser.isAI ? 'Hi! I\'m here to help with any workplace concerns you have.' : 'Start a conversation'),
        senderId: lastMessage ? lastMessage.senderId : null,
        receiverId: lastMessage ? lastMessage.receiverId : null,
        createdAt: lastMessage ? lastMessage.timestamp : new Date().toISOString(),
        timestamp: lastMessage ? lastMessage.timestamp : new Date().toISOString(),
        otherUser,
        unreadCount,
        read: unreadCount === 0,
        hasMessages: !!lastMessage
      };
    });

    // Apply search filter
    const filteredConversations = conversations.filter((conversation: any) => {
      if (!searchTerm) return true;
      return conversation.otherUser.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
             conversation.otherUser.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
             (conversation.otherUser.role && conversation.otherUser.role.toLowerCase().includes(searchTerm.toLowerCase()));
    });

    // Sort: AI assistant first, then by most recent message, then users without messages
    const sortedConversations = filteredConversations.sort((a: any, b: any) => {
      // AI assistant always first
      if (a.otherUser.isAI && !b.otherUser.isAI) return -1;
      if (!a.otherUser.isAI && b.otherUser.isAI) return 1;
      
      // Users with messages before users without messages
      if (a.hasMessages && !b.hasMessages) return -1;
      if (!a.hasMessages && b.hasMessages) return 1;
      
      // Sort by timestamp
      return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
    });
    
    console.log('getDirectConversations: Final result', { 
      conversationsCount: sortedConversations.length,
      conversations: sortedConversations.map(c => ({ 
        otherUser: c.otherUser.name, 
        isAI: c.otherUser.isAI,
        hasMessages: c.hasMessages,
        lastMessage: c.content?.substring(0, 50) 
      }))
    });
    
    return sortedConversations;
  };

  const getConversationMessages = () => {
    if (!selectedConversation) return [];
    
    // Use lazy-loaded conversation messages instead of all messages
    const filteredMessages = conversationMessages;
    
    // Add relevant optimistic messages for this conversation
    const relevantOptimisticMessages = optimisticMessages.filter(msg => 
      (msg.senderId === user?.id && msg.receiverId === selectedConversation) ||
      (msg.senderId === selectedConversation && msg.receiverId === user?.id)
    );
    
    // Merge real and optimistic messages, then sort
    const allMessages = [...filteredMessages, ...relevantOptimisticMessages]
      .sort((a, b) => new Date(a.createdAt || a.timestamp || 0).getTime() - new Date(b.createdAt || b.timestamp || 0).getTime());
    
    return allMessages;
  };

  const getGroupMessages = () => {
    if (!selectedGroup) return [];
    
    // Use lazy-loaded conversation messages for groups too
    const filteredMessages = conversationMessages;
    
    // Add relevant optimistic messages for this group
    const relevantOptimisticMessages = optimisticMessages.filter(msg => 
      msg.groupId === selectedGroup
    );
    
    // Merge real and optimistic messages, then sort
    const allMessages = [...filteredMessages, ...relevantOptimisticMessages]
      .sort((a, b) => {
        const timeA = a.timestamp || a.createdAt || '0';
        const timeB = b.timestamp || b.createdAt || '0';
        return new Date(timeA).getTime() - new Date(timeB).getTime();
      });
    
    return allMessages;
  };

  const getUserName = (userId: string) => {
    if (!users) return 'Unknown User';
    const foundUser = users.find((u: any) => u.id === userId);
    return foundUser?.name || 'Unknown User';
  };

  const getAvailableUsers = () => {
    if (!users) return [];
    
    let availableUsers = users.filter((u: any) => u.id !== user?.id);
    
    if (showAddMembers && selectedGroup && groups) {
      const group = groups.find((g: any) => g.id === selectedGroup);
      if (group && group.members) {
        availableUsers = availableUsers.filter((u: any) => !group.members.includes(u.id));
      }
    }
    
    return availableUsers;
  };

  const isGroupAdmin = (groupId: string) => {
    if (!groups) return false;
    const group = groups.find((g: any) => g.id === groupId);
    return group?.createdBy === user?.id;
  };

  const addEmoji = (emoji: string) => {
    setMessageText(prev => prev + emoji);
    setShowEmojiPicker(false);
  };

  const formatMessageTime = (timestamp: string | undefined) => {
    if (!timestamp) return '';
    const messageDate = new Date(timestamp);
    const now = new Date();
    
    // If message is from today, show time only
    if (messageDate.toDateString() === now.toDateString()) {
      return messageDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    
    // If message is from yesterday, show "Yesterday" + time
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    if (messageDate.toDateString() === yesterday.toDateString()) {
      return `Yesterday, ${messageDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    }
    
    // If message is from this week, show day name + time
    const weekAgo = new Date(now);
    weekAgo.setDate(now.getDate() - 7);
    if (messageDate > weekAgo) {
      return messageDate.toLocaleDateString([], { weekday: 'short' }) + ', ' + 
             messageDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    
    // Otherwise show date + time
    return messageDate.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ', ' + 
           messageDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const getMessageReadStatus = (message: Message) => {
    if (message.senderId !== user?.id) return null;
    
    return message.read ? (
      <PremiumIcon icon={CheckCheck} variant="teams" className="h-3 w-3 text-blue-500" premiumVariant={true} />
    ) : (
      <PremiumIcon icon={Check} variant="teams" className="h-3 w-3 text-gray-400" premiumVariant={true} />
    );
  };

  const handleTyping = () => {
    // In a real app, this would emit a typing event to the server
    setIsTyping(true);
    
    // Clear any existing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    
    // Set a timeout to stop the typing indicator
    typingTimeoutRef.current = setTimeout(() => {
      setIsTyping(false);
    }, 3000);
  };

  const handleCustomBackgroundUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      // Check if it's an image
      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = (e) => {
          const imageUrl = e.target?.result as string;
          setCustomBackgroundUrl(imageUrl);
          setChatBackground('custom');
          setShowBackgroundPicker(false);
        };
        reader.readAsDataURL(file);
      } else {
        toast.error('Please upload an image file');
      }
    }
  };

  // File upload handlers
  const handleFileUpload = async (file: File) => {
    const validation = validateFile(file);
    if (!validation.valid) {
      toast.error(validation.error || 'Invalid file');
      return;
    }

    setUploadingFile(true);
    try {
      const fileType = getFileType(file.type);
      const base64Data = await fileToBase64(file);
      let thumbnailData = '';

      // Create thumbnail for images and videos
      if (fileType === 'image' || fileType === 'video') {
        try {
          thumbnailData = await createThumbnail(file);
        } catch (error) {
          console.warn('Failed to create thumbnail:', error);
        }
      }

      // Send message with file attachment
      await sendFileMessage({
        content: file.name,
        messageType: fileType,
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type,
        fileData: base64Data,
        thumbnail: thumbnailData,
      });

      toast.success('File uploaded successfully!');
    } catch (error) {
      console.error('File upload error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Failed to upload file';
      toast.error(errorMessage);
    } finally {
      setUploadingFile(false);
    }
  };

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      handleFileUpload(file);
    }
    // Reset input
    if (event.target) event.target.value = '';
  };

  const handleDocumentUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      handleFileUpload(file);
    }
    // Reset input
    if (event.target) event.target.value = '';
  };

  const handleGifSelect = async (gifUrl: string, title: string) => {
    setShowGifPicker(false);
    setUploadingFile(true);

    try {
      // Fetch the GIF data
      const response = await fetch(gifUrl);
      const blob = await response.blob();
      
      // Convert to base64
      const reader = new FileReader();
      reader.onload = async () => {
        const base64Data = reader.result as string;
        const base64WithoutPrefix = base64Data.split(',')[1];

        // Send as GIF message
        await sendFileMessage({
          content: title,
          messageType: 'gif',
          fileName: `${title}.gif`,
          fileSize: blob.size,
          mimeType: 'image/gif',
          fileData: base64WithoutPrefix,
          thumbnail: '',
        });

        toast.success('GIF sent!');
      };
      reader.readAsDataURL(blob);
    } catch (error) {
      console.error('GIF upload error:', error);
      toast.error('Failed to send GIF');
    } finally {
      setUploadingFile(false);
    }
  };

  const sendFileMessage = async (messageData: Partial<Message>) => {
    if (!user) return;

    const newMessage = {
      senderId: user.id,
      receiverId: selectedConversation || undefined,
      groupId: selectedGroup || undefined,
      ...messageData,
    };

    try {
      const response = await fetch('/api/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify(newMessage),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Server response:', errorText);
        throw new Error(`Failed to send message: ${response.status} ${response.statusText}`);
      }

      // Force immediate refresh of conversation messages with a small delay to ensure server processing
      setTimeout(async () => {
        if (selectedConversation) {
          await loadConversationMessages(selectedConversation);
        } else if (selectedGroup) {
          await loadConversationMessages(undefined, selectedGroup);
        }
        await refetchUnreadCounts();
        // Scroll to bottom to show the new message
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    } catch (error) {
      console.error('Failed to send file message:', error);
      throw error;
    }
  };

  const directConversations = getDirectConversations();
  const currentConversationMessages = getConversationMessages().sort((a, b) => 
    new Date(a.createdAt || a.timestamp).getTime() - new Date(b.createdAt || b.timestamp).getTime()
  );
  const groupMessages = getGroupMessages().sort((a, b) => 
    new Date(a.createdAt || a.timestamp).getTime() - new Date(b.createdAt || b.timestamp).getTime()
  );
  const availableUsers = getAvailableUsers();
  
  console.log('RENDER STATE:', {
    usersLength: users?.length || 0,
    allMessagesLength: allMessages?.length || 0,
    directConversationsLength: directConversations?.length || 0,
    selectedConversation
  });

  // Get current background class and handle custom backgrounds
  const getCurrentBackgroundStyle = () => {
    if (chatBackground === 'custom' && customBackgroundUrl) {
      return {
        backgroundImage: `url(${customBackgroundUrl})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        position: 'relative' as const,
      };
    }
    const bgConfig = chatBackgrounds.find(bg => bg.id === chatBackground) || chatBackgrounds[0];
    return { className: bgConfig.class };
  };

  const currentBackgroundStyle = getCurrentBackgroundStyle();

  return (
    <div className="h-[calc(100vh-4rem)] flex" style={{backgroundColor: 'var(--bg-color)'}}>
      {/* Sidebar - WhatsApp style mobile responsiveness */}
      <div className={`${isMobile && !showMobileChatList ? 'hidden' : 'flex'} ${isMobile ? 'w-full' : 'w-80'} ${!isMobile ? 'border-r border-gray-700' : ''} flex-col`}>
        {/* Header */}
        <div className="p-4 md:p-6 border-b border-gray-700">
          <div className="flex items-center space-x-3 mb-4">
            {/* Mobile Back Button */}
            <button
              onClick={() => window.history.back()}
              className="md:hidden p-2 text-gray-400 hover:text-gray-200 hover:bg-gray-800 rounded-lg transition-colors duration-200"
              title="Back"
            >
              <ChevronRight className="h-5 w-5 rotate-180" />
            </button>
            <h1 className="text-xl md:text-2xl font-bold text-white">Messages</h1>
          </div>
          
          {/* Tabs */}
          <div className="flex space-x-1 bg-gray-800 rounded-xl p-1">
            <button
              onClick={() => handleTabSwitch('direct')}
              className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 flex-1 justify-center ${
                activeTab === 'direct'
                  ? 'bg-gray-700 text-white shadow-sm'
                  : 'text-gray-300'
              }`}
            >
              <MessageSquare className="h-4 w-4" />
              <span>Direct</span>
            </button>
            <button
              onClick={() => handleTabSwitch('groups')}
              className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 flex-1 justify-center ${
                activeTab === 'groups'
                  ? 'bg-gray-700 text-white shadow-sm'
                  : 'text-gray-300'
              }`}
            >
              <Users className="h-4 w-4" />
              <span>Groups</span>
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="p-3 md:p-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
            <input
              type="text"
              placeholder={activeTab === 'direct' ? "Search team members..." : "Search groups..."}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 md:py-2 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm md:text-base"
              style={{backgroundColor: 'var(--card-bg-color)', color: 'var(--primary-text-color)', border: '1px solid var(--border-color)'}}
            />
          </div>
          
          {activeTab === 'groups' && (
            <button
              onClick={async () => {
                // Show loading state while fetching
                setLoadingConversations(true);
                
                console.log('Opening create group modal, current data:', {
                  usersCount: users?.length || 0,
                  branchesCount: branches?.length || 0,
                  departmentsCount: departments?.length || 0
                });
                
                // Force refresh of all data and wait for completion
                try {
                  await Promise.all([
                    refetchUsers(),
                    refetchBranches(), 
                    refetchDepartments()
                  ]);
                  
                  // Small delay to ensure state updates
                  await new Promise(resolve => setTimeout(resolve, 100));
                  
                  console.log('Data loaded successfully:', {
                    usersCount: users?.length || 0,
                    branchesCount: branches?.length || 0,
                    departmentsCount: departments?.length || 0
                  });
                  
                  setShowCreateGroup(true);
                } catch (error) {
                  console.error('Failed to load data:', error);
                  toast.error('Failed to load data. Please try again.');
                } finally {
                  setLoadingConversations(false);
                }
              }}
              className="w-full mt-3 flex items-center justify-center space-x-2 px-4 py-2 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg hover:from-blue-700 hover:to-purple-700 transition-all duration-200 shadow-md hover:shadow-lg transform hover:translate-y-[-2px]"
            >
              <Plus className="h-4 w-4" />
              <span>Create Group</span>
            </button>
          )}
        </div>

        {/* Conversations/Groups List */}
        <div className="flex-1 overflow-y-auto">
          {activeTab === 'direct' ? (
            <div className="space-y-1 px-3 md:px-4">
              {users.length === 0 ? (
                <div className="text-center py-8">
                  <MessageSquare className="h-12 w-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
                  <p className="text-gray-500 dark:text-gray-400 text-sm">
                    {!users || users.length === 0 ? 'Click to load conversations' : 'No conversations yet'}
                  </p>
                  {(!users || users.length === 0) && (
                    <button 
                      onClick={() => {
                        refetchUsers();
                        refetchUnreadCounts();
                        fetchAllMessages();
                      }}
                      disabled={loadingConversations}
                      className="mt-3 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
                    >
                      {loadingConversations ? 'Loading...' : 'Load Conversations'}
                    </button>
                  )}
                </div>
              ) : loadingConversations ? (
                // Show loading skeleton for conversations
                <div className="space-y-3">
                  {[1, 2, 3].map(i => (
                    <div key={i} className="p-3 rounded-xl animate-pulse">
                      <div className="flex items-center space-x-3">
                        <div className="h-10 w-10 bg-gray-300 dark:bg-gray-600 rounded-full"></div>
                        <div className="flex-1">
                          <div className="h-4 bg-gray-300 dark:bg-gray-600 rounded w-3/4 mb-2"></div>
                          <div className="h-3 bg-gray-700 dark:bg-gray-700 rounded w-1/2"></div>
                        </div>
                      </div>
                    </div>
                  ))}
                  <p className="text-center text-xs text-gray-500 dark:text-gray-400 italic">
                    Loading conversations...
                  </p>
                </div>
              ) : directConversations.length === 0 ? (
                searchTerm ? (
                  // Show search results for team members when searching
                  users
                    .filter((u: any) => u.id !== user.id)
                    .filter((u: any) => {
                      return u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                             u.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
                             (u.role && u.role.toLowerCase().includes(searchTerm.toLowerCase()));
                    })
                    .map((teamMember: any) => (
                      <button
                        key={teamMember.id}
                        onClick={() => {
                          setSelectedConversation(teamMember.id);
                          setSelectedGroup(null);
                          setSearchTerm(''); // Clear search after selection
                          // Hide chat list on mobile when selecting conversation
                          if (isMobile) {
                            setShowMobileChatList(false);
                          }
                          loadConversationMessages(teamMember.id);
                        }}
                        className="w-full p-3 rounded-xl text-left transition-all duration-200 hover:bg-gray-800"
                      >
                        <div className="flex items-center space-x-3">
                          <div className="h-10 w-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center shadow-md">
                            <span className="text-white font-semibold text-sm">
                              {teamMember.name.charAt(0).toUpperCase()}
                            </span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between">
                              <p className="text-sm font-semibold text-white truncate">
                                {teamMember.name}
                              </p>
                            </div>
                            <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                              {teamMember.role}
                            </p>
                            <p className="text-xs text-gray-300 truncate mt-1">
                              Start a conversation...
                            </p>
                          </div>
                        </div>
                      </button>
                    ))
                ) : (
                  <div className="text-center py-8">
                    <MessageSquare className="h-12 w-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
                    <p className="text-gray-500 dark:text-gray-400 text-sm">No conversations yet</p>
                    <p className="text-gray-400 dark:text-gray-500 text-xs">Use search to find team members</p>
                  </div>
                )
              ) : (
                directConversations.map((conversation) => (
                  <button
                    key={conversation.otherUser.id}
                    onClick={() => {
                      setSelectedConversation(conversation.otherUser.id);
                      setSelectedGroup(null);
                      // Hide chat list on mobile when selecting conversation
                      if (isMobile) {
                        setShowMobileChatList(false);
                      }
                      // Lazy load messages for this conversation
                      loadConversationMessages(conversation.otherUser.id);
                    }}
                    className={`w-full p-2 md:p-3 rounded-xl text-left transition-all duration-200 hover:bg-gray-800 mobile-conversation-item ${
                      selectedConversation === conversation.otherUser.id
                        ? 'bg-blue-900/20 border border-blue-700'
                        : ''
                    }`}
                  >
                    <div className="mobile-conversation-header md:flex md:items-center md:space-x-3">
                      <div className="relative flex-shrink-0">
                        <UserAvatar user={conversation.otherUser} size="lg" />
                        {conversation.unreadCount > 0 && (
                          <div className="absolute -top-1 -right-1 bg-red-500 text-white text-xs font-bold rounded-full h-4 w-4 md:h-5 md:w-5 flex items-center justify-center shadow-lg animate-pulse">
                            {conversation.unreadCount > 9 ? '9+' : conversation.unreadCount}
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0 mt-2 md:mt-0">
                        <div className="flex items-center justify-between mb-1 md:mb-0">
                          <p className="text-sm font-semibold text-white truncate">
                            {conversation.otherUser.name}
                          </p>
                          <span className="text-xs text-gray-500 dark:text-gray-400">
                            {formatMessageTime(conversation.createdAt || conversation.timestamp)}
                          </span>
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                          {conversation.otherUser.role}
                        </p>
                        <p className="text-xs text-gray-300 truncate mt-1">
                          {conversation.senderId === user?.id ? 'You: ' : ''}{conversation.content}
                        </p>
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          ) : (
            <div className="space-y-1 px-4">
              {groups.length === 0 ? (
                <div className="text-center py-8">
                  <Users className="h-12 w-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
                  <p className="text-gray-500 dark:text-gray-400 text-sm">
                    {!groups || groups.length === 0 ? 'Click to load groups' : 'No groups yet'}
                  </p>
                  {(!groups || groups.length === 0) && (
                    <button 
                      onClick={() => refetchGroups()}
                      className="mt-3 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                    >
                      Load Groups
                    </button>
                  )}
                </div>
              ) : (
                groups
                  .filter((group) => {
                    if (!searchTerm) return true;
                    return group.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           group.type.toLowerCase().includes(searchTerm.toLowerCase());
                  })
                  .length === 0
              ) ? (
                <div className="text-center py-8">
                  <Users className="h-12 w-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
                  <p className="text-gray-500 dark:text-gray-400 text-sm">No groups yet</p>
                  <p className="text-gray-400 dark:text-gray-500 text-xs">Create your first group!</p>
                </div>
              ) : (
                groups
                  .filter((group) => {
                    if (!searchTerm) return true;
                    return group.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           group.type.toLowerCase().includes(searchTerm.toLowerCase());
                  })
                  .map((group) => (
                  <button
                    key={group.id}
                    onClick={() => {
                      setSelectedGroup(group.id);
                      setSelectedConversation(null);
                      // Hide chat list on mobile when selecting group
                      if (isMobile) {
                        setShowMobileChatList(false);
                      }
                      // Lazy load messages for this group
                      loadConversationMessages(undefined, group.id);
                    }}
                    className={`w-full p-3 rounded-xl text-left transition-all duration-200 hover:bg-gray-800 ${
                      selectedGroup === group.id
                        ? 'bg-blue-900/20 border border-blue-700'
                        : ''
                    }`}
                  >
                    <div className="flex items-center space-x-3">
                      <div className="h-10 w-10 rounded-full bg-gradient-to-br from-orange-500 to-red-500 flex items-center justify-center shadow-md">
                        <span className="text-white font-semibold text-sm">#</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-semibold text-white truncate">
                            {group.name}
                          </p>
                          {isGroupAdmin(group.id) && (
                            <Crown className="h-4 w-4 text-yellow-500" />
                          )}
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          {group.type === 'custom' ? 'Custom Group' : `${group.type} Group`} • {group.members?.length || 0} members
                        </p>
                      </div>
                    </div>
                  </button>
                  ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Main Chat Area - WhatsApp style mobile responsiveness */}
      <div className={`${isMobile && showMobileChatList ? 'hidden' : 'flex'} ${isMobile ? 'w-full' : 'flex-1'} flex-col`}>
        {selectedConversation || selectedGroup ? (
          <>
            {/* Chat Header */}
            <div className="p-4" style={{borderBottom: '1px solid var(--border-color)', backgroundColor: 'var(--card-bg-color)'}}>
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  {/* Mobile Back Button */}
                  {isMobile && (
                    <button
                      onClick={() => {
                        setShowMobileChatList(true);
                        setSelectedConversation(null);
                        setSelectedGroup(null);
                      }}
                      className="p-2 text-gray-400 hover:text-gray-300 hover:bg-gray-800 rounded-lg transition-all duration-200 mr-2"
                      title="Back to chats"
                    >
                      <ChevronRight className="h-5 w-5 rotate-180" />
                    </button>
                  )}
                  <div className="h-10 w-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center shadow-md">
                    <span className="text-white font-semibold text-sm">
                      {selectedConversation 
                        ? getUserName(selectedConversation).charAt(0).toUpperCase()
                        : '#'
                      }
                    </span>
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold text-white">
                      {selectedConversation 
                        ? getUserName(selectedConversation)
                        : groups?.find(g => g.id === selectedGroup)?.name
                      }
                    </h2>
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      {selectedConversation 
                        ? users?.find((u: any) => u.id === selectedConversation)?.role
                        : selectedGroup && groups ? `${groups.find(g => g.id === selectedGroup)?.memberCount || 0} members` : ''
                      }
                    </p>
                  </div>
                </div>
                
                <div className="flex items-center space-x-2">
                  {/* Chat actions */}
                  <div className="flex space-x-1">
                    <button className="p-2 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-all duration-200">
                      <Info className="h-5 w-5" />
                    </button>
                  </div>
                  
                  {/* Group-specific actions */}
                  {selectedGroup && isGroupAdmin(selectedGroup) && (
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => setShowAddMembers(true)}
                        className="p-2 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-all duration-200"
                        title="Add Members"
                      >
                        <UserPlus className="h-5 w-5" />
                      </button>
                      <button
                        onClick={() => setShowGroupSettings(true)}
                        className="p-2 text-gray-400 hover:text-gray-300 hover:bg-gray-800 rounded-lg transition-all duration-200"
                        title="Group Settings"
                      >
                        <Settings className="h-5 w-5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Messages */}
            <div 
              className={`flex-1 overflow-y-auto p-4 space-y-4 ${currentBackgroundStyle.className || ''}`}
              style={currentBackgroundStyle.className ? {} : currentBackgroundStyle}
            >
              {chatBackground === 'custom' && customBackgroundUrl && (
                <div className="absolute inset-0 pointer-events-none" style={{backgroundColor: 'var(--bg-color)', opacity: '0.7'}}></div>
              )}
              
              {/* Show loading skeleton at top when loading previous messages */}
              {loadingConversation && (
                <div className="space-y-4 mb-6">
                  <p className="text-center text-xs text-blue-500 dark:text-blue-400 italic animate-pulse mb-4">
                    Loading previous conversations...
                  </p>
                  {/* Loading skeleton messages */}
                  {[1, 2, 3].map(i => (
                    <div key={i} className={`flex ${i % 2 === 0 ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-xs lg:max-w-md ${i % 2 === 0 ? 'mr-2' : 'ml-2'}`}>
                        <div className={`p-4 rounded-2xl animate-pulse ${
                          i % 2 === 0 
                            ? 'bg-blue-200 dark:bg-blue-800' 
                            : 'bg-gray-700 dark:bg-gray-700'
                        }`}>
                          <div className={`h-4 rounded ${i % 3 === 0 ? 'w-3/4' : i % 3 === 1 ? 'w-full' : 'w-1/2'} ${
                            i % 2 === 0 
                              ? 'bg-blue-300 dark:bg-blue-700' 
                              : 'bg-gray-300 dark:bg-gray-600'
                          }`}></div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              
              {/* Always show current messages (whether loading or not) */}
              {(() => {
                const messagesToShow = selectedConversation ? currentConversationMessages : groupMessages;
                console.log('Displaying messages:', {
                  selectedConversation,
                  selectedGroup,
                  activeTab,
                  messageCount: messagesToShow.length,
                  firstMessage: messagesToShow[0]
                });
                return messagesToShow;
              })().map((message, index) => {
                const messagesToShow = selectedConversation ? currentConversationMessages : groupMessages;
                const isFirstInGroup = index === 0 || messagesToShow[index - 1].senderId !== message.senderId;
                const isLastInGroup = index === messagesToShow.length - 1 || messagesToShow[index + 1].senderId !== message.senderId;
                
                return (
                  <div
                    key={message.id}
                    className={`flex ${message.senderId === user?.id ? 'justify-end' : 'justify-start'}`}
                  >
                    <div className="flex items-end space-x-2 max-w-xs lg:max-w-md">
                      {/* Avatar (only show for first message in a group) */}
                      {message.senderId !== user?.id && isFirstInGroup && selectedGroup && (
                        <UserAvatar 
                          user={users?.find(u => u.id === message.senderId) || { id: message.senderId, name: getUserName(message.senderId) }} 
                          size="md" 
                          className="flex-shrink-0"
                        />
                      )}
                      
                      {/* Message bubble */}
                      <div className={`px-4 py-2 rounded-2xl ${
                        message.senderId === 'ai-assistant'
                          ? 'bg-gradient-to-r from-purple-600 to-purple-500 text-white rounded-bl-none border-2 border-purple-300 shadow-lg'
                          : message.senderId === user?.id
                            ? 'bg-gradient-to-r from-blue-600 to-blue-500 text-white rounded-br-none shadow-md'
                            : 'bg-gray-800 text-white rounded-bl-none shadow-md border border-gray-700'
                      } ${isFirstInGroup ? (message.senderId === user?.id ? 'rounded-tr-2xl' : 'rounded-tl-2xl') : 
                                          (message.senderId === user?.id ? 'rounded-tr-md' : 'rounded-tl-md')}
                        ${isLastInGroup ? (message.senderId === user?.id ? 'rounded-br-none' : 'rounded-bl-none') : 
                                         (message.senderId === user?.id ? 'rounded-br-md' : 'rounded-bl-md')}`}>
                        {selectedGroup && message.senderId !== user?.id && isFirstInGroup && (
                          <p className="text-xs font-semibold mb-1 opacity-70">
                            {getUserName(message.senderId)}
                          </p>
                        )}
                        
                        {/* Special handling for AI assistant */}
                        {message.senderId === 'ai-assistant' && isFirstInGroup && (
                          <div className="flex items-center mb-2">
                            <div className="w-6 h-6 bg-white rounded-full flex items-center justify-center mr-2">
                              <span className="text-purple-600 font-bold text-xs">AI</span>
                            </div>
                            <p className="text-xs font-semibold text-purple-100">
                              Aria - AI Assistant
                            </p>
                          </div>
                        )}

                        {/* Render file attachment or regular message */}
                        {message.messageType && message.messageType !== 'text' && message.messageType !== 'celebration' && message.messageType !== 'action' && message.fileData ? (
                          <FileAttachment
                            fileName={message.fileName || 'file'}
                            fileSize={message.fileSize || 0}
                            mimeType={message.mimeType || 'application/octet-stream'}
                            fileData={message.fileData}
                            thumbnail={message.thumbnail}
                            messageType={message.messageType}
                            className="max-w-xs"
                          />
                        ) : message.messageType === 'category_selection' ? (
                          /* Category Selection Interface */
                          <div className="space-y-4">
                            <div className="text-sm">
                              {message.content}
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              {[
                                { id: 'skills', label: 'Skills & Training', icon: Brain },
                                { id: 'workload', label: 'Work & Tasks', icon: Briefcase },
                                { id: 'bullying', label: 'Bullying & Harassment', icon: AlertTriangle },
                                { id: 'salary', label: 'Salary & Benefits', icon: DollarSign },
                                { id: 'culture', label: 'Work Culture', icon: UsersIcon },
                                { id: 'time', label: 'Time Management', icon: Clock3 },
                                { id: 'leadership', label: 'Leadership Issues', icon: Target },
                                { id: 'other', label: 'Other Concerns', icon: Info }
                              ].map((category) => {
                                const IconComponent = category.icon;
                                return (
                                  <button
                                    key={category.id}
                                    onClick={() => handleCategorySelection(category.id, category.label)}
                                    className="flex items-center space-x-2 p-3 bg-purple-600 text-white border border-purple-200 rounded-lg hover:bg-purple-700 transition-colors text-sm"
                                  >
                                    <IconComponent className="h-4 w-4" />
                                    <span>{category.label}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ) : message.messageType === 'sharing_options' ? (
                          /* Sharing Options Interface */
                          <div className="space-y-4">
                            <div className="text-sm">
                              {message.content}
                            </div>
                            <div className="space-y-3">
                              <div className="text-xs font-semibold text-purple-200 uppercase tracking-wide">
                                Report To:
                              </div>
                              <div className="grid grid-cols-1 gap-2">
                                <button
                                  onClick={() => handleSharingSelection('admin', 'Company Admin')}
                                  className="flex items-center space-x-3 p-3 bg-purple-600 text-white border border-purple-200 rounded-lg hover:bg-purple-700 transition-colors text-sm"
                                >
                                  <UserCheck className="h-4 w-4" />
                                  <div className="text-left">
                                    <div className="font-medium">Company Admin</div>
                                    <div className="text-xs text-gray-500">Report to company leadership</div>
                                  </div>
                                </button>
                                <button
                                  onClick={() => handleSharingSelection('branch_manager', 'Branch Manager')}
                                  className="flex items-center space-x-3 p-3 bg-purple-600 text-white border border-purple-200 rounded-lg hover:bg-purple-700 transition-colors text-sm"
                                >
                                  <Building className="h-4 w-4" />
                                  <div className="text-left">
                                    <div className="font-medium">Branch Manager</div>
                                    <div className="text-xs text-gray-500">Report to your branch leadership</div>
                                  </div>
                                </button>
                              </div>
                              <div className="pt-2 border-t border-purple-200">
                                <label className="flex items-center space-x-2">
                                  <input
                                    type="checkbox"
                                    checked={keepAnonymous}
                                    onChange={(e) => setKeepAnonymous(e.target.checked)}
                                    className="rounded text-purple-600 focus:ring-purple-500"
                                  />
                                  <span className="text-xs text-purple-200">Keep my identity anonymous</span>
                                </label>
                              </div>
                            </div>
                          </div>
                        ) : message.messageType === 'conversation_summary' ? (
                          /* Conversation Close & Summary Interface */
                          <div className="space-y-4">
                            <div className="text-sm">
                              {message.content}
                            </div>
                            <div className="flex space-x-2">
                              <button
                                onClick={() => handleCloseConversation()}
                                className="px-4 py-2 bg-purple-600 text-white text-sm font-medium rounded-lg hover:bg-purple-700 transition-colors border border-purple-200"
                              >
                                <div className="flex items-center space-x-2">
                                  <XCircle className="h-4 w-4" />
                                  <span>Close & Send Report</span>
                                </div>
                              </button>
                              <button
                                onClick={() => {/* Continue conversation */}}
                                className="px-4 py-2 bg-purple-400 text-white text-sm font-medium rounded-lg hover:bg-purple-300 transition-colors"
                              >
                                Continue Chat
                              </button>
                            </div>
                          </div>
                        ) : message.messageType === 'action' ? (
                          /* Action message with buttons */
                          <div className="space-y-3">
                            <div 
                              className="text-sm"
                              dangerouslySetInnerHTML={{ 
                                __html: message.content?.replace(/\n/g, '<br>') || ''
                              }}
                            />
                            <div className="flex space-x-2">
                              <button
                                onClick={() => handleActionClick(message.actionType || '', message.content || '')}
                                className="px-4 py-2 bg-purple-600 text-white text-sm font-medium rounded-lg hover:bg-purple-700 transition-colors"
                              >
                                Yes, Send Anonymously
                              </button>
                              <button
                                className="px-4 py-2 bg-purple-400 text-white text-sm font-medium rounded-lg hover:bg-purple-300 transition-colors"
                              >
                                No, Thanks
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div 
                            className="text-sm"
                            dangerouslySetInnerHTML={{ 
                              __html: message.content?.includes('<div style=') 
                                ? message.content 
                                : message.content?.replace(/\n/g, '<br>') || ''
                            }}
                          />
                        )}
                        <div className="flex items-center justify-end space-x-1 mt-1">
                          <p className={`text-xs ${
                            message.senderId === user?.id ? 'text-blue-100' : 'text-gray-500 dark:text-gray-400'
                          }`}>
                            {formatMessageTime(message.createdAt || message.timestamp)}
                          </p>
                          {getMessageReadStatus(message)}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
              
              {/* Typing indicator */}
              {isTyping && (
                <div className="flex justify-start">
                  <div className="flex items-end space-x-2">
                    <div className="px-4 py-2 rounded-2xl bg-gray-700 text-white rounded-bl-none shadow-sm">
                      <div className="flex space-x-1">
                        <div className="w-2 h-2 bg-gray-500 dark:bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                        <div className="w-2 h-2 bg-gray-500 dark:bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                        <div className="w-2 h-2 bg-gray-500 dark:bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '600ms' }}></div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              
              <div ref={messagesEndRef} />
            </div>

            {/* Message Input - Mobile optimized */}
            <div className="p-2 md:p-4" style={{ borderTop: '1px solid var(--theme-border-subtle)', backgroundColor: 'var(--theme-bg-primary)' }}>
              <form onSubmit={handleSendMessage} className="flex items-end space-x-1 md:space-x-3">
                <div className="flex-1 relative">
                  <textarea
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSendMessage(e);
                      }
                    }}
                    onInput={handleTyping}
                    placeholder="Type a message..."
                    className="w-full px-3 md:px-4 py-2 md:py-3 pr-20 md:pr-40 rounded-2xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent resize-none min-h-[36px] md:min-h-[44px] max-h-32 text-sm md:text-base mobile-message-input"
                    style={{ backgroundColor: 'var(--theme-bg-tertiary)', color: 'var(--theme-text-primary)', border: '1px solid var(--theme-border-strong)' }}
                    rows={1}
                  />
                  
                  {/* Message input actions - mobile optimized with fewer visible buttons */}
                  <div className="absolute bottom-1 md:bottom-2 right-1 md:right-2 flex space-x-1">
                    {/* Mobile: Only show essential buttons */}
                    <div className="flex md:hidden space-x-1">
                      <button 
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="p-1 text-gray-400 hover:text-gray-300 rounded-full hover:bg-gray-700 transition-colors duration-200"
                        title="Upload file"
                        disabled={uploadingFile}
                      >
                        <Image className="h-4 w-4" />
                      </button>
                      
                      <button 
                        type="button"
                        onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                        className="p-1 text-gray-400 hover:text-gray-300 rounded-full hover:bg-gray-700 transition-colors duration-200"
                        title="Add emoji"
                      >
                        <Smile className="h-4 w-4" />
                      </button>
                    </div>
                    
                    {/* Desktop: Show all buttons */}
                    <div className="hidden md:flex md:space-x-1">
                      <button 
                        type="button"
                        onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                        className="p-1 text-gray-400 hover:text-gray-300 rounded-full hover:bg-gray-700 transition-colors duration-200"
                        title="Add emoji"
                      >
                        <Smile className="h-4 w-4" />
                      </button>
                      
                      <button 
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="p-1 text-gray-400 hover:text-gray-300 rounded-full hover:bg-gray-700 transition-colors duration-200"
                        title="Upload image/video"
                        disabled={uploadingFile}
                      >
                        <Image className="h-4 w-4" />
                      </button>
                      
                      <button 
                        type="button"
                        onClick={() => documentInputRef.current?.click()}
                        className="p-1 text-gray-400 hover:text-gray-300 rounded-full hover:bg-gray-700 transition-colors duration-200"
                        title="Upload document"
                        disabled={uploadingFile}
                      >
                        <FileText className="h-4 w-4" />
                      </button>
                      
                      <button 
                        type="button"
                        onClick={() => setShowGifPicker(true)}
                        className="p-1 text-gray-400 hover:text-gray-300 rounded-full hover:bg-gray-700 transition-colors duration-200"
                        title="Send GIF"
                        disabled={uploadingFile}
                      >
                        <Gift className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  
                  {/* Emoji picker */}
                  {showEmojiPicker && (
                    <div className="absolute bottom-12 left-0 bg-gray-800 rounded-xl shadow-lg border border-gray-700 p-2 z-10 animate-scale-in">
                      <div className="grid grid-cols-10 gap-1">
                        {emojis.map((emoji, index) => (
                          <button
                            key={index}
                            type="button"
                            onClick={() => addEmoji(emoji)}
                            className="w-8 h-8 flex items-center justify-center hover:bg-gray-700 rounded-lg transition-colors duration-200"
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                
                <button
                  type="submit"
                  disabled={!messageText.trim() || uploadingFile}
                  className="p-2 md:p-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-full hover:from-blue-700 hover:to-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 shadow-md hover:shadow-lg transform hover:translate-y-[-2px] flex-shrink-0"
                >
                  {uploadingFile ? <Upload className="h-4 w-4 md:h-5 md:w-5 animate-spin" /> : <Send className="h-4 w-4 md:h-5 md:w-5" />}
                </button>
              </form>

              {/* Hidden file inputs */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,video/*"
                onChange={handleImageUpload}
                className="hidden"
              />
              <input
                ref={documentInputRef}
                type="file"
                accept=".pdf,.doc,.docx,.txt,.xls,.xlsx,.ppt,.pptx"
                onChange={handleDocumentUpload}
                className="hidden"
              />

              {/* GIF Picker Modal */}
              {showGifPicker && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
                  <GifPicker
                    onGifSelect={handleGifSelect}
                    onClose={() => setShowGifPicker(false)}
                  />
                </div>
              )}
              
              {/* Chat background selector */}
              <div className="flex items-center justify-end mt-1 md:mt-2">
                <div className="relative">
                  <button
                    onClick={() => setShowBackgroundPicker(!showBackgroundPicker)}
                    className="flex items-center space-x-1 text-xs text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors duration-200 px-2 py-1 rounded-lg hover:bg-gray-700"
                  >
                    <Palette className="h-3 w-3 md:h-4 md:w-4" />
                    <span className="hidden md:inline">Chat Background</span>
                    <span className="md:hidden">BG</span>
                    <ChevronDown className={`h-3 w-3 transition-transform duration-200 ${showBackgroundPicker ? 'rotate-180' : ''}`} />
                  </button>
                  
                  {showBackgroundPicker && (
                    <div className="absolute right-0 bottom-6 bg-gray-800 rounded-lg shadow-lg border border-gray-700 p-2 z-10 w-56 animate-scale-in">
                      <div className="space-y-1 max-h-64 overflow-y-auto">
                        {chatBackgrounds.map(bg => (
                          <button
                            key={bg.id}
                            onClick={() => {
                              if (bg.id === 'custom') {
                                fileInputRef.current?.click();
                              } else {
                                setChatBackground(bg.id);
                                setShowBackgroundPicker(false);
                              }
                            }}
                            className={`w-full flex items-center space-x-2 p-2 rounded-lg text-left text-sm ${
                              chatBackground === bg.id 
                                ? 'bg-blue-900/20 text-blue-600 dark:text-blue-400' 
                                : 'hover:bg-gray-700 text-gray-300'
                            }`}
                          >
                            <div className={`w-5 h-5 rounded ${bg.class} border border-gray-600 flex-shrink-0`}>
                              {bg.id === 'custom' && (
                                <div className="w-full h-full flex items-center justify-center">
                                  <Upload className="h-3 w-3 text-gray-500" />
                                </div>
                              )}
                            </div>
                            <span className="flex-1">{bg.name}</span>
                            {chatBackground === bg.id && <Check className="h-3 w-3 ml-auto" />}
                          </button>
                        ))}
                      </div>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleCustomBackgroundUpload}
                        className="hidden"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <MessageSquare className="h-16 w-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-white mb-2">
                {activeTab === 'direct' ? 'No conversation selected' : 'No group selected'}
              </h3>
              <p className="text-gray-500 dark:text-gray-400">
                {activeTab === 'direct' 
                  ? 'Choose a conversation from the sidebar to start messaging'
                  : 'Select a group from the sidebar to view messages'
                }
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Create Group Modal */}
      {showCreateGroup && (
        <div className="monday-modal">
          <div className="monday-modal-content">
            <div className="monday-modal-header">
              <h2 className="text-xl font-bold text-white">Create New Group</h2>
              <button
                onClick={() => setShowCreateGroup(false)}
                className="p-2 hover:bg-gray-700 rounded-xl transition-colors duration-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <form onSubmit={handleCreateGroup} className="p-6 space-y-6">
              <div>
                <label className="monday-form-label">
                  Group Name
                </label>
                <input
                  type="text"
                  required
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-800 text-white"
                  placeholder="Enter group name"
                />
              </div>

              <div>
                <label className="monday-form-label">
                  Selection Method
                </label>
                <div className="flex space-x-2 mb-4">
                  <button
                    type="button"
                    onClick={() => setBulkSelectionType('individual')}
                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                      bulkSelectionType === 'individual'
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-700 dark:bg-gray-700 text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600'
                    }`}
                  >
                    Individual
                  </button>
                  <button
                    type="button"
                    onClick={() => setBulkSelectionType('branch')}
                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                      bulkSelectionType === 'branch'
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-700 dark:bg-gray-700 text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600'
                    }`}
                  >
                    By Branch
                  </button>
                  <button
                    type="button"
                    onClick={() => setBulkSelectionType('department')}
                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                      bulkSelectionType === 'department'
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-700 dark:bg-gray-700 text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600'
                    }`}
                  >
                    By Department
                  </button>
                  <button
                    type="button"
                    onClick={() => setBulkSelectionType('organization')}
                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                      bulkSelectionType === 'organization'
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-700 dark:bg-gray-700 text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600'
                    }`}
                  >
                    Organization
                  </button>
                </div>

                {bulkSelectionType === 'individual' && (
                  <div>
                    <label className="monday-form-label">
                      Select Individual Members
                    </label>
                    <div className="max-h-48 overflow-y-auto space-y-2 border border-gray-600 rounded-lg p-3">
                      {(() => {
                        const accessibleUsers = getAccessibleUsers();
                        console.log('Modal rendering accessible users:', {
                          count: accessibleUsers.length,
                          users: accessibleUsers,
                          allUsers: users?.length,
                          currentUser: user?.id
                        });
                        
                        if (accessibleUsers.length === 0) {
                          return (
                            <div className="text-center py-4">
                              <p className="text-gray-500 dark:text-gray-400 mb-2">
                                {!users || users.length === 0 ? 'Loading users...' : `No users available for role: ${user?.role}`}
                              </p>
                              <p className="text-xs text-gray-400 mb-2">
                                Users loaded: {users?.length || 0}, Current user: {user?.role}
                              </p>
                              <button
                                type="button"
                                onClick={() => refetchUsers()}
                                className="text-blue-600 dark:text-blue-400 hover:underline text-sm"
                              >
                                Retry Loading
                              </button>
                            </div>
                          );
                        }
                        
                        return accessibleUsers.map((userItem: any) => (
                          <label key={userItem.id} className="flex items-center space-x-3 p-2 hover:bg-gray-700 rounded-lg cursor-pointer">
                            <input
                              type="checkbox"
                              checked={selectedUsers.includes(userItem.id)}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedUsers([...selectedUsers, userItem.id]);
                                } else {
                                  setSelectedUsers(selectedUsers.filter(id => id !== userItem.id));
                                }
                              }}
                              className="rounded focus:ring-blue-500"
                            />
                            <UserAvatar user={userItem} size="md" />
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-white truncate">{userItem.name}</p>
                              <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{userItem.role}</p>
                            </div>
                          </label>
                        ));
                      })()}
                    </div>
                  </div>
                )}

                {bulkSelectionType === 'branch' && (
                  <div>
                    <label className="monday-form-label">
                      Select Branches
                    </label>
                    <div className="max-h-48 overflow-y-auto space-y-2 border border-gray-600 rounded-lg p-3">
                      {(() => {
                        console.log('Modal rendering branches:', {
                          count: branches?.length || 0,
                          branches: branches
                        });
                        
                        if (!branches || branches.length === 0) {
                          return (
                            <div className="text-center py-4">
                              <p className="text-gray-500 dark:text-gray-400 mb-2">
                                {!branches ? 'Loading branches...' : 'No branches available'}
                              </p>
                              {!branches && (
                                <button
                                  type="button"
                                  onClick={() => refetchBranches()}
                                  className="text-blue-600 dark:text-blue-400 hover:underline text-sm"
                                >
                                  Retry Loading
                                </button>
                              )}
                            </div>
                          );
                        }
                        
                        return branches.map((branch: any) => (
                          <label key={branch.id} className="flex items-center space-x-3 p-2 hover:bg-gray-700 rounded-lg cursor-pointer">
                            <input
                              type="checkbox"
                              checked={selectedBranches.includes(branch.id)}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedBranches([...selectedBranches, branch.id]);
                                } else {
                                  setSelectedBranches(selectedBranches.filter(id => id !== branch.id));
                                }
                              }}
                              className="rounded focus:ring-blue-500"
                            />
                            <div className="w-8 h-8 bg-gradient-to-r from-green-600 to-blue-600 rounded-full flex items-center justify-center">
                              <Building className="h-4 w-4 text-white" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-white truncate">{branch.name}</p>
                              <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                                {getAccessibleUsers().filter((u: any) => u.branchId === branch.id).length} members
                              </p>
                            </div>
                          </label>
                        ));
                      })()}
                    </div>
                  </div>
                )}

                {bulkSelectionType === 'department' && (
                  <div>
                    <label className="monday-form-label">
                      Select Departments
                    </label>
                    <div className="max-h-48 overflow-y-auto space-y-2 border border-gray-600 rounded-lg p-3">
                      {(() => {
                        console.log('Modal rendering departments:', {
                          count: departments?.length || 0,
                          departments: departments
                        });
                        
                        if (!departments || departments.length === 0) {
                          return (
                            <div className="text-center py-4">
                              <p className="text-gray-500 dark:text-gray-400 mb-2">
                                {!departments ? 'Loading departments...' : 'No departments available'}
                              </p>
                              {!departments && (
                                <button
                                  type="button"
                                  onClick={() => refetchDepartments()}
                                  className="text-blue-600 dark:text-blue-400 hover:underline text-sm"
                                >
                                  Retry Loading
                                </button>
                              )}
                            </div>
                          );
                        }
                        
                        return departments.map((department: any) => (
                        <label key={department.id} className="flex items-center space-x-3 p-2 hover:bg-gray-700 rounded-lg cursor-pointer">
                          <input
                            type="checkbox"
                            checked={selectedDepartments.includes(department.id)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedDepartments([...selectedDepartments, department.id]);
                              } else {
                                setSelectedDepartments(selectedDepartments.filter(id => id !== department.id));
                              }
                            }}
                            className="rounded focus:ring-blue-500"
                          />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-white truncate">{department.name}</p>
                            <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                              {getAccessibleUsers().filter((u: any) => u.departmentId === department.id).length} members
                            </p>
                          </div>
                        </label>
                        ));
                      })()}
                    </div>
                  </div>
                )}

                {bulkSelectionType === 'organization' && (
                  <div>
                    <label className="monday-form-label">
                      Organization-wide Selection
                    </label>
                    <div className="p-4 border border-gray-600 rounded-lg bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20">
                      <div className="flex items-center justify-center space-x-3">
                        <div className="w-8 h-8 bg-gradient-to-r from-blue-600 to-purple-600 rounded-full flex items-center justify-center">
                          <Users className="h-4 w-4 text-white" />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-white">
                            All Organization Members
                          </p>
                          <p className="text-xs text-gray-500 dark:text-gray-400">
                            {getAccessibleUsers().length} total members will be added
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <div className="mt-4 p-3 bg-blue-900/20 rounded-lg">
                  <p className="text-sm text-blue-700 dark:text-blue-300">
                    Total members to be added: {getUsersFromSelection().length}
                  </p>
                </div>
              </div>

              <div className="flex space-x-4">
                <button
                  type="button"
                  onClick={() => setShowCreateGroup(false)}
                  className="flex-1 px-4 py-2 border border-gray-600 text-gray-300 rounded-lg hover:bg-gray-700 transition-all duration-200 shadow-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg hover:from-blue-700 hover:to-purple-700 transition-all duration-200 shadow-md hover:shadow-lg transform hover:translate-y-[-2px]"
                >
                  Create Group
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Members Modal - Redesigned with explicit dark mode */}
      {showAddMembers && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-[#111013] rounded-xl shadow-2xl w-full max-w-md border border-[#2a2a2a]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#2a2a2a]">
              <h2 className="text-xl font-bold text-white">Add Members</h2>
              <button
                onClick={() => setShowAddMembers(false)}
                className="p-2 rounded-lg hover:bg-gray-800 text-gray-500 dark:text-gray-400"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
              {/* Show Current Members */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Current Members ({groups?.find(g => g.id === selectedGroup)?.members?.length || 0})
                </label>
                <div className="max-h-32 overflow-y-auto space-y-2 border border-[#2a2a2a] rounded-lg p-3 bg-[#1a1a1a]">
                  {(() => {
                    const currentGroup = groups?.find(g => g.id === selectedGroup);
                    console.log('Current group for members:', currentGroup);
                    console.log('Available users:', users?.length);
                    
                    const members = currentGroup?.members || [];
                    if (members.length === 0) {
                      return <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-2">No members yet</p>;
                    }
                    
                    return members.map((memberData: any) => {
                      let member;
                      if (typeof memberData === 'string') {
                        member = users?.find((u: any) => u.id === memberData);
                      } else if (memberData && memberData.name) {
                        member = memberData;
                      }
                      
                      if (!member) {
                        console.log('Member not found:', memberData);
                        return null;
                      }
                      
                      return (
                        <div key={member.id} className="flex items-center space-x-3 p-2 rounded-lg">
                          <div className="h-8 w-8 rounded-full bg-purple-600 flex items-center justify-center">
                            <span className="text-white font-semibold text-xs">
                              {member.name.charAt(0).toUpperCase()}
                            </span>
                          </div>
                          <div>
                            <p className="text-sm font-medium text-white">{member.name}</p>
                            <p className="text-xs text-gray-500 dark:text-gray-400">{member.role || 'Member'}</p>
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Select Members to Add
                </label>
                <div className="max-h-48 overflow-y-auto space-y-2 border border-[#2a2a2a] rounded-lg p-3 bg-[#1a1a1a]">
                  {availableUsers.length > 0 ? (
                    availableUsers.map((user: any) => (
                      <label key={user.id} className="flex items-center space-x-3 p-2 hover:bg-gray-800 rounded-lg cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedUsers.includes(user.id)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedUsers([...selectedUsers, user.id]);
                            } else {
                              setSelectedUsers(selectedUsers.filter(id => id !== user.id));
                            }
                          }}
                          className="rounded focus:ring-purple-500"
                        />
                        <div className="h-8 w-8 rounded-full bg-purple-600 flex items-center justify-center">
                          <span className="text-white font-semibold text-xs">
                            {user.name.charAt(0).toUpperCase()}
                          </span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-white truncate">{user.name}</p>
                          <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{user.role}</p>
                        </div>
                      </label>
                    ))
                  ) : (
                    <p className="text-center py-4 text-gray-500 dark:text-gray-400">No users available to add</p>
                  )}
                </div>
              </div>

              <div className="flex gap-3 pt-4 border-t border-[#2a2a2a]">
                <button
                  type="button"
                  onClick={() => setShowAddMembers(false)}
                  className="flex-1 px-4 py-2 rounded-lg border border-[#2a2a2a] bg-[#1a1a1a] text-gray-300 hover:bg-gray-800 font-medium text-sm transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleAddMembersToGroup}
                  disabled={selectedUsers.length === 0}
                  className="flex-1 px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-medium text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Add Members
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Group Settings Modal - Redesigned with explicit dark mode */}
      {showGroupSettings && selectedGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-[#111013] rounded-xl shadow-2xl w-full max-w-sm border border-[#2a2a2a]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#2a2a2a]">
              <h2 className="text-xl font-bold text-white">Group Settings</h2>
              <button
                onClick={() => setShowGroupSettings(false)}
                className="p-2 rounded-lg hover:bg-gray-800 text-gray-500 dark:text-gray-400"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <div className="p-6 space-y-4">
              <div className="text-center">
                <div className="h-16 w-16 rounded-full bg-purple-600 flex items-center justify-center mx-auto mb-3">
                  <span className="text-white font-bold text-xl">#</span>
                </div>
                <h3 className="text-lg font-semibold text-white">
                  {groups?.find(g => g.id === selectedGroup)?.name}
                </h3>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {groups?.find(g => g.id === selectedGroup)?.members.length} members
                </p>
              </div>

              <div className="space-y-2">
                <button
                  onClick={async () => {
                    console.log('Opening add members modal, refreshing data...');
                    await Promise.all([
                      refetchUsers(),
                      refetchGroups()
                    ]);
                    setShowAddMembers(true);
                  }}
                  className="w-full flex items-center space-x-3 p-3 text-left hover:bg-gray-800 rounded-lg transition-colors"
                >
                  <UserPlus className="h-5 w-5 text-purple-400" />
                  <span className="text-white">Add Members</span>
                </button>

                <button
                  onClick={() => handleDeleteGroup(selectedGroup)}
                  className="w-full flex items-center space-x-3 p-3 text-left hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                >
                  <Trash2 className="h-5 w-5 text-red-600 dark:text-red-400" />
                  <span className="text-red-600 dark:text-red-400">Delete Group</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Anonymous Report Dialog - Redesigned with explicit dark mode */}
      {showAnonymousReportDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
          <div className="bg-[#111013] rounded-xl border border-[#2a2a2a] max-w-md w-full p-6 max-h-[90vh] overflow-y-auto my-auto shadow-2xl">
            <div className="flex items-center mb-4">
              <div className="w-8 h-8 bg-purple-100 dark:bg-purple-900/30 rounded-full flex items-center justify-center mr-3">
                <span className="text-purple-400 font-bold text-sm">AI</span>
              </div>
              <h3 className="text-lg font-semibold text-white">
                Anonymous Report to Management
              </h3>
            </div>
            
            <p className="text-sm text-gray-400 mb-4">
              Your concern will be shared with management without revealing your identity. 
              Please describe the issue you'd like them to address:
            </p>
            
            <textarea
              value={anonymousReportContent}
              onChange={(e) => setAnonymousReportContent(e.target.value)}
              placeholder="Describe your workplace concern here..."
              className="w-full p-3 border rounded-lg bg-[#1a1a1a] border-[#2a2a2a] text-white placeholder-gray-500 dark:placeholder-gray-400 resize-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
              rows={4}
            />
            
            <div className="flex gap-3 mt-6">
              <button
                onClick={handleAnonymousReport}
                disabled={!anonymousReportContent.trim()}
                className="flex-1 bg-purple-600 hover:bg-purple-700 disabled:bg-gray-300 dark:disabled:bg-gray-700 disabled:cursor-not-allowed text-white py-2 px-4 rounded-lg font-medium transition-colors"
              >
                Send Anonymous Report
              </button>
              <button
                onClick={() => {
                  setShowAnonymousReportDialog(false);
                  setAnonymousReportContent('');
                }}
                className="flex-1 border border-[#2a2a2a] bg-[#1a1a1a] text-gray-800 dark:text-white py-2 px-4 rounded-lg font-medium hover:bg-gray-800 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Messages;