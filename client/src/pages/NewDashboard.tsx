import { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useApiOptimized as useApi } from '../hooks/useApiOptimized';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, AlertTriangle, Clock, CheckCircle, ArrowRight, Bell } from 'lucide-react';
import { AriaInput } from '@/components/Layout/AriaInput';

// ─── dept-aware chip suggestions ─────────────────────────────────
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

export default function NewDashboard() {
  const { user } = useAuth();

  // ── data fetches ──────────────────────────────────────────────
  const { data: ariaAlerts }       = useApi<any[]>('/api/aria360/alerts');
  const { data: ariaApprovals }    = useApi<any[]>('/api/aria360/approvals');
  const { data: complianceAlerts } = useApi<any[]>('/api/compliance/alerts');
  const { data: tasks }            = useApi<any[]>('/api/tasks');
  const { data: departments }      = useApi<any[]>('/api/departments');

  // ── state ──────────────────────────────────────────────────────
  const [panelOpen, setPanelOpen]     = useState(false);
  const [amaniCommand, setAmaniCommand] = useState<string | null>(null);
  const [isVisible, setIsVisible]     = useState(false);
  const [isMobile]                    = useState(() => window.innerWidth < 768);

  useEffect(() => {
    const t = setTimeout(() => setIsVisible(true), 50);
    return () => clearTimeout(t);
  }, []);

  // ── derived ───────────────────────────────────────────────────
  const safeAlerts      = Array.isArray(ariaAlerts)       ? ariaAlerts       : [];
  const safeApprovals   = Array.isArray(ariaApprovals)    ? ariaApprovals    : [];
  const safeCompliance  = Array.isArray(complianceAlerts) ? complianceAlerts : [];
  const safeTasks       = Array.isArray(tasks)            ? tasks            : [];

  const unreadAlerts    = safeAlerts.filter((a: any) => !a.isRead);
  const criticalCount   = unreadAlerts.filter((a: any) => a.severity === 'critical').length
                        + safeCompliance.filter((a: any) => a.color === 'red').length;
  const totalItems      = unreadAlerts.length + safeApprovals.length + safeCompliance.length;

  // Auto-open when critical items arrive
  useEffect(() => {
    if (criticalCount > 0) setPanelOpen(true);
  }, [criticalCount]);

  // Dept detection for chips
  const isAdminRole = ['Admin', 'Organization Owner', 'Super Admin'].includes(user?.role || '');
  const userDept = useMemo(
    () => (Array.isArray(departments) ? departments : []).find((d: any) => d.id === user?.departmentId),
    [departments, user?.departmentId],
  );
  const deptFunctions: string[] = useMemo(
    () => isAdminRole ? ['sales', 'finance', 'hr', 'operations'] : (userDept?.functions || []),
    [isAdminRole, userDept],
  );
  const primaryFunc = isAdminRole ? 'admin' : (deptFunctions[0] || 'operations');
  const chips       = DEPT_CHIPS[primaryFunc] || DEPT_CHIPS.operations;
  const firstName   = user?.name?.split(' ')[0] || 'there';

  // Tasks due today (for pending actions)
  const today = new Date();
  const tasksDueToday = safeTasks.filter((t: any) =>
    t.dueDate && new Date(t.dueDate).toDateString() === today.toDateString() && t.status !== 'Completed'
  ).slice(0, 5);

  if (isMobile) {
    return (
      <div className="min-h-full" style={{ backgroundColor: 'var(--theme-bg-secondary)' }}>
        <AriaInput key="mobile-amani" defaultExpanded={true} />
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', height: '100%', minHeight: '100vh', backgroundColor: 'var(--theme-bg-secondary)', overflow: 'hidden' }}>

      {/* ═══════════════ MAIN — Amani chat ════════════════════════ */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '0 80px', minWidth: 0 }}>
        <div className={`transition-all duration-700 ease-out ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}>

          <span style={{ display: 'block', fontSize: '20px', fontWeight: 400, color: 'var(--theme-text-secondary)', marginBottom: '8px' }}>
            Hi, {firstName}
          </span>

          <h1 style={{ fontSize: '34px', fontWeight: 400, lineHeight: 1.25, color: 'var(--theme-text-primary)', margin: '0 0 28px 0' }}>
            What can Amani help you with?
          </h1>

          <div style={{ marginBottom: '20px' }}>
            <AriaInput defaultExpanded={false} initialCommand={amaniCommand} />
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {chips.map(chip => (
              <button
                key={chip.label}
                onClick={() => setAmaniCommand(chip.command + '|' + Date.now())}
                style={{
                  padding: '7px 14px', borderRadius: '4px', fontSize: '12px',
                  fontWeight: 400, cursor: 'pointer', transition: 'all 0.15s',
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

      {/* ═══════════════ RIGHT — Collapsible insights panel ═══════ */}
      <div style={{
        width: panelOpen ? '320px' : '44px',
        flexShrink: 0,
        transition: 'width 0.22s cubic-bezier(0.4,0,0.2,1)',
        borderLeft: '1px solid var(--theme-border-subtle)',
        backgroundColor: 'var(--theme-bg-primary)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        position: 'relative',
      }}>

        {/* Toggle strip */}
        <div style={{
          position: 'absolute', top: 0, left: 0, right: 0,
          height: '52px', flexShrink: 0,
          display: 'flex', alignItems: 'center',
          padding: panelOpen ? '0 14px' : '0',
          justifyContent: panelOpen ? 'space-between' : 'center',
          borderBottom: '1px solid var(--theme-border-subtle)',
          zIndex: 10, backgroundColor: 'var(--theme-bg-primary)',
        }}>
          {panelOpen && (
            <span style={{ fontSize: '9px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.12em', color: 'var(--theme-text-dim)' }}>
              Insights
            </span>
          )}
          <button
            onClick={() => setPanelOpen(v => !v)}
            style={{
              width: '28px', height: '28px', borderRadius: '6px',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              backgroundColor: criticalCount > 0 ? 'rgba(239,68,68,0.08)' : 'transparent',
              border: criticalCount > 0 ? '1px solid rgba(239,68,68,0.25)' : '1px solid var(--theme-border)',
              cursor: 'pointer', position: 'relative', flexShrink: 0,
            }}
          >
            {panelOpen
              ? <ChevronRight size={14} color="var(--theme-text-muted)" />
              : <Bell size={13} color={criticalCount > 0 ? '#ef4444' : 'var(--theme-text-muted)'} />
            }
            {totalItems > 0 && !panelOpen && (
              <span style={{
                position: 'absolute', top: '-5px', right: '-5px',
                width: '15px', height: '15px', borderRadius: '50%',
                backgroundColor: criticalCount > 0 ? '#ef4444' : '#f59e0b',
                fontSize: '8px', color: '#fff', fontWeight: 700,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                {totalItems > 9 ? '9+' : totalItems}
              </span>
            )}
          </button>
        </div>

        {/* Panel body */}
        {panelOpen && (
          <div style={{ flex: 1, overflowY: 'auto', paddingTop: '60px', paddingBottom: '24px' }}>

            {/* ── ANALYSIS ────────────────────────────────── */}
            {(unreadAlerts.length > 0 || safeCompliance.length > 0) && (
              <section style={{ padding: '16px 14px 0' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px', marginBottom: '10px' }}>
                  <span style={{ width: '3px', height: '12px', backgroundColor: '#f59e0b', borderRadius: '2px', flexShrink: 0 }} />
                  <span style={{ fontSize: '9px', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--theme-text-muted)' }}>
                    Analysis
                  </span>
                </div>

                {/* ARIA 360 Alerts */}
                {unreadAlerts.slice(0, 5).map((alert: any) => (
                  <div key={alert.id} style={{
                    marginBottom: '8px', padding: '11px 12px', borderRadius: '8px',
                    backgroundColor: 'var(--theme-bg-secondary)',
                    border: `1px solid ${alert.severity === 'critical' ? 'rgba(239,68,68,0.2)' : 'rgba(245,158,11,0.15)'}`,
                  }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', marginBottom: '5px' }}>
                      <AlertTriangle size={12} color={alert.severity === 'critical' ? '#ef4444' : '#f59e0b'}
                        style={{ flexShrink: 0, marginTop: '2px' }} />
                      <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--theme-text-primary)', lineHeight: 1.4 }}>
                        {alert.title}
                      </span>
                    </div>
                    {alert.description && (
                      <p style={{ fontSize: '11px', color: 'var(--theme-text-muted)', margin: '0 0 7px 20px', lineHeight: 1.5 }}>
                        {alert.description.length > 110 ? alert.description.slice(0, 110) + '…' : alert.description}
                      </p>
                    )}
                    <Link to="/reports" style={{ fontSize: '11px', color: '#818cf8', textDecoration: 'none', marginLeft: '20px', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                      View Details <ArrowRight size={10} />
                    </Link>
                  </div>
                ))}

                {/* Compliance Alerts */}
                {safeCompliance.slice(0, 4).map((a: any) => (
                  <div key={a.userId} style={{
                    marginBottom: '8px', padding: '11px 12px', borderRadius: '8px',
                    backgroundColor: 'var(--theme-bg-secondary)',
                    border: `1px solid ${a.color === 'red' ? 'rgba(239,68,68,0.25)' : 'rgba(245,158,11,0.2)'}`,
                  }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', marginBottom: '5px' }}>
                      <Clock size={12} color={a.color === 'red' ? '#ef4444' : '#f59e0b'}
                        style={{ flexShrink: 0, marginTop: '2px' }} />
                      <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--theme-text-primary)', lineHeight: 1.4 }}>
                        {a.name} — Doc Expiry
                      </span>
                    </div>
                    <p style={{ fontSize: '11px', color: 'var(--theme-text-muted)', margin: '0 0 7px 20px', lineHeight: 1.5 }}>
                      {[
                        a.reraDays !== null && a.reraDays <= 60 && `RERA: ${a.reraDays}d`,
                        a.eidDays  !== null && a.eidDays  <= 60 && `EID: ${a.eidDays}d`,
                        a.visaDays !== null && a.visaDays <= 60 && `Visa: ${a.visaDays}d`,
                      ].filter(Boolean).join(' · ')}
                    </p>
                    <Link to="/users" style={{ fontSize: '11px', color: '#818cf8', textDecoration: 'none', marginLeft: '20px', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                      Update Docs <ArrowRight size={10} />
                    </Link>
                  </div>
                ))}
              </section>
            )}

            {/* ── PENDING ACTIONS ──────────────────────────── */}
            {(safeApprovals.length > 0 || tasksDueToday.length > 0) && (
              <section style={{ padding: '16px 14px 0' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px', marginBottom: '10px' }}>
                  <span style={{ width: '3px', height: '12px', backgroundColor: '#818cf8', borderRadius: '2px', flexShrink: 0 }} />
                  <span style={{ fontSize: '9px', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--theme-text-muted)' }}>
                    Pending Actions
                  </span>
                  <button onClick={() => { }} style={{ marginLeft: 'auto', padding: '0', background: 'none', border: 'none', cursor: 'pointer' }}>
                    <ChevronRight size={13} color="var(--theme-text-dim)" />
                  </button>
                </div>

                {/* Approvals */}
                {safeApprovals.slice(0, 3).map((a: any) => (
                  <div key={a.id} style={{
                    marginBottom: '8px', padding: '10px 12px', borderRadius: '8px',
                    backgroundColor: 'var(--theme-bg-secondary)', border: '1px solid rgba(129,140,248,0.15)',
                    display: 'flex', alignItems: 'flex-start', gap: '8px',
                  }}>
                    <CheckCircle size={12} color="#818cf8" style={{ flexShrink: 0, marginTop: '2px' }} />
                    <div style={{ minWidth: 0 }}>
                      <p style={{ fontSize: '12px', fontWeight: 600, color: 'var(--theme-text-primary)', margin: '0 0 3px', lineHeight: 1.3 }}>
                        {a.title || 'Approval required'}
                      </p>
                      <p style={{ fontSize: '11px', color: 'var(--theme-text-muted)', margin: 0, lineHeight: 1.4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {a.description || a.type || ''}
                      </p>
                    </div>
                  </div>
                ))}

                {/* Tasks due today */}
                {tasksDueToday.map((t: any) => (
                  <div key={t.id} style={{
                    marginBottom: '8px', padding: '10px 12px', borderRadius: '8px',
                    backgroundColor: 'var(--theme-bg-secondary)',
                    border: `1px solid ${t.priority === 'High' ? 'rgba(239,68,68,0.2)' : 'rgba(245,158,11,0.15)'}`,
                    display: 'flex', alignItems: 'flex-start', gap: '8px',
                  }}>
                    <span style={{
                      width: '6px', height: '6px', borderRadius: '50%', flexShrink: 0, marginTop: '4px',
                      backgroundColor: t.priority === 'High' ? '#ef4444' : '#f59e0b',
                    }} />
                    <div style={{ minWidth: 0 }}>
                      <p style={{ fontSize: '12px', fontWeight: 600, color: 'var(--theme-text-primary)', margin: '0 0 2px', lineHeight: 1.3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {t.title}
                      </p>
                      <p style={{ fontSize: '11px', color: 'var(--theme-text-muted)', margin: 0 }}>
                        Due today · {t.priority || 'Normal'}
                      </p>
                    </div>
                  </div>
                ))}

                {(safeApprovals.length > 3 || tasksDueToday.length > 5) && (
                  <p style={{ fontSize: '11px', color: '#818cf8', textAlign: 'center', margin: '6px 0 0', cursor: 'pointer' }}>
                    + {(safeApprovals.length - 3) + Math.max(0, tasksDueToday.length - 5)} more items
                  </p>
                )}
              </section>
            )}

            {/* Empty state */}
            {totalItems === 0 && (
              <div style={{ padding: '40px 16px', textAlign: 'center' }}>
                <CheckCircle size={28} color="#22c55e" style={{ margin: '0 auto 10px' }} />
                <p style={{ fontSize: '12px', color: 'var(--theme-text-muted)', margin: 0, lineHeight: 1.5 }}>
                  All clear — no pending alerts or actions.
                </p>
              </div>
            )}

          </div>
        )}
      </div>

    </div>
  );
}
