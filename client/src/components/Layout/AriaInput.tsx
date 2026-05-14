import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { 
  SendHorizontal, Bot, X, Loader2, Maximize2, Minimize2,
  ListTodo, BarChart3, Users, Zap, Calendar,
  FileText, UserPlus, AlertTriangle,
  TrendingUp, TrendingDown, Target, CheckCircle, Clock,
  Bell, ShieldCheck, XCircle, Pause, ChevronDown, ChevronUp, Lock, ExternalLink
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useSubscription } from '../../contexts/SubscriptionContext';
import { apiRequest } from '@/lib/queryClient';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { 
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, AreaChart, Area
} from 'recharts';

interface ChartData {
  type: 'bar' | 'line' | 'pie' | 'area' | 'progress' | 'metrics';
  data: any[];
  title?: string;
  xKey?: string;
  yKey?: string;
  colors?: string[];
}

interface NavigationContent {
  title: string;
  description: string;
  buttonText: string;
  route: string;
}

interface LearningResource {
  type: 'youtube' | 'book' | 'article' | 'mentor';
  title?: string;
  name?: string;
  url?: string;
  thumbnail?: string;
  channel?: string;
  author?: string;
  source?: string;
  skills?: string[];
  userId?: string;
}

interface LearningResourcesContent {
  skill: string;
  level: string;
  recommendations: LearningResource[];
}

interface VisualElement {
  type: 'chart' | 'card' | 'progress' | 'badge' | 'table' | 'navigation' | 'learning_resources';
  content: ChartData | MetricCard | ProgressItem | TableData | NavigationContent | LearningResourcesContent;
}

interface MetricCard {
  label: string;
  value: string | number;
  change?: number;
  trend?: 'up' | 'down' | 'stable';
  icon?: string;
}

interface ProgressItem {
  label: string;
  value: number;
  max: number;
  color?: string;
}

interface TableData {
  headers: string[];
  rows: any[][];
}

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  visualElements?: VisualElement[];
}

interface ProblemDetails {
  category: string;
  shareWith: string;
  anonymousMode: boolean;
  urgency: 'low' | 'medium' | 'high' | 'critical';
  description: string;
}

interface BulkEmailProgress {
  sessionId: string;
  leadIndex: number;
  totalLeads: number;
  leadName: string;
  step: string;
  stepMessage: string;
  isActive: boolean;
}

interface AriaInputProps {
  onSendMessage?: (message: string) => void;
  defaultExpanded?: boolean;
  initialCommand?: string | null;
}

interface AriaApproval {
  id: string;
  requestType: string;
  title: string;
  description: string;
  urgency: 'low' | 'normal' | 'high' | 'critical';
  proposedAction: any;
  ariaReasoning?: string;
  affectedUserIds?: string[];
  previewData?: any;
  status: string;
  createdAt: string;
  expiresAt?: string;
}

interface AriaAlert {
  id: string;
  alertType: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'critical';
  suggestedAction?: string;
  actionData?: any;
  requiresApproval: boolean;
  status: string;
  createdAt: string;
}

const CHART_COLORS = ['#9f7aea', '#5dc2d7', '#5bb98b', '#eab86c', '#e07878', '#e88cc0', '#7c8ae8'];

// Role-based quick commands - managers see team stats, employees see personal stats
const getQuickCommands = (isManager: boolean) => isManager ? [
  { icon: BarChart3, label: 'Pipeline report', command: 'Generate my CRM pipeline report showing lead stages and conversion rates' },
  { icon: Users, label: 'Bulk outreach', command: 'Send personalized emails to all my cold leads' },
  { icon: TrendingUp, label: 'Revenue report', command: 'Generate revenue report for this month with deal values and closed leads' },
  { icon: Zap, label: 'Needs attention', command: 'What leads and deals need my attention today? Show stale leads, overdue follow-ups, and expiring deals' },
  { icon: Calendar, label: 'Meetings', command: 'What meetings does my team have this week?' },
] : [
  { icon: BarChart3, label: 'Pipeline report', command: 'Generate my leads pipeline report showing status breakdown' },
  { icon: Users, label: 'Email a lead', command: 'Send a follow-up email to a lead' },
  { icon: TrendingUp, label: 'My performance', command: 'Generate my performance report for this month' },
  { icon: Zap, label: 'Needs attention', command: 'Which of my leads need follow-up? Show stale leads and overdue contacts' },
  { icon: Calendar, label: 'Meetings', command: 'What are my upcoming meetings this week?' },
];

