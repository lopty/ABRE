import { useState, useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useApi } from '../hooks/useApi';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { startOfMonth, endOfMonth, subDays, format } from 'date-fns';
import TimeFilter, { TimeRange } from '../components/TimeFilter';
import {
  CheckCircle2, Star, DollarSign, Briefcase, Clock,
  Target, BarChart2, Activity, AlertCircle, Zap, Download,
  TrendingUp, Building2, Users,
} from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';

// ── Formatting ─────────────────────────────────────────────────────────────────
const fmtAED = (n: number) =>
  n >= 1_000_000 ? `AED ${(n / 1_000_000).toFixed(1)}M`
  : n >= 1_000   ? `AED ${(n / 1_000).toFixed(0)}K`
  : `AED ${Math.round(n).toLocaleString()}`;

const fmtShort = (n: number) =>
  n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M`
  : n >= 1_000   ? `${(n / 1_000).toFixed(0)}K`
  : Math.round(n).toLocaleString();

// ── Stage probabilities ────────────────────────────────────────────────────────
const STAGE_PROB: Record<string, Record<string, number>> = {
  secondary_market: { offer_made: 0.4, negotiation: 0.6, offer_accepted: 0.7, contract_a_signed: 0.75, mou_signed: 0.85, deposit_collected: 0.9, dld_transfer: 0.95, commission_received: 1.0 },
  off_plan:         { unit_reserved: 0.3, booking_form_signed: 0.5, oqood_issued: 0.65, spa_signed: 0.75, installment_tracking: 0.85, handover: 0.95, commission_paid: 1.0 },
  rental:           { viewing_scheduled: 0.2, offer_submitted: 0.5, offer_accepted: 0.7, tenancy_contract_signed: 0.9, commission_received: 1.0 },
  // Car rental deal types
  daily_rental:     { inquiry: 0.3, quotation_sent: 0.5, confirmed: 0.75, active_rental: 0.9, completed: 1.0 },
  monthly_rental:   { inquiry: 0.3, quotation_sent: 0.5, confirmed: 0.75, active_rental: 0.9, completed: 1.0 },
  lease:            { inquiry: 0.3, quotation_sent: 0.5, contract_signed: 0.85, active_rental: 0.9, completed: 1.0 },
};

const STAGE_LABELS: Record<string, string> = {
  offer_made: 'Offer Made', negotiation: 'Negotiation', offer_accepted: 'Offer Accepted',
  contract_a_signed: 'Contract A', mou_signed: 'MOU Signed', deposit_collected: 'Deposit',
  dld_transfer: 'DLD Transfer', commission_received: 'Commission',
  unit_reserved: 'Reserved', booking_form_signed: 'Booking Form', oqood_issued: 'Oqood Issued',
  spa_signed: 'SPA Signed', installment_tracking: 'Installments', handover: 'Handover',
  commission_paid: 'Commission Paid', viewing_scheduled: 'Viewing', offer_submitted: 'Offer Submitted',
  tenancy_contract_signed: 'Tenancy Contract',
  // Car rental stages
  active_rental: 'Active Rental', inquiry: 'Inquiry', quotation_sent: 'Quotation',
  confirmed: 'Confirmed', completed: 'Completed', contract_signed: 'Contract Signed',
  closed_won: 'Closed Won', closed: 'Closed', closed_lost: 'Lost',
};

const DEAL_TYPE_LABELS: Record<string, string> = {
  secondary_market: 'Secondary', off_plan: 'Off-Plan', rental: 'Rental',
  daily_rental: 'Daily Rental', monthly_rental: 'Monthly Rental', lease: 'Lease',
};

const CLOSED_WON = new Set(['closed_won', 'closed']);
const CLOSED_ANY = new Set(['closed_won', 'closed', 'closed_lost']);

// ── Operations scoring (from tasks) ──────────────────────────────────────────
function calcOpsScore(tasks: any[]) {
  let pts = 0, ratingBonus = 0, timeBonus = 0;
  let totalRating = 0, ratedCount = 0, onTime = 0, done = 0;
  let salesTaskCount = 0, opsTaskCount = 0;

  for (const t of tasks) {
    if (t.status !== 'Completed') continue;
    done++;
    let tp = 0;
    if (t.type === 'Sales') {
      salesTaskCount++;
      const amt = parseFloat(t.salesApproved || '0');
      tp = amt >= 100_000 ? 70 : amt >= 50_000 ? 60 : amt >= 10_000 ? 50 : Math.round((amt / 10_000) * 50);
    } else {
      opsTaskCount++;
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
  const max   = done * 100;
  const pct   = max > 0 ? Math.min(100, Math.round((total / max) * 100)) : 0;

  return {
    total, pts, ratingBonus, timeBonus, max, pct,
    avgRating:    ratedCount > 0 ? Math.round((totalRating / ratedCount) * 10) / 10 : 0,
    onTimePct:    done > 0 ? Math.round((onTime / done) * 100) : 0,
    salesTaskCount, opsTaskCount, done,
    hasData: done > 0,
  };
}

// ── Sales scoring (from deals) ────────────────────────────────────────────────
function dealBasePoints(value: number): number {
  if (value >= 3_000_000) return 100;
  if (value >= 1_000_000) return 75;
  if (value >= 500_000)   return 55;
  if (value >= 200_000)   return 40;
  if (value >= 50_000)    return 25;
  return 15;
}

function calcSalesScore(deals: any[]) {
  let closedPts = 0, pipelinePts = 0;
  let closedCount = 0, activeCount = 0;
  let closedValue = 0, pipelineValue = 0;

  for (const d of deals) {
    const val  = parseFloat(d.finalPrice || d.dealValue || '0');
    const prob = STAGE_PROB[d.dealType]?.[d.stage] ?? 0;

    if (CLOSED_WON.has(d.stage)) {
      closedPts  += dealBasePoints(val);
      closedValue += val;
      closedCount++;
    } else if (d.stage !== 'closed_lost') {
      // Partial credit for in-progress deals weighted by probability
      pipelinePts  += Math.round(dealBasePoints(val) * prob * 0.5);
      pipelineValue += val * prob;
      activeCount++;
    }
  }

  const total = closedPts + pipelinePts;
  // Max is: each closed deal at 100pts + active deals at 50pts max
  const max = closedCount * 100 + activeCount * 50;
  const pct = max > 0 ? Math.min(100, Math.round((total / max) * 100)) : 0;

  return {
    total, closedPts, pipelinePts, max, pct,
    closedCount, activeCount, closedValue, pipelineValue,
    hasData: closedCount > 0 || activeCount > 0,
  };
}

// ── Combined grade ────────────────────────────────────────────────────────────
function getGrade(pct: number, hasData: boolean): string {
  if (!hasData) return 'N/A';
  if (pct >= 90) return 'A+';
  if (pct >= 85) return 'A';
  if (pct >= 80) return 'A-';
  if (pct >= 75) return 'B+';
  if (pct >= 70) return 'B';
  if (pct >= 65) return 'B-';
  if (pct >= 60) return 'C+';
  if (pct >= 55) return 'C';
  if (pct >= 50) return 'C-';
  return 'D';
}

function gradeToColor(grade: string): string {
  if (grade.startsWith('A')) return '#10b981';
  if (grade.startsWith('B')) return '#3b82f6';
  if (grade.startsWith('C')) return '#f59e0b';
  if (grade === 'N/A')       return 'var(--theme-text-dim)';
  return '#ef4444';
}

// ── Component ──────────────────────────────────────────────────────────────────
export default function Performance() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // When navigated from Team page: ?userId=xxx&name=Yyy
  const viewingUserId   = searchParams.get('userId')   || null;
  const viewingUserName = searchParams.get('name')     || null;
  const isViewingOther  = !!viewingUserId && viewingUserId !== user?.id;

  const [timeRange, setTimeRange] = useState<TimeRange>({
    startDate: startOfMonth(new Date()),
    endDate:   endOfMonth(new Date()),
    label:     'This Month',
  });

  const { data: allTasks }       = useApi('/api/tasks');
  const { data: allDeals }       = useApi('/api/deals');
  const { data: allLeads }       = useApi('/api/leads');
  const { data: allCommissions } = useApi('/api/commissions');

  // ── Role-based scoping ─────────────────────────────────────────────────────
  // When viewing another user's performance (from Team page): filter to that specific person.
  // When viewing own page as manager: show all org data.
  // When viewing own page as regular user: filter to self.
  const isManager = useMemo(
    () => ['Admin', 'Organization Owner', 'Branch Manager', 'HR Manager'].includes(user?.role || ''),
    [user],
  );

  // The user ID whose data to show
  const targetId = isViewingOther ? viewingUserId : (isManager ? null : user?.id);

  // ── Scoped data ────────────────────────────────────────────────────────────
  const myTasks = useMemo(
    () => targetId
      ? (allTasks || []).filter((t: any) => t.assigneeId === targetId)
      : (allTasks || []),
    [allTasks, targetId],
  );
  const myDeals = useMemo(
    () => targetId
      ? (allDeals || []).filter((d: any) => d.assignedUserId === targetId)
      : (allDeals || []),
    [allDeals, targetId],
  );
  const myLeads = useMemo(
    () => targetId
      ? (allLeads || []).filter((l: any) => l.assignedToId === targetId || l.assignedUserId === targetId)
      : (allLeads || []),
    [allLeads, targetId],
  );
  const myDealIds = useMemo(() => new Set(myDeals.map((d: any) => d.id)), [myDeals]);
  const myCommissions = useMemo(
    () => targetId
      ? (allCommissions || []).filter((c: any) => {
          const deal = myDeals.find((d: any) => d.id === c.dealId);
          return !!deal;
        })
      : (allCommissions || []),
    [allCommissions, myDeals, targetId],
  );

  // ── Time-filtered tasks ────────────────────────────────────────────────────
  const tasksInRange = useMemo(() =>
    myTasks.filter((t: any) => {
      const d = new Date(t.createdAt);
      return d >= timeRange.startDate && d <= timeRange.endDate;
    }),
    [myTasks, timeRange],
  );

  const completedTasks = useMemo(() => tasksInRange.filter((t: any) => t.status === 'Completed'), [tasksInRange]);
  const pendingTasks   = useMemo(() => tasksInRange.filter((t: any) => t.status === 'Pending'),   [tasksInRange]);
  const inProgTasks    = useMemo(() => tasksInRange.filter((t: any) => t.status === 'In Progress'), [tasksInRange]);
  const overdueTasks   = useMemo(
    () => tasksInRange.filter((t: any) => t.status !== 'Completed' && t.dueDate && new Date(t.dueDate) < new Date()),
    [tasksInRange],
  );

  // ── Scores ─────────────────────────────────────────────────────────────────
  const ops   = useMemo(() => calcOpsScore(tasksInRange),  [tasksInRange]);
  const sales = useMemo(() => calcSalesScore(myDeals),     [myDeals]);

  // Combined: weight toward whichever track the user is active on
  const combinedPct = useMemo(() => {
    if (!ops.hasData && !sales.hasData) return 0;
    if (!ops.hasData)   return sales.pct;
    if (!sales.hasData) return ops.pct;
    // Both active: 40% ops, 60% sales (deals are the core business)
    return Math.round(ops.pct * 0.4 + sales.pct * 0.6);
  }, [ops, sales]);

  const hasAnyData = ops.hasData || sales.hasData;
  const grade      = getGrade(combinedPct, hasAnyData);
  const gradeColor = gradeToColor(grade);

  // ── Revenue ────────────────────────────────────────────────────────────────
  // 1) Task revenue (manager-approved sales task amounts)
  const taskRevenue = useMemo(
    () => tasksInRange
      .filter((t: any) => t.type === 'Sales' && parseFloat(t.salesApproved || '0') > 0)
      .reduce((s: number, t: any) => s + parseFloat(t.salesApproved), 0),
    [tasksInRange],
  );
  const pendingTaskRevenue = useMemo(
    () => tasksInRange
      .filter((t: any) => t.type === 'Sales' && parseFloat(t.salesAchieved || '0') > parseFloat(t.salesApproved || '0'))
      .reduce((s: number, t: any) => s + parseFloat(t.salesAchieved || '0') - parseFloat(t.salesApproved || '0'), 0),
    [tasksInRange],
  );
  // 2) Commission revenue from deals (totalCommission is the AED amount)
  const commPaid = useMemo(
    () => myCommissions.filter((c: any) => c.status === 'paid')
      .reduce((s: number, c: any) => s + parseFloat(c.totalCommission || '0'), 0),
    [myCommissions],
  );
  const commExpected = useMemo(
    () => myCommissions.filter((c: any) => c.status !== 'paid')
      .reduce((s: number, c: any) => s + parseFloat(c.totalCommission || '0'), 0),
    [myCommissions],
  );
  const totalRevenue = taskRevenue + commPaid;

  // ── Deals breakdown ────────────────────────────────────────────────────────
  const closedDeals   = useMemo(() => myDeals.filter((d: any) => CLOSED_WON.has(d.stage)),  [myDeals]);
  const activeDeals   = useMemo(() => myDeals.filter((d: any) => !CLOSED_ANY.has(d.stage)), [myDeals]);
  const lostDeals     = useMemo(() => myDeals.filter((d: any) => d.stage === 'closed_lost'), [myDeals]);

  // Group active deals by stage
  const dealsByStage = useMemo(() => {
    const map: Record<string, { count: number; value: number; color: string }> = {};
    const stageColors = ['#3b82f6','#8b5cf6','#06b6d4','#10b981','#f59e0b','#f97316'];
    let colorIdx = 0;
    activeDeals.forEach((d: any) => {
      const lbl = STAGE_LABELS[d.stage] || d.stage;
      if (!map[lbl]) map[lbl] = { count: 0, value: 0, color: stageColors[colorIdx++ % stageColors.length] };
      map[lbl].count++;
      map[lbl].value += parseFloat(d.dealValue || '0');
    });
    return Object.entries(map).map(([stage, v]) => ({ stage, ...v }));
  }, [activeDeals]);

  // Deals by type summary
  const dealsByType = useMemo(() => {
    const map: Record<string, { total: number; closed: number; lost: number; value: number }> = {};
    myDeals.forEach((d: any) => {
      const type = DEAL_TYPE_LABELS[d.dealType] || d.dealType;
      if (!map[type]) map[type] = { total: 0, closed: 0, lost: 0, value: 0 };
      map[type].total++;
      if (CLOSED_WON.has(d.stage)) { map[type].closed++; map[type].value += parseFloat(d.finalPrice || d.dealValue || '0'); }
      if (d.stage === 'closed_lost') map[type].lost++;
    });
    return Object.entries(map).map(([type, v]) => ({ type, ...v, winRate: v.total > 0 ? Math.round((v.closed / v.total) * 100) : 0 }));
  }, [myDeals]);

  // ── Leads ──────────────────────────────────────────────────────────────────
  const hotLeads       = useMemo(() => myLeads.filter((l: any) => l.temperature === 'hot').length, [myLeads]);
  const qualifiedLeads = useMemo(() => myLeads.filter((l: any) => l.stage === 'qualified').length, [myLeads]);

  // ── 7-day activity chart ───────────────────────────────────────────────────
  const activityData = useMemo(() =>
    Array.from({ length: 7 }, (_, i) => {
      const d  = subDays(new Date(), 6 - i);
      const ds = format(d, 'yyyy-MM-dd');
      return {
        day:       format(d, 'EEE'),
        tasks:     myTasks.filter((t: any) => format(new Date(t.createdAt), 'yyyy-MM-dd') === ds).length,
        completed: myTasks.filter((t: any) => t.completedAt && format(new Date(t.completedAt), 'yyyy-MM-dd') === ds).length,
      };
    }),
    [myTasks],
  );

  // ── Task type breakdown ────────────────────────────────────────────────────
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

  const completionRate = tasksInRange.length > 0
    ? Math.round((completedTasks.length / tasksInRange.length) * 100)
    : 0;

  // ── Export PDF ─────────────────────────────────────────────────────────────
  const exportReport = async () => {
    try {
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF();
      doc.setFontSize(20); doc.text('Al Basel Group — Performance Report', 20, 20);
      doc.setFontSize(11);
      doc.text(`Employee: ${user?.name || 'N/A'}`, 20, 40);
      doc.text(`Role: ${user?.role || 'N/A'}`,     20, 52);
      doc.text(`Period: ${timeRange.label}`,         20, 64);
      doc.text(`Generated: ${new Date().toLocaleDateString('en-GB')}`, 20, 76);
      doc.setFontSize(14); doc.text('Performance Summary', 20, 94);
      doc.setFontSize(11);
      [
        `Overall Score: ${combinedPct}% (Grade: ${grade})`,
        `Sales Score: ${sales.pct}%  |  Ops Score: ${ops.pct}%`,
        `Closed Deals: ${closedDeals.length}  |  Active: ${activeDeals.length}  |  Lost: ${lostDeals.length}`,
        `Deal Revenue: AED ${sales.closedValue.toLocaleString()}`,
        `Commission Earned: AED ${commPaid.toLocaleString()}`,
        `Task Completion: ${completedTasks.length}/${tasksInRange.length} (${completionRate}%)`,
        `Avg Task Rating: ${ops.avgRating}/5  |  On-Time: ${ops.onTimePct}%`,
        `Task Revenue Approved: AED ${taskRevenue.toLocaleString()}`,
        `My Leads: ${myLeads.length}  |  Hot: ${hotLeads}  |  Qualified: ${qualifiedLeads}`,
      ].forEach((l, i) => doc.text(l, 20, 110 + i * 13));
      doc.save(`performance-${user?.name?.replace(/\s+/g, '-')}-${new Date().toISOString().split('T')[0]}.pdf`);
    } catch (e) { console.error(e); }
  };

  // ──────────────────────────────────────────────────────────────────────────
  return (
    <div className="p-6 max-w-[1400px] mx-auto space-y-6">

      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          {isViewingOther && (
            <button
              onClick={() => navigate('/users')}
              className="flex items-center gap-1.5 text-xs mb-2 hover:underline"
              style={{ color: 'var(--theme-text-dim)' }}
            >
              ← Back to Team
            </button>
          )}
          <h1 className="text-xl font-semibold" style={{ color: 'var(--theme-text-primary)' }}>
            {isViewingOther
              ? `${viewingUserName}'s Performance`
              : isManager ? 'Team Performance' : 'My Performance'}
          </h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--theme-text-muted)' }}>
            {isViewingOther
              ? `Viewing as ${user?.name} · ${timeRange.label}`
              : `${user?.name} · ${user?.role} · ${timeRange.label}${isManager ? ' · All team data' : ''}`}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <TimeFilter onTimeRangeChange={setTimeRange} currentRange={timeRange} />
          <button
            onClick={exportReport}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors"
            style={{ backgroundColor: 'var(--theme-bg-secondary)', color: 'var(--theme-text-muted)', border: '1px solid var(--theme-border-subtle)' }}
          >
            <Download size={14} /> Export
          </button>
        </div>
      </div>

      {/* ── Top KPI strip ── */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">

        {/* Overall Score */}
        <div className="rounded-xl p-4" style={{ border: '1px solid var(--theme-border-subtle)', background: 'var(--theme-card-bg)' }}>
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--theme-text-dim)' }}>Overall Score</span>
            <span className="text-sm font-bold px-2 py-0.5 rounded-md"
              style={{ color: gradeColor, background: gradeColor === 'var(--theme-text-dim)' ? 'var(--theme-bg-active)' : gradeColor + '18' }}>
              {grade}
            </span>
          </div>
          <p className="text-2xl font-bold" style={{ color: 'var(--theme-text-primary)' }}>{combinedPct}%</p>
          <div className="flex gap-1 mt-1">
            <span className="text-[11px]" style={{ color: 'var(--theme-text-dim)' }}>Sales {sales.pct}%</span>
            <span className="text-[11px]" style={{ color: 'var(--theme-text-dim)' }}>·</span>
            <span className="text-[11px]" style={{ color: 'var(--theme-text-dim)' }}>Ops {ops.pct}%</span>
          </div>
          <div className="mt-3 h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--theme-bg-active)' }}>
            <div className="h-full rounded-full transition-all duration-500" style={{ width: `${combinedPct}%`, background: gradeColor }} />
          </div>
        </div>

        {/* Deals */}
        <div className="rounded-xl p-4" style={{ border: '1px solid var(--theme-border-subtle)', background: 'var(--theme-card-bg)' }}>
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--theme-text-dim)' }}>Deals</span>
            <Building2 size={15} style={{ color: '#10b981' }} />
          </div>
          <p className="text-2xl font-bold" style={{ color: 'var(--theme-text-primary)' }}>
            {closedDeals.length}
            <span className="text-sm font-normal ml-1" style={{ color: 'var(--theme-text-dim)' }}>closed</span>
          </p>
          <p className="text-xs mt-1" style={{ color: '#10b981' }}>
            {activeDeals.length} active · {lostDeals.length} lost
          </p>
          <div className="mt-3 h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--theme-bg-active)' }}>
            <div className="h-full rounded-full" style={{
              width: `${myDeals.length > 0 ? Math.round((closedDeals.length / myDeals.length) * 100) : 0}%`,
              background: '#10b981',
            }} />
          </div>
        </div>

        {/* Pipeline */}
        <div className="rounded-xl p-4" style={{ border: '1px solid var(--theme-border-subtle)', background: 'var(--theme-card-bg)' }}>
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--theme-text-dim)' }}>Pipeline</span>
            <TrendingUp size={15} style={{ color: '#3b82f6' }} />
          </div>
          <p className="text-2xl font-bold" style={{ color: 'var(--theme-text-primary)' }}>{fmtShort(sales.pipelineValue)}</p>
          <p className="text-xs mt-1" style={{ color: 'var(--theme-text-dim)' }}>AED weighted value</p>
          <p className="text-xs mt-0.5" style={{ color: '#3b82f6' }}>{activeDeals.length} active deal{activeDeals.length !== 1 ? 's' : ''}</p>
          <div className="mt-3 h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--theme-bg-active)' }}>
            <div className="h-full rounded-full" style={{ width: `${Math.min(100, sales.pct)}%`, background: '#3b82f6' }} />
          </div>
        </div>

        {/* Revenue */}
        <div className="rounded-xl p-4" style={{ border: '1px solid var(--theme-border-subtle)', background: 'var(--theme-card-bg)' }}>
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--theme-text-dim)' }}>Revenue</span>
            <DollarSign size={15} style={{ color: '#8b5cf6' }} />
          </div>
          <p className="text-2xl font-bold" style={{ color: 'var(--theme-text-primary)' }}>{fmtShort(totalRevenue)}</p>
          <p className="text-xs mt-1" style={{ color: 'var(--theme-text-dim)' }}>AED total</p>
          {commExpected > 0 && (
            <p className="text-xs mt-0.5" style={{ color: '#f59e0b' }}>{fmtAED(commExpected)} pending</p>
          )}
          <div className="mt-3 h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--theme-bg-active)' }}>
            <div className="h-full rounded-full" style={{ width: `${totalRevenue > 0 ? 75 : 0}%`, background: '#8b5cf6' }} />
          </div>
        </div>

        {/* Tasks */}
        <div className="rounded-xl p-4" style={{ border: '1px solid var(--theme-border-subtle)', background: 'var(--theme-card-bg)' }}>
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--theme-text-dim)' }}>Tasks</span>
            <CheckCircle2 size={15} style={{ color: '#06b6d4' }} />
          </div>
          <p className="text-2xl font-bold" style={{ color: 'var(--theme-text-primary)' }}>
            {completedTasks.length}
            <span className="text-sm font-normal" style={{ color: 'var(--theme-text-dim)' }}>/{tasksInRange.length}</span>
          </p>
          <p className="text-xs mt-1" style={{ color: '#06b6d4' }}>{completionRate}% completion</p>
          {ops.avgRating > 0 && (
            <p className="text-xs mt-0.5" style={{ color: 'var(--theme-text-dim)' }}>Avg rating {ops.avgRating}/5 ★</p>
          )}
          <div className="mt-3 h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--theme-bg-active)' }}>
            <div className="h-full rounded-full" style={{ width: `${completionRate}%`, background: '#06b6d4' }} />
          </div>
        </div>
      </div>

      {/* ── Dual Score Breakdown ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

        {/* Sales Score */}
        <div className="rounded-xl p-5" style={{ border: '1px solid var(--theme-border-subtle)', background: 'var(--theme-card-bg)' }}>
          <div className="flex items-center justify-between mb-1">
            <h3 className="text-sm font-semibold" style={{ color: 'var(--theme-text-primary)' }}>Sales Performance</h3>
            <span className="text-sm font-bold px-2 py-0.5 rounded-md"
              style={{ color: gradeToColor(getGrade(sales.pct, sales.hasData)), background: gradeToColor(getGrade(sales.pct, sales.hasData)) + '18' }}>
              {getGrade(sales.pct, sales.hasData)}
            </span>
          </div>
          <p className="text-xs mb-5" style={{ color: 'var(--theme-text-dim)' }}>
            Based on deals in your pipeline — {sales.closedCount} closed · {sales.activeCount} active
          </p>

          <div className="space-y-5">
            {[
              {
                label: 'Closed Deals',
                hint:  `${closedDeals.length} deal${closedDeals.length !== 1 ? 's' : ''} · ${fmtAED(sales.closedValue)}`,
                val:   sales.closedPts,
                max:   Math.max(sales.max, 1),
                color: '#10b981',
              },
              {
                label: 'Active Pipeline',
                hint:  `${activeDeals.length} deal${activeDeals.length !== 1 ? 's' : ''} · ${fmtAED(sales.pipelineValue)} weighted`,
                val:   sales.pipelinePts,
                max:   Math.max(sales.max, 1),
                color: '#3b82f6',
              },
            ].map(row => {
              const rowPct = Math.min(100, Math.round((row.val / row.max) * 100));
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

          <div className="mt-5 pt-4 flex items-center justify-between" style={{ borderTop: '1px solid var(--theme-border-subtle)' }}>
            <span className="text-sm font-medium" style={{ color: 'var(--theme-text-secondary)' }}>
              Sales total: <strong>{sales.total}</strong> / {sales.max} pts
            </span>
            <span className="text-base font-bold" style={{ color: gradeToColor(getGrade(sales.pct, sales.hasData)) }}>
              {sales.pct}%
            </span>
          </div>
        </div>

        {/* Operations Score */}
        <div className="rounded-xl p-5" style={{ border: '1px solid var(--theme-border-subtle)', background: 'var(--theme-card-bg)' }}>
          <div className="flex items-center justify-between mb-1">
            <h3 className="text-sm font-semibold" style={{ color: 'var(--theme-text-primary)' }}>Operations Performance</h3>
            <span className="text-sm font-bold px-2 py-0.5 rounded-md"
              style={{ color: gradeToColor(getGrade(ops.pct, ops.hasData)), background: gradeToColor(getGrade(ops.pct, ops.hasData)) + '18' }}>
              {getGrade(ops.pct, ops.hasData)}
            </span>
          </div>
          <p className="text-xs mb-5" style={{ color: 'var(--theme-text-dim)' }}>
            Based on {ops.done} completed task{ops.done !== 1 ? 's' : ''} in this period — {ops.salesTaskCount} sales · {ops.opsTaskCount} ops
          </p>

          <div className="space-y-5">
            {[
              { label: 'Task Points',      hint: `${ops.salesTaskCount} sales + ${ops.opsTaskCount} ops (30–70 pts each)`, val: ops.pts,         max: Math.max(ops.max, 1), color: '#8b5cf6' },
              { label: 'Quality Bonus',    hint: `Avg rating ${ops.avgRating}/5 · 3 pts per star`,                          val: ops.ratingBonus, max: Math.max(ops.max, 1), color: '#f59e0b' },
              { label: 'Timeliness Bonus', hint: `${ops.onTimePct}% on-time · 15 pts per on-time task`,                     val: ops.timeBonus,   max: Math.max(ops.max, 1), color: '#06b6d4' },
            ].map(row => {
              const rowPct = Math.min(100, Math.round((row.val / row.max) * 100));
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

          <div className="mt-5 pt-4 flex items-center justify-between" style={{ borderTop: '1px solid var(--theme-border-subtle)' }}>
            <span className="text-sm font-medium" style={{ color: 'var(--theme-text-secondary)' }}>
              Ops total: <strong>{ops.total}</strong> / {ops.max} pts
            </span>
            <span className="text-base font-bold" style={{ color: gradeToColor(getGrade(ops.pct, ops.hasData)) }}>
              {ops.pct}%
            </span>
          </div>
        </div>
      </div>

      {/* ── Revenue breakdown + Status ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

        {/* Revenue breakdown */}
        <div className="lg:col-span-2 rounded-xl p-5" style={{ border: '1px solid var(--theme-border-subtle)', background: 'var(--theme-card-bg)' }}>
          <h3 className="text-sm font-semibold mb-1" style={{ color: 'var(--theme-text-primary)' }}>Revenue Breakdown</h3>
          <p className="text-xs mb-5" style={{ color: 'var(--theme-text-dim)' }}>Commission from closed deals + approved task revenue</p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
            {[
              { label: 'Commission Earned', val: commPaid,      color: '#10b981', sub: `${myCommissions.filter((c: any) => c.status === 'paid').length} paid commissions` },
              { label: 'Task Revenue',      val: taskRevenue,   color: '#8b5cf6', sub: `${ops.salesTaskCount} approved sales tasks` },
              { label: 'Total Revenue',     val: totalRevenue,  color: '#3b82f6', sub: 'Commission + task revenue' },
            ].map(item => (
              <div key={item.label} className="rounded-lg p-4 text-center"
                style={{ background: item.color + '10', border: `1px solid ${item.color}30` }}>
                <p className="text-xs font-medium mb-1" style={{ color: item.color }}>{item.label}</p>
                <p className="text-xl font-bold" style={{ color: 'var(--theme-text-primary)' }}>AED {fmtShort(item.val)}</p>
                <p className="text-[11px] mt-1" style={{ color: 'var(--theme-text-dim)' }}>{item.sub}</p>
              </div>
            ))}
          </div>

          {/* Deal type performance */}
          {dealsByType.length > 0 && (
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--theme-text-dim)' }}>By Deal Type</p>
              {dealsByType.map(item => (
                <div key={item.type}>
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs px-2 py-0.5 rounded-md font-medium"
                        style={{ color: '#06b6d4', background: '#06b6d418' }}>
                        {item.type}
                      </span>
                      <span className="text-xs" style={{ color: 'var(--theme-text-dim)' }}>
                        {item.closed}/{item.total} closed
                        {item.lost > 0 && ` · ${item.lost} lost`}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-sm font-semibold" style={{ color: 'var(--theme-text-primary)' }}>{item.winRate}% win rate</span>
                      {item.value > 0 && (
                        <span className="ml-2 text-xs" style={{ color: '#10b981' }}>{fmtAED(item.value)}</span>
                      )}
                    </div>
                  </div>
                  <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--theme-bg-active)' }}>
                    <div className="h-full rounded-full" style={{ width: `${item.winRate}%`, background: '#06b6d4' }} />
                  </div>
                </div>
              ))}
            </div>
          )}

          {commExpected > 0 && (
            <div className="mt-4 pt-4 flex items-center justify-between rounded-lg px-4 py-3"
              style={{ background: '#f59e0b10', border: '1px solid #f59e0b30', marginTop: '16px' }}>
              <div>
                <p className="text-sm font-medium" style={{ color: '#f59e0b' }}>Pending Commission</p>
                <p className="text-xs mt-0.5" style={{ color: 'var(--theme-text-dim)' }}>
                  {myCommissions.filter((c: any) => c.status !== 'paid').length} commission{myCommissions.filter((c: any) => c.status !== 'paid').length !== 1 ? 's' : ''} awaiting payment
                </p>
              </div>
              <p className="text-lg font-bold" style={{ color: '#f59e0b' }}>{fmtAED(commExpected)}</p>
            </div>
          )}
        </div>

        {/* Status overview */}
        <div className="rounded-xl p-5" style={{ border: '1px solid var(--theme-border-subtle)', background: 'var(--theme-card-bg)' }}>
          <h3 className="text-sm font-semibold mb-4" style={{ color: 'var(--theme-text-primary)' }}>Status Overview</h3>

          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--theme-text-dim)' }}>Tasks</p>
            {[
              { label: 'Completed',   val: completedTasks.length, icon: <CheckCircle2 size={14} />, color: '#10b981' },
              { label: 'In Progress', val: inProgTasks.length,    icon: <Activity size={14} />,     color: '#3b82f6' },
              { label: 'Pending',     val: pendingTasks.length,   icon: <Clock size={14} />,        color: '#f59e0b' },
              { label: 'Overdue',     val: overdueTasks.length,   icon: <AlertCircle size={14} />,  color: '#ef4444' },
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

          {ops.avgRating > 0 && (
            <div className="mt-4 pt-3" style={{ borderTop: '1px solid var(--theme-border-subtle)' }}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm" style={{ color: 'var(--theme-text-secondary)' }}>Avg Rating</span>
                <div className="flex items-center gap-1">
                  <Star size={12} fill="#f59e0b" style={{ color: '#f59e0b' }} />
                  <span className="text-sm font-semibold" style={{ color: 'var(--theme-text-primary)' }}>{ops.avgRating}/5</span>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm" style={{ color: 'var(--theme-text-secondary)' }}>On-Time</span>
                <span className="text-sm font-semibold" style={{ color: ops.onTimePct >= 80 ? '#10b981' : ops.onTimePct >= 50 ? '#f59e0b' : '#ef4444' }}>
                  {ops.onTimePct}%
                </span>
              </div>
            </div>
          )}

          {myLeads.length > 0 && (
            <div className="mt-4 pt-3 space-y-3" style={{ borderTop: '1px solid var(--theme-border-subtle)' }}>
              <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--theme-text-dim)' }}>My Leads</p>
              {[
                { label: 'Total',     val: myLeads.length,  icon: <Users size={14} />,  color: 'var(--theme-text-muted)' },
                { label: 'Hot',       val: hotLeads,        icon: <Zap size={14} />,    color: '#f97316' },
                { label: 'Qualified', val: qualifiedLeads,  icon: <Target size={14} />, color: '#8b5cf6' },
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
        </div>
      </div>

      {/* ── Charts row ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Activity chart */}
        <div className="rounded-xl p-5" style={{ border: '1px solid var(--theme-border-subtle)', background: 'var(--theme-card-bg)' }}>
          <h3 className="text-sm font-semibold" style={{ color: 'var(--theme-text-primary)' }}>Task Activity</h3>
          <p className="text-xs mt-0.5 mb-4" style={{ color: 'var(--theme-text-dim)' }}>Assigned vs completed — last 7 days</p>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={activityData} margin={{ top: 4, right: 4, left: -22, bottom: 0 }}>
                <defs>
                  <linearGradient id="gT" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#06b6d4" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gC" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#10b981" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--theme-border-subtle)" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: 'var(--theme-text-dim)' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--theme-text-dim)' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ background: 'var(--theme-card-bg)', border: '1px solid var(--theme-border-subtle)', borderRadius: 8, fontSize: 12 }} labelStyle={{ color: 'var(--theme-text-secondary)' }} />
                <Area type="monotone" dataKey="tasks"     name="Assigned"  stroke="#06b6d4" strokeWidth={2} fill="url(#gT)" dot={false} />
                <Area type="monotone" dataKey="completed" name="Completed" stroke="#10b981" strokeWidth={2} fill="url(#gC)" dot={{ r: 3, fill: '#10b981', strokeWidth: 0 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="flex gap-4 mt-2">
            {[{ c: '#06b6d4', l: 'Assigned' }, { c: '#10b981', l: 'Completed' }].map(l => (
              <div key={l.l} className="flex items-center gap-1.5">
                <div className="w-3 h-0.5 rounded" style={{ background: l.c }} />
                <span className="text-[11px]" style={{ color: 'var(--theme-text-dim)' }}>{l.l}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Task type breakdown */}
        <div className="rounded-xl p-5" style={{ border: '1px solid var(--theme-border-subtle)', background: 'var(--theme-card-bg)' }}>
          <h3 className="text-sm font-semibold" style={{ color: 'var(--theme-text-primary)' }}>Task Breakdown by Type</h3>
          <p className="text-xs mt-0.5 mb-4" style={{ color: 'var(--theme-text-dim)' }}>Completion rate and revenue per type</p>
          {typeBreakdown.length === 0 ? (
            <div className="h-52 flex items-center justify-center">
              <p className="text-sm" style={{ color: 'var(--theme-text-dim)' }}>No tasks in this period</p>
            </div>
          ) : (
            <div className="space-y-4">
              {typeBreakdown.map(item => {
                const color = item.type === 'Sales' ? '#8b5cf6' : item.type === 'Operations' ? '#3b82f6' : '#06b6d4';
                return (
                  <div key={item.type}>
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs px-2 py-0.5 rounded-md font-medium" style={{ color, background: color + '18' }}>{item.type}</span>
                        <span className="text-xs" style={{ color: 'var(--theme-text-dim)' }}>{item.done}/{item.total}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-sm font-semibold" style={{ color: 'var(--theme-text-primary)' }}>{item.rate}%</span>
                        {item.rev > 0 && <span className="ml-2 text-xs font-medium" style={{ color: '#8b5cf6' }}>{fmtAED(item.rev)}</span>}
                      </div>
                    </div>
                    <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--theme-bg-active)' }}>
                      <div className="h-full rounded-full transition-all" style={{ width: `${item.rate}%`, background: color }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ── Active Deal Pipeline ── */}
      {activeDeals.length > 0 && (
        <div className="rounded-xl p-5" style={{ border: '1px solid var(--theme-border-subtle)', background: 'var(--theme-card-bg)' }}>
          <div className="flex items-start justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold" style={{ color: 'var(--theme-text-primary)' }}>Active Deal Pipeline</h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--theme-text-dim)' }}>
                {activeDeals.length} deal{activeDeals.length !== 1 ? 's' : ''} in progress · {fmtAED(sales.pipelineValue)} weighted value
              </p>
            </div>
          </div>
          <div className="flex gap-2 flex-wrap">
            {dealsByStage.map(({ stage, count, value, color }) => (
              <div key={stage} className="flex-1 min-w-[110px] rounded-lg p-3 text-center"
                style={{ background: color + '10', border: `1px solid ${color}25` }}>
                <p className="text-xl font-bold" style={{ color: 'var(--theme-text-primary)' }}>{count}</p>
                <p className="text-xs font-medium mt-0.5 leading-tight" style={{ color }}>{stage}</p>
                {value > 0 && <p className="text-[10px] mt-1.5" style={{ color: 'var(--theme-text-dim)' }}>{fmtAED(value)}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Recent Deals ── */}
      {myDeals.length > 0 && (
        <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--theme-border-subtle)' }}>
          <div className="px-5 py-3.5 flex items-center justify-between"
            style={{ background: 'var(--theme-bg-secondary)', borderBottom: '1px solid var(--theme-border-subtle)' }}>
            <div>
              <h3 className="text-sm font-semibold" style={{ color: 'var(--theme-text-primary)' }}>My Deals</h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--theme-text-dim)' }}>{myDeals.length} total · {closedDeals.length} closed won</p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom: '1px solid var(--theme-border-subtle)', background: 'var(--theme-bg-tertiary)' }}>
                  {['Client', 'Type', 'Stage', 'Deal Value', 'Status'].map(h => (
                    <th key={h} className="px-5 py-2.5 text-left text-xs font-semibold uppercase tracking-wider"
                      style={{ color: 'var(--theme-text-dim)' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {myDeals.slice(0, 10).map((deal: any, i: number) => {
                  const isWon  = CLOSED_WON.has(deal.stage);
                  const isLost = deal.stage === 'closed_lost';
                  const stageColor = isWon ? '#10b981' : isLost ? '#ef4444' : '#3b82f6';
                  const val = parseFloat(deal.finalPrice || deal.dealValue || '0');
                  return (
                    <tr key={deal.id}
                      style={{ borderBottom: i < Math.min(myDeals.length, 10) - 1 ? '1px solid var(--theme-border-subtle)' : 'none' }}>
                      <td className="px-5 py-3">
                        <p className="font-medium truncate max-w-[180px]" style={{ color: 'var(--theme-text-primary)' }}>
                          {deal.clientName || deal.contactName || '—'}
                        </p>
                        {deal.propertyTitle && (
                          <p className="text-xs mt-0.5 truncate max-w-[180px]" style={{ color: 'var(--theme-text-dim)' }}>{deal.propertyTitle}</p>
                        )}
                      </td>
                      <td className="px-5 py-3">
                        <span className="text-xs px-2 py-0.5 rounded-md font-medium"
                          style={{ color: '#06b6d4', background: '#06b6d418' }}>
                          {DEAL_TYPE_LABELS[deal.dealType] || deal.dealType}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <span className="text-xs px-2 py-0.5 rounded-full font-medium"
                          style={{ color: stageColor, background: stageColor + '20' }}>
                          {STAGE_LABELS[deal.stage] || deal.stage}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <span className="text-sm font-semibold" style={{ color: 'var(--theme-text-primary)' }}>
                          {val > 0 ? fmtAED(val) : '—'}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <span className="text-xs" style={{ color: isWon ? '#10b981' : isLost ? '#ef4444' : '#f59e0b' }}>
                          {isWon ? 'Won' : isLost ? 'Lost' : 'Active'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Recent Tasks ── */}
      <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--theme-border-subtle)' }}>
        <div className="px-5 py-3.5 flex items-center justify-between"
          style={{ background: 'var(--theme-bg-secondary)', borderBottom: '1px solid var(--theme-border-subtle)' }}>
          <div>
            <h3 className="text-sm font-semibold" style={{ color: 'var(--theme-text-primary)' }}>Recent Tasks</h3>
            <p className="text-xs mt-0.5" style={{ color: 'var(--theme-text-dim)' }}>{myTasks.length} total assigned</p>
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
                {myTasks.slice(0, 10).map((task: any, i: number) => {
                  const sc      = task.status === 'Completed' ? '#10b981' : task.status === 'In Progress' ? '#3b82f6' : '#f59e0b';
                  const overdue = task.status !== 'Completed' && task.dueDate && new Date(task.dueDate) < new Date();
                  const tc      = task.type === 'Sales' ? '#8b5cf6' : '#3b82f6';
                  return (
                    <tr key={task.id}
                      style={{ borderBottom: i < Math.min(myTasks.length, 10) - 1 ? '1px solid var(--theme-border-subtle)' : 'none' }}>
                      <td className="px-5 py-3">
                        <p className="font-medium truncate max-w-[220px]" style={{ color: 'var(--theme-text-primary)' }}>{task.title}</p>
                        {task.type === 'Sales' && parseFloat(task.salesApproved || '0') > 0 && (
                          <p className="text-xs mt-0.5" style={{ color: '#8b5cf6' }}>{fmtAED(parseFloat(task.salesApproved))}</p>
                        )}
                      </td>
                      <td className="px-5 py-3">
                        <span className="text-xs px-2 py-0.5 rounded-md font-medium" style={{ color: tc, background: tc + '18' }}>
                          {task.type || '—'}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <span className="text-xs font-medium" style={{
                          color: task.priority === 'Critical' ? '#ef4444' : task.priority === 'High' ? '#f97316'
                            : task.priority === 'Medium' ? '#f59e0b' : 'var(--theme-text-dim)',
                        }}>
                          {task.priority || '—'}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <span className="text-xs px-2 py-0.5 rounded-full font-medium" style={{ background: sc + '20', color: sc }}>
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
                          {task.dueDate ? new Date(task.dueDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) : '—'}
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
