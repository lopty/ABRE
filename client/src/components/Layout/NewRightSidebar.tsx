import React, { useState, useEffect, useCallback } from 'react';
import { AlertCircle, TrendingUp, ArrowRight, ExternalLink, Target, Users, Clock, Loader2, RefreshCw, ChevronLeft, ChevronRight, X, CheckCircle, Zap, PanelRightClose, PanelRightOpen, Bell, CheckCheck, XCircle, ClipboardList, UserCheck, Share2, Lock, Crown, Activity, BarChart3, AlertTriangle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useSubscription } from '../../contexts/SubscriptionContext';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

interface Banner {
  id: string;
  title: string;
  content?: string;
  imageUrl?: string;
  link?: string;
  type: string;
}

interface Suggestion {
  id?: string;
  type: string;
  severity: string;
  title: string;
  description?: string;
  insight?: string;
  action?: string;
  affectedUsers?: string[];
  metrics?: Record<string, any>;
}

interface DiagnosticsResponse {
  rootCause: string;
  impact: string;
  recommendations: Array<{
    priority: string;
    action: string;
    timeframe: string;
    expectedOutcome: string;
  }>;
  managerNote?: string;
  coachingTip?: string;
}

interface ApprovalRequest {
  id: string;
  requestType: string;
  title: string;
  description: string;
  urgency: string;
  proposedAction: any;
  ariaReasoning?: string;
  previewData?: any;
  status: string;
  createdAt: string;
  expiresAt?: string;
}

interface Broadcast {
  id: string;
  content: string;
  senderId: string;
  createdAt: string;
  read: boolean;
  senderName: string;
  senderRole: string;
}

interface UnifiedIssue {
  id: string;
  source: string;
  externalId?: string;
  issueType: string;
  severity: string;
  title: string;
  description?: string;
  contextJson?: any;
  affectedEntityType?: string;
  affectedEntityId?: string;
  status: string;
  recommendedActions?: Array<{ action: string; label: string }>;
  autoExecutable?: boolean;
  detectedAt: string;
}

interface NewRightSidebarProps {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}

