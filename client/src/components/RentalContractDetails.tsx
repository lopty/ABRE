import { useState } from 'react';
import { FileText, X, Copy, Printer } from 'lucide-react';
import toast from 'react-hot-toast';
import { apiRequest } from '@/lib/queryClient';

/**
 * Extra rental contract details stored on a property (inventory.rental_contract JSONB).
 * Lease end stays on inventory.contractExpiryDate so the existing expiry reminders keep working.
 * Covers every section of the monthly owner report: tenancy, rent collection, condition,
 * market notes and owner action items.
 */
export interface RentalContract {
  tenancyStatus?: 'occupied' | 'vacant' | 'under_renewal' | 'notice_served';
  tenantName?: string;
  tenantPhone?: string;
  tenantEmail?: string;
  ejariNumber?: string;
  leaseStartDate?: string;
  annualRent?: string;
  renewalNoticeDays?: string;
  utilitiesNote?: string;
  serviceChargesNote?: string;
  inspections?: { date: string; summary: string }[];
  deductions?: { date: string; description: string; amount: string }[];
  payouts?: { date: string; amount: string; note: string }[];
  marketingPortals?: string;
  marketingInquiries?: string;
  marketingViewings?: string;
  benchmarkMin?: string;
  benchmarkMax?: string;
  benchmarkNote?: string;
  actionItems?: string;
  attachmentsNote?: string;
}

export interface ReportCheque {
  chequeNumber: string;
  bank: string;
  amount: string;
  dueDate: string;
  depositedDate?: string;
  status: string;
}

export const TENANCY_STATUS_LABEL: Record<string, string> = {
  occupied: 'Occupied',
  vacant: 'Vacant',
  under_renewal: 'Under Renewal',
  notice_served: 'Notice Served',
};

const lbl = 'block text-xs font-medium text-[var(--theme-text-muted)] mb-1.5 uppercase tracking-wider';
const sub = 'text-[11px] font-semibold text-blue-300 uppercase tracking-wider pt-1';

/* ───────────────────────── Form fields (inside Rental Details) ───────────────────────── */

