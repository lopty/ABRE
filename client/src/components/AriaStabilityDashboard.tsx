import { useApiOptimized as useApi } from '../hooks/useApiOptimized';
import { useAuth } from '../contexts/AuthContext';
import { 
  MessageSquare,
  Users,
  CheckCircle2,
  Clock,
  BarChart3,
  ArrowUpRight,
  ArrowDownRight,
  Minus
} from 'lucide-react';

interface StabilityStats {
  dailyInterventions: Array<{
    date: string;
    type: string;
    status: string;
    count: number;
  }>;
  summary: {
    total: number;
    completed: number;
    inProgress: number;
    declined: number;
  };
  activeConversations: number;
  collaborations: {
    pending: number;
    accepted: number;
    declined: number;
  };
}

export const AriaStabilityDashboard = () => {
  const { user } = useAuth();
  const isManager = ['Admin', 'Organization Owner', 'Branch Manager', 'Coordinator'].includes(user?.role || '');
  
  const { data: stats, isLoading } = useApi<StabilityStats>('/api/aria360/stability-stats?days=30');

  if (!isManager) {
    return null;
  }

  const getGraphData = () => {
    if (!stats?.dailyInterventions?.length) {
      return [];
    }
    
    const dateMap = new Map<string, number>();
    stats.dailyInterventions.forEach(item => {
      const current = dateMap.get(item.date) || 0;
      dateMap.set(item.date, current + item.count);
    });
    
    return Array.from(dateMap.entries())
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-14);
  };

  const graphData = getGraphData();
  const maxCount = Math.max(...graphData.map(d => d.count), 1);
  
  const totalInterventions = stats?.summary?.total || 0;
  const completedRate = totalInterventions > 0 
    ? Math.round((stats?.summary?.completed || 0) / totalInterventions * 100) 
    : 0;

  return (
    <div className="p-6" data-testid="aria-stability-dashboard">
      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <div className="flex flex-col items-center gap-3">
            <div className="w-8 h-8 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-sm text-[hsl(var(--text-secondary))]">Loading analytics...</p>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-[hsl(var(--surface-raised))] border border-[hsl(var(--border))] rounded-lg p-4" data-testid="stat-active-conversations">
              <div className="flex items-center justify-between mb-3">
                <div className="w-8 h-8 rounded-lg bg-purple-500/10 flex items-center justify-center">
                  <MessageSquare size={16} className="text-purple-500" />
                </div>
                {stats?.activeConversations && stats.activeConversations > 0 ? (
                  <span className="flex items-center gap-1 text-xs text-green-500 font-medium">
                    <ArrowUpRight size={12} />
                    Active
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-xs text-[hsl(var(--text-tertiary))]">
                    <Minus size={12} />
                    Idle
                  </span>
                )}
              </div>
              <p className="text-2xl font-semibold text-[hsl(var(--text-primary))] mb-1">{stats?.activeConversations || 0}</p>
              <p className="text-xs text-[hsl(var(--text-secondary))]">Active Conversations</p>
            </div>
            
            <div className="bg-[hsl(var(--surface-raised))] border border-[hsl(var(--border))] rounded-lg p-4" data-testid="stat-completed">
              <div className="flex items-center justify-between mb-3">
                <div className="w-8 h-8 rounded-lg bg-green-500/10 flex items-center justify-center">
                  <CheckCircle2 size={16} className="text-green-500" />
                </div>
                <span className="text-xs text-[hsl(var(--text-secondary))] font-medium">{completedRate}% rate</span>
              </div>
              <p className="text-2xl font-semibold text-[hsl(var(--text-primary))] mb-1">{stats?.summary?.completed || 0}</p>
              <p className="text-xs text-[hsl(var(--text-secondary))]">Issues Resolved</p>
            </div>
            
            <div className="bg-[hsl(var(--surface-raised))] border border-[hsl(var(--border))] rounded-lg p-4" data-testid="stat-collaborations">
              <div className="flex items-center justify-between mb-3">
                <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center">
                  <Users size={16} className="text-blue-500" />
                </div>
                {(stats?.collaborations?.pending || 0) > 0 && (
                  <span className="text-xs text-amber-500 font-medium">{stats?.collaborations?.pending} pending</span>
                )}
              </div>
              <p className="text-2xl font-semibold text-[hsl(var(--text-primary))] mb-1">{stats?.collaborations?.accepted || 0}</p>
              <p className="text-xs text-[hsl(var(--text-secondary))]">Tasks Redistributed</p>
            </div>
          </div>

          <div className="bg-[hsl(var(--surface-raised))] border border-[hsl(var(--border))] rounded-lg p-4">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <BarChart3 size={16} className="text-[hsl(var(--text-secondary))]" />
                <span className="text-sm font-medium text-[hsl(var(--text-primary))]">Intervention Activity</span>
              </div>
              <span className="text-xs text-[hsl(var(--text-tertiary))]">Last 14 days</span>
            </div>
            
            {graphData.length > 0 ? (
              <div>
                <div className="flex items-end gap-1.5 h-24" data-testid="stability-graph">
                  {graphData.map((item, index) => (
                    <div key={item.date} className="flex-1 flex flex-col items-center group">
                      <div
                        className="w-full bg-purple-500/80 hover:bg-purple-500 rounded transition-all cursor-pointer"
                        style={{ height: `${Math.max((item.count / maxCount) * 100, 8)}%` }}
                        data-testid={`graph-bar-${index}`}
                      />
                      <div className="opacity-0 group-hover:opacity-100 absolute -mt-8 bg-[hsl(var(--surface))] border border-[hsl(var(--border))] rounded px-2 py-1 shadow-lg text-xs text-[hsl(var(--text-primary))] pointer-events-none z-10">
                        {item.count} on {item.date.slice(5)}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex justify-between mt-2 px-1">
                  <span className="text-[10px] text-[hsl(var(--text-tertiary))]">{graphData[0]?.date?.slice(5)}</span>
                  <span className="text-[10px] text-[hsl(var(--text-tertiary))]">{graphData[graphData.length - 1]?.date?.slice(5)}</span>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <div className="w-12 h-12 rounded-full bg-[hsl(var(--surface))] flex items-center justify-center mb-3">
                  <Clock size={20} className="text-[hsl(var(--text-tertiary))]" />
                </div>
                <p className="text-sm font-medium text-[hsl(var(--text-secondary))]">No interventions yet</p>
                <p className="text-xs text-[hsl(var(--text-tertiary))] mt-1 max-w-xs">
                  ARIA will automatically balance workloads when it detects overworked team members
                </p>
              </div>
            )}
          </div>

          {(stats?.summary?.inProgress || 0) > 0 && (
            <div className="flex items-center gap-3 px-4 py-3 bg-amber-500/10 border border-amber-500/20 rounded-lg" data-testid="in-progress-indicator">
              <div className="w-8 h-8 rounded-full bg-amber-500/20 flex items-center justify-center">
                <Clock size={14} className="text-amber-500" />
              </div>
              <div>
                <p className="text-sm font-medium text-[hsl(var(--text-primary))]">{stats?.summary?.inProgress} intervention{stats?.summary?.inProgress !== 1 ? 's' : ''} in progress</p>
                <p className="text-xs text-[hsl(var(--text-secondary))]">Awaiting response from team members</p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
