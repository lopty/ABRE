import { useState, useMemo, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import { apiRequest, queryClient } from '@/lib/queryClient';
import {
  INDUSTRY_CONFIG, INDUSTRY_ORDER,
  DEAL_STAGE_LABELS, DEAL_STAGE_TRANSITIONS, LOST_REASON_LABELS,
  type IndustryKey,
} from '@shared/schema';
import {
  Plus, X, Loader2, Trash2, ChevronDown, MoreVertical,
  DollarSign, Clock, Building2, FileText,
  History, AlertTriangle, ReceiptText, User as UserIcon, Calendar, TrendingUp, Trophy, Scale,
  CreditCard, CheckCircle2, CircleDashed, Banknote,
  Download, Search, Handshake, BarChart3,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '@/contexts/AuthContext';

// ─── Types ────────────────────────────────────────────────────────────────────
interface Deal {
  id: string; title: string; dealType: string; stage: string;
  clientId: string; industry?: string; vehicleId?: string;
  dealValue?: string; currency?: string; notes?: string;
  lostReason?: string; lostNotes?: string;
  assignedUserId?: string; stageChangedAt?: string;
  stageUpdatedByUserId?: string; createdAt: string; updatedAt: string;
  formANumber?: string; formADate?: string;
  formBNumber?: string; formBDate?: string;
  formFNumber?: string; formFDate?: string;
  nocStatus?: string; nocDate?: string;
  dldTransferNumber?: string; dldTransferDate?: string;
  ejariNumber?: string; ejariDate?: string;
  cheques?: Array<{ date: string; amount: string; chequeNumber: string; bank: string; status: string }>;
  contractFileUrl?: string;
  contractFiles?: Array<{ url: string; name: string }>;
}
interface TeamUser { id: string; name: string; email: string; role: string; }
interface Client { id: string; name: string; company?: string; email?: string; phone?: string; }
interface Branch { id: string; name: string; industry?: string; logo?: string; logoData?: string; primaryColor?: string; address?: string; phone?: string; website?: string; }
interface StageHistoryEntry {
  id: string; fromStage?: string; toStage: string;
  changedByUserId?: string; notes?: string; createdAt: string;
}
interface Commission {
  id: string; dealId: string; totalCommission: string;
  companyShare?: string; agentShare?: string; referralShare?: string;
  vatApplicable?: boolean; expectedDate?: string; status: string; notes?: string;
}

function daysSince(d?: string) {
  if (!d) return 0;
  return Math.max(0, Math.floor((Date.now() - new Date(d).getTime()) / 86400000));
}
function fmt(val?: string, cur?: string) {
  if (!val) return '—';
  const n = parseFloat(val); if (isNaN(n)) return val;
  const c = cur || 'AED';
  if (n >= 1_000_000) return `${c} ${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000)     return `${c} ${(n / 1_000).toFixed(0)}K`;
  return `${c} ${n.toLocaleString()}`;
}

const ALL_INDUSTRIES = INDUSTRY_ORDER;

// ─── Main Component ───────────────────────────────────────────────────────────
export default function Deals() {
  const { user } = useAuth();
  const location = useLocation();
  const isAdmin = user?.role === 'Admin' || user?.role === 'Organization Owner';
  const isBranchManager = user?.role === 'Branch Manager';

  // ── fetch branches so we can resolve user's branch industry
  const { data: branches = [] } = useQuery<Branch[]>({
    queryKey: ['/api/branches'],
    queryFn: () => apiRequest('/api/branches'),
  });

  // Determine which industries this user can see
  const allowedIndustries = useMemo<IndustryKey[]>(() => {
    if (isAdmin) return ALL_INDUSTRIES;
    // Branch managers see their branch's industry only
    if ((isBranchManager || user?.branchId) && user?.branchId) {
      const branch = (branches as Branch[]).find(b => b.id === user.branchId);
      const ind = (branch?.industry || 'real_estate') as IndustryKey;
      return [ind];
    }
    return ALL_INDUSTRIES;
  }, [isAdmin, isBranchManager, user, branches]);

  const navIndustry = (location.state as any)?.industry as IndustryKey | undefined;
  const [activeIndustry, setActiveIndustry] = useState<IndustryKey>(navIndustry ?? 'real_estate');
  const effectiveIndustry = allowedIndustries.includes(activeIndustry)
    ? activeIndustry
    : allowedIndustries[0] ?? 'real_estate';
  const industryCfg = INDUSTRY_CONFIG[effectiveIndustry];

  const dealTypeKeys = Object.keys(industryCfg.dealTypes);
  const [activeDealType, setActiveDealType] = useState<string>(dealTypeKeys[0]);
  const effectiveDealType = dealTypeKeys.includes(activeDealType) ? activeDealType : dealTypeKeys[0];

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedDealId, setSelectedDealId] = useState<string | null>(null);
  const [view, setView] = useState<'pipeline' | 'report'>('pipeline');

  // Report-tab state
  const [rptTypeFilter, setRptTypeFilter] = useState('all');
  const [rptStageFilter, setRptStageFilter] = useState('all');
  const [rptAgentFilter, setRptAgentFilter] = useState('all');
  const [rptSearch, setRptSearch] = useState('');
  const [expiryDays, setExpiryDays] = useState(90);
  const [dealExpiryMonth, setDealExpiryMonth] = useState('');
  const [showExpiryReportModal, setShowExpiryReportModal] = useState(false);
  const [reportTitle, setReportTitle] = useState('Deal Contract Expiry Report');
  const [reportNote, setReportNote] = useState('');
  const [reportActivePanel, setReportActivePanel] = useState<'edit' | 'preview'>('preview');

  const { data: deals = [], isLoading } = useQuery<Deal[]>({
    queryKey: ['/api/deals', effectiveIndustry, effectiveDealType],
    queryFn: () => apiRequest(`/api/deals?industry=${effectiveIndustry}&dealType=${effectiveDealType}`),
  });

  const { data: clients = [] } = useQuery<Client[]>({
    queryKey: ['/api/crm/clients'],
    queryFn: () => apiRequest('/api/crm/clients'),
  });

  // Extra data for the Report view
  const { data: allDealsRaw = [] } = useQuery<Deal[]>({
    queryKey: ['/api/deals'],
    queryFn: () => apiRequest('/api/deals'),
    enabled: view === 'report',
  });
  const { data: commissionsRaw = [] } = useQuery<any[]>({
    queryKey: ['/api/commissions'],
    queryFn: () => apiRequest('/api/commissions'),
    enabled: view === 'report',
  });
  const { data: inventoryRaw = [] } = useQuery<any[]>({
    queryKey: ['/api/inventory'],
    queryFn: () => apiRequest('/api/inventory'),
    enabled: view === 'report',
  });
  const { data: usersRaw = [] } = useQuery<any[]>({
    queryKey: ['/api/users'],
    queryFn: () => apiRequest('/api/users'),
    enabled: view === 'report',
  });
  const { data: rentalPaymentsRaw = [] } = useQuery<any[]>({
    queryKey: ['/api/rental-payments'],
    queryFn: () => apiRequest('/api/rental-payments'),
    enabled: view === 'report',
  });
  const { data: vehiclesRaw = [] } = useQuery<any[]>({
    queryKey: ['/api/vehicles'],
    queryFn: () => apiRequest('/api/vehicles'),
    enabled: view === 'report',
  });

  const clientMap = new Map<string, Client>();
  (clients as Client[]).forEach(c => clientMap.set(c.id, c));

  const WON_STAGES  = new Set(['closed_won', 'closed']);
  const LOST_STAGES = new Set(['closed_lost']);

  const pipelineSummary = useMemo(() => {
    let pipelineValue = 0, closedWonValue = 0, weightedPipelineValue = 0;
    let activeMissingPrice = 0, wonMissingPrice = 0, activeCount = 0, wonCount = 0;
    (deals as Deal[]).forEach(d => {
      const val = d.dealValue ? parseFloat(d.dealValue) : 0;
      const hasPrice = d.dealValue && parseFloat(d.dealValue) > 0;
      const ind = (d.industry || 'real_estate') as IndustryKey;
      const prob = INDUSTRY_CONFIG[ind]?.probabilities?.[d.dealType]?.[d.stage] ?? 0;
      if (WON_STAGES.has(d.stage)) {
        closedWonValue += val; wonCount++;
        if (!hasPrice) wonMissingPrice++;
      } else if (!LOST_STAGES.has(d.stage)) {
        pipelineValue += val; activeCount++;
        if (!hasPrice) activeMissingPrice++;
        weightedPipelineValue += val * prob;
      }
    });
    return { pipelineValue, closedWonValue, weightedPipelineValue, activeMissingPrice, wonMissingPrice, activeCount, wonCount };
  }, [deals]);

  const stages = industryCfg.stages[effectiveDealType] ?? [];
  const dealsByStage = new Map<string, Deal[]>();
  stages.forEach(s => dealsByStage.set(s, []));
  (deals as Deal[]).forEach(d => { const arr = dealsByStage.get(d.stage); if (arr) arr.push(d); });

  const stageLabel = (s: string) => industryCfg.stageLabels[s] ?? DEAL_STAGE_LABELS[s] ?? s;

  // ── Report memos ────────────────────────────────────────────────────────────
  const enrichedDeals = useMemo(() => {
    return (allDealsRaw as any[]).map((deal: any) => {
      const client = (clients as any[]).find((c: any) => c.id === deal.clientId);
      const agent = (usersRaw as any[]).find((u: any) => u.id === deal.assignedUserId);
      const dealCommissions = (commissionsRaw as any[]).filter((c: any) => c.dealId === deal.id);
      const totalCommission = dealCommissions.reduce((s: number, c: any) => s + parseFloat(c.totalCommission || '0'), 0);

      const isCarRental = deal.industry === 'car_rental' || deal.dealType === 'rental';
      let chequeCount = 0, chequeTotal = 0, pendingCheques = 0, clearedCheques = 0, bouncedCheques = 0;

      if (isCarRental) {
        const dealPayments = (rentalPaymentsRaw as any[]).filter((p: any) => p.dealId === deal.id);
        chequeCount = dealPayments.length;
        chequeTotal = dealPayments.reduce((s: number, p: any) => s + parseFloat(p.amount || '0'), 0);
        pendingCheques = dealPayments.filter((p: any) => p.status === 'pending').length;
        clearedCheques = dealPayments.filter((p: any) => p.status === 'paid').length;
        bouncedCheques = dealPayments.filter((p: any) => p.status === 'overdue').length;
      } else {
        const cheques: any[] = deal.cheques || [];
        chequeCount = cheques.length;
        chequeTotal = cheques.reduce((s: number, ch: any) => s + parseFloat(ch.amount || '0'), 0);
        pendingCheques = cheques.filter((ch: any) => ch.status === 'pending').length;
        clearedCheques = cheques.filter((ch: any) => ch.status === 'cleared').length;
        bouncedCheques = cheques.filter((ch: any) => ch.status === 'bounced').length;
      }

      const vehicle = deal.vehicleId ? (vehiclesRaw as any[]).find((v: any) => v.id === deal.vehicleId) : null;
      const moveIn = vehicle?.rentalStartDate || null;
      const moveOut = vehicle?.rentalEndDate || null;
      const vehicleLabel = vehicle ? `${vehicle.make || ''} ${vehicle.model || ''} ${vehicle.plateNumber ? `(${vehicle.plateNumber})` : ''}`.trim() : '';
      const rentalType = vehicle?.rentalType || '';

      const daysInStage = deal.stageChangedAt
        ? Math.floor((Date.now() - new Date(deal.stageChangedAt).getTime()) / 86400000) : 0;
      return {
        ...deal,
        clientName: client?.name || '—',
        clientPhone: client?.phone || '',
        agentName: agent?.name || '—',
        chequeCount,
        chequeTotal,
        pendingCheques,
        clearedCheques,
        bouncedCheques,
        totalCommission,
        daysInStage,
        dealValueNum: deal.dealValue ? parseFloat(deal.dealValue) : 0,
        offerPriceNum: deal.offerPrice ? parseFloat(deal.offerPrice) : 0,
        finalPriceNum: deal.finalPrice ? parseFloat(deal.finalPrice) : 0,
        vehicleLabel,
        rentalType,
        moveIn,
        moveOut,
      };
    });
  }, [allDealsRaw, clients, usersRaw, commissionsRaw, rentalPaymentsRaw, vehiclesRaw]);

  const filteredDeals = useMemo(() => {
    return enrichedDeals.filter((d: any) => {
      if (rptTypeFilter !== 'all' && d.dealType !== rptTypeFilter) return false;
      if (rptStageFilter !== 'all' && d.stage !== rptStageFilter) return false;
      if (rptAgentFilter !== 'all' && d.assignedUserId !== rptAgentFilter) return false;
      if (rptSearch.trim()) {
        const q = rptSearch.toLowerCase();
        if (!d.title?.toLowerCase().includes(q) && !d.clientName?.toLowerCase().includes(q) && !d.agentName?.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [enrichedDeals, rptTypeFilter, rptStageFilter, rptAgentFilter, rptSearch]);

  // Deal contract expiry filter — effective expiry = ejariDate if set, else contractExpiryDate
  const dealContractExpiry = useMemo(() => {
    const now = Date.now();
    return enrichedDeals
      .filter((d: any) => {
        const effectiveExpiry = d.ejariDate || d.contractExpiryDate;
        if (!effectiveExpiry) return false;
        if (dealExpiryMonth) {
          const expDate = new Date(effectiveExpiry);
          const expYearMonth = `${expDate.getFullYear()}-${String(expDate.getMonth() + 1).padStart(2, '0')}`;
          if (expYearMonth !== dealExpiryMonth) return false;
        }
        return true;
      })
      .map((d: any) => {
        const effectiveExpiry = d.ejariDate || d.contractExpiryDate;
        return {
          ...d,
          effectiveExpiryDate: effectiveExpiry,
          expirySource: d.ejariDate ? 'ejari' : 'contract',
          daysLeft: Math.ceil((new Date(effectiveExpiry).getTime() - now) / 86400000),
        };
      })
      .sort((a: any, b: any) => a.daysLeft - b.daysLeft);
  }, [enrichedDeals, dealExpiryMonth]);

  const contractExpiryAlerts = useMemo(() => {
    const threshold = expiryDays * 24 * 60 * 60 * 1000;
    const now = Date.now();
    return (inventoryRaw as any[]).filter((item: any) => {
      if (!item.contractExpiryDate) return false;
      const ms = new Date(item.contractExpiryDate).getTime() - now;
      return ms > 0 && ms <= threshold;
    }).map((item: any) => {
      const client = (clients as any[]).find((c: any) => c.id === item.clientId);
      const agent = (usersRaw as any[]).find((u: any) => u.id === item.assignedUserId);
      const daysLeft = Math.ceil((new Date(item.contractExpiryDate).getTime() - now) / 86400000);
      return { ...item, clientName: client?.name || '—', agentName: agent?.name || '—', daysLeft };
    }).sort((a: any, b: any) => a.daysLeft - b.daysLeft);
  }, [inventoryRaw, clients, usersRaw, expiryDays]);

  const rptStages = useMemo(() => {
    const seen = new Set<string>();
    enrichedDeals.forEach((d: any) => { if (d.stage) seen.add(d.stage); });
    return Array.from(seen);
  }, [enrichedDeals]);

  const rptTypes = useMemo(() => {
    const seen = new Set<string>();
    enrichedDeals.forEach((d: any) => { if (d.dealType) seen.add(d.dealType); });
    return Array.from(seen);
  }, [enrichedDeals]);

  const downloadCSV = (content: string, filename: string) => {
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = filename; link.style.visibility = 'hidden';
    document.body.appendChild(link); link.click();
    document.body.removeChild(link); URL.revokeObjectURL(url);
  };

  const dealCsvRow = (d: any) => [
    `"${d.title || ''}"`, `"${d.clientName}"`, `"${d.clientPhone}"`, `"${d.dealType || ''}"`,
    `"${d.stage || ''}"`, `"${DEAL_STAGE_LABELS[d.stage as keyof typeof DEAL_STAGE_LABELS] || d.stage || ''}"`,
    d.dealValueNum.toFixed(2), d.offerPriceNum ? d.offerPriceNum.toFixed(2) : '',
    d.finalPriceNum ? d.finalPriceNum.toFixed(2) : '',
    `"${d.currency || 'AED'}"`, `"${d.agentName}"`,
    `"${d.vehicleLabel || ''}"`, `"${(d.rentalType || '').replace(/_/g, ' ')}"`,
    `"${d.moveIn ? new Date(d.moveIn).toLocaleDateString('en-GB') : ''}"`,
    `"${d.moveOut ? new Date(d.moveOut).toLocaleDateString('en-GB') : ''}"`,
    `"${d.ejariNumber || ''}"`, `"${d.ejariDate ? new Date(d.ejariDate).toLocaleDateString('en-GB') : ''}"`,
    d.chequeCount, d.chequeTotal.toFixed(2), d.pendingCheques, d.clearedCheques, d.bouncedCheques,
    d.totalCommission.toFixed(2), d.daysInStage,
    `"${d.createdAt ? new Date(d.createdAt).toLocaleDateString('en-GB') : ''}"`,
    `"${d.notes || ''}"`,
  ].join(',');

  const CSV_HEADERS = ['Deal Title','Client','Phone','Type','Stage','Stage Label','Value (AED)','Offer Price','Final Price','Currency','Agent','Vehicle','Rental Type','Move In','Move Out','Ejari #','Ejari Date','Payments','Payment Total','Pending','Paid/Cleared','Overdue/Bounced','Commission (AED)','Days in Stage','Created','Notes'].join(',');

  const exportDealsCSV = () => {
    const rows = filteredDeals.map((d: any) => dealCsvRow(d));
    return [CSV_HEADERS, ...rows].join('\n');
  };

  const exportSingleDealCSV = (d: any) => {
    return [CSV_HEADERS, dealCsvRow(d)].join('\n');
  };

  const exportExpiryCSV = () => {
    const headers = ['Property','Client','Agent','Expiry Date','Days Left','Category','Value'].join(',');
    const rows = contractExpiryAlerts.map((item: any) => [
      `"${item.title || ''}"`, `"${item.clientName}"`, `"${item.agentName}"`,
      `"${new Date(item.contractExpiryDate).toLocaleDateString('en-GB')}"`,
      item.daysLeft, `"${item.listingCategory || ''}"`, `"${item.price || ''}"`,
    ].join(','));
    return [headers, ...rows].join('\n');
  };

  const exportDealExpiryCSV = () => {
    const headers = ['Deal Title','Client','Phone','Type','Stage','Agent','Expiry Date','Expiry Source','Days Left','Value (AED)'].join(',');
    const rows = dealContractExpiry.map((d: any) => [
      `"${d.title || ''}"`, `"${d.clientName}"`, `"${d.clientPhone}"`,
      `"${d.dealType || ''}"`, `"${d.stage || ''}"`, `"${d.agentName}"`,
      `"${new Date(d.effectiveExpiryDate).toLocaleDateString('en-GB')}"`,
      `"${d.expirySource === 'ejari' ? 'Ejari' : 'Contract'}"`,
      d.daysLeft, d.dealValueNum.toFixed(2),
    ].join(','));
    return [headers, ...rows].join('\n');
  };

  const buildDealExpiryReportHTML = (title: string, note: string) => {
    const branch = (branches as Branch[]).find(b => b.id === user?.branchId && b.industry === effectiveIndustry)
      || (branches as Branch[]).find(b => b.industry === effectiveIndustry)
      || (branches as Branch[]).find(b => b.id === user?.branchId)
      || (branches as Branch[])[0];
    const primaryColor = branch?.primaryColor || '#2563eb';
    const monthLabel = dealExpiryMonth
      ? new Date(dealExpiryMonth + '-01').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
      : 'All';
    const logoHtml = branch?.logoData
      ? `<img src="${branch.logoData}" style="height:52px;object-fit:contain;" />`
      : branch?.logo
        ? `<img src="${branch.logo}" style="height:52px;object-fit:contain;" />`
        : `<span style="font-size:24px;font-weight:800;color:${primaryColor};letter-spacing:-0.5px;">${branch?.name || 'Al Basel Group'}</span>`;
    const expired = dealContractExpiry.filter((d:any) => d.daysLeft < 0).length;
    const expiring30 = dealContractExpiry.filter((d:any) => d.daysLeft >= 0 && d.daysLeft <= 30).length;
    const totalVal = dealContractExpiry.reduce((s:number,d:any)=>s+(d.dealValueNum||0),0);
    const rows = dealContractExpiry.map((d: any, i: number) => {
      const color = d.daysLeft < 0 ? '#dc2626' : d.daysLeft <= 30 ? '#dc2626' : d.daysLeft <= 90 ? '#d97706' : '#059669';
      const daysLabel = d.daysLeft < 0 ? `${Math.abs(d.daysLeft)}d overdue` : `${d.daysLeft}d left`;
      const sourceBg = d.expirySource === 'ejari' ? '#d1fae5' : '#dbeafe';
      const sourceTxt = d.expirySource === 'ejari' ? '#065f46' : '#1e40af';
      return `<tr style="background:${i % 2 === 0 ? '#fff' : '#f8fafc'}">
        <td style="padding:10px 12px;border-bottom:1px solid #f1f5f9;font-weight:500;color:#0f172a;max-width:180px;">${d.title || ''}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #f1f5f9;color:#475569;">${d.clientName || ''}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #f1f5f9;color:#475569;text-transform:capitalize;">${d.dealType || ''}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #f1f5f9;color:#475569;">${d.agentName || ''}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #f1f5f9;color:#0f172a;font-weight:500;white-space:nowrap;">${new Date(d.effectiveExpiryDate).toLocaleDateString('en-GB')}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #f1f5f9;"><span style="background:${sourceBg};color:${sourceTxt};padding:2px 7px;border-radius:4px;font-size:10px;font-weight:600;">${d.expirySource === 'ejari' ? 'Ejari' : 'Contract'}</span></td>
        <td style="padding:10px 12px;border-bottom:1px solid #f1f5f9;font-weight:700;color:${color};white-space:nowrap;">${daysLabel}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #f1f5f9;text-align:right;font-weight:600;color:#0f172a;">${d.dealValueNum ? 'AED ' + d.dealValueNum.toLocaleString('en-AE', { minimumFractionDigits: 0 }) : '—'}</td>
      </tr>`;
    }).join('');
    return `<!DOCTYPE html><html><head><meta charset="utf-8"/>
    <title>${title}</title>
    <style>
      *{box-sizing:border-box;margin:0;padding:0;}
      body{font-family:'Segoe UI',system-ui,Arial,sans-serif;color:#0f172a;background:#fff;padding:36px 40px;}
      .header{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:0;}
      .header-divider{height:3px;background:linear-gradient(90deg,${primaryColor},${primaryColor}88);border-radius:2px;margin:16px 0 24px;}
      .report-title{font-size:20px;font-weight:800;color:#0f172a;margin-top:8px;letter-spacing:-0.3px;}
      .report-sub{font-size:11px;color:#64748b;margin-top:4px;}
      .header-right{text-align:right;font-size:11px;color:#64748b;line-height:1.8;}
      .header-right strong{color:#0f172a;font-size:13px;display:block;margin-bottom:2px;}
      .summary{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:24px;}
      .card{border:1px solid #e2e8f0;border-radius:10px;padding:14px 16px;border-left:4px solid ${primaryColor};background:#fafbff;}
      .card-label{font-size:9px;color:#64748b;text-transform:uppercase;letter-spacing:.08em;font-weight:600;}
      .card-value{font-size:24px;font-weight:800;color:${primaryColor};margin-top:4px;line-height:1;}
      .note-box{background:#f0f7ff;border-left:3px solid ${primaryColor};padding:10px 14px;border-radius:0 6px 6px 0;margin-bottom:20px;font-size:12px;color:#334155;}
      table{width:100%;border-collapse:collapse;font-size:12px;}
      thead tr{background:${primaryColor};}
      th{padding:10px 12px;text-align:left;font-weight:700;font-size:11px;color:#fff;letter-spacing:.03em;}
      th:last-child{text-align:right;}
      .footer{margin-top:28px;padding-top:14px;border-top:1px solid #e2e8f0;display:flex;justify-content:space-between;font-size:10px;color:#94a3b8;}
      @media print{body{padding:20px 24px;}@page{margin:12mm;}}
    </style></head><body>
    <div class="header">
      <div>${logoHtml}<div class="report-title">${title}</div><div class="report-sub">Expiry Month: <strong style="color:#0f172a;font-weight:600;">${monthLabel}</strong> &nbsp;&bull;&nbsp; Generated: ${new Date().toLocaleDateString('en-GB', { day:'2-digit', month:'long', year:'numeric' })}</div></div>
      <div class="header-right"><strong>${branch?.name || ''}</strong>${branch?.address ? branch.address + '<br/>' : ''}${branch?.phone ? branch.phone + '<br/>' : ''}${branch?.website ? branch.website : ''}</div>
    </div>
    <div class="header-divider"></div>
    ${note ? `<div class="note-box">${note}</div>` : ''}
    <div class="summary">
      <div class="card"><div class="card-label">Total Deals</div><div class="card-value">${dealContractExpiry.length}</div></div>
      <div class="card"><div class="card-label">Expired / Overdue</div><div class="card-value" style="color:#dc2626;">${expired}</div></div>
      <div class="card"><div class="card-label">Expiring ≤ 30 days</div><div class="card-value" style="color:#d97706;">${expiring30}</div></div>
      <div class="card"><div class="card-label">Total Value (AED)</div><div class="card-value" style="font-size:17px;">${totalVal.toLocaleString('en-AE',{minimumFractionDigits:0})}</div></div>
    </div>
    <table>
      <thead><tr><th>Deal</th><th>Client</th><th>Type</th><th>Agent</th><th>Expiry Date</th><th>Source</th><th>Days Left</th><th>Value (AED)</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="footer"><span>${branch?.name || 'Al Basel Group of Companies'} &mdash; Confidential</span><span>${new Date().toLocaleDateString('en-GB')}</span></div>
    </body></html>`;
  };

  const printDealExpiryReport = (title: string, note: string) => {
    const html = buildDealExpiryReportHTML(title, note);
    const win = window.open('', '_blank');
    if (win) { win.document.write(html); win.document.close(); setTimeout(() => win.print(), 600); }
  };

  const printSingleDealExpiry = (d: any) => {
    const branch = (branches as Branch[]).find(b => b.id === user?.branchId && b.industry === effectiveIndustry)
      || (branches as Branch[]).find(b => b.industry === effectiveIndustry)
      || (branches as Branch[]).find(b => b.id === user?.branchId)
      || (branches as Branch[])[0];
    const primaryColor = branch?.primaryColor || '#2563eb';
    const pc = primaryColor;
    const logoHtml = branch?.logoData
      ? `<img src="${branch.logoData}" style="height:44px;object-fit:contain;display:block;" />`
      : branch?.logo
        ? `<img src="${branch.logo}" style="height:44px;object-fit:contain;display:block;" />`
        : `<div style="font-size:20px;font-weight:800;color:${pc};letter-spacing:-0.5px;">${branch?.name || 'Al Basel Group'}</div>`;
    const isOverdue = d.daysLeft < 0;
    const isUrgent = !isOverdue && d.daysLeft <= 30;
    const isWarning = !isOverdue && !isUrgent && d.daysLeft <= 90;
    const statusColor = isOverdue ? '#b91c1c' : isUrgent ? '#b45309' : isWarning ? '#a16207' : '#047857';
    const statusBg   = isOverdue ? '#fef2f2' : isUrgent ? '#fffbeb' : isWarning ? '#fefce8' : '#f0fdf4';
    const statusBorder = isOverdue ? '#fecaca' : isUrgent ? '#fde68a' : isWarning ? '#fef08a' : '#bbf7d0';
    const statusIcon = isOverdue ? '⚠' : isUrgent ? '⚠' : isWarning ? '◉' : '✓';
    const statusLabel = isOverdue
      ? `Overdue by ${Math.abs(d.daysLeft)} day${Math.abs(d.daysLeft) !== 1 ? 's' : ''}`
      : `${d.daysLeft} day${d.daysLeft !== 1 ? 's' : ''} remaining`;
    const statusSub = isOverdue ? 'This contract has passed its expiry date. Immediate action required.'
      : isUrgent ? 'This contract is expiring very soon. Please take action promptly.'
      : isWarning ? 'This contract is approaching its expiry date.'
      : 'This contract has sufficient time remaining.';
    const sourceBg = d.expirySource === 'ejari' ? '#ecfdf5' : '#eff6ff';
    const sourceTxt = d.expirySource === 'ejari' ? '#065f46' : '#1e40af';
    const sourceBorder = d.expirySource === 'ejari' ? '#6ee7b7' : '#93c5fd';
    const refNo = `CEX-${d.id?.slice(-6).toUpperCase() || '000000'}`;
    const today = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' });
    const expiryFmt = new Date(d.effectiveExpiryDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' });
    const stageLabel = (d.stage || '').replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase());
    const dealTypeLabel = (d.dealType || '').replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase());
    const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"/>
<title>Contract Expiry Notice — ${d.title || 'Deal'}</title>
<style>
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { font-family: 'Segoe UI', system-ui, -apple-system, Arial, sans-serif; font-size: 13px; color: #1e293b; background: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { padding: 0; }
  .page { max-width: 760px; margin: 0 auto; padding: 44px 48px 40px; min-height: 100vh; display: flex; flex-direction: column; }

  /* LETTERHEAD */
  .lh { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 20px; }
  .lh-right { text-align: right; }
  .lh-right .branch-name { font-size: 14px; font-weight: 700; color: #0f172a; margin-bottom: 2px; }
  .lh-right .branch-meta { font-size: 10.5px; color: #64748b; line-height: 1.7; }
  .rule { height: 1px; background: #e2e8f0; margin-bottom: 22px; position: relative; }
  .rule::before { content: ''; position: absolute; left: 0; top: 0; height: 3px; width: 80px; background: ${pc}; border-radius: 2px; top: -1px; }

  /* DOC META */
  .doc-meta { display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 24px; }
  .doc-title { font-size: 22px; font-weight: 800; color: #0f172a; letter-spacing: -0.4px; line-height: 1.15; }
  .doc-title span { font-size: 13px; font-weight: 400; color: #64748b; display: block; margin-top: 4px; letter-spacing: 0; }
  .doc-ref { text-align: right; font-size: 10.5px; color: #64748b; line-height: 1.8; }
  .doc-ref strong { color: #0f172a; font-size: 12px; display: block; }

  /* STATUS BANNER */
  .status-banner { background: ${statusBg}; border: 1px solid ${statusBorder}; border-left: 4px solid ${statusColor}; border-radius: 8px; padding: 14px 18px; display: flex; align-items: flex-start; gap: 14px; margin-bottom: 28px; }
  .status-icon { font-size: 20px; line-height: 1; color: ${statusColor}; flex-shrink: 0; padding-top: 1px; }
  .status-label { font-size: 16px; font-weight: 700; color: ${statusColor}; line-height: 1.2; }
  .status-sub { font-size: 11.5px; color: ${statusColor}; opacity: 0.85; margin-top: 3px; }

  /* SECTION */
  .section-title { font-size: 10px; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: .08em; margin-bottom: 10px; padding-bottom: 6px; border-bottom: 1px solid #f1f5f9; }

  /* GRID */
  .info-grid { display: grid; grid-template-columns: 1fr 1fr; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden; margin-bottom: 24px; }
  .info-cell { padding: 13px 16px; border-bottom: 1px solid #e2e8f0; }
  .info-cell:nth-child(odd) { border-right: 1px solid #e2e8f0; }
  .info-cell:nth-last-child(-n+2) { border-bottom: none; }
  .info-cell.full { grid-column: span 2; border-right: none; }
  .cell-label { font-size: 9.5px; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: .07em; margin-bottom: 5px; }
  .cell-value { font-size: 13px; font-weight: 600; color: #0f172a; line-height: 1.3; }
  .cell-value.muted { color: #475569; font-weight: 400; }
  .cell-value.accent { color: ${pc}; }
  .badge { display: inline-block; padding: 2px 9px; border-radius: 20px; font-size: 10.5px; font-weight: 600; border: 1px solid; }
  .badge-source { background: ${sourceBg}; color: ${sourceTxt}; border-color: ${sourceBorder}; }
  .badge-type { background: #f8fafc; color: #475569; border-color: #e2e8f0; }

  /* SPACER */
  .flex-grow { flex: 1; }

  /* FOOTER */
  .footer { border-top: 1px solid #e2e8f0; padding-top: 14px; display: flex; justify-content: space-between; align-items: center; }
  .footer-left { font-size: 10px; color: #94a3b8; line-height: 1.6; }
  .footer-left strong { color: #64748b; font-weight: 600; }
  .footer-right { font-size: 10px; color: #cbd5e1; text-align: right; }
  .confidential { display: inline-block; border: 1px solid #e2e8f0; border-radius: 3px; padding: 1px 7px; font-size: 9px; color: #94a3b8; text-transform: uppercase; letter-spacing: .08em; font-weight: 600; }

  @media print { body { font-size: 12px; } .page { padding: 28px 32px; } @page { margin: 8mm; size: A4; } }
</style>
</head>
<body>
<div class="page">

  <!-- LETTERHEAD -->
  <div class="lh">
    <div>${logoHtml}</div>
    <div class="lh-right">
      <div class="branch-name">${branch?.name || 'Al Basel Group of Companies'}</div>
      <div class="branch-meta">${[branch?.address, branch?.phone, branch?.website].filter(Boolean).join('<br/>')}</div>
    </div>
  </div>
  <div class="rule"></div>

  <!-- DOC META -->
  <div class="doc-meta">
    <div class="doc-title">
      Contract Expiry Notice
      <span>Issued: ${today}</span>
    </div>
    <div class="doc-ref">
      <strong>${refNo}</strong>
      Reference No.
    </div>
  </div>

  <!-- STATUS BANNER -->
  <div class="status-banner">
    <div class="status-icon">${statusIcon}</div>
    <div>
      <div class="status-label">${statusLabel}</div>
      <div class="status-sub">${statusSub}</div>
    </div>
  </div>

  <!-- DEAL INFO -->
  <div class="section-title">Deal Information</div>
  <div class="info-grid">
    <div class="info-cell full">
      <div class="cell-label">Deal</div>
      <div class="cell-value">${d.title || '—'}</div>
    </div>
    <div class="info-cell">
      <div class="cell-label">Client</div>
      <div class="cell-value">${d.clientName || '—'}</div>
    </div>
    <div class="info-cell">
      <div class="cell-label">Assigned Agent</div>
      <div class="cell-value">${d.agentName || '—'}</div>
    </div>
    <div class="info-cell">
      <div class="cell-label">Deal Type</div>
      <div class="cell-value"><span class="badge badge-type">${dealTypeLabel || '—'}</span></div>
    </div>
    <div class="info-cell">
      <div class="cell-label">Stage</div>
      <div class="cell-value muted">${stageLabel || '—'}</div>
    </div>
    <div class="info-cell">
      <div class="cell-label">Expiry Date</div>
      <div class="cell-value">${expiryFmt}</div>
    </div>
    <div class="info-cell">
      <div class="cell-label">Expiry Source</div>
      <div class="cell-value"><span class="badge badge-source">${d.expirySource === 'ejari' ? 'Ejari' : 'Contract'}</span></div>
    </div>
    <div class="info-cell">
      <div class="cell-label">Deal Value</div>
      <div class="cell-value accent">${d.dealValueNum ? 'AED\u00a0' + d.dealValueNum.toLocaleString('en-AE', { minimumFractionDigits: 0 }) : '—'}</div>
    </div>
  </div>

  <div class="flex-grow"></div>

  <!-- FOOTER -->
  <div class="footer">
    <div class="footer-left">
      <strong>${branch?.name || 'Al Basel Group of Companies'}</strong><br/>
      ${branch?.address || ''}${branch?.phone ? ' &nbsp;·&nbsp; ' + branch.phone : ''}
    </div>
    <div class="footer-right">
      <div class="confidential">Confidential</div>
      <div style="margin-top:4px;">${today}</div>
    </div>
  </div>

</div>
</body></html>`;
    const win = window.open('', '_blank');
    if (win) { win.document.write(html); win.document.close(); setTimeout(() => win.print(), 600); }
  };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--theme-bg-secondary)' }}>

      {/* ── Header ── */}
      <div className="px-6 py-4" style={{ borderBottom: '1px solid var(--theme-border)' }}>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-[var(--theme-accent)]" />
            <h1 className="text-xl font-semibold text-[var(--theme-text-primary)]">Deals Pipeline</h1>
          </div>
          <div className="flex items-center gap-2">
            {/* Pipeline / Report switcher */}
            <div className="flex rounded-lg border border-white/[0.08] overflow-hidden">
              <button
                onClick={() => setView('pipeline')}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 text-sm font-medium transition-colors ${view === 'pipeline' ? 'bg-[var(--theme-bg-active)] text-[var(--theme-text-primary)]' : 'text-[var(--theme-text-muted)] hover:bg-white/[0.04]'}`}
              >
                <Building2 className="w-3.5 h-3.5" />Pipeline
              </button>
              <button
                onClick={() => setView('report')}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 text-sm font-medium transition-colors border-l border-white/[0.08] ${view === 'report' ? 'bg-[var(--theme-bg-active)] text-[var(--theme-text-primary)]' : 'text-[var(--theme-text-muted)] hover:bg-white/[0.04]'}`}
              >
                <BarChart3 className="w-3.5 h-3.5" />Report
              </button>
            </div>
            <button
              onClick={() => setShowCreateModal(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-full text-sm font-medium bg-[var(--theme-accent)] text-[var(--theme-accent-on)] hover:bg-[var(--theme-accent-hover)] transition-colors"
            >
              <Plus className="w-4 h-4" /> New Deal
            </button>
          </div>
        </div>

        {/* Industry / deal-type tabs — pipeline view only */}
        {view === 'pipeline' && (
          <>
            {allowedIndustries.length > 1 && (
              <div className="flex gap-1.5 mb-3 flex-wrap">
                {allowedIndustries.map(ind => {
                  const cfg = INDUSTRY_CONFIG[ind];
                  const active = effectiveIndustry === ind;
                  return (
                    <button key={ind}
                      onClick={() => {
                        setActiveIndustry(ind);
                        const firstType = Object.keys(INDUSTRY_CONFIG[ind].dealTypes)[0];
                        setActiveDealType(firstType);
                        setSelectedDealId(null);
                      }}
                      className="px-3.5 py-1.5 text-sm font-medium rounded-full transition-all"
                      style={{
                        backgroundColor: active ? cfg.color : 'transparent',
                        color: active ? '#000' : 'var(--theme-text-muted)',
                        border: active ? 'none' : '1px solid var(--theme-border-strong)',
                      }}
                    >
                      {cfg.label}
                    </button>
                  );
                })}
              </div>
            )}
            <div className="flex gap-1.5 flex-wrap">
              {dealTypeKeys.map(typeKey => {
                const active = effectiveDealType === typeKey;
                return (
                  <button key={typeKey}
                    onClick={() => { setActiveDealType(typeKey); setSelectedDealId(null); }}
                    className="px-3.5 py-1.5 text-sm font-medium rounded-full transition-all"
                    style={{
                      backgroundColor: active ? 'var(--theme-bg-active)' : 'transparent',
                      color: active ? 'var(--theme-text-primary)' : 'var(--theme-text-muted)',
                      border: active ? '1px solid var(--theme-border-strong)' : '1px solid var(--theme-border)',
                    }}
                  >
                    {industryCfg.dealTypes[typeKey]}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>

      {view === 'pipeline' && <>
      {/* ── Summary cards ── */}
      <div className="px-6 pt-4 pb-0">
        <div className="flex gap-4 mb-0">
          {[
            { icon: <TrendingUp className="w-4 h-4 text-[var(--theme-accent)]" />, label: 'Pipeline Value (Active)', value: fmt(String(pipelineSummary.pipelineValue)), sub: `${pipelineSummary.activeCount} active deal${pipelineSummary.activeCount !== 1 ? 's' : ''}`, warn: pipelineSummary.activeMissingPrice > 0 ? `${pipelineSummary.activeMissingPrice} missing price` : null, color: 'var(--theme-text-primary)' },
            { icon: <Trophy className="w-4 h-4 text-emerald-500" />, label: 'Closed Won', value: fmt(String(pipelineSummary.closedWonValue)), sub: `${pipelineSummary.wonCount} won deal${pipelineSummary.wonCount !== 1 ? 's' : ''}`, warn: pipelineSummary.wonMissingPrice > 0 ? `${pipelineSummary.wonMissingPrice} missing price` : null, color: 'rgb(16 185 129)' },
            { icon: <Scale className="w-4 h-4 text-violet-400" />, label: 'Weighted Forecast', value: fmt(String(pipelineSummary.weightedPipelineValue)), sub: 'probability-weighted active pipeline', warn: null, color: 'rgb(167 139 250)' },
          ].map(card => (
            <div key={card.label} className="flex-1 rounded-xl p-4" style={{ backgroundColor: 'var(--theme-bg-primary)', border: '1px solid var(--theme-border)' }}>
              <div className="flex items-center gap-2 mb-2">{card.icon}<span className="text-xs font-medium uppercase tracking-wider text-[var(--theme-text-muted)]">{card.label}</span></div>
              <div className="text-2xl font-bold" style={{ color: card.color }}>{card.value}</div>
              <div className="flex items-center gap-3 mt-1.5">
                <span className="text-xs text-[var(--theme-text-muted)]">{card.sub}</span>
                {card.warn && <span className="text-xs text-amber-500">{card.warn}</span>}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Kanban ── */}
      <div className="px-6 py-5">
        {isLoading ? (
          <div className="flex items-center justify-center h-48">
            <Loader2 className="w-8 h-8 animate-spin text-[var(--theme-accent)]" />
          </div>
        ) : (
          <div className="overflow-x-auto pb-4">
            <div className="flex gap-4" style={{ minWidth: `${stages.length * 280}px` }}>
              {stages.map(stage => {
                const stageDeals = dealsByStage.get(stage) || [];
                const isWon  = stage === 'closed_won' || stage === 'closed';
                const isLost = stage === 'closed_lost';
                return (
                  <div key={stage} className="flex-shrink-0 rounded-xl border border-white/[0.06] bg-[var(--theme-bg-tertiary)]" style={{ width: 270 }}>
                    <div className="px-4 py-3 border-b border-white/[0.04] flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: isWon ? 'rgb(16 185 129)' : isLost ? 'rgb(239 68 68)' : 'var(--theme-text-muted)' }}>
                        {stageLabel(stage)}
                      </span>
                      <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-white/[0.05] text-[var(--theme-text-dim)]">
                        {stageDeals.length}
                      </span>
                    </div>
                    <div className="p-2 space-y-2 max-h-[calc(100vh-320px)] overflow-y-auto">
                      {stageDeals.length === 0 ? (
                        <div className="text-center py-6 text-xs text-[var(--theme-text-dim)]">No deals</div>
                      ) : stageDeals.map(deal => {
                        const client = clientMap.get(deal.clientId);
                        return (
                          <div key={deal.id}
                            onClick={() => setSelectedDealId(deal.id)}
                            className="rounded-lg border border-white/[0.06] bg-[var(--theme-bg-secondary)] p-3 cursor-pointer hover:border-[#8ab4f8]/30 transition-all"
                          >
                            <p className="text-sm font-medium text-[var(--theme-text-primary)] truncate">{deal.title}</p>
                            <p className="text-xs text-[var(--theme-text-muted)] truncate mt-1">{client?.name || 'Unknown client'}</p>
                            <div className="flex items-center justify-between mt-2">
                              <span className="text-xs font-medium text-[var(--theme-accent)]">{fmt(deal.dealValue, deal.currency)}</span>
                              <span className="text-xs text-[var(--theme-text-dim)] flex items-center gap-1">
                                <Clock className="w-3 h-3" />{daysSince(deal.stageChangedAt)}d
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
      </>}

      {/* ── Report View ── */}
      {view === 'report' && (
        <div className="px-6 py-5 space-y-6">
          {/* Filters bar */}
          <div className="flex flex-wrap gap-3 items-center">
            <div className="relative flex-1 min-w-[180px] max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--theme-text-dim)]" />
              <input
                value={rptSearch}
                onChange={e => setRptSearch(e.target.value)}
                placeholder="Search deals…"
                className="w-full pl-8 pr-3 py-1.5 text-sm rounded-lg bg-[var(--theme-bg-tertiary)] border border-white/[0.06] text-[var(--theme-text-primary)] placeholder-[var(--theme-text-dim)] focus:outline-none"
              />
            </div>
            <select value={rptTypeFilter} onChange={e => setRptTypeFilter(e.target.value)}
              className="px-3 py-1.5 text-sm rounded-lg bg-[var(--theme-bg-tertiary)] border border-white/[0.06] text-[var(--theme-text-primary)] focus:outline-none">
              <option value="all">All Types</option>
              {rptTypes.map((t: string) => <option key={t} value={t}>{t}</option>)}
            </select>
            <select value={rptStageFilter} onChange={e => setRptStageFilter(e.target.value)}
              className="px-3 py-1.5 text-sm rounded-lg bg-[var(--theme-bg-tertiary)] border border-white/[0.06] text-[var(--theme-text-primary)] focus:outline-none">
              <option value="all">All Stages</option>
              {rptStages.map((s: string) => <option key={s} value={s}>{DEAL_STAGE_LABELS[s as keyof typeof DEAL_STAGE_LABELS] || s}</option>)}
            </select>
            <select value={rptAgentFilter} onChange={e => setRptAgentFilter(e.target.value)}
              className="px-3 py-1.5 text-sm rounded-lg bg-[var(--theme-bg-tertiary)] border border-white/[0.06] text-[var(--theme-text-primary)] focus:outline-none">
              <option value="all">All Agents</option>
              {(usersRaw as any[]).map((u: any) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
            <button
              onClick={() => downloadCSV(exportDealsCSV(), `deals-report-${new Date().toISOString().slice(0,10)}.csv`)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 text-sm font-medium rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20 transition-colors ml-auto"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
          </div>

          {/* Summary row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { label: 'Total Deals', value: filteredDeals.length, color: 'var(--theme-text-primary)' },
              { label: 'Total Value', value: `AED ${filteredDeals.reduce((s: number, d: any) => s + d.dealValueNum, 0).toLocaleString('en-AE', { maximumFractionDigits: 0 })}`, color: 'var(--theme-accent)' },
              { label: 'Total Commission', value: `AED ${filteredDeals.reduce((s: number, d: any) => s + d.totalCommission, 0).toLocaleString('en-AE', { maximumFractionDigits: 0 })}`, color: 'rgb(16 185 129)' },
              { label: 'Avg Days in Stage', value: filteredDeals.length ? Math.round(filteredDeals.reduce((s: number, d: any) => s + d.daysInStage, 0) / filteredDeals.length) + 'd' : '—', color: 'rgb(251 191 36)' },
            ].map(card => (
              <div key={card.label} className="rounded-xl border border-white/[0.06] bg-[var(--theme-bg-tertiary)] p-4">
                <div className="text-xs text-[var(--theme-text-muted)] mb-1">{card.label}</div>
                <div className="text-xl font-bold" style={{ color: card.color }}>{card.value}</div>
              </div>
            ))}
          </div>

          {/* Deals table */}
          <div className="rounded-xl border border-white/[0.06] bg-[var(--theme-bg-tertiary)] overflow-hidden">
            <div className="px-4 py-3 border-b border-white/[0.04] flex items-center gap-2">
              <Handshake className="w-4 h-4 text-[var(--theme-accent)]" />
              <span className="text-sm font-semibold text-[var(--theme-text-primary)]">Deals Report</span>
              <span className="ml-auto text-xs text-[var(--theme-text-dim)]">{filteredDeals.length} deals</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/[0.04]">
                    {['Deal','Client','Type','Stage','Value (AED)','Offer Price','Final Price','Vehicle','Move In','Move Out','Ejari #','Commission','Payments','Pmt Total','Agent','Days','Created',''].map(h => (
                      <th key={h} className="px-4 py-2.5 text-left text-xs font-semibold text-[var(--theme-text-muted)] whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredDeals.length === 0 ? (
                    <tr><td colSpan={18} className="px-4 py-8 text-center text-sm text-[var(--theme-text-dim)]">No deals match the current filters.</td></tr>
                  ) : filteredDeals.map((d: any) => (
                    <tr key={d.id} className="border-b border-white/[0.03] hover:bg-white/[0.02] transition-colors">
                      <td className="px-4 py-2.5 font-medium text-[var(--theme-text-primary)] max-w-[160px] truncate cursor-pointer" onClick={() => { setView('pipeline'); setSelectedDealId(d.id); }}>{d.title}</td>
                      <td className="px-4 py-2.5 text-[var(--theme-text-muted)] whitespace-nowrap cursor-pointer" onClick={() => { setView('pipeline'); setSelectedDealId(d.id); }}>{d.clientName}</td>
                      <td className="px-4 py-2.5 text-[var(--theme-text-muted)] whitespace-nowrap capitalize">{d.dealType || '—'}</td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-white/[0.06] text-[var(--theme-text-muted)]">
                          {DEAL_STAGE_LABELS[d.stage as keyof typeof DEAL_STAGE_LABELS] || d.stage || '—'}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-[var(--theme-accent)] font-medium whitespace-nowrap">{d.dealValueNum ? d.dealValueNum.toLocaleString('en-AE', { maximumFractionDigits: 0 }) : '—'}</td>
                      <td className="px-4 py-2.5 text-[var(--theme-text-muted)] whitespace-nowrap">{d.offerPriceNum ? d.offerPriceNum.toLocaleString('en-AE', { maximumFractionDigits: 0 }) : '—'}</td>
                      <td className="px-4 py-2.5 text-[var(--theme-text-muted)] whitespace-nowrap">{d.finalPriceNum ? d.finalPriceNum.toLocaleString('en-AE', { maximumFractionDigits: 0 }) : '—'}</td>
                      <td className="px-4 py-2.5 text-[var(--theme-text-muted)] whitespace-nowrap max-w-[130px] truncate" title={d.vehicleLabel}>{d.vehicleLabel || '—'}</td>
                      <td className="px-4 py-2.5 text-[var(--theme-text-muted)] whitespace-nowrap">{d.moveIn ? new Date(d.moveIn).toLocaleDateString('en-GB') : '—'}</td>
                      <td className="px-4 py-2.5 text-[var(--theme-text-muted)] whitespace-nowrap">{d.moveOut ? new Date(d.moveOut).toLocaleDateString('en-GB') : '—'}</td>
                      <td className="px-4 py-2.5 text-[var(--theme-text-muted)] whitespace-nowrap">{d.ejariNumber || '—'}</td>
                      <td className="px-4 py-2.5 text-emerald-400 whitespace-nowrap">{d.totalCommission ? d.totalCommission.toLocaleString('en-AE', { maximumFractionDigits: 0 }) : '—'}</td>
                      <td className="px-4 py-2.5 text-[var(--theme-text-muted)] whitespace-nowrap">
                        {d.chequeCount > 0 ? (
                          <span className="flex items-center gap-1.5">
                            <span>{d.chequeCount}</span>
                            {d.pendingCheques > 0 && <span className="px-1.5 py-0.5 rounded text-[10px] bg-amber-500/10 text-amber-400">{d.pendingCheques}P</span>}
                            {d.bouncedCheques > 0 && <span className="px-1.5 py-0.5 rounded text-[10px] bg-red-500/10 text-red-400">{d.bouncedCheques}B</span>}
                            {d.clearedCheques > 0 && <span className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-500/10 text-emerald-400">{d.clearedCheques}C</span>}
                          </span>
                        ) : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-[var(--theme-text-muted)] whitespace-nowrap">{d.chequeTotal ? d.chequeTotal.toLocaleString('en-AE', { maximumFractionDigits: 0 }) : '—'}</td>
                      <td className="px-4 py-2.5 text-[var(--theme-text-muted)] whitespace-nowrap">{d.agentName}</td>
                      <td className="px-4 py-2.5 text-[var(--theme-text-muted)] whitespace-nowrap">{d.daysInStage}d</td>
                      <td className="px-4 py-2.5 text-[var(--theme-text-dim)] whitespace-nowrap">{d.createdAt ? new Date(d.createdAt).toLocaleDateString('en-GB') : '—'}</td>
                      <td className="px-3 py-2.5">
                        <button
                          onClick={e => { e.stopPropagation(); downloadCSV(exportSingleDealCSV(d), `deal-${(d.title || d.id).replace(/\s+/g,'_').slice(0,40)}.csv`); }}
                          className="p-1.5 rounded hover:bg-white/[0.06] text-[var(--theme-text-dim)] hover:text-emerald-400 transition-colors"
                          title="Export this deal as CSV"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Deal Contract Expiry Filter */}
          <div className="rounded-xl border border-blue-500/20 bg-blue-500/5 overflow-hidden">
            <div className="px-4 py-3 border-b border-blue-500/10 flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-blue-400">Deal Contract Expiry</span>
                {dealContractExpiry.length > 0 && (
                  <span className="text-xs text-blue-400/70">{dealContractExpiry.length} deal{dealContractExpiry.length !== 1 ? 's' : ''}</span>
                )}
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <label className="text-xs text-[var(--theme-text-muted)]">Expiry Month</label>
                <input type="month" value={dealExpiryMonth} onChange={e => setDealExpiryMonth(e.target.value)}
                  className="px-2 py-1 text-xs rounded bg-[var(--theme-bg-tertiary)] border border-white/[0.06] text-[var(--theme-text-primary)] focus:outline-none" />
                {dealExpiryMonth && (
                  <button onClick={() => setDealExpiryMonth('')}
                    className="text-xs text-[var(--theme-text-muted)] hover:text-[var(--theme-text-primary)]">Clear</button>
                )}
                {dealContractExpiry.length > 0 && (<>
                  <button
                    onClick={() => downloadCSV(exportDealExpiryCSV(), `deal-contract-expiry-${new Date().toISOString().slice(0,10)}.csv`)}
                    className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded bg-blue-500/10 text-blue-400 border border-blue-500/20 hover:bg-blue-500/20 transition-colors"
                  >
                    <Download className="w-3 h-3" /> CSV
                  </button>
                  <button
                    onClick={() => { setReportActivePanel('preview'); setShowExpiryReportModal(true); }}
                    className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded bg-blue-500/10 text-blue-400 border border-blue-500/20 hover:bg-blue-500/20 transition-colors"
                  >
                    <FileText className="w-3 h-3" /> PDF
                  </button>
                </>)}
              </div>
            </div>
            {dealContractExpiry.length === 0 ? (
              <p className="px-4 py-6 text-xs text-center text-[var(--theme-text-dim)]">
                {dealExpiryMonth ? 'No deals with contract expiry in that month.' : 'No deals have a contract expiry date set. Open a deal and set a Contract Expiry Date to track it here.'}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-blue-500/[0.07]">
                      {['Deal','Client','Type','Agent','Expiry Date','Source','Days Left','Value (AED)','Contracts','Actions'].map(h => (
                        <th key={h} className="px-4 py-3 text-left text-[11px] font-semibold text-blue-400 uppercase tracking-wide whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {dealContractExpiry.map((d: any, i: number) => {
                      const contractFiles: Array<{url:string;name:string}> = Array.isArray(d.contractFiles) && (d.contractFiles as any[]).length > 0
                        ? d.contractFiles as any
                        : d.contractFileUrl ? [{ url: d.contractFileUrl, name: 'Contract' }] : [];
                      return (
                        <tr key={d.id}
                          className={`border-b border-blue-500/[0.07] hover:bg-blue-500/[0.06] transition-colors ${i % 2 === 0 ? '' : 'bg-blue-500/[0.02]'}`}>
                          <td className="px-4 py-3 cursor-pointer" onClick={() => setSelectedDealId(d.id)}>
                            <span className="font-semibold text-[var(--theme-text-primary)] hover:text-[var(--theme-accent)] transition-colors max-w-[160px] block truncate">{d.title}</span>
                            <span className="text-[10px] text-[var(--theme-text-dim)]">{d.clientName}</span>
                          </td>
                          <td className="px-4 py-3 text-[var(--theme-text-muted)] text-xs cursor-pointer" onClick={() => setSelectedDealId(d.id)}>{d.clientName}</td>
                          <td className="px-4 py-3 cursor-pointer" onClick={() => setSelectedDealId(d.id)}>
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/[0.06] text-[var(--theme-text-muted)] capitalize">{d.dealType}</span>
                          </td>
                          <td className="px-4 py-3 text-[var(--theme-text-muted)] text-xs cursor-pointer" onClick={() => setSelectedDealId(d.id)}>{d.agentName}</td>
                          <td className="px-4 py-3 whitespace-nowrap cursor-pointer" onClick={() => setSelectedDealId(d.id)}>
                            <span className="text-[var(--theme-text-primary)] font-medium text-xs">{new Date(d.effectiveExpiryDate).toLocaleDateString('en-GB')}</span>
                          </td>
                          <td className="px-4 py-3 cursor-pointer" onClick={() => setSelectedDealId(d.id)}>
                            <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${d.expirySource === 'ejari' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-blue-500/15 text-blue-400'}`}>
                              {d.expirySource === 'ejari' ? 'Ejari' : 'Contract'}
                            </span>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap cursor-pointer" onClick={() => setSelectedDealId(d.id)}>
                            <span className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-lg ${d.daysLeft < 0 ? 'bg-red-500/15 text-red-400' : d.daysLeft <= 30 ? 'bg-red-500/15 text-red-400' : d.daysLeft <= 90 ? 'bg-amber-500/15 text-amber-400' : 'bg-emerald-500/15 text-emerald-400'}`}>
                              {d.daysLeft < 0 ? `${Math.abs(d.daysLeft)}d overdue` : `${d.daysLeft}d left`}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-[var(--theme-accent)] font-semibold text-xs cursor-pointer" onClick={() => setSelectedDealId(d.id)}>
                            {d.dealValueNum ? `AED ${d.dealValueNum.toLocaleString('en-AE', {minimumFractionDigits:0})}` : '—'}
                          </td>
                          <td className="px-4 py-3">
                            {contractFiles.length === 0 ? (
                              <span className="text-[10px] text-[var(--theme-text-dim)]">—</span>
                            ) : (
                              <div className="flex flex-col gap-1">
                                {contractFiles.map((f, fi) => (
                                  <a key={fi} href={f.url} target="_blank" rel="noopener noreferrer" download
                                    className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded bg-[var(--theme-accent)]/10 text-[var(--theme-accent)] hover:bg-[var(--theme-accent)]/20 transition-colors whitespace-nowrap max-w-[120px] truncate"
                                    onClick={e => e.stopPropagation()}>
                                    <Download className="w-2.5 h-2.5 flex-shrink-0" />
                                    <span className="truncate">{f.name || `File ${fi + 1}`}</span>
                                  </a>
                                ))}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <div className="flex items-center gap-1">
                              <button
                                onClick={e => { e.stopPropagation(); setSelectedDealId(d.id); }}
                                title="Edit deal"
                                className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-medium rounded bg-white/[0.05] text-[var(--theme-text-muted)] hover:bg-white/[0.1] hover:text-[var(--theme-text-primary)] transition-colors">
                                <UserIcon className="w-3 h-3" /> Edit
                              </button>
                              <button
                                onClick={e => { e.stopPropagation(); printSingleDealExpiry(d); }}
                                title="Download single PDF notice"
                                className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-medium rounded bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 transition-colors">
                                <FileText className="w-3 h-3" /> PDF
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Property Contract Expiry Alerts (Inventory) */}
          {contractExpiryAlerts.length > 0 && (
            <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 overflow-hidden">
              <div className="px-4 py-3 border-b border-amber-500/10 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-amber-400">Contract Expiry Alerts</span>
                  <span className="text-xs text-amber-500/70">{contractExpiryAlerts.length} properties</span>
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-xs text-[var(--theme-text-muted)]">Within</label>
                  <select value={expiryDays} onChange={e => setExpiryDays(Number(e.target.value))}
                    className="px-2 py-1 text-xs rounded bg-[var(--theme-bg-tertiary)] border border-white/[0.06] text-[var(--theme-text-primary)] focus:outline-none">
                    {[30,60,90,180].map(d => <option key={d} value={d}>{d} days</option>)}
                  </select>
                  <button
                    onClick={() => downloadCSV(exportExpiryCSV(), `expiry-alerts-${new Date().toISOString().slice(0,10)}.csv`)}
                    className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded bg-amber-500/10 text-amber-400 border border-amber-500/20 hover:bg-amber-500/20 transition-colors"
                  >
                    <Download className="w-3 h-3" /> CSV
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-amber-500/10">
                      {['Property','Client','Agent','Expiry Date','Days Left','Category','Value'].map(h => (
                        <th key={h} className="px-4 py-2.5 text-left text-xs font-semibold text-[var(--theme-text-muted)] whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {contractExpiryAlerts.map((item: any) => (
                      <tr key={item.id} className="border-b border-amber-500/10 hover:bg-amber-500/5 transition-colors">
                        <td className="px-4 py-2.5 font-medium text-[var(--theme-text-primary)] max-w-[160px] truncate">{item.title}</td>
                        <td className="px-4 py-2.5 text-[var(--theme-text-muted)]">{item.clientName}</td>
                        <td className="px-4 py-2.5 text-[var(--theme-text-muted)]">{item.agentName}</td>
                        <td className="px-4 py-2.5 text-[var(--theme-text-muted)] whitespace-nowrap">{new Date(item.contractExpiryDate).toLocaleDateString('en-GB')}</td>
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <span className={`font-semibold ${item.daysLeft <= 30 ? 'text-red-400' : item.daysLeft <= 60 ? 'text-amber-400' : 'text-yellow-300'}`}>
                            {item.daysLeft}d
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-[var(--theme-text-muted)] capitalize">{item.listingCategory || '—'}</td>
                        <td className="px-4 py-2.5 text-[var(--theme-accent)]">{item.price ? `AED ${Number(item.price).toLocaleString('en-AE')}` : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {showCreateModal && (
        <CreateDealModal
          industry={effectiveIndustry}
          dealType={effectiveDealType}
          clients={clients as Client[]}
          onClose={() => setShowCreateModal(false)}
        />
      )}

      {selectedDealId && (
        <DealDetailPanel
          dealId={selectedDealId}
          industry={effectiveIndustry}
          dealType={effectiveDealType}
          clients={clients as Client[]}
          onClose={() => setSelectedDealId(null)}
        />
      )}

      {/* Deal Expiry Report Editor Modal */}
      {showExpiryReportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }}>
          <div className="w-full max-w-5xl h-[90vh] flex flex-col rounded-2xl overflow-hidden border border-white/[0.08]" style={{ background: 'var(--theme-bg-primary)' }}>
            {/* Modal Header */}
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/[0.06]" style={{ background: 'var(--theme-bg-secondary)' }}>
              <div className="flex items-center gap-3">
                <FileText className="w-4 h-4 text-blue-400" />
                <span className="text-sm font-semibold text-[var(--theme-text-primary)]">Deal Expiry Report</span>
                <span className="text-xs text-[var(--theme-text-dim)] px-2 py-0.5 rounded-full bg-white/[0.05]">{dealContractExpiry.length} deal{dealContractExpiry.length !== 1 ? 's' : ''}</span>
              </div>
              <div className="flex items-center gap-2">
                {/* Panel toggle */}
                <div className="flex rounded-lg border border-white/[0.08] overflow-hidden text-xs">
                  <button onClick={() => setReportActivePanel('edit')}
                    className={`px-3 py-1.5 font-medium transition-colors ${reportActivePanel === 'edit' ? 'bg-blue-500/20 text-blue-400' : 'text-[var(--theme-text-muted)] hover:bg-white/[0.04]'}`}>
                    Edit
                  </button>
                  <button onClick={() => setReportActivePanel('preview')}
                    className={`px-3 py-1.5 font-medium transition-colors ${reportActivePanel === 'preview' ? 'bg-blue-500/20 text-blue-400' : 'text-[var(--theme-text-muted)] hover:bg-white/[0.04]'}`}>
                    Preview
                  </button>
                </div>
                <button
                  onClick={() => printDealExpiryReport(reportTitle, reportNote)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-500 text-white hover:bg-blue-600 transition-colors">
                  <Download className="w-3.5 h-3.5" /> Print / Save PDF
                </button>
                <button onClick={() => setShowExpiryReportModal(false)}
                  className="p-1.5 rounded-lg text-[var(--theme-text-muted)] hover:bg-white/[0.06] transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="flex flex-1 overflow-hidden">
              {/* Edit Panel */}
              {reportActivePanel === 'edit' && (
                <div className="w-full p-6 overflow-y-auto space-y-6">
                  <div>
                    <label className="block text-xs font-semibold text-[var(--theme-text-muted)] uppercase tracking-wide mb-1.5">Report Title</label>
                    <input
                      value={reportTitle}
                      onChange={e => setReportTitle(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[var(--theme-bg-secondary)] border border-white/[0.08] text-[var(--theme-text-primary)] text-sm focus:outline-none focus:border-blue-500/50"
                      placeholder="Deal Contract Expiry Report"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[var(--theme-text-muted)] uppercase tracking-wide mb-1.5">Introductory Note <span className="font-normal normal-case text-[var(--theme-text-dim)]">(optional — appears below the header)</span></label>
                    <textarea
                      value={reportNote}
                      onChange={e => setReportNote(e.target.value)}
                      rows={4}
                      className="w-full px-3 py-2 rounded-lg bg-[var(--theme-bg-secondary)] border border-white/[0.08] text-[var(--theme-text-primary)] text-sm focus:outline-none focus:border-blue-500/50 resize-none"
                      placeholder="e.g. Please review the following contracts expiring this month and take appropriate action."
                    />
                  </div>
                  <div className="rounded-xl border border-white/[0.06] bg-[var(--theme-bg-secondary)] p-4 space-y-2">
                    <p className="text-xs font-semibold text-[var(--theme-text-muted)] uppercase tracking-wide mb-3">Report Summary</p>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="flex justify-between"><span className="text-[var(--theme-text-dim)]">Total Deals</span><span className="font-semibold text-[var(--theme-text-primary)]">{dealContractExpiry.length}</span></div>
                      <div className="flex justify-between"><span className="text-[var(--theme-text-dim)]">Expired / Overdue</span><span className="font-semibold text-red-400">{dealContractExpiry.filter((d:any) => d.daysLeft < 0).length}</span></div>
                      <div className="flex justify-between"><span className="text-[var(--theme-text-dim)]">Expiring ≤ 30 days</span><span className="font-semibold text-amber-400">{dealContractExpiry.filter((d:any) => d.daysLeft >= 0 && d.daysLeft <= 30).length}</span></div>
                      <div className="flex justify-between"><span className="text-[var(--theme-text-dim)]">Total Value (AED)</span><span className="font-semibold text-[var(--theme-accent)]">{dealContractExpiry.reduce((s:number,d:any)=>s+(d.dealValueNum||0),0).toLocaleString('en-AE',{minimumFractionDigits:0})}</span></div>
                    </div>
                  </div>
                  <div className="pt-2">
                    <button onClick={() => setReportActivePanel('preview')}
                      className="w-full py-2.5 rounded-lg border border-blue-500/30 text-blue-400 text-sm font-medium hover:bg-blue-500/10 transition-colors">
                      Preview Report →
                    </button>
                  </div>
                </div>
              )}

              {/* Preview Panel */}
              {reportActivePanel === 'preview' && (
                <div className="flex-1 overflow-hidden bg-[#e8eaed] p-4">
                  <iframe
                    srcDoc={buildDealExpiryReportHTML(reportTitle, reportNote)}
                    className="w-full h-full rounded-lg shadow-xl border-0 bg-white"
                    title="Report Preview"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Create Deal Modal ────────────────────────────────────────────────────────
function CreateDealModal({ industry, dealType, clients, onClose }: {
  industry: IndustryKey; dealType: string; clients: Client[]; onClose: () => void;
}) {
  const cfg = INDUSTRY_CONFIG[industry];
  const [selectedType, setSelectedType] = useState(dealType);
  const stages = cfg.stages[selectedType] ?? [];

  const [form, setForm] = useState({
    title: '', dealType: selectedType, industry,
    stage: stages[0] ?? '',
    clientId: '', dealValue: '', currency: 'AED', notes: '',
  });

  const createDeal = useMutation({
    mutationFn: (data: typeof form) => apiRequest('/api/deals', { method: 'POST', body: JSON.stringify(data) }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['/api/deals'] }); toast.success('Deal created'); onClose(); },
    onError: (err: Error) => toast.error(err.message || 'Failed to create deal'),
  });

  const handleTypeChange = (t: string) => {
    const s = cfg.stages[t]?.[0] ?? '';
    setSelectedType(t);
    setForm(f => ({ ...f, dealType: t, stage: s }));
  };

  const input = "w-full py-2 px-3 text-sm rounded-lg bg-[var(--theme-bg-tertiary)] border border-white/[0.08] text-[var(--theme-text-primary)] placeholder-[var(--theme-text-dim)] focus:outline-none focus:border-[#8ab4f8]/50";
  const label = "block text-xs font-medium text-[var(--theme-text-muted)] uppercase tracking-wider mb-1.5";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ backgroundColor: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }} onClick={onClose}>
      <div className="w-full max-w-md rounded-xl border border-white/[0.06] bg-[var(--theme-bg-tertiary)] shadow-2xl max-h-[90vh] overflow-auto" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.04]">
          <div>
            <h2 className="text-base font-semibold text-[var(--theme-text-primary)]">New Deal</h2>
            <p className="text-xs mt-0.5" style={{ color: cfg.color }}>{cfg.label}</p>
          </div>
          <button onClick={onClose} className="p-1 rounded hover:bg-white/[0.05] text-[var(--theme-text-muted)]"><X className="w-4 h-4" /></button>
        </div>
        <form onSubmit={e => { e.preventDefault(); if (!form.title || !form.clientId) { toast.error('Title and client are required'); return; } createDeal.mutate(form); }} className="p-5 space-y-4">
          <div>
            <label className={label}>Title</label>
            <input className={input} value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} required />
          </div>
          <div>
            <label className={label}>Deal Type</label>
            <select className={input} value={selectedType} onChange={e => handleTypeChange(e.target.value)}>
              {Object.entries(cfg.dealTypes).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div>
            <label className={label}>Client</label>
            <select className={input} value={form.clientId} onChange={e => setForm(f => ({ ...f, clientId: e.target.value }))} required>
              <option value="">Select a client</option>
              {clients.map(c => <option key={c.id} value={c.id}>{c.name}{c.company ? ` — ${c.company}` : ''}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={label}>Deal Value</label>
              <input className={input} type="number" value={form.dealValue} onChange={e => setForm(f => ({ ...f, dealValue: e.target.value }))} />
            </div>
            <div>
              <label className={label}>Currency</label>
              <select className={input} value={form.currency} onChange={e => setForm(f => ({ ...f, currency: e.target.value }))}>
                <option>AED</option><option>USD</option><option>EUR</option><option>GBP</option>
              </select>
            </div>
          </div>
          <div>
            <label className={label}>Notes</label>
            <textarea className={input} rows={3} value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium rounded-lg border border-white/[0.08] text-[var(--theme-text-muted)] hover:bg-white/[0.03]">Cancel</button>
            <button type="submit" disabled={createDeal.isPending} className="px-4 py-2 text-sm font-medium rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-on)] hover:bg-[var(--theme-accent-hover)] disabled:opacity-50">
              {createDeal.isPending ? 'Creating…' : 'Create Deal'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Deal Detail Panel ────────────────────────────────────────────────────────
function DealDetailPanel({ dealId, industry, dealType, clients, onClose }: {
  dealId: string; industry: IndustryKey; dealType: string; clients: Client[]; onClose: () => void;
}) {
  const { user: currentUser } = useAuth();
  const [showLostReasonModal, setShowLostReasonModal] = useState(false);
  const [lostReason, setLostReason] = useState('');
  const [lostNotes, setLostNotes] = useState('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showCommissionForm, setShowCommissionForm] = useState(false);
  const [showAddCheque, setShowAddCheque] = useState(false);
  const [newCheque, setNewCheque] = useState({ date: '', amount: '', chequeNumber: '', bank: '', status: 'pending' });
  const [chequeWarning, setChequeWarning] = useState('');
  const [isUploadingContract, setIsUploadingContract] = useState(false);
  const contractInputRef = useRef<HTMLInputElement>(null);

  const cfg = INDUSTRY_CONFIG[industry] ?? INDUSTRY_CONFIG.real_estate;

  const { data: dealsData = [] } = useQuery<Deal[]>({
    queryKey: ['/api/deals', industry, dealType],
    queryFn: () => apiRequest(`/api/deals?industry=${industry}&dealType=${dealType}`),
  });

  const { data: teamUsers = [] } = useQuery<TeamUser[]>({
    queryKey: ['/api/users'],
    queryFn: () => apiRequest('/api/users'),
  });

  const userMap = new Map<string, TeamUser>();
  (teamUsers as TeamUser[]).forEach(u => userMap.set(u.id, u));

  const deal = (dealsData as Deal[]).find(d => d.id === dealId);
  const dealIndustry = (deal?.industry || industry) as IndustryKey;
  const dealCfg = INDUSTRY_CONFIG[dealIndustry] ?? cfg;
  const activeDealType = deal?.dealType ?? dealType;

  const { data: history = [] } = useQuery<StageHistoryEntry[]>({
    queryKey: ['/api/deals', dealId, 'history'],
    queryFn: () => apiRequest(`/api/deals/${dealId}/history`),
    enabled: !!dealId,
  });

  const { data: allCommissions = [] } = useQuery<Commission[]>({
    queryKey: ['/api/commissions'],
    queryFn: () => apiRequest('/api/commissions'),
  });

  const dealCommissions = (allCommissions as Commission[]).filter(c => c.dealId === dealId);
  const stages = dealCfg.stages[activeDealType] ?? [];
  const client = deal ? clients.find(c => c.id === deal.clientId) : null;

  const updateDeal = useMutation({
    mutationFn: (data: Record<string, any>) => apiRequest(`/api/deals/${dealId}`, { method: 'PUT', body: JSON.stringify(data) }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['/api/deals'] }); toast.success('Deal updated'); },
    onError: (err: any) => toast.error(err?.message || err?.response?.message || 'Failed to update deal'),
  });

  const handleContractUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setIsUploadingContract(true);
    try {
      const existing: Array<{ url: string; name: string }> = Array.isArray(deal?.contractFiles) ? deal.contractFiles as any : [];
      const uploaded: Array<{ url: string; name: string }> = [];
      for (const file of files) {
        const fileData: string = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = ev => resolve(ev.target?.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
        const result = await apiRequest('/api/deals/upload-contract', {
          method: 'POST',
          body: JSON.stringify({ fileData, fileName: file.name, contentType: file.type }),
        });
        uploaded.push({ url: result.url, name: file.name });
      }
      await updateDeal.mutateAsync({ contractFiles: [...existing, ...uploaded] });
      toast.success(`${uploaded.length} contract file${uploaded.length > 1 ? 's' : ''} uploaded`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to upload contract');
    } finally {
      setIsUploadingContract(false);
      if (contractInputRef.current) contractInputRef.current.value = '';
    }
  };

  const handleRemoveContractFile = async (urlToRemove: string) => {
    const existing: Array<{ url: string; name: string }> = Array.isArray(deal?.contractFiles) ? deal.contractFiles as any : [];
    await updateDeal.mutateAsync({ contractFiles: existing.filter(f => f.url !== urlToRemove) });
    toast.success('File removed');
  };

  const deleteDeal = useMutation({
    mutationFn: () => apiRequest(`/api/deals/${dealId}`, { method: 'DELETE' }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['/api/deals'] }); toast.success('Deal deleted'); onClose(); },
    onError: (err: any) => toast.error(err?.message || 'Only administrators can delete deals'),
  });

  const isAdmin = currentUser?.role === 'Admin' || currentUser?.role === 'Organization Owner';
  const isBranchManager = currentUser?.role === 'Branch Manager';
  // Branch managers can edit deals in their branch but cannot delete admin-created ones
  const canEditDeal = isAdmin || isBranchManager;
  const stageLabel = (s: string) => dealCfg.stageLabels[s] ?? DEAL_STAGE_LABELS[s] ?? s;

  const transitions = dealCfg.transitions[activeDealType] ?? {};
  const currentStage = deal?.stage ?? '';
  const allowedNext = transitions[currentStage] ?? [];

  if (!deal) return (
    <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center" style={{ backgroundColor: 'rgba(0,0,0,0.4)' }} onClick={onClose}>
      <div className="bg-[var(--theme-bg-tertiary)] rounded-xl p-8 text-center" onClick={e => e.stopPropagation()}>
        <Loader2 className="w-8 h-8 animate-spin mx-auto text-[var(--theme-accent)]" />
      </div>
    </div>
  );

  const input = "w-full py-2 px-3 text-sm rounded-lg bg-[var(--theme-bg-secondary)] border border-white/[0.07] text-[var(--theme-text-primary)] focus:outline-none focus:border-[#8ab4f8]/40 transition-colors";
  const label = "block text-[11px] font-semibold text-[var(--theme-text-dim)] tracking-wide mb-1.5 uppercase";

  return (
    <div className="fixed inset-0 z-40 flex items-start justify-end" style={{ backgroundColor: 'rgba(0,0,0,0.4)' }} onClick={onClose}>
      <div className="w-full max-w-md h-full overflow-y-auto bg-[var(--theme-bg-tertiary)] border-l border-white/[0.06] shadow-2xl" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="sticky top-0 z-10 px-5 py-4 border-b border-white/[0.04] bg-[var(--theme-bg-tertiary)]">
          <div className="flex items-start justify-between">
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium mb-1" style={{ color: dealCfg.color }}>{dealCfg.label} · {dealCfg.dealTypes[activeDealType] ?? activeDealType}</p>
              <h2 className="text-base font-semibold text-[var(--theme-text-primary)] truncate">{deal.title}</h2>
              <p className="text-sm text-[var(--theme-text-muted)] truncate mt-0.5">{client?.name ?? 'Unknown client'}</p>
            </div>
            <div className="flex items-center gap-1.5 ml-3">
              {isAdmin && (
                <div className="relative">
                  <button
                    onClick={() => setShowMoreMenu(m => !m)}
                    className="p-1.5 rounded hover:bg-white/[0.07] text-[var(--theme-text-muted)] hover:text-[var(--theme-text-primary)] transition-colors"
                    title="More options"
                  >
                    <MoreVertical className="w-4 h-4" />
                  </button>
                  {showMoreMenu && (
                    <>
                      <div className="fixed inset-0 z-10" onClick={() => setShowMoreMenu(false)} />
                      <div className="absolute right-0 top-8 z-20 min-w-[140px] rounded-lg border border-white/[0.08] bg-[var(--theme-bg-tertiary)] shadow-lg overflow-hidden">
                        <button
                          onClick={() => { setShowMoreMenu(false); setShowDeleteConfirm(true); }}
                          className="flex items-center gap-2 w-full px-3 py-2.5 text-sm text-red-400 hover:bg-red-500/10 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete Deal
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
              <button onClick={onClose} className="p-1.5 rounded hover:bg-white/[0.05] text-[var(--theme-text-muted)]">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="p-5 space-y-4">
          {/* Stage & value summary */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl p-3.5 border border-white/[0.07] bg-[var(--theme-bg-secondary)]">
              <p className="text-[10px] font-semibold tracking-wide text-[var(--theme-text-dim)] uppercase mb-1.5">Current Stage</p>
              <p className="text-sm font-semibold text-[var(--theme-text-primary)] leading-tight">{stageLabel(deal.stage)}</p>
              <p className="text-[11px] text-[var(--theme-text-dim)] mt-1">{daysSince(deal.stageChangedAt)}d in stage</p>
            </div>
            <div className="rounded-xl p-3.5 border border-white/[0.07] bg-[var(--theme-bg-secondary)]">
              <p className="text-[10px] font-semibold tracking-wide text-[var(--theme-text-dim)] uppercase mb-1.5">Deal Value</p>
              <p className="text-sm font-bold text-[var(--theme-accent)] leading-tight">{fmt(deal.dealValue, deal.currency)}</p>
              {client?.name && <p className="text-[11px] text-[var(--theme-text-dim)] mt-1 truncate">{client.name}</p>}
            </div>
          </div>

          {/* Move stage */}
          {allowedNext.length > 0 && (
            <div>
              <label className={label}>Move to Stage</label>
              <div className="flex flex-wrap gap-2">
                {allowedNext.map(next => {
                  const isLost = next === 'closed_lost';
                  return (
                    <button key={next}
                      onClick={() => {
                        if (isLost) { setShowLostReasonModal(true); return; }
                        updateDeal.mutate({ stage: next });
                      }}
                      className="px-3 py-1.5 text-xs font-medium rounded-full transition-colors"
                      style={{
                        backgroundColor: isLost ? 'rgba(239,68,68,0.1)' : 'rgba(138,180,248,0.1)',
                        color: isLost ? 'rgb(239 68 68)' : 'var(--theme-accent)',
                        border: `1px solid ${isLost ? 'rgba(239,68,68,0.3)' : 'rgba(138,180,248,0.3)'}`,
                      }}
                    >
                      → {stageLabel(next)}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Edit value */}
          <div>
            <label className={label}>Deal Value (AED)</label>
            <div className="flex gap-2">
              <input className={input} type="number" defaultValue={deal.dealValue ?? ''} id={`val-${dealId}`} />
              <button
                onClick={() => {
                  const el = document.getElementById(`val-${dealId}`) as HTMLInputElement;
                  updateDeal.mutate({ dealValue: el.value });
                }}
                className="px-3 py-2 text-xs font-medium rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-on)]"
              >Save</button>
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className={label}>Notes</label>
            <div className="flex flex-col gap-2">
              <textarea className={input} rows={3} defaultValue={deal.notes ?? ''} id={`notes-${dealId}`} />
              <button
                onClick={() => {
                  const el = document.getElementById(`notes-${dealId}`) as HTMLTextAreaElement;
                  updateDeal.mutate({ notes: el.value });
                }}
                className="self-end px-3 py-1.5 text-xs font-medium rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-on)]"
              >Save Notes</button>
            </div>
          </div>

          {/* Assign */}
          <div>
            <label className={label}>Assigned To</label>
            <select className={input} value={deal.assignedUserId ?? ''} onChange={e => updateDeal.mutate({ assignedUserId: e.target.value || null })}>
              <option value="">Unassigned</option>
              {(teamUsers as TeamUser[]).map(u => <option key={u.id} value={u.id}>{u.name} ({u.role})</option>)}
            </select>
          </div>

          {/* Commission */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className={label}>Commissions</label>
              <button onClick={() => setShowCommissionForm(v => !v)} className="text-xs text-[var(--theme-accent)] hover:underline">
                {showCommissionForm ? 'Cancel' : '+ Add'}
              </button>
            </div>
            {dealCommissions.length === 0 && !showCommissionForm && (
              <p className="text-xs text-[var(--theme-text-dim)]">No commissions recorded.</p>
            )}
            {dealCommissions.map(c => {
              const statusColor =
                c.status === 'paid'       ? 'bg-emerald-500/10 text-emerald-400' :
                c.status === 'processing' ? 'bg-blue-500/10 text-blue-400' :
                                            'bg-white/[0.05] text-[var(--theme-text-muted)]';
              const statusLabel =
                c.status === 'paid'       ? '✓ Paid' :
                c.status === 'processing' ? '⏳ Processing' :
                                            'Expected';
              return (
                <div key={c.id} className="rounded-lg p-3 border border-white/[0.06] bg-[var(--theme-bg-secondary)] mb-2">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium text-[var(--theme-text-primary)]">AED {parseFloat(c.totalCommission).toLocaleString()}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColor}`}>{statusLabel}</span>
                  </div>
                  {(c.agentShare || c.companyShare) && (
                    <p className="text-xs text-[var(--theme-text-dim)] mt-1">
                      {c.agentShare ? `Agent: ${c.agentShare}%` : ''}{c.agentShare && c.companyShare ? ' · ' : ''}{c.companyShare ? `Company: ${c.companyShare}%` : ''}
                    </p>
                  )}
                  {c.notes && <p className="text-xs text-[var(--theme-text-dim)] mt-0.5">{c.notes}</p>}
                  {c.status !== 'paid' && <p className="text-[10px] text-[var(--theme-text-dim)] mt-1">Managed from Finance dashboard</p>}
                </div>
              );
            })}
            {showCommissionForm && <CommissionForm dealId={dealId} onDone={() => setShowCommissionForm(false)} canMarkPaid={['Admin','Organization Owner','Finance Manager'].includes(currentUser?.role ?? '')} />}
          </div>

          {/* Payments */}
          {dealIndustry === 'car_rental' && deal.vehicleId && (
            <CarRentalBalance vehicleId={deal.vehicleId} dealId={dealId} currency={deal.currency} />
          )}

          <PaymentTracker dealId={dealId} dealValue={deal.dealValue} currency={deal.currency} />

          {/* Cheques (PDC) */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className={label}>Cheques (PDC)</label>
              <button onClick={() => setShowAddCheque(true)} className="text-xs text-[var(--theme-accent)] hover:underline">+ Add Cheque</button>
            </div>
            {(deal.cheques ?? []).length === 0 && !showAddCheque && (
              <p className="text-xs text-[var(--theme-text-dim)]">No cheques recorded.</p>
            )}
            {(deal.cheques ?? []).map((ch, i) => (
              <div key={i} className="rounded-lg p-3 border border-white/[0.06] bg-[var(--theme-bg-secondary)] mb-2 flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-[var(--theme-text-primary)]">
                      {ch.amount ? `AED ${Number(ch.amount).toLocaleString()}` : '—'}
                    </span>
                    <select
                      value={ch.status}
                      onChange={e => {
                        const updated = (deal.cheques ?? []).map((c, j) => j === i ? { ...c, status: e.target.value } : c);
                        updateDeal.mutate({ cheques: updated });
                      }}
                      className="text-[10px] px-2 py-0.5 rounded-full border-none outline-none cursor-pointer"
                      style={{
                        background: ch.status === 'cleared' ? 'rgba(52,211,153,0.12)' : ch.status === 'bounced' ? 'rgba(248,113,113,0.12)' : ch.status === 'presented' ? 'rgba(138,180,248,0.12)' : 'rgba(255,255,255,0.06)',
                        color: ch.status === 'cleared' ? '#34d399' : ch.status === 'bounced' ? '#f87171' : ch.status === 'presented' ? '#8ab4f8' : 'var(--theme-text-muted)',
                      }}
                    >
                      <option value="pending">Pending</option>
                      <option value="presented">Presented</option>
                      <option value="cleared">Cleared</option>
                      <option value="bounced">Bounced</option>
                    </select>
                  </div>
                  <p className="text-[11px] text-[var(--theme-text-dim)] mt-1">
                    {ch.date && <span>📅 {ch.date}</span>}
                    {ch.chequeNumber && <span> · #{ch.chequeNumber}</span>}
                    {ch.bank && <span> · {ch.bank}</span>}
                  </p>
                </div>
                <button
                  onClick={() => {
                    const updated = (deal.cheques ?? []).filter((_, j) => j !== i);
                    updateDeal.mutate({ cheques: updated });
                  }}
                  className="p-1 rounded hover:bg-red-500/10 text-[var(--theme-text-dim)] hover:text-red-400 flex-shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
            {showAddCheque && (
              <div className="rounded-lg p-3 border border-[#8ab4f8]/20 bg-[var(--theme-bg-secondary)] space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <p className="text-[10px] text-[var(--theme-text-dim)] mb-1">Due Date</p>
                    <input className={input} type="date" value={newCheque.date} onChange={e => setNewCheque(c => ({ ...c, date: e.target.value }))} />
                  </div>
                  <div>
                    <p className="text-[10px] text-[var(--theme-text-dim)] mb-1">Amount (AED)</p>
                    <input className={input} type="number" placeholder="0" value={newCheque.amount} onChange={e => setNewCheque(c => ({ ...c, amount: e.target.value }))} />
                  </div>
                  <div>
                    <p className="text-[10px] text-[var(--theme-text-dim)] mb-1">Cheque No.</p>
                    <input className={input} placeholder="CHQ-XXXX" value={newCheque.chequeNumber} onChange={e => {
                      const num = e.target.value;
                      setNewCheque(c => ({ ...c, chequeNumber: num }));
                      if (num.trim()) {
                        const allCheques = (dealsData as any[]).flatMap((d: any) =>
                          (d.cheques || []).map((ch: any) => ({ ...ch, dealTitle: d.title, dealId: d.id }))
                        );
                        const dupOther = allCheques.find((ch: any) => ch.chequeNumber === num.trim() && ch.dealId !== dealId);
                        const dupSame  = (deal?.cheques || []).find((ch: any) => ch.chequeNumber === num.trim());
                        if (dupOther)     setChequeWarning(`⚠️ Already used in deal "${dupOther.dealTitle}"`);
                        else if (dupSame) setChequeWarning('⚠️ Already added to this deal');
                        else              setChequeWarning('');
                      } else { setChequeWarning(''); }
                    }} />
                    {chequeWarning && <p className="text-[10px] text-amber-400 mt-0.5">{chequeWarning}</p>}
                  </div>
                  <div>
                    <p className="text-[10px] text-[var(--theme-text-dim)] mb-1">Bank</p>
                    <input className={input} placeholder="e.g. ADCB" value={newCheque.bank} onChange={e => setNewCheque(c => ({ ...c, bank: e.target.value }))} />
                  </div>
                </div>
                <div>
                  <p className="text-[10px] text-[var(--theme-text-dim)] mb-1">Status</p>
                  <select className={input} value={newCheque.status} onChange={e => setNewCheque(c => ({ ...c, status: e.target.value }))}>
                    <option value="pending">Pending</option>
                    <option value="presented">Presented</option>
                    <option value="cleared">Cleared</option>
                    <option value="bounced">Bounced</option>
                  </select>
                </div>
                <div className="flex gap-2 justify-end pt-1">
                  <button onClick={() => { setShowAddCheque(false); setNewCheque({ date: '', amount: '', chequeNumber: '', bank: '', status: 'pending' }); }}
                    className="px-3 py-1.5 text-xs rounded-lg border border-white/[0.08] text-[var(--theme-text-muted)]">Cancel</button>
                  <button
                    onClick={() => {
                      const updated = [...(deal.cheques ?? []), newCheque];
                      updateDeal.mutate({ cheques: updated });
                      setShowAddCheque(false);
                      setNewCheque({ date: '', amount: '', chequeNumber: '', bank: '', status: 'pending' });
                      setChequeWarning('');
                    }}
                    className="px-3 py-1.5 text-xs rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-on)]"
                  >Add Cheque</button>
                </div>
              </div>
            )}
          </div>

          {/* Contract Expiry Date */}
          <div>
            <label className={label}>Contract Expiry Date</label>
            <input
              type="date"
              key={`exp-${dealId}`}
              defaultValue={deal.contractExpiryDate ? String(deal.contractExpiryDate).slice(0, 10) : ''}
              onBlur={e => {
                const val = e.target.value || null;
                const cur = deal.contractExpiryDate ? String(deal.contractExpiryDate).slice(0, 10) : null;
                if (val !== cur) updateDeal.mutate({ contractExpiryDate: val } as any);
              }}
              className={input}
            />
            {deal.contractExpiryDate && (() => {
              const days = Math.ceil((new Date(String(deal.contractExpiryDate)).getTime() - Date.now()) / 86400000);
              return (
                <p className={`text-[10px] mt-1 ${days < 0 ? 'text-red-400' : days <= 30 ? 'text-red-400' : days <= 90 ? 'text-amber-400' : 'text-emerald-400'}`}>
                  {days < 0 ? `Expired ${Math.abs(days)} days ago` : `${days} days remaining`}
                </p>
              );
            })()}
          </div>

          {/* Signed Contract */}
          <div>
            <label className={label}>Signed Contracts</label>
            <div className="space-y-1.5">
              {(() => {
                const files: Array<{ url: string; name: string }> = Array.isArray(deal.contractFiles) && (deal.contractFiles as any[]).length > 0
                  ? deal.contractFiles as any
                  : deal.contractFileUrl ? [{ url: deal.contractFileUrl, name: 'Contract' }] : [];
                return files.map((f, i) => (
                  <div key={f.url} className="rounded-lg px-3 py-2 border border-white/[0.06] bg-[var(--theme-bg-secondary)] flex items-center justify-between gap-2">
                    <a href={f.url} target="_blank" rel="noopener noreferrer" download
                      className="text-sm text-[var(--theme-accent)] hover:underline truncate flex items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 flex-shrink-0" />
                      <span className="truncate">{f.name || `Contract ${i + 1}`}</span>
                    </a>
                    <button onClick={() => handleRemoveContractFile(f.url)}
                      className="p-1 text-[var(--theme-text-dim)] hover:text-red-400 transition-colors flex-shrink-0" title="Remove">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ));
              })()}
              <label className="flex items-center justify-center gap-2 py-3 rounded-lg border border-dashed border-white/[0.1] bg-white/[0.02] cursor-pointer hover:border-[#8ab4f8]/30 hover:bg-[#8ab4f8]/[0.03] transition-colors">
                {isUploadingContract ? (
                  <><Loader2 className="w-4 h-4 animate-spin text-[var(--theme-accent)]" /><span className="text-xs text-[var(--theme-text-dim)]">Uploading…</span></>
                ) : (
                  <><Download className="w-4 h-4 text-[var(--theme-text-dim)]" /><span className="text-xs text-[var(--theme-text-dim)]">Add contract files (PDF, image, Word) — multiple allowed</span></>
                )}
                <input ref={contractInputRef} type="file" multiple className="hidden" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx" onChange={handleContractUpload} disabled={isUploadingContract} />
              </label>
            </div>
          </div>

          {/* RERA Legal Forms — secondary market & off-plan only */}
          {dealIndustry === 'real_estate' && (activeDealType === 'secondary' || activeDealType === 'offplan') && (
            <div>
              <label className={label} style={{ color: '#f59e0b' }}>RERA Legal Forms</label>
              <div className="rounded-lg border border-amber-500/20 bg-amber-500/[0.04] p-4 space-y-3">
                {/* Form A */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <p className="text-[10px] text-[var(--theme-text-dim)] mb-1">Form A No. <span className="text-[var(--theme-text-dim)]">(Seller listing)</span></p>
                    <div className="flex gap-1">
                      <input className={input} placeholder="FA-XXXXX" defaultValue={deal.formANumber ?? ''} id={`faN-${dealId}`} />
                      <input className={input} type="date" defaultValue={deal.formADate ?? ''} id={`faD-${dealId}`} />
                    </div>
                  </div>
                  <div className="flex items-end">
                    <button onClick={() => updateDeal.mutate({ formANumber: (document.getElementById(`faN-${dealId}`) as HTMLInputElement)?.value, formADate: (document.getElementById(`faD-${dealId}`) as HTMLInputElement)?.value })}
                      className="w-full px-2 py-2 text-xs font-medium rounded-lg bg-amber-500/20 text-amber-400 hover:bg-amber-500/30">Save A</button>
                  </div>
                </div>
                {/* Form B */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <p className="text-[10px] text-[var(--theme-text-dim)] mb-1">Form B No. <span className="text-[var(--theme-text-dim)]">(Buyer rep)</span></p>
                    <div className="flex gap-1">
                      <input className={input} placeholder="FB-XXXXX" defaultValue={deal.formBNumber ?? ''} id={`fbN-${dealId}`} />
                      <input className={input} type="date" defaultValue={deal.formBDate ?? ''} id={`fbD-${dealId}`} />
                    </div>
                  </div>
                  <div className="flex items-end">
                    <button onClick={() => updateDeal.mutate({ formBNumber: (document.getElementById(`fbN-${dealId}`) as HTMLInputElement)?.value, formBDate: (document.getElementById(`fbD-${dealId}`) as HTMLInputElement)?.value })}
                      className="w-full px-2 py-2 text-xs font-medium rounded-lg bg-amber-500/20 text-amber-400 hover:bg-amber-500/30">Save B</button>
                  </div>
                </div>
                {/* Form F */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <p className="text-[10px] text-[var(--theme-text-dim)] mb-1">Form F No. <span className="text-[var(--theme-text-dim)]">(MOU)</span></p>
                    <div className="flex gap-1">
                      <input className={input} placeholder="FF-XXXXX" defaultValue={deal.formFNumber ?? ''} id={`ffN-${dealId}`} />
                      <input className={input} type="date" defaultValue={deal.formFDate ?? ''} id={`ffD-${dealId}`} />
                    </div>
                  </div>
                  <div className="flex items-end">
                    <button onClick={() => updateDeal.mutate({ formFNumber: (document.getElementById(`ffN-${dealId}`) as HTMLInputElement)?.value, formFDate: (document.getElementById(`ffD-${dealId}`) as HTMLInputElement)?.value })}
                      className="w-full px-2 py-2 text-xs font-medium rounded-lg bg-amber-500/20 text-amber-400 hover:bg-amber-500/30">Save F</button>
                  </div>
                </div>
                {/* NOC */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <p className="text-[10px] text-[var(--theme-text-dim)] mb-1">NOC Status</p>
                    <select className={input} value={deal.nocStatus ?? ''} onChange={e => updateDeal.mutate({ nocStatus: e.target.value || null })}>
                      <option value="">— select —</option>
                      <option value="not_required">Not Required</option>
                      <option value="pending">Pending</option>
                      <option value="received">Received</option>
                    </select>
                  </div>
                  <div>
                    <p className="text-[10px] text-[var(--theme-text-dim)] mb-1">NOC Date</p>
                    <div className="flex gap-1">
                      <input className={input} type="date" defaultValue={deal.nocDate ?? ''} id={`nocD-${dealId}`} />
                      <button onClick={() => updateDeal.mutate({ nocDate: (document.getElementById(`nocD-${dealId}`) as HTMLInputElement)?.value })}
                        className="px-2 py-2 text-xs rounded-lg bg-amber-500/20 text-amber-400 hover:bg-amber-500/30 whitespace-nowrap">Save</button>
                    </div>
                  </div>
                </div>
                {/* DLD Transfer */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <p className="text-[10px] text-[var(--theme-text-dim)] mb-1">DLD Transfer No.</p>
                    <div className="flex gap-1">
                      <input className={input} placeholder="DLD-XXXXX" defaultValue={deal.dldTransferNumber ?? ''} id={`dldN-${dealId}`} />
                      <input className={input} type="date" defaultValue={deal.dldTransferDate ?? ''} id={`dldD-${dealId}`} />
                    </div>
                  </div>
                  <div className="flex items-end">
                    <button onClick={() => updateDeal.mutate({ dldTransferNumber: (document.getElementById(`dldN-${dealId}`) as HTMLInputElement)?.value, dldTransferDate: (document.getElementById(`dldD-${dealId}`) as HTMLInputElement)?.value })}
                      className="w-full px-2 py-2 text-xs font-medium rounded-lg bg-amber-500/20 text-amber-400 hover:bg-amber-500/30">Save DLD</button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Ejari — real estate rental only, shown independently */}
          {dealIndustry === 'real_estate' && activeDealType === 'rental' && (
            <div>
              <label className={label} style={{ color: '#f59e0b' }}>Ejari Registration</label>
              <div className="rounded-lg border border-amber-500/20 bg-amber-500/[0.04] p-4">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <p className="text-[10px] text-[var(--theme-text-dim)] mb-1">Ejari No.</p>
                    <div className="flex gap-1">
                      <input className={input} placeholder="EJ-XXXXX" defaultValue={deal.ejariNumber ?? ''} id={`ejN-${dealId}`} />
                      <input className={input} type="date" defaultValue={deal.ejariDate ?? ''} id={`ejD-${dealId}`} />
                    </div>
                  </div>
                  <div className="flex items-end">
                    <button onClick={() => updateDeal.mutate({ ejariNumber: (document.getElementById(`ejN-${dealId}`) as HTMLInputElement)?.value, ejariDate: (document.getElementById(`ejD-${dealId}`) as HTMLInputElement)?.value })}
                      className="w-full px-2 py-2 text-xs font-medium rounded-lg bg-amber-500/20 text-amber-400 hover:bg-amber-500/30">Save Ejari</button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Stage history */}
          {(history as StageHistoryEntry[]).length > 0 && (
            <div>
              <label className={label}>Stage History</label>
              <div className="space-y-2">
                {(history as StageHistoryEntry[]).map(h => (
                  <div key={h.id} className="flex items-start gap-2 text-xs text-[var(--theme-text-muted)]">
                    <History className="w-3 h-3 mt-0.5 flex-shrink-0" />
                    <span>{h.fromStage ? `${stageLabel(h.fromStage)} → ` : ''}<span className="text-[var(--theme-text-primary)]">{stageLabel(h.toStage)}</span></span>
                    <span className="ml-auto text-[var(--theme-text-dim)] whitespace-nowrap">{new Date(h.createdAt).toLocaleDateString()}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Lost reason modal */}
        {showLostReasonModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}>
            <div className="w-full max-w-sm rounded-xl bg-[var(--theme-bg-tertiary)] border border-white/[0.06] p-5 space-y-4">
              <h3 className="text-sm font-semibold text-[var(--theme-text-primary)]">Mark as Lost</h3>
              <div>
                <label className={label}>Reason</label>
                <select className={input} value={lostReason} onChange={e => setLostReason(e.target.value)}>
                  <option value="">Select reason</option>
                  {Object.entries(LOST_REASON_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>
              <div>
                <label className={label}>Notes</label>
                <textarea className={input} rows={3} value={lostNotes} onChange={e => setLostNotes(e.target.value)} />
              </div>
              <div className="flex gap-2 justify-end">
                <button onClick={() => setShowLostReasonModal(false)} className="px-3 py-1.5 text-xs rounded-lg border border-white/[0.08] text-[var(--theme-text-muted)]">Cancel</button>
                <button
                  onClick={() => { updateDeal.mutate({ stage: 'closed_lost', lostReason, lostNotes }); setShowLostReasonModal(false); }}
                  className="px-3 py-1.5 text-xs rounded-lg bg-red-500 text-white"
                >Confirm Lost</button>
              </div>
            </div>
          </div>
        )}

        {/* Delete confirm */}
        {showDeleteConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}>
            <div className="w-full max-w-sm rounded-xl bg-[var(--theme-bg-tertiary)] border border-white/[0.06] p-5 space-y-4">
              <h3 className="text-sm font-semibold text-[var(--theme-text-primary)]">Delete Deal?</h3>
              <p className="text-sm text-[var(--theme-text-muted)]">This will permanently remove the deal and its stage history.</p>
              <div className="flex gap-2 justify-end">
                <button onClick={() => setShowDeleteConfirm(false)} className="px-3 py-1.5 text-xs rounded-lg border border-white/[0.08] text-[var(--theme-text-muted)]">Cancel</button>
                <button onClick={() => deleteDeal.mutate()} disabled={deleteDeal.isPending} className="px-3 py-1.5 text-xs rounded-lg bg-red-500 text-white disabled:opacity-50">
                  {deleteDeal.isPending ? 'Deleting…' : 'Delete'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Car Rental Balance Sheet ─────────────────────────────────────────────────
interface VehicleBalance {
  vehicle: {
    id: string; make: string; model: string; plateNumber: string;
    securityDeposit?: string; mileageLimit?: number; mileageStart?: number;
    mileageReturn?: number; overageRatePerKm?: string;
  };
  fines: { id: string; fineType: string; amount: string; description?: string; fineDate?: string; status: string; notes?: string; }[];
  payments: { id: string; amount: string; status: string; paidAt?: string; period?: string; paymentMethod?: string; }[];
}

function CarRentalBalance({ vehicleId, dealId, currency }: { vehicleId: string; dealId: string; currency?: string }) {
  const cur = currency || 'AED';
  const [showAddFine, setShowAddFine] = useState(false);
  const [fineForm, setFineForm] = useState({ fineType: 'traffic', amount: '', description: '', fineDate: new Date().toISOString().slice(0, 10), notes: '' });

  const { data: bal, isLoading } = useQuery<VehicleBalance>({
    queryKey: ['/api/deals', dealId, 'car-rental-balance'],
    queryFn: () => apiRequest(`/api/deals/${dealId}/car-rental-balance`),
    enabled: !!dealId && !!vehicleId,
  });

  const addFine = useMutation({
    mutationFn: (data: any) => apiRequest(`/api/vehicles/${vehicleId}/fines`, { method: 'POST', body: JSON.stringify(data) }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['/api/deals', dealId, 'car-rental-balance'] }); toast.success('Fine recorded'); setShowAddFine(false); setFineForm({ fineType: 'traffic', amount: '', description: '', fineDate: new Date().toISOString().slice(0, 10), notes: '' }); },
    onError: (e: Error) => toast.error(e.message || 'Failed to record fine'),
  });

  const markFinePaid = useMutation({
    mutationFn: (fineId: string) => apiRequest(`/api/vehicle-fines/${fineId}`, { method: 'PUT', body: JSON.stringify({ status: 'paid', paidDate: new Date().toISOString().slice(0, 10) }) }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['/api/deals', dealId, 'car-rental-balance'] }); toast.success('Fine marked paid'); },
  });

  const fmtAmt = (v?: string | number) => {
    if (v === undefined || v === null) return '—';
    const n = parseFloat(String(v));
    if (isNaN(n)) return '—';
    return `${cur} ${n.toLocaleString('en-AE', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
  };

  const input = "w-full py-2 px-3 text-sm rounded-lg bg-[var(--theme-bg-primary)] border border-white/[0.08] text-[var(--theme-text-primary)] focus:outline-none focus:border-[var(--theme-accent)]/50";

  if (isLoading) return <div className="flex justify-center py-3"><Loader2 className="w-4 h-4 animate-spin text-[var(--theme-accent)]" /></div>;
  if (!bal) return null;

  const deposit = parseFloat(bal.vehicle.securityDeposit || '0');
  const pendingFinesTotal = bal.fines.filter(f => f.status === 'pending').reduce((s, f) => s + parseFloat(f.amount || '0'), 0);
  const paidFinesTotal = bal.fines.filter(f => f.status === 'paid').reduce((s, f) => s + parseFloat(f.amount || '0'), 0);

  // Mileage overage
  const mileageUsed = (bal.vehicle.mileageReturn != null && bal.vehicle.mileageStart != null)
    ? bal.vehicle.mileageReturn - bal.vehicle.mileageStart : null;
  const mileageOverage = (mileageUsed != null && bal.vehicle.mileageLimit != null)
    ? Math.max(0, mileageUsed - bal.vehicle.mileageLimit) : 0;
  const overageRate = parseFloat(bal.vehicle.overageRatePerKm || '1');
  const overageAmt = mileageOverage * overageRate;

  // Balance calculation
  const totalCharges = pendingFinesTotal + overageAmt;
  const depositRemaining = Math.max(0, deposit - totalCharges);
  const amountOwed = Math.max(0, totalCharges - deposit);

  const fineTypeLabel: Record<string, string> = { salik: 'Salik', traffic: 'Traffic Fine', parking: 'Parking', mileage_overage: 'Mileage Overage', other: 'Other' };

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <label className="block text-xs font-medium text-[var(--theme-text-muted)] uppercase tracking-wider">
          <span className="flex items-center gap-1.5"><Scale className="w-3.5 h-3.5" />Deposit & Charges</span>
        </label>
        <button onClick={() => setShowAddFine(v => !v)} className="text-xs text-[var(--theme-accent)] hover:underline">
          {showAddFine ? 'Cancel' : '+ Add Fine'}
        </button>
      </div>

      {/* Balance summary */}
      <div className="rounded-lg border border-white/[0.06] bg-[var(--theme-bg-secondary)] p-3 mb-3 space-y-2">
        <div className="flex justify-between text-xs">
          <span className="text-[var(--theme-text-muted)]">Security Deposit Held</span>
          <span className="text-emerald-400 font-medium">{fmtAmt(deposit)}</span>
        </div>
        {pendingFinesTotal > 0 && (
          <div className="flex justify-between text-xs">
            <span className="text-[var(--theme-text-muted)]">Pending Fines</span>
            <span className="text-red-400 font-medium">− {fmtAmt(pendingFinesTotal)}</span>
          </div>
        )}
        {overageAmt > 0 && (
          <div className="flex justify-between text-xs">
            <span className="text-[var(--theme-text-muted)]">Mileage Overage ({mileageOverage} km × {fmtAmt(overageRate)}/km)</span>
            <span className="text-orange-400 font-medium">− {fmtAmt(overageAmt)}</span>
          </div>
        )}
        <div className="border-t border-white/[0.06] pt-2 flex justify-between text-xs font-semibold">
          {amountOwed > 0 ? (
            <>
              <span className="text-red-400">Client Owes (over deposit)</span>
              <span className="text-red-400">{fmtAmt(amountOwed)}</span>
            </>
          ) : (
            <>
              <span className="text-[var(--theme-text-muted)]">Deposit Refundable</span>
              <span className="text-emerald-400">{fmtAmt(depositRemaining)}</span>
            </>
          )}
        </div>
      </div>

      {/* Mileage bar */}
      {bal.vehicle.mileageLimit != null && bal.vehicle.mileageStart != null && (
        <div className="rounded-lg border border-white/[0.06] bg-[var(--theme-bg-secondary)] p-3 mb-3">
          <div className="flex justify-between text-xs text-[var(--theme-text-muted)] mb-1.5">
            <span>Mileage Used</span>
            <span>{mileageUsed != null ? mileageUsed : '?'} / {bal.vehicle.mileageLimit} km allowed</span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${mileageOverage > 0 ? 'bg-red-500' : 'bg-emerald-500'}`}
              style={{ width: `${Math.min(100, mileageUsed != null ? (mileageUsed / bal.vehicle.mileageLimit!) * 100 : 0)}%` }}
            />
          </div>
          {mileageOverage > 0 && (
            <p className="text-[10px] text-red-400 mt-1">{mileageOverage} km over limit · {fmtAmt(overageAmt)} owed</p>
          )}
        </div>
      )}

      {/* Add fine form */}
      {showAddFine && (
        <div className="rounded-lg border border-white/[0.08] p-3 bg-[var(--theme-bg-secondary)] space-y-2 mb-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] text-[var(--theme-text-dim)] mb-1">Type</label>
              <select className={input} value={fineForm.fineType} onChange={e => setFineForm(f => ({ ...f, fineType: e.target.value }))}>
                <option value="salik">Salik</option>
                <option value="traffic">Traffic Fine</option>
                <option value="parking">Parking</option>
                <option value="mileage_overage">Mileage Overage</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-[var(--theme-text-dim)] mb-1">Amount (AED)</label>
              <input className={input} type="number" placeholder="0.00" value={fineForm.amount} onChange={e => setFineForm(f => ({ ...f, amount: e.target.value }))} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] text-[var(--theme-text-dim)] mb-1">Date</label>
              <input className={input} type="date" value={fineForm.fineDate} onChange={e => setFineForm(f => ({ ...f, fineDate: e.target.value }))} />
            </div>
            <div>
              <label className="block text-[10px] text-[var(--theme-text-dim)] mb-1">Description</label>
              <input className={input} placeholder="Optional details" value={fineForm.description} onChange={e => setFineForm(f => ({ ...f, description: e.target.value }))} />
            </div>
          </div>
          <button
            onClick={() => addFine.mutate({ ...fineForm, organizationId: undefined })}
            disabled={addFine.isPending || !fineForm.amount}
            className="w-full py-2 text-xs font-medium rounded-lg bg-red-500/20 text-red-400 hover:bg-red-500/30 disabled:opacity-50"
          >{addFine.isPending ? 'Saving…' : '+ Record Fine'}</button>
        </div>
      )}

      {/* Fines list */}
      {bal.fines.length > 0 && (
        <div className="space-y-2">
          {bal.fines.map(f => (
            <div key={f.id} className="rounded-lg border border-white/[0.06] bg-[var(--theme-bg-secondary)] p-2.5 flex items-center justify-between gap-2">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 mb-0.5">
                  <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${f.status === 'paid' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}`}>
                    {f.status === 'paid' ? '✓ Paid' : 'Pending'}
                  </span>
                  <span className="text-xs text-[var(--theme-text-muted)]">{fineTypeLabel[f.fineType] ?? f.fineType}</span>
                  {f.fineDate && <span className="text-[10px] text-[var(--theme-text-dim)]">{f.fineDate}</span>}
                </div>
                {f.description && <p className="text-[10px] text-[var(--theme-text-dim)] truncate">{f.description}</p>}
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <span className={`text-xs font-semibold ${f.status === 'paid' ? 'text-[var(--theme-text-dim)]' : 'text-red-400'}`}>{fmtAmt(f.amount)}</span>
                {f.status === 'pending' && (
                  <button onClick={() => markFinePaid.mutate(f.id)} className="text-[10px] text-emerald-400 hover:underline whitespace-nowrap">Mark Paid</button>
                )}
              </div>
            </div>
          ))}
          {paidFinesTotal > 0 && (
            <p className="text-[10px] text-[var(--theme-text-dim)] text-right">Paid fines: {fmtAmt(paidFinesTotal)}</p>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Payment Tracker ──────────────────────────────────────────────────────────
interface Payment {
  id: string; dealId?: string; vehicleId?: string; clientId?: string;
  amount: string; currency?: string; dueDate: string; paidAt?: string;
  status: string; paymentMethod?: string; period?: string; notes?: string;
}

function PaymentTracker({ dealId, dealValue, currency }: { dealId: string; dealValue?: string; currency?: string }) {
  const cur = currency || 'AED';
  const totalContract = dealValue ? parseFloat(dealValue) : 0;

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ amount: '', paidAt: new Date().toISOString().slice(0, 10), paymentMethod: 'bank_transfer', period: '', notes: '' });

  const { data: payments = [] } = useQuery<Payment[]>({
    queryKey: ['/api/rental-payments', dealId],
    queryFn: () => apiRequest(`/api/rental-payments?dealId=${dealId}`),
    enabled: !!dealId,
  });

  const totalPaid = (payments as Payment[]).reduce((s, p) => s + (p.status === 'paid' ? parseFloat(p.amount || '0') : 0), 0);
  const outstanding = Math.max(0, totalContract - totalPaid);

  const addPayment = useMutation({
    mutationFn: (data: any) => apiRequest('/api/rental-payments', { method: 'POST', body: JSON.stringify({ ...data, dealId, status: 'paid' }) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/rental-payments', dealId] });
      toast.success('Payment recorded');
      setShowForm(false);
      setForm({ amount: '', paidAt: new Date().toISOString().slice(0, 10), paymentMethod: 'bank_transfer', period: '', notes: '' });
    },
    onError: (e: Error) => toast.error(e.message || 'Failed to record payment'),
  });

  const deletePayment = useMutation({
    mutationFn: (id: string) => apiRequest(`/api/rental-payments/${id}`, { method: 'DELETE' }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['/api/rental-payments', dealId] }); toast.success('Payment removed'); },
  });

  const fmtAmt = (v: string | number) => {
    const n = parseFloat(String(v));
    if (isNaN(n)) return '—';
    return `${cur} ${n.toLocaleString('en-AE', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
  };

  const methodLabel: Record<string, string> = { cash: 'Cash', bank_transfer: 'Bank Transfer', card: 'Card', cheque: 'Cheque' };
  const input = "w-full py-2 px-3 text-sm rounded-lg bg-[var(--theme-bg-primary)] border border-white/[0.08] text-[var(--theme-text-primary)] focus:outline-none focus:border-[var(--theme-accent)]/50";

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <label className="block text-xs font-medium text-[var(--theme-text-muted)] uppercase tracking-wider">
          <span className="flex items-center gap-1.5"><CreditCard className="w-3.5 h-3.5" />Payments Received</span>
        </label>
        <button onClick={() => setShowForm(v => !v)} className="text-xs text-[var(--theme-accent)] hover:underline">
          {showForm ? 'Cancel' : '+ Add Payment'}
        </button>
      </div>

      {/* Summary bar */}
      {totalContract > 0 && (
        <div className="grid grid-cols-3 gap-2 mb-3">
          <div className="rounded-lg p-2.5 border border-white/[0.06] bg-[var(--theme-bg-secondary)] text-center">
            <p className="text-[10px] text-[var(--theme-text-dim)] mb-0.5">Contract</p>
            <p className="text-xs font-semibold text-[var(--theme-text-primary)]">{fmtAmt(totalContract)}</p>
          </div>
          <div className="rounded-lg p-2.5 border border-emerald-500/20 bg-emerald-500/[0.05] text-center">
            <p className="text-[10px] text-emerald-400 mb-0.5">Paid</p>
            <p className="text-xs font-semibold text-emerald-400">{fmtAmt(totalPaid)}</p>
          </div>
          <div className={`rounded-lg p-2.5 border text-center ${outstanding > 0 ? 'border-amber-500/20 bg-amber-500/[0.05]' : 'border-emerald-500/20 bg-emerald-500/[0.05]'}`}>
            <p className={`text-[10px] mb-0.5 ${outstanding > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>Outstanding</p>
            <p className={`text-xs font-semibold ${outstanding > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>{outstanding === 0 ? '✓ Settled' : fmtAmt(outstanding)}</p>
          </div>
        </div>
      )}

      {/* Payment list */}
      {(payments as Payment[]).length === 0 && !showForm && (
        <p className="text-xs text-[var(--theme-text-dim)]">No payments recorded yet.</p>
      )}
      <div className="space-y-2 mb-2">
        {(payments as Payment[]).map(p => (
          <div key={p.id} className="rounded-lg p-3 border border-white/[0.06] bg-[var(--theme-bg-secondary)] flex items-start justify-between gap-2">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-emerald-400">{fmtAmt(p.amount)}</p>
                <p className="text-xs text-[var(--theme-text-muted)]">
                  {p.paidAt ? new Date(p.paidAt).toLocaleDateString('en-AE', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
                  {p.paymentMethod ? ` · ${methodLabel[p.paymentMethod] ?? p.paymentMethod}` : ''}
                  {p.period ? ` · ${p.period}` : ''}
                </p>
                {p.notes && <p className="text-xs text-[var(--theme-text-dim)] mt-0.5">{p.notes}</p>}
              </div>
            </div>
            <button onClick={() => deletePayment.mutate(p.id)} className="p-1 rounded hover:bg-red-500/10 text-red-400/60 hover:text-red-400 transition-colors shrink-0">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Add payment form */}
      {showForm && (
        <div className="rounded-lg border border-white/[0.08] p-4 bg-[var(--theme-bg-secondary)] space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--theme-text-muted)] uppercase tracking-wider mb-1.5">Amount ({cur})</label>
              <input className={input} type="number" placeholder="0.00" value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--theme-text-muted)] uppercase tracking-wider mb-1.5">Date Received</label>
              <input className={input} type="date" value={form.paidAt} onChange={e => setForm(f => ({ ...f, paidAt: e.target.value }))} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--theme-text-muted)] uppercase tracking-wider mb-1.5">Method</label>
              <select className={input} value={form.paymentMethod} onChange={e => setForm(f => ({ ...f, paymentMethod: e.target.value }))}>
                <option value="cash">Cash</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="card">Card</option>
                <option value="cheque">Cheque</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--theme-text-muted)] uppercase tracking-wider mb-1.5">Period (optional)</label>
              <input className={input} placeholder="e.g. Jan 2026" value={form.period} onChange={e => setForm(f => ({ ...f, period: e.target.value }))} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--theme-text-muted)] uppercase tracking-wider mb-1.5">Notes (optional)</label>
            <input className={input} placeholder="Reference, cheque no., etc." value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
          </div>
          <button
            onClick={() => addPayment.mutate({ ...form, dueDate: form.paidAt })}
            disabled={addPayment.isPending || !form.amount}
            className="w-full py-2 text-sm font-medium rounded-lg bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 disabled:opacity-50 transition-colors"
          >
            {addPayment.isPending ? 'Saving…' : '✓ Record Payment'}
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Commission Form ──────────────────────────────────────────────────────────
function CommissionForm({ dealId, onDone, canMarkPaid = false }: { dealId: string; onDone: () => void; canMarkPaid?: boolean }) {
  const [agentType, setAgentType] = useState<'internal' | 'external'>('internal');
  const [form, setForm] = useState({ dealId, totalCommission: '', companyShare: '', agentShare: '', referralShare: '', status: 'expected', notes: '', externalAgentId: '' });

  const { data: externalAgentsList = [] } = useQuery<any[]>({
    queryKey: ['/api/external-agents'],
    queryFn: () => fetch('/api/external-agents', { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } }).then(r => r.json()),
  });

  const create = useMutation({
    mutationFn: (data: any) => apiRequest('/api/commissions', { method: 'POST', body: JSON.stringify(data) }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['/api/commissions'] }); toast.success('Commission added'); onDone(); },
    onError: (err: Error) => toast.error(err.message || 'Failed to add commission'),
  });

  const handleSave = () => {
    const payload: any = { ...form };
    if (agentType === 'internal') payload.externalAgentId = null;
    create.mutate(payload);
  };

  const input = "w-full py-2 px-3 text-sm rounded-lg bg-[var(--theme-bg-tertiary)] border border-white/[0.08] text-[var(--theme-text-primary)] focus:outline-none focus:border-[#8ab4f8]/50";
  const label = "block text-xs font-medium text-[var(--theme-text-muted)] uppercase tracking-wider mb-1.5";
  return (
    <div className="rounded-lg border border-white/[0.08] p-4 bg-[var(--theme-bg-secondary)] space-y-3">

      {/* Agent type toggle */}
      <div>
        <label className={label}>Agent / Rep Type</label>
        <div className="flex gap-2">
          {(['internal', 'external'] as const).map(t => (
            <button key={t} type="button" onClick={() => { setAgentType(t); setForm(f => ({ ...f, externalAgentId: '' })); }}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-md border transition-all ${agentType === t ? 'border-[var(--theme-accent)] bg-[var(--theme-accent)]/15 text-[var(--theme-accent)]' : 'border-white/[0.08] text-[var(--theme-text-dim)]'}`}>
              {t === 'internal' ? 'Internal Team Member' : 'External Agent / Broker'}
            </button>
          ))}
        </div>
        {agentType === 'external' && (
          <div className="mt-2">
            <select className={input} value={form.externalAgentId} onChange={e => setForm(f => ({ ...f, externalAgentId: e.target.value }))}>
              <option value="">— Select external agent —</option>
              {externalAgentsList.map((a: any) => (
                <option key={a.id} value={a.id}>{a.name}{a.company ? ` (${a.company})` : ''}</option>
              ))}
            </select>
            {externalAgentsList.length === 0 && (
              <p className="text-[10px] text-[var(--theme-text-dim)] mt-1">No external agents yet — add them in the Finance tab → External Agents.</p>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div><label className={label}>Total Commission (AED)</label><input className={input} type="number" value={form.totalCommission} onChange={e => setForm(f => ({ ...f, totalCommission: e.target.value }))} /></div>
        <div><label className={label}>Status</label>
          <select className={input} value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}>
            <option value="expected">Expected</option>
            <option value="processing">Processing</option>
            {canMarkPaid && <option value="paid">Paid</option>}
          </select>
          {!canMarkPaid && <p className="text-[10px] text-[var(--theme-text-dim)] mt-1">Finance Manager or Admin can mark as Processing / Paid from the Finance tab.</p>}
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <div><label className={label}>Company %</label><input className={input} type="number" value={form.companyShare} onChange={e => setForm(f => ({ ...f, companyShare: e.target.value }))} /></div>
        <div><label className={label}>Agent %</label><input className={input} type="number" value={form.agentShare} onChange={e => setForm(f => ({ ...f, agentShare: e.target.value }))} /></div>
        <div><label className={label}>Referral %</label><input className={input} type="number" value={form.referralShare} onChange={e => setForm(f => ({ ...f, referralShare: e.target.value }))} /></div>
      </div>
      <div><label className={label}>Notes</label><input className={input} value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} /></div>
      <button onClick={handleSave} disabled={create.isPending || !form.totalCommission} className="w-full py-2 text-sm font-medium rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-on)] disabled:opacity-50">
        {create.isPending ? 'Saving…' : 'Save Commission'}
      </button>
    </div>
  );
}