export function RentalContractFields({ value, onChange, inputClass }: {
  value: RentalContract;
  onChange: (next: RentalContract) => void;
  inputClass: string;
}) {
  const set = (k: keyof RentalContract, v: any) => onChange({ ...value, [k]: v });
  const list = <K extends 'inspections' | 'deductions' | 'payouts'>(k: K) => (value[k] || []) as NonNullable<RentalContract[K]>;
  const setRow = (k: 'inspections' | 'deductions' | 'payouts', idx: number, field: string, v: string) =>
    set(k, (list(k) as any[]).map((r, i) => (i === idx ? { ...r, [field]: v } : r)));
  const removeRow = (k: 'inspections' | 'deductions' | 'payouts', idx: number) =>
    set(k, (list(k) as any[]).filter((_, i) => i !== idx));
  const addBtn = (onClick: () => void, text: string) => (
    <button type="button" onClick={onClick} className="text-xs text-blue-400 hover:text-blue-300 transition-colors">+ {text}</button>
  );
  const delBtn = (onClick: () => void) => (
    <button type="button" onClick={onClick} className="p-1.5 rounded text-[var(--theme-text-dim)] hover:text-red-400 hover:bg-red-400/10 transition-colors flex-shrink-0">
      <X className="w-3.5 h-3.5" />
    </button>
  );

  return (
    <div className="space-y-4">
      {/* Tenancy & lease */}
      <p className={sub}>Tenancy &amp; Lease</p>
      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className={lbl}>Tenancy Status</label>
          <select value={value.tenancyStatus || ''} onChange={e => set('tenancyStatus', e.target.value || undefined)} className={`${inputClass} appearance-none cursor-pointer`}>
            <option value="">Select</option>
            {Object.entries(TENANCY_STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div>
          <label className={lbl}>Ejari Number</label>
          <input value={value.ejariNumber || ''} onChange={e => set('ejariNumber', e.target.value)} placeholder="Ejari number" className={inputClass} />
        </div>
        <div>
          <label className={lbl}>Lease Start</label>
          <input type="date" value={value.leaseStartDate || ''} onChange={e => set('leaseStartDate', e.target.value)} className={inputClass} />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className={lbl}>Tenant Name</label>
          <input value={value.tenantName || ''} onChange={e => set('tenantName', e.target.value)} placeholder="Full name" className={inputClass} />
        </div>
        <div>
          <label className={lbl}>Tenant Phone</label>
          <input value={value.tenantPhone || ''} onChange={e => set('tenantPhone', e.target.value)} placeholder="Phone" className={inputClass} />
        </div>
        <div>
          <label className={lbl}>Tenant Email</label>
          <input value={value.tenantEmail || ''} onChange={e => set('tenantEmail', e.target.value)} placeholder="Email" className={inputClass} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={lbl}>Annual Rent (AED)</label>
          <input type="number" value={value.annualRent || ''} onChange={e => set('annualRent', e.target.value)} placeholder="Total annual rent" className={inputClass} />
        </div>
        <div>
          <label className={lbl}>Renewal Notice (days before expiry)</label>
          <input type="number" value={value.renewalNoticeDays || ''} onChange={e => set('renewalNoticeDays', e.target.value)} placeholder="90" className={inputClass} />
        </div>
      </div>

      {/* Utilities */}
      <p className={sub}>Utilities &amp; Service Charges</p>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={lbl}>Utilities Status</label>
          <input value={value.utilitiesNote || ''} onChange={e => set('utilitiesNote', e.target.value)} placeholder="e.g. DEWA and chiller active under tenant" className={inputClass} />
        </div>
        <div>
          <label className={lbl}>Building Service Charges</label>
          <input value={value.serviceChargesNote || ''} onChange={e => set('serviceChargesNote', e.target.value)} placeholder="e.g. Paid through Q4" className={inputClass} />
        </div>
      </div>

      {/* Inspections */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <p className={sub}>Routine Inspections</p>
          {addBtn(() => set('inspections', [...list('inspections'), { date: '', summary: '' }]), 'Add Inspection')}
        </div>
        {list('inspections').length === 0 && <p className="text-xs text-[var(--theme-text-dim)] italic">No inspections recorded</p>}
        <div className="space-y-2">
          {list('inspections').map((r, idx) => (
            <div key={idx} className="grid grid-cols-[140px_1fr_auto] gap-2 items-center">
              <input type="date" value={r.date} onChange={e => setRow('inspections', idx, 'date', e.target.value)} className={`${inputClass} text-xs`} />
              <input value={r.summary} onChange={e => setRow('inspections', idx, 'summary', e.target.value)} placeholder="Summary, e.g. No issues found" className={`${inputClass} text-xs`} />
              {delBtn(() => removeRow('inspections', idx))}
            </div>
          ))}
        </div>
      </div>

      {/* Deductions */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <p className={sub}>Maintenance / Misc. Deductions</p>
          {addBtn(() => set('deductions', [...list('deductions'), { date: '', description: '', amount: '' }]), 'Add Deduction')}
        </div>
        <p className="text-[11px] text-[var(--theme-text-dim)] mb-2">Maintenance tickets billed to the landlord are added to the owner report automatically. Add anything else here.</p>
        <div className="space-y-2">
          {list('deductions').map((r, idx) => (
            <div key={idx} className="grid grid-cols-[140px_1fr_120px_auto] gap-2 items-center">
              <input type="date" value={r.date} onChange={e => setRow('deductions', idx, 'date', e.target.value)} className={`${inputClass} text-xs`} />
              <input value={r.description} onChange={e => setRow('deductions', idx, 'description', e.target.value)} placeholder="Description" className={`${inputClass} text-xs`} />
              <input type="number" value={r.amount} onChange={e => setRow('deductions', idx, 'amount', e.target.value)} placeholder="AED" className={`${inputClass} text-xs`} />
              {delBtn(() => removeRow('deductions', idx))}
            </div>
          ))}
        </div>
      </div>

      {/* Payouts */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <p className={sub}>Payouts to Owner</p>
          {addBtn(() => set('payouts', [...list('payouts'), { date: '', amount: '', note: '' }]), 'Add Payout')}
        </div>
        {list('payouts').length === 0 && <p className="text-xs text-[var(--theme-text-dim)] italic">No payouts recorded</p>}
        <div className="space-y-2">
          {list('payouts').map((r, idx) => (
            <div key={idx} className="grid grid-cols-[140px_120px_1fr_auto] gap-2 items-center">
              <input type="date" value={r.date} onChange={e => setRow('payouts', idx, 'date', e.target.value)} className={`${inputClass} text-xs`} />
              <input type="number" value={r.amount} onChange={e => setRow('payouts', idx, 'amount', e.target.value)} placeholder="AED" className={`${inputClass} text-xs`} />
              <input value={r.note} onChange={e => setRow('payouts', idx, 'note', e.target.value)} placeholder="Note, e.g. Bank transfer" className={`${inputClass} text-xs`} />
              {delBtn(() => removeRow('payouts', idx))}
            </div>
          ))}
        </div>
      </div>

      {/* Market */}
      <p className={sub}>Market &amp; Occupancy (vacant or near renewal)</p>
      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className={lbl}>Listed On</label>
          <input value={value.marketingPortals || ''} onChange={e => set('marketingPortals', e.target.value)} placeholder="e.g. Property Finder, Bayut" className={inputClass} />
        </div>
        <div>
          <label className={lbl}>Inquiries This Month</label>
          <input type="number" value={value.marketingInquiries || ''} onChange={e => set('marketingInquiries', e.target.value)} placeholder="0" className={inputClass} />
        </div>
        <div>
          <label className={lbl}>Viewings This Month</label>
          <input type="number" value={value.marketingViewings || ''} onChange={e => set('marketingViewings', e.target.value)} placeholder="0" className={inputClass} />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className={lbl}>Benchmark Min (AED/yr)</label>
          <input type="number" value={value.benchmarkMin || ''} onChange={e => set('benchmarkMin', e.target.value)} placeholder="Min" className={inputClass} />
        </div>
        <div>
          <label className={lbl}>Benchmark Max (AED/yr)</label>
          <input type="number" value={value.benchmarkMax || ''} onChange={e => set('benchmarkMax', e.target.value)} placeholder="Max" className={inputClass} />
        </div>
        <div>
          <label className={lbl}>Compared With</label>
          <input value={value.benchmarkNote || ''} onChange={e => set('benchmarkNote', e.target.value)} placeholder="e.g. 2BR units in this building" className={inputClass} />
        </div>
      </div>

      {/* Action items */}
      <p className={sub}>Owner Report Notes</p>
      <div>
        <label className={lbl}>Action Items Required From Owner (one per line)</label>
        <textarea value={value.actionItems || ''} onChange={e => set('actionItems', e.target.value)} rows={3}
          placeholder="Leave empty if nothing is needed this month" className={`${inputClass} resize-none`} />
      </div>
      <div>
        <label className={lbl}>Documents Attached</label>
        <input value={value.attachmentsNote || ''} onChange={e => set('attachmentsNote', e.target.value)} placeholder="e.g. receipts, inspection photos, SOA, quotes" className={inputClass} />
      </div>
    </div>
  );
}

/* ───────────────────────── Owner report ───────────────────────── */

interface ReportProperty {
  id: string;
  title: string;
  area?: string;
  price?: string;
  clientName?: string;
  contractExpiryDate?: string;
  dewaAccountNumber?: string;
  chillerAccountNumber?: string;
  chillerProvider?: string;
  serviceFeeAmount?: string;
  serviceFeePeriod?: string;
  rentalCheques?: ReportCheque[];
  rentalContract?: RentalContract | null;
}

interface Ticket {
  propertyId?: string;
  title: string;
  status: string;
  billTo?: string;
  responsibility?: string;
  estimatedCost?: string;
  actualCost?: string;
  completedDate?: string;
  createdAt?: string;
  notes?: string;
  invoiceUrl?: string;
}

const d = (s?: string | null) => (s ? new Date(s).toLocaleDateString('en-GB') : '');
const aed = (n: number | string | undefined | null) => {
  const v = typeof n === 'string' ? parseFloat(n) : n;
  return v || v === 0 ? `AED ${Number(v).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}` : '';
};
const inMonth = (s: string | undefined | null, y: number, m: number) => {
  if (!s) return false;
  const t = new Date(s);
  return t.getFullYear() === y && t.getMonth() === m;
};

/** Builds the report sections as plain lines, matching the owner report template. */
export function buildOwnerReport(p: ReportProperty, tickets: Ticket[], month: string, signer: string) {
  const [y, m] = month.split('-').map(Number);
  const mi = m - 1;
  const monthLabel = new Date(y, mi, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  const monthEnd = new Date(y, mi + 1, 0, 23, 59, 59);
  const rc = p.rentalContract || {};
  const cheques = [...(p.rentalCheques || [])].sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''));
  const total = cheques.length;
  const sections: { title: string; lines: string[] }[] = [];

  // 1. Tenancy & lease
  const status = rc.tenancyStatus ? TENANCY_STATUS_LABEL[rc.tenancyStatus] : 'Not set';
  const tenant = rc.tenancyStatus === 'vacant'
    ? `Vacant${p.price ? ` – Listed for ${aed(p.price)}/year` : ''}`
    : rc.tenantName || 'Not recorded';
  const lease = rc.leaseStartDate || p.contractExpiryDate
    ? `${d(rc.leaseStartDate) || 'Start not recorded'} to ${d(p.contractExpiryDate) || 'End not recorded'}${rc.ejariNumber ? ` (Ejari ${rc.ejariNumber})` : ''}`
    : 'Not recorded';
  let keyDate = 'No lease end date recorded';
  if (p.contractExpiryDate) {
    const days = parseInt(rc.renewalNoticeDays || '90') || 90;
    const end = new Date(p.contractExpiryDate);
    const deadline = new Date(end.getTime() - days * 86400000);
    const due = deadline <= monthEnd && end >= new Date(y, mi, 1);
    keyDate = `${days}-day renewal notice deadline is ${d(deadline.toISOString())} (lease ends ${d(p.contractExpiryDate)}) – ${due ? 'Action Required' : 'No action needed this month'}`;
  }
  sections.push({ title: 'Tenancy & Lease Status', lines: [
    `Current Status: ${status}`,
    `Tenant Name: ${tenant}`,
    `Ejari / Lease Period: ${lease}`,
    `Upcoming Key Date: ${keyDate}`,
  ] });

  // 2. Financial
  const annual = rc.annualRent ? parseFloat(rc.annualRent) : cheques.reduce((s, c) => s + (parseFloat(c.amount) || 0), 0);
  const thisMonth = cheques
    .map((c, i) => ({ c, i }))
    .filter(({ c }) => inMonth(c.depositedDate, y, mi) || inMonth(c.dueDate, y, mi));
  const chequeLine = thisMonth.length
    ? thisMonth.map(({ c, i }) => {
        const when = c.depositedDate ? `deposited on ${d(c.depositedDate)}` : `due on ${d(c.dueDate)}`;
        return `Cheque #${i + 1} of ${total} (${aed(c.amount)}) ${when} – ${c.status.charAt(0).toUpperCase() + c.status.slice(1)}`;
      }).join('; ')
    : 'No cheque due this month';
  const next = cheques.find(c => c.status === 'pending' && c.dueDate && new Date(c.dueDate) > monthEnd);
  const utilities = [
    rc.utilitiesNote,
    !rc.utilitiesNote && (p.dewaAccountNumber || p.chillerAccountNumber)
      ? [p.dewaAccountNumber && `DEWA ${p.dewaAccountNumber}`, p.chillerAccountNumber && `Chiller ${p.chillerAccountNumber}${p.chillerProvider ? ` (${p.chillerProvider})` : ''}`].filter(Boolean).join(', ')
      : '',
    rc.serviceChargesNote ? `Building service charges: ${rc.serviceChargesNote}` : '',
  ].filter(Boolean).join('; ');

  const mine = tickets.filter(t => t.propertyId === p.id);
  const landlordTickets = mine.filter(t => (t.billTo === 'landlord' || t.responsibility === 'landlord') && t.status === 'resolved' && inMonth(t.completedDate, y, mi));
  const deductionItems = [
    ...landlordTickets.map(t => ({ label: t.title, amount: parseFloat(t.actualCost || t.estimatedCost || '0') || 0 })),
    ...(rc.deductions || []).filter(x => inMonth(x.date, y, mi)).map(x => ({ label: x.description, amount: parseFloat(x.amount) || 0 })),
  ];
  const deductionTotal = deductionItems.reduce((s, x) => s + x.amount, 0);
  const deductionLine = deductionItems.length
    ? `${aed(deductionTotal)} (${deductionItems.map(x => `${x.label}: ${aed(x.amount)}`).join('; ')}), receipts attached`
    : 'AED 0.00';
  const payouts = (rc.payouts || []).filter(x => inMonth(x.date, y, mi));
  const payoutLine = payouts.length
    ? payouts.map(x => `${aed(x.amount)} – Transferred on ${d(x.date)}${x.note ? ` (${x.note})` : ''}`).join('; ')
    : 'No payout this month';

  sections.push({ title: 'Financial & Rent Collection Summary', lines: [
    `Scheduled Rent (PDCs): ${annual ? aed(annual) : 'Not recorded'} across ${total} cheque${total === 1 ? '' : 's'}`,
    `Cheque Status This Month: ${chequeLine}`,
    `Next Cheque Due: ${next ? `${d(next.dueDate)} – ${aed(next.amount)}` : 'No further cheques pending'}`,
    `Utilities / Service Charges: ${utilities || 'Not recorded'}`,
    `Maintenance / Misc. Deductions: ${deductionLine}`,
    `Net Payout to Owner: ${payoutLine}`,
  ] });

  // 3. Condition & maintenance
  const insp = (rc.inspections || []).filter(x => x.date).sort((a, b) => b.date.localeCompare(a.date))[0];
  const completed = mine.filter(t => t.status === 'resolved' && inMonth(t.completedDate, y, mi));
  const open = mine.filter(t => ['open', 'in_progress', 'scheduled'].includes(t.status));
  sections.push({ title: 'Property Condition & Maintenance Log', lines: [
    `Routine Inspection: ${insp ? `${d(insp.date)} – ${insp.summary || 'Completed'}` : 'No inspection recorded'}`,
    `Completed Work Orders: ${completed.length ? '' : 'None this month'}`,
    ...completed.map(t => `   ${d(t.completedDate)} – ${t.title}${t.actualCost ? ` – ${aed(t.actualCost)}` : ''}${t.invoiceUrl ? ', receipt attached' : ''}`),
    `Open / Pending Issues: ${open.length ? open.map(t => `${t.title}${t.estimatedCost ? ` (quote ${aed(t.estimatedCost)})` : ''}`).join('; ') : 'None'}`,
  ] });

  // 4. Market (only when vacant or approaching renewal)
  const nearRenewal = rc.tenancyStatus === 'vacant' || rc.tenancyStatus === 'under_renewal' || rc.tenancyStatus === 'notice_served'
    || (p.contractExpiryDate && new Date(p.contractExpiryDate).getTime() - monthEnd.getTime() < 120 * 86400000);
  if (nearRenewal || rc.marketingPortals || rc.benchmarkMin) {
    const mk = rc.marketingPortals
      ? `Live on ${rc.marketingPortals}; ${rc.marketingInquiries || 0} inquiries, ${rc.marketingViewings || 0} viewings conducted this month`
      : 'Not currently marketed';
    const bm = rc.benchmarkMin || rc.benchmarkMax
      ? `${rc.benchmarkNote || 'Comparable units'} are currently leasing between ${aed(rc.benchmarkMin)} – ${aed(rc.benchmarkMax).replace('AED ', '')}`
      : 'Not recorded';
    sections.push({ title: 'Market & Occupancy Notes', lines: [`Current Marketing Activity: ${mk}`, `Local Benchmark: ${bm}`] });
  }

  // 5. Action items
  const actions = (rc.actionItems || '').split('\n').map(s => s.trim()).filter(Boolean);
  sections.push({ title: 'Action Items Required from You', lines: actions.length ? actions : ['None required this month – everything is running smoothly.'] });

  const intro = `Dear ${p.clientName || 'Owner'},\n\nPlease find below the monthly update for ${p.title}${p.area ? `, ${p.area}` : ''} for ${monthLabel}.`;
  const closing = `Please find supporting documents (${rc.attachmentsNote || 'receipts / inspection photos / SOA / quotes'}) attached. Do not hesitate to reach out if you would like to review any item in detail.\n\nBest regards,\n${signer}`;
  return { monthLabel, intro, sections, closing };
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function OwnerReportButton({ property, signer }: { property: ReportProperty; signer: string }) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [tickets, setTickets] = useState<Ticket[] | null>(null);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setOpen(true);
    if (tickets) return;
    setLoading(true);
    try {
      const all = await apiRequest('/api/maintenance-tickets');
      setTickets(Array.isArray(all) ? all : []);
    } catch {
      setTickets([]);
      toast.error('Could not load maintenance tickets; the report will skip them');
    } finally {
      setLoading(false);
    }
  };

  const report = tickets ? buildOwnerReport(property, tickets, month, signer) : null;
  const asText = () => {
    if (!report) return '';
    let n = 0;
    const body = report.sections.map(s => `${++n}. ${s.title}\n${s.lines.map(l => (l.startsWith('   ') ? l : `• ${l}`)).join('\n')}`).join('\n\n');
    return `Subject: Monthly Property Report – ${property.title} – ${report.monthLabel}\n\n${report.intro}\n\n${body}\n\n${report.closing}`;
  };
  const copy = async () => { await navigator.clipboard.writeText(asText()); toast.success('Report copied'); };
  const print = () => {
    if (!report) return;
    const w = window.open('', '_blank');
    if (!w) { toast.error('Allow pop-ups to print the report'); return; }
    const sec = report.sections.map((s, i) => `<h2>${i + 1}. ${esc(s.title)}</h2><ul>${s.lines.map(l => l.startsWith('   ') ? `<li class="sub">${esc(l.trim())}</li>` : `<li>${esc(l)}</li>`).join('')}</ul>`).join('');
    w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Monthly Property Report – ${esc(property.title)}</title><style>
      body{font-family:Arial,Helvetica,sans-serif;color:#1f2937;max-width:760px;margin:40px auto;padding:0 24px;line-height:1.55;font-size:14px}
      h1{font-size:20px;margin:0 0 4px}.m{color:#6b7280;margin:0 0 24px}h2{font-size:15px;margin:22px 0 6px;color:#7f1d1d;border-bottom:1px solid #e5e7eb;padding-bottom:4px}
      ul{margin:0;padding-left:20px}li{margin:3px 0}li.sub{list-style:circle;margin-left:18px}p{white-space:pre-line}
    </style></head><body><h1>Monthly Property Report</h1><p class="m">${esc(property.title)} · ${esc(report.monthLabel)}</p>
    <p>${esc(report.intro)}</p>${sec}<p style="margin-top:24px">${esc(report.closing)}</p></body></html>`);
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 300);
  };

  return (
    <>
      <button onClick={load}
        className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg hover:bg-white/[0.05] text-[var(--theme-text-muted)] hover:text-[var(--theme-accent)] transition-colors">
        <FileText className="w-4 h-4" /> Owner Report
      </button>
      {open && (
        <div className="fixed inset-0 flex items-center justify-center z-[60] p-4" style={{ backgroundColor: 'var(--theme-overlay)' }}>
          <div className="w-full max-w-2xl bg-[var(--theme-bg-tertiary)] rounded-xl border border-white/[0.1] shadow-2xl max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-3 border-b border-white/[0.06] gap-3">
              <h3 className="text-sm font-semibold text-[var(--theme-text-primary)]">Monthly Owner Report</h3>
              <div className="flex items-center gap-2">
                <input type="month" value={month} onChange={e => setMonth(e.target.value)}
                  className="px-2 py-1 text-xs rounded-lg bg-[var(--theme-bg-secondary)] border border-white/[0.08] text-[var(--theme-text-primary)]" />
                <button onClick={copy} disabled={!report} className="flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg hover:bg-white/[0.05] text-[var(--theme-text-muted)] hover:text-[var(--theme-accent)]"><Copy className="w-3.5 h-3.5" /> Copy</button>
                <button onClick={print} disabled={!report} className="flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg hover:bg-white/[0.05] text-[var(--theme-text-muted)] hover:text-[var(--theme-accent)]"><Printer className="w-3.5 h-3.5" /> Print / PDF</button>
                <button onClick={() => setOpen(false)} className="p-1 rounded-lg hover:bg-white/[0.05] text-[var(--theme-text-muted)]"><X className="w-4 h-4" /></button>
              </div>
            </div>
            <div className="px-5 py-4 overflow-y-auto text-sm text-[var(--theme-text-primary)] space-y-4">
              {loading || !report ? <p className="text-xs text-[var(--theme-text-muted)]">Loading…</p> : <>
                <p className="whitespace-pre-line">{report.intro}</p>
                {report.sections.map((s, i) => (
                  <div key={s.title}>
                    <p className="font-semibold text-blue-300 mb-1">{i + 1}. {s.title}</p>
                    <ul className="space-y-1">
                      {s.lines.map((l, j) => <li key={j} className={l.startsWith('   ') ? 'ml-6 text-[var(--theme-text-muted)]' : ''}>{l.startsWith('   ') ? `◦ ${l.trim()}` : `• ${l}`}</li>)}
                    </ul>
                  </div>
                ))}
                <p className="whitespace-pre-line">{report.closing}</p>
              </>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

