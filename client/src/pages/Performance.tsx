import { useState, useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useApi } from '../hooks/useApi';
import { startOfMonth, endOfMonth, subDays, format } from 'date-fns';
import TimeFilter, { TimeRange } from '../components/TimeFilter';
import {
  CheckCircle2, Star, DollarSign, Briefcase, Clock,
  Target, BarChart2, Activity, AlertCircle, Zap, Download,
} from 'lucide-react';
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';

// ── Scoring (mirrors shared/performanceScoring.ts) ─────────────────────────────
function calcScore(tasks: any[]) {
  let pts = 0, ratingBonus = 0, timeBonus = 0;
  let totalRating = 0, ratedCount = 0, onTime = 0, done = 0;
  let salesCount = 0, opsCount = 0;

  for (const t of tasks) {
    if (t.status !== 'Completed') continue;
    done++;
    let tp = 0;
    if (t.type === 'Sales') {
      salesCount++;
      const amt = parseFloat(t.salesApproved || '0');
      tp = amt >= 100000 ? 70 : amt >= 50000 ? 60 : amt >= 10000 ? 50 : Math.round((amt / 10000) * 50);
    } else {
      opsCount++;
      const d = (t.difficulty || 'simple').toLowerCase();
      tp = d === 'hard' ? 50 : d === 'medium' ? 40 : 30;
    }
    pts += tp;
    if (t.rating > 0) { ratingBonus += t.rating * 3; totalRating += t.rating; ratedCount++; }
    if (t.dueDate && t.completedAt && new Date(t.completedAt) <= new Date(t.dueDate)) {
      timeBonus += 15; onTime++;
    }
  }

  const total = pts + ratingBonus + timeBonus;
  const max = done * 100;
  const pct = max > 0 ? Math.min(100, Math.round((total / max) * 100)) : 0;
  const avgRating = ratedCount > 0 ? Math.round((totalRating / ratedCount) * 10) / 10 : 0;
  const onTimePct = done > 0 ? Math.round((onTime / done) * 100) : 0;

  let grade = 'N/A';
  if (pct >= 90) grade = 'A+';
  else if (pct >= 85) grade = 'A';
  else if (pct >= 80) grade = 'A-';
  else if (pct >= 75) grade = 'B+';
  else if (pct >= 70) grade = 'B';
  else if (pct >= 65) grade = 'B-';
  else if (pct >= 60) grade = 'C+';
  else if (pct >= 55) grade = 'C';
  else if (pct >= 50) grade = 'C-';
  else if (done > 0) grade = 'D';

  return { total, pts, ratingBonus, timeBonus, max, pct, grade, avgRating, onTimePct, salesCount, opsCount, done };
}

// ── Stage probabilities (from STAGE_PROBABILITY in shared/schema.ts) ──────────
const STAGE_PROB: Record<string, Record<string, number>> = {
  secondary_market: { offer_made: 0.4, negotiation: 0.6, offer_accepted: 0.7, contract_a_signed: 0.75, mou_signed: 0.85, deposit_collected: 0.9, dld_transfer: 0.95, commission_received: 1.0 },
  off_plan:         { unit_reserved: 0.3, booking_form_signed: 0.5, oqood_issued: 0.65, spa_signed: 0.75, installment_tracking: 0.85, handover: 0.95, commission_paid: 1.0 },
  rental:           { viewing_scheduled: 0.2, offer_submitted: 0.5, offer_accepted: 0.7, tenancy_contract_signed: 0.9, commission_received: 1.0 },
};

const STAGE_LABELS: Record<string, string> = {
  offer_made: 'Offer Made', negotiation: 'Negotiation', offer_accepted: 'Offer Accepted',
  contract_a_signed: 'Contract A', mou_signed: 'MOU Signed', deposit_collected: 'Deposit',
  dld_transfer: 'DLD Transfer', commission_received: 'Commission Rcvd',
  unit_reserved: 'Reserved', booking_form_signed: 'Booking Form', oqood_issued: 'Oqood',
  spa_signed: 'SPA Signed', installment_tracking: 'Installments', handover: 'Handover',
  commission_paid: 'Commission Paid', viewing_scheduled: 'Viewing', offer_submitted: 'Offer',
  tenancy_contract_signed: 'Contract Signed', closed_won: 'Closed Won', closed: 'Closed', closed_lost: 'Lost',
};

