import { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useApiOptimized as useApi } from '../hooks/useApiOptimized';
import { Link } from 'react-router-dom';
import { X, Clock, Flag, Video, User, Calendar, ArrowRight } from 'lucide-react';
import { AriaInput } from '@/components/Layout/AriaInput';
import MemoryGame from '@/components/games/MemoryGame';
import TypingTest from '@/components/games/TypingTest';
import PuzzleGame from '@/components/games/PuzzleGame';
import QuizGame from '@/components/games/QuizGame';

// ─── interfaces ─────────────────────────────────────────────────
interface Task {
  id: string;
  title: string;
  status: string;
  priority: string;
  dueDate: string;
  assigneeId?: string;
  assignee?: { name: string };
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

// ─── dept meta config ────────────────────────────────────────────
const DEPT_META: Record<string, { title: string; subtitle: string; badge: string }> = {
  admin:      { title: 'Overview',        subtitle: 'Organisation-wide snapshot.',    badge: 'ALL DIVISIONS' },
  sales:      { title: 'Sales & CRM',     subtitle: 'Pipeline and lead management.',  badge: 'SALES' },
  finance:    { title: 'Finance',         subtitle: 'Revenue, commissions & costs.',  badge: 'FINANCE' },
  hr:         { title: 'Human Resources', subtitle: 'Team and compliance view.',      badge: 'HR' },
  operations: { title: 'Operations',      subtitle: 'Tasks and schedule view.',       badge: 'OPS' },
};

// ─── dept-aware chip suggestions ────────────────────────────────
const DEPT_CHIPS: Record<string, { label: string; command: string }[]> = {
  admin: [
    { label: 'Pipeline report',   command: 'Generate my CRM pipeline report showing lead stages and conversion rates' },
    { label: 'Revenue report',    command: 'Generate revenue report for this month with deal values and closed leads' },
    { label: 'Needs attention',   command: 'What leads and deals need my attention today?' },
    { label: 'Schedule meeting',  command: 'Schedule a new meeting' },
    { label: 'Bulk outreach',     command: 'Send personalised emails to all my cold leads' },
  ],
  sales: [
    { label: 'My pipeline',       command: 'Show me my leads pipeline with status breakdown' },
    { label: 'Hot leads',         command: 'List all my hot leads and suggested next actions' },
    { label: 'Email a lead',      command: 'Send a follow-up email to a lead' },
    { label: 'Schedule meeting',  command: 'Schedule a new meeting with a client' },
    { label: 'Needs attention',   command: 'Which of my leads need attention today?' },
  ],
  finance: [
    { label: 'Revenue report',    command: 'Generate revenue report for this month with deal values and commissions' },
    { label: 'Commission status', command: 'Show me the status of all pending commissions' },
    { label: 'Expense summary',   command: 'Summarise our expenses for this month by category' },
    { label: 'Net profit',        command: 'Calculate net profit for this month: revenue minus expenses' },
  ],
  hr: [
    { label: 'Team overview',     command: 'Give me a summary of the team: headcount, roles, and departments' },
    { label: 'Leave requests',    command: 'Show me any pending leave requests' },
    { label: 'Compliance alerts', command: 'Are there any RERA or document expiry alerts I should know about?' },
    { label: 'Performance',       command: 'Give me a performance overview of the team this month' },
  ],
  operations: [
    { label: 'My tasks today',    command: 'What tasks are due for me today? List them with priority' },
    { label: 'Overdue tasks',     command: 'What tasks are overdue for me?' },
    { label: 'Upcoming meetings', command: 'What are my upcoming meetings this week?' },
    { label: 'My performance',    command: 'Generate my performance report for this month' },
  ],
};

// ─── helpers ─────────────────────────────────────────────────────
const fmtAED = (n: number) =>
  n >= 1_000_000 ? `AED ${(n / 1_000_000).toFixed(1)}M`
  : n >= 1_000   ? `AED ${(n / 1_000).toFixed(0)}K`
  : `AED ${Math.round(n).toLocaleString()}`;

const fmtDate = (d?: string) => {
  if (!d) return '';
  const dt = new Date(d);
  const today = new Date();
  if (isNaN(dt.getTime())) return '';
  if (dt.toDateString() === today.toDateString()) return 'Today';
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

const tempColor  = (t?: string) => t === 'hot' ? '#ef4444' : t === 'warm' ? '#f59e0b' : '#6b7280';
const prioColor  = (p?: string) => p?.toLowerCase() === 'high' ? '#ef4444' : p?.toLowerCase() === 'medium' ? '#f59e0b' : '#6b7280';
const statusDot  = (s: string) => {
  const c = s?.toLowerCase() === 'completed' ? '#22c55e' : s?.toLowerCase() === 'in progress' ? '#3b82f6' : '#f59e0b';
  return <span style={{ display:'inline-block', width:6, height:6, borderRadius:'50%', backgroundColor:c, marginRight:6, flexShrink:0 }} />;
};

// ─── table style constants ────────────────────────────────────────
const TH: React.CSSProperties = {
  padding: '8px 12px', fontSize: '9px', fontWeight: 700, textTransform: 'uppercase',
  letterSpacing: '0.08em', color: 'var(--theme-text-dim)', textAlign: 'left',
  borderBottom: '1px solid var(--theme-border-subtle)', whiteSpace: 'nowrap',
};
const TD: React.CSSProperties = {
  padding: '10px 12px', fontSize: '13px', color: 'var(--theme-text-primary)',
  borderBottom: '1px solid var(--theme-border-subtle)', whiteSpace: 'nowrap',
  overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '220px',
};
const TDm: React.CSSProperties = { ...TD, color: 'var(--theme-text-muted)', fontSize: '12px' };

// ─── section header ───────────────────────────────────────────────
function SectionHeader({ label, to }: { label: string; to: string }) {
  return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:'12px' }}>
      <span style={{ fontSize:'11px', fontWeight:700, textTransform:'uppercase', letterSpacing:'0.08em', color:'var(--theme-text-muted)' }}>
        {label}
      </span>
      <Link to={to} style={{ fontSize:'11px', color:'#818cf8', textDecoration:'none', display:'flex', alignItems:'center', gap:'4px' }}>
        View all <ArrowRight size={11} />
      </Link>
    </div>
  );
}

