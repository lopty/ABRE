import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useApiOptimized as useApi } from '../hooks/useApiOptimized';
import { Link, useNavigate } from 'react-router-dom';
import { 
  ChevronRight, Gamepad2, 
  Users, Video,
  CheckSquare, ShoppingBag, Wrench,
  Sparkles, Heart, TrendingUp, Target,
  X, Calendar, User, Flag, Clock,
  Mail, CalendarDays, Megaphone, Puzzle, ExternalLink,
  Plus, Maximize2, Minimize2, MessageSquare,
  SendHorizontal
} from 'lucide-react';
import { AriaInput } from '@/components/Layout/AriaInput';
import MemoryGame from '@/components/games/MemoryGame';
import TypingTest from '@/components/games/TypingTest';
import PuzzleGame from '@/components/games/PuzzleGame';
import QuizGame from '@/components/games/QuizGame';

interface Task {
  id: string;
  title: string;
  status: string;
  priority: string;
  dueDate: string;
  assigneeId?: string;
  assignee?: { name: string };
}

interface User {
  id: number;
  name: string;
  role: string;
}

interface Meeting {
  id: string;
  title: string;
  startTime: string;
  endTime: string;
  type: string;
  description?: string;
  location?: string;
  status?: string;
}

interface CRMClient {
  id: string;
  name: string;
  company?: string;
  status: string;
  revenue?: string;
  value?: string;
}

type TabType = 'home' | 'tasks' | 'leads' | 'meetings' | 'addons' | 'games' | 'workspaces' | 'announcements';

interface Broadcast {
  id: string;
  content: string;
  read: boolean;
  senderName?: string;
  createdAt: string;
}

interface IntegrationStatus {
  provider: string;
  isConnected: boolean;
  accountEmail?: string;
  accountName?: string;
}

const WORKSPACE_INTEGRATIONS = [
  { id: 'google-calendar', name: 'Google Calendar', icon: CalendarDays, color: '#4285F4', description: 'Sync your Google Calendar', isOAuth: true },
  { id: 'outlook', name: 'Microsoft Outlook', icon: Mail, color: '#0078D4', description: 'Connect Outlook email & calendar', isOAuth: true },
  { id: 'asana', name: 'Asana', icon: CheckSquare, color: '#F06A6A', description: 'Sync tasks with Asana', isOAuth: true },
  { id: 'business-email', name: 'Business Email (IMAP)', icon: Mail, color: '#8B5CF6', description: 'Connect your work email via IMAP', settingsPath: '/profile?tab=apps#business-email' },
  { id: 'telegram-bot', name: 'Telegram', icon: MessageSquare, color: '#0088CC', description: 'Get notifications via Telegram', settingsPath: '/profile?tab=apps#telegram' },
];

interface InstalledTool {
  id: string;
  name: string;
  description: string;
  color: string;
  icon: any;
}

const AVAILABLE_TOOLS: InstalledTool[] = [
  { id: 'daily-inspiration', name: 'Daily Inspiration', description: 'Motivational quotes & verses', color: '#f59e6b', icon: Sparkles },
  { id: 'pulse-tracker', name: 'Team Mood Tracker', description: 'Monitor team morale', color: '#5bb98b', icon: Heart },
  { id: 'unified-shoutouts', name: 'Shoutouts & Celebrations', description: 'Recognition & celebrations', color: '#eab86c', icon: TrendingUp },
  { id: 'performance-gps', name: 'Performance GPS', description: 'Real-time team progress', color: '#6ba3e8', icon: Target },
];