// ── Formatting helpers ─────────────────────────────────────────────────────────
const fmtAED = (n: number) =>
  n >= 1_000_000 ? `AED ${(n / 1_000_000).toFixed(1)}M`
  : n >= 1_000   ? `AED ${(n / 1_000).toFixed(0)}K`
  : `AED ${Math.round(n).toLocaleString()}`;

const fmtShort = (n: number) =>
  n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M`
  : n >= 1_000   ? `${(n / 1_000).toFixed(0)}K`
  : Math.round(n).toLocaleString();

const CLOSED_STAGES = new Set(['closed_won', 'closed', 'closed_lost']);

// ── Component ──────────────────────────────────────────────────────────────────
export default function Performance() {
  const { user } = useAuth();
  const [timeRange, setTimeRange] = useState<TimeRange>({
    startDate: startOfMonth(new Date()),
    endDate: endOfMonth(new Date()),
    label: 'This Month',
  });

  const { data: allTasks }       = useApi('/api/tasks');
  const { data: allDeals }       = useApi('/api/deals');
  const { data: allLeads }       = useApi('/api/leads');
  const { data: allCommissions } = useApi('/api/commissions');

  // ── Scoped to current user ──────────────────────────────────────────────────
  const myTasks = useMemo(
    () => (allTasks || []).filter((t: any) => t.assigneeId === user?.id),
    [allTasks, user],
  );
  const myDeals = useMemo(
    () => (allDeals || []).filter((d: any) => d.assignedUserId === user?.id),
    [allDeals, user],
  );
  const myLeads = useMemo(
    () => (allLeads || []).filter((l: any) => l.assignedToId === user?.id || l.assignedUserId === user?.id),
    [allLeads, user],
  );
  const myDealIds = useMemo(() => new Set(myDeals.map((d: any) => d.id)), [myDeals]);
  const myCommissions = useMemo(
    () => (allCommissions || []).filter((c: any) => myDealIds.has(c.dealId)),
    [allCommissions, myDealIds],
  );

  // ── Time-range filtered tasks ───────────────────────────────────────────────
  const tasksInRange = useMemo(
    () => myTasks.filter((t: any) => {
      const d = new Date(t.createdAt);
      return d >= timeRange.startDate && d <= timeRange.endDate;
    }),
    [myTasks, timeRange],
  );

  const completedInRange = useMemo(() => tasksInRange.filter((t: any) => t.status === 'Completed'), [tasksInRange]);
  const pendingInRange   = useMemo(() => tasksInRange.filter((t: any) => t.status === 'Pending'), [tasksInRange]);
  const inProgInRange    = useMemo(() => tasksInRange.filter((t: any) => t.status === 'In Progress'), [tasksInRange]);
  const overdueInRange   = useMemo(
    () => tasksInRange.filter((t: any) => t.status !== 'Completed' && t.dueDate && new Date(t.dueDate) < new Date()),
    [tasksInRange],
  );

  // ── Performance score ───────────────────────────────────────────────────────
  const score = useMemo(() => calcScore(tasksInRange), [tasksInRange]);

  // ── Revenue from sales tasks ────────────────────────────────────────────────
  const approvedRevenue = useMemo(
    () => tasksInRange
      .filter((t: any) => t.type === 'Sales' && parseFloat(t.salesApproved || '0') > 0)
      .reduce((s: number, t: any) => s + parseFloat(t.salesApproved), 0),
    [tasksInRange],
  );
  const pendingRevenue = useMemo(
    () => tasksInRange
      .filter((t: any) => t.type === 'Sales' && parseFloat(t.salesAchieved || '0') > parseFloat(t.salesApproved || '0'))
      .reduce((s: number, t: any) => s + parseFloat(t.salesAchieved || '0') - parseFloat(t.salesApproved || '0'), 0),
    [tasksInRange],
  );

  // ── Deals ───────────────────────────────────────────────────────────────────
  const activeDeals  = useMemo(() => myDeals.filter((d: any) => !CLOSED_STAGES.has(d.stage)), [myDeals]);
  const wonDeals     = useMemo(() => myDeals.filter((d: any) => d.stage === 'closed_won' || d.stage === 'closed'), [myDeals]);
  const pipelineValue = useMemo(
    () => activeDeals.reduce((s: number, d: any) => s + parseFloat(d.dealValue || '0') * (STAGE_PROB[d.dealType]?.[d.stage] || 0), 0),
    [activeDeals],
  );

  // Deals grouped by stage label
  const dealsByStage = useMemo(() => {
    const map: Record<string, { count: number; value: number }> = {};
    activeDeals.forEach((d: any) => {
      const lbl = STAGE_LABELS[d.stage] || d.stage;
      if (!map[lbl]) map[lbl] = { count: 0, value: 0 };
      map[lbl].count++;
      map[lbl].value += parseFloat(d.dealValue || '0');
    });
    return Object.entries(map).map(([stage, v]) => ({ stage, ...v }));
  }, [activeDeals]);

  // ── Commissions ─────────────────────────────────────────────────────────────
  const commPaid     = useMemo(() => myCommissions.filter((c: any) => c.status === 'paid').reduce((s: number, c: any) => s + parseFloat(c.agentShare || '0'), 0), [myCommissions]);
  const commExpected = useMemo(() => myCommissions.filter((c: any) => c.status !== 'paid').reduce((s: number, c: any) => s + parseFloat(c.agentShare || '0'), 0), [myCommissions]);

  // ── Leads ───────────────────────────────────────────────────────────────────
  const hotLeads       = useMemo(() => myLeads.filter((l: any) => l.temperature === 'hot').length, [myLeads]);
  const qualifiedLeads = useMemo(() => myLeads.filter((l: any) => l.stage === 'qualified').length, [myLeads]);

  // ── 7-day activity chart ────────────────────────────────────────────────────
  const activityData = useMemo(() =>
    Array.from({ length: 7 }, (_, i) => {
      const d  = subDays(new Date(), 6 - i);
      const ds = format(d, 'yyyy-MM-dd');
      return {
        day:       format(d, 'EEE'),
        assigned:  myTasks.filter((t: any) => format(new Date(t.createdAt), 'yyyy-MM-dd') === ds).length,
        completed: myTasks.filter((t: any) => t.completedAt && format(new Date(t.completedAt), 'yyyy-MM-dd') === ds).length,
      };
    }),
    [myTasks],
  );

  // ── Task type breakdown ─────────────────────────────────────────────────────
  const typeBreakdown = useMemo(() => {
    const map: Record<string, { total: number; done: number; rev: number }> = {};
    tasksInRange.forEach((t: any) => {
      const type = t.type || 'Other';
      if (!map[type]) map[type] = { total: 0, done: 0, rev: 0 };
      map[type].total++;
      if (t.status === 'Completed') {
        map[type].done++;
        if (type === 'Sales') map[type].rev += parseFloat(t.salesApproved || '0');
      }
    });
    return Object.entries(map)
      .map(([type, v]) => ({ type, ...v, rate: v.total > 0 ? Math.round((v.done / v.total) * 100) : 0 }))
      .sort((a, b) => b.total - a.total);
  }, [tasksInRange]);

  // ── Derived ─────────────────────────────────────────────────────────────────
  const completionRate = tasksInRange.length > 0 ? Math.round((completedInRange.length / tasksInRange.length) * 100) : 0;
  const gradeColor =
    score.grade.startsWith('A') ? '#10b981'
    : score.grade.startsWith('B') ? '#3b82f6'
    : score.grade.startsWith('C') ? '#f59e0b'
    : score.grade === 'N/A'       ? 'var(--theme-text-dim)'
    : '#ef4444';

  // ── Export ──────────────────────────────────────────────────────────────────
  const exportReport = async () => {
    try {
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF();
      doc.setFontSize(20); doc.text('Al Basel Group — Performance Report', 20, 20);
      doc.setFontSize(11);
      doc.text(`Employee: ${user?.name || 'N/A'}`, 20, 40);
      doc.text(`Role: ${user?.role || 'N/A'}`, 20, 52);
      doc.text(`Period: ${timeRange.label}`, 20, 64);
      doc.text(`Generated: ${new Date().toLocaleDateString('en-GB')}`, 20, 76);
      doc.setFontSize(14); doc.text('Summary', 20, 94);
      doc.setFontSize(11);
      const lines = [
        `Score: ${score.pct}% (Grade: ${score.grade})`,
        `Task Completion: ${completedInRange.length} / ${tasksInRange.length} (${completionRate}%)`,
        `Average Rating: ${score.avgRating} / 5`,
        `On-Time Delivery: ${score.onTimePct}%`,
        `Approved Revenue: AED ${approvedRevenue.toLocaleString()}`,
        `Active Deals: ${activeDeals.length}  |  Pipeline: ${fmtAED(pipelineValue)}`,
        `Commission Paid: AED ${commPaid.toLocaleString()}`,
        `My Leads: ${myLeads.length}  |  Hot: ${hotLeads}  |  Qualified: ${qualifiedLeads}`,
      ];
      lines.forEach((l, i) => doc.text(l, 20, 110 + i * 14));
      doc.save(`performance-${user?.name?.replace(/\s+/g, '-')}-${new Date().toISOString().split('T')[0]}.pdf`);
    } catch (e) { console.error(e); }
  };

  // ──────────────────────────────────────────────────────────────────────────────
  return (
    <div className="p-6 max-w-[1400px] mx-auto space-y-6">

      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold" style={{ color: 'var(--theme-text-primary)' }}>My Performance</h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--theme-text-muted)' }}>
            {user?.name} · {user?.role} · {timeRange.label}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <TimeFilter onTimeRangeChange={setTimeRange} currentRange={timeRange} />
          <button
            onClick={exportReport}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors"
            style={{ backgroundColor: 'var(--theme-bg-secondary)', color: 'var(--theme-text-muted)', border: '1px solid var(--theme-border-subtle)' }}
          >
            <Download size={14} /> Export Report
          </button>
        </div>
      </div>

      {/* ── KPI Strip ── */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">

        {/* Score */}
        <KpiCard
          label="Performance Score"
          value={`${score.pct}%`}
          sub={`${score.total} pts earned`}
          badge={score.grade}
          badgeColor={gradeColor}
          progress={score.pct}
          progressColor={gradeColor}
          icon={<Target size={14} style={{ color: gradeColor }} />}
        />

        {/* Task Completion */}
        <KpiCard
          label="Tasks Completed"
          value={`${completedInRange.length}`}
          valueSuffix={` / ${tasksInRange.length}`}
          sub={`${completionRate}% completion rate`}
          progress={completionRate}
          progressColor="#10b981"
          icon={<CheckCircle2 size={14} style={{ color: '#10b981' }} />}
        />

        {/* Rating */}
        <KpiCard
          label="Avg Task Rating"
          value={`${score.avgRating}`}
          valueSuffix=" / 5"
          sub={`${score.onTimePct}% on-time delivery`}
          progress={score.avgRating * 20}
          progressColor="#f59e0b"
          icon={<Star size={14} fill="#f59e0b" style={{ color: '#f59e0b' }} />}
          extra={
            <div className="flex gap-0.5 mt-2">
              {[1, 2, 3, 4, 5].map(s => (
                <div key={s} className="h-1 flex-1 rounded-full" style={{ background: s <= Math.round(score.avgRating) ? '#f59e0b' : 'var(--theme-bg-active)' }} />
              ))}
            </div>
          }
        />

        {/* Revenue */}
        <KpiCard
          label="Approved Revenue"
          value={`AED ${fmtShort(approvedRevenue)}`}
          sub={pendingRevenue > 0 ? `${fmtAED(pendingRevenue)} pending approval` : `${score.salesCount} sales tasks`}
          subColor={pendingRevenue > 0 ? '#f59e0b' : undefined}
          progress={approvedRevenue > 0 ? 80 : 0}
          progressColor="#8b5cf6"
          icon={<DollarSign size={14} style={{ color: '#8b5cf6' }} />}
        />

        {/* Pipeline */}
        <KpiCard
          label="Deal Pipeline"
          value={`${activeDeals.length}`}
          valueSuffix=" active"
          sub={`${fmtAED(pipelineValue)} weighted`}
          subColor="#06b6d4"
          progress={activeDeals.length > 0 ? Math.min(100, activeDeals.length * 10) : 0}
          progressColor="#06b6d4"
          icon={<Briefcase size={14} style={{ color: '#06b6d4' }} />}
          extra={wonDeals.length > 0 ? (
            <p className="text-[11px] mt-1" style={{ color: '#10b981' }}>{wonDeals.length} closed won</p>
          ) : undefined}
        />
      </div>

      {/* ── Score Breakdown + Status ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

        {/* Score breakdown */}
        <div className="lg:col-span-2 rounded-xl p-5" style={{ border: '1px solid var(--theme-border-subtle)', background: 'var(--theme-card-bg)' }}>
          <h3 className="text-sm font-semibold mb-1" style={{ color: 'var(--theme-text-primary)' }}>Score Breakdown</h3>
          <p className="text-xs mb-5" style={{ color: 'var(--theme-text-dim)' }}>
            Based on {score.done} completed task{score.done !== 1 ? 's' : ''} — {score.salesCount} sales · {score.opsCount} operations
          </p>

          <div className="space-y-5">
            {[
              {
                label: 'Task Points',
                hint: `${score.salesCount} sales + ${score.opsCount} ops (30–70 pts each)`,
                val: score.pts,
                max: score.done * 70,
                color: '#3b82f6',
              },
              {
                label: 'Quality Bonus',
                hint: `Avg rating ${score.avgRating}/5 · 3 pts per star`,
                val: score.ratingBonus,
                max: score.done * 15,
                color: '#f59e0b',
              },
              {
                label: 'Timeliness Bonus',
                hint: `${score.onTimePct}% on-time · 15 pts per on-time task`,
                val: score.timeBonus,
                max: score.done * 15,
                color: '#10b981',
              },
            ].map(row => {
              const rowPct = row.max > 0 ? Math.min(100, Math.round((row.val / row.max) * 100)) : 0;
              return (
                <div key={row.label}>
                  <div className="flex items-center justify-between mb-2">
                    <div>
                      <span className="text-sm font-medium" style={{ color: 'var(--theme-text-secondary)' }}>{row.label}</span>
                      <span className="ml-2 text-xs" style={{ color: 'var(--theme-text-dim)' }}>{row.hint}</span>
                    </div>
                    <span className="text-sm font-bold tabular-nums" style={{ color: row.color }}>{row.val} pts</span>
                  </div>
                  <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--theme-bg-active)' }}>
                    <div className="h-full rounded-full transition-all duration-500" style={{ width: `${rowPct}%`, background: row.color }} />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-6 pt-4 flex items-center justify-between" style={{ borderTop: '1px solid var(--theme-border-subtle)' }}>
            <span className="text-sm font-medium" style={{ color: 'var(--theme-text-secondary)' }}>
              Total: <strong>{score.total}</strong> / {score.max} pts
            </span>
            <div className="flex items-center gap-3">
              <div className="h-2 w-28 rounded-full overflow-hidden" style={{ background: 'var(--theme-bg-active)' }}>
                <div className="h-full rounded-full" style={{ width: `${score.pct}%`, background: gradeColor }} />
              </div>
              <span className="text-base font-bold" style={{ color: gradeColor }}>
                {score.pct}% — Grade {score.grade}
              </span>
            </div>
          </div>
        </div>

        {/* Status overview */}
        <div className="rounded-xl p-5 flex flex-col gap-0" style={{ border: '1px solid var(--theme-border-subtle)', background: 'var(--theme-card-bg)' }}>
          <h3 className="text-sm font-semibold mb-4" style={{ color: 'var(--theme-text-primary)' }}>Status Overview</h3>

          <div className="space-y-3">
            {[
              { label: 'Completed',   val: completedInRange.length, icon: <CheckCircle2 size={14} />, color: '#10b981' },
              { label: 'In Progress', val: inProgInRange.length,    icon: <Activity size={14} />,     color: '#3b82f6' },
              { label: 'Pending',     val: pendingInRange.length,   icon: <Clock size={14} />,        color: '#f59e0b' },
              { label: 'Overdue',     val: overdueInRange.length,   icon: <AlertCircle size={14} />,  color: '#ef4444' },
            ].map(item => (
              <div key={item.label} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span style={{ color: item.color }}>{item.icon}</span>
                  <span className="text-sm" style={{ color: 'var(--theme-text-secondary)' }}>{item.label}</span>
                </div>
                <span className="text-sm font-semibold tabular-nums" style={{ color: 'var(--theme-text-primary)' }}>{item.val}</span>
              </div>
            ))}
          </div>

          {myLeads.length > 0 && (
            <div className="mt-4 pt-4 space-y-3" style={{ borderTop: '1px solid var(--theme-border-subtle)' }}>
              <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--theme-text-dim)' }}>My Leads</p>
              {[
                { label: 'Total Leads', val: myLeads.length, icon: <BarChart2 size={14} />, color: 'var(--theme-text-muted)' },
                { label: 'Hot Leads',   val: hotLeads,        icon: <Zap size={14} />,      color: '#f97316' },
                { label: 'Qualified',   val: qualifiedLeads,  icon: <Target size={14} />,   color: '#8b5cf6' },
              ].map(item => (
                <div key={item.label} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span style={{ color: item.color }}>{item.icon}</span>
                    <span className="text-sm" style={{ color: 'var(--theme-text-secondary)' }}>{item.label}</span>
                  </div>
                  <span className="text-sm font-semibold tabular-nums" style={{ color: 'var(--theme-text-primary)' }}>{item.val}</span>
                </div>
              ))}
            </div>
          )}

          {(commPaid > 0 || commExpected > 0) && (
            <div className="mt-4 pt-4 space-y-2" style={{ borderTop: '1px solid var(--theme-border-subtle)' }}>
              <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--theme-text-dim)' }}>Commission</p>
              {commPaid > 0 && (
                <div className="flex justify-between text-sm">
                  <span style={{ color: 'var(--theme-text-muted)' }}>Paid</span>
                  <span className="font-semibold" style={{ color: '#10b981' }}>{fmtAED(commPaid)}</span>
                </div>
              )}
              {commExpected > 0 && (
                <div className="flex justify-between text-sm">
                  <span style={{ color: 'var(--theme-text-muted)' }}>Expected</span>
                  <span className="font-semibold" style={{ color: '#f59e0b' }}>{fmtAED(commExpected)}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── Charts ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

        {/* 7-day activity */}
        <div className="rounded-xl p-5" style={{ border: '1px solid var(--theme-border-subtle)', background: 'var(--theme-card-bg)' }}>
          <h3 className="text-sm font-semibold" style={{ color: 'var(--theme-text-primary)' }}>Daily Activity</h3>
          <p className="text-xs mt-0.5 mb-4" style={{ color: 'var(--theme-text-dim)' }}>Tasks assigned vs completed — last 7 days</p>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={activityData} margin={{ top: 4, right: 4, left: -22, bottom: 0 }}>
                <defs>
                  <linearGradient id="gA" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#10b981" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gC" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#3b82f6" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--theme-border-subtle)" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: 'var(--theme-text-dim)' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--theme-text-dim)' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ background: 'var(--theme-card-bg)', border: '1px solid var(--theme-border-subtle)', borderRadius: 8, fontSize: 12 }}
                  labelStyle={{ color: 'var(--theme-text-secondary)' }}
                />
                <Area type="monotone" dataKey="assigned"  name="Assigned"  stroke="#10b981" strokeWidth={2} fill="url(#gA)" dot={false} />
                <Area type="monotone" dataKey="completed" name="Completed" stroke="#3b82f6" strokeWidth={2} fill="url(#gC)" dot={{ r: 3, fill: '#3b82f6', strokeWidth: 0 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="flex gap-4 mt-2">
            {[{ c: '#10b981', l: 'Assigned' }, { c: '#3b82f6', l: 'Completed' }].map(l => (
              <div key={l.l} className="flex items-center gap-1.5">
                <div className="w-3 h-0.5 rounded" style={{ background: l.c }} />
                <span className="text-[11px]" style={{ color: 'var(--theme-text-dim)' }}>{l.l}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Task type breakdown */}
        <div className="rounded-xl p-5" style={{ border: '1px solid var(--theme-border-subtle)', background: 'var(--theme-card-bg)' }}>
          <h3 className="text-sm font-semibold" style={{ color: 'var(--theme-text-primary)' }}>Task Breakdown</h3>
          <p className="text-xs mt-0.5 mb-4" style={{ color: 'var(--theme-text-dim)' }}>By type — completion rate and revenue</p>
          {typeBreakdown.length === 0 ? (
            <div className="h-52 flex items-center justify-center">
              <p className="text-sm" style={{ color: 'var(--theme-text-dim)' }}>No tasks in this period</p>
            </div>
          ) : (
            <div className="space-y-4">
              {typeBreakdown.map(item => {
                const isSales = item.type === 'Sales';
                const color = isSales ? '#8b5cf6' : item.type === 'Operations' ? '#3b82f6' : '#06b6d4';
                return (
                  <div key={item.type}>
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs px-2 py-0.5 rounded-md font-medium"
                          style={{ color, background: color + '18' }}>
                          {item.type}
                        </span>
                        <span className="text-xs" style={{ color: 'var(--theme-text-dim)' }}>
                          {item.done}/{item.total} completed
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-sm font-semibold" style={{ color: 'var(--theme-text-primary)' }}>{item.rate}%</span>
                        {item.rev > 0 && (
                          <span className="ml-2 text-xs font-medium" style={{ color: '#8b5cf6' }}>{fmtAED(item.rev)}</span>
                        )}
                      </div>
                    </div>
                    <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--theme-bg-active)' }}>
                      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${item.rate}%`, background: color }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ── Deal Pipeline (only if user has active deals) ── */}
      {activeDeals.length > 0 && (
        <div className="rounded-xl p-5" style={{ border: '1px solid var(--theme-border-subtle)', background: 'var(--theme-card-bg)' }}>
          <div className="flex items-start justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold" style={{ color: 'var(--theme-text-primary)' }}>My Deal Pipeline</h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--theme-text-dim)' }}>
                {activeDeals.length} active deal{activeDeals.length !== 1 ? 's' : ''} · {fmtAED(pipelineValue)} weighted pipeline value
              </p>
            </div>
          </div>
          <div className="flex gap-2 flex-wrap">
            {dealsByStage.map(({ stage, count, value }) => (
              <div key={stage} className="flex-1 min-w-[110px] rounded-lg p-3 text-center"
                style={{ background: 'var(--theme-bg-secondary)', border: '1px solid var(--theme-border-subtle)' }}>
                <p className="text-xl font-bold" style={{ color: 'var(--theme-text-primary)' }}>{count}</p>
                <p className="text-xs font-medium mt-0.5 leading-tight" style={{ color: 'var(--theme-text-secondary)' }}>{stage}</p>
                {value > 0 && (
                  <p className="text-[10px] mt-1.5" style={{ color: 'var(--theme-text-dim)' }}>{fmtAED(value)}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Recent Tasks ── */}
      <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--theme-border-subtle)' }}>
        <div className="px-5 py-3.5 flex items-center justify-between"
          style={{ background: 'var(--theme-bg-secondary)', borderBottom: '1px solid var(--theme-border-subtle)' }}>
          <div>
            <h3 className="text-sm font-semibold" style={{ color: 'var(--theme-text-primary)' }}>Recent Tasks</h3>
            <p className="text-xs mt-0.5" style={{ color: 'var(--theme-text-dim)' }}>{myTasks.length} total assigned all-time</p>
          </div>
        </div>

        {myTasks.length === 0 ? (
          <div className="py-12 text-center">
            <BarChart2 size={32} className="mx-auto mb-2" style={{ color: 'var(--theme-text-dim)' }} />
            <p className="text-sm" style={{ color: 'var(--theme-text-secondary)' }}>No tasks assigned yet</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom: '1px solid var(--theme-border-subtle)', background: 'var(--theme-bg-tertiary)' }}>
                  {['Task', 'Type', 'Priority', 'Status', 'Rating', 'Due'].map(h => (
                    <th key={h} className="px-5 py-2.5 text-left text-xs font-semibold uppercase tracking-wider"
                      style={{ color: 'var(--theme-text-dim)' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {myTasks.slice(0, 12).map((task: any, i: number) => {
                  const sc = task.status === 'Completed' ? '#10b981' : task.status === 'In Progress' ? '#3b82f6' : '#f59e0b';
                  const overdue = task.status !== 'Completed' && task.dueDate && new Date(task.dueDate) < new Date();
                  const isSales = task.type === 'Sales';
                  const typeColor = isSales ? '#8b5cf6' : '#3b82f6';
                  return (
                    <tr key={task.id}
                      style={{ borderBottom: i < Math.min(myTasks.length, 12) - 1 ? '1px solid var(--theme-border-subtle)' : 'none' }}>
                      <td className="px-5 py-3">
                        <p className="font-medium truncate max-w-[220px]" style={{ color: 'var(--theme-text-primary)' }}>{task.title}</p>
                        {isSales && parseFloat(task.salesApproved || '0') > 0 && (
                          <p className="text-xs mt-0.5" style={{ color: '#8b5cf6' }}>{fmtAED(parseFloat(task.salesApproved))}</p>
                        )}
                      </td>
                      <td className="px-5 py-3">
                        <span className="text-xs px-2 py-0.5 rounded-md font-medium"
                          style={{ color: typeColor, background: typeColor + '18' }}>
                          {task.type || '—'}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <span className="text-xs font-medium" style={{
                          color: task.priority === 'Critical' ? '#ef4444'
                            : task.priority === 'High' ? '#f97316'
                            : task.priority === 'Medium' ? '#f59e0b'
                            : 'var(--theme-text-dim)',
                        }}>
                          {task.priority || '—'}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <span className="text-xs px-2 py-0.5 rounded-full font-medium"
                          style={{ background: sc + '20', color: sc }}>
                          {task.status}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        {task.rating > 0 ? (
                          <div className="flex items-center gap-1">
                            <Star size={11} fill="#f59e0b" style={{ color: '#f59e0b' }} />
                            <span className="text-xs font-medium" style={{ color: 'var(--theme-text-secondary)' }}>{task.rating}/5</span>
                          </div>
                        ) : (
                          <span className="text-xs" style={{ color: 'var(--theme-text-dim)' }}>—</span>
                        )}
                      </td>
                      <td className="px-5 py-3">
                        <span className="text-xs" style={{ color: overdue ? '#ef4444' : 'var(--theme-text-muted)' }}>
                          {task.dueDate
                            ? new Date(task.dueDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })
                            : '—'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  );
}

// ── KpiCard ────────────────────────────────────────────────────────────────────
function KpiCard({ label, value, valueSuffix, sub, subColor, badge, badgeColor, progress, progressColor, icon, extra }: {
  label: string;
  value: string;
  valueSuffix?: string;
  sub: string;
  subColor?: string;
  badge?: string;
  badgeColor?: string;
  progress: number;
  progressColor: string;
  icon: React.ReactNode;
  extra?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl p-4" style={{ border: '1px solid var(--theme-border-subtle)', background: 'var(--theme-card-bg)' }}>
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--theme-text-dim)' }}>{label}</span>
        {badge
          ? <span className="text-sm font-bold px-2 py-0.5 rounded-md" style={{ color: badgeColor, background: (badgeColor || '#999') + '18' }}>{badge}</span>
          : icon}
      </div>
      <p className="text-2xl font-bold" style={{ color: 'var(--theme-text-primary)' }}>
        {value}
        {valueSuffix && <span className="text-sm font-normal" style={{ color: 'var(--theme-text-dim)' }}>{valueSuffix}</span>}
      </p>
      <p className="text-xs mt-1" style={{ color: subColor || 'var(--theme-text-dim)' }}>{sub}</p>
      {extra}
      <div className="mt-3 h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--theme-bg-active)' }}>
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(100, Math.max(0, progress))}%`, background: progressColor }} />
      </div>
    </div>
  );
}