function EmptyRow({ msg }: { msg: string }) {
  return <p style={{ fontSize:'13px', color:'var(--theme-text-dim)', textAlign:'center', padding:'24px 0', margin:0 }}>{msg}</p>;
}

// ════════════════════════════════════════════════════════════════
// DASHBOARD COMPONENT
// ════════════════════════════════════════════════════════════════
export default function NewDashboard() {
  const { user, token } = useAuth();

  // ── data fetches ──────────────────────────────────────────────
  const { data: tasks }            = useApi<Task[]>('/api/tasks');
  const { data: users }            = useApi<any[]>('/api/users');
  const { data: complianceAlerts } = useApi<any[]>('/api/compliance/alerts');
  const { data: crmClients }       = useApi<any[]>('/api/crm/clients');
  const { data: meetings }         = useApi<any[]>('/api/meetings');
  const { data: departments }      = useApi<any[]>('/api/departments');
  const { data: leads }            = useApi<any[]>('/api/leads');
  const { data: deals }            = useApi<any[]>('/api/deals');
  const { data: commissionSummary }= useApi<any>('/api/commissions/summary');
  const { data: commissions }      = useApi<any[]>('/api/commissions');
  const { data: expenses }         = useApi<any[]>('/api/expenses');

  // ── state ─────────────────────────────────────────────────────
  const [isVisible, setIsVisible]         = useState(false);
  const [amaniCommand, setAmaniCommand]   = useState<string | null>(null);
  const [selectedTask, setSelectedTask]   = useState<Task | null>(null);
  const [selectedMeeting, setSelectedMeeting] = useState<Meeting | null>(null);
  const [selectedGame, setSelectedGame]   = useState<string | null>(null);
  const [isMobile] = useState(() => window.innerWidth < 768);

  useEffect(() => {
    const t = setTimeout(() => setIsVisible(true), 50);
    return () => clearTimeout(t);
  }, []);

  // ── safe arrays ───────────────────────────────────────────────
  const safeTasks    = Array.isArray(tasks)       ? tasks       : [];
  const safeUsers    = Array.isArray(users)       ? users       : [];
  const safeMeetings = Array.isArray(meetings)    ? meetings    : [];
  const safeLeads    = Array.isArray(leads)       ? leads       : [];
  const safeDeals    = Array.isArray(deals)       ? deals       : [];
  const safeComms    = Array.isArray(commissions) ? commissions : [];
  const safeExp      = Array.isArray(expenses)    ? expenses    : [];
  const safeClients  = Array.isArray(crmClients)  ? crmClients  : [];

  // ── dept detection ────────────────────────────────────────────
  const isAdminRole = ['Admin', 'Organization Owner', 'Super Admin'].includes(user?.role || '');
  const userDept    = useMemo(
    () => (departments || []).find((d: any) => d.id === user?.departmentId),
    [departments, user?.departmentId],
  );
  const deptFunctions: string[] = useMemo(
    () => isAdminRole ? ['sales','finance','hr','operations'] : (userDept?.functions || []),
    [isAdminRole, userDept],
  );
  const primaryFunc = isAdminRole ? 'admin' : (deptFunctions[0] || 'operations');
  const deptMeta    = DEPT_META[primaryFunc] || DEPT_META.operations;
  const chips       = DEPT_CHIPS[primaryFunc] || DEPT_CHIPS.operations;
  const firstName   = user?.name?.split(' ')[0] || 'there';

  // ── stat computations ─────────────────────────────────────────
  const today        = new Date();
  const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);

  const stats = useMemo(() => {
    if (primaryFunc === 'admin') {
      const active = safeDeals.filter(d => !['closed_won','closed_lost','closed'].includes(d.stage || '')).length;
      const dueToday = safeTasks.filter(t => t.dueDate && new Date(t.dueDate).toDateString() === today.toDateString() && t.status !== 'Completed').length;
      return [
        { label: 'TOTAL LEADS',    value: safeLeads.length, accent: null },
        { label: 'ACTIVE DEALS',   value: active,           accent: null },
        { label: 'TEAM MEMBERS',   value: safeUsers.length, accent: null },
        { label: 'TASKS TODAY',    value: dueToday,         accent: dueToday > 0 ? '#f59e0b' : null },
      ];
    }
    if (primaryFunc === 'sales') {
      const hot  = safeLeads.filter(l => l.temperature === 'hot').length;
      const open = safeDeals.filter(d => !['closed_won','closed_lost','closed'].includes(d.stage || '')).length;
      const mtg  = safeMeetings.filter(m => new Date(m.startTime || m.date || '') >= today).length;
      return [
        { label: 'TOTAL LEADS',  value: safeLeads.length, accent: null },
        { label: 'HOT LEADS',    value: hot,  accent: hot  > 0 ? '#ef4444' : null },
        { label: 'OPEN DEALS',   value: open, accent: null },
        { label: 'MEETINGS',     value: mtg,  accent: null },
      ];
    }
    if (primaryFunc === 'finance') {
      const paid    = commissionSummary?.totalPaid    || 0;
      const pending = (commissionSummary?.totalExpected || 0) + (commissionSummary?.totalInvoiced || 0);
      const expMTD  = safeExp
        .filter(e => new Date(e.date || e.createdAt) >= startOfMonth)
        .reduce((s, e) => s + parseFloat(e.amount || '0'), 0);
      const net = paid - expMTD;
      return [
        { label: 'REVENUE COLLECTED',   value: fmtAED(paid),    accent: '#22c55e' },
        { label: 'PENDING COMMISSIONS', value: fmtAED(pending), accent: '#f59e0b' },
        { label: 'EXPENSES MTD',        value: fmtAED(expMTD),  accent: '#ef4444' },
        { label: 'NET PROFIT',          value: fmtAED(net),     accent: net >= 0 ? '#22c55e' : '#ef4444' },
      ];
    }
    if (primaryFunc === 'hr') {
      const active       = safeUsers.filter(u => u.status !== 'inactive').length;
      const alertCount   = Array.isArray(complianceAlerts) ? complianceAlerts.length : 0;
      const redAlerts    = Array.isArray(complianceAlerts) ? complianceAlerts.filter((a: any) => a.color === 'red').length : 0;
      return [
        { label: 'HEADCOUNT',      value: safeUsers.length, accent: null },
        { label: 'ACTIVE MEMBERS', value: active,           accent: null },
        { label: 'DEPARTMENTS',    value: (departments || []).length, accent: null },
        { label: 'COMPLIANCE ALERTS', value: alertCount,   accent: alertCount > 0 ? (redAlerts > 0 ? '#ef4444' : '#f59e0b') : null },
      ];
    }
    // operations
    const mine    = safeTasks.filter(t => String(t.assigneeId) === String(user?.id));
    const due     = mine.filter(t => t.dueDate && new Date(t.dueDate).toDateString() === today.toDateString() && t.status !== 'Completed').length;
    const total   = mine.filter(t => t.status !== 'Completed').length;
    const overdue = mine.filter(t => t.dueDate && new Date(t.dueDate) < today && t.status !== 'Completed').length;
    const mtg     = safeMeetings.filter(m => new Date(m.startTime || m.date || '') >= today).length;
    return [
      { label: 'DUE TODAY', value: due,     accent: due     > 0 ? '#f59e0b' : null },
      { label: 'MY TASKS',  value: total,   accent: null },
      { label: 'OVERDUE',   value: overdue, accent: overdue > 0 ? '#ef4444' : null },
      { label: 'MEETINGS',  value: mtg,     accent: null },
    ];
  }, [primaryFunc, safeLeads, safeDeals, safeTasks, safeUsers, safeMeetings, safeExp, commissionSummary, departments, user?.id]);

  // ── derived lists ─────────────────────────────────────────────
  const recentLeads = safeLeads
    .slice().sort((a, b) => new Date(b.createdAt || '').getTime() - new Date(a.createdAt || '').getTime())
    .slice(0, 8)
    .map(l => ({ ...l, clientName: safeClients.find(c => c.id === l.clientId)?.name || l.contactName || 'Unknown' }));

  const openDeals = safeDeals
    .filter(d => !['closed_won','closed_lost','closed'].includes(d.stage || ''))
    .slice(0, 8);

  const myOpenTasks = safeTasks
    .filter(t => String(t.assigneeId) === String(user?.id) && t.status !== 'Completed')
    .sort((a, b) => (!a.dueDate ? 1 : !b.dueDate ? -1 : new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()))
    .slice(0, 8);

  const upcomingMeetings = safeMeetings
    .filter(m => new Date(m.startTime || m.date || '') >= today)
    .sort((a, b) => new Date(a.startTime || a.date || '').getTime() - new Date(b.startTime || b.date || '').getTime())
    .slice(0, 8);

  // ── mobile ────────────────────────────────────────────────────
  if (isMobile) {
    return (
      <div className="min-h-full" style={{ backgroundColor: 'var(--theme-bg-secondary)' }}>
        <AriaInput key="mobile-amani" defaultExpanded={true} />
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────
  return (
    <div style={{ display:'flex', height:'100%', minHeight:'100vh', backgroundColor:'var(--theme-bg-secondary)', overflow:'hidden' }}>

      {/* ═══════════════ LEFT — Amani panel (sticky) ═══════════════ */}
      <div style={{
        width: '440px', flexShrink: 0,
        display: 'flex', flexDirection: 'column', justifyContent: 'center',
        padding: '0 44px',
        position: 'sticky', top: 0, height: '100vh',
        borderRight: '1px solid var(--theme-border-subtle)',
        overflowY: 'hidden',
      }}>
        <div className={`transition-all duration-700 ease-out ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}>

          <span style={{ display:'block', fontSize:'20px', fontWeight:400, color:'var(--theme-text-secondary)', marginBottom:'8px' }}>
            Hi, {firstName}
          </span>

          <h1 style={{ fontSize:'34px', fontWeight:400, lineHeight:1.25, color:'var(--theme-text-primary)', marginBottom:'28px', margin:'0 0 28px 0' }}>
            What can Amani help you with?
          </h1>

          <div style={{ marginBottom:'20px' }}>
            <AriaInput defaultExpanded={false} initialCommand={amaniCommand} />
          </div>

          <div style={{ display:'flex', gap:'8px', overflowX:'auto', whiteSpace:'nowrap', paddingBottom:'2px' }} className="no-scrollbar">
            {chips.map(chip => (
              <button
                key={chip.label}
                onClick={() => setAmaniCommand(chip.command + '|' + Date.now())}
                style={{
                  flexShrink: 0, padding: '7px 14px', borderRadius: '4px', fontSize: '12px',
                  fontWeight: 400, cursor: 'pointer', whiteSpace: 'nowrap', transition: 'all 0.15s',
                  backgroundColor: 'var(--theme-bg-tertiary)',
                  border: '1px solid var(--theme-border)',
                  color: 'var(--theme-text-secondary)',
                }}
                onMouseEnter={e => {
                  (e.currentTarget as HTMLElement).style.backgroundColor = 'var(--theme-bg-hover)';
                  (e.currentTarget as HTMLElement).style.borderColor = 'var(--theme-border-strong)';
                }}
                onMouseLeave={e => {
                  (e.currentTarget as HTMLElement).style.backgroundColor = 'var(--theme-bg-tertiary)';
                  (e.currentTarget as HTMLElement).style.borderColor = 'var(--theme-border)';
                }}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ═══════════════ RIGHT — Dept data panel ═══════════════════ */}
      <div style={{ flex:1, overflowY:'auto', display:'flex', flexDirection:'column' }}>

        {/* Header */}
        <header style={{ padding:'24px 32px 16px', borderBottom:'1px solid var(--theme-border-subtle)', flexShrink:0 }}>
          <div style={{ display:'flex', alignItems:'center', gap:'14px' }}>
            <h2 style={{ fontSize:'20px', fontWeight:700, color:'var(--theme-text-primary)', margin:0 }}>
              {deptMeta.title}
            </h2>
            <div style={{ padding:'2px 6px', borderRadius:'4px', backgroundColor:'rgba(129,140,248,0.1)', border:'1px solid rgba(129,140,248,0.2)' }}>
              <span style={{ fontSize:'7px', fontWeight:700, color:'#818cf8', textTransform:'uppercase', letterSpacing:'0.1em' }}>
                {deptMeta.badge}
              </span>
            </div>
            <p style={{ fontSize:'10px', color:'var(--theme-text-dim)', fontWeight:500, margin:0 }}>
              {deptMeta.subtitle}
            </p>
          </div>
        </header>

        {/* Stat strip */}
        <div style={{ display:'flex', borderBottom:'1px solid var(--theme-border-subtle)', flexShrink:0 }}>
          {stats.map((s, i) => (
            <div key={s.label} style={{ flex:1, padding:'16px 20px', borderRight: i < stats.length - 1 ? '1px solid var(--theme-border-subtle)' : 'none' }}>
              <div style={{ fontSize:'9px', fontWeight:700, textTransform:'uppercase', letterSpacing:'0.1em', color:'var(--theme-text-dim)' }}>
                {s.label}
              </div>
              <div style={{ fontSize:'22px', fontWeight:700, color: s.accent || 'var(--theme-text-primary)', marginTop:'4px', lineHeight:1 }}>
                {s.value}
              </div>
            </div>
          ))}
        </div>

        {/* ── Data widgets ─────────────────────────────────────── */}
        <div style={{ flex:1, padding:'28px 32px', display:'flex', flexDirection:'column', gap:'32px' }}>

          {/* ADMIN / SALES: Recent Leads + Open Deals */}
          {(primaryFunc === 'admin' || primaryFunc === 'sales') && (
            <>
              <div>
                <SectionHeader label="Recent Leads" to="/leads" />
                {recentLeads.length === 0 ? <EmptyRow msg="No leads yet." /> : (
                  <table style={{ width:'100%', borderCollapse:'collapse' }}>
                    <thead><tr>
                      <th style={TH}>Contact</th>
                      <th style={TH}>Stage</th>
                      <th style={TH}>Temperature</th>
                      <th style={TH}>Source</th>
                      <th style={TH}>Added</th>
                    </tr></thead>
                    <tbody>
                      {recentLeads.map(lead => (
                        <tr key={lead.id}
                          style={{ cursor:'pointer' }}
                          onMouseEnter={e => (e.currentTarget as HTMLElement).style.backgroundColor = 'var(--theme-bg-hover)'}
                          onMouseLeave={e => (e.currentTarget as HTMLElement).style.backgroundColor = 'transparent'}
                        >
                          <td style={{ ...TD, fontWeight:600 }}>{lead.clientName}</td>
                          <td style={TD}>
                            <span style={{ fontSize:'11px', padding:'2px 6px', borderRadius:'3px', backgroundColor:'var(--theme-bg-tertiary)', color:'var(--theme-text-muted)', textTransform:'capitalize' }}>
                              {(lead.stage || 'new').replace(/_/g,' ')}
                            </span>
                          </td>
                          <td style={TD}>
                            <span style={{ fontSize:'11px', fontWeight:600, color: tempColor(lead.temperature), textTransform:'capitalize' }}>
                              {lead.temperature || '—'}
                            </span>
                          </td>
                          <td style={TDm}>{lead.source || '—'}</td>
                          <td style={TDm}>{fmtDate(lead.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              <div>
                <SectionHeader label="Open Deals" to="/deals" />
                {openDeals.length === 0 ? <EmptyRow msg="No open deals." /> : (
                  <table style={{ width:'100%', borderCollapse:'collapse' }}>
                    <thead><tr>
                      <th style={TH}>Deal</th>
                      <th style={TH}>Type</th>
                      <th style={TH}>Stage</th>
                      <th style={TH}>Value</th>
                    </tr></thead>
                    <tbody>
                      {openDeals.map(deal => (
                        <tr key={deal.id}
                          style={{ cursor:'pointer' }}
                          onMouseEnter={e => (e.currentTarget as HTMLElement).style.backgroundColor = 'var(--theme-bg-hover)'}
                          onMouseLeave={e => (e.currentTarget as HTMLElement).style.backgroundColor = 'transparent'}
                        >
                          <td style={{ ...TD, fontWeight:600 }}>{deal.title || 'Untitled'}</td>
                          <td style={TDm}>{deal.type ? deal.type.replace(/_/g,' ') : '—'}</td>
                          <td style={TD}>
                            <span style={{ fontSize:'11px', padding:'2px 6px', borderRadius:'3px', backgroundColor:'var(--theme-bg-tertiary)', color:'var(--theme-text-muted)', textTransform:'capitalize' }}>
                              {(deal.stage || '').replace(/_/g,' ') || '—'}
                            </span>
                          </td>
                          <td style={{ ...TD, color:'#22c55e', fontWeight:600 }}>
                            {deal.value ? `AED ${parseFloat(deal.value).toLocaleString()}` : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </>
          )}

          {/* FINANCE: Commissions + Expenses */}
          {primaryFunc === 'finance' && (
            <>
              <div>
                <SectionHeader label="Commissions" to="/finance" />
                {safeComms.length === 0 ? <EmptyRow msg="No commissions recorded." /> : (
                  <table style={{ width:'100%', borderCollapse:'collapse' }}>
                    <thead><tr>
                      <th style={TH}>Amount</th>
                      <th style={TH}>Company Share</th>
                      <th style={TH}>Agent Share</th>
                      <th style={TH}>Status</th>
                      <th style={TH}>Expected</th>
                    </tr></thead>
                    <tbody>
                      {safeComms.slice(0,8).map(c => (
                        <tr key={c.id}
                          onMouseEnter={e => (e.currentTarget as HTMLElement).style.backgroundColor = 'var(--theme-bg-hover)'}
                          onMouseLeave={e => (e.currentTarget as HTMLElement).style.backgroundColor = 'transparent'}
                        >
                          <td style={{ ...TD, fontWeight:600, color:'#22c55e' }}>AED {parseFloat(c.totalCommission||'0').toLocaleString()}</td>
                          <td style={TDm}>{c.companyShare ? `AED ${parseFloat(c.companyShare).toLocaleString()}` : '—'}</td>
                          <td style={TDm}>{c.agentShare   ? `AED ${parseFloat(c.agentShare).toLocaleString()}`   : '—'}</td>
                          <td style={TD}>
                            <span style={{
                              fontSize:'11px', padding:'2px 6px', borderRadius:'3px', textTransform:'capitalize',
                              backgroundColor: c.status==='paid' ? 'rgba(34,197,94,0.1)' : c.status==='invoiced' ? 'rgba(59,130,246,0.1)' : 'rgba(245,158,11,0.1)',
                              color:           c.status==='paid' ? '#22c55e'             : c.status==='invoiced' ? '#3b82f6'              : '#f59e0b',
                            }}>
                              {c.status || 'expected'}
                            </span>
                          </td>
                          <td style={TDm}>{c.expectedDate ? fmtDate(c.expectedDate) : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              <div>
                <SectionHeader label="Recent Expenses" to="/finance" />
                {safeExp.length === 0 ? <EmptyRow msg="No expenses recorded." /> : (
                  <table style={{ width:'100%', borderCollapse:'collapse' }}>
                    <thead><tr>
                      <th style={TH}>Title</th>
                      <th style={TH}>Category</th>
                      <th style={TH}>Amount</th>
                      <th style={TH}>Status</th>
                      <th style={TH}>Date</th>
                    </tr></thead>
                    <tbody>
                      {safeExp.slice(0,8).map(e => (
                        <tr key={e.id}
                          onMouseEnter={ev => (ev.currentTarget as HTMLElement).style.backgroundColor = 'var(--theme-bg-hover)'}
                          onMouseLeave={ev => (ev.currentTarget as HTMLElement).style.backgroundColor = 'transparent'}
                        >
                          <td style={{ ...TD, fontWeight:600 }}>{e.title}</td>
                          <td style={TDm}>{e.category ? e.category.replace(/_/g,' ') : '—'}</td>
                          <td style={{ ...TD, color:'#ef4444', fontWeight:600 }}>AED {parseFloat(e.amount||'0').toLocaleString()}</td>
                          <td style={TD}>
                            <span style={{
                              fontSize:'11px', padding:'2px 6px', borderRadius:'3px', textTransform:'capitalize',
                              backgroundColor: e.status==='paid' ? 'rgba(34,197,94,0.1)' : 'rgba(245,158,11,0.1)',
                              color:           e.status==='paid' ? '#22c55e' : '#f59e0b',
                            }}>
                              {e.status || 'pending'}
                            </span>
                          </td>
                          <td style={TDm}>{fmtDate(e.date || e.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </>
          )}

          {/* HR: Compliance Alerts */}
          {primaryFunc === 'hr' && (
            <>
              {/* Compliance expiry table */}
              <div>
                <SectionHeader label="Compliance Alerts" to="/users" />
                {(!Array.isArray(complianceAlerts) || complianceAlerts.length === 0) ? (
                  <EmptyRow msg="No documents expiring within 60 days." />
                ) : (
                  <table style={{ width:'100%', borderCollapse:'collapse' }}>
                    <thead><tr>
                      <th style={TH}>Agent</th>
                      <th style={TH}>RERA Expiry</th>
                      <th style={TH}>EID Expiry</th>
                      <th style={TH}>Visa Expiry</th>
                    </tr></thead>
                    <tbody>
                      {(complianceAlerts as any[]).map((a: any) => {
                        const fmtExp = (dateStr: string | null, days: number | null) => {
                          if (!dateStr) return <span style={{ color:'var(--theme-text-dim)' }}>—</span>;
                          const color = days !== null && days < 30 ? '#ef4444' : '#f59e0b';
                          return (
                            <span style={{ color, fontWeight: 600 }}>
                              {new Date(dateStr).toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' })}
                              {days !== null && <span style={{ fontWeight:400, fontSize:'10px', marginLeft:'4px' }}>({days}d)</span>}
                            </span>
                          );
                        };
                        return (
                          <tr key={a.userId}
                            onMouseEnter={e => (e.currentTarget as HTMLElement).style.backgroundColor = 'var(--theme-bg-hover)'}
                            onMouseLeave={e => (e.currentTarget as HTMLElement).style.backgroundColor = 'transparent'}
                          >
                            <td style={{ ...TD, fontWeight:600 }}>
                              <span style={{ display:'inline-flex', alignItems:'center', gap:'6px' }}>
                                <span style={{ width:6, height:6, borderRadius:'50%', backgroundColor: a.color === 'red' ? '#ef4444' : '#f59e0b', display:'inline-block', flexShrink:0 }} />
                                {a.name}
                              </span>
                            </td>
                            <td style={TD}>{fmtExp(a.reraCardExpiry, a.reraDays)}</td>
                            <td style={TD}>{fmtExp(a.emiratesIdExpiry, a.eidDays)}</td>
                            <td style={TD}>{fmtExp(a.visaExpiry, a.visaDays)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>

              {/* Team Members table */}
              <div>
                <SectionHeader label="Team Members" to="/users" />
                {safeUsers.length === 0 ? <EmptyRow msg="No team members." /> : (
                  <table style={{ width:'100%', borderCollapse:'collapse' }}>
                    <thead><tr>
                      <th style={TH}>Name</th>
                      <th style={TH}>Role</th>
                      <th style={TH}>Email</th>
                      <th style={TH}>Status</th>
                    </tr></thead>
                    <tbody>
                      {safeUsers.slice(0,10).map(u => (
                        <tr key={u.id}
                          onMouseEnter={e => (e.currentTarget as HTMLElement).style.backgroundColor = 'var(--theme-bg-hover)'}
                          onMouseLeave={e => (e.currentTarget as HTMLElement).style.backgroundColor = 'transparent'}
                        >
                          <td style={{ ...TD, fontWeight:600 }}>{u.name}</td>
                          <td style={TDm}>{u.role}</td>
                          <td style={TDm}>{u.email}</td>
                          <td style={TD}>
                            <span style={{ display:'inline-flex', alignItems:'center', gap:'5px', fontSize:'11px', color: u.status==='inactive' ? '#6b7280' : '#22c55e' }}>
                              <span style={{ width:5, height:5, borderRadius:'50%', backgroundColor: u.status==='inactive' ? '#6b7280' : '#22c55e', display:'inline-block', flexShrink:0 }} />
                              {u.status === 'inactive' ? 'Inactive' : 'Active'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </>
          )}

          {/* OPERATIONS: My Tasks + Upcoming Meetings */}
          {primaryFunc === 'operations' && (
            <>
              <div>
                <SectionHeader label="My Open Tasks" to="/tasks" />
                {myOpenTasks.length === 0 ? <EmptyRow msg="No open tasks." /> : (
                  <table style={{ width:'100%', borderCollapse:'collapse' }}>
                    <thead><tr>
                      <th style={TH}>Task</th>
                      <th style={TH}>Status</th>
                      <th style={TH}>Priority</th>
                      <th style={TH}>Due</th>
                    </tr></thead>
                    <tbody>
                      {myOpenTasks.map(t => (
                        <tr key={t.id}
                          style={{ cursor:'pointer' }}
                          onClick={() => setSelectedTask(t)}
                          onMouseEnter={e => (e.currentTarget as HTMLElement).style.backgroundColor = 'var(--theme-bg-hover)'}
                          onMouseLeave={e => (e.currentTarget as HTMLElement).style.backgroundColor = 'transparent'}
                        >
                          <td style={{ ...TD, fontWeight:500 }}><span style={{ display:'inline-flex', alignItems:'center' }}>{statusDot(t.status)}{t.title}</span></td>
                          <td style={TDm}>{t.status}</td>
                          <td style={{ ...TD, color: prioColor(t.priority), fontSize:'12px', fontWeight:600, textTransform:'capitalize' }}>{t.priority || '—'}</td>
                          <td style={{ ...TD, color: t.dueDate && new Date(t.dueDate) < today ? '#ef4444' : 'var(--theme-text-muted)' }}>{fmtDate(t.dueDate)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              <div>
                <SectionHeader label="Upcoming Meetings" to="/calendar" />
                {upcomingMeetings.length === 0 ? <EmptyRow msg="No upcoming meetings." /> : (
                  <table style={{ width:'100%', borderCollapse:'collapse' }}>
                    <thead><tr>
                      <th style={TH}>Meeting</th>
                      <th style={TH}>Type</th>
                      <th style={TH}>Date</th>
                      <th style={TH}>Location</th>
                    </tr></thead>
                    <tbody>
                      {upcomingMeetings.map(m => (
                        <tr key={m.id}
                          style={{ cursor:'pointer' }}
                          onClick={() => setSelectedMeeting(m)}
                          onMouseEnter={e => (e.currentTarget as HTMLElement).style.backgroundColor = 'var(--theme-bg-hover)'}
                          onMouseLeave={e => (e.currentTarget as HTMLElement).style.backgroundColor = 'transparent'}
                        >
                          <td style={{ ...TD, fontWeight:500 }}>{m.title}</td>
                          <td style={TDm}>{m.type || 'Meeting'}</td>
                          <td style={TDm}>{fmtDate(m.startTime || (m as any).date)}</td>
                          <td style={TDm}>{m.location || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </>
          )}

        </div>
      </div>

      {/* ═══ TASK MODAL ═══════════════════════════════════════════ */}
      {selectedTask && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setSelectedTask(null)}>
          <div className="rounded-xl max-w-lg w-full shadow-2xl" style={{ backgroundColor:'var(--theme-bg-tertiary)' }} onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4" style={{ borderBottom:'1px solid var(--theme-border)' }}>
              <h3 style={{ fontSize:'16px', fontWeight:600, color:'var(--theme-text-primary)', margin:0 }}>Task Details</h3>
              <button onClick={() => setSelectedTask(null)} className="p-2 rounded transition-colors" style={{ color:'var(--theme-text-muted)' }}>
                <X size={16} />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <h4 style={{ fontSize:'18px', fontWeight:600, color:'var(--theme-text-primary)', margin:0 }}>{selectedTask.title}</h4>
              <div style={{ display:'flex', gap:'8px', flexWrap:'wrap' }}>
                <span style={{ padding:'3px 8px', borderRadius:'3px', fontSize:'11px', fontWeight:700, backgroundColor:'var(--theme-bg-secondary)', color: prioColor(selectedTask.priority), textTransform:'capitalize' }}>
                  {selectedTask.priority || 'Normal'}
                </span>
                <span style={{ padding:'3px 8px', borderRadius:'3px', fontSize:'11px', backgroundColor:'var(--theme-bg-secondary)', color:'var(--theme-text-muted)', display:'flex', alignItems:'center', gap:'4px' }}>
                  {statusDot(selectedTask.status)}{selectedTask.status}
                </span>
              </div>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'12px', fontSize:'13px', color:'var(--theme-text-muted)' }}>
                <div style={{ display:'flex', alignItems:'center', gap:'6px' }}><User size={14} />{selectedTask.assignee?.name || 'Unassigned'}</div>
                <div style={{ display:'flex', alignItems:'center', gap:'6px' }}><Calendar size={14} />{fmtDate(selectedTask.dueDate) || 'No due date'}</div>
              </div>
              <div style={{ paddingTop:'12px', borderTop:'1px solid var(--theme-border)' }}>
                <Link to={`/tasks?id=${selectedTask.id}`} onClick={() => setSelectedTask(null)}
                  style={{ display:'block', textAlign:'center', padding:'8px 16px', borderRadius:'4px', backgroundColor:'#818cf8', color:'#fff', fontSize:'13px', fontWeight:600, textDecoration:'none' }}>
                  Open Full Task
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ═══ MEETING MODAL ════════════════════════════════════════ */}
      {selectedMeeting && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setSelectedMeeting(null)}>
          <div className="rounded-xl max-w-lg w-full shadow-2xl" style={{ backgroundColor:'var(--theme-bg-tertiary)' }} onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4" style={{ borderBottom:'1px solid var(--theme-border)' }}>
              <h3 style={{ fontSize:'16px', fontWeight:600, color:'var(--theme-text-primary)', margin:0 }}>Meeting Details</h3>
              <button onClick={() => setSelectedMeeting(null)} className="p-2 rounded transition-colors" style={{ color:'var(--theme-text-muted)' }}>
                <X size={16} />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <h4 style={{ fontSize:'18px', fontWeight:600, color:'var(--theme-text-primary)', margin:0 }}>{selectedMeeting.title}</h4>
              <span style={{ display:'inline-block', padding:'3px 8px', borderRadius:'3px', fontSize:'11px', backgroundColor:'rgba(59,130,246,0.1)', color:'#3b82f6' }}>
                {selectedMeeting.type || 'Meeting'}
              </span>
              <div style={{ display:'flex', flexDirection:'column', gap:'8px', fontSize:'13px', color:'var(--theme-text-muted)' }}>
                <div style={{ display:'flex', alignItems:'center', gap:'6px' }}>
                  <Clock size={14} />
                  {new Date(selectedMeeting.startTime || (selectedMeeting as any).date || '').toLocaleString('en-US', { weekday:'long', month:'short', day:'numeric', hour:'numeric', minute:'2-digit' })}
                </div>
                {selectedMeeting.location && <div style={{ display:'flex', alignItems:'center', gap:'6px' }}><Flag size={14} />{selectedMeeting.location}</div>}
                {selectedMeeting.description && <p style={{ margin:0, fontSize:'13px' }}>{selectedMeeting.description}</p>}
              </div>
              <div style={{ paddingTop:'12px', borderTop:'1px solid var(--theme-border)' }}>
                <Link to={`/calendar?meeting=${selectedMeeting.id}`} onClick={() => setSelectedMeeting(null)}
                  style={{ display:'block', textAlign:'center', padding:'8px 16px', borderRadius:'4px', backgroundColor:'#818cf8', color:'#fff', fontSize:'13px', fontWeight:600, textDecoration:'none' }}>
                  Open in Calendar
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ═══ GAME MODAL ═══════════════════════════════════════════ */}
      {selectedGame && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4" onClick={() => setSelectedGame(null)}>
          <div className="rounded-xl max-w-4xl w-full overflow-hidden shadow-2xl" style={{ backgroundColor:'var(--theme-bg-tertiary)', maxHeight:'90vh' }} onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4" style={{ borderBottom:'1px solid var(--theme-border)' }}>
              <h3 style={{ fontSize:'16px', fontWeight:600, color:'var(--theme-text-primary)', margin:0 }}>
                {selectedGame === 'memory' ? 'Memory Master' : selectedGame === 'typing' ? 'Speed Typer' : selectedGame === 'puzzle' ? 'Logic Puzzle' : 'Knowledge Quiz'}
              </h3>
              <button onClick={() => setSelectedGame(null)} className="p-2 rounded transition-colors" style={{ color:'var(--theme-text-muted)' }}><X size={16} /></button>
            </div>
            <div className="p-4 overflow-auto" style={{ maxHeight:'calc(90vh - 80px)' }}>
              {selectedGame === 'memory'  && <MemoryGame  level={1} onComplete={() => setSelectedGame(null)} />}
              {selectedGame === 'typing'  && <TypingTest  level={1} onComplete={() => setSelectedGame(null)} />}
              {selectedGame === 'puzzle'  && <PuzzleGame  level={1} onComplete={() => setSelectedGame(null)} />}
              {selectedGame === 'quiz'    && <QuizGame    level={1} onComplete={() => setSelectedGame(null)} />}
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