const VisualElementRenderer: React.FC<{ element: VisualElement }> = ({ element }) => {
  const navigate = useNavigate();
  
  const renderChart = (chartData: ChartData) => {
    const colors = chartData.colors || CHART_COLORS;
    
    switch (chartData.type) {
      case 'bar':
        return (
          <div className="bg-[var(--theme-card-hover)] rounded-lg p-4 border border-[var(--theme-border)]">
            {chartData.title && <h4 className="text-sm font-medium text-[var(--theme-text-primary)] mb-3">{chartData.title}</h4>}
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={chartData.data}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--theme-border)" opacity={0.3} />
                <XAxis dataKey={chartData.xKey || 'name'} tick={{ fill: '#9ca3af', fontSize: 12 }} />
                <YAxis tick={{ fill: '#9ca3af', fontSize: 12 }} />
                <Tooltip 
                  contentStyle={{ backgroundColor: 'var(--theme-bg-secondary)', border: '1px solid var(--theme-border)', borderRadius: '8px' }}
                  labelStyle={{ color: '#fff' }}
                />
                <Bar dataKey={chartData.yKey || 'value'} fill="#8b5cf6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        );
      
      case 'line':
        return (
          <div className="bg-[var(--theme-card-hover)] rounded-lg p-4 border border-[var(--theme-border)]">
            {chartData.title && <h4 className="text-sm font-medium text-[var(--theme-text-primary)] mb-3">{chartData.title}</h4>}
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={chartData.data}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--theme-border)" opacity={0.3} />
                <XAxis dataKey={chartData.xKey || 'name'} tick={{ fill: '#9ca3af', fontSize: 12 }} />
                <YAxis tick={{ fill: '#9ca3af', fontSize: 12 }} />
                <Tooltip 
                  contentStyle={{ backgroundColor: 'var(--theme-bg-secondary)', border: '1px solid var(--theme-border)', borderRadius: '8px' }}
                  labelStyle={{ color: '#fff' }}
                />
                <Line type="monotone" dataKey={chartData.yKey || 'value'} stroke="#8b5cf6" strokeWidth={2} dot={{ fill: '#8b5cf6' }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        );
      
      case 'pie':
        return (
          <div className="bg-[var(--theme-card-hover)] rounded-lg p-4 border border-[var(--theme-border)]">
            {chartData.title && <h4 className="text-sm font-medium text-[var(--theme-text-primary)] mb-3">{chartData.title}</h4>}
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie
                  data={chartData.data}
                  cx="50%"
                  cy="50%"
                  innerRadius={40}
                  outerRadius={80}
                  paddingAngle={2}
                  dataKey={chartData.yKey || 'value'}
                  nameKey={chartData.xKey || 'name'}
                >
                  {chartData.data.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ backgroundColor: 'var(--theme-bg-secondary)', border: '1px solid var(--theme-border)', borderRadius: '8px' }}
                />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        );
      
      case 'area':
        return (
          <div className="bg-[var(--theme-card-hover)] rounded-lg p-4 border border-[var(--theme-border)]">
            {chartData.title && <h4 className="text-sm font-medium text-[var(--theme-text-primary)] mb-3">{chartData.title}</h4>}
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={chartData.data}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--theme-border)" opacity={0.3} />
                <XAxis dataKey={chartData.xKey || 'name'} tick={{ fill: '#9ca3af', fontSize: 12 }} />
                <YAxis tick={{ fill: '#9ca3af', fontSize: 12 }} />
                <Tooltip 
                  contentStyle={{ backgroundColor: 'var(--theme-bg-secondary)', border: '1px solid var(--theme-border)', borderRadius: '8px' }}
                  labelStyle={{ color: '#fff' }}
                />
                <Area type="monotone" dataKey={chartData.yKey || 'value'} stroke="#8b5cf6" fill="#8b5cf6" fillOpacity={0.3} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        );
        
      case 'metrics':
        return (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {chartData.data.map((metric, idx) => (
              <div key={idx} className="bg-[var(--theme-card-hover)] rounded-lg p-4 border border-[var(--theme-border)]">
                <div className="text-xs text-gray-500 dark:text-[var(--theme-text-muted)] mb-1">{metric.label}</div>
                <div className="text-xl font-bold text-[var(--theme-text-primary)]">{metric.value}</div>
                {metric.change !== undefined && (
                  <div className={`flex items-center gap-1 text-xs mt-1 ${metric.change >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                    {metric.change >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                    {Math.abs(metric.change)}%
                  </div>
                )}
              </div>
            ))}
          </div>
        );
        
      case 'progress':
        return (
          <div className="space-y-3">
            {chartData.data.map((item, idx) => (
              <div key={idx} className="bg-[var(--theme-card-hover)] rounded-lg p-3 border border-[var(--theme-border)]">
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-[var(--theme-text-secondary)]">{item.label}</span>
                  <span className="text-[var(--theme-text-primary)] font-medium">{item.value}%</span>
                </div>
                <div className="h-2 bg-[var(--theme-bg-hover)] rounded-full overflow-hidden">
                  <div 
                    className="h-full rounded-full transition-all"
                    style={{ 
                      width: `${item.value}%`,
                      backgroundColor: item.color || colors[idx % colors.length]
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        );
        
      default:
        return null;
    }
  };
  
  const renderCard = (card: MetricCard) => (
    <div className="bg-[var(--theme-card-hover)] rounded-lg p-4 border border-[var(--theme-border)] flex items-center gap-4">
      <div className="w-10 h-10 rounded-lg bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
        {card.trend === 'up' && <TrendingUp size={20} className="text-green-500" />}
        {card.trend === 'down' && <TrendingDown size={20} className="text-red-500" />}
        {card.trend === 'stable' && <Target size={20} className="text-purple-500" />}
        {!card.trend && <CheckCircle size={20} className="text-purple-500" />}
      </div>
      <div>
        <div className="text-xs text-gray-500 dark:text-[var(--theme-text-muted)]">{card.label}</div>
        <div className="text-lg font-bold text-[var(--theme-text-primary)]">{card.value}</div>
        {card.change !== undefined && (
          <div className={`text-xs ${card.change >= 0 ? 'text-green-500' : 'text-red-500'}`}>
            {card.change >= 0 ? '+' : ''}{card.change}% vs last period
          </div>
        )}
      </div>
    </div>
  );
  
  const renderProgress = (progress: ProgressItem) => (
    <div className="bg-[var(--theme-card-hover)] rounded-lg p-4 border border-[var(--theme-border)]">
      <div className="flex justify-between text-sm mb-2">
        <span className="text-[var(--theme-text-secondary)]">{progress.label}</span>
        <span className="text-[var(--theme-text-primary)] font-medium">{progress.value}/{progress.max}</span>
      </div>
      <div className="h-3 bg-[var(--theme-bg-hover)] rounded-full overflow-hidden">
        <div 
          className="h-full rounded-full transition-all bg-purple-500"
          style={{ 
            width: `${(progress.value / progress.max) * 100}%`,
            backgroundColor: progress.color
          }}
        />
      </div>
    </div>
  );
  
  const renderTable = (table: TableData) => {
    if (!table || !table.headers || !table.rows) {
      return null;
    }
    return (
      <div className="bg-[var(--theme-card-hover)] rounded-lg border border-[var(--theme-border)] overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-[var(--theme-card-hover)]">
            <tr>
              {table.headers.map((header, idx) => (
                <th key={idx} className="px-4 py-2 text-left text-[var(--theme-text-secondary)] font-medium">{header}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, rowIdx) => (
              <tr key={rowIdx} className="border-t border-[var(--theme-border)]">
                {Array.isArray(row) ? row.map((cell, cellIdx) => (
                  <td key={cellIdx} className="px-4 py-2 text-[var(--theme-text-primary)]">{cell}</td>
                )) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };
  
  const renderNavigation = (nav: NavigationContent) => (
    <div className="bg-gradient-to-r from-purple-500/10 to-violet-500/10 dark:from-purple-900/20 dark:to-violet-900/20 rounded-lg border border-purple-200 dark:border-purple-800 p-4">
      <h4 className="text-sm font-semibold text-purple-700 dark:text-purple-300 mb-1">{nav.title}</h4>
      <p className="text-xs text-[var(--theme-text-muted)] mb-3">{nav.description}</p>
      <button
        onClick={() => navigate(nav.route)}
        className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white text-sm font-medium rounded-md transition-colors"
      >
        {nav.buttonText}
      </button>
    </div>
  );

  const renderLearningResources = (data: LearningResourcesContent) => {
    const getResourceIcon = (type: string) => {
      switch (type) {
        case 'youtube': return '▶️';
        case 'book': return '📚';
        case 'article': return '📄';
        case 'mentor': return '👤';
        default: return '📌';
      }
    };

    const getResourceLabel = (type: string) => {
      switch (type) {
        case 'youtube': return 'Video';
        case 'book': return 'Book';
        case 'article': return 'Article';
        case 'mentor': return 'Team Mentor';
        default: return 'Resource';
      }
    };

    return (
      <div className="space-y-3">
        <div className="text-xs text-[var(--theme-text-muted)] mb-2">
          Learning resources for <span className="text-purple-400 font-medium">{data.skill}</span>
        </div>
        {data.recommendations.map((resource, idx) => (
          <a
            key={idx}
            href={resource.url || '#'}
            target={resource.url ? '_blank' : undefined}
            rel="noopener noreferrer"
            className="flex gap-3 p-3 bg-[var(--theme-card-hover)] rounded-lg border border-[var(--theme-border-strong)] hover:border-purple-500/50 hover:bg-[var(--theme-bg-hover)] transition-all cursor-pointer group"
          >
            {resource.thumbnail ? (
              <div className="w-24 h-16 flex-shrink-0 rounded overflow-hidden bg-[var(--theme-bg-hover)]">
                <img 
                  src={resource.thumbnail} 
                  alt={resource.title || resource.name || 'Resource thumbnail'}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = 'none';
                  }}
                />
              </div>
            ) : (
              <div className="w-24 h-16 flex-shrink-0 rounded bg-gradient-to-br from-purple-900/30 to-violet-900/30 flex items-center justify-center text-2xl">
                {getResourceIcon(resource.type)}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 uppercase tracking-wide">
                  {getResourceLabel(resource.type)}
                </span>
              </div>
              <div className="text-sm font-medium text-[var(--theme-text-primary)] group-hover:text-purple-300 transition-colors line-clamp-2">
                {resource.title || resource.name}
              </div>
              <div className="text-xs text-gray-500 mt-1">
                {resource.channel && `By ${resource.channel}`}
                {resource.author && `By ${resource.author}`}
                {resource.source && resource.source}
                {resource.skills && resource.skills.length > 0 && `Skills: ${resource.skills.slice(0, 3).join(', ')}`}
              </div>
            </div>
            {resource.url && (
              <div className="flex-shrink-0 text-gray-500 group-hover:text-purple-400 transition-colors">
                <ExternalLink size={14} />
              </div>
            )}
          </a>
        ))}
      </div>
    );
  };
  
  try {
    switch (element.type) {
      case 'chart':
        return renderChart(element.content as ChartData);
      case 'card':
        return renderCard(element.content as MetricCard);
      case 'progress':
        return renderProgress(element.content as ProgressItem);
      case 'table':
        return renderTable(element.content as TableData);
      case 'navigation':
        return renderNavigation(element.content as NavigationContent);
      case 'learning_resources':
        return renderLearningResources(element.content as LearningResourcesContent);
      default:
        return null;
    }
  } catch (error) {
    console.error('Error rendering visual element:', error);
    return null;
  }
};

export const AriaInput: React.FC<AriaInputProps> = ({ onSendMessage, defaultExpanded = false, initialCommand = null }) => {
  const { user } = useAuth();
  const { hasProAccess, subscription } = useSubscription();
  const navigate = useNavigate();
  const [input, setInput] = useState('');
  const [isFullScreen, setIsFullScreen] = useState(defaultExpanded);
  const [pendingInitialCommand, setPendingInitialCommand] = useState<string | null>(null);
  
  useEffect(() => {
    if (defaultExpanded) {
      setIsFullScreen(true);
    }
  }, [defaultExpanded]);

  useEffect(() => {
    if (initialCommand) {
      const command = initialCommand.includes('|') ? initialCommand.split('|').slice(0, -1).join('|') : initialCommand;
      setIsFullScreen(true);
      setPendingInitialCommand(command);
    }
  }, [initialCommand]);
  
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStage, setLoadingStage] = useState(0);
  const [showEndChatConfirm, setShowEndChatConfirm] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fullscreenTextareaRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  
  const LOADING_STAGES = [
    { text: 'Connecting...', icon: '🔗' },
    { text: 'Understanding request...', icon: '🧠' },
    { text: 'Fetching context...', icon: '📥' },
    { text: 'Analyzing data...', icon: '📊' },
    { text: 'Preparing response...', icon: '✍️' },
    { text: 'Finalizing...', icon: '✨' },
  ];
  
  const [showReportForm, setShowReportForm] = useState(false);
  const [showActionsMenu, setShowActionsMenu] = useState(false);
  
  const [problemDetails, setProblemDetails] = useState<ProblemDetails>({
    category: '',
    shareWith: '',
    anonymousMode: true,
    urgency: 'medium',
    description: ''
  });

  const [pendingApprovals, setPendingApprovals] = useState<AriaApproval[]>([]);
  const [alerts, setAlerts] = useState<AriaAlert[]>([]);
  const [showApprovalsPanel, setShowApprovalsPanel] = useState(false);
  const [showAlertsPanel, setShowAlertsPanel] = useState(false);
  const [processingApproval, setProcessingApproval] = useState<string | null>(null);
  const [bulkEmailProgress, setBulkEmailProgress] = useState<BulkEmailProgress | null>(null);
  const bulkEmailEventSourceRef = useRef<{ close: () => void } | null>(null);

  const isManager = ['Admin', 'Branch Manager', 'Coordinator', 'Organization Owner'].includes(user?.role || '');
  
  // Check if user has Pro access for ARIA features
  const isPro = hasProAccess || ['pro', 'business', 'enterprise'].includes(subscription?.plan || '');

  const scrollToBottom = () => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
    }
  };

  useEffect(() => {
    if (isFullScreen) {
      scrollToBottom();
    }
  }, [messages, isFullScreen]);

  useEffect(() => {
    if (!isFullScreen) return;

    const handleViewportResize = () => {
      const container = scrollContainerRef.current?.closest('[class*="fixed"]') as HTMLElement | null;
      if (container) {
        if (window.visualViewport) {
          container.style.height = `${window.visualViewport.height}px`;
        } else {
          container.style.height = '100%';
        }
      }
      setTimeout(() => scrollToBottom(), 50);
    };

    const handleFocusOut = () => {
      setTimeout(() => {
        const container = scrollContainerRef.current?.closest('[class*="fixed"]') as HTMLElement | null;
        if (container) {
          container.style.height = '100%';
        }
        window.scrollTo(0, 0);
        document.body.scrollTop = 0;
        document.documentElement.scrollTop = 0;
      }, 100);
    };

    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', handleViewportResize);
    }
    window.addEventListener('resize', handleViewportResize);
    document.addEventListener('focusout', handleFocusOut);

    return () => {
      if (window.visualViewport) {
        window.visualViewport.removeEventListener('resize', handleViewportResize);
      }
      window.removeEventListener('resize', handleViewportResize);
      document.removeEventListener('focusout', handleFocusOut);
    };
  }, [isFullScreen]);

  useEffect(() => {
    if (!isLoading) {
      setLoadingStage(0);
      return;
    }
    const interval = setInterval(() => {
      setLoadingStage(prev => (prev + 1) % LOADING_STAGES.length);
    }, 1200);
    return () => clearInterval(interval);
  }, [isLoading]);

  useEffect(() => {
    if (isFullScreen) {
      document.body.style.overflow = 'hidden';
      fullscreenTextareaRef.current?.focus();
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isFullScreen]);

  // Cleanup SSE connection on unmount
  useEffect(() => {
    return () => {
      if (bulkEmailEventSourceRef.current) {
        bulkEmailEventSourceRef.current.close();
      }
    };
  }, []);

  // Function to subscribe to bulk email progress using fetch streaming
  const subscribeToBulkEmailProgress = async () => {
    // Close any existing connection
    if (bulkEmailEventSourceRef.current) {
      bulkEmailEventSourceRef.current.close();
      bulkEmailEventSourceRef.current = null;
    }
    
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('/api/aria360/bulk-email-stream', {
        method: 'GET',
        headers: {
          'Accept': 'text/event-stream',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
        },
        credentials: 'include',
      });
      
      if (!response.ok || !response.body) {
        console.error('Failed to connect to bulk email stream:', response.status);
        return;
      }
      
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      
      // Store reader reference for cleanup
      const cleanup = { closed: false };
      const closeConnection = () => {
        cleanup.closed = true;
        reader.cancel().catch(() => {});
        bulkEmailEventSourceRef.current = null;
        setBulkEmailProgress(null);
      };
      
      bulkEmailEventSourceRef.current = { close: closeConnection };
      
      const processEvent = (eventData: string) => {
        // Parse multi-line data fields
        const dataLines = eventData.split('\n')
          .filter(line => line.startsWith('data: '))
          .map(line => line.slice(6));
        
        if (dataLines.length === 0) return;
        
        try {
          const jsonStr = dataLines.join('');
          const data = JSON.parse(jsonStr);
          
          // Skip connection messages and keepalives
          if (data.type === 'connected') return;
          
          setBulkEmailProgress({
            sessionId: data.sessionId || '',
            leadIndex: data.leadIndex || 0,
            totalLeads: data.totalLeads || 0,
            leadName: data.leadName || '',
            step: data.step || '',
            stepMessage: data.stepMessage || '',
            isActive: data.step !== 'completed' && data.step !== 'failed'
          });
          
          // Close connection on terminal states
          if (data.step === 'completed' || data.step === 'failed') {
            setTimeout(closeConnection, 2000);
          }
        } catch (e) {
          // Ignore parse errors for keepalive comments
        }
      };
      
      while (!cleanup.closed) {
        const { value, done } = await reader.read();
        
        if (done) {
          // Stream ended - clean up
          closeConnection();
          break;
        }
        
        buffer += decoder.decode(value, { stream: true });
        
        // Split on double newline (SSE event boundary)
        const events = buffer.split('\n\n');
        buffer = events.pop() || ''; // Keep incomplete event in buffer
        
        for (const event of events) {
          // Skip empty events and keepalive comments
          const trimmed = event.trim();
          if (!trimmed || trimmed.startsWith(':')) continue;
          
          processEvent(event);
        }
      }
    } catch (e) {
      console.error('Bulk email stream error:', e);
      bulkEmailEventSourceRef.current = null;
      setBulkEmailProgress(null);
    }
  };

  // Listen for broadcast messages from the announcements panel
  useEffect(() => {
    const handleBroadcastOpen = (event: CustomEvent) => {
      const { senderName, content, createdAt } = event.detail;
      
      // Open fullscreen and inject message
      setIsFullScreen(true);
      
      // Create a human-like message from ARIA about the broadcast
      const ariaMessage: Message = {
        id: `broadcast-${Date.now()}`,
        role: 'assistant',
        content: `${senderName} sent you a message:\n\n"${content}"\n\nThis was sent on ${new Date(createdAt).toLocaleString()}. Let me know if you'd like to respond or need any help with this.`,
        timestamp: new Date()
      };
      
      setMessages(prev => [...prev, ariaMessage]);
    };

    const handleEngagementOpen = (event: CustomEvent) => {
      const { engagementId, message } = event.detail;
      
      // Open fullscreen and show ARIA's help message
      setIsFullScreen(true);
      
      const ariaMessage: Message = {
        id: `engagement-${engagementId}-${Date.now()}`,
        role: 'assistant',
        content: message,
        timestamp: new Date()
      };
      
      setMessages(prev => [...prev, ariaMessage]);
    };

    window.addEventListener('aria-open-broadcast', handleBroadcastOpen as EventListener);
    window.addEventListener('aria-open-engagement', handleEngagementOpen as EventListener);
    return () => {
      window.removeEventListener('aria-open-broadcast', handleBroadcastOpen as EventListener);
      window.removeEventListener('aria-open-engagement', handleEngagementOpen as EventListener);
    };
  }, []);

  useEffect(() => {
    const fetchApprovalsAndAlerts = async () => {
      if (!user) return;
      
      try {
        if (isManager) {
          const approvalsResponse = await apiRequest('/api/aria360/approvals', {
            method: 'GET',
          });
          setPendingApprovals(approvalsResponse || []);
        }

        const alertsResponse = await apiRequest('/api/aria360/alerts', {
          method: 'GET',
        });
        setAlerts(alertsResponse || []);
      } catch (error) {
        console.log('Could not fetch ARIA notifications');
      }
    };

    fetchApprovalsAndAlerts();
    const interval = setInterval(fetchApprovalsAndAlerts, 30000);
    return () => clearInterval(interval);
  }, [user, isManager]);

  const handleProcessApproval = async (approvalId: string, decision: 'approved' | 'rejected' | 'deferred', notes?: string) => {
    setProcessingApproval(approvalId);
    try {
      await apiRequest(`/api/aria360/approvals/${approvalId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision, notes })
      });

      setPendingApprovals(prev => prev.filter(a => a.id !== approvalId));
      toast.success(`Request ${decision === 'approved' ? 'approved' : decision === 'rejected' ? 'rejected' : 'deferred'} successfully`);

      const decisionMessage: Message = {
        id: Date.now().toString(),
        role: 'assistant',
        content: `Manager decision recorded: Request has been ${decision}. ${notes ? `Notes: ${notes}` : ''}`,
        timestamp: new Date()
      };
      setMessages(prev => [...prev, decisionMessage]);
    } catch (error: any) {
      toast.error(error.message || 'Failed to process approval');
    } finally {
      setProcessingApproval(null);
    }
  };

  const handleActOnAlert = async (alertId: string, action: 'accept' | 'reject' | 'snooze') => {
    try {
      await apiRequest(`/api/aria360/alerts/${alertId}/act`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action })
      });

      setAlerts(prev => prev.filter(a => a.id !== alertId));
      toast.success(`Alert ${action === 'accept' ? 'accepted' : action === 'reject' ? 'dismissed' : 'snoozed'}`);
    } catch (error: any) {
      toast.error(error.message || 'Failed to process alert');
    }
  };

  const handleSubmit = async (customMessage?: string) => {
    const messageToSend = customMessage || input.trim();
    if (!messageToSend) return;

    // Check if user has Pro access for ARIA
    if (!isPro) {
      const proMessage: Message = {
        id: Date.now().toString(),
        role: 'assistant',
        content: 'Amani Virtual Manager is a Pro feature. Please upgrade your subscription to Pro, Business, or Enterprise to unlock full AI-powered assistance including task management, intelligent insights, and automated recommendations.',
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, { 
        id: (Date.now() - 1).toString(), 
        role: 'user', 
        content: messageToSend, 
        timestamp: new Date() 
      }, proMessage]);
      setInput('');
      if (!isFullScreen) setIsFullScreen(true);
      toast.error('Amani is a Pro feature. Please upgrade to continue.');
      return;
    }

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: messageToSend,
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    
    if (!isFullScreen) {
      setIsFullScreen(true);
    }
    
    setIsLoading(true);

    if (onSendMessage) {
      onSendMessage(messageToSend);
    }

    // Detect if this is a bulk email request and pre-subscribe to SSE
    const isBulkEmailRequest = /\b(send|email).*(all|every|prospects|leads|clients|one after|craft and send)\b/i.test(messageToSend) ||
      /\b(all|every).*(prospects|leads|clients|email)\b/i.test(messageToSend) ||
      /\bone after.*(other|another)\b/i.test(messageToSend);
    
    if (isBulkEmailRequest && isManager) {
      // Subscribe to SSE for progress updates (uses user ID for matching)
      subscribeToBulkEmailProgress();
    }

    try {
      const userTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const response = await apiRequest('/api/aria360/command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: messageToSend,
          timezone: userTimezone,
          conversationHistory: messages.map(msg => ({
            role: msg.role === 'user' ? 'user' : 'assistant',
            content: msg.content
          }))
        }),
      });

      const parseVisualElements = (data: any): VisualElement[] | undefined => {
        if (data.visualElements) return data.visualElements;
        if (data.visualData) {
          if (Array.isArray(data.visualData)) {
            return data.visualData.map((item: any) => ({
              type: item.type,
              content: item.content || item
            }));
          }
          if (data.visualData.charts) {
            return data.visualData.charts.map((chart: any) => ({
              type: 'chart' as const,
              content: chart
            }));
          }
        }
        return undefined;
      };

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: response.message || response.response || response.text || "I'm here to help! How can I assist you today?",
        timestamp: new Date(),
        visualElements: parseVisualElements(response),
      };

      setMessages(prev => [...prev, assistantMessage]);

      if (response.executed && response.entityCreated) {
        toast.success(`${response.entityCreated.type} created successfully!`);
      }
    } catch (error) {
      try {
        const fallbackResponse = await apiRequest('/api/aria360/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: messageToSend,
            conversationHistory: messages.map(msg => ({
              role: msg.role === 'user' ? 'user' : 'assistant',
              content: msg.content
            }))
          }),
        });

        const assistantMessage: Message = {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: fallbackResponse.response || "I'm here to help! How can I assist you today?",
          timestamp: new Date(),
          visualElements: fallbackResponse.visualElements || undefined,
        };

        setMessages(prev => [...prev, assistantMessage]);
      } catch {
        const errorMessage: Message = {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: "I'm currently unavailable. Please try again in a moment.",
          timestamp: new Date(),
        };
        setMessages(prev => [...prev, errorMessage]);
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (pendingInitialCommand && !isLoading) {
      handleSubmit(pendingInitialCommand);
      setPendingInitialCommand(null);
    }
  }, [pendingInitialCommand]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    e.target.style.height = 'auto';
    e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px';
  };

  const isMobileDevice = window.innerWidth < 768;
  
  const closeFullScreen = () => {
    if (defaultExpanded && isMobileDevice) {
      navigate('/crm');
      return;
    }
    setIsFullScreen(false);
  };

  const handleReportSubmit = async () => {
    if (!problemDetails.category) {
      toast.error('Please select a category');
      return;
    }
    if (!problemDetails.description) {
      toast.error('Please provide a description');
      return;
    }
    if (!problemDetails.shareWith) {
      toast.error('Please select who to share with');
      return;
    }

    try {
      const response = await apiRequest('/api/anonymous-reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: problemDetails.category,
          shareWith: problemDetails.shareWith,
          description: problemDetails.description
        })
      });

      const confirmMessage: Message = {
        id: Date.now().toString(),
        role: 'assistant',
        content: `✅ **Report submitted successfully!** Your report has been logged with ID: **${response.reportId || 'N/A'}**\n\nThank you for bringing this to our attention. The appropriate team has been notified and will review your concern.${problemDetails.anonymousMode ? ' Your identity will remain anonymous.' : ' If marked as non-anonymous, someone may reach out to you directly.'}`,
        timestamp: new Date(),
      };

      setMessages(prev => [...prev, confirmMessage]);
      setShowReportForm(false);
      setProblemDetails({
        category: '',
        shareWith: '',
        anonymousMode: true,
        urgency: 'medium',
        description: ''
      });
      
      if (!isFullScreen) setIsFullScreen(true);
      toast.success('Report submitted successfully!');
    } catch (error: any) {
      toast.error(error.message || 'Failed to submit report');
    }
  };

  const handleExecuteTask = async (taskType: string) => {
    if (!isFullScreen) {
      setIsFullScreen(true);
    }

    const taskMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: taskType === 'CREATE_USER' 
        ? "I want to create new users in the system"
        : "I want to assign tasks to team members",
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, taskMessage]);
    setIsLoading(true);

    try {
      const response = await apiRequest('/api/ai-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: `Execute ${taskType} task`,
          conversationHistory: messages.map(msg => ({
            role: msg.role === 'user' ? 'user' : 'assistant',
            content: msg.content
          })),
          executeTaskType: taskType
        }),
      });

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: response.response || (taskType === 'CREATE_USER' 
          ? "I can help you create new users. Please provide the following information for each user:\n\n• Full Name\n• Email Address\n• Job Title\n• Role (Employee, Coordinator, etc.)\n\nYou can list multiple users at once, and I'll create them for you."
          : "I can help you assign tasks. Please tell me:\n\n• Task description\n• Who should it be assigned to?\n• Priority level\n• Due date\n\nI'll handle the rest!"),
        timestamp: new Date(),
      };

      setMessages(prev => [...prev, assistantMessage]);
    } catch (error: any) {
      toast.error(error.message || 'Failed to execute task');
    } finally {
      setIsLoading(false);
    }
  };

  const handleViewComplaints = () => {
    setShowActionsMenu(false);
    setIsFullScreen(false); // Minimize ARIA so All Complaints page is visible
    // Navigate directly to the All Complaints page
    navigate('/all-complaints');
  };

  const ActionButtons = () => (
    <div className="flex flex-wrap gap-2 justify-center">
      {isManager && pendingApprovals.length > 0 && (
        <button
          onClick={() => { setShowActionsMenu(false); setShowApprovalsPanel(true); }}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm
            text-zinc-500 dark:text-zinc-400 
            hover:bg-[var(--theme-bg-hover)] hover:text-[var(--theme-text-primary)] relative transition-colors"
          data-testid="button-approvals"
        >
          <ShieldCheck size={14} className="opacity-70" />
          Approvals
          <span className="bg-violet-500 text-white text-[10px] font-medium rounded-full w-4 h-4 flex items-center justify-center">
            {pendingApprovals.length}
          </span>
        </button>
      )}

      {alerts.length > 0 && (
        <button
          onClick={() => { setShowActionsMenu(false); setShowAlertsPanel(true); }}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm
            text-zinc-500 dark:text-zinc-400 
            hover:bg-[var(--theme-bg-hover)] hover:text-[var(--theme-text-primary)] relative transition-colors"
          data-testid="button-alerts"
        >
          <Bell size={14} className="opacity-70" />
          Alerts
          <span className="bg-amber-500 text-white text-[10px] font-medium rounded-full w-4 h-4 flex items-center justify-center">
            {alerts.length}
          </span>
        </button>
      )}

      {user?.role !== 'Admin' && (
        <button
          onClick={() => { setShowActionsMenu(false); setShowReportForm(true); }}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm
            text-zinc-500 dark:text-zinc-400 
            hover:bg-[var(--theme-bg-hover)] hover:text-[var(--theme-text-primary)] transition-colors"
          data-testid="button-submit-complaint"
        >
          <AlertTriangle size={14} className="opacity-70" />
          Submit Complaint
        </button>
      )}
      
      {isManager && (
        <button
          onClick={handleViewComplaints}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm
            text-zinc-500 dark:text-zinc-400 
            hover:bg-[var(--theme-bg-hover)] hover:text-[var(--theme-text-primary)] transition-colors"
          data-testid="button-view-complaints"
        >
          <FileText size={14} className="opacity-70" />
          View Complaints
        </button>
      )}
    </div>
  );

  const ApprovalsPanel = () => {
    if (!showApprovalsPanel) return null;
    
    return (
      <div className="fixed inset-0 bg-black/50 flex justify-center z-[110] py-8 px-4 overflow-y-auto">
        <div className="bg-[var(--theme-card-hover)] rounded-xl p-6 w-full max-w-xl h-fit border border-[var(--theme-border)]">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2">
              <ShieldCheck className="text-purple-500" size={20} />
              <h3 className="text-lg font-semibold text-[var(--theme-text-primary)]">Pending Approvals</h3>
              <span className="bg-purple-100 dark:bg-purple-900/30 text-purple-400 text-xs px-2 py-0.5 rounded-full">
                {pendingApprovals.length}
              </span>
            </div>
            <button
              onClick={() => setShowApprovalsPanel(false)}
              className="p-2 hover:bg-[var(--theme-bg-hover)] rounded-lg"
            >
              <X size={18} className="text-gray-500" />
            </button>
          </div>

          {pendingApprovals.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <ShieldCheck size={40} className="mx-auto mb-3 opacity-30" />
              <p>No pending approvals</p>
            </div>
          ) : (
            <div className="space-y-4 max-h-96 overflow-y-auto">
              {pendingApprovals.map((approval) => (
                <div 
                  key={approval.id} 
                  className="p-4 rounded-lg bg-[var(--theme-card-hover)] border border-[var(--theme-border)]"
                >
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <h4 className="font-medium text-[var(--theme-text-primary)]">{approval.title}</h4>
                      <span className={`text-xs px-2 py-0.5 rounded-full inline-block mt-1 ${
                        approval.urgency === 'critical' ? 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400' :
                        approval.urgency === 'high' ? 'bg-orange-100 text-orange-600 dark:bg-orange-900/30 dark:text-orange-400' :
                        'bg-gray-800 text-gray-600 dark:bg-[var(--theme-card-hover)] dark:text-[var(--theme-text-muted)]'
                      }`}>
                        {approval.requestType}
                      </span>
                    </div>
                    <span className="text-xs text-gray-500">
                      {new Date(approval.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  
                  <p className="text-sm text-[var(--theme-text-muted)] mb-3">{approval.description}</p>
                  
                  {approval.ariaReasoning && (
                    <div className="text-xs bg-purple-900/20 text-purple-700 dark:text-purple-300 p-2 rounded mb-3">
                      <strong>Amani's Reasoning:</strong> {approval.ariaReasoning}
                    </div>
                  )}

                  <div className="flex gap-2">
                    <button
                      onClick={() => handleProcessApproval(approval.id, 'approved')}
                      disabled={processingApproval === approval.id}
                      className="flex-1 flex items-center justify-center gap-1 px-3 py-2 bg-green-500 hover:bg-green-600 text-white rounded-lg text-sm disabled:opacity-50"
                    >
                      {processingApproval === approval.id ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <CheckCircle size={14} />
                      )}
                      Approve
                    </button>
                    <button
                      onClick={() => handleProcessApproval(approval.id, 'rejected')}
                      disabled={processingApproval === approval.id}
                      className="flex-1 flex items-center justify-center gap-1 px-3 py-2 bg-red-500 hover:bg-red-600 text-white rounded-lg text-sm disabled:opacity-50"
                    >
                      <XCircle size={14} />
                      Reject
                    </button>
                    <button
                      onClick={() => handleProcessApproval(approval.id, 'deferred')}
                      disabled={processingApproval === approval.id}
                      className="px-3 py-2 bg-[var(--theme-bg-hover)] hover:bg-[var(--theme-bg-hover)] text-[var(--theme-text-secondary)] rounded-lg text-sm disabled:opacity-50"
                    >
                      <Pause size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  const AlertsPanel = () => {
    if (!showAlertsPanel) return null;
    
    return (
      <div className="fixed inset-0 bg-black/50 flex justify-center z-[110] py-8 px-4 overflow-y-auto">
        <div className="bg-[var(--theme-card-hover)] rounded-xl p-6 w-full max-w-xl h-fit border border-[var(--theme-border)]">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2">
              <Bell className="text-amber-500" size={20} />
              <h3 className="text-lg font-semibold text-[var(--theme-text-primary)]">Amani Alerts</h3>
              <span className="bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 text-xs px-2 py-0.5 rounded-full">
                {alerts.length}
              </span>
            </div>
            <button
              onClick={() => setShowAlertsPanel(false)}
              className="p-2 hover:bg-[var(--theme-bg-hover)] rounded-lg"
            >
              <X size={18} className="text-gray-500" />
            </button>
          </div>

          {alerts.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <Bell size={40} className="mx-auto mb-3 opacity-30" />
              <p>No alerts right now</p>
            </div>
          ) : (
            <div className="space-y-4 max-h-96 overflow-y-auto">
              {alerts.map((alert) => (
                <div 
                  key={alert.id} 
                  className={`p-4 rounded-lg border ${
                    alert.severity === 'critical' ? 'bg-red-900/20 border-red-800' :
                    alert.severity === 'warning' ? 'bg-amber-900/20 border-amber-200 dark:border-amber-800' :
                    'bg-blue-900/20 border-blue-800'
                  }`}
                >
                  <div className="flex items-start justify-between mb-2">
                    <h4 className={`font-medium ${
                      alert.severity === 'critical' ? 'text-red-700 dark:text-red-400' :
                      alert.severity === 'warning' ? 'text-amber-700 dark:text-amber-400' :
                      'text-blue-700 dark:text-blue-400'
                    }`}>{alert.title}</h4>
                    <span className="text-xs text-gray-500">
                      {new Date(alert.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  
                  <p className="text-sm text-[var(--theme-text-muted)] mb-3">{alert.message}</p>
                  
                  {alert.suggestedAction && (
                    <div className="text-xs bg-[var(--theme-card-hover)] p-2 rounded mb-3 border border-[var(--theme-border)]">
                      <strong>Suggested Action:</strong> {alert.suggestedAction}
                    </div>
                  )}

                  <div className="flex gap-2">
                    <button
                      onClick={() => handleActOnAlert(alert.id, 'accept')}
                      className="flex-1 flex items-center justify-center gap-1 px-3 py-2 bg-green-500 hover:bg-green-600 text-white rounded-lg text-sm"
                    >
                      <CheckCircle size={14} />
                      {alert.requiresApproval ? 'Request Approval' : 'Accept'}
                    </button>
                    <button
                      onClick={() => handleActOnAlert(alert.id, 'reject')}
                      className="px-3 py-2 bg-[var(--theme-bg-hover)] hover:bg-[var(--theme-bg-hover)] text-[var(--theme-text-secondary)] rounded-lg text-sm"
                    >
                      Dismiss
                    </button>
                    <button
                      onClick={() => handleActOnAlert(alert.id, 'snooze')}
                      className="px-3 py-2 bg-[var(--theme-bg-hover)] hover:bg-[var(--theme-bg-hover)] text-[var(--theme-text-secondary)] rounded-lg text-sm"
                    >
                      <Clock size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  const isGroupLevel = ['Admin', 'Organization Owner', 'HR Manager'].includes(user?.role || '');

  const reportModalContent = showReportForm ? createPortal(
    <div className="fixed inset-0 flex items-center justify-center z-[99999] px-4" style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}>
      <div className="rounded-xl p-6 w-full max-w-md shadow-2xl" style={{ backgroundColor: 'var(--theme-bg-secondary)', border: '1px solid var(--theme-border)' }}>
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-lg font-semibold" style={{ color: 'var(--theme-text-primary)' }}>Submit Report</h3>
          <button
            onClick={() => setShowReportForm(false)}
            className="p-2 rounded-lg transition-colors hover:bg-[var(--theme-bg-hover)]"
          >
            <X size={18} style={{ color: 'var(--theme-text-muted)' }} />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1" style={{ color: 'var(--theme-text-secondary)' }}>Category *</label>
            <select
              value={problemDetails.category}
              onChange={(e) => setProblemDetails(prev => ({ ...prev, category: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg text-sm focus:ring-2 focus:ring-purple-500 focus:border-transparent"
              style={{ backgroundColor: 'var(--theme-bg-tertiary)', border: '1px solid var(--theme-border)', color: 'var(--theme-text-primary)' }}
            >
              <option value="">Choose a category...</option>
              <option value="skills">🧠 Skills & Training</option>
              <option value="workload">📋 Work & Tasks</option>
              <option value="bullying">🚫 Bullying & Harassment</option>
              <option value="salary">💰 Salary & Benefits</option>
              <option value="culture">👥 Work Culture</option>
              <option value="time">⏰ Time Management</option>
              <option value="leadership">👔 Leadership Issues</option>
              <option value="other">📝 Other Concerns</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1" style={{ color: 'var(--theme-text-secondary)' }}>Description *</label>
            <textarea
              value={problemDetails.description}
              onChange={(e) => setProblemDetails(prev => ({ ...prev, description: e.target.value }))}
              rows={4}
              className="w-full px-3 py-2 rounded-lg text-sm focus:ring-2 focus:ring-purple-500 resize-none"
              style={{ backgroundColor: 'var(--theme-bg-tertiary)', border: '1px solid var(--theme-border)', color: 'var(--theme-text-primary)' }}
              placeholder="Describe the issue in detail..."
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1" style={{ color: 'var(--theme-text-secondary)' }}>Urgency</label>
            <select
              value={problemDetails.urgency}
              onChange={(e) => setProblemDetails(prev => ({ ...prev, urgency: e.target.value as any }))}
              className="w-full px-3 py-2 rounded-lg text-sm"
              style={{ backgroundColor: 'var(--theme-bg-tertiary)', border: '1px solid var(--theme-border)', color: 'var(--theme-text-primary)' }}
            >
              <option value="low">Low - Can wait</option>
              <option value="medium">Medium - Address soon</option>
              <option value="high">High - Within days</option>
              <option value="critical">Critical - Immediate</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1" style={{ color: 'var(--theme-text-secondary)' }}>Share With</label>
            <select
              value={problemDetails.shareWith}
              onChange={(e) => setProblemDetails(prev => ({ ...prev, shareWith: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg text-sm"
              style={{ backgroundColor: 'var(--theme-bg-tertiary)', border: '1px solid var(--theme-border)', color: 'var(--theme-text-primary)' }}
            >
              <option value="">Choose recipient...</option>
              <option value="admin">🏢 Company Admin</option>
              {!isGroupLevel && (
                <option value="branch_manager">🏛️ Branch Manager</option>
              )}
            </select>
          </div>

          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              id="ariaAnonymousMode"
              checked={problemDetails.anonymousMode}
              onChange={(e) => setProblemDetails(prev => ({ ...prev, anonymousMode: e.target.checked }))}
              className="h-4 w-4 text-purple-600 focus:ring-purple-500 border-gray-300 rounded"
            />
            <label htmlFor="ariaAnonymousMode" className="text-sm" style={{ color: 'var(--theme-text-secondary)' }}>
              Submit anonymously
            </label>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              onClick={() => setShowReportForm(false)}
              className="flex-1 px-4 py-2 rounded-lg text-sm font-medium transition-colors"
              style={{ backgroundColor: 'var(--theme-bg-tertiary)', color: 'var(--theme-text-secondary)', border: '1px solid var(--theme-border)' }}
            >
              Cancel
            </button>
            <button
              onClick={handleReportSubmit}
              className="flex-1 px-4 py-2 rounded-lg bg-purple-600 text-white hover:bg-purple-700 text-sm font-medium transition-colors"
            >
              Submit
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  ) : null;

  if (isFullScreen) {
    const fullScreenContent = (
      <>
        <div className="fixed z-[99990] flex flex-col" style={{ backgroundColor: 'var(--theme-bg-secondary)', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%', overflow: 'hidden' }}>
          <div className="h-12 md:h-14 flex items-center justify-between px-4 md:px-6 flex-shrink-0" style={{ borderBottom: '1px solid var(--theme-border)' }}>
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 md:w-8 md:h-8 rounded-full flex items-center justify-center" style={{ backgroundColor: 'var(--theme-accent)' }}>
                <span className="text-xs md:text-sm font-bold" style={{ color: 'var(--theme-accent-on)' }}>J</span>
              </div>
              <div>
                <h2 className="text-sm font-semibold leading-tight" style={{ color: 'var(--theme-text-primary)' }}>Amani</h2>
                <p className="text-[10px] md:text-xs leading-tight" style={{ color: 'var(--theme-text-muted)' }}>AI Assistant</p>
              </div>
            </div>
            <div className="flex items-center gap-1 md:gap-2">
              <button
                onClick={() => setShowActionsMenu(!showActionsMenu)}
                className="px-2.5 md:px-3 py-1.5 rounded-full text-xs font-medium transition-colors"
                style={{ backgroundColor: 'var(--theme-accent)', color: 'var(--theme-accent-on)' }}
                onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--theme-accent-hover)')}
                onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'var(--theme-accent)')}
                data-testid="button-aria-actions"
              >
                Actions
              </button>
              {!isMobileDevice && (
                <>
                  <button
                    onClick={closeFullScreen}
                    className="p-2 rounded-full transition-colors hover:bg-[var(--theme-bg-hover)]"
                    style={{ color: 'var(--theme-text-muted)' }}
                    data-testid="button-minimize-aria"
                  >
                    <Minimize2 size={18} />
                  </button>
                  <button
                    onClick={() => {
                      if (messages.length > 0) {
                        setShowEndChatConfirm(true);
                      } else {
                        setMessages([]);
                        closeFullScreen();
                      }
                    }}
                    className="p-2 rounded-full transition-colors hover:bg-[var(--theme-bg-hover)]"
                    style={{ color: 'var(--theme-text-muted)' }}
                    data-testid="button-close-aria"
                  >
                    <X size={18} />
                  </button>
                </>
              )}
            </div>
          </div>

          {showActionsMenu && (
            <div className="px-6 py-3" style={{ borderBottom: '1px solid var(--theme-border)', backgroundColor: 'rgba(255,255,255,0.02)' }}>
              <ActionButtons />
            </div>
          )}

          <div ref={scrollContainerRef} className="flex-1 overflow-y-auto" style={{ minHeight: 0, overscrollBehavior: 'contain', WebkitOverflowScrolling: 'touch', backgroundColor: 'var(--theme-bg-secondary)' }}>
            <div className="max-w-3xl mx-auto px-4 md:px-6 py-6 md:py-8" style={{ minHeight: '100%' }}>
              {messages.length === 0 && (
                <div className="flex flex-col items-start md:items-center justify-center min-h-[40vh] md:min-h-[50vh] px-2">
                  {isMobileDevice && user?.name && (
                    <h2 className="text-2xl font-medium mb-1 w-full text-left" style={{ background: 'linear-gradient(90deg, var(--theme-gradient-start), var(--theme-gradient-end))', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                      Hi, {user.name.split(' ')[0]}.
                    </h2>
                  )}
                  <h2 className="text-2xl md:text-4xl font-medium mb-6 md:mb-12 w-full text-left md:text-center" style={{ color: 'var(--theme-text-secondary)' }}>
                    What can I help with?
                  </h2>
                  
                  {/* Suggestion chips - horizontal flow, left-aligned like Gemini */}
                  <div className="flex flex-wrap justify-start items-start gap-2.5 w-full max-w-2xl">
                    {getQuickCommands(isManager).map((cmd) => (
                      <button
                        key={cmd.label}
                        onClick={() => handleSubmit(cmd.command)}
                        className="px-4 py-2.5 rounded-full text-sm font-normal transition-all duration-200 whitespace-nowrap"
                        style={{
                          backgroundColor: 'var(--theme-bg-tertiary)',
                          border: '1px solid var(--theme-border-strong)',
                          color: 'var(--theme-text-secondary)',
                        }}
                        onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.backgroundColor = 'var(--theme-bg-active)'; }}
                        onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.backgroundColor = 'var(--theme-bg-tertiary)'; }}
                      >
                        {cmd.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              
              {messages.map((msg) => (
                <div 
                  key={msg.id} 
                  className={`flex mb-6 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div className={`flex items-start gap-3 max-w-[85%] ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                    {msg.role === 'assistant' && (
                      <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: 'var(--theme-accent)' }}>
                        <span className="text-xs font-bold" style={{ color: 'var(--theme-accent-on)' }}>J</span>
                      </div>
                    )}
                    <div className="flex flex-col gap-3">
                      <div 
                        className={`px-4 py-3 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
                          msg.role === 'user' 
                            ? 'text-[var(--theme-text-primary)]'
                            : 'text-[var(--theme-text-primary)]'
                        }`}
                        style={{
                          backgroundColor: msg.role === 'user' ? 'var(--theme-accent)' : 'var(--theme-card-hover)',
                          color: msg.role === 'user' ? 'var(--theme-accent-on)' : 'var(--theme-text-primary)',
                          border: msg.role === 'user' ? 'none' : '1px solid var(--theme-border)',
                        }}
                      >
                        {msg.content}
                      </div>
                      {msg.visualElements && msg.visualElements.length > 0 && (
                        <div className="space-y-3 w-full">
                          {msg.visualElements.map((element, idx) => (
                            <VisualElementRenderer key={idx} element={element} />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
              
              {isLoading && (
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: 'var(--theme-accent)' }}>
                    <span className="text-xs font-bold" style={{ color: 'var(--theme-accent-on)' }}>J</span>
                  </div>
                  <div className="px-4 py-3 rounded-2xl overflow-hidden relative min-w-[280px]" style={{ backgroundColor: 'var(--theme-card-hover)', border: '1px solid var(--theme-border)' }}>
                    <div 
                      className="absolute inset-0 -translate-x-full animate-[shimmer_2s_infinite]"
                      style={{
                        background: 'linear-gradient(90deg, transparent, rgba(138, 180, 248, 0.1), transparent)',
                        animation: 'shimmer 2s infinite',
                      }}
                    />
                    {bulkEmailProgress?.isActive ? (
                      <>
                        <div className="flex items-center gap-3 relative z-10">
                          <span className="text-base">
                            {bulkEmailProgress.step === 'reading_profile' && '👤'}
                            {bulkEmailProgress.step === 'viewing_conversation' && '💬'}
                            {bulkEmailProgress.step === 'checking_workboard' && '📋'}
                            {bulkEmailProgress.step === 'understanding_stage' && '🎯'}
                            {bulkEmailProgress.step === 'crafting_email' && '✍️'}
                            {bulkEmailProgress.step === 'sending' && '📤'}
                            {bulkEmailProgress.step === 'sent' && '✅'}
                            {bulkEmailProgress.step === 'failed' && '❌'}
                            {bulkEmailProgress.step === 'waiting' && '⏳'}
                            {bulkEmailProgress.step === 'starting' && '🚀'}
                            {bulkEmailProgress.step === 'completed' && '🎉'}
                          </span>
                          <div className="flex flex-col gap-0.5">
                            <span className="text-sm text-[var(--theme-text-secondary)] transition-all duration-300">
                              {bulkEmailProgress.stepMessage}
                            </span>
                            {bulkEmailProgress.totalLeads > 0 && bulkEmailProgress.leadIndex > 0 && (
                              <span className="text-xs text-gray-500">
                                Lead {bulkEmailProgress.leadIndex} of {bulkEmailProgress.totalLeads}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="mt-2 flex gap-1 relative z-10">
                          {Array.from({ length: bulkEmailProgress.totalLeads || 1 }).map((_, idx) => (
                            <div 
                              key={idx}
                              className={`h-1 flex-1 rounded-full transition-all duration-300 ${
                                idx < bulkEmailProgress.leadIndex 
                                  ? 'bg-green-500' 
                                  : idx === bulkEmailProgress.leadIndex - 1 
                                    ? 'bg-purple-500 animate-pulse' 
                                    : 'bg-white/10'
                              }`}
                            />
                          ))}
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="flex items-center gap-3 relative z-10">
                          <span className="text-base">{LOADING_STAGES[loadingStage].icon}</span>
                          <span className="text-sm text-[var(--theme-text-secondary)] transition-all duration-300">
                            {LOADING_STAGES[loadingStage].text}
                          </span>
                        </div>
                        <div className="mt-2 flex gap-1 relative z-10">
                          {LOADING_STAGES.map((_, idx) => (
                            <div 
                              key={idx}
                              className={`h-0.5 flex-1 rounded-full transition-all duration-300 ${
                                idx <= loadingStage ? 'bg-[#8ab4f8]' : 'bg-white/10'
                              }`}
                            />
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          </div>

          <div className="flex-shrink-0 px-4 md:px-6 pt-3 pb-3" style={{ borderTop: '1px solid var(--theme-border)', backgroundColor: 'var(--theme-bg-secondary)', paddingBottom: 'calc(12px + env(safe-area-inset-bottom, 0px))' }}>
            <div className="max-w-3xl mx-auto">
              <div className="flex items-end gap-3 rounded-2xl md:rounded-3xl px-4 py-3" style={{ backgroundColor: 'var(--theme-bg-tertiary)', border: '1px solid var(--theme-border-strong)' }}>
                <textarea
                  ref={fullscreenTextareaRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Ask Amani anything..."
                  className="flex-1 text-base resize-none min-h-[48px] md:min-h-[24px] max-h-[150px] bg-transparent outline-none border-none focus:ring-0 focus:outline-none font-normal placeholder:text-[var(--theme-text-muted)]"
                  style={{ color: 'var(--theme-text-primary)', caretColor: 'var(--theme-text-primary)', background: 'transparent' }}
                  rows={2}
                  data-testid="input-aria-fullscreen"
                />
                <button
                  onClick={() => handleSubmit()}
                  disabled={!input.trim() || isLoading}
                  className="flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center transition-all duration-200 mb-0.5"
                  style={{
                    backgroundColor: input.trim() ? 'var(--theme-accent)' : 'var(--theme-border)',
                  }}
                  data-testid="button-send-aria"
                >
                  {isLoading ? (
                    <Loader2 size={18} className="animate-spin" style={{ color: input.trim() ? 'var(--theme-accent-on)' : 'var(--theme-text-muted)' }} />
                  ) : (
                    <SendHorizontal size={18} style={{ color: input.trim() ? 'var(--theme-accent-on)' : 'var(--theme-text-muted)' }} />
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
        
        {reportModalContent}
        <ApprovalsPanel />
        <AlertsPanel />
        
        {showEndChatConfirm && (
          <div className="fixed inset-0 z-[99999] flex items-center justify-center" style={{ backgroundColor: 'var(--theme-overlay)' }}>
            <div className="rounded-2xl p-6 max-w-sm w-full mx-4 shadow-2xl" style={{ backgroundColor: 'var(--theme-bg-secondary)', border: '1px solid var(--theme-border-strong)' }}>
              <div className="flex items-center gap-3 mb-4">
                <div className="p-2 rounded-full" style={{ backgroundColor: 'rgba(138,180,248,0.15)' }}>
                  <Bot size={20} style={{ color: 'var(--theme-accent)' }} />
                </div>
                <h3 className="text-lg font-semibold" style={{ color: 'var(--theme-text-primary)' }}>End Chat</h3>
              </div>
              <p className="mb-6 text-sm" style={{ color: 'var(--theme-text-muted)' }}>
                Are you sure you want to end your chat with Amani? Your conversation history will be cleared.
              </p>
              <div className="flex gap-3 justify-end">
                <button
                  onClick={() => setShowEndChatConfirm(false)}
                  className="px-4 py-2 rounded-lg text-sm font-medium transition-colors hover:bg-[var(--theme-bg-hover)]"
                  style={{ color: 'var(--theme-text-primary)', border: '1px solid var(--theme-border-strong)' }}
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    setShowEndChatConfirm(false);
                    setMessages([]);
                    closeFullScreen();
                  }}
                  className="px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                  style={{ backgroundColor: 'var(--theme-accent)', color: 'var(--theme-accent-on)' }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--theme-accent-hover)')}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'var(--theme-accent)')}
                >
                  End Chat
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
    return createPortal(fullScreenContent, document.body) as React.ReactElement;
  }

  return (
    <>
      <div className="aria-input-section w-full relative">
        <div className="relative w-full">
          <div
            className="flex flex-col rounded-[28px] overflow-hidden"
            style={{
              backgroundColor: 'var(--theme-bg-tertiary)',
              border: '1px solid var(--theme-border)',
              boxShadow: 'var(--theme-shadow)',
            }}
          >
            <div className="flex items-start gap-3 px-5 pt-4 pb-2">
              <textarea
                ref={textareaRef}
                value={input}
                onChange={handleTextareaChange}
                onKeyDown={handleKeyDown}
                placeholder="Enter a prompt for Amani"
                className="flex-1 text-base resize-none min-h-[24px] max-h-[120px] bg-transparent outline-none focus:ring-0 focus:outline-none font-normal placeholder:text-[var(--theme-text-muted)]"
                style={{ color: 'var(--theme-text-primary)', caretColor: 'var(--theme-text-primary)', lineHeight: '1.5' }}
                rows={1}
                data-testid="input-aria-main"
              />
              <button
                onClick={() => setIsFullScreen(true)}
                className="flex-shrink-0 w-9 h-9 rounded-full flex items-center justify-center transition-all duration-200 hover:bg-[var(--theme-bg-active)]"
                style={{ color: 'var(--theme-text-secondary)' }}
                data-testid="button-expand-aria"
              >
                <Maximize2 size={18} />
              </button>
            </div>
            <div className="flex items-center justify-end px-3 pb-3 pt-0.5">
              <button
                onClick={() => handleSubmit()}
                disabled={!input.trim() || isLoading}
                className="flex-shrink-0 w-9 h-9 rounded-full flex items-center justify-center transition-all duration-200"
                style={{
                  backgroundColor: input.trim() ? 'var(--theme-accent)' : 'var(--theme-border-subtle)',
                }}
                data-testid="button-send-aria-main"
              >
                {isLoading ? (
                  <Loader2 size={18} className="animate-spin" style={{ color: input.trim() ? 'var(--theme-accent-on)' : 'var(--theme-text-muted)' }} />
                ) : (
                  <SendHorizontal size={18} style={{ color: input.trim() ? 'var(--theme-accent-on)' : 'var(--theme-text-muted)' }} />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
      
      {reportModalContent}
      <ApprovalsPanel />
      <AlertsPanel />
    </>
  );
};

export default AriaInput;