export const NewRightSidebar: React.FC<NewRightSidebarProps> = ({ isCollapsed, onToggleCollapse }) => {
  const { token, user } = useAuth();
  const { hasFeature, subscription } = useSubscription();
  const navigate = useNavigate();
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [currentBannerIndex, setCurrentBannerIndex] = useState(0);
  
  // Detailed diagnostics popup state
  const [selectedSuggestion, setSelectedSuggestion] = useState<Suggestion | null>(null);
  const [diagnostics, setDiagnostics] = useState<DiagnosticsResponse | null>(null);
  const [isDiagnosticsLoading, setIsDiagnosticsLoading] = useState(false);

  // Manager approvals state
  const [approvals, setApprovals] = useState<ApprovalRequest[]>([]);
  const [isLoadingApprovals, setIsLoadingApprovals] = useState(false);
  const [processingApprovalId, setProcessingApprovalId] = useState<string | null>(null);
  const [selectedApproval, setSelectedApproval] = useState<ApprovalRequest | null>(null);

  // Broadcasts/announcements state
  const [broadcasts, setBroadcasts] = useState<Broadcast[]>([]);
  const [isLoadingBroadcasts, setIsLoadingBroadcasts] = useState(false);

  // Unified issues state (internal + external tool issues)
  const [unifiedIssues, setUnifiedIssues] = useState<UnifiedIssue[]>([]);
  const [isLoadingIssues, setIsLoadingIssues] = useState(false);
  const [isCrawlingExternal, setIsCrawlingExternal] = useState(false);
  const [processingIssueId, setProcessingIssueId] = useState<string | null>(null);

  // Work assignments state (for employees)
  const [workAssignments, setWorkAssignments] = useState<any[]>([]);
  const [isLoadingAssignments, setIsLoadingAssignments] = useState(false);
  const [processingAssignmentId, setProcessingAssignmentId] = useState<string | null>(null);

  // Stability Dashboard modal state

  // Check if user is a manager
  const isManager = user && ['Admin', 'Organization Owner', 'Branch Manager', 'Coordinator'].includes(user.role);
  
  // Check if user has access to smart suggestions (Pro/Enterprise only, not trial)
  const canAccessSmartSuggestions = hasFeature('smartSuggestions');

  const fetchBanners = async () => {
    try {
      const response = await fetch('/api/banners', {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      });
      if (response.ok) {
        const data = await response.json();
        setBanners(Array.isArray(data) ? data.filter((b: Banner) => b.imageUrl) : []);
      }
    } catch (err) {
      console.error('Failed to fetch banners:', err);
    }
  };

  const fetchSuggestions = async () => {
    if (!token) {
      setIsLoading(false);
      return;
    }
    
    setIsLoading(true);
    setError(null);
    
    try {
      const response = await fetch('/api/smart-suggestions', {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setSuggestions(Array.isArray(data) ? data.slice(0, 5) : []);
      } else {
        setSuggestions([]);
      }
    } catch (err) {
      console.error('Failed to fetch suggestions:', err);
      setSuggestions([]);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchDetailedDiagnostics = async (suggestion: Suggestion) => {
    setSelectedSuggestion(suggestion);
    setIsDiagnosticsLoading(true);
    setDiagnostics(null);
    
    try {
      const response = await fetch('/api/smart-suggestions/diagnostics', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          suggestionType: suggestion.type,
          title: suggestion.title,
          description: suggestion.description || suggestion.insight,
          severity: suggestion.severity,
          affectedUsers: suggestion.affectedUsers,
          metrics: suggestion.metrics
        })
      });
      
      if (response.ok) {
        const data = await response.json();
        setDiagnostics(data);
      } else {
        setDiagnostics({
          rootCause: 'Unable to analyze at this time',
          impact: 'Please try again later',
          recommendations: [],
          managerNote: 'The system is temporarily unable to provide detailed analysis.'
        });
      }
    } catch (err) {
      console.error('Failed to fetch diagnostics:', err);
      setDiagnostics({
        rootCause: 'Connection error',
        impact: 'Unable to reach the analysis service',
        recommendations: [],
        managerNote: 'Please check your connection and try again.'
      });
    } finally {
      setIsDiagnosticsLoading(false);
    }
  };

  const closeDiagnosticsPopup = () => {
    setSelectedSuggestion(null);
    setDiagnostics(null);
  };

  // Acknowledge a suggestion - opens ARIA chat with help offer
  const acknowledgeSuggestion = async (suggestion: Suggestion) => {
    // Close the popup first for immediate visual feedback
    closeDiagnosticsPopup();
    
    // Remove the suggestion from the local list immediately
    setSuggestions(prev => prev.filter(s => s.id !== suggestion.id));
    
    // Short message - user already acknowledged, just ask one question
    const helpMessage = suggestion.type.includes('performance') || suggestion.type.includes('workload')
      ? `Thanks for acknowledging! Need me to call for backup? Just say "yes" 👍`
      : suggestion.type.includes('burnout')
      ? `Thanks! Need me to redistribute your work? Just say "yes" 👍`
      : `Thanks! Need help with this? Just say "yes" 👍`;
    
    const event = new CustomEvent('aria-open-broadcast', {
      detail: {
        senderName: 'ARIA',
        content: helpMessage,
        createdAt: new Date().toISOString()
      }
    });
    window.dispatchEvent(event);
    
    // Persist the acknowledgment on the server
    try {
      await fetch('/api/smart-suggestions/acknowledge', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          suggestionType: suggestion.type,
          title: suggestion.title
        })
      });
    } catch (err) {
      console.error('Failed to acknowledge suggestion:', err);
    }
  };

  // Fetch pending approvals for managers
  const fetchApprovals = async () => {
    if (!token || !isManager) return;
    
    setIsLoadingApprovals(true);
    try {
      const response = await fetch('/api/aria360/approvals', {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setApprovals(Array.isArray(data) ? data.filter((a: ApprovalRequest) => a.status === 'pending') : []);
      }
    } catch (err) {
      console.error('Failed to fetch approvals:', err);
    } finally {
      setIsLoadingApprovals(false);
    }
  };

  // Fetch broadcasts/announcements for current user
  const fetchBroadcasts = async () => {
    if (!token) return;
    
    setIsLoadingBroadcasts(true);
    try {
      const response = await fetch('/api/aria360/broadcasts', {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setBroadcasts(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error('Failed to fetch broadcasts:', err);
    } finally {
      setIsLoadingBroadcasts(false);
    }
  };

  // Fetch unified issues (internal + external)
  const fetchUnifiedIssues = async () => {
    if (!token || !isManager) return;
    
    setIsLoadingIssues(true);
    try {
      const response = await fetch('/api/aria/unified-issues', {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setUnifiedIssues(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error('Failed to fetch unified issues:', err);
    } finally {
      setIsLoadingIssues(false);
    }
  };

  // Crawl external tools for new issues
  const crawlExternalTools = async () => {
    if (!token) return;
    
    setIsCrawlingExternal(true);
    try {
      const response = await fetch('/api/aria/crawl-external', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        toast.success(`Found ${data.issuesFound} new issues from external tools`);
        fetchUnifiedIssues();
      }
    } catch (err) {
      console.error('Failed to crawl external tools:', err);
      toast.error('Failed to crawl external tools');
    } finally {
      setIsCrawlingExternal(false);
    }
  };

  // Acknowledge and auto-execute issue resolution
  const acknowledgeIssue = async (issueId: string, autoExecute: boolean = true) => {
    if (!token) return;
    
    setProcessingIssueId(issueId);
    try {
      const response = await fetch(`/api/aria/unified-issues/${issueId}/acknowledge`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ autoExecute })
      });
      
      if (response.ok) {
        const data = await response.json();
        if (autoExecute && data.issue?.status === 'auto_resolved') {
          toast.success('ARIA automatically resolved the issue');
        } else {
          toast.success('Issue acknowledged');
        }
        fetchUnifiedIssues();
      }
    } catch (err) {
      console.error('Failed to acknowledge issue:', err);
      toast.error('Failed to acknowledge issue');
    } finally {
      setProcessingIssueId(null);
    }
  };

  // Dismiss an issue
  const dismissIssue = async (issueId: string) => {
    if (!token) return;
    
    setProcessingIssueId(issueId);
    try {
      const response = await fetch(`/api/aria/unified-issues/${issueId}/dismiss`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (response.ok) {
        toast.success('Issue dismissed');
        fetchUnifiedIssues();
      }
    } catch (err) {
      console.error('Failed to dismiss issue:', err);
    } finally {
      setProcessingIssueId(null);
    }
  };

  // Get source icon for issue
  const getSourceIcon = (source: string) => {
    switch (source) {
      case 'asana': return '📋';
      case 'gmail': return '📧';
      case 'google-calendar': return '📅';
      case 'outlook': return '📨';
      default: return '🔍';
    }
  };

  // Get issue severity badge color
  const getIssueSeverityBadge = (severity: string) => {
    switch (severity) {
      case 'critical': return 'bg-red-500 text-white';
      case 'high': return 'bg-orange-500 text-white';
      case 'medium': return 'bg-yellow-500 text-black';
      default: return 'bg-blue-500 text-white';
    }
  };

  // Open a broadcast in ARIA chat and mark as read
  const openBroadcastInAria = async (broadcast: Broadcast) => {
    if (!token) return;
    
    // Clean the content - remove any remaining prefixes
    const cleanContent = broadcast.content
      .replace(/^\[Broadcast from [^\]]+\]\s*\n*/i, '')
      .replace(/^\[General Broadcast\]\s*\n*/i, '')
      .replace(/^(🚨 URGENT:|⚠️ IMPORTANT:)\s*/i, '')
      .trim();
    
    // Dispatch event to open in ARIA chat
    const event = new CustomEvent('aria-open-broadcast', {
      detail: {
        senderName: broadcast.senderName || 'Management',
        content: cleanContent,
        createdAt: broadcast.createdAt
      }
    });
    window.dispatchEvent(event);
    
    // Optimistically update local state immediately
    setBroadcasts(prev => prev.map(b => 
      b.id === broadcast.id ? { ...b, read: true } : b
    ));
    
    // Mark as read on server
    try {
      await fetch(`/api/aria360/broadcasts/${broadcast.id}/read`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
    } catch (err) {
      console.error('Failed to mark broadcast as read:', err);
      // Revert optimistic update on error
      setBroadcasts(prev => prev.map(b => 
        b.id === broadcast.id ? { ...b, read: false } : b
      ));
    }
  };

  // Process approval (approve or reject)
  const processApproval = async (approvalId: string, decision: 'approved' | 'rejected', notes?: string) => {
    if (!token) return;
    
    setProcessingApprovalId(approvalId);
    try {
      const response = await fetch(`/api/aria360/approvals/${approvalId}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ decision, notes })
      });
      
      if (response.ok) {
        // Remove from local state
        setApprovals(prev => prev.filter(a => a.id !== approvalId));
        setSelectedApproval(null);
      }
    } catch (err) {
      console.error('Failed to process approval:', err);
    } finally {
      setProcessingApprovalId(null);
    }
  };

  const getApprovalTypeIcon = (type: string) => {
    switch (type) {
      case 'task_reassignment': return <ClipboardList size={14} />;
      case 'lead_redistribution': return <Share2 size={14} />;
      case 'survey_deployment': return <UserCheck size={14} />;
      default: return <Bell size={14} />;
    }
  };

  const getApprovalTypeLabel = (type: string) => {
    switch (type) {
      case 'task_reassignment': return 'Task Redistribution';
      case 'lead_redistribution': return 'Lead Redistribution';
      case 'survey_deployment': return 'Survey Deployment';
      default: return type.replace(/_/g, ' ');
    }
  };

  const getUrgencyColor = (urgency: string) => {
    switch (urgency) {
      case 'critical': return 'bg-red-500';
      case 'high': return 'bg-orange-500';
      case 'normal': return 'bg-blue-500';
      case 'low': return 'bg-zinc-500';
      default: return 'bg-purple-500';
    }
  };

  // Fetch work assignments for employees
  const fetchWorkAssignments = async () => {
    if (!token) return;
    
    setIsLoadingAssignments(true);
    try {
      const response = await fetch('/api/aria360/work-assignments', {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setWorkAssignments(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error('Failed to fetch work assignments:', err);
    } finally {
      setIsLoadingAssignments(false);
    }
  };

  // Respond to work assignment
  const respondToWorkAssignment = async (assignmentId: string, response: 'accept' | 'occupied') => {
    if (!token) return;
    
    setProcessingAssignmentId(assignmentId);
    try {
      const res = await fetch(`/api/aria360/work-assignments/${assignmentId}/respond`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ response })
      });
      
      if (res.ok) {
        toast.success(response === 'accept' ? 'Task accepted!' : 'Marked as occupied');
        // Remove from local state
        setWorkAssignments(prev => prev.filter(a => a.id !== assignmentId));
      }
    } catch (err) {
      console.error('Failed to respond to work assignment:', err);
      toast.error('Failed to respond');
    } finally {
      setProcessingAssignmentId(null);
    }
  };

  useEffect(() => {
    fetchSuggestions();
    fetchBanners();
    fetchBroadcasts();
    if (isManager) {
      fetchApprovals();
      fetchUnifiedIssues();
    } else {
      // Employees fetch their work assignments
      fetchWorkAssignments();
    }
  }, [token, isManager]);

  // Poll work assignments every 10 seconds to catch Telegram/external updates
  useEffect(() => {
    if (!isManager && token) {
      const interval = setInterval(fetchWorkAssignments, 10000);
      return () => clearInterval(interval);
    }
  }, [token, isManager]);

  useEffect(() => {
    if (banners.length > 1) {
      const interval = setInterval(() => {
        setCurrentBannerIndex((prev) => (prev + 1) % banners.length);
      }, 8000);
      return () => clearInterval(interval);
    }
  }, [banners.length]);

  const nextBanner = useCallback(() => {
    setCurrentBannerIndex((prev) => (prev + 1) % banners.length);
  }, [banners.length]);

  const prevBanner = useCallback(() => {
    setCurrentBannerIndex((prev) => (prev - 1 + banners.length) % banners.length);
  }, [banners.length]);

  const trackBannerClick = async (bannerId: string, link?: string) => {
    try {
      if (token) {
        await fetch(`/api/banners/${bannerId}/view`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}` }
        });
      }
      if (link) {
        window.open(link, '_blank');
      }
    } catch (err) {
      console.error('Failed to track banner click');
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'performance_gap': return <TrendingUp size={14} />;
      case 'workload_crisis': return <Users size={14} />;
      case 'pipeline_risk': return <AlertTriangle size={14} />;
      case 'efficiency_bottleneck': return <Clock size={14} />;
      case 'resource_misallocation': return <Target size={14} />;
      case 'burnout_risk': return <AlertTriangle size={14} />;
      case 'team_dynamics': return <Users size={14} />;
      default: return <BarChart3 size={14} />;
    }
  };

  const getSeverityBg = (severity: string) => {
    switch (severity) {
      case 'critical': return 'bg-rose-400/60';
      case 'high': return 'bg-orange-400/50';
      case 'medium': return 'bg-amber-400/50';
      case 'low': return 'bg-sky-400/50';
      default: return 'bg-violet-400/50';
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical': return 'text-rose-500 bg-rose-500/5 border-rose-500/20';
      case 'high': return 'text-orange-500 bg-orange-500/5 border-orange-500/20';
      case 'medium': return 'text-amber-500 bg-amber-500/5 border-amber-500/20';
      case 'low': return 'text-sky-500 bg-sky-500/5 border-sky-500/20';
      default: return 'text-violet-500 bg-violet-500/5 border-violet-500/20';
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority?.toLowerCase()) {
      case 'immediate': return 'bg-rose-500/80';
      case 'high': return 'bg-orange-400/80';
      case 'medium': return 'bg-amber-400/80';
      case 'low': return 'bg-sky-400/80';
      default: return 'bg-violet-400/80';
    }
  };

  // Collapsed state - minimalist icon strip
  if (isCollapsed) {
    return (
      <aside 
        className="w-[52px] h-full flex flex-col items-center py-4"
        style={{ backgroundColor: '#000000', borderLeft: '1px solid rgba(255,255,255,0.03)' }}
      >
        <button
          onClick={onToggleCollapse}
          className="p-2 hover:bg-white/[0.03] rounded-lg transition-colors"
          title="Expand sidebar"
          data-testid="button-expand-sidebar"
        >
          <PanelRightOpen size={16} style={{ color: '#71717a' }} />
        </button>
        <div className="mt-6 flex flex-col items-center gap-4">
          <div className="relative">
            <Activity size={14} className="text-zinc-500" />
            {suggestions.length > 0 && (
              <div className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-zinc-600 text-white text-[7px] font-bold flex items-center justify-center">
                {suggestions.length}
              </div>
            )}
          </div>
          {isManager && approvals.length > 0 && (
            <div className="relative">
              <Bell size={14} className="text-orange-500" />
              <div className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-orange-500 text-white text-[7px] font-bold flex items-center justify-center animate-pulse">
                {approvals.length}
              </div>
            </div>
          )}
          {!isManager && workAssignments.length > 0 && (
            <div className="relative">
              <ClipboardList size={14} className="text-indigo-400" />
              <div className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-indigo-600 text-white text-[7px] font-bold flex items-center justify-center animate-pulse">
                {workAssignments.length}
              </div>
            </div>
          )}
        </div>
      </aside>
    );
  }

  return (
    <>
      <aside 
      className={`h-full flex flex-col transition-all duration-300 ease-in-out border-l border-white/[0.03] ${
        isCollapsed ? 'w-0 overflow-hidden opacity-0' : 'w-[320px] opacity-100'
      }`}
      style={{ backgroundColor: '#000000' }}
    >
        {/* Header */}
        <div className="p-4 h-14 flex items-center justify-between shrink-0" style={{ backgroundColor: '#000000', borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-purple-500" />
            <span className="text-[9px] font-bold tracking-[0.3em] uppercase" style={{ color: '#a1a1aa' }}>Insights</span>
          </div>
            <div className="flex items-center gap-1">
              <button 
                onClick={crawlExternalTools}
                disabled={isCrawlingExternal}
                className="p-1.5 hover:bg-white/[0.03] rounded-lg transition-colors"
                style={{ color: '#71717a' }}
                title="Scan connected apps for issues"
                data-testid="button-crawl-external"
              >
                {isCrawlingExternal ? (
                  <Loader2 size={12} className="animate-spin text-indigo-500" />
                ) : (
                  <Zap size={12} />
                )}
              </button>
              <button 
                onClick={fetchSuggestions}
                disabled={isLoading}
                className="p-1.5 hover:bg-white/[0.03] rounded-lg transition-colors"
                style={{ color: '#71717a' }}
                data-testid="button-refresh-suggestions"
              >
                <RefreshCw size={12} className={isLoading ? 'animate-spin' : ''} />
              </button>
              <button
                onClick={onToggleCollapse}
                className="p-1.5 hover:bg-white/[0.03] rounded-lg transition-colors"
                style={{ color: '#71717a' }}
                title="Collapse sidebar"
                data-testid="button-collapse-sidebar"
              >
                <PanelRightClose size={14} />
              </button>
            </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto scrollbar-hide p-5 space-y-10" style={{ backgroundColor: '#000000' }}>
          {/* Smart Suggestions Section */}
          <div className="space-y-4">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <div className="w-1 h-3 rounded-full bg-purple-500" />
                <p className="text-[9px] font-bold uppercase tracking-[0.2em]" style={{ color: '#71717a' }}>Analysis</p>
              </div>
            </div>
            <div className="space-y-3">
            {!canAccessSmartSuggestions ? (
              /* Unlock Banner for non-Pro users */
              <div className="rounded-2xl p-4 text-center" style={{ background: 'linear-gradient(135deg, rgba(79, 70, 229, 0.1) 0%, rgba(139, 92, 246, 0.1) 100%)', border: '1px solid rgba(99, 102, 241, 0.2)' }}>
                <div className="w-12 h-12 rounded-full mx-auto mb-3 flex items-center justify-center" style={{ backgroundColor: 'rgba(99, 102, 241, 0.1)' }}>
                  <Lock size={24} className="text-indigo-500" />
                </div>
                <h4 className="text-sm font-semibold mb-2" style={{ color: '#ffffff' }}>Unlock Smart Insights</h4>
                <p className="text-xs mb-4" style={{ color: '#a1a1aa' }}>
                  Get AI-powered recommendations to boost team performance, identify risks, and optimize workflows.
                </p>
                <button
                  onClick={() => navigate('/subscription')}
                  className="w-full py-2 px-4 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg flex items-center justify-center gap-2 transition-colors"
                  data-testid="button-unlock-suggestions"
                >
                  <Crown size={14} />
                  Upgrade to Pro
                </button>
              </div>
            ) : isLoading ? (
              <div className="flex flex-col items-center justify-center py-8">
                <Loader2 size={24} className="text-indigo-400 animate-spin mb-2" />
                <p className="text-xs" style={{ color: '#a1a1aa' }}>Analyzing your data...</p>
              </div>
            ) : suggestions.length === 0 ? (
              <div className="text-center py-6">
                <BarChart3 size={24} className="mx-auto mb-2" style={{ color: '#71717a', opacity: 0.5 }} />
                <p className="text-xs" style={{ color: '#a1a1aa' }}>No issues detected</p>
                <p className="text-[10px] mt-1" style={{ color: '#71717a' }}>Your workspace is running smoothly</p>
              </div>
            ) : (
              suggestions.map((suggestion, index) => (
                <SuggestionCard
                  key={suggestion.id || index}
                  icon={getTypeIcon(suggestion.type)}
                  iconBg={getSeverityBg(suggestion.severity)}
                  title={suggestion.title || 'Insight'}
                  description={suggestion.description || suggestion.insight || ''}
                  action="View Details"
                  onClick={() => fetchDetailedDiagnostics(suggestion)}
                />
              ))
            )}
          </div>
        </div>

        {/* Issue Detection Panel - Shows external tool issues */}
        {isManager && unifiedIssues.length > 0 && (
          <div className="p-4" style={{ borderTop: '1px solid rgba(255,255,255,0.03)' }}>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-1 h-3 rounded-full bg-rose-500" />
                <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: '#ffffff' }}>Detected Issues</h3>
                <span className="px-1.5 py-0.5 bg-rose-600 text-white text-[10px] font-medium rounded-full">
                  {unifiedIssues.length}
                </span>
              </div>
              <button 
                onClick={fetchUnifiedIssues}
                disabled={isLoadingIssues}
                className="p-1.5 hover:bg-white/[0.03] rounded-lg transition-colors"
              >
                <RefreshCw size={12} className={isLoadingIssues ? 'animate-spin' : ''} style={{ color: '#71717a' }} />
              </button>
            </div>
            <p className="text-[10px] mb-3" style={{ color: '#71717a' }}>Issues from connected apps</p>

            <div className="space-y-2">
              {unifiedIssues.slice(0, 5).map((issue) => (
                <div 
                  key={issue.id}
                  className="p-3 rounded-md border-l-2 transition-all hover:bg-zinc-900/50"
                  style={{ 
                    borderLeftColor: issue.severity === 'critical' ? '#f43f5e' : issue.severity === 'high' ? '#f97316' : '#eab308',
                    borderTop: '1px solid rgba(63, 63, 70, 0.3)',
                    borderRight: '1px solid rgba(63, 63, 70, 0.3)',
                    borderBottom: '1px solid rgba(63, 63, 70, 0.3)',
                  }}
                >
                  <div className="flex items-start gap-3">
                    <div className="w-6 h-6 rounded-md bg-zinc-800 flex items-center justify-center flex-shrink-0 text-zinc-400 text-xs">
                      {getSourceIcon(issue.source)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-white truncate">{issue.title}</p>
                      <p className="text-[10px] text-zinc-500 truncate">{issue.description || issue.issueType}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 mt-2">
                    {issue.recommendedActions?.slice(0, 1).map((action, idx) => (
                      <button
                        key={idx}
                        onClick={() => acknowledgeIssue(issue.id, true)}
                        disabled={processingIssueId === issue.id}
                        className="flex-1 py-1.5 px-2 bg-zinc-800 hover:bg-zinc-700 text-white text-[10px] font-medium rounded-md transition-colors disabled:opacity-50"
                      >
                        {processingIssueId === issue.id ? <Loader2 size={10} className="animate-spin mx-auto" /> : action.label}
                      </button>
                    ))}
                    <button
                      onClick={() => dismissIssue(issue.id)}
                      disabled={processingIssueId === issue.id}
                      className="py-1.5 px-2 bg-transparent border border-zinc-700 text-zinc-400 hover:text-white text-[10px] font-medium rounded-md transition-colors"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Manager Approvals Panel - Only for managers */}
        {isManager && (
          <div className="p-4" style={{ borderTop: '1px solid rgba(255,255,255,0.03)' }}>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-1 h-3 rounded-full bg-orange-500" />
                <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: '#ffffff' }}>Pending Actions</h3>
                {approvals.length > 0 && (
                  <span className="px-1.5 py-0.5 bg-indigo-600 text-white text-[10px] font-medium rounded-full">
                    {approvals.length}
                  </span>
                )}
              </div>
              <button 
                onClick={fetchApprovals}
                disabled={isLoadingApprovals}
                className="p-1.5 hover:bg-white/[0.03] rounded-lg transition-colors"
                data-testid="button-refresh-approvals"
              >
                <RefreshCw size={12} className={isLoadingApprovals ? 'animate-spin' : ''} style={{ color: '#71717a' }} />
              </button>
            </div>
            <p className="text-[10px] mb-3" style={{ color: '#71717a' }}>Items requiring your review</p>

            {isLoadingApprovals ? (
              <div className="flex items-center justify-center py-4">
                <Loader2 size={16} className="text-indigo-600 animate-spin" />
              </div>
            ) : approvals.length === 0 ? (
              <div className="text-center py-4 rounded-md border border-zinc-800" style={{ backgroundColor: 'transparent' }}>
                <CheckCircle size={20} className="mx-auto mb-2 text-zinc-600" />
                <p className="text-xs" style={{ color: '#a1a1aa' }}>No pending actions</p>
                <p className="text-[10px] mt-1" style={{ color: '#71717a' }}>You're all caught up</p>
              </div>
            ) : (
              <div className="space-y-2">
                {approvals.slice(0, 3).map((approval) => (
                  <div 
                    key={approval.id}
                    onClick={() => setSelectedApproval(approval)}
                    className="p-3 rounded-xl cursor-pointer transition-all"
                    style={{ backgroundColor: 'rgba(39, 39, 42, 0.5)', border: '1px solid rgba(63, 63, 70, 0.5)' }}
                    data-testid={`approval-card-${approval.id}`}
                  >
                    <div className="flex items-start gap-2">
                      <div className={`w-6 h-6 rounded-lg ${getUrgencyColor(approval.urgency)} text-white flex items-center justify-center flex-shrink-0`}>
                        {getApprovalTypeIcon(approval.requestType)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium truncate" style={{ color: '#ffffff' }}>{approval.title}</p>
                        <p className="text-[10px] truncate" style={{ color: '#a1a1aa' }}>{getApprovalTypeLabel(approval.requestType)}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 mt-2">
                      <button
                        onClick={(e) => { e.stopPropagation(); processApproval(approval.id, 'approved'); }}
                        disabled={processingApprovalId === approval.id}
                        className="flex-1 py-1.5 px-2 bg-green-600 hover:bg-green-700 text-white text-[10px] font-medium rounded-lg flex items-center justify-center gap-1 transition-colors disabled:opacity-50"
                        data-testid={`button-approve-${approval.id}`}
                      >
                        {processingApprovalId === approval.id ? (
                          <Loader2 size={10} className="animate-spin" />
                        ) : (
                          <CheckCheck size={10} />
                        )}
                        Approve
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); processApproval(approval.id, 'rejected'); }}
                        disabled={processingApprovalId === approval.id}
                        className="flex-1 py-1.5 px-2 text-[10px] font-medium rounded-lg flex items-center justify-center gap-1 transition-colors disabled:opacity-50"
                        style={{ backgroundColor: 'rgba(63, 63, 70, 0.5)', border: '1px solid rgba(82, 82, 91, 0.5)', color: '#e4e4e7' }}
                        data-testid={`button-reject-${approval.id}`}
                      >
                        <XCircle size={10} />
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
                {approvals.length > 3 && (
                  <p className="text-[10px] text-center" style={{ color: '#71717a' }}>
                    +{approvals.length - 3} more actions
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Work Assignments Panel - For employees (non-managers) */}
        {!isManager && workAssignments.length > 0 && (
          <div className="p-4" style={{ borderTop: '1px solid rgba(255,255,255,0.03)' }}>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <ClipboardList size={14} className="text-indigo-400" />
                <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: '#ffffff' }}>Work Assignments</h3>
                <span className="px-1.5 py-0.5 bg-indigo-600 text-white text-[10px] font-medium rounded-full">
                  {workAssignments.length}
                </span>
              </div>
              <button 
                onClick={fetchWorkAssignments}
                disabled={isLoadingAssignments}
                className="p-1.5 hover:bg-white/[0.03] rounded-lg transition-colors"
                data-testid="button-refresh-assignments"
              >
                <RefreshCw size={12} className={isLoadingAssignments ? 'animate-spin' : ''} style={{ color: '#71717a' }} />
              </button>
            </div>

            <p className="text-[10px] mb-3" style={{ color: '#71717a' }}>Tasks assigned to you by ARIA</p>

            {isLoadingAssignments ? (
              <div className="flex items-center justify-center py-4">
                <Loader2 size={16} className="text-indigo-600 animate-spin" />
              </div>
            ) : (
              <div className="space-y-2">
                {workAssignments.slice(0, 3).map((assignment) => (
                  <div 
                    key={assignment.id}
                    className="p-3 bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-500/30 rounded-xl"
                    data-testid={`work-assignment-${assignment.id}`}
                  >
                    <div className="flex items-start gap-2 mb-2">
                      <div className={`w-6 h-6 rounded-lg ${assignment.urgency === 'high' ? 'bg-orange-500' : 'bg-indigo-600'} text-white flex items-center justify-center flex-shrink-0`}>
                        <ClipboardList size={12} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-white truncate">{assignment.title}</p>
                        <p className="text-[10px] text-zinc-500 dark:text-zinc-400 truncate">{assignment.description}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => respondToWorkAssignment(assignment.id, 'accept')}
                        disabled={processingAssignmentId === assignment.id}
                        className="flex-1 py-1.5 px-2 bg-green-600 hover:bg-green-700 text-white text-[10px] font-medium rounded-lg flex items-center justify-center gap-1 transition-colors disabled:opacity-50"
                        data-testid={`button-accept-assignment-${assignment.id}`}
                      >
                        {processingAssignmentId === assignment.id ? (
                          <Loader2 size={10} className="animate-spin" />
                        ) : (
                          <CheckCheck size={10} />
                        )}
                        Accept
                      </button>
                      <button
                        onClick={() => respondToWorkAssignment(assignment.id, 'occupied')}
                        disabled={processingAssignmentId === assignment.id}
                        className="flex-1 py-1.5 px-2 bg-zinc-200 dark:bg-zinc-700 border border-zinc-300 dark:border-zinc-600 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-300 dark:hover:bg-zinc-600 text-[10px] font-medium rounded-lg flex items-center justify-center gap-1 transition-colors disabled:opacity-50"
                        data-testid={`button-occupied-assignment-${assignment.id}`}
                      >
                        <Clock size={10} />
                        I am occupied
                      </button>
                    </div>
                  </div>
                ))}
                {workAssignments.length > 3 && (
                  <p className="text-[10px] text-center text-zinc-500 dark:text-zinc-400">
                    +{workAssignments.length - 3} more assignments
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Announcements Panel - Shows broadcasts from ARIA (only unread) */}
        {broadcasts.filter(b => !b.read).length > 0 && (
          <div className="p-4" style={{ borderTop: '1px solid rgba(255,255,255,0.03)' }}>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Bell size={14} className="text-indigo-400" />
                <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: '#ffffff' }}>Announcements</h3>
                {broadcasts.filter(b => !b.read).length > 0 && (
                  <span className="px-1.5 py-0.5 bg-indigo-600 text-white text-[10px] font-bold rounded-full">
                    {broadcasts.filter(b => !b.read).length}
                  </span>
                )}
              </div>
              <button 
                onClick={fetchBroadcasts}
                disabled={isLoadingBroadcasts}
                className="p-1.5 hover:bg-white/[0.03] rounded-lg transition-colors"
                data-testid="button-refresh-broadcasts"
              >
                <RefreshCw size={12} className={isLoadingBroadcasts ? 'animate-spin' : ''} style={{ color: '#71717a' }} />
              </button>
            </div>

            {isLoadingBroadcasts ? (
              <div className="flex items-center justify-center py-4">
                <Loader2 size={16} className="text-indigo-600 animate-spin" />
              </div>
            ) : (
              <div className="space-y-2">
                {broadcasts.filter(b => !b.read).slice(0, 3).map((broadcast) => {
                  // Clean the content for display
                  const cleanContent = broadcast.content
                    .replace(/^\[Broadcast from [^\]]+\]\s*\n*/i, '')
                    .replace(/^(🚨 URGENT:|⚠️ IMPORTANT:)\s*/i, '')
                    .trim();
                  
                  return (
                    <div 
                      key={broadcast.id}
                      onClick={() => openBroadcastInAria(broadcast)}
                      className="p-3 rounded-xl cursor-pointer transition-all border bg-indigo-50 dark:bg-indigo-900/20 border-indigo-200 dark:border-indigo-500/30 hover:border-indigo-400 dark:hover:border-indigo-400/50"
                      data-testid={`broadcast-card-${broadcast.id}`}
                    >
                      <div className="flex items-start gap-2">
                        <div className="w-6 h-6 rounded-lg bg-indigo-600 text-white flex items-center justify-center flex-shrink-0">
                          <Zap size={12} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[10px] text-indigo-600 dark:text-indigo-400 font-medium mb-0.5">
                            {broadcast.senderName || 'Management'} sent you a message
                          </p>
                          <p className="text-xs text-white line-clamp-2">
                            {cleanContent}
                          </p>
                          <p className="text-[9px] text-zinc-500 dark:text-zinc-400 mt-1">
                            {new Date(broadcast.createdAt).toLocaleDateString(undefined, { 
                              month: 'short', 
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </p>
                        </div>
                        <div className="w-2 h-2 rounded-full bg-indigo-600 flex-shrink-0 mt-1 animate-pulse" />
                      </div>
                    </div>
                  );
                })}
                {broadcasts.filter(b => !b.read).length > 3 && (
                  <p className="text-[10px] text-center text-zinc-500 dark:text-zinc-400">
                    +{broadcasts.filter(b => !b.read).length - 3} more announcements
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Ad Banner - Recommended size: 256x455px (9:16 aspect ratio) */}
        <div className="p-4 mt-auto">
          <div className="text-[10px] uppercase tracking-wider mb-2 font-semibold" style={{ color: '#71717a' }}>
            {banners.length > 0 ? 'Sponsored' : 'Featured'}
          </div>
          
          {banners.length > 0 ? (
            <div className="relative">
              <div 
                onClick={() => trackBannerClick(banners[currentBannerIndex].id, banners[currentBannerIndex].link)}
                className="w-full aspect-[9/16] bg-gradient-to-br from-purple-600 to-indigo-600 rounded-xl relative overflow-hidden flex flex-col justify-end p-4 cursor-pointer shadow-md hover:shadow-lg transition-all duration-500"
              >
                {/* Fallback gradient visible until image loads */}
                <div className="absolute inset-0 bg-gradient-to-br from-purple-500/80 to-indigo-600/80" />
                <img 
                  src={banners[currentBannerIndex].imageUrl}
                  alt={banners[currentBannerIndex].title}
                  className="absolute inset-0 w-full h-full object-cover transition-opacity duration-500 dark:brightness-125 dark:contrast-105"
                  onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                <div className="relative z-10">
                  <div className="bg-white/20 backdrop-blur-sm w-8 h-8 rounded-lg mb-3 flex items-center justify-center">
                    <ExternalLink size={16} className="text-white" />
                  </div>
                  <h4 className="text-white font-bold text-lg leading-tight mb-1">{banners[currentBannerIndex].title}</h4>
                  {banners[currentBannerIndex].content && (
                    <p className="text-white/80 text-xs mb-3">{banners[currentBannerIndex].content}</p>
                  )}
                  {banners[currentBannerIndex].link && (
                    <button className="w-full bg-zinc-900 text-indigo-600 dark:text-indigo-400 text-xs font-bold py-2 px-4 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors border border-transparent dark:border-zinc-700">
                      Learn More
                    </button>
                  )}
                </div>
              </div>
              
              {/* Banner Navigation */}
              {banners.length > 1 && (
                <div className="flex items-center justify-center gap-2 mt-3">
                  <button 
                    onClick={prevBanner}
                    className="p-1 rounded-full bg-zinc-800 hover:bg-indigo-600 hover:text-white text-zinc-600 dark:text-zinc-400 transition-colors"
                  >
                    <ChevronLeft size={14} />
                  </button>
                  <div className="flex gap-1">
                    {banners.map((_, idx) => (
                      <button
                        key={idx}
                        onClick={() => setCurrentBannerIndex(idx)}
                        className={`w-2 h-2 rounded-full transition-colors ${
                          idx === currentBannerIndex 
                            ? 'bg-indigo-600 dark:bg-indigo-500' 
                            : 'bg-zinc-300 dark:bg-zinc-700 hover:bg-zinc-400 dark:hover:bg-zinc-600'
                        }`}
                      />
                    ))}
                  </div>
                  <button 
                    onClick={nextBanner}
                    className="p-1 rounded-full bg-zinc-800 hover:bg-indigo-600 hover:text-white text-zinc-600 dark:text-zinc-400 transition-colors"
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>
              )}
            </div>
          ) : (
            /* Default banner when no custom banners exist */
            <div className="w-full aspect-[9/16] bg-gradient-to-br from-indigo-500 to-indigo-700 rounded-2xl relative overflow-hidden flex flex-col justify-end p-4 cursor-pointer shadow-md hover:shadow-lg transition-shadow">
              <div className="absolute inset-0 bg-cover bg-center opacity-40 mix-blend-overlay" style={{ backgroundImage: 'url(https://images.unsplash.com/photo-1557683316-973673baf926?q=80&w=2029&auto=format&fit=crop)' }}></div>
              <div className="relative z-10">
                <div className="bg-white/20 backdrop-blur-sm w-8 h-8 rounded-xl mb-3 flex items-center justify-center">
                  <ExternalLink size={16} className="text-white" />
                </div>
                <h4 className="text-white font-bold text-lg leading-tight mb-1 font-outfit">Upgrade your workspace</h4>
                <p className="text-white/80 text-xs mb-3">Get 50% off enterprise plans this week.</p>
                <button className="w-full bg-white text-indigo-600 text-xs font-bold py-2 px-4 rounded-lg hover:bg-zinc-100 transition-colors">Learn More</button>
              </div>
            </div>
          )}
          
          {/* Admin info about banner dimensions */}
          <p className="text-[9px] text-zinc-400 text-center mt-2 opacity-50">
            Banner size: 256×455px (9:16)
          </p>
        </div>
        </div>
      </aside>

      {/* Detailed Diagnostics Popup Modal */}
      {selectedSuggestion && (
        <div className="fixed inset-0 bg-black/40 dark:bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50" onClick={closeDiagnosticsPopup}>
          <div 
            className="bg-zinc-900 border border-zinc-800 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto elegant-scrollbar shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="sticky top-0 bg-zinc-900 border-b border-zinc-800 p-6 flex items-start justify-between">
              <div className="flex items-start gap-4">
                <div className={`w-12 h-12 rounded-xl ${getSeverityBg(selectedSuggestion.severity)} text-white flex items-center justify-center flex-shrink-0`}>
                  {getTypeIcon(selectedSuggestion.type)}
                </div>
                <div>
                  <h2 className="text-xl font-bold text-white mb-1 font-outfit">{selectedSuggestion.title}</h2>
                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${getSeverityColor(selectedSuggestion.severity)}`}>
                    {selectedSuggestion.severity?.toUpperCase() || 'ALERT'}
                  </span>
                </div>
              </div>
              <button 
                onClick={closeDiagnosticsPopup}
                className="p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition-colors"
                data-testid="button-close-diagnostics"
              >
                <X size={20} className="text-zinc-400" />
              </button>
            </div>

            {/* Content */}
            <div className="p-6">
              {isDiagnosticsLoading ? (
                <div className="flex flex-col items-center justify-center py-16">
                  <Loader2 size={40} className="text-indigo-600 dark:text-indigo-400 animate-spin mb-4" />
                  <p className="text-zinc-600 dark:text-zinc-400 text-sm">Analyzing situation...</p>
                  <p className="text-zinc-500 text-xs mt-1">Getting manager-level recommendations</p>
                </div>
              ) : diagnostics ? (
                <div className="space-y-6">
                  {/* Original Issue */}
                  <div className="bg-zinc-800/50 border border-zinc-700/50 rounded-xl p-4">
                    <h3 className="text-sm font-semibold text-zinc-600 dark:text-zinc-400 uppercase tracking-wider mb-2">Issue Summary</h3>
                    <p className="text-zinc-700 dark:text-zinc-300 text-sm leading-relaxed">
                      {selectedSuggestion.description || selectedSuggestion.insight}
                    </p>
                  </div>

                  {/* Root Cause Analysis */}
                  <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <AlertCircle size={16} className="text-red-500 dark:text-red-400" />
                      <h3 className="text-sm font-semibold text-red-500 dark:text-red-400 uppercase tracking-wider">Root Cause</h3>
                    </div>
                    <p className="text-zinc-700 dark:text-zinc-300 text-sm leading-relaxed">{diagnostics.rootCause}</p>
                  </div>

                  {/* Business Impact */}
                  <div className="bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 rounded-xl p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <TrendingUp size={16} className="text-amber-500 dark:text-amber-400" />
                      <h3 className="text-sm font-semibold text-amber-500 dark:text-amber-400 uppercase tracking-wider">Business Impact</h3>
                    </div>
                    <p className="text-zinc-700 dark:text-zinc-300 text-sm leading-relaxed">{diagnostics.impact}</p>
                  </div>

                  {/* Manager Recommendations */}
                  {diagnostics.recommendations && diagnostics.recommendations.length > 0 && (
                    <div>
                      <div className="flex items-center gap-2 mb-4">
                        <Zap size={16} className="text-indigo-600 dark:text-indigo-400" />
                        <h3 className="text-sm font-semibold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">Recommended Actions</h3>
                      </div>
                      <div className="space-y-3">
                        {diagnostics.recommendations.map((rec, idx) => (
                          <div key={idx} className="bg-zinc-800/50 border border-zinc-700/50 rounded-xl p-4">
                            <div className="flex items-start gap-3">
                              <div className={`w-6 h-6 rounded-lg ${getPriorityColor(rec.priority)} text-white flex items-center justify-center flex-shrink-0 text-xs font-bold`}>
                                {idx + 1}
                              </div>
                              <div className="flex-1">
                                <div className="flex items-center gap-2 mb-1">
                                  <span className="text-white font-medium text-sm">{rec.action}</span>
                                  <span className={`text-[10px] px-1.5 py-0.5 rounded-lg ${getPriorityColor(rec.priority)} text-white font-medium uppercase`}>
                                    {rec.priority}
                                  </span>
                                </div>
                                <div className="flex items-center gap-4 text-xs text-zinc-500 mb-2">
                                  <span className="flex items-center gap-1">
                                    <Clock size={10} /> {rec.timeframe}
                                  </span>
                                </div>
                                <div className="flex items-start gap-2 text-xs text-green-600 dark:text-green-400 bg-green-500/10 p-2 rounded-lg">
                                  <CheckCircle size={12} className="mt-0.5 flex-shrink-0" />
                                  <span>{rec.expectedOutcome}</span>
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Manager Note or Coaching Tip */}
                  {(diagnostics.managerNote || diagnostics.coachingTip) && (
                    <div className="bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/20 rounded-xl p-4">
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-full bg-zinc-800 flex items-center justify-center flex-shrink-0">
                          <BarChart3 size={18} className="text-zinc-400" />
                        </div>
                        <div>
                          <h3 className="text-sm font-semibold text-zinc-300 mb-1">
                            {diagnostics.coachingTip ? 'Coaching Tip' : "Manager's Note"}
                          </h3>
                          <p className="text-zinc-600 dark:text-zinc-300 text-sm leading-relaxed italic">
                            "{diagnostics.coachingTip || diagnostics.managerNote}"
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ) : null}
            </div>

            {/* Footer */}
            <div className="sticky bottom-0 bg-zinc-900 border-t border-zinc-800 p-4 flex justify-end gap-3">
              <button
                onClick={closeDiagnosticsPopup}
                className="px-4 py-2 text-sm font-medium text-zinc-500 dark:text-zinc-400 hover:text-white transition-colors"
                data-testid="button-dismiss-diagnostics"
              >
                Cancel
              </button>
              <button
                onClick={() => selectedSuggestion && acknowledgeSuggestion(selectedSuggestion)}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg transition-colors"
                data-testid="button-acknowledge-diagnostics"
              >
                Acknowledge
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Approval Detail Modal */}
      {selectedApproval && (
        <div className="fixed inset-0 bg-black/40 dark:bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50" onClick={() => setSelectedApproval(null)}>
          <div 
            className="bg-zinc-900 border border-zinc-800 rounded-2xl max-w-xl w-full max-h-[85vh] overflow-y-auto elegant-scrollbar shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="sticky top-0 bg-zinc-900 border-b border-zinc-800 p-5 flex items-start justify-between">
              <div className="flex items-start gap-3">
                <div className={`w-10 h-10 rounded-xl ${getUrgencyColor(selectedApproval.urgency)} text-white flex items-center justify-center flex-shrink-0`}>
                  {getApprovalTypeIcon(selectedApproval.requestType)}
                </div>
                <div>
                  <h2 className="text-lg font-bold text-white mb-1 font-outfit">{selectedApproval.title}</h2>
                  <div className="flex items-center gap-2">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-lg text-[10px] font-medium ${getUrgencyColor(selectedApproval.urgency)} text-white uppercase`}>
                      {selectedApproval.urgency}
                    </span>
                    <span className="text-xs text-zinc-500">{getApprovalTypeLabel(selectedApproval.requestType)}</span>
                  </div>
                </div>
              </div>
              <button 
                onClick={() => setSelectedApproval(null)}
                className="p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition-colors"
                data-testid="button-close-approval-detail"
              >
                <X size={18} className="text-zinc-400" />
              </button>
            </div>

            {/* Content */}
            <div className="p-5 space-y-4">
              {/* Description */}
              <div className="bg-zinc-800/50 border border-zinc-700/50 rounded-xl p-4">
                <h3 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-2">What ARIA Detected</h3>
                <p className="text-zinc-700 dark:text-zinc-300 text-sm leading-relaxed">{selectedApproval.description}</p>
              </div>

              {/* Reasoning */}
              {selectedApproval.ariaReasoning && (
                <div className="bg-zinc-800/50 border border-zinc-700/50 rounded-xl p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-1 h-3 rounded-full bg-purple-500" />
                    <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Analysis</h3>
                  </div>
                  <p className="text-zinc-300 text-sm leading-relaxed italic">"{selectedApproval.ariaReasoning}"</p>
                </div>
              )}

              {/* Preview Data */}
              {selectedApproval.previewData && (
                <div className="bg-zinc-800/50 border border-zinc-700/50 rounded-xl p-4">
                  <h3 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-3">Proposed Changes</h3>
                  
                  {/* For task reassignment */}
                  {selectedApproval.previewData.overloadedUser && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between p-2 bg-red-500/10 border border-transparent rounded-lg">
                        <span className="text-sm text-zinc-700 dark:text-zinc-300">
                          <span className="font-medium text-red-500 dark:text-red-400">{selectedApproval.previewData.overloadedUser.name}</span>
                          {' '}- {selectedApproval.previewData.overloadedUser.taskCount} tasks ({selectedApproval.previewData.overloadedUser.overdueCount} overdue)
                        </span>
                      </div>
                      <div className="text-center py-1">
                        <ArrowRight size={16} className="text-zinc-500 dark:text-zinc-400 mx-auto" />
                      </div>
                      {selectedApproval.previewData.proposedRecipients?.map((r: any, idx: number) => (
                        <div key={idx} className="flex items-center justify-between p-2 bg-green-500/10 border border-transparent rounded-lg">
                          <span className="text-sm text-zinc-700 dark:text-zinc-300">
                            <span className="font-medium text-green-600 dark:text-green-400">{r.name}</span>
                            {' '}- {r.currentTasks} current tasks
                          </span>
                        </div>
                      ))}
                      {selectedApproval.previewData.tasksToMove && (
                        <div className="mt-3 pt-3 border-t border-zinc-700/50">
                          <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-2">Tasks to reassign:</p>
                          <div className="space-y-1">
                            {selectedApproval.previewData.tasksToMove.map((t: any, idx: number) => (
                              <div key={idx} className="text-xs text-zinc-600 dark:text-zinc-400 flex items-center gap-2">
                                <span className={`w-2 h-2 rounded-full ${t.priority === 'High' ? 'bg-orange-500' : t.priority === 'Low' ? 'bg-blue-500' : 'bg-amber-500'}`} />
                                {t.title}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* For lead redistribution */}
                  {selectedApproval.previewData.inactiveRep && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between p-2 bg-red-500/10 border border-transparent rounded-lg">
                        <span className="text-sm text-zinc-700 dark:text-zinc-300">
                          <span className="font-medium text-red-500 dark:text-red-400">{selectedApproval.previewData.inactiveRep.name}</span>
                          {' '}- {selectedApproval.previewData.inactiveRep.totalLeads} leads ({selectedApproval.previewData.inactiveRep.coldLeads} cold)
                        </span>
                      </div>
                      <div className="text-center py-1">
                        <ArrowRight size={16} className="text-zinc-500 dark:text-zinc-400 mx-auto" />
                      </div>
                      {selectedApproval.previewData.proposedRecipients?.map((r: any, idx: number) => (
                        <div key={idx} className="flex items-center justify-between p-2 bg-green-500/10 border border-transparent rounded-lg">
                          <span className="text-sm text-zinc-700 dark:text-zinc-300">
                            <span className="font-medium text-green-600 dark:text-green-400">{r.name}</span>
                            {' '}- {r.currentLeads} current leads
                          </span>
                        </div>
                      ))}
                      {selectedApproval.previewData.leadsToMove && (
                        <div className="mt-3 pt-3 border-t border-zinc-700/50">
                          <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-2">Leads to redistribute:</p>
                          <div className="space-y-1">
                            {selectedApproval.previewData.leadsToMove.map((l: any, idx: number) => (
                              <div key={idx} className="text-xs text-zinc-600 dark:text-zinc-400">
                                {l.name} {l.company && `(${l.company})`}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Expiration */}
              {selectedApproval.expiresAt && (
                <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                  <Clock size={12} />
                  Expires: {new Date(selectedApproval.expiresAt).toLocaleDateString()}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="sticky bottom-0 bg-zinc-900 border-t border-zinc-800 p-4 flex justify-end gap-3">
              <button
                onClick={() => { processApproval(selectedApproval.id, 'rejected'); }}
                disabled={processingApprovalId === selectedApproval.id}
                className="px-5 py-2 text-sm font-medium bg-zinc-800 border border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-lg transition-colors disabled:opacity-50"
                data-testid="button-modal-reject"
              >
                Reject
              </button>
              <button
                onClick={() => { processApproval(selectedApproval.id, 'approved'); }}
                disabled={processingApprovalId === selectedApproval.id}
                className="px-5 py-2 bg-green-600 dark:bg-green-700 hover:bg-green-700 dark:hover:bg-green-600 text-white text-sm font-medium rounded-lg transition-colors flex items-center gap-2 disabled:opacity-50"
                data-testid="button-modal-approve"
              >
                {processingApprovalId === selectedApproval.id ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <CheckCheck size={14} />
                )}
                Approve Action
              </button>
            </div>
          </div>
        </div>
      )}

    </>
  );
};

interface SuggestionCardProps {
  icon: React.ReactNode;
  iconBg: string;
  title: string;
  description: string;
  action: string;
  onClick?: () => void;
}

const SuggestionCard: React.FC<SuggestionCardProps> = ({ icon, iconBg, title, description, action, onClick }) => {
  const [isHovered, setIsHovered] = useState(false);

  const borderColor = iconBg.includes('rose') ? 'border-l-rose-500' 
    : iconBg.includes('orange') ? 'border-l-orange-500'
    : iconBg.includes('amber') ? 'border-l-amber-500'
    : iconBg.includes('sky') ? 'border-l-sky-500'
    : 'border-l-purple-500';

  return (
    <div
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={onClick}
      className={`rounded-md p-4 cursor-pointer transition-all border-l-2 ${borderColor}`}
      style={{ 
        backgroundColor: isHovered ? 'rgba(39, 39, 42, 0.5)' : 'transparent',
        borderTop: '1px solid rgba(63, 63, 70, 0.3)',
        borderRight: '1px solid rgba(63, 63, 70, 0.3)',
        borderBottom: '1px solid rgba(63, 63, 70, 0.3)',
      }}
      data-testid="card-suggestion"
    >
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-md bg-zinc-800 flex items-center justify-center flex-shrink-0 text-zinc-400">
          {icon}
        </div>
        <div className="flex-1 min-w-0">
          <span className="text-sm font-medium block mb-1" style={{ color: '#ffffff' }}>{title}</span>
          <p className="text-xs leading-relaxed mb-2" style={{ color: '#71717a' }}>{description}</p>
          <div className="flex items-center text-[10px] font-medium text-zinc-500 hover:text-white transition-colors">
            {action} <ArrowRight size={10} className="ml-1" />
          </div>
        </div>
      </div>
    </div>
  );
};