export default function NewDashboard() {
  const { user, token } = useAuth();
  const navigate = useNavigate();
  const { data: tasks } = useApi<Task[]>('/api/tasks');
  const { data: users } = useApi<User[]>('/api/users');
  const { data: crmClients } = useApi<CRMClient[]>('/api/crm/clients');
  const { data: meetings } = useApi<any[]>('/api/meetings');
  const { data: teamInstallations } = useApi<any[]>('/api/team-addons/installations');
  
  const [installedPersonalTools, setInstalledPersonalTools] = useState<string[]>([]);
  const [connectedIntegrations, setConnectedIntegrations] = useState<IntegrationStatus[]>([]);
  const [broadcasts, setBroadcasts] = useState<Broadcast[]>([]);
  const [isVisible, setIsVisible] = useState(false);
  const [isMobile] = useState(() => window.innerWidth < 768);
  
  const isManager = ['Admin', 'Administrator', 'Branch Manager', 'Organization Owner', 'Coordinator'].includes(user?.role || '');

  useEffect(() => {
    const timer = setTimeout(() => setIsVisible(true), 50);
    return () => clearTimeout(timer);
  }, []);
  
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [selectedLead, setSelectedLead] = useState<(CRMClient & { numericValue: number }) | null>(null);
  const [selectedGame, setSelectedGame] = useState<string | null>(null);
  const [selectedMeeting, setSelectedMeeting] = useState<Meeting | null>(null);

  useEffect(() => {
    try {
      const stored = localStorage.getItem('installedPersonalTools');
      if (stored) {
        setInstalledPersonalTools(JSON.parse(stored));
      }
    } catch {}
  }, []);
  
  useEffect(() => {
    const fetchIntegrations = async () => {
      if (!token) return;
      try {
        const response = await fetch('/api/integrations/status', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (response.ok) {
          const data = await response.json();
          setConnectedIntegrations(data.filter((i: IntegrationStatus) => i.isConnected));
        }
      } catch (err) {
        console.error('Failed to fetch integrations:', err);
      }
    };
    fetchIntegrations();
  }, [token]);
  
  useEffect(() => {
    const fetchBroadcasts = async () => {
      if (!token || isManager) return;
      try {
        const response = await fetch('/api/aria360/broadcasts', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (response.ok) {
          const data = await response.json();
          setBroadcasts(data.filter((b: Broadcast) => !b.read));
        }
      } catch (err) {
        console.error('Failed to fetch broadcasts:', err);
      }
    };
    fetchBroadcasts();
  }, [token, isManager]);

  const installedTeamToolIds = Array.isArray(teamInstallations) 
    ? teamInstallations.map((inst: any) => inst.addonId) 
    : [];
  const allInstalledToolIds = Array.from(new Set([...installedPersonalTools, ...installedTeamToolIds]));
  const installedTools = AVAILABLE_TOOLS.filter(tool => allInstalledToolIds.includes(tool.id));
  
  const safeTasks = Array.isArray(tasks) ? tasks : [];
  const safeUsers = Array.isArray(users) ? users : [];
  const safeCRMClients = Array.isArray(crmClients) ? crmClients : [];
  const safeMeetings = Array.isArray(meetings) ? meetings : [];

  const now = new Date();
  const upcomingMeetings = safeMeetings
    .filter((meeting: any) => {
      const dateField = meeting.startTime || meeting.date || meeting.scheduledDate;
      if (!dateField) return false;
      const meetingDate = new Date(dateField);
      return meetingDate >= now;
    })
    .sort((a: any, b: any) => {
      const dateA = new Date(a.startTime || a.date || a.scheduledDate);
      const dateB = new Date(b.startTime || b.date || b.scheduledDate);
      return dateA.getTime() - dateB.getTime();
    })
    .slice(0, 4);

  const highValueLeads = safeCRMClients
    .map((client: CRMClient) => ({
      ...client,
      numericValue: parseFloat((client.revenue || client.value || '0').replace(/[^0-9.]/g, '')) || 0
    }))
    .sort((a, b) => b.numericValue - a.numericValue)
    .slice(0, 4);

  const myTasks = safeTasks.filter((task) => 
    String(task.assigneeId) === String(user?.id)
  );

  const firstName = user?.name?.split(' ')[0] || user?.role || 'User';

  const formatDueDate = (dateStr: string) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    if (date.toDateString() === today.toDateString()) return 'Today';
    if (date.toDateString() === tomorrow.toDateString()) return 'Tomorrow';
    if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const getPriorityBadge = (priority: string) => {
    switch (priority?.toLowerCase()) {
      case 'high': return { bg: 'bg-rose-100 dark:bg-rose-900/30', text: 'text-rose-600 dark:text-rose-400', label: 'High' };
      case 'medium': return { bg: 'bg-amber-100 dark:bg-amber-900/30', text: 'text-amber-600 dark:text-amber-400', label: 'Medium' };
      case 'low': return { bg: 'bg-emerald-100 dark:bg-emerald-900/30', text: 'text-emerald-600 dark:text-emerald-400', label: 'Low' };
      default: return { bg: 'bg-gray-800', text: 'text-gray-400', label: priority || 'Normal' };
    }
  };

  const getStatusIndicator = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'completed': return { color: 'bg-emerald-400', label: 'Completed' };
      case 'in progress': return { color: 'bg-blue-400', label: 'In Progress' };
      case 'pending': return { color: 'bg-amber-400', label: 'Pending' };
      default: return { color: 'bg-gray-400', label: status || 'Unknown' };
    }
  };

  const getAssigneeName = (task: Task) => {
    if (task.assignee?.name) return task.assignee.name;
    if (task.assigneeId) {
      const assignee = safeUsers.find(u => u.id === Number(task.assigneeId));
      return assignee?.name || 'Unassigned';
    }
    return 'Unassigned';
  };

  const [amaniCommand, setAmaniCommand] = useState<string | null>(null);

  const managerChips = [
    { label: 'Pipeline report', command: 'Generate my CRM pipeline report showing lead stages and conversion rates' },
    { label: 'Bulk outreach', command: 'Send personalized emails to all my cold leads' },
    { label: 'Revenue report', command: 'Generate revenue report for this month with deal values and closed leads' },
    { label: 'Schedule meeting', command: 'Schedule a new meeting' },
    { label: 'Needs attention', command: 'What leads and deals need my attention today? Show stale leads, overdue follow-ups, and expiring deals' },
  ];

  const employeeChips = [
    { label: 'Pipeline report', command: 'Generate my leads pipeline report showing status breakdown' },
    { label: 'Email a lead', command: 'Send a follow-up email to a lead' },
    { label: 'My performance', command: 'Generate my performance report for this month' },
    { label: 'Upcoming meetings', command: 'What are my upcoming meetings this week?' },
  ];

  const chips = isManager ? managerChips : employeeChips;


  if (isMobile) {
    return (
      <div className="min-h-full" style={{ backgroundColor: 'var(--theme-bg-secondary)' }}>
        <AriaInput key="mobile-amani" defaultExpanded={true} />
      </div>
    );
  }

  return (
    <div className="min-h-full flex flex-col items-center px-6 relative" style={{ backgroundColor: 'var(--theme-bg-secondary)' }}>
      <div className={`w-full max-w-[680px] flex flex-col transition-all duration-700 ease-out ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`} style={{ marginTop: '20vh' }}>
        <span className="text-[22px] font-normal mb-2" style={{ color: 'var(--theme-text-secondary)' }}>
          Hi, {firstName}
        </span>

        <h1 className="text-[40px] md:text-[44px] font-normal leading-tight mb-8" style={{ color: 'var(--theme-text-primary)' }}>
          What can Amani help you with?
        </h1>

        <div className="w-full mb-6">
          <AriaInput defaultExpanded={false} initialCommand={amaniCommand} />
        </div>

        <div className="flex items-center gap-3 overflow-x-auto whitespace-nowrap no-scrollbar pr-6">
          {chips.map((chip) => (
            <button
              key={chip.label}
              onClick={() => setAmaniCommand(chip.command + '|' + Date.now())}
              className="flex-shrink-0 rounded-full px-5 py-3 text-sm font-normal transition-all duration-200"
              style={{
                backgroundColor: 'var(--theme-bg-tertiary)',
                border: '1px solid var(--theme-border)',
                color: 'var(--theme-text-secondary)',
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLButtonElement).style.backgroundColor = 'var(--theme-bg-hover)';
                (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--theme-border-strong)';
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLButtonElement).style.backgroundColor = 'var(--theme-bg-tertiary)';
                (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--theme-border)';
              }}
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      {selectedTask && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setSelectedTask(null)}>
          <div 
            className="bg-[#1a1a1a] rounded-xl max-w-lg w-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-4 border-b border-[#2a2a2a]">
              <h3 className="text-lg font-medium text-white">Task Details</h3>
              <button
                onClick={() => setSelectedTask(null)}
                className="p-2 hover:bg-[#2a2a2a] rounded-lg transition-colors"
              >
                <X size={18} className="text-gray-500" />
              </button>
            </div>
            <div className="p-4 space-y-4">
              <div>
                <h4 className="text-xl font-semibold text-white mb-2">{selectedTask.title}</h4>
                <div className="flex flex-wrap gap-2">
                  <span className={`px-2 py-1 rounded text-xs font-bold ${getPriorityBadge(selectedTask.priority).bg} ${getPriorityBadge(selectedTask.priority).text}`}>
                    {getPriorityBadge(selectedTask.priority).label}
                  </span>
                  <span className={`px-2 py-1 rounded text-xs font-bold flex items-center gap-1 bg-[#2a2a2a] text-gray-300`}>
                    <div className={`w-2 h-2 rounded-full ${getStatusIndicator(selectedTask.status).color}`}></div>
                    {getStatusIndicator(selectedTask.status).label}
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="flex items-center gap-2 text-gray-400">
                  <User size={16} />
                  <span>{getAssigneeName(selectedTask)}</span>
                </div>
                <div className="flex items-center gap-2 text-gray-400">
                  <Calendar size={16} />
                  <span>{formatDueDate(selectedTask.dueDate)}</span>
                </div>
              </div>
              <div className="pt-4 border-t border-[#2a2a2a]">
                <Link 
                  to={`/tasks?id=${selectedTask.id}`}
                  className="w-full block text-center px-4 py-2 rounded-lg bg-purple-600 text-white text-sm font-medium hover:bg-purple-700 transition-colors"
                >
                  Open Full Task
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {selectedLead && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setSelectedLead(null)}>
          <div 
            className="bg-[#1a1a1a] rounded-xl max-w-lg w-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-4 border-b border-[#2a2a2a]">
              <h3 className="text-lg font-medium text-white">Lead Details</h3>
              <button
                onClick={() => setSelectedLead(null)}
                className="p-2 hover:bg-[#2a2a2a] rounded-lg transition-colors"
              >
                <X size={18} className="text-gray-500" />
              </button>
            </div>
            <div className="p-4 space-y-4">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-full bg-purple-600 flex items-center justify-center text-white font-bold text-xl">
                  {selectedLead.name?.charAt(0) || 'L'}
                </div>
                <div>
                  <h4 className="text-xl font-semibold text-white">{selectedLead.name}</h4>
                  <p className="text-sm text-gray-400">{selectedLead.company || 'No company'}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="p-3 bg-[#252525] rounded-lg">
                  <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Status</p>
                  <p className="text-sm font-medium text-white">{selectedLead.status}</p>
                </div>
                {selectedLead.numericValue > 0 && (
                  <div className="p-3 bg-[#252525] rounded-lg">
                    <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Value</p>
                    <p className="text-sm font-medium text-green-600 dark:text-green-400">
                      ${selectedLead.numericValue.toLocaleString()}
                    </p>
                  </div>
                )}
              </div>
              <div className="pt-4 border-t border-[#2a2a2a]">
                <Link 
                  to={`/crm?id=${selectedLead.id}`}
                  className="w-full block text-center px-4 py-2 rounded-lg bg-purple-600 text-white text-sm font-medium hover:bg-purple-700 transition-colors"
                >
                  Open Full Lead
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {selectedMeeting && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setSelectedMeeting(null)}>
          <div 
            className="bg-[#1a1a1a] rounded-xl max-w-lg w-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-4 border-b border-[#2a2a2a]">
              <h3 className="text-lg font-medium text-white">Meeting Details</h3>
              <button
                onClick={() => setSelectedMeeting(null)}
                className="p-2 hover:bg-[#2a2a2a] rounded-lg transition-colors"
              >
                <X size={18} className="text-gray-500" />
              </button>
            </div>
            <div className="p-4 space-y-4">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-lg bg-blue-600 flex items-center justify-center">
                  <Video size={20} className="text-white" />
                </div>
                <div>
                  <h4 className="text-xl font-semibold text-white">{selectedMeeting.title}</h4>
                  <span className="text-xs px-2 py-1 rounded-full bg-blue-900/50 text-blue-700 dark:text-blue-300">
                    {selectedMeeting.type || 'Meeting'}
                  </span>
                </div>
              </div>
              <div className="space-y-3">
                <div className="flex items-center gap-3 text-gray-400">
                  <Clock size={16} />
                  <span className="text-sm">
                    {(() => {
                      const dateField = selectedMeeting.startTime || (selectedMeeting as any).date || (selectedMeeting as any).scheduledDate;
                      if (!dateField) return 'No date set';
                      return new Date(dateField).toLocaleString('en-US', {
                        weekday: 'long',
                        month: 'short',
                        day: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit'
                      });
                    })()}
                  </span>
                </div>
                {selectedMeeting.description && (
                  <p className="text-sm text-gray-400">{selectedMeeting.description}</p>
                )}
                {selectedMeeting.location && (
                  <div className="flex items-center gap-3 text-gray-400">
                    <Flag size={16} />
                    <span className="text-sm">{selectedMeeting.location}</span>
                  </div>
                )}
              </div>
              <div className="pt-4 border-t border-[#2a2a2a]">
                <Link 
                  to={`/calendar?meeting=${selectedMeeting.id}`}
                  className="w-full block text-center px-4 py-2 rounded-lg bg-purple-600 text-white text-sm font-medium hover:bg-purple-700 transition-colors"
                >
                  Open in Calendar
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {selectedGame && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4" onClick={() => setSelectedGame(null)}>
          <div className="bg-[#1a1a1a] rounded-xl max-w-4xl w-full max-h-[90vh] overflow-hidden shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 border-b border-[#2a2a2a]">
              <h3 className="text-lg font-medium text-white">
                {selectedGame === 'memory' && 'Memory Master'}
                {selectedGame === 'typing' && 'Speed Typer'}
                {selectedGame === 'puzzle' && 'Logic Puzzle'}
                {selectedGame === 'quiz' && 'Knowledge Quiz'}
              </h3>
              <button
                onClick={() => setSelectedGame(null)}
                className="p-2 hover:bg-[#2a2a2a] rounded-lg transition-colors"
              >
                <X size={18} className="text-gray-500" />
              </button>
            </div>
            <div className="p-4 overflow-auto max-h-[calc(90vh-80px)]">
              {selectedGame === 'memory' && <MemoryGame level={1} onComplete={() => setSelectedGame(null)} />}
              {selectedGame === 'typing' && <TypingTest level={1} onComplete={() => setSelectedGame(null)} />}
              {selectedGame === 'puzzle' && <PuzzleGame level={1} onComplete={() => setSelectedGame(null)} />}
              {selectedGame === 'quiz' && <QuizGame level={1} onComplete={() => setSelectedGame(null)} />}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
